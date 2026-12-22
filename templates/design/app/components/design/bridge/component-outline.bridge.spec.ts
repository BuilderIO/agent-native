import { type Browser, chromium } from "@playwright/test";
import { beforeAll, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
  return () => browser.close();
}, 30_000);

function hydrated(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("component-outline"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const COMPONENT = "rgb(139, 92, 246)";
const ACCENT = "rgb(59, 130, 246)";
const INSTANCE = "rgb(160, 94, 224)";
const VARIANT = "rgb(126, 54, 200)";

const PAGE = `<!doctype html><html><head><style>
  :root{--canvas-component:${COMPONENT};--canvas-component-strong:rgb(109,40,217);--canvas-component-contrast:rgb(255,255,255);--canvas-accent:${ACCENT};--canvas-accent-strong:rgb(29,78,216);--canvas-accent-contrast:rgb(255,255,255)}
  html,body{margin:0;padding:40px}
  button{border-radius:12px;padding:10px 16px;font:14px sans-serif}
</style></head><body>
  <button data-agent-native-component="Button" data-agent-native-node-id="an-btn">Primary</button>
</body></html>`;

it("uses component metadata for selection and scopes the shared paint to editor chrome", async () => {
  const page = await browser.newPage({
    viewport: { width: 740, height: 420 },
  });
  try {
    await page.setContent(`<!doctype html><html><head><style>
      :root { --canvas-accent: ${ACCENT}; --canvas-component-line: ${COMPONENT}; --canvas-instance-line: ${INSTANCE}; --canvas-variant-line: ${VARIANT}; }
      body { display: flex; margin: 60px; gap: 24px; }
      button { width: 120px; height: 44px; }
      .canvas-selection-outline { border: 2px dotted rgb(165, 72, 80); }
    </style></head><body>
      <button id="component" data-agent-native-component-id="card">Component</button>
      <button id="instance" data-agent-native-component-ref="card">Instance</button>
      <button id="variant" data-agent-native-component-id="card" data-agent-native-prop-variant="compact">Variant</button>
      <button id="authored" class="canvas-selection-outline" data-variant="compact">Authored</button>
    </body></html>`);
    const authoredBorder = () =>
      page
        .locator("#authored")
        .evaluate((element) => getComputedStyle(element).borderTop);
    const original = await authoredBorder();
    await page.addScriptTag({ content: hydrated() });

    for (const [id, expectedPaint] of [
      // oracle-change: The stroke is an inset box-shadow, dashed for instances by a masked pseudo-element, so it stays a hairline at any zoom.
      ["component", [COMPONENT, "solid", "none"]],
      ["instance", [INSTANCE, "dashed", "none"]],
      ["variant", [VARIANT, "solid", "none"]],
      ["authored", [ACCENT, "solid", "none"]],
    ] as const) {
      const box = await page.locator(`#${id}`).boundingBox();
      if (!box) throw new Error(`Missing test layer ${id}`);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const outline = page.locator(
        '[data-agent-native-edit-overlay="selection"]',
      );
      expect(
        await outline.evaluate((element) => {
          const style = getComputedStyle(element);
          const ring = /^(rgba?\([^)]*\)).* inset$/.exec(style.boxShadow);
          const dash = /^(rgba?\([^)]*\)).* inset$/.exec(
            getComputedStyle(element, "::before").boxShadow,
          );
          return ring
            ? [ring[1], "solid", style.outlineStyle]
            : dash
              ? [dash[1], "dashed", style.outlineStyle]
              : [
                  style.borderTopColor,
                  style.borderTopStyle,
                  style.outlineStyle,
                ];
        }),
      ).toEqual(expectedPaint);
    }
    expect(await authoredBorder()).toBe(original);
  } finally {
    await page.close();
  }
});

async function selectionChrome(selector: string) {
  const page = await browser.newPage({
    viewport: { width: 640, height: 320 },
  });
  try {
    await page.setContent(PAGE);
    await page.addScriptTag({ content: hydrated() });
    await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');

    const box = (await page.locator(selector).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction(() => {
      const overlay = document.querySelector<HTMLElement>(
        '[data-agent-native-edit-overlay="selection"]',
      );
      return overlay && window.getComputedStyle(overlay).display === "block";
    });

    return await page.evaluate(() => {
      const overlay = document.querySelector<HTMLElement>(
        '[data-agent-native-edit-overlay="selection"]',
      )!;
      const style = window.getComputedStyle(overlay);
      const pill = document.querySelector<HTMLElement>(
        '[data-agent-native-edit-overlay="component-tag"]',
      );
      return {
        pill:
          pill && window.getComputedStyle(pill).display !== "none"
            ? pill.textContent
            : null,
        borderWidth: style.borderTopWidth,
        outlineStyle: style.outlineStyle,
        boxShadow: style.boxShadow,
      };
    });
  } finally {
    await page.close();
  }
}

it(
  "marks a component root with one violet stroke, not a doubled outline",
  { timeout: 30_000 },
  async () => {
    const chrome = await selectionChrome("button");

    expect(chrome.pill).toBe("Button →");
    // oracle-change: The single stroke is now a 1px inset box-shadow, so it stays a hairline at any zoom.
    expect(chrome.boxShadow).toBe(`${COMPONENT} 0px 0px 0px 1px inset`);
    expect(chrome.outlineStyle).toBe("none");
    expect(chrome.borderWidth).toBe("0px");
  },
);
