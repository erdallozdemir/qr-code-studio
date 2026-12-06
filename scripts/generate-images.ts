/**
 * Regenerates the social preview image and the Apple touch icon with Playwright.
 * Usage: node scripts/generate-images.ts   (requires `npx playwright install chromium`)
 */
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { siteName, siteUrl } from "../src/lib/site.ts";

const file = (path: string) => new URL(`../${path}`, import.meta.url);
const font = (await readFile(file("node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"))).toString("base64");
const qrLibrary = await readFile(file("node_modules/qr-code-styling/lib/qr-code-styling.js"), "utf8");
const icon = await readFile(file("src/app/icon.svg"), "utf8");

const ogHtml = `<!doctype html><html><head><style>
@font-face { font-family: Inter; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; font-family: Inter, sans-serif; color: #0f172a; background: #f8fafc;
  display: flex; align-items: center; gap: 64px; padding: 0 80px; }
.copy { flex: 1; }
.brand { display: flex; align-items: center; gap: 16px; font-size: 30px; font-weight: 700; }
.brand svg { width: 64px; height: 64px; }
h1 { margin-top: 40px; font-size: 64px; line-height: 1.05; letter-spacing: -0.03em; font-weight: 750; }
p { margin-top: 24px; font-size: 26px; line-height: 1.4; color: #475569; }
.chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 36px; }
.chips span { padding: 10px 18px; border: 1px solid #d6e4f0; border-radius: 999px; background: #fff; font-size: 20px; font-weight: 600; color: #1d4ed8; }
.stage { width: 400px; height: 400px; border-radius: 28px; border: 1px solid #d6e4f0; display: grid; place-items: center;
  background: #edf3fa radial-gradient(#c5d4e6 1px, transparent 1.5px) 0 0 / 18px 18px; }
.card { padding: 22px; background: #fff; border-radius: 14px; box-shadow: 0 5px 18px #1e3a5f18; }
.card svg { display: block; }
</style></head><body>
<div class="copy">
  <div class="brand">${icon}<span>${siteName}</span></div>
  <h1>Create a QR code in seconds</h1>
  <p>Style, preview, and export QR codes for links, Wi-Fi, vCards, and more. Everything stays in your browser.</p>
  <div class="chips"><span>PNG · SVG · JPEG</span><span>English · Türkçe</span><span>No sign-up</span></div>
</div>
<div class="stage"><div class="card" id="qr"></div></div>
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(ogHtml);
  await page.addScriptTag({ content: qrLibrary });
  await page.evaluate(async (data) => {
    const QRCodeStyling = (window as unknown as { QRCodeStyling: new (options: object) => { append(element: HTMLElement): void } }).QRCodeStyling;
    new QRCodeStyling({ type: "svg", width: 300, height: 300, margin: 0, data, qrOptions: { errorCorrectionLevel: "M" },
      dotsOptions: { color: "#0f172a", type: "square" }, backgroundOptions: { color: "#ffffff" } }).append(document.getElementById("qr")!);
    await document.fonts.ready;
  }, siteUrl);
  await page.locator("#qr svg").waitFor();
  await page.screenshot({ path: "public/og-image.png" });

  await page.setViewportSize({ width: 180, height: 180 });
  await page.setContent(`<style>* { margin: 0 } svg { display: block; width: 180px; height: 180px }</style>${icon.replace(' rx="11"', "")}`);
  await page.screenshot({ path: "src/app/apple-icon.png" });
} finally {
  await browser.close();
}
console.log("Wrote public/og-image.png and src/app/apple-icon.png.");
