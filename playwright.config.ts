import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3417";
export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: {
    command: "node_modules/.bin/next start -H 127.0.0.1 -p 3417",
    url: baseURL,
    reuseExistingServer: false,
  },
});
