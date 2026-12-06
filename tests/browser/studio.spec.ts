import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import jsQR from "jsqr";
import { PNG } from "pngjs";

async function download(page: Page, format: string) {
  await page.getByRole("group", { name: "File format" }).getByText(format, { exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: `Download ${format}` }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(new RegExp(`\\.${format.toLowerCase()}$`));
  expect(await file.failure()).toBeNull();
  const path = await file.path();
  if (!path) throw new Error("Download path missing.");
  return readFile(path);
}

function selectContent(page: Page, type: string) {
  return page.getByRole("group", { name: "Content type" }).getByText(type, { exact: true }).click();
}

function decodePng(buffer: Buffer) {
  const { data, width, height } = PNG.sync.read(buffer);
  return { width, height, content: jsQR(new Uint8ClampedArray(data), width, height)?.data };
}

async function imageAsPng(page: Page, bytes: Buffer, type: string) {
  const png = await page.evaluate(async ({ base64, type }) => {
    const image = new Image();
    image.src = `data:${type};base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas.toDataURL("image/png").split(",")[1];
  }, { base64: bytes.toString("base64"), type });
  return Buffer.from(png, "base64");
}

test("decodes the initial QR and exercises URL validation, eight content forms, and responsive layout", async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const preview = page.getByRole("img", { name: "Generated QR code" });
  await expect(preview).toBeVisible();
  await page.screenshot({ path: info.outputPath("desktop.png"), fullPage: true });
  expect(decodePng(await download(page, "PNG"))).toEqual({ width: 1024, height: 1024, content: "https://example.com" });

  await page.getByLabel("Website URL").fill("javascript:alert(1)");
  await expect(page.getByText("Enter a valid HTTP or HTTPS link.")).toBeVisible();
  await expect(page.getByLabel("Website URL")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Website URL")).toHaveAccessibleDescription("Enter a valid HTTP or HTTPS link.");
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeDisabled();

  const types = [
    ["Text", "Plain text", "A simple note", "A simple note"],
    ["Wi-Fi", "Network name", "An office", "WIFI:T:nopass;S:An office;;"],
    ["Email", "Recipient email", "a+b@example.com", "mailto:a+b@example.com"],
    ["Phone", "Phone number", "+12025550146", "tel:+12025550146"],
    ["SMS", "Phone number", "+12025550146", "sms:+12025550146"],
    ["WhatsApp", "Phone number", "+12025550146", "https://wa.me/12025550146"],
    ["vCard", "First name", "Ada", "BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada\r\nN:;Ada;;;\r\nEND:VCARD\r\n"],
  ];
  for (const [type, label, value, content] of types) {
    await selectContent(page, type);
    if (type === "Wi-Fi") await page.getByLabel("Encryption").selectOption("nopass");
    await page.getByLabel(label, { exact: true }).fill(value);
    await expect(preview).toBeVisible();
    expect(decodePng(await download(page, "PNG")).content).toBe(content);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await selectContent(page, "Website");
  await page.getByLabel("Website URL").fill("https://example.com");
  await expect(preview).toBeVisible();
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: info.outputPath("mobile-dark.png"), fullPage: true });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("exports a styled Unicode QR with an embedded logo at the chosen resolution", async ({ page, baseURL }) => {
  const offOrigin: string[] = [];
  page.on("request", (request) => {
    if (/^https?:/i.test(request.url()) && new URL(request.url()).origin !== new URL(baseURL!).origin) {
      offOrigin.push(request.url());
    }
  });
  await page.goto("/");
  await selectContent(page, "Text");
  const text = "Türkçe, 日本語 & 👋 — QR Code Studio";
  await page.getByLabel("Plain text", { exact: true }).fill(text);
  await page.getByLabel("Dot shape", { exact: true }).selectOption("rounded");
  await page.getByLabel("Corner shape", { exact: true }).selectOption("extra-rounded");
  await page.getByLabel("Corner dot shape").selectOption("dot");
  await page.getByLabel("Error correction").selectOption("H");
  await page.getByLabel("QR color", { exact: true }).fill("#145044");
  await page.getByLabel("Background color").fill("#f2faeb");
  await page.getByLabel(/^QR size/).fill("448");
  await page.getByLabel(/^Margin/).fill("16");
  await page.getByLabel("Center logo", { exact: true }).setInputFiles({
    name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not a PNG"),
  });
  await expect(page.getByText("Choose a valid PNG, JPEG, or WebP image.")).toBeVisible();
  const logo = new PNG({ width: 32, height: 32 });
  for (let index = 0; index < logo.data.length; index += 4) logo.data.set([225, 110, 50, 255], index);
  await page.getByLabel("Center logo", { exact: true }).setInputFiles({
    name: "logo.png", mimeType: "image/png", buffer: PNG.sync.write(logo),
  });
  await expect(page.getByText("Logo added.")).toBeVisible();
  await page.getByLabel(/^Logo size/).fill("22");
  await page.getByLabel("Export resolution").selectOption("512");
  await expect(page.getByRole("img", { name: "Generated QR code" })).toBeVisible();

  for (const [format, mime] of [["PNG", "image/png"], ["SVG", "image/svg+xml"], ["JPEG", "image/jpeg"]]) {
    const file = await download(page, format);
    if (format === "SVG") expect(file.toString()).toContain("data:image/png;base64,");
    const png = format === "PNG" ? file : await imageAsPng(page, file, mime);
    expect(decodePng(png)).toEqual({ width: 512, height: 512, content: text });
    if (format === "PNG") {
      const { data, width, height } = PNG.sync.read(png);
      expect([...data.subarray(0, 4)]).toEqual([242, 250, 235, 255]);
      const center = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4;
      expect([...data.subarray(center, center + 4)]).toEqual([225, 110, 50, 255]);
    }
  }
  expect(offOrigin).toEqual([]);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByLabel("Error correction")).toHaveValue("M");
  await expect(page.getByRole("button", { name: "Upload logo" })).toBeVisible();
  await expect(page.getByLabel("Plain text", { exact: true })).toHaveValue(text);
});

test("copies a decodable PNG through the clipboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy PNG" }).click();
  await expect(page.getByText("PNG copied to the clipboard.")).toBeVisible();
  const bytes = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const image = await item.getType("image/png");
    return Array.from(new Uint8Array(await image.arrayBuffer()));
  });
  expect(decodePng(Buffer.from(bytes)).content).toBe("https://example.com");
});

test("keeps a dense QR legible at a small design size and large margin", async ({ page }) => {
  await page.goto("/");
  await selectContent(page, "Text");
  const text = "QR density test\n".repeat(80);
  await page.getByLabel("Plain text").fill(text);
  await page.getByLabel(/^QR size/).fill("256");
  await page.getByLabel(/^Margin/).fill("30");
  await page.getByLabel("Export resolution").selectOption("2048");
  expect(decodePng(await download(page, "PNG")).content).toBe(text);
});

test("keeps range styling in sync with keyboard input, dragging and logo availability", async ({ page }) => {
  await page.goto("/");
  const size = page.getByRole("slider", { name: "QR size" });
  const margin = page.getByRole("slider", { name: "Margin" });
  const logoSize = page.getByRole("slider", { name: "Logo size" });

  await expect(logoSize).toBeDisabled();
  await size.press("ArrowRight");
  await expect(size).toHaveValue("416");
  await expect(size).toHaveAttribute("aria-valuetext", "416 px");
  await expect(size).toHaveCSS("--range-progress", "0.3125");
  await expect(size).toHaveCSS("outline-style", "solid");

  await margin.press("Home");
  await expect(margin).toHaveValue("0");
  const track = (await margin.boundingBox())!;
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + 7, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width - 7, y, { steps: 8 });
  await page.mouse.up();
  await expect(margin).toHaveValue("30");
  await expect(margin).toHaveCSS("--range-progress", "1");

  const logo = PNG.sync.write(new PNG({ width: 16, height: 16 }));
  await page.getByLabel("Center logo", { exact: true }).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(logoSize).toBeEnabled();
  await logoSize.press("End");
  await expect(logoSize).toHaveAttribute("aria-valuetext", "35%");
  await page.getByRole("button", { name: "Remove logo" }).click();
  await expect(logoSize).toBeDisabled();
});

test("keeps private inputs local and releases preview and export object URLs", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const unexpectedRequests: string[] = [];
  const marker = "qr-audit-local-only";
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!["http:", "https:"].includes(url.protocol)) return;
    if (url.origin !== origin || request.method() !== "GET" || request.url().includes(marker) || request.postData()) {
      unexpectedRequests.push(request.url());
    }
  });
  await page.addInitScript(() => {
    const active = new Set<string>();
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      active.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      active.delete(url);
      revoke(url);
    };
    Object.defineProperty(window, "activeQrObjectUrls", { get: () => [...active] });
  });
  await page.goto("/");
  await selectContent(page, "Wi-Fi");
  await page.getByLabel("Network name").fill(`${marker}-ssid`);
  await page.getByLabel("Password", { exact: true }).fill(`${marker}-password`);
  expect(decodePng(await download(page, "PNG")).content).toContain(`${marker}-password`);
  await selectContent(page, "Text");
  const textInput = page.getByLabel("Plain text");
  await expect(textInput).toHaveAttribute("spellcheck", "false");
  await expect(textInput).toHaveAttribute("autocomplete", "off");
  await expect(textInput).toHaveAttribute("autocorrect", "off");
  await textInput.fill(marker);
  await download(page, "SVG");
  await download(page, "JPEG");
  await textInput.clear();
  await expect(page.getByRole("img", { name: "Generated QR code" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "activeQrObjectUrls"))).toEqual([]);
  expect(unexpectedRequests).toEqual([]);
  expect(await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) })))
    .toEqual({ local: [], session: [] });
});

test("accepts supported logo encodings and rejects oversized dimensions before loading a file URL", async ({ page }) => {
  await page.addInitScript(() => {
    const create = URL.createObjectURL;
    let uploads = 0;
    URL.createObjectURL = (blob) => {
      if (blob instanceof File) uploads++;
      return create(blob);
    };
    Object.defineProperty(window, "loadedLogoFiles", { get: () => uploads });
  });
  await page.goto("/");
  const picker = page.getByLabel("Center logo", { exact: true });
  for (const type of ["image/png", "image/jpeg", "image/webp"]) {
    const encoded = await page.evaluate((type) => {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 20;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#3b82f6";
      context.fillRect(0, 0, 32, 20);
      return canvas.toDataURL(type);
    }, type);
    expect(encoded).toMatch(new RegExp(`^data:${type};base64,`));
    const name = `logo.${type.split("/")[1]}`;
    await picker.setInputFiles({ name, mimeType: type, buffer: Buffer.from(encoded.split(",")[1], "base64") });
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: "Generated QR code" })).toBeVisible();
  }
  const large = PNG.sync.write(new PNG({ width: 4097, height: 1 }));
  await picker.setInputFiles({ name: "too-wide.png", mimeType: "image/png", buffer: large });
  await expect(page.getByText("Choose an image up to 4096 × 4096 pixels.")).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "loadedLogoFiles"))).toBe(3);
  await expect(page.getByText("logo.webp", { exact: true })).toBeVisible();
});
