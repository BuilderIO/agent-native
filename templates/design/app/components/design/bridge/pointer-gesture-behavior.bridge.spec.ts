import { chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedBridge(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("gesture-test"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

describe("pointer gesture behavior", () => {
  let sharedBrowser: Awaited<ReturnType<typeof chromium.launch>>;
  beforeAll(async () => {
    sharedBrowser = await chromium.launch({ headless: true });
  });
  afterAll(async () => {
    await sharedBrowser.close();
  });

  it.each([
    { additive: false, focus: "preview" },
    { additive: true, focus: "parent" },
  ])(
    "Escape cancels a marquee with $focus focus (additive=$additive)",
    async ({ additive, focus }) => {
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage({
          viewport: { width: 800, height: 600 },
        });
        await page.setContent(
          '<button>Tool</button><iframe style="display:block;width:640px;height:400px;border:0"></iframe>',
        );
        const iframe = page.locator("iframe");
        const frame = await (await iframe.elementHandle()).contentFrame();
        if (!frame) throw new Error("Missing preview iframe");
        await frame.setContent(`<!doctype html><html><body tabindex="-1" style="margin:0">
        <div data-agent-native-node-id="before" style="position:absolute;left:50px;top:60px;width:80px;height:80px;background:#334155"></div>
        <div data-agent-native-node-id="hit" style="position:absolute;left:240px;top:60px;width:80px;height:80px;background:#475569"></div>
      </body></html>`);
        const packets: Array<{
          payload?: Array<{ sourceId: string }>;
          intent?: {
            final?: boolean;
            cancelled?: boolean;
            restoreHostSelection?: boolean;
          };
        }> = [];
        await page.exposeFunction(
          "captureMarqueePacket",
          (packet: (typeof packets)[number]) => {
            packets.push(packet);
          },
        );
        await page.evaluate(() => {
          const capture = (
            window as Window & {
              captureMarqueePacket?: (packet: unknown) => Promise<void>;
            }
          ).captureMarqueePacket;
          if (!capture) throw new Error("Missing marquee packet listener");
          window.addEventListener("message", (event) => {
            if (event.data?.type === "agent-native:layer-marquee-selection") {
              void capture(event.data);
            }
          });
        });
        await frame.addScriptTag({ content: hydratedBridge() });
        await frame.waitForSelector(
          '[data-agent-native-edit-overlay="shield"]',
        );
        const box = await iframe.boundingBox();
        if (!box) throw new Error("Preview iframe has no bounds");
        await page.mouse.click(box.x + 90, box.y + 100);
        const selection = frame.locator(
          '[data-agent-native-edit-overlay="selection"]',
        );
        await selection.waitFor({ state: "visible" });
        const before = await selection.boundingBox();

        if (additive) await page.keyboard.down("Shift");
        await page.mouse.move(box.x + 220, box.y + 230);
        await page.mouse.down();
        await page.mouse.move(box.x + 300, box.y + 100, { steps: 8 });
        await expect
          .poll(() =>
            packets.some((packet) =>
              packet.payload?.some(({ sourceId }) => sourceId === "hit"),
            ),
          )
          .toBe(true);

        if (focus === "parent") {
          await page.getByRole("button", { name: "Tool" }).focus();
        } else {
          await frame.locator("body").focus();
        }
        await page.keyboard.press("Escape");
        await page.mouse.up();
        if (additive) await page.keyboard.up("Shift");

        await expect
          .poll(
            () => packets.find((packet) => packet.intent?.cancelled)?.intent,
          )
          .toMatchObject({
            cancelled: true,
            restoreHostSelection: true,
          });
        expect(packets.some((packet) => packet.intent?.final)).toBe(false);
        expect(await selection.boundingBox()).toEqual(before);
      } finally {
        await browser.close();
      }
    },
  );

  it("keeps both axes centered when Alt+Shift resizes a layer from its east edge", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 800, height: 600 },
      });
      await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="target" data-agent-native-node-id="target" style="position:absolute;left:100px;top:100px;width:120px;height:80px;background:#334155"></div>
      </body></html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
      await page.mouse.click(160, 140);
      await page.waitForSelector('[data-agent-native-edge-handle="e"]');

      await page.keyboard.down("Alt");
      await page.keyboard.down("Shift");
      await page.mouse.move(220, 140);
      await page.mouse.down();
      await page.mouse.move(250, 140, { steps: 8 });
      await page.mouse.up();
      await page.keyboard.up("Shift");
      await page.keyboard.up("Alt");

      const result = await page.locator("#target").evaluate((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      });
      expect(result).toEqual({ x: 70, y: 80, width: 180, height: 120 });
    } finally {
      await browser.close();
    }
  });

  it.each([
    {
      source: "stylesheet",
      stylesheetTransform: "translate(40px, 25px) rotate(15deg) scale(2)",
      inlineTransform: "",
      expectedAngle: 105,
    },
    {
      source: "inline turn",
      stylesheetTransform: "none",
      inlineTransform:
        "transform: translate(40px, 25px) rotate(.125turn) scale(2);",
      expectedAngle: 135,
    },
  ])("rotating $source preserves scale and translation", async (testCase) => {
    const { stylesheetTransform, inlineTransform, expectedAngle } = testCase;
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 800, height: 600 },
      });
      await page.setContent(`<!doctype html><html>
        <head><style>.transformed { transform: ${stylesheetTransform}; }</style></head>
        <body style="margin:0">
          <div id="target" data-agent-native-node-id="target" class="transformed" style="position:absolute;left:200px;top:200px;width:120px;height:80px;background:#334155;${inlineTransform}"></div>
        </body>
      </html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
      const target = page.locator("#target");
      const box = await target.boundingBox();
      if (!box) throw new Error("Target layer is not visible");
      const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.mouse.click(center.x, center.y);
      const handle = page.locator('[data-agent-native-rotate-handle="ne"]');
      await handle.waitFor();
      const handleBox = await handle.boundingBox();
      if (!handleBox) throw new Error("Rotation handle is not visible");
      const x = handleBox.x + handleBox.width / 2;
      const y = handleBox.y + handleBox.height / 2;

      await page.keyboard.down("Shift");
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(
        center.x - (y - center.y),
        center.y + (x - center.x),
        {
          steps: 8,
        },
      );
      await page.mouse.up();
      await page.keyboard.up("Shift");

      const result = await target.evaluate((element) => {
        const matrix = new DOMMatrixReadOnly(
          getComputedStyle(element).transform,
        );
        return {
          angle: Math.round((Math.atan2(matrix.b, matrix.a) * 180) / Math.PI),
          scale: Math.round(Math.hypot(matrix.a, matrix.b) * 1000) / 1000,
          translation: [matrix.e, matrix.f],
        };
      });
      expect(result).toEqual({
        angle: expectedAngle,
        scale: 2,
        translation: [40, 25],
      });
    } finally {
      await browser.close();
    }
  });

  it.each([
    {
      behavior: "the axis lock",
      modifier: "Shift",
      dx: 73,
      left: "176px",
      top: "481px",
    },
    {
      behavior: "the alignment guide",
      modifier: null,
      dx: 47,
      left: "149px",
      top: "480px",
    },
    {
      behavior: "the grid bypass modifier",
      modifier: "ControlOrMeta",
      dx: 47,
      left: "147px",
      top: "483px",
    },
  ])(
    "honors $behavior when dragging on a 16px grid",
    async ({ modifier, dx, left, top }) => {
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage({
          viewport: { width: 800, height: 650 },
        });
        await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="target" data-agent-native-node-id="target" style="position:absolute;left:100px;top:481px;width:120px;height:80px;background:#334155"></div>
        <div data-agent-native-node-id="guide" style="position:absolute;left:149px;top:380px;width:120px;height:80px;background:#475569"></div>
      </body></html>`);
        await page.addScriptTag({ content: hydratedBridge() });
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              const handled = (event: MessageEvent) => {
                if (event.data?.type !== "set-layout-grid-step") return;
                window.removeEventListener("message", handled);
                resolve();
              };
              window.addEventListener("message", handled);
              window.postMessage(
                { type: "set-layout-grid-step", step: 16 },
                "*",
              );
            }),
        );
        await page.mouse.click(160, 521);
        await page.waitForSelector(
          '[data-agent-native-edit-overlay="selection"]',
        );
        await page.mouse.down();
        if (modifier) await page.keyboard.down(modifier);
        await page.mouse.move(160 + dx, 523, { steps: 16 });
        await page.mouse.up();
        if (modifier) await page.keyboard.up(modifier);

        const position = await page.locator("#target").evaluate((element) => ({
          left: element.style.left,
          top: element.style.top,
        }));
        expect(position).toEqual({ left, top });
      } finally {
        await browser.close();
      }
    },
  );

  it("omits portable snapshots during resize previews and cancel, and keeps them on commit", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 800, height: 600 },
      });
      await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="target" data-agent-native-node-id="target" style="position:absolute;left:100px;top:100px;width:120px;height:90px;background:#334155"></div>
      </body></html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
      await page.evaluate(() => {
        (window as any).__bridgeMessages = [];
        window.addEventListener("message", (event) => {
          (window as any).__bridgeMessages.push(event.data);
        });
      });

      await page.mouse.click(150, 140);
      await page.waitForSelector('[data-agent-native-edit-handle="se"]');

      const resize = page.locator('[data-agent-native-edit-handle="se"]');
      const dragToPreview = async () => {
        const handle = (await resize.boundingBox())!;
        const x = handle.x + handle.width / 2;
        const y = handle.y + handle.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 40, y + 20, { steps: 4 });
      };

      await dragToPreview();
      await page.waitForFunction(() =>
        ((window as any).__bridgeMessages ?? []).some(
          (message: any) =>
            message.type === "visual-style-change" &&
            message.phase === "preview",
        ),
      );
      const previewSnapshots = await page.evaluate(() =>
        ((window as any).__bridgeMessages ?? [])
          .filter(
            (message: any) =>
              message.type === "visual-style-change" &&
              message.phase === "preview",
          )
          .map((message: any) => message.payload?.portableStyleSnapshot),
      );
      expect(previewSnapshots.length).toBeGreaterThan(0);
      expect(
        previewSnapshots.every((snapshot: unknown) => snapshot === undefined),
      ).toBe(true);

      await page.keyboard.press("Escape");
      await page.waitForFunction(() =>
        ((window as any).__bridgeMessages ?? []).some(
          (message: any) =>
            message.type === "visual-style-change" &&
            message.phase === "preview" &&
            message.payload?.portableStyleSnapshot === undefined,
        ),
      );
      await page.mouse.up();

      await dragToPreview();
      await page.mouse.up();
      await page.waitForFunction(() =>
        ((window as any).__bridgeMessages ?? []).some(
          (message: any) =>
            message.type === "visual-style-change" &&
            message.phase === "commit",
        ),
      );
      const commit = await page.evaluate(() =>
        ((window as any).__bridgeMessages ?? []).find(
          (message: any) =>
            message.type === "visual-style-change" &&
            message.phase === "commit",
        ),
      );
      expect(
        commit.payload?.portableStyleSnapshot?.nodes?.length,
      ).toBeGreaterThan(0);
    } finally {
      await browser.close();
    }
  }, 60_000);

  it.each([
    {
      handleSelector: '[data-agent-native-edit-handle="se"]',
      property: "width" as const,
      interruption: "pointercancel" as const,
    },
    {
      handleSelector: '[data-agent-native-rotate-handle="ne"]',
      property: "transform" as const,
      interruption: "lostpointercapture" as const,
    },
  ])(
    "rolls back live $property on $interruption and commits the next drag once",
    async ({ handleSelector, property, interruption }) => {
      const page = await sharedBrowser.newPage({
        viewport: { width: 700, height: 500 },
      });
      try {
        await page.setContent(`<!doctype html><html><body style="margin:0">
          <div id="target" data-agent-native-node-id="target" style="position:absolute;left:100px;top:100px;width:120px;height:90px;background:#334155"></div>
        </body></html>`);
        await page.addScriptTag({ content: hydratedBridge() });
        await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
        const overlaySelector = '[data-agent-native-edit-overlay="selection"]';
        await page.mouse.click(150, 140);
        const overlay = page.locator(overlaySelector);
        const handle = page.locator(handleSelector);
        const target = page.locator("#target");
        const readValue = () =>
          target.evaluate((element, key) => element.style[key], property);
        const original = await readValue();
        await page.evaluate(() => {
          const commits: unknown[] = [];
          (window as Window & { gestureCommits?: unknown[] }).gestureCommits =
            commits;
          window.addEventListener("message", (event) => {
            if (
              event.data?.type === "visual-style-change" &&
              event.data.phase !== "preview"
            ) {
              commits.push(event.data.styles);
            }
          });
        });
        const readCommits = () =>
          page.evaluate(
            () =>
              (window as Window & { gestureCommits?: unknown[] })
                .gestureCommits,
          );
        const dragToPreview = async () => {
          const box = await handle.boundingBox();
          if (!box) throw new Error("Missing transform handle bounds");
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + 50, y + 28, { steps: 4 });
          expect(await readValue()).not.toBe(original);
          return { x: x + 50, y: y + 28 };
        };

        const end = await dragToPreview();
        await overlay.evaluate((element, eventType) => {
          const owner = Array.from({ length: 8 }, (_, id) => id).find((id) =>
            element.hasPointerCapture(id),
          );
          if (owner === undefined) throw new Error("Missing captured pointer");
          if (eventType === "lostpointercapture") {
            element.releasePointerCapture(owner);
          } else {
            element.dispatchEvent(
              new PointerEvent(eventType, { bubbles: true, pointerId: owner }),
            );
          }
        }, interruption);
        await page.mouse.move(end.x + 10, end.y + 10);
        const interrupted = await readValue();
        await page.mouse.up();
        expect({ interrupted, commits: await readCommits() }).toEqual({
          interrupted: original,
          commits: [],
        });

        await dragToPreview();
        await page.mouse.up();
        await expect
          .poll(readCommits)
          .toEqual([
            expect.objectContaining({ [property]: await readValue() }),
          ]);
      } finally {
        await page.close();
      }
    },
  );

  it("keeps the opposite edge of a rotated layer fixed during resize", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 700, height: 500 },
      });
      await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="target" data-agent-native-node-id="target" style="position:absolute;left:190px;top:170px;width:120px;height:80px;transform:rotate(90deg);transform-origin:25% 75%;background:#334155"></div>
      </body></html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');

      const layer = page.locator("#target");
      const before = await layer.boundingBox();
      if (!before) throw new Error("Missing rotated layer bounds");
      await page.mouse.click(
        before.x + before.width / 2,
        before.y + before.height / 2,
      );
      const edge = page.locator('[data-agent-native-edge-handle="e"]');
      await edge.waitFor({ state: "visible" });
      const handle = await edge.boundingBox();
      if (!handle) throw new Error("Missing east resize handle bounds");
      const x = handle.x + handle.width / 2;
      const y = handle.y + handle.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 40, { steps: 4 });
      await page.mouse.up();

      expect(await layer.boundingBox()).toEqual({
        x: before.x,
        y: before.y,
        width: before.width,
        height: before.height + 40,
      });
    } finally {
      await browser.close();
    }
  }, 60_000);

  it("leaves normal-flow layers and their children unchanged when a group handle is clicked", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 700, height: 450 },
      });
      await page.setContent(`<!doctype html><html><body style="margin:0;position:relative">
        <div style="padding:80px 0 0 90px">
          <div id="first" data-agent-native-node-id="first" style="width:100px;height:70px;background:#334155">
            <span id="child" style="position:absolute;top:80px;right:100px;width:24px;height:24px;background:#0369a1"></span>
          </div>
          <div id="second" data-agent-native-node-id="second" style="width:100px;height:70px;background:#475569"></div>
        </div>
      </body></html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
      await page.mouse.click(140, 115);
      await page.waitForSelector(
        '[data-agent-native-edit-overlay="selection"]',
      );
      await page.evaluate(() => {
        window.postMessage(
          { type: "select-elements", selectorGroups: [["#second"]] },
          "*",
        );
      });
      const corner = page.locator(
        '[data-agent-native-multi-selection-bounds] [data-corner="se"]',
      );
      await corner.waitFor({ state: "visible" });
      const child = page.locator("#child");
      const before = await child.boundingBox();
      await corner.click();

      expect(await child.boundingBox()).toEqual(before);
      expect(
        await page.locator("#first").evaluate((element) => {
          return getComputedStyle(element).position;
        }),
      ).toBe("static");
    } finally {
      await browser.close();
    }
  }, 60_000);

  it("handles one physical pointer move once and only rewrites a changed hover box", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 500, height: 400 },
      });
      await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="target" data-agent-native-node-id="target" style="position:absolute;left:100px;top:100px;width:100px;height:80px;background:#334155"></div>
      </body></html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');

      const counts = await page.evaluate(async () => {
        const win = window as typeof window & {
          __hitTests?: number;
          __overlayWrites?: number;
        };
        const hitTest = document.elementsFromPoint.bind(document);
        win.__hitTests = 0;
        document.elementsFromPoint = ((x: number, y: number) => {
          win.__hitTests = (win.__hitTests ?? 0) + 1;
          return hitTest(x, y);
        }) as typeof document.elementsFromPoint;
        const shield = document.querySelector<HTMLElement>(
          '[data-agent-native-edit-overlay="shield"]',
        )!;
        const highlight = document.querySelector<HTMLElement>(
          '[data-agent-native-edit-overlay="highlight"]',
        )!;
        const observer = new MutationObserver((records) => {
          win.__overlayWrites = (win.__overlayWrites ?? 0) + records.length;
        });
        win.__overlayWrites = 0;
        observer.observe(highlight, {
          attributes: true,
          attributeFilter: ["style"],
        });
        const dispatch = (type: "pointermove" | "mousemove", x: number) => {
          const EventType = type === "pointermove" ? PointerEvent : MouseEvent;
          shield.dispatchEvent(
            new EventType(type, {
              bubbles: true,
              cancelable: true,
              clientX: x,
              clientY: 120,
            }),
          );
        };
        const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

        dispatch("pointermove", 120);
        await settle();
        const first = {
          hits: win.__hitTests ?? 0,
          writes: win.__overlayWrites ?? 0,
        };
        dispatch("mousemove", 120);
        await settle();
        const duplicate = {
          hits: win.__hitTests ?? 0,
          writes: win.__overlayWrites ?? 0,
        };
        dispatch("pointermove", 121);
        await settle();
        const sameRect = {
          hits: win.__hitTests ?? 0,
          writes: win.__overlayWrites ?? 0,
        };
        (document.querySelector("#target") as HTMLElement).style.left = "110px";
        dispatch("pointermove", 122);
        await settle();
        const changedRect = {
          hits: win.__hitTests ?? 0,
          writes: win.__overlayWrites ?? 0,
        };
        observer.disconnect();
        return { first, duplicate, sameRect, changedRect };
      });

      expect(counts.duplicate.hits).toBe(counts.first.hits);
      expect(counts.duplicate.writes).toBe(counts.first.writes);
      expect(counts.sameRect.hits).toBeGreaterThan(counts.duplicate.hits);
      expect(counts.sameRect.writes).toBe(counts.duplicate.writes);
      expect(counts.changedRect.writes).toBeGreaterThan(counts.sameRect.writes);
    } finally {
      await browser.close();
    }
  }, 60_000);

  it("moves a selected group from one rounded union origin and lands guide-snapped members on whole pixels", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 700, height: 400 },
      });
      await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="first" data-agent-native-node-id="first" style="position:absolute;left:100.4px;top:100.4px;width:40px;height:40px;background:#334155"></div>
        <div id="second" data-agent-native-node-id="second" style="position:absolute;left:40.9px;top:100.8px;width:40px;height:40px;background:#475569"></div>
        <div id="guide" data-agent-native-node-id="guide" style="position:absolute;left:144.5px;top:100.4px;width:40px;height:40px;background:#64748b"></div>
      </body></html>`);
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: "#first",
            selectorCandidates: ["#first"],
          },
          "*",
        );
      });
      await page.waitForSelector(
        '[data-agent-native-edit-overlay="selection"]',
      );
      await page.evaluate(() => {
        window.postMessage(
          { type: "select-elements", selectorGroups: [["#second"]] },
          "*",
        );
      });
      await page.waitForSelector(
        '[data-agent-native-edit-overlay="multi-selection"]',
      );

      const first = page.locator("#first");
      const box = (await first.boundingBox())!;
      const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.evaluate(({ x, y }) => {
        const selection = document.querySelector<HTMLElement>(
          '[data-agent-native-edit-overlay="selection"]',
        )!;
        selection.dispatchEvent(
          new MouseEvent("mousedown", {
            bubbles: true,
            cancelable: true,
            button: 0,
            clientX: x,
            clientY: y,
          }),
        );
        document.dispatchEvent(
          new MouseEvent("mousemove", {
            bubbles: true,
            cancelable: true,
            buttons: 1,
            clientX: x + 4,
            clientY: y,
          }),
        );
        document.dispatchEvent(
          new MouseEvent("mouseup", {
            bubbles: true,
            cancelable: true,
            button: 0,
            clientX: x + 4,
            clientY: y,
          }),
        );
      }, start);

      const finalGeometry = await page.evaluate(() => {
        const first = document.querySelector<HTMLElement>("#first")!;
        const second = document.querySelector<HTMLElement>("#second")!;
        return {
          firstLeft: first.style.left,
          firstTop: first.style.top,
          secondLeft: second.style.left,
          secondTop: second.style.top,
        };
      });

      // The guide edge sits at 144.5px; the snapped group still lands on whole
      // pixels instead of carrying the guide's half pixel into every member.
      expect(finalGeometry).toEqual({
        firstLeft: "105px",
        firstTop: "100px",
        secondLeft: "45px",
        secondTop: "101px",
      });
    } finally {
      await browser.close();
    }
  }, 60_000);

  it.each([1, 8])(
    "moves a dragged layer by the full pointer delta from pointerdown when the drag takes %i pointer move(s)",
    async (steps) => {
      const browser = await chromium.launch({ headless: true });
      try {
        const page = await browser.newPage({
          viewport: { width: 800, height: 600 },
        });
        await page.setContent(`<!doctype html><html><body style="margin:0">
        <div id="target" data-agent-native-node-id="target" style="position:absolute;left:30px;top:280px;width:120px;height:80px;background:#334155"></div>
      </body></html>`);
        await page.addScriptTag({ content: hydratedBridge() });
        await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
        await page.evaluate(() => {
          (window as any).__commits = [];
          window.addEventListener("message", (event) => {
            if (event.data?.type === "visual-style-change") {
              (window as any).__commits.push(event.data.styles);
            }
          });
        });

        await page.mouse.move(90, 320);
        await page.mouse.down();
        await page.mouse.move(290, 420, { steps });
        await page.mouse.up();
        await page.waitForFunction(() => (window as any).__commits.length > 0);

        const commits = await page.evaluate(() => (window as any).__commits);
        expect(commits).toEqual([
          { position: "absolute", left: "230px", top: "380px" },
        ]);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );
});
