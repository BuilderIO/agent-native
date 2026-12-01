import { chromium, type Frame, type Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  INTERACT_CANCEL,
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  INTERACT_PICK,
  INTERACT_READY,
  INTERACT_SELECT,
} from "../../../../shared/interact-capture";
import { itemAt } from "../../../../shared/item-at";
import { buildInteractPreviewDocument } from "../design-canvas/interact-document";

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
});
