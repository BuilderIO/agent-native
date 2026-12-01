import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { chromium, type Browser } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
const requireFromTemplate = createRequire(
  path.resolve(process.cwd(), "../../templates/chat/package.json"),
);
const { default: tailwindcss } = await import(
  requireFromTemplate.resolve("@tailwindcss/vite")
);

let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let cacheDir: string;
beforeAll(async () => {
  cacheDir = await mkdtemp(path.join(os.tmpdir(), "share-browser-vite-"));
  server = await createServer({
    cacheDir,
    optimizeDeps: {
      entries: ["src/app/__tests__/ShareButton.browser.e2e-host.tsx"],
    },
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
              '<div id="root"></div><script type="module" src="/src/app/__tests__/ShareButton.browser.e2e-host.tsx"></script>',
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
async function setupPage(page: import("playwright").Page) {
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

describe("share invite suggestions", () => {
  it.each([
    { width: 1440, height: 900 },
    { width: 360, height: 720 },
    { width: 360, height: 400 },
  ])(
    "keeps General access clickable at $width × $height while a long suggestion list is open",
    async (viewport) => {
      if (!server || !browser) throw new Error("Share fixture did not start");
      const page = await browser.newPage({ viewport });
      try {
        await setupPage(page);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("response", (response) => {
          if (response.status() >= 400)
            errors.push(`${response.status()} ${response.url()}`);
        });
        const url = server.resolvedUrls?.local[0];
        if (!url) throw new Error("Missing test server URL");
        await page.goto(new URL("/share-test", url).toString());
        const input = page.getByRole("combobox", {
          name: "Add people by email",
        });
        const list = page.getByRole("listbox");
        try {
          await list.waitFor({ timeout: 7000 });
        } catch (error) {
          console.error("Share fixture state:", {
            body: await page.locator("body").innerText(),
            errors,
            url: page.url(),
          });
          throw error;
        }
        expect(
          await input.evaluate((el) => document.activeElement === el),
        ).toBe(true);
        expect(
          await list.evaluate((el) => getComputedStyle(el).maxHeight),
        ).toBe("224px");
        expect(
          await list.evaluate((el) => el.scrollHeight > el.clientHeight),
        ).toBe(true);
        const panel = page
          .locator("[data-radix-popper-content-wrapper]")
          .first();
        const bounds = await panel.boundingBox();
        if (!bounds) throw new Error("Missing panel bounds");
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
        await input.press("End");
        await input.press("ArrowUp");
        expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
        await page
          .getByRole("combobox", { name: "General access" })
          .click({ timeout: 3000 });
        await page
          .getByRole("option", { name: "Anyone with the link" })
          .waitFor({ timeout: 3000 });
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    },
  );
  it("selects and scrolls to a suggestion from the keyboard", async () => {
    if (!server || !browser) throw new Error("Share fixture did not start");
    const page = await browser.newPage();
    try {
      await setupPage(page);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("response", (response) => {
        if (response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      const url = server.resolvedUrls?.local[0];
      if (!url) throw new Error("Missing test server URL");
      await page.goto(new URL("/share-test", url).toString());
      const input = page.getByRole("combobox", { name: "Add people by email" });
      const list = page.getByRole("listbox");
      await list.waitFor();
      await input.press("ArrowUp");
      expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await input.press("Enter");
      expect(await input.inputValue()).toBe("person24@example.test");
      expect(await list.count()).toBe(0);
      await input.fill("");
      await list.waitFor();
      await input.press("ArrowUp");
      expect(await input.getAttribute("aria-activedescendant")).not.toBeNull();
      await input.press("Escape");
      expect(await list.count()).toBe(0);
      expect(await input.getAttribute("aria-activedescendant")).toBeNull();
      expect(await input.isVisible()).toBe(true);
      expect(
        await page
          .getByRole("combobox", { name: "General access" })
          .isVisible(),
      ).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it.each([
    { width: 1440, height: 900, sheet: false },
    { width: 360, height: 720, sheet: false },
    { width: 360, height: 720, sheet: true },
    { width: 320, height: 720, sheet: false },
    { width: 320, height: 720, sheet: true },
  ])(
    "shows the full custom placeholder and keeps staged invites working at $width px (mobile sheet: $sheet)",
    async ({ sheet, ...viewport }) => {
      if (!server || !browser) throw new Error("Share fixture did not start");
      const page = await browser.newPage({ viewport });
      try {
        await setupPage(page);
        const url = server.resolvedUrls?.local[0];
        if (!url) throw new Error("Missing test server URL");
        await page.goto(
          new URL(
            `/share-test?variant=reported${sheet ? "&sheet=1" : ""}`,
            url,
          ).toString(),
        );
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
            padding:
              parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
            available: el.clientWidth,
          };
        });
        expect(needed.text + needed.padding).toBeLessThanOrEqual(
          needed.available,
        );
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
        if (viewport.width < 360) {
          expect(roleBox.y).toBeGreaterThanOrEqual(
            inputBox.y + inputBox.height - 0.5,
          );
        }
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
    },
  );

  it.each([
    { width: 1440, height: 900, sheet: false },
    { width: 360, height: 720, sheet: false },
    { width: 360, height: 720, sheet: true },
    { width: 320, height: 720, sheet: false },
    { width: 320, height: 720, sheet: true },
  ])(
    "keeps the invite input usable and long chips removable at $width px (mobile sheet: $sheet)",
    async ({ sheet, ...viewport }) => {
      if (!server || !browser) throw new Error("Share fixture did not start");
      const page = await browser.newPage({ viewport });
      try {
        await setupPage(page);
        const url = server.resolvedUrls?.local[0];
        if (!url) throw new Error("Missing test server URL");
        await page.goto(
          new URL(
            `/share-test?variant=reported${sheet ? "&sheet=1" : ""}`,
            url,
          ).toString(),
        );
        const input = page.locator('input[role="combobox"]');
        await input.waitFor();
        await page.getByRole("listbox").waitFor();
        const role = page.getByRole("combobox", { name: "Role" });
        const field = input.locator("xpath=..");
        await input.fill("first.fake.person@example.test");
        await input.press("Enter");
        await page
          .getByRole("button", {
            name: "Remove first.fake.person@example.test",
          })
          .waitFor();
        await input.fill("second.realistic.long.address@example.test");
        expect((await input.boundingBox())?.width).toBeGreaterThanOrEqual(120);
        await page
          .getByRole("button", {
            name: "Remove first.fake.person@example.test",
          })
          .click();
        await input.fill("");
        const longChip = `${"x".repeat(62)}@example.test`;
        expect(longChip).toHaveLength(75);
        await input.fill(longChip);
        await input.press("Enter");
        const removeLong = page.getByRole("button", {
          name: `Remove ${longChip}`,
        });
        await removeLong.waitFor();
        const secondAddress = "second.realistic.long.address@example.test";
        const removeSecond = page.getByRole("button", {
          name: `Remove ${secondAddress}`,
        });
        await input.pressSequentially(secondAddress);
        expect(await input.inputValue()).toBe(secondAddress);
        expect((await input.boundingBox())?.width).toBeGreaterThanOrEqual(120);
        await input.press("Enter");
        await removeSecond.waitFor();
        expect(await input.inputValue()).toBe("");
        expect(
          await page.getByRole("button", { name: /^Remove / }).count(),
        ).toBe(2);
        const share = page.getByRole("button", { name: "Share", exact: true });
        expect(await share.isEnabled()).toBe(true);
        expect(await role.innerText()).toBe("Explorer");

        const typed = "third.typed@example.test";
        await input.pressSequentially(typed);
        expect(await input.inputValue()).toBe(typed);

        const [inputBox, fieldBox, removeBox, removeSecondBox, roleBox] =
          await Promise.all([
            input.boundingBox(),
            field.boundingBox(),
            removeLong.boundingBox(),
            removeSecond.boundingBox(),
            role.boundingBox(),
          ]);
        if (
          !inputBox ||
          !fieldBox ||
          !removeBox ||
          !removeSecondBox ||
          !roleBox
        )
          throw new Error("Missing box");
        expect(inputBox.width).toBeGreaterThanOrEqual(120);
        const within = (box: typeof fieldBox) => {
          expect(box.x).toBeGreaterThanOrEqual(fieldBox.x - 0.5);
          expect(box.x + box.width).toBeLessThanOrEqual(
            fieldBox.x + fieldBox.width + 0.5,
          );
          expect(box.y + box.height).toBeLessThanOrEqual(
            fieldBox.y + fieldBox.height + 0.5,
          );
        };
        within(inputBox);
        within(removeBox);
        within(removeSecondBox);
        within(roleBox);
        // Chip text wraps instead of truncating: the full address is visible.
        for (const address of [longChip, secondAddress]) {
          const text = page.getByText(address, { exact: true });
          expect(
            await text.evaluate((el) => el.scrollWidth <= el.clientWidth),
          ).toBe(true);
          const textBox = await text.boundingBox();
          if (!textBox) throw new Error("Missing chip text box");
          within(textBox);
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);

        await removeLong.click();
        await removeLong.waitFor({ state: "detached" });
        expect(await removeSecond.isVisible()).toBe(true);
        expect(await input.inputValue()).toBe(typed);
      } finally {
        await page.close();
      }
    },
  );
});
