import { defineConfig } from "@playwright/test";

const baseURL =
  // guard:allow-env-credential — local test server URL, not a credential
  process.env.MAIL_2_BASE_URL ?? "http://127.0.0.1:8256";
const oracleChromium =
  // guard:allow-env-credential — local test browser executable path, not a credential
  process.env.ORACLE_CHROMIUM;

export default defineConfig({
  testDir: ".",
  testMatch: "search-history-preview.browser.e2e.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  reporter: "list",
  use: {
    baseURL,
    viewport: { width: 1728, height: 944 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    screenshot: "off",
    trace: "off",
    video: "off",
    ...(oracleChromium
      ? { launchOptions: { executablePath: oracleChromium } }
      : {}),
  },
});
