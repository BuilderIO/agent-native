import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";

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

const FIXTURE = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="card" data-agent-native-layer-name="Card"
       style="position:absolute;left:40px;top:40px;width:280px;height:200px;background:#111827">
    <div data-agent-native-node-id="kid-a" data-agent-native-layer-name="Kid A"
         style="position:absolute;left:16px;top:16px;width:110px;height:80px;background:#3b82f6"></div>
  </div>
  <div data-agent-native-node-id="solo-a" data-agent-native-layer-name="Solo A"
       style="position:absolute;left:40px;top:300px;width:120px;height:80px;background:#a855f7"></div>
</body></html>`;

const WRAPPED_CONTAINER_FIXTURE = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="wrapper" data-agent-native-layer-name="Wrapper"
       style="position:absolute;left:40px;top:40px;width:420px;height:280px;background:#1f2937">
    <div data-agent-native-node-id="card" data-agent-native-layer-name="Card"
         style="position:absolute;left:40px;top:40px;width:280px;height:200px;background:#111827">
      <div data-agent-native-node-id="kid-a" data-agent-native-layer-name="Kid A"
           style="position:absolute;left:16px;top:16px;width:110px;height:80px;background:#3b82f6"></div>
    </div>
  </div>
  <div data-agent-native-node-id="outside-container" data-agent-native-layer-name="Outside"
       style="position:absolute;left:500px;top:80px;width:180px;height:200px;background:#0f766e">
    <div data-agent-native-node-id="outside-kid" data-agent-native-layer-name="Outside Kid"
         style="position:absolute;left:16px;top:16px;width:100px;height:80px;background:#f97316"></div>
  </div>
</body></html>`;

type MarqueeIntent = {
  additive?: boolean;
  ctrlKey?: boolean;
  final?: boolean;
  metaKey?: boolean;
  range?: boolean;
  shiftKey?: boolean;
};

type MarqueeMessage = {
  intent?: MarqueeIntent;
  payload?: Array<{ sourceId?: string }>;
};

async function marqueeSelectedIds(
  page: import("@playwright/test").Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  modifiers: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean } = {},
  releaseShiftBeforeMouseUp = false,
): Promise<{ intent?: MarqueeIntent; selected: string[] }> {
  const selected: string[] = [];
  let finalIntent: MarqueeIntent | undefined;
  let resolveFinalMessage!: () => void;
  const finalMessage = new Promise<void>((resolve) => {
    resolveFinalMessage = resolve;
  });
  await page.exposeFunction("__pushMarquee", (message: MarqueeMessage) => {
    selected.length = 0;
    selected.push(
      ...(message.payload ?? []).map((item) => item.sourceId ?? ""),
    );
    if (message.intent?.final) {
      finalIntent = message.intent;
      resolveFinalMessage();
    }
  });
  await page.evaluate(() => {
    window.addEventListener("message", (e: MessageEvent) => {
      const data = e.data as { type?: string } & MarqueeMessage;
      if (data?.type === "agent-native:layer-marquee-selection") {
        (window as any).__pushMarquee(data);
      }
    });
  });
  await page.mouse.move(from.x, from.y);
  if (modifiers.metaKey) await page.keyboard.down("Meta");
  if (modifiers.ctrlKey) await page.keyboard.down("Control");
  if (modifiers.shiftKey) await page.keyboard.down("Shift");
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  if (releaseShiftBeforeMouseUp) await page.keyboard.up("Shift");
  await page.mouse.up();
  if (modifiers.shiftKey && !releaseShiftBeforeMouseUp)
    await page.keyboard.up("Shift");
  if (modifiers.ctrlKey) await page.keyboard.up("Control");
  if (modifiers.metaKey) await page.keyboard.up("Meta");
  await finalMessage;
  return { intent: finalIntent, selected };
}

describe("marquee selects at the current container level", () => {
  it("a marquee over Card selects Card only, not Kid A", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });

      const { selected } = await marqueeSelectedIds(
        page,
        { x: 20, y: 20 },
        { x: 340, y: 260 },
      );

      expect(
        selected,
        "a marquee over Card must select Card, not reach into Kid A",
      ).toEqual(["card"]);
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  });

  it("keeps a background-origin marquee scoped when it crosses the container boundary", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent(WRAPPED_CONTAINER_FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });

      const { selected } = await marqueeSelectedIds(
        page,
        { x: 50, y: 50 },
        { x: 520, y: 260 },
      );

      expect(
        selected,
        "a background-origin marquee should select only direct children within its gesture scope",
      ).toEqual(["card"]);
    } finally {
      await browser.close();
    }
  });

  it("Cmd-held marquee still reaches into nested descendants", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });

      const { intent, selected } = await marqueeSelectedIds(
        page,
        { x: 300, y: 220 },
        { x: 45, y: 45 },
        { metaKey: true },
      );

      expect(
        selected,
        "Cmd-held marquee must deep-select, including Kid A",
      ).toContain("kid-a");
      expect(intent).toMatchObject({
        additive: false,
        metaKey: true,
        shiftKey: false,
      });
    } finally {
      await browser.close();
    }
  });

  it("keeps Ctrl deep-only and Shift range-additive intents distinct", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const cases = [
        {
          modifiers: { ctrlKey: true },
          expected: { additive: false, ctrlKey: true, shiftKey: false },
        },
        {
          modifiers: { metaKey: true, shiftKey: true },
          expected: { additive: true, metaKey: true, shiftKey: true },
        },
        {
          modifiers: { ctrlKey: true, shiftKey: true },
          expected: { additive: true, ctrlKey: true, shiftKey: true },
        },
        {
          modifiers: { shiftKey: true },
          expected: { additive: true, shiftKey: true },
        },
      ];

      for (const { modifiers, expected } of cases) {
        const page = await browser.newPage();
        await page.setContent(FIXTURE);
        await page.addScriptTag({
          content: hydratedEditorChromeBridgeScript(),
        });

        const result = await marqueeSelectedIds(
          page,
          { x: 300, y: 220 },
          { x: 45, y: 45 },
          modifiers,
        );

        expect(result.selected).toContain("kid-a");
        expect(result.intent).toMatchObject(expected);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });

  it("keeps a deep marquee additive when Shift is released before the pointer", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });

      const { intent, selected } = await marqueeSelectedIds(
        page,
        { x: 20, y: 20 },
        { x: 340, y: 260 },
        { metaKey: true, shiftKey: true },
        true,
      );

      expect(selected).toEqual(["card", "kid-a"]);
      expect(intent).toMatchObject({
        additive: true,
        metaKey: true,
        shiftKey: true,
        range: true,
      });
    } finally {
      await browser.close();
    }
  });

  it("dedupes live hit sets and sends rendered detail for every final item", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const messages: Array<{
        payload: Array<{
          sourceId?: string;
          computedStyles?: Record<string, string>;
          portableStyleSnapshot?: unknown;
        }>;
        intent?: { final?: boolean };
      }> = [];
      let resolveFinalMessage!: () => void;
      const finalMessage = new Promise<void>((resolve) => {
        resolveFinalMessage = resolve;
      });
      await page.exposeFunction("__captureMarquee", (message: unknown) => {
        const captured = message as (typeof messages)[number];
        messages.push(captured);
        if (captured.intent?.final) resolveFinalMessage();
      });
      await page.setContent(FIXTURE);
      await page.evaluate(() => {
        const originalPostMessage = window.postMessage.bind(window);
        window.postMessage = ((message: unknown) => {
          const data = message as {
            intent?: { final?: boolean };
            type?: string;
          };
          if (
            data?.type === "agent-native:layer-marquee-selection" &&
            data.intent?.final
          ) {
            window.setTimeout(() => originalPostMessage(message, "*"), 50);
            return;
          }
          originalPostMessage(message, "*");
        }) as typeof window.postMessage;
      });
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.addEventListener("message", (event) => {
          if (event.data?.type === "agent-native:layer-marquee-selection") {
            (window as any).__captureMarquee(event.data);
          }
        });
      });

      await page.mouse.move(20, 20);
      await page.mouse.down();
      await page.mouse.move(340, 390);
      await page.mouse.move(341, 391);
      await page.mouse.move(342, 392);
      await page.mouse.up();
      await finalMessage;

      expect(messages).toHaveLength(2);
      expect(messages[0]?.intent?.final).toBe(false);
      expect(messages[1]?.intent?.final).toBe(true);
      const finalPayload = messages[1]!.payload;
      expect(finalPayload.map((item) => item.sourceId)).toEqual([
        "card",
        "solo-a",
      ]);
      expect(
        Object.keys(finalPayload[0]?.computedStyles ?? {}),
      ).not.toHaveLength(0);
      expect(finalPayload[0]?.portableStyleSnapshot).toBeDefined();
      expect(
        Object.keys(finalPayload[1]?.computedStyles ?? {}),
      ).not.toHaveLength(0);
      expect(finalPayload[1]?.portableStyleSnapshot).toBeDefined();
    } finally {
      await browser.close();
    }
  });
});

it("the size badge measures visible selection members and returns to the primary layer", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><html><body style="margin:0">
      <div data-agent-native-node-id="a" style="position:absolute;left:40px;top:40px;width:120px;height:80px"></div>
      <div data-agent-native-node-id="b" style="position:absolute;left:40px;top:200px;width:120px;height:80px"></div>
      <div data-agent-native-node-id="hidden" style="display:none;width:500px;height:500px"></div>
    </body></html>`);
    await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
    await page.evaluate(() => {
      window.postMessage(
        { type: "select-element", selector: '[data-agent-native-node-id="b"]' },
        "*",
      );
      window.postMessage(
        {
          type: "select-elements",
          selectorGroups: [
            ['[data-agent-native-node-id="a"]'],
            ['[data-agent-native-node-id="hidden"]'],
          ],
        },
        "*",
      );
    });
    const badge = page.locator('[data-agent-native-edit-overlay="size-badge"]');
    await expect.poll(() => badge.textContent()).toBe("120 × 240");
    // oracle-change: The badge is an SVG rect, so its centre and top are read from the rect's geometry.
    await expect(
      badge.evaluate((element) => {
        const rect = element.querySelector("rect");
        return {
          centerX:
            Number(rect?.getAttribute("x")) +
            Number(rect?.getAttribute("width")) / 2,
          top: Number(rect?.getAttribute("y")),
        };
      }),
    ).resolves.toEqual({ centerX: 100, top: 286 });
    await page.evaluate(() =>
      window.postMessage({ type: "select-elements", selectorGroups: [] }, "*"),
    );
    await expect.poll(() => badge.textContent()).toBe("120 × 80");
  } finally {
    await browser.close();
  }
});
