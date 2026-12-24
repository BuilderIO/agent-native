import assert from "node:assert/strict";
import {
  appendFileSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import {
  allowance,
  clickWord,
  fixture,
  note,
  out,
  run,
  sleep,
  start,
  step,
  themes,
  tmp,
} from "./lib.mjs";

const open = "Pull Request Map: Open Comparison";
const parts = (page) => {
  const bar = page.locator(".review-bar:visible");
  return {
    bar,
    map: page.locator(".review-map canvas:visible"),
    count: bar.locator(".review-count"),
    symbol: bar.locator(".review-symbol"),
    left: bar.locator(".review-left"),
    button: (name) => bar.locator(`[aria-label^="${name}"]`),
    text: async (locator) => (await locator.innerText()).trim(),
  };
};
const toggle = (page) => page.keyboard.press("Control+Meta+m");
export async function tileOf(cwd, page, patch, path) {
  const load = (name) =>
    import(
      pathToFileURL(
        join(cwd, "out/vs/workbench/contrib/reviewMap/common", name + ".js"),
      ).href
    );
  const { readPatch } = await load("review");
  const { layout } = await load("layout");
  const box = await page.locator(".review-map canvas:visible").boundingBox();
  const tile = layout(readPatch(patch), box.width, box.height)
    .flatMap((area) => area.tiles)
    .find((t) => t.file.path === path);
  assert(tile, "No tile for " + path);
  return {
    x: box.x + tile.x + tile.width / 2,
    y: box.y + tile.y + tile.height / 2,
  };
}
const patchOf = (f, range) =>
  f.git(
    "-c",
    "core.quotePath=false",
    "diff",
    "--no-color",
    "--find-renames",
    ...range,
    "--",
  ) + "\n";
const differs = (a, b) => assert.notDeepEqual(a, b);

export async function mapLocal(app) {
  const f = fixture(join(tmp, "work", "words"));
  const patch = patchOf(f, [f.main, f.ui]);
  const settings = { "security.workspace.trust.enabled": false };
  const go = (name, folder = f.root) =>
    start({ ...app, name, folder, settings });
  let s = await go("map-local");
  let { page } = s;
  let p = parts(page);
  const pick = async (name) => {
    await p.count.click();
    await s.input.fill(name);
    await s.rows.filter({ hasText: name }).first().click();
    await page.locator(".has-review-bar .monaco-diff-editor").waitFor();
    await sleep(700);
  };

  await step("map: compare main...HEAD", async () => {
    await s.ask(open, "main...HEAD");
    await p.bar.waitFor({ timeout: 30000 });
    assert.equal(await p.text(p.count), "7 files");
    assert.equal(await p.text(p.left), "7 left");
    await s.shot("map-local-patch");
  });
  await step(
    "map: shortcut opens it, Escape and the button go back",
    async () => {
      await toggle(page);
      await p.map.waitFor();
      await sleep(900);
      await s.shot("map-local-map");
      await p.map.focus();
      await page.keyboard.press("Escape");
      await p.map.waitFor({ state: "hidden" });
      await p.button("Toggle Map").click();
      await p.map.waitFor();
      await toggle(page);
      await p.map.waitFor({ state: "hidden" });
    },
  );
  await step("map: pan, zoom and fit", async () => {
    await toggle(page);
    await sleep(900);
    const box = await p.map.boundingBox();
    const shot = () => p.map.screenshot();
    await page.mouse.move(box.x + 3, box.y + 3);
    const home = await shot();
    await page.mouse.move(box.x + 200, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + 260, { steps: 6 });
    await page.mouse.up();
    await page.mouse.move(box.x + 3, box.y + 3);
    await sleep(200);
    const moved = await shot();
    differs(moved, home);
    await page.keyboard.press("Meta+Shift+1");
    await sleep(700);
    assert(
      (await shot()).equals(home),
      "Show All Files did not restore the view",
    );
    await page.mouse.move(box.x + 300, box.y + 300);
    await page.keyboard.down("Meta");
    await page.mouse.wheel(0, -60);
    await page.keyboard.up("Meta");
    await page.mouse.move(box.x + 3, box.y + 3);
    await sleep(300);
    differs(await shot(), home);
    await page.keyboard.press("Meta+Shift+1");
    await sleep(700);
    assert(
      (await shot()).equals(home),
      "Show All Files did not restore the zoom",
    );
  });
  await step("map: names on added lines", async () => {
    await p.symbol.click();
    const name = await p.text(p.symbol);
    assert.match(await p.text(p.count), /^[1-6] files?$/);
    await s.shot("map-local-name");
    const found = await p.text(p.count);
    await p.symbol.click();
    assert.equal(await p.text(p.count), "7 files");
    await p.button("Find Changed Symbol").click();
    await s.input.fill("row");
    await s.rows.filter({ hasText: "row" }).first().click();
    assert.match(await p.text(p.symbol), /row/);
    assert.equal(await p.text(p.count), "1 file");
    await p.symbol.click();
    await toggle(page);
    await p.map.waitFor({ state: "hidden" });
    await clickWord(
      page,
      ".part.editor",
      "+export function readToken",
      "readToken",
    );
    await p.map.waitFor();
    assert.match(await p.text(p.symbol), /readToken/);
    assert.equal(await p.text(p.count), "3 files");
    await p.symbol.click();
    return "Suggested " + name + " in " + found;
  });
  await step("map: hover, then open a tile", async () => {
    const at = await tileOf(app.cwd, page, patch, "src/ui/row.ts");
    await page.mouse.move(at.x, at.y, { steps: 5 });
    await page
      .locator(".review-tip:visible")
      .filter({ hasText: "row.ts" })
      .waitFor();
    await page.mouse.click(at.x, at.y);
    await page
      .locator(".has-review-bar .monaco-diff-editor .view-line")
      .filter({ hasText: "export const row" })
      .first()
      .waitFor();
    await sleep(600);
    await s.shot("map-local-file");
  });
  await step("map: reviewed, next and previous", async () => {
    await page.keyboard.press("Meta+Alt+r");
    assert.equal(await p.text(p.left), "6 left");
    const title = async () =>
      (await page.locator(".tab.active").innerText()).trim();
    const first = await title();
    // A binary file says so and stays behind. The next press goes on from there.
    const go = async (key, from) => {
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press(key);
        await sleep(1200);
        if ((await title()) !== from) return;
      }
      throw Error(key + " stays on " + from);
    };
    await go("Alt+BracketRight", first);
    const second = await title();
    await p.button("Toggle Reviewed").click();
    assert.equal(await p.text(p.left), "5 left");
    await go("Alt+BracketLeft", second);
    assert(
      ![first, second].includes(await title()),
      "A reviewed file came back",
    );
    return `${first}, ${second}, ${await title()}`;
  });
  await step("map: binary change says so", async () => {
    await p.count.click();
    await s.input.fill("icon");
    await s.rows.filter({ hasText: "icon" }).first().click();
    return s.message("Binary or submodule change");
  });
  await step("map: a deleted and a renamed file open", async () => {
    await pick("notes.md");
    await page
      .locator(".monaco-diff-editor .view-line")
      .filter({ hasText: "To do." })
      .first()
      .waitFor();
    await pick("new name.ts");
    await page
      .locator(".monaco-diff-editor .view-line")
      .filter({ hasText: "second" })
      .first()
      .waitFor();
  });
  const editor = () =>
    page.locator(".monaco-diff-editor .editor.modified").first();
  await step("map: edit and save the checked-out file", async () => {
    await pick("src/format.ts");
    await editor().locator(".view-line").nth(3).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" // checked");
    await sleep(300);
    await page.keyboard.press("Meta+s");
    await sleep(1200);
    const text = readFileSync(join(f.root, "src/format.ts"), "utf8");
    assert.match(text, /checked/);
    assert.equal(f.git("status", "--porcelain"), "M src/format.ts");
  }).finally(() => f.git("checkout", "--", "src/format.ts"));
  await step("map: the pencil opens a separate copy", async () => {
    // A changed checkout is never used in place of the commit.
    writeFileSync(
      join(f.root, "src/ui/list.ts"),
      "export const list = 'changed on disk';\n",
    );
    await pick("src/ui/list.ts");
    const shown = await editor().innerText();
    assert(!shown.includes("changed on disk"));
    await p.button("Edit a Copy").click();
    await sleep(1500);
    await editor().locator(".view-line").first().click();
    await page.keyboard.type("// mine ");
    await sleep(300);
    assert.match(await editor().innerText(), /mine/);
    assert.match(
      readFileSync(join(f.root, "src/ui/list.ts"), "utf8"),
      /changed on disk/,
    );
    await s.shot("map-local-copy");
    await page.keyboard.press("Meta+z");
    for (let i = 0; i < 8; i++) await page.keyboard.press("Meta+z");
  }).finally(() => f.git("checkout", "--", "src/ui/list.ts"));
  await step("map: a private note", async () => {
    await pick("src/parser.ts");
    await note(page, editor(), 1, "Check empty text");
    await s.shot("map-local-note");
  });
  await step("map: coverage from one test", async () => {
    const report = join(tmp, "work", "one-test.info");
    writeFileSync(
      report,
      `# commit: ${f.ui}\nTN:splits words\nSF:src/parser.ts\nDA:1,1\nDA:2,1\nDA:6,1\nend_of_record\nSF:src/format.ts\nDA:4,0\nend_of_record\n`,
    );
    const load = async (path) => {
      await s.command("Pull Request Map: Load Coverage Report");
      await s.input.fill(path);
      await sleep(600);
      await page.keyboard.press("Enter");
    };
    await load(report);
    await page.locator(".review-legend .hit:visible").waitFor();
    await toggle(page);
    await sleep(900);
    await s.shot("map-local-coverage");
    const legend = (
      await page.locator(".review-legend:visible").innerText()
    ).replace(/\s+/g, " ");
    assert.match(legend, /3 ran 1 missed/);
    await toggle(page);
    writeFileSync(report, readFileSync(report, "utf8").replace(f.ui, f.main));
    await load(report);
    return legend + ". Other commit: " + (await s.message("Choose LCOV"));
  });
  await step("map: messages for wrong input", async () => {
    await s.ask(open, "nothing");
    const a = await s.message("Enter two revisions");
    await s.ask(open, "main..missing");
    const b = await s.message("isn't a revision");
    await s.ask(open, "main..main");
    return [a, b, await s.message("No files changed")].join(" | ");
  });
  await s.close();

  s = await go("map-local");
  ({ page } = s);
  p = parts(page);
  await step("map: progress and notes are there after a restart", async () => {
    await s.shot("map-restart");
    const tabs = await page.locator(".tabs-container .tab").allInnerTexts();
    await s.ask(open, "main...HEAD");
    await p.bar.waitFor({ timeout: 30000 });
    assert.equal(await p.text(p.left), "5 left");
    await pick("src/parser.ts");
    await page
      .locator(
        ".comment-thread-range-decoration, .comment-diff-added, .comment-range-glyph",
      )
      .first()
      .waitFor({ state: "attached" });
    if (!(await page.locator(".review-widget:visible").count())) {
      await s.command("Comments: Expand All Comments").catch(() => {});
      await page.keyboard.press("Escape");
    }
    const body = page
      .locator(".review-widget .comment-body")
      .filter({ hasText: "Check empty text" });
    if (!(await body.count()))
      await page
        .locator(".comment-thread, .comment-thread-unresolved")
        .first()
        .click();
    await body.waitFor();
    await s.shot("map-restart-note");
    const widget = page.locator(".review-widget:visible").first();
    await widget.hover();
    await widget.locator('[aria-label^="Delete Local Thread"]').first().click();
    await body.waitFor({ state: "detached" });
    return (
      "Tabs after the restart: " + JSON.stringify(tabs.map((t) => t.trim()))
    );
  });
  await s.close();

  const two = join(tmp, "work", "two");
  mkdirSync(two, { recursive: true });
  fixture(join(two, "first"));
  fixture(join(two, "second"));
  s = await go("map-two", two);
  await step("map: asks which repository when there are two", async () => {
    await sleep(3000);
    await s.ask(open, "main..ui");
    await s.rows.filter({ hasText: "second" }).first().click();
    await parts(s.page).bar.waitFor();
  });
  await s.close();

  s = await start({
    ...app,
    name: "map-restricted",
    folder: f.root,
    settings: {
      "security.workspace.trust.startupPrompt": "never",
      "security.workspace.trust.banner": "never",
    },
  });
  await step("map: an untrusted folder", async () => {
    await s.ask(open, "main..ui");
    return s.message("Trust this folder", "map-untrusted");
  });
  await s.close();
}

const pull = "https://github.com/microsoft/vscode/pull/348496";
/** Turns one site off for the whole runner and back on. Only on a disposable GitHub Mac. */
export function offline(on) {
  const line =
    "127.0.0.1 api.github.com github.com raw.githubusercontent.com # review test\n";
  const text = readFileSync("/etc/hosts", "utf8").replaceAll(line, "");
  const copy = join(tmp, "hosts");
  writeFileSync(copy, on ? text + line : text);
  run(tmp, "sudo", "-n", "cp", copy, "/etc/hosts");
}
export async function mapPublic(app) {
  await step("GitHub has requests left", () => allowance(10));
  const s = await start({ ...app, name: "map-public" });
  const { page } = s;
  const p = parts(page);
  await step("map: open a public pull request with 192 files", async () => {
    const begin = Date.now();
    await s.ask(open, pull);
    await p.bar.waitFor({ timeout: 90000 });
    const seconds = ((Date.now() - begin) / 1000).toFixed(1);
    assert.equal(await p.text(p.count), "192 files");
    return seconds + " s";
  });
  for (const [name, theme] of Object.entries(themes))
    await step("map: " + name + " theme", async () => {
      s.save({ "workbench.colorTheme": theme });
      await sleep(1500);
      await s.shot("map-" + name + "-patch");
      await toggle(page);
      await p.map.waitFor();
      await sleep(900);
      await p.symbol.click();
      await sleep(300);
      await s.shot("map-" + name + "-map");
      await p.symbol.click();
      await toggle(page);
      await p.map.waitFor({ state: "hidden" });
    });
  await step("map: a public file opens read-only", async () => {
    await p.count.click();
    await s.input.fill("request/common/fetch.ts");
    await s.rows.filter({ hasText: "fetch.ts" }).first().click();
    await page
      .locator(".has-review-bar .monaco-diff-editor .view-line")
      .filter({ hasText: "throwIfCanceled" })
      .first()
      .waitFor({ timeout: 30000 });
    await s.shot("map-public-file");
  });
  await step("map: a missing or private pull request", async () => {
    await s.ask(open, "https://github.com/microsoft/vscode/pull/999999999");
    return s.message("GitHub found no public", "map-missing");
  });
  await s.close();

  // Connections stay open for a while, so each case gets a new window.
  try {
    const file = await start({ ...app, name: "map-offline-file" });
    const f = parts(file.page);
    await step("map: no connection for a file", async () => {
      await file.ask(open, pull);
      await f.bar.waitFor({ timeout: 90000 });
      offline(true);
      await sleep(6000);
      await f.count.click();
      await file.input.fill("cancellation.ts");
      await file.rows.filter({ hasText: "cancellation.ts" }).first().click();
      return file.message("Couldn't reach GitHub", "map-offline-file");
    });
    await file.close();
    offline(true);
    const none = await start({ ...app, name: "map-offline" });
    await step("map: no connection for a pull request", async () => {
      await none.ask(open, pull);
      return none.message("Couldn't reach GitHub", "map-offline");
    });
    await none.close();
  } finally {
    offline(false);
  }
}

/** The main path, for the builds with other sets of mods. */
export async function mapSmoke(app, name, canvas) {
  const f = fixture(join(tmp, "work", name));
  const s = await start({
    ...app,
    name,
    folder: f.root,
    settings: { "security.workspace.trust.enabled": false },
  });
  const { page } = s;
  const p = parts(page);
  await step("map still works (" + name + ")", async () => {
    await s.ask(open, "main...HEAD");
    await p.bar.waitFor({ timeout: 30000 });
    await toggle(page);
    await p.map.waitFor();
    await sleep(900);
    const at = await tileOf(
      app.cwd,
      page,
      patchOf(f, [f.main, f.ui]),
      "src/ui/row.ts",
    );
    await page.mouse.click(at.x, at.y);
    await page
      .locator(".has-review-bar .monaco-diff-editor .view-line")
      .filter({ hasText: "export const row" })
      .first()
      .waitFor();
    await s.shot(name);
    assert.equal(await page.locator(".editor-canvas").count(), 0);
  });
  if (canvas)
    await step(
      "Canvas keeps ordinary tabs and the map keeps comparisons",
      async () => {
        const cards = page.locator(".editor-canvas");
        for (const file of ["parser.ts", "format.ts"]) {
          await page.keyboard.press("Meta+p");
          await s.input.fill(file);
          await s.rows.filter({ hasText: file }).first().click();
          await page.locator(".tab.active").filter({ hasText: file }).waitFor();
          await page.keyboard.press("Meta+k");
          await page.keyboard.press("Enter");
        }
        await toggle(page);
        await cards.waitFor();
        await sleep(1200);
        await s.shot(name + "-canvas");
        await toggle(page);
        await cards.waitFor({ state: "detached" });
        await page
          .locator(".tab")
          .filter({ hasText: "7 files" })
          .first()
          .click();
        await p.bar.waitFor();
        await toggle(page);
        await p.map.waitFor();
        assert.equal(await cards.count(), 0);
      },
    );
  await s.close();
}
