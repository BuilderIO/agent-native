import { appPath, expandAllLayers } from "./helpers";
import { expect, expectOnlyChanged, styleOf, test, type App } from "./rails";

const FIXTURE = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Constraints</title></head>
  <body style="margin:0;min-height:900px;background:#0f1115;color:#fff;font-family:system-ui,sans-serif">
    <div data-agent-native-node-id="parent" data-agent-native-layer-name="Parent"
         style="position:absolute;left:20px;top:60px;width:280px;height:200px;background:#1f2937">
      <div data-agent-native-node-id="child" data-agent-native-layer-name="Child"
           style="position:absolute;left:20px;top:20px;width:180px;height:60px;background:#3b82f6"></div>
    </div>
    <div data-agent-native-node-id="auto-parent" data-agent-native-layer-name="Auto Parent"
         style="position:absolute;left:20px;top:320px;width:280px;display:flex;flex-direction:column;gap:12px">
      <div data-agent-native-node-id="auto-child" data-agent-native-layer-name="Auto Child"
           style="height:60px;background:#22c55e"></div>
    </div>
    <div data-agent-native-node-id="orphan" data-agent-native-layer-name="Orphan"
         style="position:absolute;left:20px;top:560px;width:180px;height:90px;background:#a855f7"></div>
  </body>
</html>`;

test.use({ viewport: { width: 1600, height: 1000 } });

async function action(app: App, name: string, input: Record<string, unknown>) {
  const response = await app.page.request.post(
    appPath(`/_agent-native/actions/${name}`),
    { data: input },
  );
  if (!response.ok()) {
    throw new Error(
      `${name}: ${response.status()} ${(await response.text()).slice(0, 200)}`,
    );
  }
  return response.json();
}

async function designData(app: App, designId: string) {
  const record = await (
    await app.page.request.get(
      appPath(`/_agent-native/actions/get-design?id=${designId}`),
    )
  ).json();
  return {
    record,
    data:
      typeof record.data === "string"
        ? JSON.parse(record.data || "{}")
        : (record.data ?? {}),
  };
}

async function openFixture(app: App) {
  const id = await app.seed(FIXTURE);
  await app.open(id);
  await app.zoomToFit();
  await app.settled();
  return id;
}

// oracle-change: a Layers row is now a treeitem, not a button; it selects the same layer.
async function selectLayer(app: App, name: string) {
  await expandAllLayers(app.page);
  await app.page
    .getByRole("tree", { name: "Layers" })
    .getByRole("treeitem", { name, exact: true })
    .click();
  await expect.poll(() => app.selectedLayers()).toEqual([name]);
}

// oracle-change: the Constraints controls are always shown inline as a group, not behind a toggle button.
async function openConstraints(app: App) {
  await expect(
    app.page.getByRole("group", { name: "Constraints" }),
  ).toBeVisible();
  await expect(
    app.page.getByRole("combobox", { name: "Horizontal" }),
  ).toBeVisible();
}

async function setWidth(app: App, value: string) {
  const input = app.page
    .getByText("W", { exact: true })
    .first()
    .locator("xpath=following::input[1]");
  await input.fill(value);
  await input.press("Enter");
}

/** The child's box relative to its parent's, as rendered. */
async function childInParent(app: App) {
  const parent = await app.designRect("parent");
  const child = await app.designRect("child");
  return {
    left: child.x - parent.x,
    top: child.y - parent.y,
    width: child.width,
    height: child.height,
  };
}

test.describe("constraints", () => {
  test("a child of a frame defaults to Left and Top constraints, and opening them saves nothing", async ({
    app,
  }) => {
    const id = await openFixture(app);
    const before = await app.savedNodes(id);
    await selectLayer(app, "Child");

    await openConstraints(app);

    await expect(
      app.page.getByRole("combobox", { name: "Horizontal" }),
    ).toHaveText("Left");
    await expect(
      app.page.getByRole("combobox", { name: "Vertical" }),
    ).toHaveText("Top");
    await app.settled();
    expectOnlyChanged(before, await app.savedNodes(id), []);
  });

  test("widening the parent keeps a Left+Top child's offset and size", async ({
    app,
  }) => {
    const id = await openFixture(app);
    const before = await app.savedNodes(id);
    expect(await childInParent(app)).toEqual({
      left: 20,
      top: 20,
      width: 180,
      height: 60,
    });
    await selectLayer(app, "Parent");

    await setWidth(app, "600");

    await expect
      .poll(async () => styleOf((await app.savedNodes(id)).get("parent")).width)
      .toBe("600px");
    await app.settled();
    expect((await app.designRect("parent")).width).toBe(600);
    expect(await childInParent(app)).toEqual({
      left: 20,
      top: 20,
      width: 180,
      height: 60,
    });
    expectOnlyChanged(before, await app.savedNodes(id), ["parent"]);
  });

  test("a Scale-constrained child keeps its share of the parent's width when the parent widens", async ({
    app,
  }) => {
    const id = await openFixture(app);
    const before = await app.savedNodes(id);
    await selectLayer(app, "Child");
    await openConstraints(app);
    await app.page.getByRole("combobox", { name: "Horizontal" }).click();
    await app.page.getByRole("option", { name: "Scale" }).click();
    await expect(
      app.page.getByRole("combobox", { name: "Horizontal" }),
    ).toHaveText("Scale");
    await app.settled();
    expect(await childInParent(app), "choosing Scale moves nothing").toEqual({
      left: 20,
      top: 20,
      width: 180,
      height: 60,
    });

    await selectLayer(app, "Parent");
    await setWidth(app, "800");

    await expect
      .poll(async () => styleOf((await app.savedNodes(id)).get("parent")).width)
      .toBe("800px");
    await app.settled();
    const scaled = await childInParent(app);
    expect(Math.abs(scaled.left - (800 * 20) / 280)).toBeLessThanOrEqual(1);
    expect(Math.abs(scaled.width - (800 * 180) / 280)).toBeLessThanOrEqual(1);
    expect({ top: scaled.top, height: scaled.height }).toEqual({
      top: 20,
      height: 60,
    });
    expectOnlyChanged(before, await app.savedNodes(id), ["parent", "child"]);
  });

  test("constraints are offered for a frame's child but not for an auto-layout child", async ({
    app,
  }) => {
    await openFixture(app);
    // oracle-change: the Constraints controls are an inline group, not a toggle button.
    const constraints = app.page.getByRole("group", { name: "Constraints" });
    await selectLayer(app, "Child");
    await expect(
      constraints,
      "control: an absolute child has them",
    ).toHaveCount(1);

    await selectLayer(app, "Auto Child");
    await expect(constraints).toHaveCount(0);
  });
});

// oracle-change: add-breakpoint and width-scoped edits were removed; device frames remain
test.describe("device frames", () => {
  test("the default device set is a desktop base plus mobile only", async ({
    app,
  }) => {
    const id = await app.seed(FIXTURE);

    const generated = await action(app, "generate-design", {
      designId: id,
      prompt: "Create a responsive constraints test fixture.",
      files: [{ filename: "index.html", content: FIXTURE, fileType: "html" }],
    });
    expect(generated.savedFiles).toHaveLength(1);

    const { record, data } = await designData(app, id);
    const screen = record.files.find(
      (file: { filename: string }) => file.filename === "index.html",
    );
    expect(data.canvasFrames?.[screen.id]?.width).toBe(1440);
    expect(data.breakpointSet?.breakpoints).toEqual([
      expect.objectContaining({ label: "Mobile", widthPx: 390 }),
    ]);
  });
});
