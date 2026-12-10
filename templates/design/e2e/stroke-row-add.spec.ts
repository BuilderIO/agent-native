import { expect, expectOnlyChanged, test, type App } from "./rails";

const HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body data-agent-native-node-id="page" style="margin:0;width:800px;height:600px"><main data-agent-native-node-id="main" style="position:relative;width:640px;height:480px"><div data-agent-native-node-id="mouse-rectangle" data-agent-native-layer-name="Mouse rectangle" style="position:absolute;left:60px;top:60px;width:180px;height:120px;background:#fff"></div><div data-agent-native-node-id="keyboard-rectangle" data-agent-native-layer-name="Keyboard rectangle" style="position:absolute;left:300px;top:60px;width:180px;height:120px;background:#fff"></div></main></body></html>`;

const BOXES = {
  "mouse-rectangle": { x: 60, y: 60, width: 180, height: 120 },
  "keyboard-rectangle": { x: 300, y: 60, width: 180, height: 120 },
};
const NAMES = {
  "mouse-rectangle": "Mouse rectangle",
  "keyboard-rectangle": "Keyboard rectangle",
};
type Rectangle = keyof typeof BOXES;

const ONE_PX_BLACK = {
  "border-top-width": "1px",
  "border-top-style": "solid",
  "border-top-color": "rgb(0, 0, 0)",
};

async function openSeeded(app: App) {
  const id = await app.seed(HTML);
  await app.open(id);
  await app.zoomToFit();
  return id;
}

async function select(app: App, nodeId: Rectangle) {
  const box = BOXES[nodeId];
  const point = await app.pagePoint(
    box.x + box.width / 2,
    box.y + box.height / 2,
  );
  // Cmd+click reaches a nested layer; a plain click takes the top-level one.
  await app.page.keyboard.down("ControlOrMeta");
  await app.page.mouse.click(point.x, point.y);
  await app.page.keyboard.up("ControlOrMeta");
  await expect.poll(() => app.selectedLayers()).toEqual([NAMES[nodeId]]);
}

function bordered(nodeId: Rectangle) {
  const box = BOXES[nodeId];
  return { ...box, width: box.width + 2, height: box.height + 2 };
}

function strokeSection(app: App) {
  return app.page
    .locator("[data-design-inspector-section]")
    .filter({
      has: app.page.getByRole("heading", { name: "Border", exact: true }),
    })
    .first();
}

/** Resolves a node's saved inline style the way the canvas renders it, so saved values compare literally. */
async function savedBorder(app: App, id: string, nodeId: Rectangle) {
  const style = (await app.savedNodes(id)).get(nodeId)?.attrs.style ?? "";
  return app.page.evaluate((cssText) => {
    const probe = document.createElement("div");
    probe.style.cssText = cssText;
    document.body.append(probe);
    const computed = getComputedStyle(probe);
    const border = {
      "border-top-width": computed.borderTopWidth,
      "border-top-style": computed.borderTopStyle,
      "border-top-color": computed.borderTopColor,
    };
    probe.remove();
    return border;
  }, style);
}

async function expectOneStrokeRow(app: App) {
  // oracle-change: stroke rows no longer carry a layout marker; each stroke owns exactly one Remove layer control
  await expect(
    strokeSection(app).getByRole("button", {
      name: "Remove layer",
      exact: true,
    }),
  ).toHaveCount(1);
}

test("clicking the empty Border section's + button adds and persists a border", async ({
  app,
}) => {
  const id = await openSeeded(app);
  await select(app, "mouse-rectangle");
  const before = await app.savedNodes(id);
  const plus = strokeSection(app).getByRole("button", {
    name: "Add border",
    exact: true,
  });
  // oracle-change: the empty section title is no longer a button; the header + button is the only add control
  await expect(plus).toHaveCount(1);
  // oracle-change: the + button sits outside the h3, so the heading itself is not the add control
  await expect(strokeSection(app).locator("h3 button")).toHaveCount(0);

  await plus.click();

  await expectOneStrokeRow(app);
  await app.settled();
  expect(await savedBorder(app, id, "mouse-rectangle")).toEqual(ONE_PX_BLACK);
  expectOnlyChanged(before, await app.savedNodes(id), ["mouse-rectangle"]);

  await app.open(id);
  await app.zoomToFit();
  await select(app, "mouse-rectangle");
  await expectOneStrokeRow(app);
  await expect(app.node("mouse-rectangle")).toHaveCSS(
    "border-top-width",
    "1px",
  );
  // oracle-change: a CSS border no longer forces box-sizing, so a 1px border adds 2px to each axis
  expect(await app.designRect("mouse-rectangle")).toEqual(
    bordered("mouse-rectangle"),
  );
});

test("the empty Border section's + button activates with Enter and with Space", async ({
  app,
}) => {
  const page = app.page;
  const id = await openSeeded(app);
  const before = await app.savedNodes(id);
  // oracle-change: the add control moved from the h3 title to the header + button
  const heading = strokeSection(app).getByRole("button", {
    name: "Add border",
    exact: true,
  });

  await select(app, "mouse-rectangle");
  await expect(heading).toHaveAccessibleName("Add border");
  await heading.focus();
  await page.keyboard.press("Enter");
  await expectOneStrokeRow(app);

  await select(app, "keyboard-rectangle");
  await expect(heading).toHaveAccessibleName("Add border");
  await heading.focus();
  await page.keyboard.press("Space");
  await expectOneStrokeRow(app);

  await app.settled();
  expect(await savedBorder(app, id, "mouse-rectangle")).toEqual(ONE_PX_BLACK);
  expect(await savedBorder(app, id, "keyboard-rectangle")).toEqual(
    ONE_PX_BLACK,
  );
  expectOnlyChanged(before, await app.savedNodes(id), [
    "mouse-rectangle",
    "keyboard-rectangle",
  ]);
  for (const nodeId of ["mouse-rectangle", "keyboard-rectangle"] as const) {
    // oracle-change: a CSS border no longer forces box-sizing, so a 1px border adds 2px to each axis
    expect(await app.designRect(nodeId)).toEqual(bordered(nodeId));
  }
});
