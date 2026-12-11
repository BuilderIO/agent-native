import { expect, test, type App } from "./rails";

const NESTED_BUTTONS = `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:40px;font-family:system-ui;background:#ffffff">
  <main data-agent-native-node-id="main" data-agent-native-layer-name="Main">
    <section data-agent-native-node-id="hero" data-agent-native-layer-name="Hero" style="padding:24px;background:#f1f5f9">
      <div data-agent-native-node-id="row" data-agent-native-layer-name="Row" style="display:flex;gap:16px">
        <button data-agent-native-node-id="alpha" data-agent-native-layer-name="Alpha Button" style="width:160px;height:44px">Alpha Button</button>
        <button data-agent-native-node-id="beta" data-agent-native-layer-name="Beta Button" style="width:160px;height:44px">Beta Button</button>
      </div>
      <p data-agent-native-node-id="note" data-agent-native-layer-name="A supporting paragraph long enough to overflow the Layers panel" style="margin:16px 0 0">A supporting paragraph long enough to overflow the Layers panel</p>
    </section>
  </main>
</body></html>`;

async function openWithAlphaSelected(app: App) {
  const id = await app.seed(NESTED_BUTTONS);
  await app.open(id);
  await app.zoomToFit();
  const alpha = await app.designRect("alpha");
  const center = await app.pagePoint(
    alpha.x + alpha.width / 2,
    alpha.y + alpha.height / 2,
  );
  // Cmd+click reaches a nested layer; a plain click takes the top-level one.
  await app.page.keyboard.down("ControlOrMeta");
  await app.page.mouse.click(center.x, center.y);
  await app.page.keyboard.up("ControlOrMeta");
  await expect.poll(() => app.selectedLayers()).toEqual(["Alpha Button"]);
}

// oracle-change: removed the Cmd/Ctrl+R rename and Escape-discard tests, owned by interaction-layers-panel "Cmd+R opens the rename editor for the selection" and "rename via double-click commits on Enter and cancels on Escape"
test("Cmd/Ctrl+R with nothing selected renames nothing", async ({
  app,
  page,
}) => {
  await openWithAlphaSelected(app);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect.poll(() => app.selectedLayers()).toEqual([]);

  await page.keyboard.press("ControlOrMeta+R");

  await expect(page.getByRole("textbox", { name: "Rename layer" })).toHaveCount(
    0,
  );
  await expect(page.locator("input:focus, textarea:focus")).toHaveCount(0);
});
