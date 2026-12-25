import { defineConfig, devices } from "@playwright/test";

const isCi = process.env["CI"] !== undefined;

export default defineConfig({
  testDir: "./e2e",
  reporter: "list",
  forbidOnly: isCi,
  use: { baseURL: "http://localhost:3000" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm start",
    url: "http://localhost:3000",
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
