import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const viewports = { desktop: { width: 1440, height: 1000 }, mobile: { width: 390, height: 844 } };

for (const [device, viewport] of Object.entries(viewports)) {
  for (const theme of ["light", "dark"] as const) {
    for (const locale of ["en", "tr"] as const) {
      test(`has no WCAG A/AA violations: ${device}, ${theme}, ${locale}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.addInitScript(({ theme, locale }) => {
          localStorage.setItem("qr-studio-theme", theme);
          localStorage.setItem("qr-studio-language", locale);
        }, { theme, locale });
        await page.goto("/");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.locator(".preview-stage img")).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  }
}

test("keeps validation errors, warnings and the logo picker accessible", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Website URL").fill("not a link");
  await expect(page.getByLabel("Website URL")).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("slider", { name: "Margin" }).fill("2");
  await page.getByLabel("QR color", { exact: true }).fill("#dddddd");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});
