import { type FrameLocator, type Locator, type Page } from "@playwright/test";

import { appPath, designFrame, expandAllLayers } from "./helpers";
import { type App, childrenOf, expect, expectOnlyChanged, test } from "./rails";

const MOD = process.platform === "darwin" ? "Meta" : "Control";
const FIXTURE = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Boolean Subtract</title></head>
  <body style="margin:0;min-height:900px;background:#ffffff">
    <div data-agent-native-node-id="stage" data-agent-native-layer-name="Stage" data-an-primitive="frame" style="position:absolute;left:24px;top:24px;width:340px;height:160px;background:transparent">
      <div data-agent-native-node-id="base" data-agent-native-layer-name="Base" data-an-primitive="rectangle" style="position:absolute;left:0px;top:0px;width:80px;height:80px;background-color:#cc3366;border-radius:8px;opacity:0.5"></div>
      <div data-agent-native-node-id="cutter" data-agent-native-layer-name="Cutter" data-an-primitive="ellipse" style="position:absolute;left:20px;top:20px;width:40px;height:40px;background-color:#3366cc"></div>
      <div data-agent-native-node-id="hotkey-base" data-agent-native-layer-name="Hotkey Base" data-an-primitive="rectangle" style="position:absolute;left:140px;top:0px;width:80px;height:80px;background-color:#cc3366;border-radius:8px;opacity:0.5"></div>
      <div data-agent-native-node-id="hotkey-cutter" data-agent-native-layer-name="Hotkey Cutter" data-an-primitive="ellipse" style="position:absolute;left:160px;top:20px;width:40px;height:40px;background-color:#3366cc"></div>
    </div>
    <div data-agent-native-node-id="overlap-stage" data-agent-native-layer-name="Overlap Stage" data-an-primitive="frame" style="position:absolute;left:400px;top:24px;width:140px;height:120px;background:transparent">
      <div data-agent-native-node-id="overlap-base" data-agent-native-layer-name="Overlap Base" data-an-primitive="rectangle" style="position:absolute;left:0px;top:0px;width:100px;height:100px;background-color:#cc3366"></div>
      <div data-agent-native-node-id="overlap-cutter-a" data-agent-native-layer-name="Overlap Cutter A" data-an-primitive="rectangle" style="position:absolute;left:25px;top:25px;width:50px;height:50px;background-color:#3366cc"></div>
      <div data-agent-native-node-id="overlap-cutter-b" data-agent-native-layer-name="Overlap Cutter B" data-an-primitive="rectangle" style="position:absolute;left:50px;top:25px;width:50px;height:50px;background-color:#3366cc"></div>
    </div>
  </body>
</html>`;

async function getDesign(page: Page, designId: string) {
  const response = await page.request.get(
    appPath(
      `/_agent-native/actions/get-design?id=${encodeURIComponent(designId)}`,
    ),
  );
  if (!response.ok()) {
    throw new Error(`get-design failed: ${response.status()}`);
  }
  return (await response.json()) as {
    files?: { id: string; filename?: string; content?: string }[];
  };
}

async function screenId(page: Page, designId: string, filename: string) {
  const id = (await getDesign(page, designId)).files?.find(
    (file) => file.filename === filename,
  )?.id;
  if (!id) throw new Error(`${filename} was not saved`);
  return id;
}

async function designContent(page: Page, designId: string, filename: string) {
  return (
    (await getDesign(page, designId)).files?.find(
      (file) => file.filename === filename,
    )?.content ?? ""
  );
}

function booleanCutterStrokeMarkup(content: string, rootId: string): string {
  const rootStart = content.indexOf(`data-agent-native-node-id="${rootId}"`);
  const marker = content.indexOf(
    'data-an-boolean-cutter-stroke="true"',
    rootStart,
  );
  if (rootStart < 0 || marker < 0) {
    throw new Error(`Could not find cutter stroke use for Boolean ${rootId}`);
  }
  const start = content.lastIndexOf("<use", marker);
  const end = content.indexOf(">", marker);
  return content.slice(start, end + 1);
}

function layerRow(page: Page, name: string) {
  return page
    .getByRole("tree", { name: "Layers" })
    .getByRole("button", { name, exact: true });
}

function layerTreeItem(page: Page, name: string) {
  return layerRow(page, name)
    .first()
    .locator('xpath=ancestor::*[@role="treeitem"][1]');
}

function svgSourceTag(content: string, marker: string): string {
  const markerIndex = content.indexOf(marker);
  const start = content.lastIndexOf("<svg", markerIndex);
  const end = content.indexOf(">", markerIndex);
  if (markerIndex < 0 || start < 0 || end < 0) {
    throw new Error(`Could not find SVG source tag containing ${marker}`);
  }
  return content.slice(start, end + 1);
}

function inspectorSection(page: Page, title: RegExp): Locator {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: title }) })
    .first();
}

function addStrokeButton(section: Locator): Locator {
  return section.locator(
    '[data-design-inspector-section-header] button[aria-label="Add stroke"]:has(svg)',
  );
}

async function openBooleanMenu(app: App, selectedNodeId: string) {
  const page = app.page;
  const rect = await app.designRect(selectedNodeId, "index.html");
  const point = await app.pagePoint(
    rect.x + rect.width / 2,
    rect.y + rect.height / 2,
    "index.html",
  );
  await page.mouse.click(point.x, point.y, { button: "right" });
  const menu = page.getByRole("menu").last();
  const booleanOperations = menu.getByRole("menuitem", {
    name: "Boolean operations",
    exact: true,
  });
  await expect(booleanOperations).toBeVisible();
  await booleanOperations.hover();
  const submenu = page.getByRole("menu").last();
  await expect(
    submenu.getByRole("menuitem", { name: /^Subtract/ }),
  ).toBeVisible();
  return submenu;
}

async function setInspectorValue(
  page: Page,
  label: string,
  value: string,
): Promise<void> {
  const input = page.locator(`input[aria-label="${label}" i]`).last();
  await expect(input).toBeVisible();
  await input.fill(value);
  await input.press("Enter");
}

async function expectPositionReadback(input: Locator, expected: number) {
  await expect
    .poll(async () =>
      Math.abs(Number.parseFloat(await input.inputValue()) - expected),
    )
    .toBeLessThanOrEqual(0.02);
}

async function booleanMaskPixels(
  frame: FrameLocator,
  index = 0,
  removeTransform = false,
  samples: Record<string, [number, number]> = {
    outside: [10, 40],
    hole: [40, 40],
    roundedCorner: [3, 3],
    insideRoundedCorner: [15, 3],
    cutEdge: [18, 40],
  },
  width = 80,
  height = 80,
) {
  return frame
    .locator('svg[data-an-primitive="boolean"]')
    .nth(index)
    .evaluate(
      async (root, options) => {
        const rootStyle = root.getAttribute("style");
        if (options.removeTransform) root.style.removeProperty("transform");
        root.style.position = "static";
        root.style.left = "0px";
        root.style.top = "0px";
        const svg = new XMLSerializer().serializeToString(root);
        if (rootStyle === null) root.removeAttribute("style");
        else root.setAttribute("style", rootStyle);
        const url = URL.createObjectURL(
          new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
        );
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = options.width;
          canvas.height = options.height;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas 2D context is unavailable");
          context.drawImage(image, 0, 0, options.width, options.height);
          return Object.fromEntries(
            Object.entries(options.samples).map(([name, [x, y]]) => [
              name,
              Array.from(context.getImageData(x, y, 1, 1).data),
            ]),
          );
        } finally {
          URL.revokeObjectURL(url);
        }
      },
      { removeTransform, samples, width, height },
    );
}

test.use({ viewport: { width: 1600, height: 1000 } });

test("Subtract creates an editable, transparent mask with undo and unique duplicate references", async ({
  app,
  page,
}) => {
  test.setTimeout(180_000);
  const designId = await app.seed(FIXTURE, {
    files: {
      "about.html":
        "<!doctype html><html><body><p>Untouched screen</p></body></html>",
    },
  });
  const indexScreenId = await screenId(page, designId, "index.html");
  const untouchedScreen = await designContent(page, designId, "about.html");

  await app.open(designId);
  await expandAllLayers(page);
  await layerRow(page, "Base").click();
  await layerRow(page, "Cutter").click({ modifiers: ["Shift"] });
  await expect
    .poll(() => page.locator('[role="treeitem"][aria-selected="true"]').count())
    .toBe(2);

  const submenu = await openBooleanMenu(app, "cutter");
  await submenu.getByRole("menuitem", { name: /^Subtract/ }).click();

  const frame = designFrame(page, indexScreenId);
  const booleanRoot = frame.locator('svg[data-an-primitive="boolean"]');
  await expect(booleanRoot).toBeVisible();
  await expect
    .poll(async () => (await layerRow(page, "Subtract").textContent()) ?? "")
    .toContain("Subtract");

  await booleanRoot.screenshot({
    path: test.info().outputPath("boolean-subtract-live-root.png"),
  });
  const [outside, hole] = await booleanMaskPixels(frame).then((pixels) => [
    pixels.outside,
    pixels.hole,
  ]);
  expect(outside?.[3]).toBeGreaterThanOrEqual(126);
  expect(outside?.[3]).toBeLessThanOrEqual(129);
  expect(outside?.[0]).toBeGreaterThan(150);
  expect(hole?.[3]).toBe(0);

  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toContain('data-an-primitive="boolean"');
  const createdContent = await designContent(page, designId, "index.html");
  expect(createdContent).toContain('data-an-primitive="boolean"');
  expect(createdContent).toContain('data-an-boolean-operand="base"');
  expect(createdContent).toContain('data-an-boolean-operand="subtract"');
  expect(await designContent(page, designId, "about.html")).toBe(
    untouchedScreen,
  );
  await expect(
    page.getByRole("heading", { name: "Stroke", exact: true }),
  ).toBeVisible();

  await page.keyboard.press(`${MOD}+d`);
  const duplicateFrame = designFrame(page, indexScreenId);
  await expect(
    duplicateFrame.locator('svg[data-an-primitive="boolean"]'),
  ).toHaveCount(2);
  const refs = await duplicateFrame.locator("body").evaluate(() => {
    const ids = Array.from(document.querySelectorAll("[id]"), (node) =>
      node.getAttribute("id"),
    );
    const roots = Array.from(
      document.querySelectorAll<SVGSVGElement>(
        'svg[data-an-primitive="boolean"]',
      ),
    );
    return {
      idsAreUnique: new Set(ids).size === ids.length,
      masksResolve: roots.every((root) => {
        const reference = root
          .querySelector('use[data-an-boolean-result="true"]')
          ?.getAttribute("mask");
        const maskId = reference?.match(/^url\(#(.+)\)$/)?.[1];
        return Boolean(
          maskId &&
          root.querySelector(`#${CSS.escape(maskId)}`)?.tagName === "mask",
        );
      }),
    };
  });
  expect(refs).toEqual({ idsAreUnique: true, masksResolve: true });

  await page.keyboard.press(`${MOD}+z`);
  await expect(
    designFrame(page, indexScreenId).locator(
      'svg[data-an-primitive="boolean"]',
    ),
  ).toHaveCount(1);
  await page.keyboard.press(`${MOD}+z`);
  await expect(
    designFrame(page, indexScreenId).locator(
      'svg[data-an-primitive="boolean"]',
    ),
  ).toHaveCount(0);
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .not.toContain('data-an-primitive="boolean"');
  await page.keyboard.press(`${MOD}+Shift+z`);
  await expect(
    designFrame(page, indexScreenId).locator(
      'svg[data-an-primitive="boolean"]',
    ),
  ).toHaveCount(1);
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toContain('data-an-primitive="boolean"');
  expect(await designContent(page, designId, "about.html")).toBe(
    untouchedScreen,
  );

  await layerRow(page, "Subtract").first().click();
  const fillSection = inspectorSection(page, /^Fill$/i);
  const hideFill = fillSection.locator('button[aria-label="Hide layer"]');
  await expect(hideFill).toBeVisible();
  await hideFill.click();
  await expect(
    fillSection.locator('button[aria-label="Show layer"]'),
  ).toBeVisible();
  await expect
    .poll(async () => (await booleanMaskPixels(frame)).outside?.[3])
    .toBe(0);
  await fillSection.locator('button[aria-label="Show layer"]').click();
  await expect
    .poll(async () => (await booleanMaskPixels(frame)).outside?.[3])
    .toBeGreaterThanOrEqual(126);
  await expect
    .poll(async () => (await booleanMaskPixels(frame)).outside?.[3])
    .toBeLessThanOrEqual(129);

  await layerRow(page, "Subtract").first().click();
  const addStroke = addStrokeButton(inspectorSection(page, /^Stroke$/i));
  await expect(addStroke).toHaveCount(1);
  await addStroke.click();
  await setInspectorValue(page, "Weight", "4");
  const strokedPixels = await booleanMaskPixels(frame);
  expect(strokedPixels.cutEdge?.[3]).toBeGreaterThan(0);
  expect(strokedPixels.hole?.[3]).toBe(0);
  await page.screenshot({
    path: test.info().outputPath("boolean-subtract-stroke.png"),
    fullPage: true,
  });

  await layerRow(page, "Subtract").first().click();
  await setInspectorValue(page, "Rotation", "45");
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-an-primitive="boolean"',
      ),
    )
    .toMatch(/transform:\s*rotate\(-45deg\)/);

  const subtractRow = layerTreeItem(page, "Subtract");
  const expandSubtract = subtractRow.getByRole("button", {
    name: "Expand layer",
  });
  await expect(expandSubtract).toBeVisible();
  await expandSubtract.click();
  await expect(layerRow(page, "Cutter").first()).toBeVisible();
  await layerRow(page, "Cutter").first().click();
  await setInspectorValue(page, "W size in pixels", "20");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toContain('width="20"');

  const probes: Record<string, [number, number]> = {
    beforeX: [25, 40],
    afterX: [45, 40],
    beforeY: [49, 46],
    afterY: [29, 62],
  };
  const halfDiagonal = Math.SQRT1_2;
  const initialMeasuredX = 40 - 40 * halfDiagonal;
  const initialMeasuredY = 40 - 20 * halfDiagonal;
  const expectedLocalAfterX = Number(
    (20 + (30 - initialMeasuredX) * halfDiagonal).toFixed(2),
  );
  const localYDelta = (35 - initialMeasuredY) * halfDiagonal;
  const expectedLocalAfterY = {
    x: Number((expectedLocalAfterX - localYDelta).toFixed(2)),
    y: Number((expectedLocalAfterX + localYDelta).toFixed(2)),
  };
  const xPosition = page.getByRole("textbox", { name: "X-position" });
  const yPosition = page.getByRole("textbox", { name: "Y-position" });
  await expect(xPosition).toHaveValue(String(Math.round(initialMeasuredX)));
  await expect(yPosition).toHaveValue(String(Math.round(initialMeasuredY)));

  const beforePosition = await booleanMaskPixels(frame, 0, true, probes);
  expect(beforePosition.beforeX?.[3]).toBe(0);
  expect(beforePosition.afterX?.[3]).toBeGreaterThan(0);
  expect(beforePosition.beforeY?.[3]).toBeGreaterThan(0);
  expect(beforePosition.afterY?.[3]).toBeGreaterThan(0);

  await setInspectorValue(page, "X-position", "30");
  await expect(xPosition).toHaveValue("30");
  await expect(yPosition).toHaveValue(String(Math.round(initialMeasuredY)));
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`x="${expectedLocalAfterX}"`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`y="${expectedLocalAfterX}"`);
  const editedXContent = await designContent(page, designId, "index.html");
  const editedXOperand = svgSourceTag(
    editedXContent,
    'data-agent-native-node-id="cutter"',
  );
  expect(editedXOperand).toContain(`x="${expectedLocalAfterX}"`);
  expect(editedXOperand).toContain(`y="${expectedLocalAfterX}"`);
  expect(editedXOperand).toContain('width="20"');
  expect(svgSourceTag(editedXContent, 'data-an-primitive="boolean"')).toMatch(
    /transform:\s*rotate\(-45deg\)/,
  );
  await expect
    .poll(
      async () => (await booleanMaskPixels(frame, 0, true, probes)).afterX?.[3],
    )
    .toBe(0);
  const afterX = await booleanMaskPixels(frame, 0, true, probes);
  expect(afterX.beforeX?.[3]).toBeGreaterThan(0);
  expect(afterX.beforeY?.[3]).toBe(0);
  expect(afterX.afterY?.[3]).toBeGreaterThan(0);

  await setInspectorValue(page, "Y-position", "35");
  await expect(xPosition).toHaveValue("30");
  await expectPositionReadback(yPosition, 35);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`y="${expectedLocalAfterY.y}"`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`x="${expectedLocalAfterY.x}"`);
  const editedXYContent = await designContent(page, designId, "index.html");
  const editedXYOperand = svgSourceTag(
    editedXYContent,
    'data-agent-native-node-id="cutter"',
  );
  expect(editedXYOperand).toContain(`x="${expectedLocalAfterY.x}"`);
  expect(editedXYOperand).toContain(`y="${expectedLocalAfterY.y}"`);
  expect(editedXYOperand).toContain('width="20"');
  expect(svgSourceTag(editedXYContent, 'data-an-primitive="boolean"')).toMatch(
    /transform:\s*rotate\(-45deg\)/,
  );
  await expect
    .poll(
      async () => (await booleanMaskPixels(frame, 0, true, probes)).afterY?.[3],
    )
    .toBe(0);
  const afterXY = await booleanMaskPixels(frame, 0, true, probes);
  expect(afterXY.beforeX?.[3]).toBeGreaterThan(0);
  expect(afterXY.afterX?.[3]).toBeGreaterThan(0);
  expect(afterXY.beforeY?.[3]).toBeGreaterThan(0);

  await layerRow(page, "Cutter").first().click();
  await page.keyboard.press(`${MOD}+z`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`y="${expectedLocalAfterX}"`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`x="${expectedLocalAfterX}"`);
  const undoYContent = await designContent(page, designId, "index.html");
  await expect(xPosition).toHaveValue("30");
  await expect(yPosition).toHaveValue(String(Math.round(initialMeasuredY)));
  const undoYOperand = svgSourceTag(
    undoYContent,
    'data-agent-native-node-id="cutter"',
  );
  expect(undoYOperand).toContain(`x="${expectedLocalAfterX}"`);
  expect(undoYOperand).toContain(`y="${expectedLocalAfterX}"`);
  expect(svgSourceTag(undoYContent, 'data-an-primitive="boolean"')).toMatch(
    /transform:\s*rotate\(-45deg\)/,
  );
  await expect
    .poll(
      async () =>
        (await booleanMaskPixels(frame, 0, true, probes)).beforeY?.[3],
    )
    .toBe(0);
  const undoYPixels = await booleanMaskPixels(frame, 0, true, probes);
  expect(undoYPixels.afterX?.[3]).toBe(0);
  expect(undoYPixels.beforeY?.[3]).toBe(0);
  expect(undoYPixels.afterY?.[3]).toBeGreaterThan(0);

  await page.keyboard.press(`${MOD}+z`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain('x="20"');
  await expect(xPosition).toHaveValue(String(Math.round(initialMeasuredX)));
  await expect(yPosition).toHaveValue(String(Math.round(initialMeasuredY)));
  const undoXPixels = await booleanMaskPixels(frame, 0, true, probes);
  const undoXOperand = svgSourceTag(
    await designContent(page, designId, "index.html"),
    'data-agent-native-node-id="cutter"',
  );
  expect(undoXOperand).toContain('y="20"');
  expect(undoXOperand).toContain('width="20"');
  expect(undoXPixels.beforeX?.[3]).toBe(0);
  expect(undoXPixels.afterX?.[3]).toBeGreaterThan(0);

  await page.keyboard.press(`${MOD}+Shift+z`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`x="${expectedLocalAfterX}"`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`y="${expectedLocalAfterX}"`);
  const redoneXContent = await designContent(page, designId, "index.html");
  const redoneXOperand = svgSourceTag(
    redoneXContent,
    'data-agent-native-node-id="cutter"',
  );
  expect(redoneXOperand).toContain(`y="${expectedLocalAfterX}"`);
  expect(redoneXOperand).toContain('width="20"');
  expect(svgSourceTag(redoneXContent, 'data-an-primitive="boolean"')).toMatch(
    /transform:\s*rotate\(-45deg\)/,
  );
  await expect
    .poll(
      async () => (await booleanMaskPixels(frame, 0, true, probes)).afterX?.[3],
    )
    .toBe(0);
  const redoneXPixels = await booleanMaskPixels(frame, 0, true, probes);
  expect(redoneXPixels.beforeX?.[3]).toBeGreaterThan(0);
  expect(redoneXPixels.beforeY?.[3]).toBe(0);
  expect(redoneXPixels.afterY?.[3]).toBeGreaterThan(0);
  await page.keyboard.press(`${MOD}+Shift+z`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`x="${expectedLocalAfterY.x}"`);
  await expect
    .poll(async () =>
      svgSourceTag(
        await designContent(page, designId, "index.html"),
        'data-agent-native-node-id="cutter"',
      ),
    )
    .toContain(`y="${expectedLocalAfterY.y}"`);
  const redoneXYContent = await designContent(page, designId, "index.html");
  await layerRow(page, "Cutter").first().click();
  await expect(
    layerRow(page, "Cutter")
      .first()
      .locator('xpath=ancestor::*[@role="treeitem"][1]'),
  ).toHaveAttribute("aria-selected", "true");
  await expect(xPosition).toHaveValue("30");
  await expectPositionReadback(yPosition, 35);
  const redoneXYOperand = svgSourceTag(
    redoneXYContent,
    'data-agent-native-node-id="cutter"',
  );
  expect(redoneXYOperand).toContain(`x="${expectedLocalAfterY.x}"`);
  expect(redoneXYOperand).toContain(`y="${expectedLocalAfterY.y}"`);
  expect(svgSourceTag(redoneXYContent, 'data-an-primitive="boolean"')).toMatch(
    /transform:\s*rotate\(-45deg\)/,
  );
  await expect
    .poll(
      async () => (await booleanMaskPixels(frame, 0, true, probes)).afterY?.[3],
    )
    .toBe(0);
  const redoneXYPixels = await booleanMaskPixels(frame, 0, true, probes);
  expect(redoneXYPixels.beforeY?.[3]).toBeGreaterThan(0);
  expect(redoneXYPixels.afterY?.[3]).toBe(0);

  await page.reload();
  await expect(designFrame(page, indexScreenId).locator("body")).toBeVisible();
  await expandAllLayers(page);
  await layerRow(page, "Cutter").first().click();
  await expect(
    page.locator('input[aria-label="W size in pixels" i]').last(),
  ).toHaveValue("20");
  await expect(
    page.locator('input[aria-label="X-position" i]').last(),
  ).toHaveValue("30");
  await expectPositionReadback(
    page.locator('input[aria-label="Y-position" i]').last(),
    35,
  );
  const persistedContent = await designContent(page, designId, "index.html");
  expect(
    svgSourceTag(persistedContent, 'data-agent-native-node-id="cutter"'),
  ).toContain(`x="${expectedLocalAfterY.x}"`);
  expect(
    svgSourceTag(persistedContent, 'data-agent-native-node-id="cutter"'),
  ).toContain(`y="${expectedLocalAfterY.y}"`);
  expect(svgSourceTag(persistedContent, 'data-an-primitive="boolean"')).toMatch(
    /transform:\s*rotate\(-45deg\)/,
  );
  await expect
    .poll(
      async () => (await booleanMaskPixels(frame, 0, true, probes)).afterY?.[3],
    )
    .toBe(0);
  expect(
    await designFrame(page, indexScreenId)
      .locator('svg[data-an-primitive="boolean"]')
      .first()
      .evaluate((root) => getComputedStyle(root).transform),
  ).not.toBe("none");

  await expandAllLayers(page);
  await layerRow(page, "Hotkey Base").click();
  await layerRow(page, "Hotkey Cutter").click({ modifiers: ["Shift"] });
  const shortcutFrame = designFrame(page, indexScreenId);
  await shortcutFrame.locator("body").press("Alt+Shift+s");
  const shortcutRoot = shortcutFrame
    .locator('svg[data-an-primitive="boolean"]')
    .last();
  await expect(shortcutRoot).toBeVisible();
  await expect(
    shortcutFrame.locator('svg[data-an-primitive="boolean"]'),
  ).toHaveCount(2);
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toContain('data-an-primitive="boolean"');
  await expect
    .poll(() => layerRow(page, "Subtract").last().textContent())
    .toContain("Subtract");

  const originalBounds = await shortcutRoot.boundingBox();
  expect(originalBounds?.width).toBeGreaterThan(0);
  await setInspectorValue(page, "Rotation", "45");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toMatch(/transform:\s*rotate\(-45deg\)/);
  const rotatedBounds = await shortcutRoot.boundingBox();
  expect(rotatedBounds?.width).toBeGreaterThan(originalBounds!.width * 1.3);
  expect(rotatedBounds?.height).toBeGreaterThan(originalBounds!.height * 1.3);
  await setInspectorValue(page, "Corner radius", "13");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toContain("--boolean-result-radius-x: 13px");
  const control = process.env.BOOLEAN_PERSISTENCE_MODE;
  const observedId = await shortcutRoot.getAttribute("data-agent-native-node-id");
  const marker = `data-agent-native-node-id="${observedId}"`;
  const oldContent = await designContent(page, designId, "index.html");
  const t0 = Date.now();
  let acceptRead: () => void;
  const hasStaleRead = new Promise<void>(ready => {acceptRead = ready;});
  let pendingWrite = false;
  let repetitions = 0;
  function log(name: string, data: object = {}) {
    console.log("BOOLEAN_CONTROL", JSON.stringify({name,control,elapsedMs:Date.now()-t0, ...data}));
  }
  function targetOpacity(content: string) {
    const style = svgSourceTag(content, marker).match(/style="([^"]+)"/)?.[1];
    return style?.match(/(?:^|;)\s*opacity:\s*([\d.]+)(?:;|$)/)?.[1];
  }
  function recordRead(content: string) {
    const opacity = targetOpacity(content);
    log("persisted-read",{opacity,repetitions:++repetitions});
    if (opacity === "0.5") acceptRead();
  }
  log("start",{storedOpacity:targetOpacity(oldContent),target:observedId});
  page.on("response", resp=>{
    if (pendingWrite && resp.url().includes("/actions/update-file")) {
      log("update-response",{status:resp.status()});
    }
  });
  await page.route("**/actions/update-file", async route=>{
    const body=route.request().postDataJSON();
    const patch=body?.contentPatch;
    const content=body?.content ?? (patch ? oldContent.slice(0,patch.start)+patch.text+oldContent.slice(patch.start+patch.deleteCount) : null);
    if(!pendingWrite && content && targetOpacity(content)==="0.25"){
      pendingWrite=true;
      log("opacity-update-request",{storedBefore:targetOpacity(oldContent),proposed:targetOpacity(content)});
      if (control==="stale") {
        await new Promise<void>(()=>{});
        return;
      }
      if(control==="delay" || control==="prior"){
        await hasStaleRead;
        await new Promise<void>(resolve=>setTimeout(resolve,1000));
      }
      log("forward-opacity-write");
    }
    await route.continue();
  });
  await setInspectorValue(page, "Opacity", "25");
  await page.screenshot({
    path: test.info().outputPath("boolean-subtract-proof.png"),
    fullPage: true,
  });
  const roundedPixels = await booleanMaskPixels(shortcutFrame, 1, true);
  expect(roundedPixels.roundedCorner?.[3]).toBe(0);
  expect(roundedPixels.insideRoundedCorner?.[3]).toBeGreaterThanOrEqual(63);
  expect(roundedPixels.insideRoundedCorner?.[3]).toBeLessThanOrEqual(65);
  log("pixel-controls",{outsideAlpha:roundedPixels.roundedCorner?.[3],innerAlpha:roundedPixels.insideRoundedCorner?.[3]});
  if(control==="prior"){
    const priorRead=await designContent(page,designId,"index.html");
    recordRead(priorRead);
    expect(priorRead).toContain("border-radius: 13px");
    expect(priorRead).toContain("--boolean-result-radius-x: 13px");
    expect(priorRead).toContain("--boolean-result-radius-y: 13px");
    expect(priorRead).toContain("opacity: 0.25");
    expect(priorRead).toMatch(/transform:\s*rotate\(-45deg\)/);
  }
  const shortcutId = await shortcutRoot.getAttribute(
    "data-agent-native-node-id",
  );
  if (!shortcutId) throw new Error("The shortcut Boolean has no node ID");
  await expect(async () => {
    const styledContent = await designContent(page, designId, "index.html");
    recordRead(styledContent);
    const styledRoot = svgSourceTag(
      styledContent,
      `data-agent-native-node-id="${shortcutId}"`,
    );
    expect(styledRoot).toContain("border-radius: 13px");
    expect(styledContent).toContain("--boolean-result-radius-x: 13px");
    expect(styledContent).toContain("--boolean-result-radius-y: 13px");
    expect(styledRoot).toContain("opacity: 0.25");
    expect(styledRoot).toMatch(/transform:\s*rotate\(-45deg\)/);
  }).toPass({ timeout: 15_000 });

  await layerRow(page, "Subtract").first().click();
  await expect(
    page.locator('[role="treeitem"][aria-selected="true"]').last(),
  ).toContainText("Subtract");
  await page.keyboard.press(`${MOD}+Shift+g`);
  await expect
    .poll(async () => {
      const content = await designContent(page, designId, "index.html");
      return (content.match(/data-an-primitive="boolean"/g) ?? []).length;
    })
    .toBe(1);
  const releasedContent = await designContent(page, designId, "index.html");
  expect(releasedContent).not.toMatch(
    /data-agent-native-node-id="hotkey-base"[^>]*data-an-boolean-operand=/,
  );
  expect(releasedContent).not.toMatch(
    /data-agent-native-node-id="hotkey-cutter"[^>]*data-an-boolean-operand=/,
  );
  expect(releasedContent).toMatch(
    /data-agent-native-node-id="hotkey-base"[^>]*data-an-primitive="rectangle"/,
  );
  expect(releasedContent).toMatch(
    /data-agent-native-node-id="hotkey-cutter"[^>]*data-an-primitive="ellipse"/,
  );
  const hotkeyLayerNodeIds = await Promise.all(
    ["Hotkey Base", "Hotkey Cutter"].map((name) =>
      layerRow(page, name).getAttribute("data-layer-node-id"),
    ),
  );
  expect(hotkeyLayerNodeIds.every(Boolean)).toBe(true);
  const selectedLayerNodeIds = () =>
    page
      .locator(
        '[role="treeitem"][aria-selected="true"] [data-layer-row-button][data-layer-node-id]',
      )
      .evaluateAll((buttons) =>
        buttons.map((button) => button.getAttribute("data-layer-node-id")),
      );
  await expect
    .poll(selectedLayerNodeIds)
    .toEqual(expect.arrayContaining(hotkeyLayerNodeIds));
  await expect.poll(async () => (await selectedLayerNodeIds()).length).toBe(2);
  await expect(page.getByText("2 selected", { exact: true })).toBeVisible();

  const releasedBase = shortcutFrame.locator(
    'svg[data-agent-native-node-id="hotkey-base"]',
  );
  const releasedCutter = shortcutFrame.locator(
    'svg[data-agent-native-node-id="hotkey-cutter"]',
  );
  await expect(releasedBase).toHaveAttribute("data-an-primitive", "rectangle");
  await expect(releasedCutter).toHaveAttribute("data-an-primitive", "ellipse");
  const releasedStyles = await Promise.all([
    releasedBase.evaluate((node) => ({
      opacity: getComputedStyle(node).opacity,
      paintOpacity: getComputedStyle(node.querySelector("rect")!).opacity,
      fill: getComputedStyle(node.querySelector("rect")!).fill,
      rx: node.querySelector("rect")?.getAttribute("rx"),
      transform: getComputedStyle(node).transform,
    })),
    releasedCutter.evaluate((node) => ({
      opacity: getComputedStyle(node).opacity,
      paintOpacity: getComputedStyle(node.querySelector("rect")!).opacity,
      fill: getComputedStyle(node.querySelector("rect")!).fill,
      transform: getComputedStyle(node).transform,
    })),
  ]);
  expect(releasedStyles[0]).toMatchObject({
    opacity: "0.5",
    paintOpacity: "1",
    fill: "rgb(204, 51, 102)",
    rx: "13",
  });
  expect(releasedStyles[0].transform).not.toBe("none");
  expect(releasedStyles[1]).toMatchObject({
    opacity: "1",
    paintOpacity: "1",
    fill: "rgb(51, 102, 204)",
  });
  expect(releasedStyles[1].transform).not.toBe("none");
  await expect(
    shortcutFrame.locator('svg[data-an-primitive="boolean"]'),
  ).toHaveCount(1);
  await page.screenshot({
    path: test.info().outputPath("boolean-subtract-ungroup.png"),
    fullPage: true,
  });

  await layerRow(page, "Hotkey Base").click();
  const opacityInput = page.locator('input[aria-label="Opacity" i]').last();
  await expect(opacityInput).toHaveValue("50%");
  await setInspectorValue(page, "Opacity", "25");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toMatch(/data-agent-native-node-id="hotkey-base"[^>]*opacity: 0\.25/);
  await expect
    .poll(() =>
      releasedBase.evaluate((node) => ({
        opacity: getComputedStyle(node).opacity,
        paintOpacity: getComputedStyle(node.querySelector("rect")!).opacity,
      })),
    )
    .toEqual({ opacity: "0.25", paintOpacity: "1" });

  await layerRow(page, "Hotkey Base").click();
  await layerRow(page, "Hotkey Cutter").click({ modifiers: ["Shift"] });
  await expect
    .poll(selectedLayerNodeIds)
    .toEqual(expect.arrayContaining(hotkeyLayerNodeIds));
  await expect.poll(async () => (await selectedLayerNodeIds()).length).toBe(2);
  await expect(page.getByText("2 selected", { exact: true })).toBeVisible();
  await setInspectorValue(page, "Opacity", "25");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toMatch(/data-agent-native-node-id="hotkey-cutter"[^>]*opacity: 0\.25/);

  await page.reload();
  await expect(
    designFrame(page, indexScreenId).locator(
      'svg[data-agent-native-node-id="hotkey-base"]',
    ),
  ).toHaveAttribute("data-an-primitive", "rectangle");
  await expect(
    designFrame(page, indexScreenId).locator(
      'svg[data-agent-native-node-id="hotkey-cutter"]',
    ),
  ).toHaveAttribute("data-an-primitive", "ellipse");
});

test("inside stroke follows exposed cutter edges without drawing overlap seams", async ({
  app,
  page,
}) => {
  const designId = await app.seed(FIXTURE);
  const indexScreenId = await screenId(page, designId, "index.html");
  await app.open(designId);
  await expandAllLayers(page);
  await layerRow(page, "Overlap Base").click();
  await layerRow(page, "Overlap Cutter A").click({ modifiers: ["Shift"] });
  await layerRow(page, "Overlap Cutter B").click({ modifiers: ["Shift"] });
  const submenu = await openBooleanMenu(app, "overlap-cutter-b");
  await submenu.getByRole("menuitem", { name: /^Subtract/ }).click();
  const frame = designFrame(page, indexScreenId);
  const overlapRoot = frame.locator('svg[data-an-primitive="boolean"]').first();
  const overlapRootId = await overlapRoot.getAttribute(
    "data-agent-native-node-id",
  );
  if (!overlapRootId) throw new Error("Overlap Boolean has no source id");
  await expandAllLayers(page);
  await layerRow(page, "Subtract").last().click();
  const addStroke = addStrokeButton(inspectorSection(page, /^Stroke$/i));
  await expect(addStroke).toHaveCount(1);
  await expect(addStroke).toBeVisible();
  await addStroke.click();
  await setInspectorValue(page, "Weight", "4");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toMatch(/--boolean-mask-stroke-width:\s*4px/);

  const pixels = await booleanMaskPixels(
    frame,
    0,
    false,
    { cutEdge: [24, 50], internalSeam: [50, 50] },
    100,
    100,
  );
  expect(pixels.cutEdge?.[3]).toBeGreaterThan(0);
  expect(pixels.internalSeam?.[3]).toBe(0);

  const initialContent = await designContent(page, designId, "index.html");
  const overlapStrokeBefore = booleanCutterStrokeMarkup(
    initialContent,
    overlapRootId,
  );
  await expandAllLayers(page);
  await layerRow(page, "Base").click();
  await layerRow(page, "Cutter").click({ modifiers: ["Shift"] });
  const secondSubmenu = await openBooleanMenu(app, "cutter");
  await secondSubmenu.getByRole("menuitem", { name: /^Subtract/ }).click();
  await expect(frame.locator('svg[data-an-primitive="boolean"]')).toHaveCount(
    2,
  );
  const mainRootId = await frame
    .locator('svg[data-an-primitive="boolean"]')
    .evaluateAll(
      (roots, excludedId) =>
        roots
          .map((root) => root.getAttribute("data-agent-native-node-id"))
          .find((id) => id !== excludedId),
      overlapRootId,
    );
  if (!mainRootId) throw new Error("Sibling Boolean has no source id");
  await expandAllLayers(page);
  await layerRow(page, "Subtract").last().click();
  const addSiblingStroke = addStrokeButton(inspectorSection(page, /^Stroke$/i));
  await expect(addSiblingStroke).toHaveCount(1);
  await expect(addSiblingStroke).toBeVisible();
  await addSiblingStroke.click();
  await setInspectorValue(page, "Weight", "8");
  await expect
    .poll(() => designContent(page, designId, "index.html"))
    .toContain("--boolean-mask-stroke-width: 8px");
  const changedContent = await designContent(page, designId, "index.html");
  expect(booleanCutterStrokeMarkup(changedContent, mainRootId)).toMatch(
    /--boolean-mask-stroke-width:\s*8px/,
  );
  expect(booleanCutterStrokeMarkup(changedContent, overlapRootId)).toBe(
    overlapStrokeBefore,
  );
});

test("redo keeps the Boolean result selected for immediate follow-up actions", async ({
  app,
  page,
}) => {
  const designId = await app.seed(FIXTURE);
  const indexScreenId = await screenId(page, designId, "index.html");
  await app.open(designId);
  await app.settled();
  const before = await app.savedNodes(designId);
  await expandAllLayers(page);
  await layerRow(page, "Base").click();
  await layerRow(page, "Cutter").click({ modifiers: ["Shift"] });
  const submenu = await openBooleanMenu(app, "cutter");
  await submenu.getByRole("menuitem", { name: /^Subtract/ }).click();

  const frame = designFrame(page, indexScreenId);
  const booleanResults = frame.locator('svg[data-an-primitive="boolean"]');
  const layerTree = page.getByRole("tree", { name: "Layers" });
  const selectedRows = layerTree.locator(
    '[role="treeitem"][aria-selected="true"]',
  );
  await expect(booleanResults).toHaveCount(1);
  await expect(layerTreeItem(page, "Subtract")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await page.keyboard.press(`${MOD}+z`);
  await expect(booleanResults).toHaveCount(0);
  await expect(selectedRows).toHaveCount(2);
  await expect(layerTreeItem(page, "Base")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(layerTreeItem(page, "Cutter")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await page.keyboard.press(`${MOD}+Shift+z`);
  await expect(booleanResults).toHaveCount(1);
  await expect(selectedRows).toHaveCount(1);
  await expect(layerTreeItem(page, "Subtract")).toHaveAttribute(
    "aria-selected",
    "true",
  );

  const original = await booleanResults.getAttribute(
    "data-agent-native-node-id",
  );

  await page.keyboard.press(`${MOD}+d`);
  await expect(booleanResults).toHaveCount(2);
  let copy: string | undefined;
  await expect
    .poll(async () => {
      const nodes = await app.savedNodes(designId);
      copy = [...nodes.values()].find(
        (node) =>
          node.attrs["data-an-primitive"] === "boolean" && node.id !== original,
      )?.id;
      return copy;
    }, "the duplicate Boolean is saved")
    .toBeTruthy();
  await app.settled();
  const after = await app.savedNodes(designId);
  expect(childrenOf(after, "stage")).toEqual([
    original,
    copy,
    "hotkey-base",
    "hotkey-cutter",
  ]);
  await expect
    .poll(() => app.selectedLayers(), "the duplicate is selected")
    .toEqual(["Subtract"]);
  const added = [...after.keys()].filter((id) => !before.has(id));
  expectOnlyChanged(before, after, [...added, "base", "cutter"]);
});
