import { expandAllLayers } from "./helpers";
import { expect, expectOnlyChanged, styleOf, test, type App } from "./rails";

const CARD_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Constraint recovery</title></head>
  <body style="margin:0;min-height:100vh;background:#fff">
    <div data-agent-native-node-id="card" data-agent-native-layer-name="Card"
         style="position:absolute;left:24px;top:24px;width:384px;height:339px;padding:12px;box-sizing:border-box;background:#f3f4f6">
      <div data-agent-native-node-id="album-art" data-agent-native-layer-name="Album art"
           style="position:relative;width:360px;height:240px;background:#e6a26b">
        <div data-agent-native-node-id="play" data-agent-native-layer-name="Play button"
             style="position:absolute;left:308px;top:188px;width:40px;height:40px;border-radius:50%;background:#fff;color:#111">Play</div>
      </div>
    </div>
  </body>
</html>`;

async function selectPlay(app: App) {
  await app.zoomToFit();
  const rect = await app.designRect("play");
  const center = await app.pagePoint(
    rect.x + rect.width / 2,
    rect.y + rect.height / 2,
  );
  // Cmd+click reaches a nested layer; a plain click takes the top-level one.
  await app.page.keyboard.down("ControlOrMeta");
  await app.page.mouse.click(center.x, center.y);
  await app.page.keyboard.up("ControlOrMeta");
  await expect.poll(() => app.selectedLayers()).toStrictEqual(["Play button"]);
}

test("absolute-position constraint controls survive close, reopen, and reload", async ({
  app,
}) => {
  const id = await app.seed(CARD_HTML);
  await app.open(id);
  await selectPlay(app);
  const before = await app.savedNodes(id);
  // oracle-change: the Absolute position toggle is now only offered for auto-layout children, so the saved style proves the child is absolute.
  expect(styleOf(before.get("play")).position).toBe("absolute");
  const constraints = app.page.getByRole("group", { name: "Constraints" });
  const horizontal = app.page.getByRole("combobox", { name: "Horizontal" });
  const vertical = app.page.getByRole("combobox", { name: "Vertical" });

  await expect(constraints).toBeVisible();
  await horizontal.click();
  await app.page.getByRole("option", { name: "Right", exact: true }).click();
  await vertical.click();
  await app.page.getByRole("option", { name: "Bottom", exact: true }).click();
  await app.settled();

  const after = await app.savedNodes(id);
  expect(styleOf(after.get("play"))).toEqual({
    ...styleOf(before.get("play")),
    left: "auto",
    top: "auto",
    right: "12px",
    bottom: "12px",
    transform: "none",
  });
  expectOnlyChanged(before, after, ["play"]);
  expect(await app.designRect("play")).toEqual({
    x: 344,
    y: 224,
    width: 40,
    height: 40,
  });

  // oracle-change: the Constraints group has no close toggle now, so selecting another layer and then Play button again stands in for close and reopen.
  await expandAllLayers(app.page);
  const layers = app.page.getByRole("tree", { name: "Layers" });
  await layers
    .getByRole("treeitem", { name: "Album art", exact: true })
    .click();
  await expect.poll(() => app.selectedLayers()).toStrictEqual(["Album art"]);
  const play = layers.getByRole("treeitem", {
    name: "Play button",
    exact: true,
  });
  await play.click();
  await expect.poll(() => app.selectedLayers()).toStrictEqual(["Play button"]);
  await expect(horizontal).toHaveText("Right");
  await expect(vertical).toHaveText("Bottom");

  // Reload reads the URL, which is updated after the layer highlight.
  const playId = await play.getAttribute("data-layer-node-id");
  if (!playId) throw new Error("Missing Play button layer ID");
  await app.page.waitForURL(
    (url) => url.searchParams.get("selection") === playId,
  );
  await app.page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    app.page.getByRole("button", { name: "Move", exact: true }),
  ).toBeVisible();
  // The reload restores the selection; Cmd+clicking the selected layer again
  // would step to the one below it.
  await expect.poll(() => app.selectedLayers()).toStrictEqual(["Play button"]);
  await expect(constraints).toBeVisible();
  await expect(horizontal).toHaveText("Right");
  await expect(vertical).toHaveText("Bottom");
  await app.settled();
  expectOnlyChanged(after, await app.savedNodes(id), []);
});
