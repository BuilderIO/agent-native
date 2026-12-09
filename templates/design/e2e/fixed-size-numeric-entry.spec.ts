import { type Page } from "@playwright/test";

import { appPath, expandAllLayers } from "./helpers";
import { expect, expectOnlyChanged, styleOf, test, type App } from "./rails";

const ROW_FRAME_ID = "fixed-size-row-frame";
const ROW_COMPANION_ID = "fixed-size-row-companion";
const COLUMN_LEAF_ID = "fixed-size-column-leaf";
const COLUMN_COMPANION_ID = "fixed-size-column-companion";

type DesignRecord = {
  files?: Array<{ id: string; filename?: string; content?: string }>;
};

const CONSTRAINED_FLEX_HTML = `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="box-sizing:border-box;width:480px;height:360px;margin:0;padding:20px;display:flex;flex-direction:column;gap:20px">
  <section data-agent-native-node-id="fixed-size-row-parent" data-agent-native-layer-name="Row Parent" data-an-primitive="frame" style="box-sizing:border-box;width:180px;height:140px;padding:8px;display:flex;flex-direction:row;align-items:stretch;gap:8px;flex:0 0 auto;background:#e2e8f0">
    <div data-agent-native-node-id="${ROW_FRAME_ID}" data-agent-native-layer-name="Row Frame" data-an-primitive="frame" style="box-sizing:border-box;width:120px;height:100%;min-width:0;flex:0 1 auto;display:flex;align-items:center;background:#2563eb"><span>Frame</span></div>
    <div data-agent-native-node-id="${ROW_COMPANION_ID}" data-agent-native-layer-name="Row Companion" data-an-primitive="rectangle" style="box-sizing:border-box;width:30px;height:40px;flex:0 1 auto;background:#f97316"></div>
  </section>
  <section data-agent-native-node-id="fixed-size-column-parent" data-agent-native-layer-name="Column Parent" data-an-primitive="frame" style="box-sizing:border-box;width:180px;height:140px;padding:8px;display:flex;flex-direction:column;align-items:stretch;gap:8px;flex:0 0 auto;background:#e2e8f0">
    <div data-agent-native-node-id="${COLUMN_LEAF_ID}" data-agent-native-layer-name="Column Leaf" data-an-primitive="rectangle" style="box-sizing:border-box;width:100%;height:80px;min-height:0;flex:0 1 auto;background:#16a34a"></div>
    <div data-agent-native-node-id="${COLUMN_COMPANION_ID}" data-agent-native-layer-name="Column Companion" data-an-primitive="rectangle" style="box-sizing:border-box;width:40px;height:24px;flex:0 1 auto;background:#f97316"></div>
  </section>
</body></html>`;

async function readDesign(page: Page, designId: string) {
  const response = await page.request.get(
    appPath(`/_agent-native/actions/get-design?id=${designId}`),
  );
  if (!response.ok()) throw new Error(await response.text());
  return (await response.json()) as DesignRecord;
}

async function readInlineSizingStyles(
  page: Page,
  designId: string,
  screenId: string,
  nodeId: string,
) {
  const design = await readDesign(page, designId);
  const content = design.files?.find((file) => file.id === screenId)?.content;
  if (!content) throw new Error(`missing saved source for ${screenId}`);
  return page.evaluate(
    ({ html, id }) => {
      const parsed = new DOMParser().parseFromString(html, "text/html");
      const node = parsed.querySelector<HTMLElement>(
        `[data-agent-native-node-id="${id}"]`,
      );
      if (!node) throw new Error(`missing source node ${id}`);
      return {
        width: node.style.width,
        height: node.style.height,
        alignSelf: node.style.getPropertyValue("align-self"),
        flexShrink: node.style.flexShrink,
      };
    },
    { html: content, id: nodeId },
  );
}

async function renderedSize(app: App, nodeId: string) {
  const rect = await app.designRect(nodeId);
  return { width: rect.width, height: rect.height };
}

async function selectLayer(page: Page, name: string) {
  const row = page
    .getByRole("tree", { name: "Layers" })
    .getByRole("treeitem", { name: new RegExp(`\\b${name}\\b`) })
    .first();
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(row).toHaveAttribute("aria-selected", "true");
}

async function setDimension(page: Page, axis: "W" | "H", value: number) {
  const input = page.getByRole("combobox", { name: `${axis} size in pixels` });
  await expect(input).toBeVisible();
  await input.fill(String(value));
  await input.press("Enter");
}

function sizeField(page: Page, axis: "W" | "H") {
  return page.getByRole("combobox", { name: `${axis} size in pixels` });
}

async function expectSizingMode(
  page: Page,
  axis: "W" | "H",
  mode: "Fixed" | "Fill",
) {
  // oracle-change: W/H are token fields whose text shows Fill, or the pixel size when Fixed
  await expect(sizeField(page, axis)).toHaveValue(
    mode === "Fill" ? "Fill" : /^\d+$/,
  );
}

async function setSizingMode(
  page: Page,
  axis: "W" | "H",
  currentMode: "Fixed" | "Fill",
  nextMode: "Fixed" | "Fill",
) {
  await expectSizingMode(page, axis, currentMode);
  await sizeField(page, axis).click();
  await page
    // oracle-change: sizing modes are rows of the W/H token field list, not a separate menu
    .getByRole("option", {
      name: nextMode === "Fill" ? "Fill container" : "Fixed",
      exact: true,
    })
    .click();
}

async function reopenAndSelect(app: App, designId: string, layer: string) {
  await app.open(designId);
  await expandAllLayers(app.page);
  await selectLayer(app.page, layer);
}

async function screenFileId(page: Page, designId: string) {
  const design = await readDesign(page, designId);
  const file = design.files?.find(
    (candidate) => candidate.filename === "index.html",
  );
  if (!file) throw new Error("seeded design has no index.html");
  return file.id;
}

test("numeric Fixed size sticks on a Frame's row main axis while its cross axis stays Fill", async ({
  app,
  page,
}) => {
  const designId = await app.seed(CONSTRAINED_FLEX_HTML);
  const screenId = await screenFileId(page, designId);
  await reopenAndSelect(app, designId, "Row Frame");
  // oracle-change: picking the already active Fill row is a no-op, so the 100% cross axis is set Fixed and back to Fill to land on stretch
  await setSizingMode(page, "H", "Fill", "Fixed");
  await setSizingMode(page, "H", "Fixed", "Fill");
  await expect
    .poll(() => readInlineSizingStyles(page, designId, screenId, ROW_FRAME_ID))
    .toMatchObject({ height: "auto", alignSelf: "stretch" });
  await app.settled();
  const before = await app.savedNodes(designId);

  await setDimension(page, "W", 260);
  await app.settled();

  expect(
    await readInlineSizingStyles(page, designId, screenId, ROW_FRAME_ID),
  ).toEqual({
    width: "260px",
    height: "auto",
    alignSelf: "stretch",
    flexShrink: "0",
  });
  const after = await app.savedNodes(designId);
  expectOnlyChanged(before, after, [ROW_FRAME_ID, ROW_COMPANION_ID]);
  expect(
    styleOf(after.get(ROW_COMPANION_ID)),
    "the fixed sibling is pinned in the overfull row",
  ).toEqual({ ...styleOf(before.get(ROW_COMPANION_ID)), flex: "0 0 auto" });
  expect(await renderedSize(app, ROW_FRAME_ID)).toEqual({
    width: 260,
    height: 124,
  });
  expect(await renderedSize(app, ROW_COMPANION_ID)).toEqual({
    width: 30,
    height: 40,
  });

  await reopenAndSelect(app, designId, "Row Frame");
  await expectSizingMode(page, "W", "Fixed");
  await expectSizingMode(page, "H", "Fill");
  expect(await renderedSize(app, ROW_FRAME_ID)).toEqual({
    width: 260,
    height: 124,
  });

  await setSizingMode(page, "H", "Fill", "Fixed");
  await app.settled();
  expect(
    await readInlineSizingStyles(page, designId, screenId, ROW_FRAME_ID),
  ).toEqual({
    width: "260px",
    height: "124px",
    alignSelf: "auto",
    flexShrink: "0",
  });
  await expectSizingMode(page, "H", "Fixed");
  expect(await renderedSize(app, ROW_FRAME_ID)).toEqual({
    width: 260,
    height: 124,
  });
  expect(
    await renderedSize(app, ROW_COMPANION_ID),
    "the fixed 30x40 sibling keeps its size",
  ).toEqual({ width: 30, height: 40 });
});

test("numeric Fixed size sticks on a leaf's column main axis while its cross axis stays Fill", async ({
  app,
  page,
}) => {
  const designId = await app.seed(CONSTRAINED_FLEX_HTML);
  const screenId = await screenFileId(page, designId);
  await reopenAndSelect(app, designId, "Column Leaf");
  // oracle-change: picking the already active Fill row is a no-op, so the 100% cross axis is set Fixed and back to Fill to land on stretch
  await setSizingMode(page, "W", "Fill", "Fixed");
  await setSizingMode(page, "W", "Fixed", "Fill");
  await expect
    .poll(() =>
      readInlineSizingStyles(page, designId, screenId, COLUMN_LEAF_ID),
    )
    .toMatchObject({ width: "auto", alignSelf: "stretch" });
  await app.settled();
  const before = await app.savedNodes(designId);

  await setDimension(page, "H", 220);
  await app.settled();

  expect(
    await readInlineSizingStyles(page, designId, screenId, COLUMN_LEAF_ID),
  ).toEqual({
    width: "auto",
    height: "220px",
    alignSelf: "stretch",
    flexShrink: "0",
  });
  const after = await app.savedNodes(designId);
  expectOnlyChanged(before, after, [COLUMN_LEAF_ID, COLUMN_COMPANION_ID]);
  expect(
    styleOf(after.get(COLUMN_COMPANION_ID)),
    "the fixed sibling is pinned in the overfull column",
  ).toEqual({ ...styleOf(before.get(COLUMN_COMPANION_ID)), flex: "0 0 auto" });
  expect(await renderedSize(app, COLUMN_LEAF_ID)).toEqual({
    width: 164,
    height: 220,
  });
  expect(await renderedSize(app, COLUMN_COMPANION_ID)).toEqual({
    width: 40,
    height: 24,
  });

  await reopenAndSelect(app, designId, "Column Leaf");
  await expectSizingMode(page, "W", "Fill");
  await expectSizingMode(page, "H", "Fixed");
  expect(await renderedSize(app, COLUMN_LEAF_ID)).toEqual({
    width: 164,
    height: 220,
  });

  await setSizingMode(page, "W", "Fill", "Fixed");
  await app.settled();
  expect(
    await readInlineSizingStyles(page, designId, screenId, COLUMN_LEAF_ID),
  ).toEqual({
    width: "164px",
    height: "220px",
    alignSelf: "auto",
    flexShrink: "0",
  });
  await expectSizingMode(page, "W", "Fixed");
  expect(await renderedSize(app, COLUMN_LEAF_ID)).toEqual({
    width: 164,
    height: 220,
  });
  expect(
    await renderedSize(app, COLUMN_COMPANION_ID),
    "the fixed 40x24 sibling keeps its size",
  ).toEqual({ width: 40, height: 24 });
});
