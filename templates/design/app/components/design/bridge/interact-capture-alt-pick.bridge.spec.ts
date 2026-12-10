import { chromium, type Frame, type Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  INTERACT_ALT_STATE,
  INTERACT_LIVE_CONTEXTMENU,
  INTERACT_PICK,
  INTERACT_READY,
} from "../../../../shared/interact-capture";
import { itemAt } from "../../../../shared/item-at";
import { INTERACT_CAPTURE_BRIDGE_SCRIPT } from "../design-canvas/interact-document";

const RUNNING_APP = "http://app.test";
const HOVER_OVERLAY = '[data-agent-native-interact-capture-overlay="hover"]';
const CARD =
  '<div id="card" class="card" data-agent-native-node-id="card" data-source-file="src/Card.tsx" data-source-line="12" data-source-column="5">Card</div>';

type Message = { type?: string; [key: string]: unknown };

async function openRunningApp(page: Page): Promise<Frame> {
  await page.route(`${RUNNING_APP}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><style>.card{padding:24px}</style></head><body>${CARD}${INTERACT_CAPTURE_BRIDGE_SCRIPT}</body></html>`,
    }),
  );
  await page.route("http://editor.test/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><body><script>window.__messages = []; window.addEventListener("message", (e) => { if (e.source === document.querySelector("iframe").contentWindow) window.__messages.push(e.data); });</script><iframe style="width:800px;height:600px" src="${RUNNING_APP}/"></iframe></body></html>`,
    }),
  );
  await page.goto("http://editor.test/");
  const handle = await page.waitForSelector("iframe");
  const frame = await handle.contentFrame();
  if (!frame) throw new Error("no running app frame");
  await frame.waitForLoadState("load");
  await frame.evaluate(() => {
    const counts = { click: 0, contextmenu: 0 };
    (window as unknown as { __counts: typeof counts }).__counts = counts;
    document.addEventListener("click", () => counts.click++);
    document.addEventListener("contextmenu", () => counts.contextmenu++);
  });
  return frame;
}

function messages(page: Page, type: string): Promise<Message[]> {
  return page.evaluate(
    (wanted) =>
      (window as unknown as { __messages: Message[] }).__messages.filter(
        (message) => message.type === wanted,
      ),
    type,
  );
}

async function waitForCount(
  page: Page,
  type: string,
  count: number,
): Promise<void> {
  await page.waitForFunction(
    ([wanted, expected]) =>
      (window as unknown as { __messages: Message[] }).__messages.filter(
        (message) => message.type === wanted,
      ).length === expected,
    [type, count] as const,
  );
}

async function post(page: Page, message: Message): Promise<void> {
  await page.evaluate((data) => {
    const target = document.querySelector("iframe")?.contentWindow;
    if (!target) throw new Error("no running app frame window");
    target.postMessage(data, "*");
  }, message);
}

function counts(frame: Frame): Promise<{ click: number; contextmenu: number }> {
  return frame.evaluate(
    () =>
      (
        window as unknown as {
          __counts: { click: number; contextmenu: number };
        }
      ).__counts,
  );
}

describe("interact capture alt pick and right-click menu", () => {
  let browser: Awaited<ReturnType<typeof chromium.launch>>;
  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });
  afterAll(async () => {
    await browser.close();
  });

  it("swallows an Alt-click and picks the element without reaching the app", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    await post(page, { type: INTERACT_ALT_STATE, down: false });

    await frame.locator("#card").click({ modifiers: ["Alt"] });
    await waitForCount(page, INTERACT_PICK, 1);
    expect(itemAt(await messages(page, INTERACT_PICK), 0)?.via).toBe("alt");
    expect((await counts(frame)).click).toBe(0);
    await page.close();
  });

  it("lets a plain click through when no Alt is held", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    await post(page, { type: INTERACT_ALT_STATE, down: false });

    await frame.locator("#card").click();
    await frame.waitForFunction(
      () =>
        (window as unknown as { __counts: { click: number } }).__counts
          .click === 1,
    );
    expect(await messages(page, INTERACT_PICK)).toEqual([]);
    await page.close();
  });

  it("posts a context menu request on right-click without picking", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    await post(page, { type: INTERACT_ALT_STATE, down: false });

    await frame.locator("#card").click({ button: "right" });
    await waitForCount(page, INTERACT_LIVE_CONTEXTMENU, 1);
    expect(await messages(page, INTERACT_PICK)).toEqual([]);
    expect((await counts(frame)).contextmenu).toBe(0);
    await page.close();
  });

  it("keeps the browser menu for Shift+right-click", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    await post(page, { type: INTERACT_ALT_STATE, down: false });

    await frame
      .locator("#card")
      .click({ button: "right", modifiers: ["Shift"] });
    await frame.waitForFunction(
      () =>
        (window as unknown as { __counts: { contextmenu: number } }).__counts
          .contextmenu === 1,
    );
    expect(await messages(page, INTERACT_LIVE_CONTEXTMENU)).toEqual([]);
    await page.close();
  });

  it("removes the Alt hover outline when the window loses focus", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    await post(page, { type: INTERACT_ALT_STATE, down: true });
    await frame.waitForSelector(HOVER_OVERLAY, { state: "attached" });

    await frame.evaluate(() => window.dispatchEvent(new Event("blur")));
    await frame.waitForSelector(HOVER_OVERLAY, { state: "detached" });
    await page.close();
  });
});
