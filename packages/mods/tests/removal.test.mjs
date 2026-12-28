// Removing or updating a mod touches only the mod's own lines. When it isn't clear which
// ones those are, nothing changes. This runs Desktop's own composer and transaction.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { carryAdapted, createModComposer } from "../desktop/AdaptedMods.ts";
import { createTransaction } from "../desktop/transaction.ts";

async function editor(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), "mods-removal-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (args, input) =>
    new Promise((resolve, reject) => {
      const child = execFile(
        "git",
        ["-c", "core.hooksPath=/dev/null", ...args],
        {
          cwd,
          encoding: "utf8",
          maxBuffer: 8 * 1024 * 1024,
          env: {
            PATH: process.env.PATH,
            GIT_CONFIG_GLOBAL: "/dev/null",
            GIT_CONFIG_NOSYSTEM: "1",
          },
        },
        (error, stdout, stderr) =>
          error ? reject(new Error(stderr || error.message)) : resolve(stdout),
      );
      child.stdin.on("error", () => {});
      child.stdin.end(input ?? "");
    });
  const save = async (all) => {
    for (const [path, text] of Object.entries(all))
      writeFileSync(join(cwd, path), text);
    await git(["add", "--all"]);
    return tree();
  };
  const tree = async () => (await git(["write-tree"])).trim();
  await git(["init", "-q"]);
  const base = await save(files);
  const conflict = ({ message, cause, unclearPlace }) =>
    Object.assign(new Error(message, { cause }), { unclearPlace });
  const blocked = (kind, options) => new Error(`blocked: ${kind}`, options);
  const { composeEditorChange } = createModComposer({
    reviewedBlock: blocked,
    conflict,
    extractPatchFiles: () => undefined,
  });
  const commit = createTransaction({
    blocked,
    conflict,
    changed: conflict,
    failure: (_kind, message, options) => new Error(message, options),
  });
  // Other hosts run the transaction without the composer.
  const run = async (
    state,
    operation,
    mod,
    { adapted, composed = true, installed } = {},
  ) => {
    let live = state.saved?.tree ?? base;
    let next = state;
    const repo = {
      indexed: git,
      tree,
      patch: (from, to) =>
        git(["diff", "--no-renames", "--full-index", from, to]),
      snapshot: async () => live,
      savedTree: async (saved) => saved?.tree ?? base,
      assertClean: async () => live,
      replace: async (_from, to) => {
        live = to;
      },
    };
    const wanted = {
      operation,
      patches: [mod],
      installed,
      signal: new AbortController().signal,
    };
    const { change, mods } = composed
      ? await composeEditorChange(
          repo,
          base,
          live,
          state.saved?.mods ?? [],
          wanted,
          adapted,
        )
      : { change: wanted, mods: [] };
    await commit(state, repo, change, {
      build: async (built) => ({ tree: built, mods }),
      verify: async () => {},
      publish: async (_previous, published) => {
        next = published;
      },
      retire: async () => {},
    });
    return next;
  };
  return {
    base,
    indexed: git,
    run,
    save,
    // The person edits the installed app.
    async edit(state, changes) {
      const next = await save({ ...files, ...changes });
      const repo = {
        indexed: git,
        tree,
        patch: (from, to) =>
          git(["diff", "--no-renames", "--full-index", from, to]),
      };
      const mods = await carryAdapted(
        state.saved.mods,
        repo,
        next,
        state.saved.tree,
      );
      return { saved: { tree: next, mods } };
    },
    undo: (state) =>
      run(state, "undo", { id: "zoom", name: "Zoom", patch: "" }),
    treeOf: (state) => state.saved?.tree ?? base,
    read: (state) => git(["show", `${state.saved?.tree ?? base}:a.ts`]),
    async patch(from, to) {
      const trees = [await save({ "a.ts": from }), await save({ "a.ts": to })];
      return git(["diff", ...trees]);
    },
  };
}

const lines = (count, name) =>
  Array.from({ length: count }, (_, i) => `${name} ${i};\n`).join("");
const list = (name, items) =>
  `function ${name}() {\n  start();\n  show([\n${items.map((item) => `    ${item},\n`).join("")}  ]);\n}\n`;
const method = (name, items) =>
  list(name, items)
    .replace("function ", "")
    .replace(/^(?=.)/gm, "  ");

const items = ["a", "b", "c", "d", "e", "f", "g"];
const added = items.toSpliced(4, 0, "zoom");
const updated = items.toSpliced(4, 0, "zoom", "fit");
const functions = (first, last = "") =>
  lines(5, "top") + first + lines(30, "middle") + last;
const methods = (first, last = "") =>
  "class Menu {\n" +
  method("start", ["one"]) +
  first +
  Array.from({ length: 6 }, (_, i) => method("other" + i, ["two"])).join("") +
  last +
  "}\n";

// Other ways to write the start of a block, each with the name on another line.
const layouts = {
  method: [methods, method],
  "function with a long signature": [
    functions,
    (name, now) =>
      list(name, now).replace("() {", "(\n  first,\n  second,\n) {"),
  ],
  "function with its bracket below": [
    functions,
    (name, now) => list(name, now).replace("() {", "()\n// Opens it.\n{"),
  ],
  "entry of a list": [
    (first, last = "") =>
      `menus = [\n${first}${lines(30, "  other")}${last}];\n`,
    (name, now) =>
      `  {\n    id: "${name}",\n    items: [\n${now.map((item) => `      ${item},\n`).join("")}    ],\n  },\n`,
  ],
};

for (const composed of [true, false])
  describe(composed ? "Composed" : "Direct", { concurrency: 4 }, () => {
    const setUp = async (t, file = functions, one = list) => {
      return start(
        t,
        [items, added, updated].map((now) => file(one("menu", now))),
      );
    };
    const start = async (t, [original, ...texts]) => {
      const app = await editor(t, { "a.ts": original });
      const patches = [
        await app.patch(original, texts[0]),
        await app.patch(original, texts[1]),
      ];
      const mod = { id: "zoom", name: "Zoom", patch: patches[0] };
      const installed = await app.run({}, "install", mod, { composed });
      assert.equal(await app.read(installed), texts[0]);
      return {
        ...app,
        original,
        texts,
        installed,
        // The person's version with the mod gone, updated or unchanged.
        change: (state, operation) =>
          app.run(
            state,
            operation,
            operation === "remove"
              ? mod
              : { ...mod, replacement: { id: "zoom", patch: patches[1] } },
            { composed },
          ),
      };
    };

    it("A mod comes off a file nobody changed", async (t) => {
      const { base, treeOf, change, installed } = await setUp(t);
      assert.equal(treeOf(await change(installed, "remove")), base);
    });

    it("A mod updates in a file nobody changed", async (t) => {
      const { read, texts, change, installed } = await setUp(t);
      assert.equal(await read(await change(installed, "update")), texts[1]);
    });

    it("A person's edits elsewhere in the file stay", async (t) => {
      const { edit, read, original, texts, change, installed } = await setUp(t);
      const mine = (text) =>
        "import mine;\n" +
        text.replace("middle 9;\n", "middle 9;\n" + list("mine", ["x"])) +
        list("more", items);
      const state = await edit(installed, { "a.ts": mine(texts[0]) });
      assert.equal(await read(await change(state, "remove")), mine(original));
      assert.equal(await read(await change(state, "update")), mine(texts[1]));
    });

    it("Imports and whole blocks of a mod stay clear beside a person's own", async (t) => {
      const text = (imports, zoom, now) =>
        `${lines(5, "// Notes")}import a from "a";\n${imports}\n${list("menu", now)}\n${zoom}${list("last", items)}`;
      const mod = 'import zoom from "zoom";\n';
      const texts = [
        text("", "", items),
        text(mod, list("zoomIn", ["x"]) + "\n", added),
        text(mod, list("zoomIn", ["x", "y"]) + "\n", updated),
      ];
      const { edit, read, change, installed } = await start(t, texts);
      const mine = (now) =>
        'import mine from "mine";\n' + now + list("mine", ["z"]);
      const state = await edit(installed, { "a.ts": mine(texts[1]) });
      assert.equal(await read(await change(state, "remove")), mine(texts[0]));
      assert.equal(await read(await change(state, "update")), mine(texts[2]));
    });

    it("A removed or updated mod can be put back", async (t) => {
      const { edit, read, undo, change, installed, texts } = await setUp(t);
      const mine = texts[0] + list("mine", ["x"]);
      const state = await edit(installed, { "a.ts": mine });
      for (const operation of ["remove", "update"])
        assert.equal(
          await read(await undo(await change(state, operation))),
          mine,
        );
    });

    const unclear = {
      "a copy of the same lines": functions(
        list("mine", added),
        list("menu", added),
      ),
      "a copy, and edits around the mod's lines": functions(
        list("mine", added),
        list("menu", ["a", "b", "c", "dd", "zoom", "ee", "f", "g"]),
      ),
      "one match left, in another function": functions(
        list("mine", added),
        list("menu", ["a", "zoom2", "g"]),
      ),
    };
    const refuses = async (
      t,
      texts,
      text,
      operation,
      message = /It's unclear which lines Zoom added.*so nothing was changed\. Ask in a chat/,
    ) => {
      const { edit, read, change, installed } = await start(t, texts);
      const state = await edit(installed, { "a.ts": text });
      await assert.rejects(change(state, operation), (error) => {
        assert.match(error.message, message);
        if (/nothing was changed/.test(error.message))
          assert.equal(error.unclearPlace, true);
        return true;
      });
      assert.equal(await read(state), text);
    };
    const versions = (text) => [items, added, updated].map((now) => text(now));

    // The new version also changes a second function.
    it("Nothing changes when an update's new edit has an unclear place", async (t) => {
      const text = (now, second, after = "") =>
        functions(list("menu", now) + list("second", second), after);
      const newer = items.with(3, "newD");
      const mine =
        functions(list("menu", added) + list("mine", items)) +
        list("second", ["a", "d2", "g"]);
      await refuses(
        t,
        [text(items, items), text(added, items), text(updated, newer)],
        mine,
        "update",
      );
    });

    const flat = (text) => text.replace(/^ +/gm, "");
    for (const operation of ["remove", "update"]) {
      for (const [name, text] of Object.entries(unclear))
        it(`Nothing changes on ${operation} with ${name}`, async (t) => {
          const { edit, read, change, installed } = await setUp(t);
          const state = await edit(installed, { "a.ts": text });
          await assert.rejects(change(state, operation), {
            message:
              /It's unclear which lines Zoom added.*so nothing was changed\. Ask in a chat/,
            unclearPlace: true,
          });
          assert.equal(await read(state), text);
        });

      it(`Nothing changes on ${operation} with entries told apart by a later line`, async (t) => {
        const entry = (id, now) =>
          `    {\n      "type": "menu",\n      "id": "${id}",\n      "items": [\n${now.map((item) => `        "${item}",\n`).join("")}      ]\n    },\n`;
        const text = (first, last = "") =>
          `{\n  "menus": [\n${first}${lines(30, "    other")}${last}  ]\n}\n`;
        await refuses(
          t,
          versions((now) => text(entry("menu", now))),
          text(entry("mine", added), entry("menu", ["a", "zoom2", "g"])),
          operation,
        );
      });

      it(`Nothing changes on ${operation} with the same call twice in a function`, async (t) => {
        const show = (now) =>
          `  show([\n${now.map((item) => `    ${item},\n`).join("")}  ]);\n`;
        const text = (first, last = "") =>
          `function menu() {\n${first}${lines(30, "  other")}${last}}\n`;
        await refuses(
          t,
          versions((now) => text(show(now))),
          text(show(added), show(added.with(4, "zoom2"))),
          operation,
        );
      });

      const indent = (text) => text.replace(/^(?=.)/gm, "    ");
      const edited = list("menu", ["a", "zoom2", "g"]);
      for (const [name, copy] of Object.entries({
        "a comment": `/*\n${list("menu", added)}*/\n`,
        "a text": `const example = \`\n${list("menu", added)}\`;\n`,
        "a text in a function": `function help() {\n  return \`\n${list("menu", added)}\`;\n}\n`,
        "another function": `function outer() {\n${indent(list("menu", added))}}\n`,
        "a callback": `export const view = (\n  <Menu\n    open={() => {\n${indent(list("menu", added))}    }}\n  />\n);\n`,
      }))
        for (const [place, text] of Object.entries({
          "with the original edited": functions(copy, edited),
          "with the original unchanged": functions(
            copy,
            list("menu", added) + "// Mine\n",
          ),
        }))
          it(`Nothing changes on ${operation} with a copy in ${name}, ${place}`, async (t) => {
            await refuses(
              t,
              versions((now) => functions(list("menu", now))),
              text,
              operation,
              // Git itself can also find no place for the change.
              /nothing was changed|conflicts with|stale-revision/,
            );
          });

      it(`Nothing changes on ${operation} with a commented-out copy when the original was edited`, async (t) => {
        const commented = list("menu", added).replace(/^(?=.)/gm, "// ");
        await refuses(
          t,
          versions((now) => functions(list("menu", now))),
          functions(commented, edited),
          operation,
          /nothing was changed|conflicts with|stale-revision/,
        );
      });

      it(`A one-line statement is clear on ${operation}, unless its neighbours repeat`, async (t) => {
        const title = (name) => `export const title = "${name}";\n`;
        const text = (name, mine = "") =>
          functions(title(name) + "export const other = 1;\n", mine);
        const texts = ["Stock", "Zoom", "Fit"].map((name) => text(name));
        const { edit, read, change, installed } = await start(t, texts);
        const mine = list("mine", ["x"]);
        const state = await edit(installed, { "a.ts": text("Zoom", mine) });
        assert.equal(
          await read(await change(state, operation)),
          text(operation === "remove" ? "Stock" : "Fit", mine),
        );
        await refuses(
          t,
          texts,
          text("Zoom", title("Zoom") + "export const other = 1;\n"),
          operation,
        );
      });

      const page = (name, now) =>
        `# ${name}\n\n${now.map((item) => `- ${item}\n`).join("")}\n`;
      const section = (name, now) =>
        `<section id="${name}">\n<ul>\n${now.map((item) => `<li>${item}</li>\n`).join("")}</ul>\n</section>\n`;
      for (const [name, one] of Object.entries({
        "without indentation": (id, now) => flat(list(id, now)),
        "of Markdown": page,
        "of HTML": section,
      }))
        it(`Nothing changes on ${operation} in an edited file ${name}`, async (t) => {
          await refuses(
            t,
            versions((now) => functions(one("menu", now))),
            functions(one("mine", added), one("menu", ["a", "zoom2", "g"])),
            operation,
          );
        });

      for (const [name, [file, one]] of Object.entries(layouts))
        it(`Nothing changes on ${operation} with one match left, in another ${name}`, async (t) => {
          const { edit, read, change, installed } = await setUp(t, file, one);
          const text = file(one("mine", added), one("menu", ["a", "zoom2"]));
          const state = await edit(installed, { "a.ts": text });
          await assert.rejects(change(state, operation), /nothing was changed/);
          assert.equal(await read(state), text);
        });
    }
  });

it("A mod an agent placed elsewhere comes off after more edits", async (t) => {
  const original = functions(list("menu", items));
  const { run, edit, read, patch } = await editor(t, { "a.ts": original });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await patch(original, functions(list("menu", added))),
  };
  const mine = (now) => functions(list("menu", ["x"]), list("mine", now));
  const before = {
    saved: { tree: "", mods: [] },
  };
  const start = await edit(before, { "a.ts": mine(items) });
  const adapted = { id: "zoom", patch: await patch(mine(items), mine(added)) };
  let state = await run(start, "install", mod, { adapted });
  assert.equal(await read(state), mine(added));
  const legacy = structuredClone(state);
  delete legacy.saved.mods[0].removal;
  assert.equal(await read(await run(legacy, "remove", mod)), mine(items));
  state = await edit(state, { "a.ts": "import mine;\n" + mine(added) });
  state = await run(state, "remove", mod);
  assert.equal(await read(state), "import mine;\n" + mine(items));
});

it("A draft can move a whole function but cannot substitute a commented copy", async (t) => {
  const { changesBetween, doesOnly } = await import("../desktop/place.ts");
  const original = list("menu", items);
  const modified = list("menu", added);
  const { base, save, indexed } = await editor(t, { "a.ts": original });
  const tree = (text) => save({ "a.ts": text });
  const repo = { indexed };
  const changes = await changesBetween(repo, base, await tree(modified));
  for (const [wrap, expected] of [
    [(text) => text + list("menu", ["mine"]), false],
    [
      (text) =>
        "if (ok) /`/.test(value);\nconst example = `\n" +
        text +
        "`;\n" +
        list("menu", ["edited"]),
      false,
    ],
    [(text) => "// moved\n" + text, true],
    [(text) => "/*\n" + text + "*/\n" + list("menu", ["mine"]), false],
    [(text) => text + "/*\n" + original + "*/\n", false],
    [(text) => text + "function other() {\n" + original + "}\n", false],
  ]) {
    assert.equal(
      await doesOnly(
        repo,
        await tree(wrap(original)),
        await tree(wrap(modified)),
        changes,
      ),
      expected,
    );
  }
});

it("Remove keeps both comment marks around the only copy and all personal lines", async (t) => {
  const body = (values) => list("menu", values);
  const text = (values) => functions(body(values));
  const commented = (values) => functions("/*\n" + body(values) + "*/\n");
  const fixture = await editor(t, { "a.ts": text(items) });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await fixture.patch(text(items), text(added)),
  };
  const installed = await fixture.run({}, "install", mod);
  const edited = await fixture.edit(installed, { "a.ts": commented(added) });
  const result = await fixture.run(edited, "remove", mod);
  assert.equal(await fixture.read(result), commented(items));
});

it("Update keeps earlier edits and requires an agent for an old draft receipt", async (t) => {
  const text = (values) => functions(list("menu", values));
  const mine = "const personal = true;\n";
  const fixture = await editor(t, { "a.ts": text(items) });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await fixture.patch(text(items), text(added)),
  };
  const state = await fixture.run({}, "install", mod, {
    adapted: {
      ...mod,
      patch: await fixture.patch(text(items), text(added) + mine),
      draftPatch: await fixture.patch(text(items) + mine, text(added) + mine),
    },
  });
  const update = {
    ...mod,
    replacement: {
      id: mod.id,
      patch: await fixture.patch(text(items), text(updated)),
    },
  };
  const legacy = structuredClone(state);
  delete legacy.saved.mods[0].draftRemoval;
  delete legacy.saved.mods[0].removal;
  assert.equal(
    await fixture.read(await fixture.run(legacy, "remove", mod)),
    text(items),
  );
  await assert.rejects(fixture.run(legacy, "update", update), {
    unclearPlace: true,
  });
  const assisted = await fixture.run(legacy, "update", update, {
    adapted: {
      id: mod.id,
      patch: await fixture.patch(text(added) + mine, text(updated) + mine),
    },
  });
  assert.equal(await fixture.read(assisted), text(updated) + mine);
  assert.equal(
    await fixture.read(
      await fixture.run(assisted, "remove", { ...mod, ...update.replacement }),
    ),
    text(items) + mine,
  );
  const next = await fixture.run(state, "update", update);
  assert.equal(await fixture.read(next), text(updated) + mine);
  const removed = await fixture.run(next, "remove", {
    ...mod,
    ...update.replacement,
  });
  assert.equal(await fixture.read(removed), text(items) + mine);
});

it("compares the enclosing lines and their original counts in any text", async (t) => {
  const { changesBetween, doesOnly } = await import("../desktop/place.ts");
  const fixture = await editor(t, {});
  const cases = [
    ["a.css", ".menu {"],
    ["a.scss", ".menu {"],
    ["a.ts", "export interface Menu {"],
    ["a.ts", "abstract class Menu {"],
    ["a.ts", 'register("menu", () => {'],
    ["a.rs", "impl Menu {"],
    ["a.rs", "pub(crate) fn menu() {"],
    ["a.swift", "func menu() {"],
    ["a.kt", "fun menu() {"],
    ["a.go", "func menu() {"],
    ["a.tsx", "function menu() {"],
    ["a.json", '  "menu": {'],
  ];
  for (const [path, header] of cases) {
    const block = (line, end = "end") =>
      [
        header,
        "    one",
        "    two",
        line,
        "    three",
        "    " + end,
        "}",
        "",
      ].join("\n");
    const old = block("    old");
    const next = block("    new");
    const other = block("    other");
    const personal =
      header.slice(0, header.length - header.trimStart().length) +
      "<a>Don't</a> / 2 <br />\n";
    const tree = (text) => fixture.save({ [path]: text });
    const changes = await changesBetween(
      fixture,
      await tree(old + other),
      await tree(next + other),
    );
    for (const [wrap, expected] of [
      [(x) => x + other + personal, true],
      [(x) => personal + x + other, true],
      [(x) => x + block("    old", "edited") + other, false],
      [(x) => block("    old", "edited") + x + other, false],
      [
        (x) =>
          x.replace(header, "different {") + block("    old", "edited") + other,
        false,
      ],
    ]) {
      assert.equal(
        await doesOnly(
          fixture,
          await tree(wrap(old)),
          await tree(wrap(next)),
          changes,
        ),
        expected,
        header,
      );
    }
  }
});

it("uses the unchanged neighbours when a line has no indentation", async (t) => {
  const { changesBetween, doesOnly } = await import("../desktop/place.ts");
  const fixture = await editor(t, {});
  const tree = (line, more = "") =>
    fixture.save({
      "notes.txt":
        "heading\none\ntwo\nthree\n" + line + "\nfour\nfive\nsix\n" + more,
    });
  const changes = await changesBetween(
    fixture,
    await tree("old"),
    await tree("new"),
  );
  for (const [more, ok] of [
    ["Don't / <br />\n", true],
    ["heading\none\ntwo\nthree\nmy own\nfour\nfive\nsix\n", false],
  ]) {
    assert.equal(
      await doesOnly(
        fixture,
        await tree("old", more),
        await tree("new", more),
        changes,
      ),
      ok,
    );
  }
});

it("compares the same deletion when Git shifts a repeated closing line", async (t) => {
  const { changesBetween, doesOnly } = await import("../desktop/place.ts");
  const fixture = await editor(t, {});
  const tree = (middle, end = "") =>
    fixture.save({ "a.ts": "first();\nend();\n" + middle + "last();\n" + end });
  const mod = "second();\nend();\n";
  const mine = "personal();\n";
  const before = await tree(mod);
  const after = await tree("");
  // Both ranges leave the same end() between first() and last().
  const indexed = (args) =>
    args.includes("-U0")
      ? Promise.resolve(
          args.includes(before) ? "@@ -2,2 +1,0 @@\n" : "@@ -3,2 +2,0 @@\n",
        )
      : fixture.indexed(args);
  const changes = await changesBetween({ indexed }, before, after);
  assert.equal(
    await doesOnly(
      { indexed },
      await tree(mod, mine),
      await tree("", mine),
      changes,
    ),
    true,
  );
});

it("separates combined receipts in either order, including before removal records existed", async (t) => {
  const text = (value) => `const menu = "${value}";\n` + lines(10, "pad");
  const third = "const grid = true;\n";
  const fixture = await editor(t, {
    "a.ts": text("stock"),
  });
  const { run, read, base, treeOf } = fixture;
  const mod = async (id) => ({
    id,
    name: id,
    patch: await fixture.patch(text("stock"), text(id)),
  });
  const a = await mod("classic");
  const b = await mod("tools");
  const c = {
    id: "grid",
    name: "Grid",
    patch: await fixture.patch(text("stock"), text("stock") + third),
  };
  const combined = await run(await run({}, "install", a), "install", b, {
    adapted: {
      id: b.id,
      patch: await fixture.patch(text(a.id), text("classic + tools")),
    },
  });
  const legacy = structuredClone(combined);
  for (const entry of legacy.saved.mods) delete entry.removal;
  for (const saved of [combined, legacy]) {
    const mine = "// my own line\n";
    const kept = await fixture.edit(saved, {
      "a.ts": text("classic + tools") + mine,
    });
    for (const [first, second] of [
      [a, b],
      [b, a],
    ]) {
      const one = await run(kept, "remove", first);
      assert.equal(await read(one), text(second.id) + mine);
      assert.equal(
        await read(await run(one, "remove", second)),
        text("stock") + mine,
      );
    }
    for (const extra of [false, true]) {
      const start = extra ? await run(saved, "install", c) : saved;
      for (const [first, second] of [
        [a, b],
        [b, a],
      ]) {
        const one = await run(start, "remove", first);
        assert.equal(await read(one), text(second.id) + (extra ? third : ""));
        const none = await run(one, "remove", second);
        assert.equal(await read(none), text("stock") + (extra ? third : ""));
        assert.equal(treeOf(extra ? await run(none, "remove", c) : none), base);
      }
    }
    await assert.rejects(
      run(saved, "update", { ...a, replacement: await mod("new") }),
      (error) => !error.unclearPlace && /conflicts/.test(error.message),
    );
  }
});

it("keeps a new unindented line beside an insertion in both directions", async (t) => {
  const block = (extra, mine = "") =>
    "function menu() {\n  start();\n" +
    mine +
    "  draw();\n" +
    extra +
    "  close();\n}\n";
  const line = "  highlight();\n";
  const mine = "// my own note\n";
  const { indexed, save } = await editor(t, { "a.ts": block("") });
  const { changesBetween, doesOnly } = await import("../desktop/place.ts");
  const file = (extra, own) => save({ "a.ts": block(extra, own) });
  for (const [from, to] of [
    ["", line],
    [line, ""],
  ]) {
    const changes = await changesBetween(
      { indexed },
      await file(from),
      await file(to),
    );
    assert.equal(
      await doesOnly(
        { indexed },
        await file(from, mine),
        await file(to, mine),
        changes,
      ),
      true,
    );
  }
});

it("checks for newly broken syntax before publishing a removal", async (t) => {
  const { preservesSyntax } = await import("../desktop/place.ts");
  const { base, indexed, save } = await editor(t, {
    "a.ts": "function menu() {}\n",
  });
  const broken = await save({ "a.ts": "function menu() {\n" });
  assert.equal(await preservesSyntax({ indexed }, base, broken), false);
  assert.equal(await preservesSyntax({ indexed }, broken, base), true);
});

it("accepts a valid TypeScript file restored by Undo without a prior blob", async (t) => {
  const { preservesSyntax } = await import("../desktop/place.ts");
  const { base, indexed, save } = await editor(t, {});
  const restored = await save({
    "codeWindow.ts": "export const code = true;\n",
  });
  assert.equal(await preservesSyntax({ indexed }, base, restored), true);
});

it("reports an inconclusive syntax check for a new TypeScript enum without refusing Undo", async (t) => {
  const { preservesSyntax } = await import("../desktop/place.ts");
  const { base, indexed, save } = await editor(t, {});
  const restored = await save({
    "codeWindow.ts": "export enum Mode { Code, Canvas }\n",
  });
  const warn = t.mock.method(console, "warn", () => {});
  assert.equal(await preservesSyntax({ indexed }, base, restored), true);
  assert.deepEqual(
    warn.mock.calls.map((call) => call.arguments),
    [["Mod syntax check inconclusive:", "unsupported TypeScript syntax"]],
  );
});

it("rejects a no-op when the old mod line has moved away", async (t) => {
  const { alreadyApplied } = await import("../desktop/place.ts");
  const old = "highlight();\n";
  const other = "draw();\n";
  const { base, indexed, save } = await editor(t, { "a.ts": old + other });
  const target = await save({ "a.ts": other });
  const moved = await save({ "a.ts": other + old });
  const done = await save({ "a.ts": other + "// mine\n" });
  assert.equal(await alreadyApplied({ indexed }, base, target, moved), false);
  assert.equal(await alreadyApplied({ indexed }, base, target, done), true);
});

it("places a personal note between two added lines back in the original file", async (t) => {
  const before = "start();\nend();\n";
  const mine = "// my note\n";
  const on = "start();\nfirst();\nsecond();\nend();\n";
  const app = await editor(t, { "a.ts": before });
  const item = {
    id: "highlight",
    name: "Highlight",
    patch: await app.patch(before, on),
  };
  const installed = await app.run({}, "install", item);
  const edited = await app.edit(installed, {
    "a.ts": on.replace("second();", mine + "second();"),
  });
  const removed = await app.run(edited, "remove", item);
  assert.equal(await app.read(removed), "start();\n" + mine + "end();\n");
});

it("Another mod that is no longer there doesn't explain a person's code", async (t) => {
  const original = functions(list("menu", items), list("last", items));
  const { base, indexed, save, run, edit, read, patch } = await editor(t, {
    "a.ts": original,
    "b.ts": "export const b = 1;\n",
  });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await patch(
      original,
      functions(list("menu", added), list("last", items)),
    ),
  };
  // Another mod touched both a.ts and b.ts, but is no longer installed.
  const mineText = functions(
    list("copy", added),
    list("menu", ["a", "zoom2", "g"]),
  );
  const gone = await indexed([
    "diff",
    await save({ "a.ts": original, "b.ts": "export const b = 1;\n" }),
    await save({
      "a.ts": functions(
        list("copy", added),
        list("menu", ["a", "zoom2", "g"]),
      ).replace("    zoom,\n", ""),
      "b.ts": "export const b = 2;\n",
    }),
  ]);
  const state = await run({}, "install", mod, { composed: false });
  const edited = await edit(
    { saved: { ...state.saved, mods: [] } },
    { "a.ts": mineText, "b.ts": "export const b = 1;\n" },
  );
  await assert.rejects(
    run(edited, "remove", mod, { composed: false, installed: [gone] }),
    { unclearPlace: true },
  );
  assert.equal(await read(edited), mineText);
  // A stale entry in `installed` does not block removing an actually installed mod.
  const stale = await patch(
    original,
    functions(list("menu", items), list("last", [...items, "gone"])),
  );
  assert.equal(
    (await run(state, "remove", mod, { composed: false, installed: [stale] }))
      .saved?.tree ?? base,
    base,
  );
});

it("An agent's update only goes into the source it was made for", async (t) => {
  const original = functions(list("menu", items));
  const { run, edit, read, patch } = await editor(t, { "a.ts": original });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await patch(original, functions(list("menu", added))),
  };
  const state = await run({}, "install", mod);
  const before = functions(list("menu", added), list("second", items));
  const replacement = {
    id: "zoom",
    patch: await patch(original, functions(list("menu", updated))),
  };
  const adapted = {
    id: "zoom",
    patch: await patch(
      before,
      functions(list("menu", updated), list("second", updated)),
    ),
  };
  const update = (from) =>
    run(from, "update", { ...mod, replacement }, { adapted });
  const now = await edit(state, { "a.ts": before });
  assert.equal(
    await read(await update(now)),
    functions(list("menu", updated), list("second", updated)),
  );
  // Since then, the person moved their own function to where the agent's change was.
  const moved = functions(
    list("menu", added),
    list("mine", items) + list("second", ["a", "d2", "g"]),
  );
  const later = await edit(state, { "a.ts": moved });
  await assert.rejects(update(later), { unclearPlace: true });
  assert.equal(await read(later), moved);
});

it("Mods an agent combined come off in any order, also with older receipts and legacy receipt order", async (t) => {
  const line = (text) => functions(`export const title = "${text}";\n`);
  const { base, run, edit, read, patch, treeOf } = await editor(t, {
    "a.ts": line("Stock"),
  });
  const one = {
    id: "one",
    name: "One",
    patch: await patch(line("Stock"), line("One")),
  };
  const two = {
    id: "two",
    name: "Two",
    patch: await patch(line("Stock"), line("Two")),
  };
  const combined = await patch(line("One"), line("One + Two"));
  // The agent added the second mod to the first, or both at once.
  const addedBoth = await run(await run({}, "install", one), "install", two, {
    adapted: { id: "two", patch: combined },
  });
  const together = await run({}, "install", two, {
    adapted: {
      id: "two",
      patch: await patch(line("Stock"), line("One + Two")),
      members: [
        {
          id: "one",
          patch: await patch(line("Two"), line("One + Two")),
          standalone: one.patch,
        },
        { id: "two", patch: combined, standalone: two.patch },
      ],
    },
  });
  for (const both of [addedBoth, together]) {
    assert.equal(await read(both), line("One + Two"));
    for (const older of [false, true])
      for (const reversed of [false, true])
        for (const order of [
          [one, two],
          [two, one],
        ]) {
          let state = structuredClone(both);
          if (older) {
            for (const mod of state.saved.mods) {
              delete mod.removal;
              delete mod.installedPatch;
            }
          }
          if (reversed) state.saved.mods.reverse();
          for (const mod of order) state = await run(state, "remove", mod);
          assert.equal(treeOf(state), base);
        }
  }
  // Legacy reversed receipt order with a personal edit kept via carryAdapted.
  const mine = "// my own note\n";
  const kept = await edit(addedBoth, { "a.ts": line("One + Two") + mine });
  for (const order of [
    [one, two],
    [two, one],
  ]) {
    let state = structuredClone(kept);
    state.saved.mods.reverse();
    for (const mod of state.saved.mods) delete mod.removal;
    state = await run(state, "remove", order[0]);
    assert.equal(
      await read(state),
      line(order[1] === one ? "One" : "Two") + mine,
    );
    state = await run(state, "remove", order[1]);
    assert.equal(await read(state), line("Stock") + mine);
  }
});

it("A very long file still works", async (t) => {
  const long = (now, after = "") =>
    list("menu", now) + lines(130_000, "row") + after;
  const { run, edit, read, patch } = await editor(t, { "a.ts": long(items) });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await patch(long(items), long(added)),
  };
  const state = await edit(await run({}, "install", mod), {
    "a.ts": long(added, "// Mine\n"),
  });
  assert.equal(
    await read(await run(state, "remove", mod)),
    long(items, "// Mine\n"),
  );
});

it("Removing one shared deletion cannot restore a line the remaining mod deletes", async (t) => {
  const original =
    "  go();\n  save();\n  save();\nfunction f() {}\n\nx1;\nx2;\nx3;\nx4;\nx5;\nlast;\n";
  const { run, read, patch } = await editor(t, { "a.ts": original });
  const removed = original.replace("function f() {}\n", "");
  const moved = removed.replace("x1;", "function f() {}");
  const one = {
    id: "delete",
    name: "Delete",
    patch: await patch(original, removed),
  };
  const two = { id: "move", name: "Move", patch: await patch(original, moved) };
  const both = await run(await run({}, "install", one), "install", two);
  assert.equal(await read(both), moved);
  await assert.rejects(run(both, "remove", one), { unclearPlace: true });
  assert.equal(await read(both), moved);
  const first = await run(both, "remove", two);
  assert.equal(await read(first), removed);
  assert.equal(await read(await run(first, "remove", one)), original);
});

it("Removing one distant shared deletion cannot restore a line the remaining mod deletes", async (t) => {
  const original =
    "shared();\n" + lines(30, "middle") + "target();\n" + lines(5, "end");
  const { run, edit, read, patch } = await editor(t, { "a.ts": original });
  const removed = original.replace("shared();\n", "");
  const bothText = removed.replace("target();\n", "changed();\n");
  const one = {
    id: "delete",
    name: "Delete",
    patch: await patch(original, removed),
  };
  const two = {
    id: "both",
    name: "Both",
    patch: await patch(original, bothText),
  };
  const both = await run(await run({}, "install", one), "install", two);
  assert.equal(await read(both), bothText);
  await assert.rejects(run(both, "remove", one), { unclearPlace: true });
  assert.equal(await read(both), bothText);
  // With a personal edit elsewhere, removing `one` still refuses safely.
  const mine = "// personal\n";
  const withEdit = await edit(both, { "a.ts": bothText + mine });
  await assert.rejects(run(withEdit, "remove", one), { unclearPlace: true });
  assert.equal(await read(withEdit), bothText + mine);
  // Removing `two` first, then `one`, restores stock cleanly.
  const first = await run(both, "remove", two);
  assert.equal(await read(first), removed);
  assert.equal(await read(await run(first, "remove", one)), original);
});

it("A guessed sibling order cannot move a removal onto a similar personal block", async (t) => {
  const file = (menu, label, extra = "") =>
    functions(list("menu", menu), list("label", [label]) + extra);
  const original = file(items, "stock");
  const { run, patch, read, edit } = await editor(t, { "a.ts": original });
  const mod = {
    id: "menu",
    name: "Menu",
    patch: await patch(original, file(added, "stock")),
  };
  const one = await patch(original, file(items, "one"));
  const two = await patch(file(items, "one"), file(items, "two"));
  const installed = await run({}, "install", mod, { composed: false });
  const mine = file(["mine"], "two", list("copy", added));
  const state = await edit(installed, { "a.ts": mine });
  for (const order of [
    [two, one],
    [one, two],
  ]) {
    await assert.rejects(
      run(state, "remove", mod, { composed: false, installed: order }),
      { unclearPlace: true },
    );
    assert.equal(await read(state), mine);
  }
});

it("requires a zero source ID for a patch that creates a file", async (t) => {
  const { madeFrom } = await import("../desktop/place.ts");
  const { base, indexed, save } = await editor(t, {});
  const target = await save({ "a.ts": "draw();\n" });
  const patch = await indexed(["diff", "--full-index", base, target]);
  assert.equal(await madeFrom({ indexed }, base, patch), true);
  assert.equal(await madeFrom({ indexed }, target, patch), false);
  const missing = patch.replace(/^index .*\n/m, "");
  const nonzero = patch.replace("index 0", "index 1");
  assert.equal(await madeFrom({ indexed }, base, missing), false);
  assert.equal(await madeFrom({ indexed }, base, nonzero), false);
});
