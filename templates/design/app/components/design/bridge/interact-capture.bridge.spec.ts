import { chromium, type Frame, type Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  INTERACT_CANCEL,
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  INTERACT_PICK,
  INTERACT_PING,
  INTERACT_READY,
  INTERACT_REVIEW_WATCH,
  INTERACT_SELECT,
} from "../../../../shared/interact-capture";
import {
  INTERACT_MARK_STYLE,
  INTERACT_PIN_CLEAR,
  INTERACT_PIN_FOCUS,
  INTERACT_PIN_RECTS,
  INTERACT_PIN_STYLE,
  INTERACT_PIN_TEXT,
  INTERACT_PIN_TEXT_RESULT,
} from "../../../../shared/interact-pins";
import { itemAt } from "../../../../shared/item-at";
import {
  buildInteractPreviewDocument,
  INTERACT_CAPTURE_BRIDGE_SCRIPT,
} from "../design-canvas/interact-document";

const DESIGN = `<!doctype html><html><head><style>.card{padding:24px;color:rgb(1, 2, 3)}</style></head>
<body><nav data-agent-native-node-id="nav"><a data-agent-native-node-id="logo" href="#">Logo</a></nav>
<main data-agent-native-node-id="main"><div id="card" class="card" data-agent-native-node-id="card">Card</div></main>
<script>
window.__pageClicks = 0;
document.getElementById("card").addEventListener("click", () => { window.__pageClicks += 1; });
</script></body></html>`;

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

type Message = { type?: string; [key: string]: unknown };

async function openInteractFrame(page: Page): Promise<Frame> {
  const srcdoc = buildInteractPreviewDocument({
    content: DESIGN,
    fitBodyToFrame: true,
  });
  await page.setContent(
    `<!doctype html><html><body><script>window.__messages = []; window.addEventListener("message", (e) => { if (e.source === document.querySelector("iframe").contentWindow) window.__messages.push(e.data); });</script><iframe sandbox="allow-scripts" style="width:800px;height:600px" srcdoc="${escapeAttribute(srcdoc)}"></iframe></body></html>`,
  );
  const handle = await page.waitForSelector("iframe");
  const frame = await handle.contentFrame();
  if (!frame) throw new Error("no Interact frame");
  await frame.waitForLoadState("load");
  return frame;
}

const RUNNING_APP = "http://app.test";
const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function openRunningApp(
  page: Page,
  options: { largeImageBytes?: number; path?: string; part?: boolean } = {},
): Promise<Frame> {
  await page.route(`${RUNNING_APP}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/app.css") {
      return route.fulfill({
        contentType: "text/css",
        body: ".card{padding:24px;background:url(/dot.png)} .part{background-color:var(--brand-9);padding:var(--_private)}",
      });
    }
    if (path === "/dot.png") {
      return route.fulfill({ contentType: "image/png", body: PIXEL_PNG });
    }
    if (path === "/large.png") {
      return route.fulfill({
        contentType: "image/png",
        body: Buffer.alloc(options.largeImageBytes ?? 0, 1),
      });
    }
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body><div id="card" class="card" data-source-file="src/Card.tsx" data-source-line="12" data-source-column="5">Card</div><img src="/dot.png" alt="">${
        options.part
          ? '<button class="part" data-variant="soft" data-source-file="src/Part.tsx" data-source-line="3" data-source-column="1">Part</button>'
          : ""
      }${
        options.largeImageBytes ? '<img src="/large.png" alt="">' : ""
      }${INTERACT_CAPTURE_BRIDGE_SCRIPT}</body></html>`,
    });
  });
  await page.route("http://editor.test/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><body><script>window.__messages = []; window.addEventListener("message", (e) => { if (e.source === document.querySelector("iframe").contentWindow) window.__messages.push(e.data); });</script><iframe style="width:800px;height:600px" src="${RUNNING_APP}${options.path ?? "/"}"></iframe></body></html>`,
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

async function waitForMessage(page: Page, type: string): Promise<Message> {
  await page.waitForFunction(
    (wanted) =>
      (window as unknown as { __messages: Message[] }).__messages.some(
        (message) => message.type === wanted,
      ),
    type,
  );
  const found = itemAt(await messages(page, type), -1);
  if (!found) throw new Error(`no ${type} message`);
  return found;
}

function post(page: Page, message: Message): Promise<void> {
  return page.evaluate((data) => {
    const target = document.querySelector("iframe")?.contentWindow;
    if (!target) throw new Error("no Interact frame window");
    target.postMessage(data, "*");
  }, message);
}

function pageClicks(frame: Frame): Promise<number> {
  return frame.evaluate(
    () => (window as unknown as { __pageClicks: number }).__pageClicks,
  );
}

describe("interact capture bridge", () => {
  let browser: Awaited<ReturnType<typeof chromium.launch>>;
  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });
  afterAll(async () => {
    await browser.close();
  });

  it("is passive until Select turns it on, and Escape hands the page back", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);

    await frame.click("#card");
    expect(await pageClicks(frame)).toBe(1);
    expect(await messages(page, INTERACT_PICK)).toHaveLength(0);

    await post(page, { type: INTERACT_SELECT, active: true });
    await frame.click("#card");
    const pick = await waitForMessage(page, INTERACT_PICK);
    expect(await pageClicks(frame)).toBe(1);
    const chain = pick.chain as Array<{
      sourceId: string | null;
      tag: string;
      selector: string;
    }>;
    expect(chain.map((step) => step.sourceId)).toEqual(["card", "main"]);
    expect(itemAt(chain, 0)?.tag).toBe("div");
    expect(itemAt(chain, 0)?.selector).toBeTruthy();

    await frame.press("body", "Escape");
    await waitForMessage(page, INTERACT_CANCEL);
    await frame.click("#card");
    expect(await pageClicks(frame)).toBe(2);
    await page.close();
  });

  it("answers the editor's ping, so a page that loaded first can still say it is there", async () => {
    const page = await browser.newPage();
    await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await post(page, { type: INTERACT_PING });
    await page.waitForFunction(
      (type) =>
        (window as unknown as { __messages: Message[] }).__messages.filter(
          (message) => message.type === type,
        ).length === 2,
      INTERACT_READY,
    );
    await page.close();
  });

  it("inlines a running app's stylesheets and images when asked, so the copy needs no app", async () => {
    const page = await browser.newPage();
    await openRunningApp(page);
    await waitForMessage(page, INTERACT_READY);
    await post(page, {
      type: INTERACT_CAPTURE,
      requestId: 3,
      mode: "page",
      inlineResources: true,
    });
    const result = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    expect(result).toMatchObject({ requestId: 3, ok: true });
    const html = String(result.html);
    expect(html).toContain("padding: 24px");
    expect(html).toMatch(/url\("data:image\/png;base64,/);
    expect(html).toMatch(/<img[^>]*src="data:image\/png;base64,/);
    expect(html).not.toContain("/app.css");
    expect(html).not.toContain('src="/dot.png"');
    expect(html).not.toContain("data-agent-native-export-resource-failures");
    await page.close();
  });

  it("waits for a still-loading app to render before copying its page", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await frame.evaluate(() => {
      document.body.innerHTML =
        '<div role="status" aria-label="Loading application">Loading</div>';
      setTimeout(() => {
        document.body.innerHTML = "<main>Snow report</main>";
      }, 400);
    });
    await post(page, {
      type: INTERACT_CAPTURE,
      requestId: 10,
      mode: "visible",
    });
    const result = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    expect(result).toMatchObject({ requestId: 10, ok: true });
    expect(String(result.html)).toContain("Snow report");
    expect(String(result.html)).not.toContain("Loading application");

    await frame.evaluate(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div role="status" aria-label="Loading results">Loading</div>',
      );
      setTimeout(() => {
        document.querySelector('[aria-label="Loading results"]')?.remove();
      }, 3_000);
    });
    await post(page, { type: INTERACT_CAPTURE, requestId: 11, mode: "page" });
    await page.waitForFunction(() =>
      (window as unknown as { __messages: Message[] }).__messages.some(
        (message) => message.requestId === 11,
      ),
    );
    const loaded = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    expect(loaded).toMatchObject({ requestId: 11, ok: true });
    expect(String(loaded.html)).toContain("Loading results");
    await page.close();
  });

  it("leaves the app's empty toast region out of a copy", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await frame.evaluate(() => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<section aria-label="Notifications alt+T" tabindex="-1" aria-live="polite"><ol data-sonner-toaster></ol></section>',
      );
    });
    await post(page, { type: INTERACT_CAPTURE, requestId: 9, mode: "page" });
    const result = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    expect(result).toMatchObject({ requestId: 9, ok: true });
    expect(String(result.html)).toContain("Card");
    expect(String(result.html)).not.toContain("Notifications");
    await page.close();
  });

  it("reports a running app's page, state and each element's code location when asked", async () => {
    const page = await browser.newPage();
    await openRunningApp(page, { path: "/?an-state=empty&tab=open" });
    await waitForMessage(page, INTERACT_READY);
    await post(page, {
      type: INTERACT_CAPTURE,
      requestId: 5,
      mode: "page",
      codeLocations: true,
    });
    const result = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    const app = result.app as {
      location: unknown;
      elements: Record<string, { anchor: unknown }>;
    };
    expect(app.location).toEqual({
      route: "/?tab=open",
      state: "empty",
      width: 800,
    });
    expect(Object.values(app.elements)).toContainEqual({
      anchor: { file: "src/Card.tsx", line: 12, column: 5 },
    });
    await post(page, { type: INTERACT_CAPTURE, requestId: 6, mode: "page" });
    await page.waitForFunction(() =>
      (
        window as unknown as { __messages: Array<{ requestId?: number }> }
      ).__messages.some((message) => message.requestId === 6),
    );
    expect(
      itemAt(await messages(page, INTERACT_CAPTURE_RESULT), -1),
    ).not.toHaveProperty("app");
    await post(page, {
      type: "agent-native:review-anchor-at-point",
      correlationId: "pin-1",
      x: 30,
      y: 30,
      withSourceAnchor: true,
    });
    expect(
      await waitForMessage(page, "agent-native:review-anchor-at-point-result"),
    ).toMatchObject({
      correlationId: "pin-1",
      sourceAnchor: { file: "src/Card.tsx", line: 12, column: 5 },
    });
    await post(page, {
      type: "agent-native:review-source-elements",
      correlationId: "elements-1",
    });
    const found = await waitForMessage(
      page,
      "agent-native:review-source-elements-result",
    );
    expect(
      Object.values(found.elements as Record<string, object>),
    ).toContainEqual({
      anchor: { file: "src/Card.tsx", line: 12, column: 5 },
    });
    await page.close();
  });

  it("records a part's variant and the tokens its styles read, and no private ones", async () => {
    const page = await browser.newPage();
    await openRunningApp(page, { part: true });
    await waitForMessage(page, INTERACT_READY);
    await post(page, {
      type: INTERACT_CAPTURE,
      requestId: 7,
      mode: "page",
      codeLocations: true,
    });
    const result = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    const app = result.app as { elements: Record<string, unknown> };
    expect(Object.values(app.elements)).toContainEqual({
      anchor: { file: "src/Part.tsx", line: 3, column: 1 },
      variant: "soft",
      tokens: { "background-color": "--brand-9" },
    });
    await page.close();
  });

  it("refuses a running app capture whose resources go past the budget", async () => {
    const page = await browser.newPage();
    await openRunningApp(page, { largeImageBytes: 4_500_000 });
    await waitForMessage(page, INTERACT_READY);
    await post(page, {
      type: INTERACT_CAPTURE,
      requestId: 4,
      mode: "page",
      inlineResources: true,
    });
    expect(await waitForMessage(page, INTERACT_CAPTURE_RESULT)).toMatchObject({
      requestId: 4,
      ok: false,
      reason: "snapshot-too-large",
    });
    await page.close();
  });

  it("ignores a Select message that does not come from the editor", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await frame.evaluate((type) => {
      window.postMessage({ type, active: true }, "*");
    }, INTERACT_SELECT);
    await frame.click("#card");
    expect(await pageClicks(frame)).toBe(1);
    expect(await messages(page, INTERACT_PICK)).toHaveLength(0);
    await page.close();
  });

  it("captures the running page without the bridges or its own outline", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await post(page, { type: INTERACT_SELECT, active: true });
    await frame.hover("#card");
    await post(page, { type: INTERACT_CAPTURE, requestId: 7, mode: "page" });
    const result = await waitForMessage(page, INTERACT_CAPTURE_RESULT);
    expect(result).toMatchObject({
      requestId: 7,
      ok: true,
      viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 },
    });
    const html = result.html as string;
    expect(html).toContain('data-agent-native-node-id="card"');
    expect(html).toContain("rgb(1, 2, 3)");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("data-agent-native-interact-capture-overlay");
    expect(html).not.toContain("data-agent-native-capture-root");
    await page.close();
  });

  it.each([
    {
      name: "an app shell whose columns scroll inside a 100vh page",
      body: `<style>body{margin:0}</style><div style="height:100vh;display:flex;overflow:hidden"><section style="overflow:auto;height:100%"><div style="height:7000px">Column</div></section></div>`,
      documentHeight: 7000,
    },
    {
      name: "a page that clips its own overflow",
      body: `<style>html,body{overflow:hidden;margin:0}</style><div style="height:5000px">Tall</div>`,
      documentHeight: 600,
    },
    {
      name: "a document that scrolls",
      body: `<style>body{margin:0}</style><div style="height:2400px">Long</div>`,
      documentHeight: 2400,
    },
  ])(
    "reports the whole page as the document's scroll height for $name",
    async ({ body, documentHeight }) => {
      const page = await browser.newPage();
      await page.setContent(
        `<!doctype html><html><body><script>window.__messages = []; window.addEventListener("message", (e) => { if (e.source === document.querySelector("iframe").contentWindow) window.__messages.push(e.data); });</script><iframe sandbox="allow-scripts" style="width:800px;height:600px" srcdoc="${escapeAttribute(
          `<!doctype html><html><head></head><body>${body}${INTERACT_CAPTURE_BRIDGE_SCRIPT}</body></html>`,
        )}"></iframe></body></html>`,
      );
      await waitForMessage(page, INTERACT_READY);
      await post(page, { type: INTERACT_CAPTURE, requestId: 9, mode: "page" });
      expect(await waitForMessage(page, INTERACT_CAPTURE_RESULT)).toMatchObject(
        {
          requestId: 9,
          ok: true,
          viewport: { height: 600 },
          documentHeight,
        },
      );
      await page.close();
    },
  );

  it("anchors a comment to the element Select would pick, and reports where it moves while pins are shown", async () => {
    const page = await browser.newPage();
    await page.setContent(
      `<!doctype html><html><body><script>window.__messages = []; window.addEventListener("message", (e) => { if (e.source === document.querySelector("iframe").contentWindow) window.__messages.push(e.data); });</script><iframe sandbox="allow-scripts" style="width:800px;height:600px" srcdoc="${escapeAttribute(
        `<!doctype html><html><head><style>body{margin:0}#column{height:600px;overflow:auto}.card{height:80px;margin:8px}</style></head><body><main id="column"><div class="card">A</div><div class="card">B</div><div class="card" id="target">C</div><div style="height:2000px"></div></main>${INTERACT_CAPTURE_BRIDGE_SCRIPT}</body></html>`,
      )}"></iframe></body></html>`,
    );
    const handle = await page.waitForSelector("iframe");
    const frame = await handle.contentFrame();
    if (!frame) throw new Error("no Interact frame");
    await waitForMessage(page, INTERACT_READY);

    await post(page, { type: INTERACT_SELECT, active: true });
    await frame.click("#target");
    const pick = await waitForMessage(page, INTERACT_PICK);
    const picked = itemAt(pick.chain as Array<{ sourceId: string }>, 0);
    await post(page, { type: INTERACT_SELECT, active: false });

    await post(page, {
      type: "agent-native:review-anchor-at-point",
      correlationId: "hit",
      x: 100,
      y: 220,
    });
    const hit = await waitForMessage(
      page,
      "agent-native:review-anchor-at-point-result",
    );
    expect(hit).toMatchObject({
      correlationId: "hit",
      nodeId: picked?.sourceId,
      tagName: "div",
      rect: { top: 184, height: 80 },
      viewportWidth: 800,
      viewportHeight: 600,
    });
    expect(String(hit.hitSelector)).toBeTruthy();

    await frame.evaluate(() => {
      const column = document.getElementById("column");
      if (column) column.scrollTop = 100;
    });
    // fixed-sleep-ok: proves no layout report arrives while pins are not shown
    await page.waitForTimeout(50);
    expect(await messages(page, "agent-native:review-layout")).toHaveLength(0);

    await post(page, { type: INTERACT_REVIEW_WATCH, active: true });
    await waitForMessage(page, "agent-native:review-layout");
    const before = (await messages(page, "agent-native:review-layout")).length;
    await frame.evaluate(() => {
      const column = document.getElementById("column");
      if (column) column.scrollTop = 150;
    });
    await page.waitForFunction(
      ([type, count]) =>
        (window as unknown as { __messages: Message[] }).__messages.filter(
          (message) => message.type === type,
        ).length > Number(count),
      ["agent-native:review-layout", before] as const,
    );
    await post(page, {
      type: "agent-native:review-node-rects",
      correlationId: "rects",
      nodeIds: [picked?.sourceId, "missing"],
    });
    const rects = await waitForMessage(
      page,
      "agent-native:review-node-rects-result",
    );
    expect(rects).toMatchObject({
      correlationId: "rects",
      rects: { [String(picked?.sourceId)]: { top: 34, height: 80 } },
    });
    expect(Object.keys(rects.rects as object)).toEqual([picked?.sourceId]);

    await post(page, {
      type: "agent-native:review-selector-rects",
      correlationId: "selector",
      selector: hit.hitSelector,
    });
    expect(
      await waitForMessage(page, "agent-native:review-selector-rects-result"),
    ).toMatchObject({
      correlationId: "selector",
      selectorStatus: "matched",
      rect: { top: 34 },
    });

    await post(page, { type: INTERACT_REVIEW_WATCH, active: false });
    // fixed-sleep-ok: lets the frame take the stop before counting reports
    await page.waitForTimeout(50);
    const afterStop = (await messages(page, "agent-native:review-layout"))
      .length;
    await frame.evaluate(() => {
      const column = document.getElementById("column");
      if (column) column.scrollTop = 0;
    });
    // fixed-sleep-ok: proves no layout report arrives once pins are hidden
    await page.waitForTimeout(100);
    expect(await messages(page, "agent-native:review-layout")).toHaveLength(
      afterStop,
    );
    await page.close();
  });

  it("marks only the picked part, and refuses a part with nothing picked", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await post(page, { type: INTERACT_CAPTURE, requestId: 1, mode: "part" });
    expect(await waitForMessage(page, INTERACT_CAPTURE_RESULT)).toMatchObject({
      requestId: 1,
      ok: false,
      reason: "nothing-picked",
    });

    await post(page, { type: INTERACT_SELECT, active: true });
    await frame.click("#card");
    await waitForMessage(page, INTERACT_PICK);
    await post(page, { type: INTERACT_CAPTURE, requestId: 2, mode: "part" });
    await page.waitForFunction(
      (type) =>
        (window as unknown as { __messages: Message[] }).__messages.filter(
          (message) => message.type === type,
        ).length === 2,
      INTERACT_CAPTURE_RESULT,
    );
    const result = itemAt(await messages(page, INTERACT_CAPTURE_RESULT), 1);
    expect(result).toMatchObject({
      requestId: 2,
      ok: true,
      part: { nodeId: "card" },
    });
    const html = String(result?.html);
    expect(html.match(/data-agent-native-capture-root/g)).toHaveLength(1);
    expect(html).toMatch(/<div[^>]*data-agent-native-capture-root[^>]*>Card/);
    expect(
      await frame.evaluate(() =>
        document.querySelector("[data-agent-native-capture-root]"),
      ),
    ).toBeNull();
    await page.close();
  });

  it("reports the picked element's styles, previews a pin's styles, tracks it and puts it back", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await post(page, { type: INTERACT_SELECT, active: true });
    await frame.click("#card");
    const mark = await waitForMessage(page, INTERACT_MARK_STYLE);
    expect(mark).toMatchObject({
      text: "Card",
      layout: "block",
      styles: { color: "rgb(1, 2, 3)" },
    });

    await post(page, {
      type: INTERACT_PIN_STYLE,
      pin: "pin-1",
      selector: "#card",
      styles: { color: "rgb(200, 0, 0)", fontSize: "30px" },
    });
    const color = () =>
      frame.evaluate(
        () =>
          getComputedStyle(document.querySelector("#card") as Element).color,
      );
    await expect.poll(color).toBe("rgb(200, 0, 0)");
    const rects = await waitForMessage(page, INTERACT_PIN_RECTS);
    expect(
      (rects.rects as Record<string, { width: number }>)["pin-1"]?.width,
    ).toBeGreaterThan(0);

    await post(page, { type: INTERACT_PIN_CLEAR, pins: ["pin-1"] });
    await expect.poll(color).toBe("rgb(1, 2, 3)");
    expect(
      await frame.evaluate(() =>
        document.querySelector("#card")?.getAttribute("style"),
      ),
    ).toBeNull();
    await page.close();
  });

  it("edits a leaf's text in place and reports it on Enter, and re-picks a pin it is asked to focus", async () => {
    const page = await browser.newPage();
    const frame = await openInteractFrame(page);
    await waitForMessage(page, INTERACT_READY);
    await post(page, { type: INTERACT_SELECT, active: true });
    await frame.click("#card");
    await waitForMessage(page, INTERACT_MARK_STYLE);

    await post(page, {
      type: INTERACT_PIN_TEXT,
      pin: "pin-1",
      selector: "#card",
    });
    await frame.waitForSelector("#card[contenteditable]");
    await page.keyboard.type("Hello");
    await page.keyboard.press("Enter");
    expect(await waitForMessage(page, INTERACT_PIN_TEXT_RESULT)).toMatchObject({
      pin: "pin-1",
      text: "Hello",
    });
    expect(
      await frame.evaluate(() =>
        document.querySelector("#card")?.hasAttribute("contenteditable"),
      ),
    ).toBe(false);

    await frame.click("nav a");
    const before = (await messages(page, INTERACT_PICK)).length;
    await post(page, {
      type: INTERACT_PIN_FOCUS,
      pin: "pin-1",
      selector: "#card",
    });
    await page.waitForFunction(
      ([type, count]) =>
        (window as unknown as { __messages: Message[] }).__messages.filter(
          (message) => message.type === type,
        ).length > (count as number),
      [INTERACT_PICK, before] as const,
    );
    const pick = itemAt(await messages(page, INTERACT_PICK), -1);
    expect(
      (pick?.chain as Array<{ sourceId: string | null }>)[0]?.sourceId,
    ).toBe("card");

    await post(page, { type: INTERACT_PIN_CLEAR });
    await expect
      .poll(() =>
        frame.evaluate(() => document.querySelector("#card")?.textContent),
      )
      .toBe("Card");
    await page.close();
  });
});
