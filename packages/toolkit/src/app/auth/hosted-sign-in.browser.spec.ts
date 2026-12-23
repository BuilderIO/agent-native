import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  server = await createServer({
    configFile: "./vitest.config.ts",
    plugins: [
      {
        name: "hosted-sign-in-verification-test",
        configureServer(vite) {
          vite.middlewares.use("/verification-test", (_request, response) => {
            response.setHeader("content-type", "text/html");
            response.end(`<!doctype html>
<html>
  <head>
    <style>
      .hosted-sign-in {
        --surface-canvas: white;
        --fg-muted: dimgray;
        --fg-default: black;
        background: var(--surface-canvas);
      }
    </style>
    <link rel="stylesheet" href="/src/app/auth/hosted-sign-in.css">
    <style>
      .verification-copy {
        color: lightgray;
        font-size: 0.875rem;
        line-height: 1.55;
      }
      .verification-copy strong {
        color: white;
        font-weight: 600;
        word-break: break-word;
      }
    </style>
  </head>
  <body>
    <main class="hosted-sign-in">
      <article class="hosted-sign-in-card">
        <p class="verification-copy">
          <span>We sent a secure link to</span>
          <strong id="verify-email">screen-test@example.test</strong>
          <span>. Click it, return here, and this app will finish signing you in automatically.</span>
        </p>
      </article>
    </main>
  </body>
</html>`);
          });
        },
      },
    ],
    server: { host: "127.0.0.1", port: 0 },
    logLevel: "silent",
  });
  await server.listen();
  browser = process.env.BRANCH_BROWSER_CDP_URL
    ? await chromium.connectOverCDP(process.env.BRANCH_BROWSER_CDP_URL)
    : await chromium.launch({ headless: true });
});

afterAll(async () => {
  try {
    if (!process.env.BRANCH_BROWSER_CDP_URL) await browser?.close();
  } finally {
    await server?.close();
  }
});

describe("hosted sign-in verification copy styles", () => {
  it("keeps the instruction and address readable on a light card", async () => {
    if (!server || !browser) throw new Error("Verification test did not start");
    const page = await browser.newPage();
    try {
      const url = server.resolvedUrls?.local[0];
      if (!url) throw new Error("Missing test server URL");
      await page.goto(new URL("/verification-test", url).toString());
      const copy = page.locator(".verification-copy");
      const email = page.locator("#verify-email");
      expect(await copy.textContent()).toContain("We sent a secure link to");
      expect(await email.textContent()).toBe("screen-test@example.test");
      expect(
        await copy.evaluate((element) => getComputedStyle(element).color),
      ).toBe("rgb(105, 105, 105)");
      expect(
        await email.evaluate((element) => getComputedStyle(element).color),
      ).toBe("rgb(0, 0, 0)");
    } finally {
      await page.close();
    }
  });
});
