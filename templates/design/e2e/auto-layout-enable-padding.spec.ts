import { expect, test, type App } from "./rails";

const FIXTURE = `<!doctype html><html><body style="margin:0;width:900px;height:600px">
  <section data-agent-native-node-id="flat" data-agent-native-layer-name="Flat Frame" data-an-primitive="frame" style="position:absolute;left:40px;top:40px;width:400px;height:300px;background:#e2e8f0">
    <div data-agent-native-node-id="flat-text" data-agent-native-layer-name="Flat text" style="position:absolute;left:0px;top:0px;font-size:20px">Testing</div>
  </section>
  <section data-agent-native-node-id="inset" data-agent-native-layer-name="Inset Frame" data-an-primitive="frame" style="position:absolute;left:480px;top:40px;width:360px;height:240px;background:#cbd5e1">
    <div data-agent-native-node-id="inset-text" data-agent-native-layer-name="Inset text" style="position:absolute;left:20px;top:30px;font-size:20px">Inset</div>
  </section>
</body></html>`;

async function selectFrame(
  app: App,
  id: string,
  layer: string,
  x: number,
  y: number,
) {
  await app.open(id);
  await app.zoomToFit();
  await app.settled();
  const point = await app.pagePoint(x, y);
  await app.page.mouse.click(point.x, point.y);
  await expect.poll(() => app.selectedLayers()).toEqual([layer]);
  const layout = app.page
    .getByRole("heading", { name: "Layout", exact: true })
    .locator("xpath=ancestor::section");
  await expect(layout).toBeVisible();
  return layout;
}

async function frameStyle(app: App, id: string, node: string) {
  return (await app.savedNodes(id)).get(node)?.attrs.style ?? "";
}

test("adding auto layout to a fixed frame writes no trailing padding, so centre alignment moves the child", async ({
  app,
}) => {
  const id = await app.seed(FIXTURE);
  const layout = await selectFrame(app, id, "Flat Frame", 400, 300);
  await layout.getByRole("button", { name: "Flex", exact: true }).click();
  await app.settled();

  const style = await frameStyle(app, id, "flat");
  expect(style).toContain("display: flex");
  expect(style).not.toMatch(/padding/);
  const frame = await app.designRect("flat");
  expect(frame).toMatchObject({ width: 400, height: 300 });

  await layout.getByRole("radio", { name: "middle center" }).click();
  await app.settled();
  const frameAfter = await app.designRect("flat");
  const text = await app.designRect("flat-text");
  expect(frameAfter).toMatchObject({ width: 400, height: 300 });
  expect(
    Math.abs(text.x + text.width / 2 - (frameAfter.x + 200)),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(text.y + text.height / 2 - (frameAfter.y + 150)),
  ).toBeLessThanOrEqual(1);
});

test("a child inset inside a fixed frame keeps its offset as leading padding only", async ({
  app,
}) => {
  const id = await app.seed(FIXTURE);
  const layout = await selectFrame(app, id, "Inset Frame", 830, 270);
  const before = await app.designRect("inset-text");
  await layout.getByRole("button", { name: "Flex", exact: true }).click();
  await app.settled();

  const style = await frameStyle(app, id, "inset");
  expect(style).toMatch(/padding: 30px 0px 0px 20px/);
  expect(await app.designRect("inset-text")).toEqual(before);
  expect(await app.designRect("inset")).toMatchObject({
    width: 360,
    height: 240,
  });
});

test("a collapsed padding pair with two values shows both and survives focus without an edit", async ({
  app,
}) => {
  const id = await app.seed(FIXTURE);
  const layout = await selectFrame(app, id, "Inset Frame", 830, 270);
  await layout.getByRole("button", { name: "Flex", exact: true }).click();
  await app.settled();
  const saved = await frameStyle(app, id, "inset");

  const horizontal = layout.getByLabel("Left / Right", { exact: true });
  const vertical = layout.getByLabel("Top / Bottom", { exact: true });
  await expect(horizontal).toHaveValue("20, 0");
  await expect(vertical).toHaveValue("30, 0");

  await horizontal.focus();
  await horizontal.press("Tab");
  await app.settled();
  expect(await frameStyle(app, id, "inset")).toBe(saved);
  await expect(horizontal).toHaveValue("20, 0");

  await horizontal.focus();
  await horizontal.press("Escape");
  expect(await frameStyle(app, id, "inset")).toBe(saved);
});

test("typing one number into a differing collapsed pair sets both sides", async ({
  app,
}) => {
  const id = await app.seed(FIXTURE);
  const layout = await selectFrame(app, id, "Inset Frame", 830, 270);
  await layout.getByRole("button", { name: "Flex", exact: true }).click();
  await app.settled();
  const horizontal = layout.getByLabel("Left / Right", { exact: true });
  await horizontal.fill("12");
  await horizontal.press("Enter");
  await app.settled();
  const style = await frameStyle(app, id, "inset");
  // The editor writes the changed sides as longhands after the shorthand.
  expect(style).toMatch(/padding: 30px 0px 0px 20px/);
  expect(style).toMatch(/padding-left: 12px/);
  expect(style).toMatch(/padding-right: 12px/);
  expect(style).not.toMatch(/padding-(top|bottom)/);
});
