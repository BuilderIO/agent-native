import { enterInteractView } from "./helpers";
import { expect, test } from "./rails";

const SCREEN = `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;background:#ffffff">
  <h1 data-agent-native-node-id="title" data-agent-native-layer-name="Title" style="margin:40px;font:600 32px system-ui">Scope</h1>
</body></html>`;

test("with nothing selected in overview, the inspector shows the Canvas section and no Screen section", async ({
  app,
}) => {
  const id = await app.seed(SCREEN);
  await app.open(id);
  await expect.poll(() => app.selectedLayers()).toEqual([]);

  await expect(
    app.page.getByRole("heading", { name: "Canvas", exact: true }),
  ).toBeVisible();
  await expect(
    app.page.getByRole("heading", { name: "Page", exact: true }),
  ).toHaveCount(0);
});

// oracle-change: Interact has no zoom control any more (the preview always fits), so only the device picker is placed
test("Interact has no inspector, and its device picker sits fully right of the left panel and inside the viewport", async ({
  app,
}) => {
  await app.page.setViewportSize({ width: 1440, height: 900 });
  const id = await app.seed(SCREEN);
  await app.open(id);
  await enterInteractView(app.page);

  await expect(
    app.page.locator('[data-design-chrome-region="right-panel"]'),
  ).toHaveCount(0);
  const leftShell = (await app.page
    .locator('[data-design-chrome-region="left-shell"]')
    .boundingBox())!;
  for (const [name, selector] of [
    ["device picker", "[data-design-interact-device]"],
  ] as const) {
    const control = (await app.page.locator(selector).boundingBox())!;
    expect(
      control.x,
      `${name} starts right of the left panel`,
    ).toBeGreaterThanOrEqual(leftShell.x + leftShell.width);
    expect(
      control.x + control.width,
      `${name} ends inside the viewport`,
    ).toBeLessThanOrEqual(1440);
  }
});
