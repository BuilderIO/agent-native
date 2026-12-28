import { chromium, type Browser, type Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

type BridgeMessage = {
  type?: string;
  memberSelectors?: string[];
  payload?: { sourceId?: string };
};

const SHAPES = 600;
const SHAPE_SELECTORS = Array.from(
  { length: SHAPES },
  (_, index) => `[data-agent-native-node-id="shape-${index}"]`,
);
const LARGE_DRAWING = `<!doctype html><html><body style="margin:0">
  <svg data-agent-native-node-id="drawing" width="600" height="400">${Array.from(
    { length: SHAPES },
    (_, index) =>
      `<rect data-agent-native-node-id="shape-${index}" x="${(index % 30) * 20}" y="${Math.floor(index / 30) * 20}" width="10" height="10"/>`,
  ).join("")}</svg>
</body></html>`;
const FREE_LAYER = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="box-a"
       style="position:absolute;left:30px;top:280px;width:120px;height:80px;background:#3b82f6"></div>
</body></html>`;

function hydratedBridge(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("live-screen"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "true")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

async function openScreen(page: Page, html: string) {
  await page.setContent(html);
  await page.addScriptTag({ content: hydratedBridge() });
  return page.evaluateHandle(() => {
    const messages: BridgeMessage[] = [];
    window.addEventListener("message", (event: MessageEvent<BridgeMessage>) =>
      messages.push(event.data),
    );
    return messages;
  });
}

describe("selecting layers", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 30_000);

  afterAll(async () => {
    await browser.close();
  });

  it("only selects a layer when a press is released in place", async () => {
    const page = await browser.newPage();
    const messages = await openScreen(page, FREE_LAYER);
    const box = page.locator('[data-agent-native-node-id="box-a"]');
    const before = await box.evaluate((element) => element.outerHTML);

    await page.mouse.move(90, 320);
    await page.mouse.down();
    await page.mouse.move(91, 321);
    await page.mouse.up();
    await page.waitForFunction(
      (seen) => seen.some(({ type }) => type === "element-select"),
      messages,
    );
    await page.evaluate(() => window.postMessage({ type: "test-end" }, "*"));
    await page.waitForFunction(
      (seen) => seen.some(({ type }) => type === "test-end"),
      messages,
    );

    const seen = await messages.jsonValue();
    expect(
      seen.find(({ type }) => type === "element-select")?.payload?.sourceId,
    ).toBe("box-a");
    const types = seen.map(({ type }) => type);
    expect(types).not.toContain("agent-native:cross-screen-drag");
    expect(types).not.toContain("visual-style-change");
    expect(await box.evaluate((element) => element.outerHTML)).toBe(before);
    await page.close();
  });

  it("selects every shape of a large drawing without searching it once per shape", async () => {
    const page = await browser.newPage();
    const messages = await openScreen(page, LARGE_DRAWING);
    const counts = await page.evaluateHandle(() => {
      const reads = { searches: 0, tagNames: 0 };
      const search = Document.prototype.querySelectorAll;
      Document.prototype.querySelectorAll = function (
        this: Document,
        selector: string,
      ) {
        reads.searches += 1;
        return search.call(this, selector);
      };
      const tagName = Object.getOwnPropertyDescriptor(
        Element.prototype,
        "tagName",
      )?.get;
      Object.defineProperty(Element.prototype, "tagName", {
        configurable: true,
        get(this: Element): string {
          reads.tagNames += 1;
          return tagName?.call(this);
        },
      });
      return reads;
    });

    await page.evaluate((selectors) => {
      window.postMessage(
        { type: "select-element", selector: selectors[0] },
        "*",
      );
      window.postMessage(
        {
          type: "select-elements",
          selectorGroups: selectors.map((selector) => [selector]),
        },
        "*",
      );
    }, SHAPE_SELECTORS);
    await page.waitForFunction(
      ({ seen, count }) =>
        seen.some(({ memberSelectors }) => memberSelectors?.length === count),
      { seen: messages, count: SHAPES },
    );

    const { searches, tagNames } = await counts.jsonValue();
    const selected = (await messages.jsonValue()).find(
      ({ memberSelectors }) => memberSelectors?.length === SHAPES,
    );
    expect(selected?.memberSelectors).toEqual(SHAPE_SELECTORS);
    expect(searches).toBeLessThan(SHAPES / 2);
    expect(tagNames).toBeLessThan(SHAPES * SHAPES);
    await page.close();
  });
});
