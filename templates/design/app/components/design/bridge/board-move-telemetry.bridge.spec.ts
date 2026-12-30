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

const FIXTURE = `<!doctype html><html><head><style>@keyframes pulse{from{opacity:.6}to{opacity:1}}</style></head><body style="margin:0;height:1400px">
  <div data-agent-native-node-id="shader-frame" data-an-primitive="frame"
       style="position:absolute;left:30px;top:280px;width:240px;height:160px;background:#3b82f6;animation:pulse 120ms linear infinite alternate"></div>
</body></html>`;

const MOVES = 40;

describe("a board frame whose shader runtime animates and reports status every frame", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  }, 60_000);

  it("does not re-post the board selection rect for status writes, idle or mid-move", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(FIXTURE);
      await page.evaluate(() => {
        const counts = { rect: 0 };
        (window as unknown as { __rect: { rect: number } }).__rect = counts;
        const post = window.postMessage.bind(window);
        window.postMessage = ((
          message: { type?: string },
          ...rest: unknown[]
        ) => {
          if (message.type === "agent-native:board-selection-rect") {
            counts.rect += 1;
          }
          return post(message, ...(rest as unknown as [string]));
        }) as typeof window.postMessage;
        const layer = document.querySelector<HTMLElement>(
          "[data-agent-native-node-id]",
        );
        if (!layer) throw new Error("fixture layer missing");
        // Start the pulse only after the bridge is listening and the frame is selected.
        layer.style.animationName = "none";
        let tick = 0;
        const write = () => {
          tick += 1;
          layer.setAttribute("data-an-native-frames", String(tick));
          layer.setAttribute("data-an-native-status", `painted-${tick}`);
          requestAnimationFrame(write);
        };
        requestAnimationFrame(write);
      });
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="shader-frame"]',
          },
          "*",
        );
      });
      const frame = () =>
        page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
      for (let i = 0; i < 4; i++) await frame();
      const rects = () =>
        page.evaluate(
          () => (window as unknown as { __rect: { rect: number } }).__rect.rect,
        );

      await page.evaluate(() => {
        const layer = document.querySelector<HTMLElement>(
          "[data-agent-native-node-id]",
        );
        if (!layer) throw new Error("fixture layer missing");
        return new Promise<void>((resolve) => {
          // The bridge tracks overlays for one second from animationstart.
          // Delay the pulse so measuring from page load would sample that work.
          layer.addEventListener(
            "animationstart",
            () => window.setTimeout(resolve, 1500),
            { once: true },
          );
          window.setTimeout(() => {
            layer.style.animationName = "pulse";
          }, 1375);
        });
      });
      const idleBefore = await rects();
      expect(idleBefore).toBeGreaterThan(0);
      for (let i = 0; i < 30; i++) await frame();
      const idle = (await rects()) - idleBefore;

      await page.mouse.move(150, 360);
      await page.mouse.down();
      await page.mouse.move(160, 365, { steps: 2 });
      await frame();
      const moveBefore = await rects();
      for (let i = 0; i < MOVES; i++) {
        await page.mouse.move(160 + i * 5, 365 + i * 2);
        if (i % 5 === 0) {
          await page.evaluate(() => {
            const layer = document.querySelector<HTMLElement>(
              "[data-agent-native-node-id]",
            );
            if (!layer) throw new Error("fixture layer missing");
            layer.style.animationName =
              layer.style.animationName === "pulse" ? "none" : "pulse";
          });
        }
        await frame();
      }
      const move = (await rects()) - moveBefore;
      await page.mouse.up();

      expect(idle).toBe(0);
      expect(move).toBe(0);
    } finally {
      await page.close();
    }
  }, 60000);

  it("moves a selected frame dragged by its name label, announcing the move before the frame moves", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        const layer = document.querySelector<HTMLElement>(
          "[data-agent-native-node-id]",
        );
        if (!layer) throw new Error("fixture layer missing");
        const seen: string[] = [];
        (window as unknown as { __seen: string[] }).__seen = seen;
        window.addEventListener("agent-native:layer-move-change", () => {
          const moving = (
            window as Window & { __agentNativeLayerMoveActive?: boolean }
          ).__agentNativeLayerMoveActive;
          seen.push(`${moving}@${layer.getBoundingClientRect().left}`);
        });
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="shader-frame"]',
          },
          "*",
        );
      });
      const frame = () =>
        page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
      for (let i = 0; i < 4; i++) await frame();
      const box = () =>
        page.evaluate(() => {
          const layer = document.querySelector("[data-agent-native-node-id]");
          if (!layer) throw new Error("fixture layer missing");
          const rect = layer.getBoundingClientRect();
          return { left: rect.left, width: rect.width, height: rect.height };
        });
      const before = await box();
      const label = await page
        .locator("[data-agent-native-frame-label]")
        .first()
        .boundingBox();
      if (!label) throw new Error("frame label missing");
      await page.mouse.move(label.x + 4, label.y + label.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(label.x + 4 + i * 6, label.y + label.height / 2);
        await frame();
      }
      const mid = await box();
      await page.mouse.up();
      await frame();
      const seen = await page.evaluate(
        () => (window as unknown as { __seen: string[] }).__seen,
      );

      expect(mid.left).toBeCloseTo(before.left + 72, 0);
      expect(mid.width).toBe(before.width);
      expect(mid.height).toBe(before.height);
      expect(seen[0]).toBe(`true@${before.left}`);
      expect(seen[seen.length - 1]?.startsWith("false@")).toBe(true);
    } finally {
      await page.close();
    }
  }, 60000);
});
