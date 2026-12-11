import { chromium, type Frame, type Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  INTERACT_READY,
} from "../../../../shared/interact-capture";
import { itemAt } from "../../../../shared/item-at";
import type { LivePatch } from "../../../../shared/live-patch";
import { INTERACT_CAPTURE_BRIDGE_SCRIPT } from "../design-canvas/interact-document";

const LIVE_PATCH_SET = "agent-native:live-patch-set";
const LIVE_PATCH_RESULT = "agent-native:live-patch-result";

const RUNNING_APP = "http://app.test";
const CARD =
  '<div id="card" class="card" data-agent-native-node-id="card" data-source-file="src/Card.tsx" data-source-line="12" data-source-column="5">Card</div>';

type Message = { type?: string; [key: string]: unknown };

function patch(overrides: Partial<LivePatch> = {}): LivePatch {
  return {
    id: "p1:card:color",
    nodeIds: ["card"],
    anchor: { file: "src/Card.tsx", line: 12, column: 5 },
    property: "color",
    value: "rgb(255, 0, 0)",
    state: "queued",
    ...overrides,
  };
}

async function openRunningApp(page: Page): Promise<Frame> {
  await page.route(`${RUNNING_APP}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><style>.card{padding:24px;color:rgb(1, 2, 3)}</style></head><body>${CARD}${INTERACT_CAPTURE_BRIDGE_SCRIPT}</body></html>`,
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

function cardColor(frame: Frame): Promise<string> {
  return frame.evaluate(
    () =>
      getComputedStyle(document.querySelector("#card") as HTMLElement).color,
  );
}

describe("interact capture live patches", () => {
  let browser: Awaited<ReturnType<typeof chromium.launch>>;
  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });
  afterAll(async () => {
    await browser.close();
  });

  it("applies a patch at its code location, and clears it when the set is emptied", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, { type: LIVE_PATCH_SET, patches: [patch()] });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    expect(itemAt(await messages(page, LIVE_PATCH_RESULT), 0)?.results).toEqual(
      [{ id: "p1:card:color", matched: 1 }],
    );
    expect(await cardColor(frame)).toBe("rgb(255, 0, 0)");

    await post(page, { type: LIVE_PATCH_SET, patches: [] });
    await waitForCount(page, LIVE_PATCH_RESULT, 2);
    expect(await cardColor(frame)).toBe("rgb(1, 2, 3)");
    await page.close();
  });

  it("reports zero matches for an unknown node or a different code location", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, {
      type: LIVE_PATCH_SET,
      patches: [
        patch({ id: "p1:nope", nodeIds: ["nope"] }),
        patch({
          id: "p2:elsewhere",
          anchor: { file: "src/Card.tsx", line: 99, column: 5 },
        }),
      ],
    });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    expect(itemAt(await messages(page, LIVE_PATCH_RESULT), 0)?.results).toEqual(
      [
        { id: "p1:nope", matched: 0 },
        { id: "p2:elsewhere", matched: 0 },
      ],
    );
    expect(await cardColor(frame)).toBe("rgb(1, 2, 3)");
    await page.close();
  });

  it("keeps a patch on an element the app re-renders", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, { type: LIVE_PATCH_SET, patches: [patch()] });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    await frame.evaluate(() => {
      const card = document.querySelector("#card") as HTMLElement;
      card.replaceWith(card.cloneNode(true));
    });
    await frame.waitForFunction(
      () =>
        getComputedStyle(document.querySelector("#card") as HTMLElement)
          .color === "rgb(255, 0, 0)",
    );
    await page.close();
  });

  it("draws a dashed mark on an element whose patch is still building", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, {
      type: LIVE_PATCH_SET,
      patches: [patch({ state: "building" })],
    });
    await frame.waitForSelector('[data-an-live-patch-state="building"]');
    await page.close();
  });

  it("says which route it is on when it is ready", async () => {
    const page = await browser.newPage();
    await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    expect(itemAt(await messages(page, INTERACT_READY), 0)).toMatchObject({
      route: "/",
    });
    await page.close();
  });

  it("keeps patch values out of a capture taken while patches are on", async () => {
    const page = await browser.newPage();
    await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, { type: LIVE_PATCH_SET, patches: [patch()] });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    await post(page, { type: INTERACT_CAPTURE, requestId: 7, mode: "page" });
    await waitForCount(page, INTERACT_CAPTURE_RESULT, 1);
    const result = itemAt(await messages(page, INTERACT_CAPTURE_RESULT), 0);
    expect(result).toMatchObject({ requestId: 7, ok: true });
    expect(String(result?.html)).not.toContain("rgb(255, 0, 0)");
    expect(String(result?.html)).not.toContain("data-an-patch");
    await page.close();
  });

  it("re-checks the source location on every apply instead of remembering it", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, { type: LIVE_PATCH_SET, patches: [patch()] });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    await frame.evaluate(() => {
      const card = document.querySelector("#card") as HTMLElement;
      card.setAttribute("data-source-line", "99");
      document.body.appendChild(document.createElement("span"));
    });
    await waitForCount(page, LIVE_PATCH_RESULT, 2);
    expect(itemAt(await messages(page, LIVE_PATCH_RESULT), 1)?.results).toEqual(
      [{ id: "p1:card:color", matched: 0 }],
    );
    expect(await cardColor(frame)).toBe("rgb(1, 2, 3)");
    await page.close();
  });

  it("keeps an element's identity when a bridge overlay is inserted beside it", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);
    await frame.evaluate(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<section id="wrap"><div id="first">a</div><div id="target">b</div></section>',
      );
    });

    const nodeIdOf = async (requestId: number): Promise<string | null> => {
      await post(page, { type: INTERACT_CAPTURE, requestId, mode: "page" });
      await waitForCount(page, INTERACT_CAPTURE_RESULT, requestId);
      const result = itemAt(
        await messages(page, INTERACT_CAPTURE_RESULT),
        requestId - 1,
      );
      return page.evaluate(
        (html) =>
          new DOMParser()
            .parseFromString(html, "text/html")
            .querySelector("#target")
            ?.getAttribute("data-agent-native-node-id") ?? null,
        String(result?.html),
      );
    };
    const before = await nodeIdOf(1);

    await frame.evaluate(() => {
      const overlay = document.createElement("div");
      overlay.setAttribute("data-agent-native-interact-capture-overlay", "");
      const wrap = document.querySelector("#wrap") as HTMLElement;
      wrap.insertBefore(overlay, wrap.firstChild);
    });
    expect(before).toBeTruthy();
    expect(await nodeIdOf(2)).toBe(before);
    await page.close();
  });

  it("does not read a patch value as a design token", async () => {
    const page = await browser.newPage();
    await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, {
      type: LIVE_PATCH_SET,
      patches: [patch({ value: "var(--ghost-token)" })],
    });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    await post(page, {
      type: INTERACT_CAPTURE,
      requestId: 3,
      mode: "page",
      codeLocations: true,
    });
    await waitForCount(page, INTERACT_CAPTURE_RESULT, 1);
    const result = itemAt(await messages(page, INTERACT_CAPTURE_RESULT), 0);
    expect(result).toMatchObject({ requestId: 3, ok: true });
    expect(JSON.stringify(result)).not.toContain("ghost-token");
    await page.close();
  });

  it("matches a patch on an element opened after the marker layer is drawn", async () => {
    const page = await browser.newPage();
    const frame = await openRunningApp(page);
    await waitForCount(page, INTERACT_READY, 1);

    await post(page, { type: LIVE_PATCH_SET, patches: [patch()] });
    await waitForCount(page, LIVE_PATCH_RESULT, 1);
    await frame.evaluate(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div id="modal" data-source-file="src/Modal.tsx" data-source-line="3" data-source-column="1">Modal</div>',
      );
    });
    await post(page, { type: INTERACT_CAPTURE, requestId: 1, mode: "page" });
    await waitForCount(page, INTERACT_CAPTURE_RESULT, 1);
    const html = String(
      itemAt(await messages(page, INTERACT_CAPTURE_RESULT), 0)?.html,
    );
    const modalId = await page.evaluate(
      (source) =>
        new DOMParser()
          .parseFromString(source, "text/html")
          .querySelector("#modal")
          ?.getAttribute("data-agent-native-node-id") ?? null,
      html,
    );
    expect(modalId).toBeTruthy();

    await post(page, {
      type: LIVE_PATCH_SET,
      patches: [
        patch({
          id: "p2:modal:color",
          nodeIds: [String(modalId)],
          anchor: { file: "src/Modal.tsx", line: 3, column: 1 },
        }),
      ],
    });
    await waitForCount(page, LIVE_PATCH_RESULT, 2);
    expect(itemAt(await messages(page, LIVE_PATCH_RESULT), 1)?.results).toEqual(
      [{ id: "p2:modal:color", matched: 1 }],
    );
    await page.close();
  });
});
