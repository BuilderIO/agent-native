import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

/**
 * Selecting a short element and immediately dragging it from
 * its own center must start a MOVE, never a resize. Reported by Steve: a
 * freshly created text wordmark couldn't be dragged — the pointer moved
 * 200px+ horizontally with zero net `left` change, because the drag landed
 * on the south edge-resize handle instead of the shield.
 *
 * Root cause: applySelectionHandleHitGeometry's clamp of each handle's
 * inward reach is correct at rest (it leaves the central 50% of a short
 * element free, per multi-screen/handle-hit-zones.ts's own tested
 * invariant). But the handle spans are singletons reused across every
 * selection, and their geometry properties carry a 150ms CSS transition
 * meant only to ease a same-element chrome-scale (zoom) change. Selecting a
 * DIFFERENT element reuses those same spans, so the transition instead
 * eases from the PREVIOUS target's geometry to the new one — including from
 * the null-element page-load call, whose unclamped nominal reach can be
 * several times the new element's own half-height. A click landing inside
 * that ~150ms window can hit the transiently oversized handle even though
 * the settled geometry is safe.
 *
 * Runs the real generated bridge in a real browser: hit-testing and CSS
 * transitions need a real layout/paint engine, not happy-dom's stub.
 */
function hydratedEditorChromeBridgeScript(zoomFactor: number): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", String(zoomFactor))
    .replace("__EDITOR_CHROME_SCALE_Y__", String(zoomFactor))
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("live-screen"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const FIXTURE = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="screen" style="position:absolute;left:10px;top:10px;width:800px;height:600px;background:#333"></div>
  <div data-agent-native-node-id="wordmark" style="position:absolute;left:900px;top:100px;width:70px;height:19.1875px;background:#111827"></div>
</body></html>`;
const ZOOM_FACTOR = 1 / 3.1858;
const AXIS_ALIGNED_TRANSFORM_FIXTURE = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="wordmark" style="position:absolute;left:300px;top:100px;width:70px;height:19.1875px;background:#111827;transform:translate(80px, 30px) scale(1.4, 0.8)"></div>
</body></html>`;

describe("selection handle hit geometry", () => {
  it("keeps a pill frame's spacing ticks, outline, and radius independently actionable", async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(`<style>:root{--design-editor-accent-color:blue;--design-editor-accent-contrast-color:white}*{box-sizing:border-box}body{margin:0;padding:80px;display:flex}
        #pill{width:144px;height:40px;border-radius:999px;background:purple;margin:16px;padding:6px 16px}</style>
        <div id="pill" data-an-primitive="frame" data-agent-native-node-id="pill">Get started →</div>`);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript(1) });
      await page.mouse.click(168, 116);
      await page.mouse.move(170, 116);
      expect(
        await page.locator("[data-agent-native-radius-handle]:visible").count(),
      ).toBe(1);
      const pill = page.locator("#pill");
      const drag = async (x: number, y: number, dx: number, dy: number) => {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 3 });
      };
      const cancel = async () => {
        await page.keyboard.press("Escape");
        await page.mouse.up();
      };
      const corner = page.locator('[data-agent-native-edit-handle="nw"]');
      const background = (el: Element) => getComputedStyle(el).backgroundColor;
      expect(await corner.evaluate(background)).toBe("rgba(0, 0, 0, 0)");
      expect(await corner.locator("span").evaluate(background)).toBe(
        "rgb(255, 255, 255)",
      );
      await page.evaluate(() =>
        window.postMessage(
          {
            type: "set-editor-chrome-scale",
            scaleX: 1,
            scaleY: 1,
            spacingLabels: { padding: "Innenabstand", margin: "Außenabstand" },
          },
          "*",
        ),
      );
      const badge = page.locator("[data-agent-native-spacing-badge]");
      await page.mouse.move(168, 99);
      expect(await badge.textContent()).toBe("Innenabstand 6px");
      const paddingColor = await badge.evaluate(background);
      await page.mouse.move(168, 88);
      expect(await badge.textContent()).toBe("Außenabstand 16px");
      expect(await badge.evaluate(background)).not.toBe(paddingColor);
      await drag(168, 99, 0, 4);
      expect(await pill.evaluate((el) => getComputedStyle(el).paddingTop)).toBe(
        "10px",
      );
      await cancel();
      await drag(168, 88, 0, 4);
      expect(await pill.evaluate((el) => getComputedStyle(el).marginTop)).toBe(
        "12px",
      );
      await cancel();
      await page.mouse.move(168, 88);
      const highlights = page.locator("[data-agent-native-spacing-hatch]");
      const hasHighlight = () =>
        highlights.evaluateAll((nodes) =>
          nodes.some((el) => getComputedStyle(el).backgroundImage !== "none"),
        );
      expect(await hasHighlight()).toBe(true);
      await page.mouse.move(168, 96);
      expect(await hasHighlight()).toBe(false);
      await drag(168, 96, 4, -4);
      expect(
        await pill.evaluate((el) => [
          getComputedStyle(el).width,
          getComputedStyle(el).height,
        ]),
      ).toEqual(["144px", "44px"]);
      await cancel();
      await drag(240, 116, 4, 4);
      expect(
        await pill.evaluate((el) => [
          getComputedStyle(el).width,
          getComputedStyle(el).height,
        ]),
      ).toEqual(["148px", "40px"]);
      await cancel();
      const knob = await page
        .locator('[data-agent-native-radius-handle="nw"]')
        .boundingBox();
      if (!knob) throw new Error("Missing frame radius knob");
      await drag(knob.x + knob.width / 2, knob.y + knob.height / 2, -4, -4);
      await page.mouse.up();
      expect(
        await pill.evaluate((el) => getComputedStyle(el).borderRadius),
      ).toBe("16px");
    } finally {
      await browser.close();
    }
  });

  it("expands both dimensions from either side of a corner while leaving the radius knob operable", async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(
        '<div id="shape" data-an-primitive="rectangle" data-agent-native-node-id="shape" style="position:absolute;left:150px;top:150px;width:200.375px;height:120.25px;background:tomato"></div>',
      );
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript(1) });
      const shape = page.locator("#shape");
      await page.mouse.click(250, 210);
      for (const offset of [-8, 8]) {
        const before = await shape.boundingBox();
        if (!before) throw new Error("Missing shape bounds");
        const x = before.x + offset;
        const y = before.y + offset;
        await page.mouse.move(x, y);
        expect(
          await page.evaluate(
            ({ x, y }) => {
              const hit = document.elementFromPoint(x, y);
              return hit && getComputedStyle(hit).cursor;
            },
            { x, y },
          ),
        ).toBe("nwse-resize");
        await page.mouse.down();
        expect(await shape.boundingBox()).toEqual(before);
        await page.mouse.move(x, y);
        expect(await shape.boundingBox()).toEqual(before);
        await page.mouse.move(x - 1, y - 1);
        expect(await shape.boundingBox()).toEqual(before);
        await page.mouse.move(x - 5, y - 5);
        await page.mouse.up();
        expect(await shape.boundingBox()).toEqual({
          x: before.x - 5,
          y: before.y - 5,
          width: before.width + 5,
          height: before.height + 5,
        });
      }
      const selectedBounds = await shape.boundingBox();
      if (!selectedBounds) throw new Error("Missing selected bounds");
      for (const corner of ["nw", "ne", "se", "sw"]) {
        const knob = page.locator(
          `[data-agent-native-radius-handle="${corner}"]`,
        );
        const bounds = await knob.boundingBox();
        if (!bounds) throw new Error(`Missing radius knob at ${corner}`);
        const x = bounds.x + bounds.width / 2;
        const y = bounds.y + bounds.height / 2;
        const insetX = corner.includes("w")
          ? x - selectedBounds.x
          : selectedBounds.x + selectedBounds.width - x;
        const insetY = corner.includes("n")
          ? y - selectedBounds.y
          : selectedBounds.y + selectedBounds.height - y;
        expect(insetX).toBeCloseTo(insetY, 1);
        await page.mouse.move(x, y);
        const overlapsResize = await page.evaluate(
          ({ x, y, radius }) => {
            return Array.from(
              { length: 32 },
              (_, index) => (index * Math.PI) / 16,
            ).some((angle) => {
              return document
                .elementsFromPoint(
                  x + radius * Math.cos(angle),
                  y + radius * Math.sin(angle),
                )
                .some((el) =>
                  el.matches(
                    "[data-agent-native-edit-handle],[data-agent-native-edge-handle]",
                  ),
                );
            });
          },
          { x, y, radius: bounds.width / 2 },
        );
        expect(overlapsResize).toBe(false);
      }
      const knob = page.locator('[data-agent-native-radius-handle="nw"]');
      const bounds = await knob.boundingBox();
      if (!bounds) throw new Error("Missing radius knob");
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 6, y + 6);
      await page.mouse.up();
      expect(
        await shape.evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
      ).toBe("6px");
    } finally {
      await browser.close();
    }
  });

  it("picks a neighbor outside a rotated corner but inside the selection's bounding rectangle", async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent(
        '<div id="shape" data-agent-native-node-id="shape" style="position:absolute;left:200px;top:160px;width:320px;height:200px;background:tomato;transform:rotate(30deg)"></div><div id="neighbor" data-agent-native-node-id="neighbor" style="position:absolute;left:256px;top:93px;width:10px;height:9px;background:navy"></div>',
      );
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript(1) });
      await page.mouse.click(360, 260);
      const overlay = page.locator(
        '[data-agent-native-edit-overlay="selection"]',
      );
      const neighbor = await page.locator("#neighbor").boundingBox();
      if (!neighbor) throw new Error("Missing neighbor bounds");
      const x = neighbor.x + neighbor.width / 2;
      const y = neighbor.y + neighbor.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.click(x, y);
      await expect.poll(() => overlay.boundingBox()).toEqual(neighbor);
    } finally {
      await browser.close();
    }
  });

  it("dragging a just-selected short element from its own center never starts a resize", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 1400, height: 1000 },
      });
      await page.setContent(FIXTURE);
      await page.addScriptTag({
        content: hydratedEditorChromeBridgeScript(ZOOM_FACTOR),
      });

      const screenBox = (await page
        .locator('[data-agent-native-node-id="screen"]')
        .boundingBox())!;
      await page.mouse.click(
        screenBox.x + screenBox.width / 2,
        screenBox.y + screenBox.height / 2,
      );
      await page.waitForTimeout(300);

      const box = (await page
        .locator('[data-agent-native-node-id="wordmark"]')
        .boundingBox())!;
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await page.mouse.click(cx, cy);

      const hitAttr = await page.evaluate(
        ([x, y]) => {
          const hit = document.elementFromPoint(x, y);
          return hit
            ? (hit.getAttribute("data-agent-native-edge-handle") ??
                hit.getAttribute("data-agent-native-edit-handle"))
            : null;
        },
        [cx, cy],
      );

      expect(hitAttr).toBeNull();
    } finally {
      await browser.close();
    }
  });

  it("recomputes stale scaled handles before moving a resized runtime node", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 1400, height: 1000 },
      });
      await page.setContent(FIXTURE);
      await page.addScriptTag({
        content: hydratedEditorChromeBridgeScript(ZOOM_FACTOR),
      });

      const el = page.locator('[data-agent-native-node-id="wordmark"]');
      const initialBox = (await el.boundingBox())!;
      await page.mouse.click(
        initialBox.x + initialBox.width / 2,
        initialBox.y + initialBox.height / 2,
      );
      await page.waitForTimeout(300);

      await el.evaluate((node) => {
        (node as HTMLElement).style.height = "28px";
      });
      const settledBox = (await el.boundingBox())!;
      const before = await el.getAttribute("style");
      await page.mouse.move(
        settledBox.x + settledBox.width / 2,
        settledBox.y + settledBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        settledBox.x + settledBox.width / 2 + 60,
        settledBox.y + settledBox.height / 2,
        { steps: 10 },
      );
      await page.mouse.up();
      await page.waitForTimeout(200);

      const after = (await el.getAttribute("style")) ?? "";
      const leftOf = (style: string) =>
        Number(/left:\s*([\d.]+)px/.exec(style)?.[1] ?? NaN);
      const heightOf = (style: string) =>
        Number(/height:\s*([\d.]+)px/.exec(style)?.[1] ?? NaN);
      expect(
        leftOf(after),
        `center drag of a settled runtime node must move it (before ${before}, after ${after})`,
      ).toBeGreaterThan(leftOf(before ?? ""));
      expect(heightOf(after)).toBeCloseTo(28, 2);
    } finally {
      await browser.close();
    }
  });

  it("keeps the center of a translated and scaled node move-draggable", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 1400, height: 1000 },
      });
      await page.setContent(AXIS_ALIGNED_TRANSFORM_FIXTURE);
      await page.addScriptTag({
        content: hydratedEditorChromeBridgeScript(ZOOM_FACTOR),
      });

      const el = page.locator('[data-agent-native-node-id="wordmark"]');
      const box = (await el.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(300);

      const before = await el.getAttribute("style");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        box.x + box.width / 2 + 60,
        box.y + box.height / 2,
        { steps: 10 },
      );
      await page.mouse.up();
      await page.waitForTimeout(200);

      const after = (await el.getAttribute("style")) ?? "";
      const leftOf = (style: string) =>
        Number(/left:\s*([\d.]+)px/.exec(style)?.[1] ?? NaN);
      expect(
        leftOf(after),
        `center drag of an axis-aligned transformed node must move it (before ${before}, after ${after})`,
      ).toBeGreaterThan(leftOf(before ?? ""));
    } finally {
      await browser.close();
    }
  });
});

const ROTATED_FIXTURE = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="tilted" style="position:absolute;left:300px;top:200px;width:240px;height:160px;background:#2563eb;transform:rotate(45deg)"></div>
</body></html>`;

describe("rotated selection resize handles", () => {
  it("dragging a rotated element's east edge handle resizes it instead of moving it", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 1400, height: 1000 },
      });
      await page.setContent(ROTATED_FIXTURE);
      await page.addScriptTag({
        content: hydratedEditorChromeBridgeScript(1),
      });

      const el = page.locator('[data-agent-native-node-id="tilted"]');
      const box = (await el.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(300);

      const before = await el.getAttribute("style");
      const handle = page.locator('[data-agent-native-edge-handle="e"]');
      const handleBox = (await handle.boundingBox())!;
      const hx = handleBox.x + handleBox.width / 2;
      const hy = handleBox.y + handleBox.height / 2;

      await page.mouse.move(hx, hy);
      await page.mouse.down();
      await page.mouse.move(hx + 60, hy + 60, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(200);

      const after = (await el.getAttribute("style")) ?? "";
      const geometryOf = (style: string) => {
        const px = (name: string) =>
          Number(new RegExp(`${name}:\\s*([\\d.]+)px`).exec(style)?.[1] ?? NaN);
        return {
          left: px("left"),
          top: px("top"),
          width: px("width"),
          height: px("height"),
        };
      };
      const ROTATION_RAD = (45 * Math.PI) / 180;
      const westAnchorOf = (style: string) => {
        const g = geometryOf(style);
        const cx = g.left + g.width / 2;
        const cy = g.top + g.height / 2;
        return {
          x: cx - (g.width / 2) * Math.cos(ROTATION_RAD),
          y: cy - (g.width / 2) * Math.sin(ROTATION_RAD),
        };
      };

      const beforeGeometry = geometryOf(before ?? "");
      const afterGeometry = geometryOf(after);
      expect(
        afterGeometry.width,
        `east-handle drag on a rotated element must change its width (before ${before}, after ${after})`,
      ).not.toBeCloseTo(beforeGeometry.width, 1);
      const beforeAnchor = westAnchorOf(before ?? "");
      const afterAnchor = westAnchorOf(after);
      expect(
        afterAnchor.x,
        `east-handle drag on a rotated element must keep its west edge anchored (before ${before}, after ${after})`,
      ).toBeCloseTo(beforeAnchor.x, 0);
      expect(
        afterAnchor.y,
        `east-handle drag on a rotated element must keep its west edge anchored (before ${before}, after ${after})`,
      ).toBeCloseTo(beforeAnchor.y, 0);
    } finally {
      await browser.close();
    }
  });
});
