import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedEditorChromeBridgeScript(chromeScale: number): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", String(chromeScale))
    .replace("__EDITOR_CHROME_SCALE_Y__", String(chromeScale))
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("live-screen"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

function fixture(contentTransform: string): string {
  return `<!doctype html><html><body style="margin:0">
  <div id="stage" style="position:absolute;left:0;top:0;width:900px;height:700px;transform-origin:0 0;transform:${contentTransform}">
    <div data-agent-native-node-id="plain" style="position:absolute;left:40px;top:40px;width:120px;height:80px;background:#3b82f6"></div>
    <div data-agent-native-node-id="tiny" style="position:absolute;left:200px;top:60px;width:2px;height:2px;background:#111"></div>
    <div data-agent-native-node-id="rotated" style="position:absolute;left:260px;top:40px;width:100px;height:60px;transform:rotate(30deg);background:#a855f7"></div>
    <div data-agent-native-node-id="scroller" style="position:absolute;left:40px;top:200px;width:300px;height:160px;overflow:auto;background:#e5e7eb">
      <div style="position:relative;height:600px">
        <div data-agent-native-node-id="scrolled" style="position:absolute;left:20px;top:100px;width:110px;height:50px;background:#f97316"></div>
      </div>
    </div>
    <div data-agent-native-node-id="scaled" style="position:absolute;left:420px;top:200px;width:100px;height:100px;transform:scale(1.5);transform-origin:0 0;background:#10b981"></div>
  </div>
</body></html>`;
}

type Box = { left: number; top: number; width: number; height: number };

async function passivePlacement(contentTransform: string, chromeScale: number) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 900, height: 700 },
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setContent(fixture(contentTransform));
    await page.evaluate(() => {
      const scroller = document.querySelector(
        '[data-agent-native-node-id="scroller"]',
      ) as HTMLElement;
      scroller.scrollTop = 60;
    });
    await page.addScriptTag({
      content: hydratedEditorChromeBridgeScript(chromeScale),
    });
    let selectedCount = 0;
    const finalMessage = new Promise<void>((resolve) => {
      void page.exposeFunction(
        "__marqueeDone",
        (message: { payload?: unknown[]; intent?: { final?: boolean } }) => {
          if (!message.intent?.final) return;
          selectedCount = message.payload?.length ?? 0;
          resolve();
        },
      );
    });
    await page.evaluate(() => {
      window.addEventListener("message", (e: MessageEvent) => {
        if (e.data?.type === "agent-native:layer-marquee-selection") {
          (
            window as Window & { __marqueeDone?: (data: unknown) => void }
          ).__marqueeDone?.(e.data);
        }
      });
    });
    await page.mouse.move(5, 5);
    await page.keyboard.down("Meta");
    await page.mouse.down();
    await page.mouse.move(890, 690, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up("Meta");
    await finalMessage;
    const measured = await page.evaluate(() => {
      const boxOf = (style: CSSStyleDeclaration) => ({
        left: parseFloat(style.left),
        top: parseFloat(style.top),
        width: parseFloat(style.width),
        height: parseFloat(style.height),
        transform: style.transform,
      });
      const overlays = Array.from(
        document.querySelectorAll(
          '[data-agent-native-edit-overlay="multi-selection"]:not([data-agent-native-multi-selection-bounds])',
        ),
      )
        .filter((overlay) => (overlay as HTMLElement).style.display !== "none")
        .map((overlay) => boxOf((overlay as HTMLElement).style));
      const expected = Array.from(
        document.querySelectorAll("#stage, #stage *"),
      ).map((el) => {
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const matrix = new DOMMatrixReadOnly(cs.transform);
        const rotation = (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
        const w = parseFloat((el as HTMLElement).style.width || cs.width);
        const h = parseFloat((el as HTMLElement).style.height || cs.height);
        if (Math.abs(rotation) >= 0.01) {
          const radians = (rotation * Math.PI) / 180;
          const scale =
            rect.width /
            (w * Math.abs(Math.cos(radians)) + h * Math.abs(Math.sin(radians)));
          const width = w * scale;
          const height = h * scale;
          return {
            left: rect.left + rect.width / 2 - width / 2,
            top: rect.top + rect.height / 2 - height / 2,
            width,
            height,
            transform: `rotate(${rotation}deg)`,
          };
        }
        const padX = rect.width < 4 ? 2 : 0;
        const padY = rect.height < 4 ? 2 : 0;
        return {
          left: rect.left - padX,
          top: rect.top - padY,
          width: rect.width + padX * 2,
          height: rect.height + padY * 2,
          transform: "",
        };
      });
      return { overlays, expected };
    });
    expect(errors).toEqual([]);
    return { ...measured, selectedCount };
  } finally {
    await browser.close();
  }
}

function matches(actual: Box, expected: Box): boolean {
  return (
    Math.abs(actual.left - expected.left) < 0.6 &&
    Math.abs(actual.top - expected.top) < 0.6 &&
    Math.abs(actual.width - expected.width) < 0.6 &&
    Math.abs(actual.height - expected.height) < 0.6
  );
}

describe("passive selection overlays after a marquee", () => {
  for (const [name, transform, chromeScale] of [
    ["unscaled", "none", 1],
    ["content scaled down", "scale(0.5)", 1],
    ["content scaled up with chrome counter-scale", "scale(1.75)", 1.75],
  ] as const) {
    it(`place every selected layer on its own box (${name})`, async () => {
      const { overlays, expected, selectedCount } = await passivePlacement(
        transform,
        chromeScale,
      );
      expect(selectedCount).toBeGreaterThanOrEqual(5);
      expect(overlays).toHaveLength(selectedCount - 1);
      const remaining = [...expected];
      for (const overlay of overlays) {
        const index = remaining.findIndex((box) => matches(overlay, box));
        expect(
          index,
          `overlay ${JSON.stringify(overlay)} matches no selected layer`,
        ).toBeGreaterThanOrEqual(0);
        remaining.splice(index, 1);
      }
    });
  }
});
