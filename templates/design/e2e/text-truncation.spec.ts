import { writeFile } from "node:fs/promises";

import { type Page } from "@playwright/test";

import {
  cdpScreenshot,
  designFrame,
  selectByText,
  selectTool,
} from "./helpers";
import { expect, expectOnlyChanged, test, type App } from "./rails";

const MOD = process.platform === "darwin" ? "Meta" : "Control";
const BLANK_HTML =
  '<!doctype html><html lang="en"><head><meta charset="utf-8" /></head><body style="margin:0;background:#fff"><main data-agent-native-node-id="fresh-title-canvas" style="position:relative;margin:80px;width:800px;height:600px"></main></body></html>';
const CLASS_TITLE =
  "A stylesheet title that continues across several lines while editing";
const INLINE_TITLE =
  "An inline title that continues across several lines while editing";
const FIXED_TITLE = "A fixed title with an existing one-line clamp";

const TRUNCATION_FIXTURE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      body { margin: 0; font-family: Arial, sans-serif; }
      .class-title {
        display: inline-block;
        overflow: clip;
      }
    </style>
  </head>
  <body>
    <h1 data-agent-native-node-id="class-title" class="class-title" style="width:182px;height:auto;white-space:normal;margin:0 0 28px;font:700 16px/20px Arial,sans-serif">${CLASS_TITLE}</h1>
    <h1 data-agent-native-node-id="inline-title" style="display:inline-block;overflow:clip;width:182px;height:auto;margin:0 0 28px;font:700 16px/20px Arial,sans-serif">${INLINE_TITLE}</h1>
    <h1 data-agent-native-node-id="fixed-title" style="display:-webkit-box;overflow:hidden;width:182px;height:20px;margin:0;font:700 16px/20px Arial,sans-serif;-webkit-box-orient:vertical;-webkit-line-clamp:1;--agent-native-truncate-original-display:&quot;inline-block&quot;;--agent-native-truncate-original-overflow:&quot;clip&quot;">${FIXED_TITLE}</h1>
  </body>
</html>`;

type DesignFile = { id: string; filename?: string; content?: string };
type DesignRecord = { files?: DesignFile[] };

function title(page: Page, nodeId: string) {
  return designFrame(page).locator(`[data-agent-native-node-id="${nodeId}"]`);
}

test("single-line ellipsis reveals the entire text while editing", async ({
  app,
  page,
}, testInfo) => {
  const text = "A long line of text with a hidden suffix";
  const designId = await app.seed(`<!doctype html><html><head><style>
    body { margin: 0; width: 600px; height: 430px; }
    p { margin: 100px 80px; width: 175px; white-space: nowrap; text-overflow: ellipsis; font: 24px/32px Arial; }
  </style></head><body>
    <p data-agent-native-node-id="ellipsis" style="overflow-x: clip !important">${text}</p>
  </body></html>`);
  await page.setViewportSize({ width: 1760, height: 1000 });
  await app.open(designId);
  await app.zoomToFit();
  const before = await app.savedNodes(designId);
  const layer = app.node("ellipsis");
  await expect(layer).toHaveCSS("overflow-x", "clip");
  const rect = await app.designRect("ellipsis");
  const start = await app.pagePoint(rect.x + 20, rect.y + rect.height / 2);
  await page.mouse.dblclick(start.x, start.y);
  await expect(layer).toHaveAttribute("contenteditable", "true");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.insertText("!");
  await expect(layer).toHaveText(`${text}!`);
  await expect(layer).toHaveCSS("width", "175px");
  await cdpScreenshot(
    page,
    testInfo.outputPath("single-line-ellipsis-editing.png"),
  );
  await expect(layer).toHaveCSS("overflow-x", "visible");
  await page.keyboard.press("Escape");
  await expect(layer).not.toHaveAttribute("contenteditable", "true");
  await expect(layer).toHaveCSS("overflow-x", "clip");
  await expect(layer).toHaveCSS("text-overflow", "ellipsis");
  await app.settled();
  const after = await app.savedNodes(designId);
  expect(after.get("ellipsis")?.text).toBe(`${text}!`);
  expect(after.get("ellipsis")?.attrs.style).toBe(
    before.get("ellipsis")?.attrs.style,
  );
  expectOnlyChanged(before, after, ["ellipsis"]);
});

function truncation(page: Page, state: "On" | "Off") {
  return page
    .getByRole("group", { name: "Truncation" })
    .getByRole("button", { name: state, exact: true });
}

async function openTruncationBasics(page: Page) {
  // oracle-change: Formatting opens one settings popover with a Truncation Off/On row, no Basics tab
  await page.getByRole("button", { name: "Formatting", exact: true }).click();
  // oracle-change: truncation is an Off/On segmented row instead of a Truncate text switch
  await expect(truncation(page, "On")).toBeVisible();
}

async function closeTypographyDetails(page: Page) {
  // oracle-change: the typography settings trigger is named Formatting
  const details = page.getByRole("button", { name: "Formatting", exact: true });
  if ((await details.getAttribute("aria-expanded")) === "true") {
    await details.click();
  }
}

async function selectLayer(page: Page, layerName: string) {
  // oracle-change: a layer's row button is named after the layer's role, so it is found by its title span in the Layers tree
  const button = page
    .getByRole("tree", { name: "Layers" })
    .locator("[data-layer-row-button][data-layer-node-id]")
    .filter({ has: page.locator(`span[title="${layerName}"]`) })
    .first();
  await button.click({ force: true });
  const row = button.locator('xpath=ancestor-or-self::*[@role="treeitem"][1]');
  await expect(row).toHaveAttribute("aria-selected", "true");
}

async function readStyle(page: Page, nodeId: string, property: string) {
  return title(page, nodeId).evaluate((element, name) => {
    const style = getComputedStyle(element);
    return style.getPropertyValue(name);
  }, property);
}

async function readInlineStyle(page: Page, nodeId: string, property: string) {
  return title(page, nodeId).evaluate((element, name) => {
    return (element as HTMLElement).style.getPropertyValue(name);
  }, property);
}

async function readSource(app: App, designId: string) {
  return app.savedHtml(designId);
}

function nodeTag(source: string, nodeId: string) {
  const escaped = nodeId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tag = source.match(
    new RegExp(`<[^>]*data-agent-native-node-id=["']${escaped}["'][^>]*>`),
  )?.[0];
  if (!tag) throw new Error(`source is missing node ${nodeId}`);
  return tag;
}

function inlineValue(source: string, nodeId: string, property: string) {
  const tag = nodeTag(source, nodeId);
  const style = tag.match(/\sstyle=(['"])(.*?)\1/i)?.[2] ?? "";
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    style
      .match(new RegExp(`(?:^|;)\\s*${escaped}\\s*:\\s*([^;]*)`, "i"))?.[1]
      ?.trim() ?? ""
  );
}

async function setMaxLines(page: Page, count: number) {
  const input = page.getByRole("textbox", { name: "Max lines" });
  await input.fill(String(count));
  await input.press("Enter");
  await expect(input).toHaveValue(String(count));
}

async function expectClamp(page: Page, nodeId: string, count: string) {
  await expect
    .poll(() => readStyle(page, nodeId, "-webkit-line-clamp"))
    .toBe(count);
  await expect.poll(() => readStyle(page, nodeId, "overflow")).toBe("hidden");
  await expect
    .poll(() => readInlineStyle(page, nodeId, "display"))
    .toBe("-webkit-box");
}

async function assertTitleVisibleInCanvas(page: Page, nodeId: string) {
  const titleBox = await title(page, nodeId).boundingBox();
  const surfaceBox = await page
    .locator("[data-multi-screen-canvas-world]")
    .locator("..")
    .boundingBox();
  const sidebarBox = await page.locator("[data-layers-panel]").boundingBox();
  if (!titleBox || !surfaceBox || !sidebarBox) {
    throw new Error("canvas title, surface, or Layers panel is not measurable");
  }
  expect(titleBox.x).toBeGreaterThan(sidebarBox.x + sidebarBox.width);
  expect(titleBox.y).toBeGreaterThanOrEqual(surfaceBox.y);
  expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(
    surfaceBox.x + surfaceBox.width,
  );
  expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(
    surfaceBox.y + surfaceBox.height,
  );
  return { titleBox, surfaceBox, sidebarBox };
}

async function zoomAndPanTitleIntoCanvas(page: Page, nodeId: string) {
  const zoom = page
    .getByRole("button")
    .filter({ hasText: /^\s*\d+%\s*$/ })
    .first();
  await expect(zoom).toBeVisible();
  if ((await zoom.innerText()).trim() !== "100%") {
    await zoom.click();
    await page.getByRole("menuitem", { name: "Zoom to 100%" }).click();
  }
  await expect(zoom).toHaveText(/100%/);

  const world = page.locator("[data-multi-screen-canvas-world]");
  await expect(world).toHaveCount(1);
  const surface = world.locator("..");
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const titleBox = await title(page, nodeId).boundingBox();
    const surfaceBox = await surface.boundingBox();
    const sidebarBox = await page.locator("[data-layers-panel]").boundingBox();
    if (!titleBox || !surfaceBox || !sidebarBox) {
      throw new Error(
        "canvas title, surface, or Layers panel is not measurable",
      );
    }
    const isVisible =
      titleBox.x > sidebarBox.x + sidebarBox.width &&
      titleBox.y >= surfaceBox.y &&
      titleBox.x + titleBox.width <= surfaceBox.x + surfaceBox.width &&
      titleBox.y + titleBox.height <= surfaceBox.y + surfaceBox.height;
    if (isVisible) {
      await assertTitleVisibleInCanvas(page, nodeId);
      await page.mouse.move(
        surfaceBox.x + surfaceBox.width - 24,
        surfaceBox.y + surfaceBox.height - 24,
      );
      return;
    }

    const deltaX =
      surfaceBox.x + surfaceBox.width / 2 - (titleBox.x + titleBox.width / 2);
    const deltaY =
      surfaceBox.y + surfaceBox.height / 2 - (titleBox.y + titleBox.height / 2);
    const moveX = Math.max(-320, Math.min(320, deltaX));
    const moveY = Math.max(-280, Math.min(280, deltaY));
    const startX = surfaceBox.x + surfaceBox.width / 2;
    const startY = surfaceBox.y + surfaceBox.height / 2;
    await page.evaluate(() =>
      (document.activeElement as HTMLElement | null)?.blur(),
    );
    await page.keyboard.down("Space");
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + moveX, startY + moveY, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Space");
  }

  await assertTitleVisibleInCanvas(page, nodeId);
}

test(
  "text truncation restores authored styles through Undo, reload, and text editing",
  {},
  async ({ app, page }, testInfo) => {
    test.setTimeout(120_000);
    const designId = await app.seed(TRUNCATION_FIXTURE);
    await page.setViewportSize({ width: 2800, height: 1600 });
    await app.open(designId);
    await app.settled();
    const before = await app.savedNodes(designId);
    await selectByText(page, CLASS_TITLE);
    await openTruncationBasics(page);

    const classTitle = title(page, "class-title");
    await expect
      .poll(() => readStyle(page, "class-title", "display"))
      .toBe("inline-block");
    await expect
      .poll(() => readStyle(page, "class-title", "overflow"))
      .toBe("clip");
    // oracle-change: truncation is an Off/On segmented row; On pressed replaces the checked switch
    await truncation(page, "On").click();
    await expect(truncation(page, "On")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expectClamp(page, "class-title", "1");
    await setMaxLines(page, 2);
    await expectClamp(page, "class-title", "2");
    await closeTypographyDetails(page);
    await zoomAndPanTitleIntoCanvas(page, "class-title");
    await selectLayer(page, CLASS_TITLE);
    await assertTitleVisibleInCanvas(page, "class-title");
    await openTruncationBasics(page);

    await app.settled();
    const enabledSource = await readSource(app, designId);
    expect(
      inlineValue(enabledSource, "class-title", "-webkit-line-clamp"),
    ).toBe("2");
    expect(
      inlineValue(
        enabledSource,
        "class-title",
        "--agent-native-truncate-original-display",
      ),
    ).not.toBe("");
    await cdpScreenshot(page, testInfo.outputPath("class-title-truncated.png"));
    await classTitle.screenshot({
      path: testInfo.outputPath("class-title-truncated-element.png"),
    });
    await expect
      .poll(async () =>
        inlineValue(
          await readSource(app, designId),
          "class-title",
          "-webkit-line-clamp",
        ),
      )
      .toBe("2");

    await page.reload();
    await zoomAndPanTitleIntoCanvas(page, "class-title");
    await selectLayer(page, CLASS_TITLE);
    await assertTitleVisibleInCanvas(page, "class-title");
    await openTruncationBasics(page);
    // oracle-change: truncation is an Off/On segmented row; On pressed replaces the checked switch
    await expect(truncation(page, "On")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("textbox", { name: "Max lines" })).toHaveValue(
      "2",
    );
    await expectClamp(page, "class-title", "2");

    await closeTypographyDetails(page);
    const beforeEdit = await classTitle.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    await selectByText(page, CLASS_TITLE);
    await page.keyboard.press("Enter");
    const editable = designFrame(page).locator(
      '[data-agent-native-text-editing="true"]',
    );
    await expect(editable).toBeVisible();
    const duringEdit = await classTitle.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        clamp: getComputedStyle(element).getPropertyValue("-webkit-line-clamp"),
        overflow: getComputedStyle(element).overflow,
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
      };
    });
    expect(duringEdit.clamp).toBe("none");
    expect(duringEdit.overflow).toBe("visible");
    expect(duringEdit.width).toBeCloseTo(beforeEdit.width, 0);
    expect(duringEdit.height).toBeCloseTo(beforeEdit.height, 0);
    expect(duringEdit.scrollHeight).toBeGreaterThan(duringEdit.clientHeight);
    await assertTitleVisibleInCanvas(page, "class-title");
    await cdpScreenshot(page, testInfo.outputPath("class-title-editing.png"));
    await classTitle.screenshot({
      path: testInfo.outputPath("class-title-editing-element.png"),
    });
    // Enter selected all the text; ArrowRight collapses to its end.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.insertText("!");
    await page.keyboard.press("Escape");
    await expect(editable).toHaveCount(0);
    await expect(title(page, "class-title")).toContainText("!");
    await expectClamp(page, "class-title", "2");
    await assertTitleVisibleInCanvas(page, "class-title");
    await cdpScreenshot(page, testInfo.outputPath("class-title-reclipped.png"));
    await classTitle.screenshot({
      path: testInfo.outputPath("class-title-reclipped-element.png"),
    });

    await openTruncationBasics(page);
    // oracle-change: truncation is an Off/On segmented row; Off pressed replaces the unchecked switch
    await truncation(page, "Off").click();
    await expect(truncation(page, "Off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect
      .poll(() => readStyle(page, "class-title", "display"))
      .toBe("inline-block");
    await expect
      .poll(() => readStyle(page, "class-title", "overflow"))
      .toBe("clip");
    await expect
      .poll(async () =>
        inlineValue(
          await readSource(app, designId),
          "class-title",
          "-webkit-line-clamp",
        ),
      )
      .toBe("none");
    await expect
      .poll(async () =>
        inlineValue(
          await readSource(app, designId),
          "class-title",
          "--agent-native-truncate-original-display",
        ),
      )
      .toBe("initial");

    await page.getByRole("button", { name: "Move", exact: true }).click();
    await page.keyboard.press(`${MOD}+z`);
    await expectClamp(page, "class-title", "2");
    await app.settled();
    await page.reload();
    await selectLayer(page, `${CLASS_TITLE}!`);
    await expectClamp(page, "class-title", "2");

    await selectLayer(page, INLINE_TITLE);
    await openTruncationBasics(page);
    // oracle-change: truncation is an Off/On segmented row; On pressed replaces the checked switch
    await truncation(page, "On").click();
    await expect(truncation(page, "On")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expectClamp(page, "inline-title", "1");
    await app.settled();
    const inlineSource = await readSource(app, designId);
    expect(
      inlineValue(
        inlineSource,
        "inline-title",
        "--agent-native-truncate-original-display",
      ),
    ).not.toBe("");
    await expect
      .poll(() =>
        readInlineStyle(
          page,
          "inline-title",
          "--agent-native-truncate-original-display",
        ),
      )
      .toContain("inline-block");
    await page.reload();
    await selectLayer(page, INLINE_TITLE);
    await openTruncationBasics(page);
    // oracle-change: truncation is an Off/On segmented row; On pressed replaces the checked switch
    await expect(truncation(page, "On")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expectClamp(page, "inline-title", "1");
    const reloadedInlineBackup = await readInlineStyle(
      page,
      "inline-title",
      "--agent-native-truncate-original-display",
    );
    expect(reloadedInlineBackup).toContain("inline-block");
    // oracle-change: truncation is an Off/On segmented row; Off pressed replaces the unchecked switch
    await truncation(page, "Off").click();
    await expect(truncation(page, "Off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect
      .poll(() => readStyle(page, "inline-title", "display"))
      .toBe("inline-block");
    await expect
      .poll(() => readStyle(page, "inline-title", "overflow"))
      .toBe("clip");

    await selectLayer(page, FIXED_TITLE);
    await openTruncationBasics(page);
    // oracle-change: truncation is an Off/On segmented row; On pressed replaces the checked switch
    await expect(truncation(page, "On")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const fixedMaxLines = page.getByRole("textbox", { name: "Max lines" });
    await expect(fixedMaxLines).toBeDisabled();
    // oracle-change: truncation is an Off/On segmented row; Off pressed replaces the unchecked switch
    await truncation(page, "Off").click();
    await expect(truncation(page, "Off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect
      .poll(() => readStyle(page, "fixed-title", "display"))
      .toBe("inline-block");
    await expect
      .poll(() => readStyle(page, "fixed-title", "overflow"))
      .toBe("clip");
    await app.settled();
    expectOnlyChanged(before, await app.savedNodes(designId), [
      "class-title",
      "inline-title",
      "fixed-title",
    ]);
  },
);

test(
  "a freshly created title keeps truncation controls in sync without reselection",
  {},
  async ({ app, page }, testInfo) => {
    test.setTimeout(120_000);
    const designId = await app.seed(BLANK_HTML);
    await page.setViewportSize({ width: 2800, height: 1600 });
    await app.open(designId);
    await app.settled();
    const before = await app.savedNodes(designId);
    const screenId = await designFrame(page)
      .locator("body")
      .evaluate(
        () => window.frameElement?.getAttribute("data-screen-iframe-id") ?? "",
      );

    const textTool = page.locator(
      '[data-design-bottom-toolbar] button[aria-label="Text"]',
    );
    await selectTool(page, "Text");
    await expect(textTool).toHaveAttribute("aria-pressed", "true");
    const click = await app.pagePoint(120, 120);
    await page.mouse.click(click.x, click.y);

    const editor = designFrame(page, screenId).locator(
      '[data-agent-native-text-editing="true"][contenteditable="true"]',
    );
    await expect(editor).toBeVisible();
    await expect(editor).toBeFocused();
    const freshTitle = `A newly created title that needs truncation ${Date.now()}`;
    await page.keyboard.type(freshTitle, { delay: 4 });
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);

    const selection = await page.evaluate(() => {
      const selected = (window as any).__designSelection?.selectedElement;
      return selected
        ? {
            sourceId: selected.sourceId,
            sourceLayerIdentity: selected.sourceLayerIdentity,
            textContent: selected.textContent,
            hasPortableStyleSnapshot: selected.portableStyleSnapshot != null,
          }
        : null;
    });
    await testInfo.attach("fresh-title-selection", {
      body: JSON.stringify({ designId, screenId, selection }),
      contentType: "application/json",
    });
    const renderedTitle = designFrame(page, screenId)
      .locator("[data-agent-native-node-id]")
      .filter({ hasText: freshTitle })
      .last();
    await expect(renderedTitle).toContainText(freshTitle);
    const nodeId = await renderedTitle.getAttribute(
      "data-agent-native-node-id",
    );
    expect(nodeId).toBeTruthy();
    // oracle-change: Formatting opens one settings popover with no Basics tab
    await page.getByRole("button", { name: "Formatting", exact: true }).click();
    const details = page.getByRole("dialog", { name: "Formatting" });
    // oracle-change: truncation is an Off/On segmented row instead of a Truncate text switch
    const truncate = details
      .getByRole("group", { name: "Truncation" })
      .getByRole("button", { name: "On", exact: true });
    await expect(truncate).toBeVisible();
    await expect(truncate).toBeEnabled();
    // oracle-change: Off pressed replaces the unchecked switch
    await expect(truncation(page, "Off")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await writeFile(
      testInfo.outputPath("fresh-title-before-toggle.json"),
      JSON.stringify(
        {
          designId,
          screenId,
          nodeId,
          selection,
          checked: await truncate.getAttribute("aria-pressed"),
        },
        null,
        2,
      ),
    );

    await truncate.click();
    // oracle-change: On pressed replaces the checked switch
    await expect(truncate).toHaveAttribute("aria-pressed", "true");
    const maxLines = details.getByRole("textbox", { name: "Max lines" });
    await expect(maxLines).toBeVisible();
    await expect(maxLines).toHaveValue("1");
    await expectClamp(page, nodeId!, "1");
    await writeFile(
      testInfo.outputPath("fresh-title-live-style.json"),
      JSON.stringify(
        await renderedTitle.evaluate((element) => ({
          outerHTML: element.outerHTML,
          inlineStyle: (element as HTMLElement).style.cssText,
          clamp:
            getComputedStyle(element).getPropertyValue("-webkit-line-clamp"),
          display: getComputedStyle(element).display,
        })),
        null,
        2,
      ),
    );
    let latestSource = "";
    try {
      await expect
        .poll(async () => {
          latestSource = await readSource(app, designId);
          return inlineValue(latestSource, nodeId!, "-webkit-line-clamp");
        })
        .toBe("1");
    } finally {
      await writeFile(
        testInfo.outputPath("fresh-title-saved-source.html"),
        latestSource,
      );
    }
    const hydratedSelection = await page.evaluate(() => {
      const selected = (window as any).__designSelection?.selectedElement;
      return selected
        ? {
            sourceLayerIdentity: selected.sourceLayerIdentity,
            hasBridgeDetail: Array.isArray(selected.editCapabilities),
          }
        : null;
    });
    await testInfo.attach("fresh-title-selection-after-truncation", {
      body: JSON.stringify(hydratedSelection),
      contentType: "application/json",
    });
    expect
      .soft(hydratedSelection?.sourceLayerIdentity?.screenId)
      .toBe(screenId);
    expect.soft(hydratedSelection?.hasBridgeDetail).toBe(true);
    await app.settled();
    const after = await app.savedNodes(designId);
    expect(
      after.get(nodeId!)?.parent,
      "typed over <main>, the text nests in it",
    ).toBe("fresh-title-canvas");
    expect(after.get(nodeId!)?.text).toBe(freshTitle);
    const placed = await app.designRect(nodeId!);
    expect(
      Math.max(Math.abs(placed.x - 120), Math.abs(placed.y - 120)),
      `the title starts where the Text tool clicked: ${placed.x},${placed.y}`,
    ).toBeLessThanOrEqual(2);
    expectOnlyChanged(before, after, [nodeId!]);
  },
);
