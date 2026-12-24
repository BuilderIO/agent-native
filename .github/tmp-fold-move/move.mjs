import assert from "node:assert/strict";

import { compare as foldCompare } from "./fold.mjs";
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

export const compare = "Git: Compare Two Revisions for Moves";
const trusted = { "security.workspace.trust.enabled": false };
const button = (page) =>
  page
    .locator('.editor-actions [aria-label*="Watch Code Move"]:visible')
    .first();
const flight = (page) => page.locator(".code-move-motion");
const rows = (page) => page.locator(".code-move-row:visible");
const names = async (page) =>
  (
    await rows(page).evaluateAll((all) => all.map((r) => r.textContent.trim()))
  ).sort();
async function landed(page) {
  await rows(page).first().waitFor({ timeout: 30000 });
  await until(async () => !(await flight(page).count()), "the animation ends");
  await sleep(500);
}
const back = (page) =>
  until(async () => !(await rows(page).count()), "every line is back").then(
    () => sleep(500),
  );

const price = [
  "export function total(items: Item[]) {",
  "\tconst prices = items.map(item => item.price);",
  "\tconst sum = prices.reduce((a, b) => a + b, 0);",
  "\tif (sum > limit) {",
  "\t\tthrow new Error('Too expensive');",
  "\t}",
  "\tconst shipping = sum > 50 ? 0 : 4;",
  "\treturn sum + shipping;",
  "}",
];
const edited = price.map((line) => line.replace("sum > limit", "sum >= limit"));
const label = [
  "export function label(order: Order) {",
  "\tconst city = order.address.city;",
  "\treturn order.name + ', ' + city;",
  "}",
];
const copied = [
  "export function stamp(date: Date) {",
  "\tconst year = date.getFullYear();",
  "\treturn 'Printed in ' + year;",
  "}",
];
const nested = [
  "export function weigh(box: Box) {",
  "\tconst grams = box.items.length * 20;",
  "\treturn grams + box.weight;",
  "}",
];
const text = (...parts) => parts.flat().join("\n") + "\n";
export function fixture(name) {
  const filler = (from, count) =>
    Array.from(
      { length: count },
      (_, i) => `row(${from + i}, 'value ${(from + i) * 7}');`,
    );
  const start = {
    "src/shop.ts": text(
      "// Shop",
      price,
      "keep();",
      label,
      "// middle",
      copied,
      "// next",
      nested,
      "// end",
    ),
    "src/price.ts": text("// Prices"),
    "src/label.ts": text("// Labels"),
    "src/other.ts": text("// Other"),
  };
  return repo(
    name,
    [
      "main",
      {
        ...start,
        "big/a.txt": text(filler(0, 60000)),
        "big/b.txt": text("end"),
        "long/a.txt": text(filler(0, 12100)),
        "long/b.txt": text("end"),
      },
    ],
    [
      "moved",
      {
        "src/shop.ts": text(
          "// Shop",
          "keep();",
          "// middle",
          "// next",
          "// end",
        ),
        "src/price.ts": text("// Prices", edited),
        "src/label.ts": text("// Labels", label),
        "src/other.ts": text(
          "// Other",
          copied,
          "// and again",
          copied,
          nested.map((line) => "\t" + line),
        ),
      },
    ],
    ["plain", { "src/label.ts": text("// Labels", "added();") }],
    [
      "long",
      {
        "long/a.txt": text(filler(0, 100)),
        "long/b.txt": text(filler(100, 12000), "end"),
      },
    ],
    [
      "big",
      {
        "big/a.txt": text(filler(0, 100)),
        "big/b.txt": text(filler(100, 59900), "end"),
      },
    ],
  );
}

export async function moveLocal(app) {
  const f = fixture("shop");
  f.git("switch", "-q", "main");
  const go = () =>
    start({ ...app, name: "move-local", folder: f.root, settings: trusted });
  let s = await go();
  let { page } = s;
  await step("move: compare two branches", async () => {
    await s.compare(compare, "main", "moved");
    await button(page).waitFor({ timeout: 30000 });
    await s.shot("move-local-open");
  });
  await step(
    "move: the shortcut plays the move and folds every move",
    async () => {
      await page.keyboard.press("Alt+F7");
      await flight(page).waitFor();
      await sleep(1300);
      await s.shot("move-local-flight");
      await landed(page);
      await s.shot("move-local-folded");
      return (await names(page)).join(" | ");
    },
  );
  await step(
    "move: the edited line, the copy and the indented code stay in view",
    async () => {
      const seen = await readAll(page);
      for (const line of [
        "if (sum > limit) {",
        "if (sum >= limit) {",
        copied[1].trim(),
        nested[1].trim(),
      ])
        assert(seen.includes(line), "Not in view: " + line);
      for (const line of [price[1], label[1]])
        assert(!seen.includes(line.trim()), "Still in view: " + line);
      const all = await names(page);
      assert(
        all.some((name) =>
          /Moved from shop\.ts, 8 lines.*1 edit stays visible/.test(name),
        ),
        all.join(" | "),
      );
      assert(
        all.some((name) => /Moved from shop\.ts, 4 lines$/.test(name)),
        all.join(" | "),
      );
      assert(
        all.some((name) => /Moved to price\.ts, 8 lines/.test(name)),
        all.join(" | "),
      );
    },
  );
  await step("move: the file name goes to the other end", async () => {
    const name = rows(page)
      .filter({ hasText: "Moved to label.ts" })
      .getByText("Moved to label.ts")
      .first();
    // Rows below the window aren't drawn yet.
    for (let i = 0; i < 20; i++) {
      if ((await name.count()) && (await name.boundingBox()).y < 700) break;
      await page.mouse.wheel(0, 120);
      await sleep(200);
    }
    await name.click();
    await sleep(900);
    await s.shot("move-local-jump");
    assert(!(await names(page)).some((name) => name.includes("label.ts, 4")));
    assert((await readAll(page)).includes(label[1].trim()));
  });
  await step(
    "move: the arrow shows the lines, the shortcut brings back the rest",
    async () => {
      await rows(page)
        .filter({ hasText: "Moved from shop.ts, 8" })
        .locator(".action-label.codicon")
        .first()
        .click();
      await sleep(600);
      assert((await readAll(page)).includes(price[1].trim()));
      if (await rows(page).count()) await page.keyboard.press("Alt+F7");
      await back(page);
    },
  );
  await step(
    "move: side by side first, Escape returns, Space plays",
    async () => {
      await s.command("Show Moved Code Side by Side");
      await flight(page).waitFor();
      await sleep(700);
      await s.shot("move-local-pair");
      await page.keyboard.press("Escape");
      await until(
        async () => !(await flight(page).count()),
        "the preview closes",
      );
      await back(page);
      await s.command("Show Moved Code Side by Side");
      await flight(page).waitFor();
      await sleep(400);
      await page.keyboard.press("Space");
      await landed(page);
    },
  );
  await step("move: the title button brings the lines back", async () => {
    await button(page).click();
    await back(page);
  });
  await step("move: Find shows a folded line", async () => {
    await page.keyboard.press("Alt+F7");
    await landed(page);
    await page
      .locator(".multiDiffEntry:visible")
      .filter({ hasText: "price.ts" })
      .locator(".editor.modified .view-line")
      .first()
      .click();
    await page.keyboard.press("Meta+f");
    await page.locator(".find-widget.visible").first().waitFor();
    await page.keyboard.type("prices.reduce", { delay: 40 });
    await page.keyboard.press("Enter");
    await until(
      async () => !(await names(page)).some((name) => name.includes("8 lines")),
      "the found lines are back",
    );
    await page.keyboard.press("Escape");
    if (await rows(page).count()) await page.keyboard.press("Alt+F7");
    await back(page);
  });
  await step("move: nothing moved", async () => {
    await s.compare(compare, "main", "plain");
    await sleep(2500);
    assert.equal(await button(page).count(), 0);
    await page.keyboard.press("Alt+F7");
    await page.getByText("No unique code moves found.").first().waitFor();
    await s.shot("move-none");
  });
  s.save({ "diffEditor.renderSideBySide": true });
  await sleep(1000);
  await step("move: 12,000 lines between two files", async () => {
    const begin = Date.now();
    await s.compare(compare, "main", "long");
    // How busy the window is, in case the button takes long.
    const load = await page.evaluate(
      () =>
        new Promise((done) => {
          const n = { frames: 0, idle: 0 };
          const frame = () => (n.frames++, requestAnimationFrame(frame));
          const idle = () => (n.idle++, requestIdleCallback(idle));
          frame();
          idle();
          setTimeout(() => done(JSON.stringify(n)), 10000);
        }),
    );
    console.log("window for 10 s", load);
    await button(page)
      .waitFor({ timeout: 30000 })
      .catch(async () => {
        await page.keyboard.press("Alt+F7");
        await sleep(400);
        await s.shot("move-long-asked");
        await button(page).waitFor({ timeout: 30000 });
      });
    const ready = Date.now() - begin;
    await page.keyboard.press("Alt+F7");
    await flight(page).waitFor({ timeout: 30000 });
    await landed(page);
    await s.shot("move-big");
    assert((await names(page)).some((name) => /12,?000 lines/.test(name)));
    await page.keyboard.press("Alt+F7");
    await back(page);
    return `ready after ${ready} ms.`;
  });
  await step("move: says when files are too large to compare", async () => {
    await s.compare(compare, "main", "big");
    const text = page.getByText("too large to verify moves").first();
    await until(
      async () => {
        await page.keyboard.press("Alt+F7");
        await sleep(900);
        return text.isVisible();
      },
      "the message",
      60,
    );
    assert.equal(await rows(page).count(), 0);
    await s.shot("move-too-large");
  });
  await s.close();

  f.git("switch", "-q", "main");
  f.git("checkout", "-q", "moved", "--", "src");
  f.git("reset", "-q");
  s = await go();
  ({ page } = s);
  await step("move: reopen, follow uncommitted code, edit it", async () => {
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
    await page.keyboard.press("Alt+F7");
    await landed(page);
    const line = page
      .locator(".multiDiffEntry:visible .editor.modified .view-line")
      .filter({ hasText: "sum >=" })
      .first();
    await line.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" // typed");
    await back(page);
    await page.keyboard.press("Meta+s");
    await until(
      () => f.git("diff", "moved", "--", "src/price.ts").includes("// typed"),
      "the edit is in the file",
    );
    assert.equal(
      f.git("diff", "--stat", "moved", "--", "src/shop.ts", "src/label.ts"),
      "",
    );
  });
  s.save({ "workbench.reduceMotion": "on" });
  await step("move: reduced motion folds without the animation", async () => {
    await sleep(1500);
    await button(page).waitFor();
    await page.keyboard.press("Alt+F7");
    await rows(page).first().waitFor();
    assert.equal(await flight(page).count(), 0);
  });
  await s.close();
}

/** How long the same large comparison takes to show its first line. Run with and without the mod. */
export async function firstLine(app, name) {
  const f = fixture(name);
  for (const side of [true, false]) {
    const s = await start({
      ...app,
      name: name + (side ? "-side" : "-inline"),
      folder: f.root,
      settings: { ...trusted, "diffEditor.renderSideBySide": side },
    });
    await step(
      `large comparison, ${side ? "side by side" : "inline"} (${name})`,
      async () => {
        const begin = Date.now();
        // This command comes with the other mod, so it is there both times.
        await s.compare(foldCompare, "main", "big");
        for (;;) {
          const lines = await visibleLines(s.page, ".multiDiffEntry");
          const ms = Date.now() - begin;
          if (lines.length || ms > 60000) {
            await sleep(30000);
            const later = await visibleLines(s.page, ".multiDiffEntry");
            await s.shot(`${name}-${side ? "side" : "inline"}`);
            return `${lines.length} lines after ${ms} ms, ${later.length} lines 30 s later`;
          }
          await sleep(500);
        }
      },
    );
    await s.close();
  }
}

let shared;
export const moveRepo = () =>
  (shared ??= publicRepo(
    "sessions",
    "ada6de9f32b2b7a6146224b023cbaf4b6977f46b",
    "bfd4e6ed02bca344af344d8cab49826acb199d8b",
    ["/src/vs/sessions/"],
  ));
export async function movePublic(app) {
  const s = await start({
    ...app,
    name: "move-public",
    folder: moveRepo(),
    settings: trusted,
  });
  const { page } = s;
  await step("move: a class of 271 lines in a public repository", async () => {
    const begin = Date.now();
    await s.compare(compare, "before", "after");
    await button(page).waitFor({ timeout: 90000 });
    const ready = Date.now() - begin;
    await s.shot("move-public-open");
    await page.keyboard.press("Alt+F7");
    await flight(page).waitFor();
    await sleep(1200);
    await s.shot("move-public-flight");
    await landed(page);
    await s.shot("move-public-folded");
    return `${ready} ms until ready. ${(await names(page)).join(" | ")}`;
  });
  for (const [name, theme] of Object.entries(themes))
    await step("move: " + name + " theme", async () => {
      s.save({ "workbench.colorTheme": theme });
      await sleep(1500);
      if (!(await rows(page).count())) {
        await page.keyboard.press("Alt+F7");
        await landed(page);
      }
      await s.shot("move-" + name);
      await page.keyboard.press("Alt+F7");
      await back(page);
      await s.command("Show Moved Code Side by Side");
      await flight(page).waitFor();
      await sleep(700);
      await s.shot("move-" + name + "-pair");
      await page.keyboard.press("Escape");
      await back(page);
    });
  await s.close();
}

/** Also folds a rename in the same comparison when both mods are there. */
export async function moveSmoke(app, name) {
  const f = fixture(name);
  const s = await start({ ...app, name, folder: f.root, settings: trusted });
  const { page } = s;
  await step("move works (" + name + ")", async () => {
    await s.compare(compare, "main", "moved");
    await button(page).waitFor({ timeout: 30000 });
    await page.keyboard.press("Alt+F7");
    await landed(page);
    assert(
      (await names(page)).some((text) =>
        text.includes("Moved from shop.ts, 8 lines"),
      ),
    );
    await s.shot(name);
    await page.keyboard.press("Alt+F7");
    await back(page);
  });
  await s.close();
}

export async function together(app) {
  const names_ = Array.from(
    { length: 5 },
    (_, i) => `const n${i} = oldName(${i});`,
  );
  const f = repo(
    "together",
    [
      "main",
      {
        "a.ts": text("// a", price, "// b"),
        "b.ts": text("// c"),
        "c.ts": text(names_),
      },
    ],
    [
      "both",
      {
        "a.ts": text("// a", "// b"),
        "b.ts": text("// c", price),
        "c.ts": text(names_).replaceAll("oldName", "newName"),
      },
    ],
  );
  const s = await start({
    ...app,
    name: "together",
    folder: f.root,
    settings: trusted,
  });
  const { page } = s;
  const fold = page.locator(
    ".multi-diff-editor-with-file-list-editor > .repeated-edits .repeated-row",
  );
  for (const [first, second] of [
    ["Meta+F7", "Alt+F7"],
    ["Alt+F7", "Meta+F7"],
  ])
    await step("both on one comparison, " + first + " first", async () => {
      await s.compare(compare, "main", "both");
      await button(page).waitFor({ timeout: 30000 });
      await sleep(1000);
      for (const key of [first, second]) {
        await page.keyboard.press(key);
        await sleep(4500);
      }
      await s.shot("together-" + first.replace("+", "-"));
      assert.equal(await fold.count(), 1);
      assert.equal(
        await rows(page).count(),
        2,
        (await names(page)).join(" | "),
      );
      for (const key of [first, second]) {
        await page.keyboard.press(key);
        await sleep(1500);
      }
      const seen = await readAll(page);
      for (const line of [price[1].trim(), "const n3 = newName(3);"])
        assert(seen.includes(line), "Not back: " + line);
      assert.equal((await fold.count()) + (await rows(page).count()), 0);
    });
  await s.close();
}
