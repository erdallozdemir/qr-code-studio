import { expect, test, type Page } from "@playwright/test";
import { PNG } from "pngjs";

// Records CSP violations and console errors from the first script on the page onward.
async function watchPolicy(page: Page) {
  const consoleErrors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  await page.addInitScript(() => {
    const violations: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.effectiveDirective} ${event.blockedURI} ${event.sample}`);
    });
    Object.defineProperty(window, "cspViolations", { get: () => violations });
  });
  return {
    violations: () => page.evaluate(() => Reflect.get(window, "cspViolations") as string[]),
    consoleErrors,
  };
}

async function exportFile(page: Page, format: string) {
  await page.getByRole("group", { name: "File format" }).getByText(format, { exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: `Download ${format}` }).click()]);
  expect(await file.failure()).toBeNull();
}

test("serves the app with security headers and a hash-based CSP", async ({ page }) => {
  const response = (await page.goto("/"))!;
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+; includeSubDomains$/);
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["cross-origin-resource-policy"]).toBe("same-origin");

  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(policy).toMatch(/^default-src 'self'; script-src 'self'( 'sha256-[A-Za-z0-9+/]+=*')+; /);
  expect(policy).not.toMatch(/'unsafe-inline'|'unsafe-eval'|\s\*/);
  const inlineScripts = await page.locator("script:not([src])").count();
  expect(policy!.split(";")[1].match(/'sha256-/g)).toHaveLength(inlineScripts);
});

test("blocks injected inline scripts and framing by other origins", async ({ page, baseURL }) => {
  const policy = await watchPolicy(page);
  await page.goto("/");
  await expect(page.getByRole("img", { name: "Generated QR code" })).toBeVisible();
  const ran = await page.evaluate(async () => {
    const script = document.createElement("script");
    script.textContent = "window.injected = true;";
    document.head.append(script);
    await new Promise((resolve) => setTimeout(resolve, 50));
    return Reflect.get(window, "injected") === true;
  });
  expect(ran).toBe(false);
  expect((await policy.violations()).some((violation) => violation.startsWith("script-src-elem inline"))).toBe(true);

  // A page on another origin tries to embed the studio.
  await page.route("http://framing.test/", (route) => route.fulfill({
    contentType: "text/html", body: `<iframe src="${baseURL}/" onload="document.title = 'loaded'"></iframe>`,
  }));
  await page.goto("http://framing.test/");
  await expect(page).toHaveTitle("loaded");
  const frame = page.frames().find((candidate) => candidate !== page.mainFrame())!;
  await expect(frame.getByRole("heading", { name: "Create a QR Code" })).toHaveCount(0);
  expect(await frame.evaluate(() => document.body?.innerText ?? "").catch(() => "")).not.toContain("QR Code Studio");
});

test("runs every feature without CSP violations or console errors", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const policy = await watchPolicy(page);
  await page.goto("/");
  const preview = page.getByRole("img", { name: "Generated QR code" });
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute("src", /^blob:/);
  await expect(page.getByRole("slider", { name: "QR size" })).toHaveCSS("--range-progress", "0.25");
  expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);

  await page.getByRole("group", { name: "Content type" }).getByText("Text", { exact: true }).click();
  await page.getByLabel("Plain text").fill("Şifre: çğıöşü & 👋");
  const logo = new PNG({ width: 24, height: 24 });
  logo.data.fill(200);
  await page.getByLabel("Center logo", { exact: true }).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG.sync.write(logo) });
  await expect(page.getByText("Logo added.")).toBeVisible();
  await page.getByLabel("Dot shape", { exact: true }).selectOption("rounded");
  await expect(preview).toBeVisible();
  for (const format of ["PNG", "SVG", "JPEG"]) await exportFile(page, format);
  await page.getByRole("group", { name: "File format" }).getByText("PNG", { exact: true }).click();
  await page.getByRole("button", { name: "Copy PNG" }).click();
  await expect(page.getByText("PNG copied to the clipboard.")).toBeVisible();
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await page.getByRole("button", { name: "TR", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("QR kod oluştur");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  expect(await policy.violations()).toEqual([]);
  expect(policy.consoleErrors).toEqual([]);
});

test("publishes canonical, Open Graph, Twitter, robots and sitemap metadata", async ({ page, request }) => {
  const site = "https://qr-code-studio-erdallozdemir.vercel.app";
  await page.goto("/");
  const meta = (selector: string) => page.locator(selector).getAttribute("content");
  await expect(page).toHaveTitle("QR Code Studio");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe(`${site}/`);
  expect(await meta('meta[property="og:url"]')).toBe(`${site}/`);
  expect(await meta('meta[property="og:image"]')).toBe(`${site}/og-image.png`);
  expect(await meta('meta[property="og:image:width"]')).toBe("1200");
  expect(await meta('meta[property="og:locale"]')).toBe("en_US");
  expect(await meta('meta[property="og:locale:alternate"]')).toBe("tr_TR");
  expect(await meta('meta[name="twitter:card"]')).toBe("summary_large_image");
  expect(await meta('meta[name="twitter:image"]')).toBe(`${site}/og-image.png`);
  expect(await page.locator('link[rel="apple-touch-icon"]').getAttribute("href")).toMatch(/^\/apple-icon\.png/);

  const image = await request.get("/og-image.png");
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${site}/sitemap.xml`);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(`<loc>${site}/</loc>`);
});
