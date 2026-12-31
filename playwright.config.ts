import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_APP_URL || "http://127.0.0.1:3000",
    channel: process.env.BROWSER_CHANNEL || "msedge",
  },
});
