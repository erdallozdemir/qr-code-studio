import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "./tests/browser",
  use: { baseURL, channel: process.env.QR_STUDIO_BROWSER_CHANNEL || undefined, colorScheme: "light", trace: "retain-on-failure" },
  webServer: { command: "npm run dev -- --port 3100", url: baseURL, timeout: 90_000, reuseExistingServer: !process.env.CI },
});
