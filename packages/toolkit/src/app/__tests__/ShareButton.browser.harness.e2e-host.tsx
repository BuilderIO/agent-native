import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import type { Browser, BrowserType, Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, afterEach, beforeAll, expect } from "vitest";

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

export function useShareBrowserFixture(chromium: BrowserType) {
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let cacheDir: string | undefined;
  const errors: string[] = [];

  afterEach(() => {
    expect(errors.splice(0)).toEqual([]);
  });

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
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("response", (response) => {
        if (response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      try {
        await mockShareApi(page);
      } catch (error) {
        await page.close();
        throw error;
      }
      const base = server.resolvedUrls?.local[0];
      if (!base) {
        await page.close();
        throw new Error("Missing test server URL");
      }
      return {
        page,
        errors,
        goto: (query = "") =>
          page.goto(new URL(`/share-test${query}`, base).toString()),
      };
    },
  };
}

export const reportedQuery = (sheet: boolean) =>
  `?variant=reported${sheet ? "&sheet=1" : ""}`;

export async function expectPlaceholderInviteWorks(
  fixture: ReturnType<typeof useShareBrowserFixture>,
  {
    sheet,
    stacked,
    ...viewport
  }: { width: number; height: number; sheet: boolean; stacked: boolean },
) {
  const { page, goto } = await fixture.newPage(viewport);
  try {
    await goto(reportedQuery(sheet));
    const placeholder = "Users, groups, or collections...";
    const input = page.getByRole("combobox", { name: placeholder });
    await input.waitFor();
    await page.getByRole("listbox").waitFor();
    await input.press("Escape");
    const role = page.getByRole("combobox", { name: "Role" });
    expect(await role.innerText()).toBe("Explorer");
    const needed = await input.evaluate((el: HTMLInputElement) => {
      const style = getComputedStyle(el);
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) throw new Error("No canvas context");
      ctx.font = style.font;
      return {
        text: ctx.measureText(el.placeholder).width,
        padding: parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
        available: el.clientWidth,
      };
    });
    expect(needed.text + needed.padding).toBeLessThanOrEqual(needed.available);
    const share = page.getByRole("button", { name: "Share", exact: true });
    await share.waitFor();
    expect(await share.isDisabled()).toBe(true);
    const panel = sheet
      ? page.getByRole("dialog")
      : page.locator("[data-radix-popper-content-wrapper]").first();
    const panelBox = await panel.boundingBox();
    const shareBox = await share.boundingBox();
    const roleBox = await role.boundingBox();
    if (!panelBox || !shareBox || !roleBox) throw new Error("Missing box");
    const inputBox = await input.boundingBox();
    const fieldBox = await input.locator("xpath=..").boundingBox();
    if (!inputBox || !fieldBox) throw new Error("Missing field box");
    expect(roleBox.x).toBeGreaterThanOrEqual(fieldBox.x);
    expect(roleBox.x + roleBox.width).toBeLessThanOrEqual(
      fieldBox.x + fieldBox.width + 0.5,
    );
    expect(roleBox.y + roleBox.height).toBeLessThanOrEqual(
      fieldBox.y + fieldBox.height + 0.5,
    );
    expect(roleBox.y >= inputBox.y + inputBox.height - 0.5).toBe(stacked);
    for (const box of [shareBox, roleBox]) {
      expect(box.x).toBeGreaterThanOrEqual(panelBox.x);
      expect(box.x + box.width).toBeLessThanOrEqual(
        panelBox.x + panelBox.width + 0.5,
      );
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await input.fill("new.person@example.test");
    await input.press("Enter");
    await page
      .getByRole("button", { name: "Remove new.person@example.test" })
      .waitFor();
    expect(await share.isEnabled()).toBe(true);
    await role.click();
    await page.getByRole("option", { name: /Explorer/ }).waitFor();
  } finally {
    await page.close();
  }
}
