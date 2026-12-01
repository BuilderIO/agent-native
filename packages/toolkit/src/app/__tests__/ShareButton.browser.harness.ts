import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll } from "vitest";

const requireFromTemplate = createRequire(
  path.resolve(process.cwd(), "../../templates/chat/package.json"),
);
const { default: tailwindcss } = await import(
  requireFromTemplate.resolve("@tailwindcss/vite")
);

const HOST = "src/app/__tests__/ShareButton.browser.e2e-host.tsx";

async function mockShareApi(page: Page) {
  await page.route(
    "**/_agent-native/actions/get-localization-preference",
    (route) => route.fulfill({ json: {} }),
  );
  await page.route("**/_agent-native/application-state/localization", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route("**/_agent-native/auth/session", (route) =>
    route.fulfill({ json: { user: { email: "owner@example.test" } } }),
  );
  await page.route(
    "**/_agent-native/actions/list-resource-access-requests**",
    (route) => route.fulfill({ json: { requests: [], hasMore: false } }),
  );
  await page.route("**/_agent-native/actions/list-resource-shares**", (route) =>
    route.fulfill({
      json: {
        ownerEmail: "owner@example.test",
        orgId: null,
        visibility: "private",
        role: "owner",
        shares: [],
      },
    }),
  );
  await page.route("**/_agent-native/org/members**", (route) =>
    route.fulfill({
      json: {
        members: Array.from({ length: 25 }, (_, i) => ({
          email: `person${i}@example.test`,
          name: `Person ${i}`,
          role: "member",
        })),
        hasMore: false,
        nextOffset: null,
      },
    }),
  );
}

export function useShareBrowserFixture() {
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let cacheDir: string | undefined;

  beforeAll(async () => {
    cacheDir = await mkdtemp(path.join(os.tmpdir(), "share-browser-vite-"));
    server = await createServer({
      cacheDir,
      optimizeDeps: { entries: [HOST] },
      configFile: "./vitest.config.ts",
      plugins: [
        tailwindcss(),
        {
          name: "share-test",
          configureServer(s) {
            s.middlewares.use("/_agent-native/avatar", (_req, res) => {
              res.statusCode = 204;
              res.end();
            });
            s.middlewares.use("/favicon.ico", (_req, res) => {
              res.statusCode = 204;
              res.end();
            });
            s.middlewares.use("/share-test", (_req, res) => {
              res.setHeader("content-type", "text/html");
              res.end(
                `<div id="root"></div><script type="module" src="/${HOST}"></script>`,
              );
            });
          },
        },
      ],
      server: { host: "127.0.0.1", port: 0 },
      logLevel: "silent",
    });
    await server.listen();
    browser = process.env.SHARE_TEST_CDP_URL
      ? await chromium.connectOverCDP(process.env.SHARE_TEST_CDP_URL)
      : await chromium.launch({ headless: true });
  });

  afterAll(async () => {
    try {
      await browser?.close();
    } finally {
      try {
        await server?.close();
      } finally {
        if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
      }
    }
  });

  return {
    async newPage(viewport?: { width: number; height: number }) {
      if (!server || !browser) throw new Error("Share fixture did not start");
      const page = await browser.newPage(viewport ? { viewport } : undefined);
      await mockShareApi(page);
      const base = server.resolvedUrls?.local[0];
      if (!base) throw new Error("Missing test server URL");
      return {
        page,
        goto: (query = "") =>
          page.goto(new URL(`/share-test${query}`, base).toString()),
      };
    },
  };
}

export const reportedQuery = (sheet: boolean) =>
  `?variant=reported${sheet ? "&sheet=1" : ""}`;
