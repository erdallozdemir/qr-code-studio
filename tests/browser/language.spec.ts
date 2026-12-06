import { expect, test } from "@playwright/test";

test("switches language without reloading or changing QR content and design", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Create a QR Code", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "EN", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Website URL").fill("https://example.org");
  await page.getByLabel("Dot shape", { exact: true }).selectOption("rounded");
  await page.getByRole("slider", { name: "Margin" }).fill("8");
  await page.getByLabel("Export resolution").selectOption("512");
  await page.getByRole("group", { name: "File format" }).getByText("SVG").click();
  const englishPreview = page.getByRole("img", { name: "Generated QR code" });
  await expect(englishPreview).toBeVisible();
  const previewUrl = await englishPreview.getAttribute("src");
  let navigations = 0;
  page.on("framenavigated", (frame) => { if (frame === page.mainFrame()) navigations++; });
  await page.getByRole("button", { name: "TR", exact: true }).click();
  await expect(page.getByRole("heading", { name: "QR kod oluştur" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.getByRole("button", { name: "TR", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Web sitesi adresi")).toHaveValue("https://example.org");
  await expect(page.getByLabel("Nokta şekli", { exact: true })).toHaveValue("rounded");
  await expect(page.getByRole("slider", { name: "Kenar boşluğu" })).toHaveValue("8");
  await expect(page.getByLabel("Dışa aktarma çözünürlüğü")).toHaveValue("512");
  await expect(page.getByRole("radio", { name: "SVG" })).toBeChecked();
  await expect(page.getByRole("img", { name: "Oluşturulan QR kod" })).toHaveAttribute("src", previewUrl!);
  await expect(page.getByText(/Dar kenar boşluğu/)).toBeVisible();
  expect(navigations).toBe(0);

  await page.getByLabel("Web sitesi adresi").fill("invalid");
  await expect(page.getByText("Geçerli bir HTTP veya HTTPS bağlantısı girin.")).toBeVisible();
  await page.getByLabel("Merkez logosu").setInputFiles({
    name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("invalid"),
  });
  await expect(page.getByText("Geçerli bir PNG, JPEG veya WebP görseli seçin.")).toBeVisible();
  await page.getByRole("button", { name: "Sıfırla" }).click();
  await expect(page.getByText("Varsayılan tasarım ayarlarına dönüldü.")).toBeVisible();
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByText("Design reset to defaults.")).toBeVisible();
  await expect(page.getByText("Enter a valid HTTP or HTTPS link.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("restores Turkish and dark mode on a narrow mobile viewport", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  await page.getByRole("button", { name: "TR", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Renk temasını değiştir" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "QR kod oluştur" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "TR", exact: true })).toHaveAttribute("aria-pressed", "true");
  const header = page.getByRole("banner");
  await expect(header.getByRole("group", { name: "Dil" })).toBeInViewport();
  await expect(header.getByRole("button", { name: "Renk temasını değiştir" })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.getByRole("img", { name: "Oluşturulan QR kod" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("mobile-tr.png"), fullPage: true });

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Create a QR Code", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("keeps the WhatsApp label on one line on mobile and tablet", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const label = page.locator(".type-option:has(input[value=whatsapp]) span");
  for (const width of [361, 375, 390, 768]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await label.evaluate((element) => element.getBoundingClientRect().height
      <= parseFloat(getComputedStyle(element).lineHeight) + 1)).toBe(true);
  }
});

test("keeps content buttons and export controls in view at 200 percent text size", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/");
  // The production CSP blocks injected <style> tags, so set the root size through the CSSOM instead.
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await expect(page.locator("html")).toHaveCSS("font-size", "32px");

  for (const locale of ["EN", "TR"]) {
    await page.getByRole("button", { name: locale, exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    expect(await page.locator(".type-option span, .format-option, .export-actions button").evaluateAll(
      (elements) => elements.every((element) => {
        const { left, right } = element.getBoundingClientRect();
        const { left: containerLeft, right: containerRight } = element.parentElement!.getBoundingClientRect();
        return left >= containerLeft && right <= containerRight && element.scrollWidth <= element.clientWidth + 1;
      }),
    )).toBe(true);
    expect(await page.locator(".export-body select").evaluate((select) => {
      if (!(select instanceof HTMLSelectElement)) return false;
      const label = document.createElement("span");
      const style = getComputedStyle(select);
      label.style.cssText = `position: absolute; white-space: nowrap; font: ${style.font};`;
      label.textContent = select.selectedOptions[0].text;
      select.parentElement!.append(label);
      const textWidth = label.getBoundingClientRect().width;
      label.remove();
      return textWidth <= select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    })).toBe(true);
  }
});
