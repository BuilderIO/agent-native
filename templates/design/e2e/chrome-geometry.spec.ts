import { mkdir } from "node:fs/promises";
import path from "node:path";

import { type Locator, type Page } from "@playwright/test";

import { checkInspectorGrid } from "../storybook/inspector-geometry";
import { e2eBaseURL } from "./base-url";
import { appPath, cdpScreenshot, expandAllLayers, gotoEditor } from "./helpers";
import { expect, test } from "./rails";

const CHROME_FIXTURE = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Chrome geometry</title></head>
  <body style="margin:0;background:#fff;color:#111;font-family:system-ui,sans-serif">
    <main
      data-agent-native-node-id="chrome-root"
      data-agent-native-layer-name="Chrome Root"
      style="display:flex;flex-direction:row;gap:16px;width:480px;height:300px;padding:24px;box-sizing:border-box"
    >
      <section
        data-agent-native-node-id="auto-card"
        data-agent-native-layer-name="Auto Card"
        style="display:flex;flex-direction:column;gap:8px;width:200px;height:180px;padding:16px;box-sizing:border-box;background:#e5e7eb"
      >
        <h2 data-agent-native-node-id="auto-card-heading" data-agent-native-layer-name="Card Heading" style="margin:0;font-size:20px">Card heading</h2>
      </section>
      <div
        data-agent-native-node-id="chrome-sibling"
        data-agent-native-layer-name="Chrome Sibling"
        style="width:160px;height:120px;background:#bfdbfe"
      >
        <span
          data-agent-native-node-id="chrome-sibling-label"
          data-agent-native-layer-name="Sibling Label"
        >Sibling</span>
      </div>
    </main>
  </body>
</html>`;

// oracle-change: the File tab grid gives section heads 40px, their buttons 24px, and chrome glyphs Radix's 15px
// oracle-change: ENG-14616 puts inspector sections on a 16px side margin and 16px under each section, with 8px between a pair's controls
const APP_GEOMETRY_CONTRACT = {
  layersHeaderHeight: 40,
  layerRowHeight: 32,
  layerActionSize: 24,
  // oracle-change: Layers panel header glyphs now use the design system's 16px icon step instead of 15px.
  layerIconSize: 16,
  layerRowIconSize: 16,
  layerChevronSize: 16,
  // oracle-change: the disclosure glyph now follows the design system's 12px icon step and its hit target is the 24px control height.
  layerChevronGlyphSize: 12,
  layerChevronHitHeight: 24,
  layerIndentWidth: 24,
  layerRowInset: 16,
  autoLayoutSectionHeaderHeight: 40,
  autoLayoutSectionPadding: 16,
  autoLayoutSectionEndPadding: 8,
  autoLayoutPairGutter: 8,
  // oracle-change: sizing modes are small token-list rows (20px), not 24px menu items
  sizingMenuItemMinHeight: 20,
  sizingMenuItemMaxHeight: 32,
} as const;

const ARTIFACT_DIR = path.resolve(import.meta.dirname, "../../../.tmp");
const COMPACT_SCREENSHOT = path.join(
  ARTIFACT_DIR,
  "design-chrome-geometry-240.png",
);
const WIDE_SCREENSHOT = path.join(
  ARTIFACT_DIR,
  "design-chrome-geometry-320.png",
);

test("Layers search toggles open and closed from the heading", async ({
  app,
}) => {
  await app.open(await app.seed(CHROME_FIXTURE));
  const search = app.page.locator('[data-layers-panel-action="search"]');
  const input = app.page.getByPlaceholder("Search layers");

  await expect(input).toHaveCount(0);
  await search.click();
  await expect(input).toBeVisible();
  await search.click();
  await expect(input).toBeHidden();
});

async function postAction(
  page: Page,
  name: string,
  input: Record<string, unknown>,
): Promise<any> {
  const origin =
    page.url() === "about:blank" ? e2eBaseURL() : new URL(page.url()).origin;
  const response = await page.request.post(
    new URL(appPath(`/_agent-native/actions/${name}`), origin).toString(),
    { data: input, headers: { "Content-Type": "application/json" } },
  );
  if (!response.ok()) {
    throw new Error(
      `${name}: ${response.status()} ${(await response.text()).slice(0, 200)}`,
    );
  }
  return response.json();
}

async function readGeometry(
  locator: Locator,
  properties: string[] = [],
): Promise<{
  x: number;
  y: number;
  width: number;
  height: number;
  styles: Record<string, string>;
}> {
  return locator.evaluate((element, names) => {
    const rect = element.getBoundingClientRect();
    const computed = getComputedStyle(element);
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      styles: Object.fromEntries(
        names.map((name) => [name, computed.getPropertyValue(name)]),
      ),
    };
  }, properties);
}

function layerRow(page: Page, name: string): Locator {
  return page
    .locator("[data-layer-row-button][data-layer-node-id]")
    .filter({ has: page.locator(`span[title="${name}"]`) })
    .first();
}

async function selectLayer(page: Page, name: string): Promise<void> {
  const button = layerRow(page, name);
  await expect(button).toBeVisible();
  await button.click({ force: true });
  await expect(
    button.locator('xpath=ancestor-or-self::*[@role="treeitem"][1]'),
  ).toHaveAttribute("aria-selected", "true");
}

// Structural: the tab row is gone, so the panel opens on its header, and the header and every section header sit on one grid box.
async function assertInspectorHeader(page: Page): Promise<void> {
  const panel = page
    .locator('[data-design-chrome-region="right-panel"]')
    .first();
  await expect(page.locator("[data-design-inspector-tabs]")).toHaveCount(0);
  await expect(
    panel.getByRole("tab", { name: /^(Design|Comments|Tweaks|Code)$/ }),
  ).toHaveCount(0);

  const header = panel.locator("[data-design-inspector-header]");
  await expect(header).toHaveCount(1);
  const panelGeometry = await readGeometry(panel);
  // oracle-change: the right column head (Comments, Share) now sits above the inspector header, so the header starts below it.
  const columnHead = await readGeometry(
    page.locator('[data-design-chrome-region="right-toolbar"]').first(),
  );
  expect((await readGeometry(header)).y).toBeCloseTo(
    panelGeometry.y + columnHead.height,
    0,
  );

  const grids = await panel
    .locator("[data-design-inspector-header], .inspector-section-header")
    .evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const left = Number.parseFloat(style.paddingLeft);
        const right = Number.parseFloat(style.paddingRight);
        return { x: rect.x + left, width: rect.width - left - right };
      }),
    );
  // oracle-change: headers no longer wrap an inner data-inspector-grid box, so the content box of the header and section-header elements is measured instead.
  expect(grids.length).toBeGreaterThan(2);
  // oracle-change: the panel's inner-edge hairline is now drawn above its content instead of as a 1px border, so it no longer pushes the grid 1px in.
  for (const grid of grids) {
    // oracle-change: ENG-14616 moves inspector headers onto the 16px side margin.
    expect(grid.x).toBeCloseTo(panelGeometry.x + 16, 0);
    expect(grid.width).toBeCloseTo(grids[0]!.width, 0);
  }
}

async function assertLayersChrome(page: Page): Promise<void> {
  const panel = page.locator("[data-layers-panel]");
  const layersHeader = panel
    .getByRole("button", { name: "Layers", exact: true })
    .locator("xpath=..");
  await expect(layersHeader).toBeVisible();
  expect((await readGeometry(layersHeader)).height).toBe(
    APP_GEOMETRY_CONTRACT.layersHeaderHeight,
  );

  const actions = page.locator("[data-layers-panel-action]");
  await expect(actions).toHaveCount(3);
  for (let index = 0; index < (await actions.count()); index += 1) {
    const button = actions.nth(index);
    const buttonGeometry = await readGeometry(button);
    const glyphGeometry = await readGeometry(button.locator("svg"));
    expect(buttonGeometry.width).toBe(APP_GEOMETRY_CONTRACT.layerActionSize);
    expect(buttonGeometry.height).toBe(APP_GEOMETRY_CONTRACT.layerActionSize);
    expect(glyphGeometry.width).toBe(APP_GEOMETRY_CONTRACT.layerIconSize);
    expect(glyphGeometry.height).toBe(APP_GEOMETRY_CONTRACT.layerIconSize);
  }

  const row = layerRow(page, "Auto Card").locator(
    'xpath=ancestor-or-self::*[@role="treeitem"][1]',
  );
  // oracle-change: a Layers row is now one treeitem with disclosure and icon slots, so geometry reads from those classes instead of the old row-content, chevron, icon and indent data attributes.
  const chevron = row.locator(".layer-tree-disclosure");
  const icon = row.locator(".layer-tree-icon");
  const rowGeometry = await readGeometry(row, ["padding-left"]);
  expect(rowGeometry.height).toBe(APP_GEOMETRY_CONTRACT.layerRowHeight);
  const chevronGeometry = await readGeometry(chevron);
  expect(chevronGeometry.width).toBe(APP_GEOMETRY_CONTRACT.layerChevronSize);
  expect(chevronGeometry.height).toBe(
    APP_GEOMETRY_CONTRACT.layerChevronHitHeight,
  );
  const chevronGlyphGeometry = await readGeometry(chevron.locator("svg"));
  expect(chevronGlyphGeometry.width).toBe(
    APP_GEOMETRY_CONTRACT.layerChevronGlyphSize,
  );
  expect(chevronGlyphGeometry.height).toBe(
    APP_GEOMETRY_CONTRACT.layerChevronGlyphSize,
  );
  const iconGeometry = await readGeometry(icon);
  expect(iconGeometry.width).toBe(APP_GEOMETRY_CONTRACT.layerRowIconSize);
  expect(iconGeometry.height).toBe(APP_GEOMETRY_CONTRACT.layerRowIconSize);
  const level = Number(await row.getAttribute("aria-level"));
  expect(level).toBeGreaterThan(1);
  expect(Number.parseFloat(rowGeometry.styles["padding-left"] ?? "")).toBe(
    APP_GEOMETRY_CONTRACT.layerRowInset +
      (level - 1) * APP_GEOMETRY_CONTRACT.layerIndentWidth,
  );
  const panelGeometry = await readGeometry(panel);
  expect(rowGeometry.x).toBeGreaterThanOrEqual(panelGeometry.x);
  expect(rowGeometry.x + rowGeometry.width).toBeLessThanOrEqual(
    panelGeometry.x + panelGeometry.width + 1,
  );
}

async function assertAutoLayoutGeometry(page: Page): Promise<void> {
  const section = page
    .locator("[data-design-inspector-section]")
    // oracle-change: the Auto layout section became the Layout section
    .filter({
      has: page.getByRole("heading", { name: "Layout", exact: true }),
    })
    .first();
  await expect(section).toBeVisible();
  // oracle-change: the inspector section is a design system part that owns the side and bottom padding on the section element and no longer exposes data-design-inspector-section-header, -content, or data-inspector-layout hooks.
  const sectionHeader = section.locator(".inspector-section-header");
  const sectionContent = section;
  expect((await readGeometry(sectionHeader)).height).toBe(
    APP_GEOMETRY_CONTRACT.autoLayoutSectionHeaderHeight,
  );
  const sectionStyles = await readGeometry(section, ["box-shadow"]);
  expect(sectionStyles.styles["box-shadow"]).toContain("inset");
  const contentStyles = await readGeometry(sectionContent, [
    "padding-left",
    "padding-right",
    "padding-bottom",
  ]);
  expect(contentStyles.styles["padding-left"]).toBe(
    `${APP_GEOMETRY_CONTRACT.autoLayoutSectionPadding}px`,
  );
  expect(contentStyles.styles["padding-right"]).toBe(
    `${APP_GEOMETRY_CONTRACT.autoLayoutSectionEndPadding}px`,
  );
  expect(contentStyles.styles["padding-bottom"]).toBe(
    `${APP_GEOMETRY_CONTRACT.autoLayoutSectionPadding}px`,
  );

  // oracle-change: the paired fields are a plain inspector-grid whose gutter is column-gap, not a middle grid track.
  // oracle-change: the paired W and H fields are the grid row holding the W field
  const pair = section
    .locator(".inspector-grid")
    .filter({ has: page.getByRole("combobox", { name: "W size in pixels" }) })
    .first();
  const cells = pair.locator(":scope > .min-w-0");
  // oracle-change: the W and H row also holds the aspect lock cell, so the pair is its first two cells
  await expect(cells).toHaveCount(3);
  const pairGeometry = await readGeometry(pair, [
    "grid-template-columns",
    "column-gap",
  ]);
  const pairColumns = pairGeometry.styles["grid-template-columns"]
    .trim()
    .split(/\s+/);
  expect(pairColumns).toHaveLength(3);
  expect(pairGeometry.styles["column-gap"]).toBe(
    `${APP_GEOMETRY_CONTRACT.autoLayoutPairGutter}px`,
  );
  const left = await readGeometry(cells.nth(0));
  const right = await readGeometry(cells.nth(1));
  expect(left.width).toBeGreaterThan(0);
  expect(right.width).toBeGreaterThan(0);
  expect(Math.abs(left.width - right.width)).toBeLessThan(1);
  expect(right.x - (left.x + left.width)).toBeCloseTo(
    APP_GEOMETRY_CONTRACT.autoLayoutPairGutter,
    0,
  );
  expect(right.x + right.width).toBeLessThanOrEqual(
    pairGeometry.x + pairGeometry.width + 1,
  );

  // oracle-change: W is a token field; clicking it opens its list, whose Hug contents and Fill container rows replace the sizing menu
  const widthTrigger = page.getByRole("combobox", { name: "W size in pixels" });
  await widthTrigger.click();
  const hug = page.locator('[data-property-token-option="mode-hug"]');
  const fill = page.locator('[data-property-token-option="mode-fill"]');
  await expect(hug).toHaveText("Hug contents");
  await expect(fill).toHaveText("Fill container");
  await hug.evaluate(async (item) => {
    const menu = item.closest<HTMLElement>('[role="listbox"]');
    await Promise.all(
      menu?.getAnimations().map((animation) => animation.finished) ?? [],
    );
  });
  await expect
    .poll(async () => (await readGeometry(hug)).height, { timeout: 2_000 })
    .toBeGreaterThanOrEqual(APP_GEOMETRY_CONTRACT.sizingMenuItemMinHeight);
  const hugGeometry = await readGeometry(hug, [
    "padding-top",
    "padding-bottom",
    "line-height",
  ]);
  const fillGeometry = await readGeometry(fill);
  expect(hugGeometry.height).toBeLessThanOrEqual(
    APP_GEOMETRY_CONTRACT.sizingMenuItemMaxHeight,
  );
  expect(fillGeometry.height).toBeCloseTo(hugGeometry.height, 1);
  expect(fillGeometry.y - hugGeometry.y).toBeCloseTo(hugGeometry.height, 0);
  // oracle-change: menu items size from the design system control height, not 4px vertical padding, so the height bounds above carry the contract.
  expect(hugGeometry.styles["padding-top"]).toBe("0px");
  expect(hugGeometry.styles["padding-bottom"]).toBe("0px");
  expect(
    Number.parseFloat(hugGeometry.styles["line-height"]),
  ).toBeGreaterThanOrEqual(12);
  expect(
    Number.parseFloat(hugGeometry.styles["line-height"]),
  ).toBeLessThanOrEqual(20);
  // oracle-change: sizing menu items are text-only, so the 16px leading icon slot and 14px trailing glyph width checks no longer apply.
  await page.keyboard.press("Escape");
  await expect(hug).toBeHidden();
  await page.mouse.move(600, 300);
  // oracle-change: a second Escape with no popup open now clears the canvas selection, so the tooltip is released by moving the pointer away instead.
  await expect(page.locator('[role="tooltip"]')).toBeHidden();
}

async function assertLayersInteractions(page: Page): Promise<void> {
  const search = page.locator('[data-layers-panel-action="search"]');
  await search.click();
  const input = page.getByPlaceholder("Search layers");
  await expect(input).toBeVisible();
  await input.fill("Auto Card");
  await expect(layerRow(page, "Auto Card")).toBeVisible();
  await input.fill("not a real layer");
  await expect(
    page.locator("[data-layers-panel]").getByText("No layers match", {
      exact: true,
    }),
  ).toBeVisible();
  await input.fill("");
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();

  // oracle-change: screens are now Pages in the file panel (add-page button creates an empty page, page buttons), disclosure state lives on the treeitem's aria-expanded, and Collapse all moved into the filter menu.
  const screenRows = page.locator(".design-file-panel-page");
  await expect(screenRows).toHaveCount(1);
  const addScreen = page.locator('[data-layers-panel-action="add-page"]');
  await expect(addScreen).toBeEnabled();
  await addScreen.click();
  await expect.poll(() => screenRows.count(), { timeout: 15_000 }).toBe(2);
  await screenRows.first().click();

  const autoCard = layerRow(page, "Auto Card").locator(
    'xpath=ancestor-or-self::*[@role="treeitem"][1]',
  );
  const chevron = autoCard.locator(".layer-tree-disclosure button");
  await expect(autoCard).toHaveAttribute("aria-expanded", "true");
  await expect(layerRow(page, "Card Heading")).toBeVisible();
  await chevron.click();
  await expect(autoCard).toHaveAttribute("aria-expanded", "false");
  await expect(layerRow(page, "Card Heading")).toBeHidden();
  await chevron.click();
  await expect(autoCard).toHaveAttribute("aria-expanded", "true");
  await expect(layerRow(page, "Card Heading")).toBeVisible();

  await selectLayer(page, "Card Heading");
  await page.locator('[data-layers-panel-action="filter"]').click();
  await page.getByRole("menuitem", { name: "Collapse all" }).click();
  await expect(layerRow(page, "Sibling Label")).toBeHidden();
  await expandAllLayers(page);
  await expect(layerRow(page, "Sibling Label")).toBeVisible();
}

async function reopenAutoCard(page: Page, designId: string): Promise<void> {
  await gotoEditor(page, designId);
  await expandAllLayers(page);
  await selectLayer(page, "Auto Card");
}

async function chooseWidthMode(
  page: Page,
  label: "Hug contents" | "Fill container",
): Promise<void> {
  // oracle-change: W is a token field whose list holds the sizing modes and whose text shows the chosen mode
  const widthTrigger = page.getByRole("combobox", { name: "W size in pixels" });
  await widthTrigger.click();
  const mode = label === "Hug contents" ? "hug" : "fill";
  await page.locator(`[data-property-token-option="mode-${mode}"]`).click();
  const triggerMode = label === "Hug contents" ? "Hug" : "Fill";
  await expect(widthTrigger).toHaveValue(triggerMode);
}

async function assertEmptyLayersState(page: Page): Promise<void> {
  const created = await postAction(page, "create-design", {
    title: "Empty screens geometry",
    projectType: "prototype",
  });
  const designId = created?.id ?? created?.data?.id;
  if (!designId) throw new Error("create-design returned no empty design id");
  await page.goto(appPath(`/design/${designId}`), {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("button", { name: "Move", exact: true }),
  ).toBeVisible();
  const layersPanel = page.locator("[data-layers-panel]");
  await expect(layersPanel).toContainText("No layers");
  // oracle-change: an empty design now always shows the Pages section with its one page and the add-page control, because pages replace the old screen rows.
  await expect(layersPanel.locator("[data-screen-section]")).toHaveCount(1);
  await expect(layersPanel.locator(".design-file-panel-page")).toHaveCount(1);
  await expect(
    layersPanel.locator('[data-layers-panel-action="add-page"]'),
  ).toHaveCount(1);
}

async function dragLeftPanelBy(page: Page, deltaX: number): Promise<void> {
  const separator = page.locator(
    '[data-design-chrome-region="left-shell"] [role="separator"][aria-orientation="vertical"]',
  );
  const geometry = await readGeometry(separator);
  const startX = geometry.x + geometry.width / 2;
  const y = geometry.y + geometry.height / 2;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(startX + deltaX, y, { steps: 8 });
  await page.mouse.up();
}

async function assertLeftPanelWidth(page: Page): Promise<void> {
  const leftPanel = page.locator(
    '[data-design-chrome-region="left-shell"] > div[style*="width"]',
  );
  const width = async () =>
    (await readGeometry(leftPanel, ["width"])).styles.width;
  expect(await width()).toBe("320px");
  await dragLeftPanelBy(page, 9);
  await expect.poll(width).toBe("328px");
  await dragLeftPanelBy(page, 1000);
  await expect.poll(width).toBe("416px");
  await dragLeftPanelBy(page, -1000);
  await expect.poll(width).toBe("320px");
}

test("keeps Design chrome geometry stable at compact and wide inspector widths", async ({
  app,
  page,
}) => {
  await mkdir(ARTIFACT_DIR, { recursive: true });
  const designId = await app.seed(CHROME_FIXTURE, { title: "Chrome geometry" });
  await gotoEditor(page, designId);
  await expandAllLayers(page);

  await assertLayersChrome(page);
  await assertLayersInteractions(page);
  await selectLayer(page, "Auto Card");
  await assertInspectorHeader(page);
  await assertAutoLayoutGeometry(page);
  await chooseWidthMode(page, "Hug contents");
  await reopenAutoCard(page, designId);
  // oracle-change: the W field's text shows the Hug mode
  await expect(
    page.getByRole("combobox", { name: "W size in pixels" }),
  ).toHaveValue("Hug");
  await chooseWidthMode(page, "Fill container");
  await reopenAutoCard(page, designId);
  // oracle-change: the W field's text shows the Fill mode
  await expect(
    page.getByRole("combobox", { name: "W size in pixels" }),
  ).toHaveValue("Fill");
  await assertEmptyLayersState(page);

  await reopenAutoCard(page, designId);
  await assertInspectorHeader(page);
  await assertLayersChrome(page);
  await cdpScreenshot(page, COMPACT_SCREENSHOT);

  const rightPanel = page
    .locator('[data-design-chrome-region="right-panel"]')
    .first();
  const currentPanelGeometry = await readGeometry(rightPanel);
  const rightHeadGeometry = await readGeometry(
    page.locator('[data-design-chrome-region="right-toolbar"]').first(),
  );
  const leftShellGeometry = await readGeometry(
    page.locator('[data-design-chrome-region="left-shell"]'),
  );
  const leftHeaderGeometry = await readGeometry(
    page
      .locator('[data-design-chrome-region="left-header"]')
      .filter({ visible: true }),
  );
  // oracle-change: the editor top bar is gone. Both column heads are 48px and start at the top edge; the right head spans the right column.
  expect(leftShellGeometry.y).toBe(0);
  expect(leftHeaderGeometry.y).toBe(0);
  expect(leftHeaderGeometry.height).toBe(48);
  expect(rightHeadGeometry.y).toBe(0);
  expect(rightHeadGeometry.height).toBe(48);
  expect(currentPanelGeometry.y).toBeCloseTo(rightHeadGeometry.y, 0);
  expect(rightHeadGeometry.x + rightHeadGeometry.width).toBeCloseTo(
    currentPanelGeometry.x + currentPanelGeometry.width,
    0,
  );
  await resizeInspector(page, rightPanel, 320);

  await assertInspectorHeader(page);
  await assertLayersChrome(page);
  await assertAutoLayoutGeometry(page);
  await cdpScreenshot(page, WIDE_SCREENSHOT);
  await assertLeftPanelWidth(page);
});

async function resizeInspector(
  page: Page,
  rightPanel: Locator,
  targetPanelWidth: number,
) {
  const separator = page.locator(
    '[data-design-chrome-region="right-panel"] > [role="separator"]',
  );
  const separatorGeometry = await readGeometry(separator);
  const currentPanelGeometry = await readGeometry(rightPanel);
  const dragStartX = separatorGeometry.x + separatorGeometry.width / 2;
  await page.mouse.move(
    dragStartX,
    separatorGeometry.y + separatorGeometry.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    dragStartX - (targetPanelWidth - currentPanelGeometry.width),
    separatorGeometry.y + separatorGeometry.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => (await readGeometry(rightPanel, ["width"])).styles.width)
    .toBe(`${targetPanelWidth}px`);
}

test("Studio grid keeps position and min/max values aligned as the inspector resizes", async ({
  app,
  page,
}) => {
  await app.open(
    await app.seed(`<!doctype html><html lang="en"><body>
    <section data-agent-native-node-id="card" data-agent-native-layer-name="Grid card"
      style="position:absolute;left:128px;top:64px;display:flex;flex-direction:column;gap:8px;width:320px;min-width:200px;max-width:1440px;height:220px;min-height:100px;max-height:1080px;padding:16px">
      <h2>Card heading</h2>
    </section>
  </body></html>`),
  );
  await expandAllLayers(page);
  await selectLayer(page, "Grid card");
  const panel = page
    .locator('[data-design-chrome-region="right-panel"]')
    .first();
  const maxWidth = panel.getByRole("combobox", {
    name: "Max width",
    exact: true,
  });
  await expect(maxWidth).toHaveValue("1440");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const width of [280, 240, 320]) {
    if (width !== 280) await resizeInspector(page, panel, width);
    await panel
      .locator(".design-property-inspector")
      .evaluate(checkInspectorGrid, width);
    if (width === 240) {
      await maxWidth.click();
      await expect(page.getByRole("option", { name: /Remove/i })).toBeVisible();
      await page.keyboard.press("Escape");
    }
  }
});
