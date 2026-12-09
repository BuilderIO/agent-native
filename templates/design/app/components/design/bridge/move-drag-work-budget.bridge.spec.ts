import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedEditorChromeBridgeScript(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("live-screen"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const FILLER = Array.from(
  { length: 300 },
  (_, i) =>
    `<div data-agent-native-node-id="f${i}" style="position:absolute;left:${(i % 20) * 60}px;top:${500 + Math.floor(i / 20) * 40}px;width:50px;height:30px;background:#ddd"></div>`,
).join("");

const FIXTURE = `<!doctype html><html><body style="margin:0;height:1400px">
  <div data-agent-native-node-id="box-a"
       style="position:absolute;left:30px;top:280px;width:120px;height:80px;background:#3b82f6"></div>${FILLER}
</body></html>`;

const MOVES = 60;

declare global {
  interface Window {
    __counts: Record<string, number | undefined>;
  }
}

describe("an in-screen layer move does bounded work per pointer tick", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  }, 60_000);

  it("bounds layout reads, hit tests and host messages and keeps the selection box on the layer", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(FIXTURE);
      await page.evaluate(() => {
        const counts: Record<string, number | undefined> = {};
        window.__counts = counts;
        const bump = (key: string) => {
          counts[key] = (counts[key] ?? 0) + 1;
        };
        const wrap = <T extends object>(
          proto: T,
          name: keyof T & string,
          label: string,
        ) => {
          const original = proto[name] as unknown as (
            ...args: unknown[]
          ) => unknown;
          Object.defineProperty(proto, name, {
            configurable: true,
            writable: true,
            value(this: unknown, ...args: unknown[]) {
              bump(label);
              return original.apply(this, args);
            },
          });
        };
        wrap(Element.prototype, "getBoundingClientRect", "layoutRead");
        wrap(Document.prototype, "elementsFromPoint", "hitTest");
        wrap(Document.prototype, "elementFromPoint", "hitTest");
        wrap(Element.prototype, "querySelectorAll", "subtreeScan");
        wrap(Document.prototype, "querySelectorAll", "subtreeScan");
        wrap(window, "getComputedStyle", "styleRead");
        const post = window.postMessage.bind(window);
        window.postMessage = ((
          message: { type?: string },
          ...rest: unknown[]
        ) => {
          bump(`post:${message.type}`);
          return post(message, ...(rest as unknown as [string]));
        }) as typeof window.postMessage;
      });
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="box-a"]',
          },
          "*",
        );
      });
      const frame = () =>
        page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
      await frame();
      await page.mouse.move(90, 320);
      await page.mouse.down();
      await page.mouse.move(100, 330, { steps: 2 });
      await frame();
      await frame();
      await page.evaluate(() => {
        for (const key of Object.keys(window.__counts)) {
          delete window.__counts[key];
        }
      });
      const lag: number[] = [];
      for (let i = 0; i < MOVES; i++) {
        await page.mouse.move(100 + i * 5, 330 + i * 2);
        lag.push(
          await page.evaluate(
            () =>
              new Promise<number>((resolve) =>
                requestAnimationFrame(() => {
                  const box = document
                    .querySelector('[data-agent-native-node-id="box-a"]')
                    ?.getBoundingClientRect();
                  const chrome = document
                    .querySelector(
                      '[data-agent-native-edit-overlay="selection"]',
                    )
                    ?.getBoundingClientRect();
                  if (!box || !chrome) return resolve(Infinity);
                  resolve(
                    Math.max(
                      Math.abs(box.left - chrome.left),
                      Math.abs(box.top - chrome.top),
                    ),
                  );
                }),
              ),
          ),
        );
      }
      await frame();
      await frame();
      const counts = await page.evaluate(() => window.__counts);
      await page.mouse.up();

      expect((counts.layoutRead ?? 0) / MOVES).toBeLessThanOrEqual(10);
      expect((counts.styleRead ?? 0) / MOVES).toBeLessThanOrEqual(4);
      expect((counts.subtreeScan ?? 0) / MOVES).toBeLessThanOrEqual(2);
      expect((counts.hitTest ?? 0) / MOVES).toBeLessThanOrEqual(1);
      expect(counts["post:agent-native:screen-selection-bounds"]).toBe(
        undefined,
      );
      expect(Math.max(...lag)).toBeLessThan(2);
    } finally {
      await page.close();
    }
  }, 60000);
});
