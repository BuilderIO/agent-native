import { defineConfig } from "@playwright/test";

export default defineConfig({
  workers: 1,
  expect: { toHaveScreenshot: { scale: "device" } },
  use: { viewport: { width: 760, height: 340 }, deviceScaleFactor: 2 },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
