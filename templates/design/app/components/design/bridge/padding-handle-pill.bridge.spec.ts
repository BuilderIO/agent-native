import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedEditorChromeBridgeScript(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("board"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "true")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const FIXTURE = `<!doctype html><html><head><style>:root{--canvas-accent:blue;--canvas-accent-contrast:white}</style></head><body style="margin:0;height:1400px">
  <div data-agent-native-node-id="padded" data-an-primitive="frame"
       style="position:absolute;left:40px;top:40px;width:600px;height:300px;display:flex;padding:100px 0 0 20px;box-sizing:border-box;background:#fff">
    <div data-agent-native-node-id="child" style="width:200px;height:170px;background:#ddd"></div>
  </div>
</body></html>`;

const ROW = `<!doctype html><html><head><style>:root{--canvas-accent:blue;--canvas-accent-contrast:white;--canvas-spacing:magenta}</style></head><body style="margin:0;height:1400px">
  <div data-agent-native-node-id="row" data-an-primitive="frame"
       style="position:absolute;left:40px;top:80px;display:flex;gap:68px;padding:20px;background:#f0f0f0">
    <div data-agent-native-node-id="a" style="width:247px;height:140px;background:#fff"></div>
    <div data-agent-native-node-id="b" style="width:247px;height:140px;background:#fff"></div>
    <div data-agent-native-node-id="c" style="width:247px;height:140px;background:#fff"></div>
  </div>
</body></html>`;

describe("auto-layout padding handles", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  }, 60_000);

  it("stay hidden at rest and show as an outlined pill on the hovered side, or all of them while Alt is held", async () => {
    const page = await browser.newPage({
      viewport: { width: 900, height: 600 },
    });
    try {
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="padded"]',
          },
          "*",
        );
      });
      const frame = () =>
        page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
      for (let i = 0; i < 4; i++) await frame();
      const pills = () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLElement>(
              '[data-agent-native-spacing-line="padding"]',
            ),
          ]
            .filter((pill) => getComputedStyle(pill).display !== "none")
            .map((pill) => {
              const rect = pill.getBoundingClientRect();
              const style = getComputedStyle(pill);
              return {
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                centerX: Math.round((rect.left + rect.width / 2) / 4) * 4,
                centerY: Math.round((rect.top + rect.height / 2) / 4) * 4,
                radius: style.borderRadius,
                ring: style.boxShadow.includes("0px 0px 0px 1px"),
              };
            }),
        );

      await page.mouse.move(800, 500);
      for (let i = 0; i < 3; i++) await frame();
      expect(await pills()).toEqual([]);

      await page.mouse.move(200, 125);
      await page.mouse.move(200, 120);
      for (let i = 0; i < 3; i++) await frame();
      expect(await pills()).toEqual([
        {
          width: 24,
          height: 4,
          centerX: 340,
          centerY: 92,
          radius: "999px",
          ring: true,
        },
      ]);

      await page.keyboard.down("Alt");
      await page.mouse.move(400, 250);
      for (let i = 0; i < 3; i++) await frame();
      expect((await pills()).map((pill) => [pill.width, pill.height])).toEqual([
        [20, 4],
        [4, 20],
      ]);
      await page.keyboard.up("Alt");
      for (let i = 0; i < 3; i++) await frame();
      expect(await pills()).toEqual([]);

      await page.mouse.move(200, 125);
      await page.mouse.move(200, 120);

      await page.mouse.down();
      for (let i = 1; i <= 5; i++) {
        await page.mouse.move(200, 120 + i * 4);
        await frame();
      }
      await page.mouse.up();
      for (let i = 0; i < 3; i++) await frame();
      const paddingTop = await page.evaluate(() => {
        const padded = document.querySelector(
          '[data-agent-native-node-id="padded"]',
        );
        if (!padded) throw new Error("padded frame missing");
        return getComputedStyle(padded).paddingTop;
      });
      expect(paddingTop).not.toBe("100px");
    } finally {
      await page.close();
    }
  }, 60000);

  it("work like Figma: the whole band and every gap respond to hover, and a drag keeps its band lit", async () => {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 360 },
    });
    try {
      await page.setContent(ROW);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="row"]',
          },
          "*",
        );
      });
      const frame = () =>
        page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
      for (let i = 0; i < 4; i++) await frame();
      const lit = () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLElement>(
              "[data-agent-native-spacing-hatch]",
            ),
          ]
            .filter(
              (hatch) => getComputedStyle(hatch).backgroundImage !== "none",
            )
            .map((hatch) => {
              const rect = hatch.getBoundingClientRect();
              return `${hatch.getAttribute("data-agent-native-spacing-hatch")}@${Math.round(rect.x)},${Math.round(rect.y)}${getComputedStyle(hatch).outlineStyle === "solid" ? "+outline" : ""}`;
            }),
        );

      await page.mouse.move(290, 92);
      await page.mouse.move(300, 90);
      for (let i = 0; i < 3; i++) await frame();
      expect(await lit()).toEqual(["padding@40,80"]);
      const bands = await page.evaluate(() => {
        const row = document.querySelector('[data-agent-native-node-id="row"]');
        if (!row) throw new Error("row missing");
        const frame = row.getBoundingClientRect();
        return [
          ...document.querySelectorAll<HTMLElement>(
            '[data-agent-native-spacing-hatch="padding"]',
          ),
        ].map((hatch) => {
          const band = hatch.getBoundingClientRect();
          return [
            band.left - frame.left,
            band.top - frame.top,
            frame.right - band.right,
            frame.bottom - band.bottom,
          ].map((gap) => Math.round(gap * 2) / 2);
        });
      });
      expect(bands).toEqual([
        [0, 0, 0, 160],
        [0, 160, 0, 0],
        [0, 0, 897, 0],
        [897, 0, 0, 0],
      ]);

      await page.mouse.move(326, 125);
      await page.mouse.move(328, 120);
      for (let i = 0; i < 3; i++) await frame();
      expect(await lit()).toEqual(["gap@307,100", "gap@622,100"]);

      await page.mouse.move(290, 92);
      await page.mouse.move(300, 90);
      await page.mouse.down();
      for (let i = 1; i <= 5; i++) {
        await page.mouse.move(300, 90 + i * 4);
        await frame();
      }
      expect(await lit()).toEqual(["padding@40,80+outline"]);
      await page.mouse.up();
      for (let i = 0; i < 3; i++) await frame();
      const paddingTop = await page.evaluate(() => {
        const row = document.querySelector('[data-agent-native-node-id="row"]');
        if (!row) throw new Error("row missing");
        return getComputedStyle(row).paddingTop;
      });
      expect(paddingTop).toBe("40px");
    } finally {
      await page.close();
    }
  }, 60000);
});
