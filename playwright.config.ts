import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3100";
// Tests run against the production export and the headers from vercel.json. CI builds once before this step.
const serve = "node scripts/serve-static.ts --port 3100";

export default defineConfig({
  testDir: "./tests/browser",
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL, channel: process.env.QR_STUDIO_BROWSER_CHANNEL || undefined, colorScheme: "light", trace: "retain-on-failure" },
  webServer: {
    command: process.env.CI ? serve : `npm run build && ${serve}`,
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
});
