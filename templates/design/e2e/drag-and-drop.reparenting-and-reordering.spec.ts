import { FIXTURE, postAction } from "./drag-and-drop.shared";
import { expandAllLayers } from "./helpers";
import {
  expect,
  expectOnlyChanged,
  savedNodeMap,
  styleOf,
  test,
  type App,
  type SavedNode,
} from "./rails";

const MOD = process.platform === "darwin" ? "Meta" : "Control";

test.use({ viewport: { width: 1600, height: 1000 } });

function childrenOf(nodes: Map<string, SavedNode>, parent: string) {
  return [...nodes.values()]
    .filter((node) => node.parent === parent)
    .sort((a, b) => a.index - b.index)
    .map((node) => node.id);
}

async function openFixture(app: App) {
  const id = await app.seed(FIXTURE);
  await app.open(id);
  await app.zoomToFit();
  await app.settled();
  return id;
}

function layerRow(app: App, name: string) {
  return app.page
    .getByRole("tree", { name: "Layers" })
    .getByRole("button", { name, exact: true })
    .locator('xpath=ancestor::*[@role="treeitem"][1]');
}

test.describe("reparenting and reordering", () => {
  test("Undo restores the moved subtree and preserves an independently edited caption", async ({
    app,
    page,
  }) => {
    const source = `<!doctype html><html><head><title>Reparent</title></head><body style="margin:0;height:900px">
      <section data-agent-native-node-id="origin" data-agent-native-layer-name="Origin" style="position:absolute;left:20px;top:20px;width:300px;height:200px">
        <p data-agent-native-node-id="before">First sibling</p>
        <button data-agent-native-node-id="button" data-agent-native-layer-name="Move button" style="width:140px;height:42px"><span data-agent-native-node-id="caption">Original caption</span><svg data-agent-native-node-id="icon" width="10" height="10"><path data-agent-native-node-id="path" d="M0 0L9 9"/></svg></button>
        <p data-agent-native-node-id="after">Last sibling</p>
      </section><section data-agent-native-node-id="destination" data-agent-native-layer-name="Destination" style="position:absolute;left:400px;top:20px;width:300px;min-height:200px;display:flex"><p data-agent-native-node-id="untouched">Destination sibling</p></section>
    </body></html>`;
    const id = await app.seed(source);
    await app.open(id);
    await app.zoomToFit();
    await expandAllLayers(page);
    await app.settled();
    const before = await app.savedHtml(id);
    await layerRow(app, "Move button").dragTo(layerRow(app, "Destination"));
    await expect
      .poll(async () => (await app.savedNodes(id)).get("button")?.parent)
      .toBe("destination");
    await app.settled();

    const record = await app.savedRecord(id);
    const file = record.files.find(
      (candidate) => candidate.filename === "index.html",
    );
    if (!file?.content) throw new Error("The moved screen has no source");
    const edited = (html: string) =>
      html.replace(">Original caption<", ">Independent caption<");
    const remote = edited(file.content);
    expect(remote).not.toBe(file.content);
    await postAction(page, "update-file", { id: file.id, content: remote });
    expect(await app.savedHtml(id)).toBe(remote);
    const undone = savedNodeMap(edited(before));
    const redone = savedNodeMap(remote);
    app.allowFailure(
      /http 409 POST .*update-file|Failed to load resource: the server responded with a status of 409/i,
      "The first save may owe a retry to the independent file edit.",
    );
    const writes: number[] = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname.endsWith("/actions/update-file"))
        writes.push(response.status());
    });
    for (let cycle = 0; cycle < 3; cycle++) {
      await page.keyboard.press("ControlOrMeta+z");
      await expect
        .poll(async () => (await app.savedNodes(id)).get("button")?.parent)
        .toBe("origin");
      await app.settled();
      expect(await app.savedNodes(id)).toEqual(undone);
      console.info(
        `Undo ${cycle + 1} accepted with source-write statuses ${writes.splice(0).join(",")}`,
      );
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await expect
        .poll(async () => (await app.savedNodes(id)).get("button")?.parent)
        .toBe("destination");
      await app.settled();
      expect(await app.savedNodes(id)).toEqual(redone);
      console.info(
        `Redo ${cycle + 1} accepted with source-write statuses ${writes.splice(0).join(",")}`,
      );
    }
    const accepted = await app.savedHtml(id);
    await page.reload();
    await expect(app.node("caption")).toHaveText("Independent caption");
    expect(await app.savedHtml(id)).toBe(accepted);
    expect(await app.savedNodes(id)).toEqual(redone);
  });

  test("dragging a chip onto the far half of the last chip moves it to the end and nothing else", async ({
    app,
  }) => {
    const id = await openFixture(app);
    const grab = await app.pagePoint(60, 625);
    // Cmd+click reaches a nested layer; a plain click takes the top-level one.
    await app.page.keyboard.down(MOD);
    await app.page.mouse.click(grab.x, grab.y);
    await app.page.keyboard.up(MOD);
    await expect.poll(() => app.selectedLayers()).toEqual(["Chip 1"]);
    const before = await app.savedNodes(id);
    const nudge = await app.pagePoint(72, 625);
    const drop = await app.pagePoint(272, 625);

    await app.page.mouse.move(grab.x, grab.y);
    await app.page.mouse.down();
    await app.page.mouse.move(nudge.x, nudge.y, { steps: 5 });
    await app.page.mouse.move(drop.x, drop.y, { steps: 24 });
    await app.page.mouse.up();

    await expect
      .poll(async () => childrenOf(await app.savedNodes(id), "row"))
      .toEqual(["chip-2", "chip-3", "chip-1"]);
    await app.settled();
    const after = await app.savedNodes(id);
    expect(styleOf(after.get("chip-1"))).toEqual(styleOf(before.get("chip-1")));
    expectOnlyChanged(before, after, ["chip-1"]);
    expect({
      chip2: (await app.designRect("chip-2")).x,
      chip3: (await app.designRect("chip-3")).x,
      chip1: (await app.designRect("chip-1")).x,
    }).toEqual({ chip2: 20, chip3: 108, chip1: 196 });
  });

  test("dragging a layer row onto a container row reparents it into that auto layout at its own size", async ({
    app,
  }) => {
    const id = await openFixture(app);
    await expandAllLayers(app.page);
    const before = await app.savedNodes(id);

    await layerRow(app, "Box A").dragTo(layerRow(app, "Row"));

    await expect
      .poll(async () => (await app.savedNodes(id)).get("box-a")?.parent)
      .toBe("row");
    await app.settled();
    const after = await app.savedNodes(id);
    expect(
      childrenOf(after, "row").filter((child) => child !== "box-a"),
      "the chips keep their order",
    ).toEqual(["chip-1", "chip-2", "chip-3"]);
    const saved = styleOf(after.get("box-a"));
    expect(
      saved.position ?? "",
      "an auto-layout child is not absolute",
    ).not.toContain("absolute");
    expect({ width: saved.width, height: saved.height }).toEqual({
      width: "120px",
      height: "80px",
    });
    const chips = ["chip-1", "chip-2", "chip-3"];
    expectOnlyChanged(before, after, ["box-a", ...chips]);
    for (const chip of chips) {
      expect(
        styleOf(after.get(chip)),
        `${chip} is pinned at its fixed width in the overfull row`,
      ).toEqual({ ...styleOf(before.get(chip)), "flex-shrink": "0" });
    }
    const rendered = await app.designRect("box-a");
    expect(
      { width: rendered.width, height: rendered.height },
      "Box A keeps its fixed 120x80",
    ).toEqual({
      width: 120,
      height: 80,
    });
    expect(
      (await app.designRect("chip-1")).width,
      "the chips keep their fixed 80px",
    ).toBe(80);
  });
});
