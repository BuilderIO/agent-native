import { expect, test, type App } from "./rails";

const FRAME = `<!doctype html><html><body style="margin:0;width:320px;height:220px">
  <section data-agent-native-node-id="m-frame" data-agent-native-layer-name="Margin Frame" data-an-primitive="frame" style="display:flex;flex-direction:row;padding:40px;gap:8px;background:#e2e8f0">
    <div data-agent-native-node-id="m-child" data-agent-native-layer-name="Margin child" style="width:60px;height:40px;background:#94a3b8">Child</div>
  </section>
</body></html>`;

async function selectChild(app: App) {
  const id = await app.seed(FRAME);
  await app.open(id);
  await app.zoomToFit();
  await app.settled();
  const point = await app.pagePoint(70, 60);
  await app.page.mouse.click(point.x, point.y);
  await expect.poll(() => app.selectedLayers()).toEqual(["Margin child"]);
  return id;
}

const marginHatch = (app: App) =>
  app
    .node("m-child")
    .locator(
      "xpath=ancestor::html//*[@data-agent-native-spacing-hatch='margin']",
    );

const litHatches = (app: App) =>
  marginHatch(app).evaluateAll(
    (nodes) =>
      nodes.filter((node) => getComputedStyle(node).backgroundImage !== "none")
        .length,
  );

test("hovering the margin field lights the margin area on the canvas", async ({
  app,
}) => {
  await selectChild(app);
  const field = app.page.getByLabel("Top margin / Bottom margin", {
    exact: true,
  });
  await field.fill("16");
  await field.press("Enter");
  await app.settled();
  await expect(marginHatch(app)).toHaveCount(4);
  await app.page.mouse.move(5, 5);
  await expect.poll(() => litHatches(app)).toBe(0);

  await field.hover();
  await expect.poll(() => litHatches(app)).toBe(4);

  await app.page.mouse.move(5, 5);
  await expect.poll(() => litHatches(app)).toBe(0);
});

test("dragging a margin handle writes the inspector value as one undo step", async ({
  app,
}) => {
  const id = await selectChild(app);
  const handle = app
    .node("m-child")
    .locator("xpath=ancestor::html//*[@data-spacing-key='margin:top']");
  await expect(handle).toBeVisible();
  const box = await handle.boundingBox();
  if (!box) throw new Error("margin handle has no box");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await app.page.mouse.move(x, y);
  await app.page.mouse.down();
  await app.page.mouse.move(x, y - 40, { steps: 8 });
  await app.page.mouse.up();
  await app.settled();

  const field = app.page.getByLabel("Top margin / Bottom margin", {
    exact: true,
  });
  await expect(field).not.toHaveValue("0");
  const dragged = await field.inputValue();
  const saved = async () =>
    (await app.savedNodes(id)).get("m-child")?.attrs.style ?? "";
  await expect.poll(saved).toMatch(/margin-top/);

  await app.page.keyboard.press("ControlOrMeta+z");
  await app.settled();
  await expect(field).toHaveValue("0");
  expect(dragged).not.toBe("0");
});
