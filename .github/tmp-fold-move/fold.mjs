import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  publicRepo,
  readAll,
  repo,
  sleep,
  start,
  step,
  themes,
  until,
  visibleLines,
} from "./lib.mjs";

export const compare = "Git: Compare Two Revisions...";
const trusted = {
  "security.workspace.trust.enabled": false,
  "multiDiffEditor.experimental.enabled": true,
};
const button = (page) =>
  page
    .locator('.editor-actions [aria-label*="Fold the Boring Changes"]:visible')
    .first();
const rows = (page) =>
  page.locator(
    ".multi-diff-editor-with-file-list-editor > .repeated-edits .repeated-row",
  );
const texts = async (page) =>
  await rows(page).evaluateAll((all) =>
    all.map((r) =>
      [".before", ".after", ".count", ".where"]
        .map((s) => r.querySelector(s).textContent)
        .join(" | "),
    ),
  );
const headers = (page) =>
  page.locator(".multiDiffEntry:visible .header").allInnerTexts();
const folded = (page) =>
  rows(page)
    .first()
    .waitFor()
    .then(() => sleep(700));
const unfolded = (page) =>
  until(async () => !(await rows(page).count()), "everything unfolds").then(
    () => sleep(700),
  );

const before = {
  "src/one.ts":
    "export const one = oldName(1);\nexport const uno = oldName(1);\n",
  "src/two.ts": "export const two = oldName(2);\n",
  "src/three.ts":
    "import { oldName } from './name';\nexport const three = oldName(3);\n",
  "src/app.ts":
    "export const app = oldName(4);\nconst timeout = 30;\nconst keep = 'same';\nif (isOwner(user)) {\n\topen();\n}\nexport const last = oldName(5);\n",
  "src/wait.ts": "wait(30);\nretry(30);\npause(30);\n",
  "src/flags.ts":
    "export const mail = true;\nexport const push = true;\nexport const sound = true;\n",
  "src/rules.py": "ok = paid and open\nready = seen and sent\n",
  "src/shape.ts": "draw(Left.arm);\ndraw(Left.leg);\n",
  "src/app.test.ts":
    "test('opens', () => check(oldName));\ntest('blocks strangers', () => refuse());\n",
  "lock.json":
    '{\n  "a": { "version": "1.2.3" },\n  "b": { "version": "7.0.3" },\n  "c": { "version": "9.9.3" }\n}\n',
};
const change = (text) =>
  text
    .replaceAll("oldName", "newName")
    .replaceAll("30", "90")
    .replaceAll("= true", "= false")
    .replaceAll(" and ", " or ")
    .replaceAll("Left", "Right")
    .replaceAll('.3"', '.4"')
    .replace("if (isOwner(user))", "if (!isOwner(user))")
    .replace("test('blocks strangers', () => refuse());\n", "");
const after = Object.fromEntries(
  Object.entries(before).map(([path, text]) => [path, change(text)]),
);
// What has to stay in view while the rename is folded.
const real = [
  "const timeout = 90;",
  "if (!isOwner(user)) {",
  "test('blocks strangers', () => refuse());",
  "wait(90);",
  "retry(90);",
  "pause(90);",
  "export const mail = false;",
  "export const push = false;",
  "ok = paid or open",
  "ready = seen or sent",
  '"a": { "version": "1.2.4" },',
  '"b": { "version": "7.0.4" },',
  '"c": { "version": "9.9.4" }',
];
const missing = (seen, wanted) => wanted.filter((line) => !seen.includes(line));

export function fixture(name) {
  const lines = Array.from({ length: 60000 }, (_, i) =>
    i % 10 ? `keep(${i});` : `legacyCall(item${i});`,
  );
  const changed = lines.map((line, i) =>
    i === 30005 ? "danger();" : line.replace("legacyCall", "modernCall"),
  );
  return repo(
    name,
    ["main", { ...before, "big.ts": lines.join("\n") + "\n" }],
    ["rename", after],
    [
      "plain",
      {
        "src/one.ts":
          "export const one = oldName(1);\nadded();\nexport const uno = oldName(1);\n",
      },
    ],
    ["big", { "big.ts": changed.join("\n") + "\n" }],
  );
}

export async function foldLocal(app) {
  const f = fixture("trails");
  f.git("switch", "-q", "main");
  const go = () =>
    start({ ...app, name: "fold-local", folder: f.root, settings: trusted });
  let s = await go();
  let { page } = s;
  await step("fold: compare two branches", async () => {
    await s.compare(compare, "main", "rename");
    await button(page).waitFor({ timeout: 30000 });
    const seen = await readAll(page);
    assert.deepEqual(
      missing(seen, [...real, "export const two = newName(2);"]),
      [],
    );
    await s.shot("fold-local-open");
  });
  await step(
    "fold: the shortcut folds the rename and says how much",
    async () => {
      await page.keyboard.press("Meta+F7");
      await folded(page);
      assert.deepEqual(await texts(page), [
        "oldName | newName | ×8 | in 5 files, 3 files hidden",
      ]);
      await s.shot("fold-local-folded");
    },
  );
  await step("fold: every other change stays in view", async () => {
    const seen = await readAll(page);
    assert.deepEqual(missing(seen, real), []);
    assert.equal(
      seen.filter(
        (line) => line.includes("newName") || line.includes("oldName"),
      ).length,
      0,
    );
    assert.equal(await rows(page).count(), 1);
    return seen.length + " lines";
  });
  await step("fold: the row lists every line, search opens one", async () => {
    await rows(page).locator(".repeated-edit").click();
    await s.quick.waitFor();
    await s.input.fill("three.ts");
    await until(
      async () => (await s.rows.count()) === 2,
      "two lines in the list",
    );
    await s.shot("fold-local-list");
    await s.rows.last().click();
    await until(
      async () =>
        (await texts(page))[0] ===
        "oldName | newName | ×6 | in 4 files, 2 files hidden",
      "the row counts what is left",
    );
    assert((await headers(page)).some((text) => text.includes("three.ts")));
    await s.shot("fold-local-jump");
  });
  await step("fold: Unfold brings everything back with one click", async () => {
    await rows(page).locator(".repeat-unfold").click();
    await unfolded(page);
    const seen = await readAll(page);
    assert.deepEqual(
      missing(seen, [...real, "export const two = newName(2);"]),
      [],
    );
  });
  await step("fold: the title button folds and unfolds", async () => {
    await button(page).click();
    await folded(page);
    await button(page).click();
    await unfolded(page);
  });
  await step(
    "fold: a second press during the animation cancels it",
    async () => {
      await page.keyboard.press("Meta+F7");
      await page.keyboard.press("Meta+F7");
      await sleep(1200);
      assert.equal(await page.locator(".repeated-motion").count(), 0);
      if (await rows(page).count()) await page.keyboard.press("Meta+F7");
      await unfolded(page);
    },
  );
  await step("fold: the row fits and says everything", async () => {
    await page.keyboard.press("Meta+F7");
    await folded(page);
    const cut = await page.evaluate(() => {
      const bar = document.querySelector(
        ".multi-diff-editor-with-file-list-editor > .repeated-edits",
      );
      const where = bar.querySelector(".where");
      return [
        bar.scrollHeight - bar.clientHeight,
        bar.offsetWidth - bar.clientWidth,
        where.scrollWidth - where.clientWidth,
      ];
    });
    assert.deepEqual(cut, [0, 0, 0]);
    await page.keyboard.press("Meta+F7");
    await unfolded(page);
  });
  await step("fold: Fold All gives each replacement a row", async () => {
    await s.command("Fold All Repeated Edits");
    await folded(page);
    assert.deepEqual(await texts(page), [
      "oldName | newName | ×8 | in 5 files, 3 files hidden",
      "Left | Right | ×2 | in 1 file, 1 file hidden",
    ]);
    assert.deepEqual(missing(await readAll(page), real), []);
    await s.shot("fold-local-all");
    await rows(page).first().locator(".repeat-unfold").click();
    await until(async () => (await rows(page).count()) === 1, "one row left");
    assert.match((await texts(page))[0], /^Left/);
    await rows(page).first().locator(".repeat-unfold").click();
    await unfolded(page);
  });
  await step(
    "fold: keyboard only, from the row to the list and Unfold",
    async () => {
      await page.keyboard.press("Meta+F7");
      await folded(page);
      const focused = () =>
        page.evaluate(
          () => document.activeElement?.getAttribute("aria-label") ?? "",
        );
      assert.match(
        await focused(),
        /^Show 8 replacements of oldName with newName, in 5 files, 3 files hidden/,
      );
      await page.keyboard.press("Enter");
      await s.quick.waitFor();
      await page.keyboard.press("Escape");
      await rows(page).locator(".repeated-edit").focus();
      await page.keyboard.press("Tab");
      assert.match(await focused(), /^Unfold 8/);
      await page.keyboard.press("Enter");
      await unfolded(page);
    },
  );
  await step("fold: Find opens a folded line", async () => {
    await page.keyboard.press("Meta+F7");
    await folded(page);
    await page
      .locator(".multiDiffEntry:visible")
      .filter({ hasText: "app.ts" })
      .first()
      .locator(".editor.modified .view-line")
      .filter({ hasText: "timeout = 90" })
      .first()
      .click();
    await page.keyboard.press("Meta+f");
    await page.locator(".find-widget.visible").first().waitFor();
    await page.keyboard.type("newName(5)", { delay: 40 });
    await page.keyboard.press("Enter");
    await until(
      async () =>
        (await readAll(page)).includes("export const last = newName(5);"),
      "the found line is back",
      8,
    );
    await page.keyboard.press("Escape");
    if (await rows(page).count()) await page.keyboard.press("Meta+F7");
    await unfolded(page);
  });
  await step("fold: nothing to fold", async () => {
    await s.compare(compare, "main", "plain");
    await sleep(2500);
    assert.equal(await button(page).count(), 0);
    await page.keyboard.press("Meta+F7");
    await page.getByText("No repeated edits found.").first().waitFor();
    assert.equal(await rows(page).count(), 0);
    await s.shot("fold-none");
  });
  await step("fold: a file with 60,000 lines and one real change", async () => {
    await s.compare(compare, "main", "big");
    const begin = Date.now();
    await button(page).waitFor({ timeout: 60000 });
    const ready = Date.now();
    await page.keyboard.press("Meta+F7");
    await rows(page).first().waitFor({ timeout: 60000 });
    const done = Date.now();
    await sleep(1200);
    assert.deepEqual(await texts(page), [
      "legacyCall | modernCall | ×6000 | in 1 file",
    ]);
    await s.shot("fold-big");
    // The view goes to the only change that is left.
    assert((await visibleLines(page, ".multiDiffEntry")).includes("danger();"));
    await page.keyboard.press("Meta+F7");
    await unfolded(page);
    await s.command("View: Close All Editors");
    return `ready after ${ready - begin} ms, folded after ${done - ready} ms`;
  });
  await s.close();

  // Changes that aren't committed yet, so that the comparison can be edited.
  for (const [path, text] of Object.entries(after))
    writeFileSync(join(f.root, path), text);
  s = await go();
  ({ page } = s);
  await step(
    "fold: reopen, fold uncommitted changes, edit and undo",
    async () => {
      assert.equal(await rows(page).count(), 0);
      await page.keyboard.press("Control+Shift+g");
      const group = page
        .locator(".scm-view .resource-group")
        .filter({ hasText: "Changes" })
        .first();
      await group.waitFor({ timeout: 30000 });
      await group.hover();
      await group.locator('[aria-label^="Open Changes"]').first().click();
      await page.locator(".multiDiffEntry:visible").first().waitFor();
      await button(page).waitFor({ timeout: 30000 });
      await page.keyboard.press("Meta+F7");
      await folded(page);
      assert.match((await texts(page))[0], /×8 \| in 5 files, 3 files hidden/);
      const line = page
        .locator(".multiDiffEntry:visible .editor.modified .view-line")
        .filter({ hasText: "timeout = 90" })
        .first();
      await line.click();
      await page.keyboard.press("End");
      await page.keyboard.type(" // typed");
      await until(
        async () => /×6 \| in 4 files/.test((await texts(page))[0] ?? ""),
        "the edited file unfolds",
      );
      await s.shot("fold-edit");
      await page.keyboard.press("Meta+s");
      await until(
        () => f.git("diff", "--", "src/app.ts").includes("// typed"),
        "the edit is in the file",
      );
      assert(f.git("diff", "--", "src/app.ts").includes("newName(5)"));
      assert.equal(
        f.git(
          "diff",
          "--stat",
          "rename",
          "--",
          "src/one.ts",
          "src/two.ts",
          "lock.json",
        ),
        "",
      );
    },
  );
  s.save({ "workbench.reduceMotion": "on" });
  await step("fold: reduced motion folds without the animation", async () => {
    await sleep(1000);
    if (await rows(page).count()) await page.keyboard.press("Meta+F7");
    await sleep(500);
    await page.keyboard.press("Meta+F7");
    assert.equal(await page.locator(".repeated-motion").count(), 0);
    await folded(page);
  });
  await s.close();
}

export const range = [
  "c0b608a6e82bf47e202987c918913fd4a6deb748",
  "d3f13f2698e3aad26940115bd40186f5a9879831",
];
let shared;
export const foldRepo = () =>
  (shared ??= publicRepo("vscode", ...range, ["/build/"]));
export async function foldPublic(app) {
  const s = await start({
    ...app,
    name: "fold-public",
    folder: foldRepo(),
    settings: trusted,
  });
  const { page } = s;
  await step("fold: a public change with 161 files", async () => {
    const begin = Date.now();
    await s.compare(compare, "before", "after");
    await button(page).waitFor({ timeout: 90000 });
    const ready = Date.now() - begin;
    await s.shot("fold-public-open");
    await page.keyboard.press("Meta+F7");
    await folded(page);
    const cut = await page.evaluate(() => {
      const where = document.querySelector(".repeated-row .where");
      return where.scrollWidth - where.clientWidth;
    });
    assert.equal(cut, 0);
    await s.shot("fold-public-folded");
    return `${ready} ms until ready. ${(await texts(page))[0]}`;
  });
  for (const [name, theme] of Object.entries(themes))
    await step("fold: " + name + " theme", async () => {
      s.save({ "workbench.colorTheme": theme });
      await sleep(1500);
      await s.shot("fold-" + name);
      await rows(page).locator(".repeated-edit").click();
      await s.quick.waitFor();
      await sleep(500);
      await s.shot("fold-" + name + "-list");
      await page.keyboard.press("Escape");
    });
  await step("fold: Fold All on the public change", async () => {
    await s.command("Fold All Repeated Edits");
    await sleep(1500);
    await s.shot("fold-public-all");
    return (await texts(page)).slice(0, 12).join(" ; ");
  });
  await s.close();
}

export async function foldSmoke(app, name) {
  const f = fixture(name);
  const s = await start({ ...app, name, folder: f.root, settings: trusted });
  const { page } = s;
  await step("fold works (" + name + ")", async () => {
    await s.compare(compare, "main", "rename");
    await button(page).waitFor({ timeout: 30000 });
    await page.keyboard.press("Meta+F7");
    await folded(page);
    assert.deepEqual(await texts(page), [
      "oldName | newName | ×8 | in 5 files, 3 files hidden",
    ]);
    await s.shot(name);
    await page.keyboard.press("Meta+F7");
    await unfolded(page);
  });
  await s.close();
}
