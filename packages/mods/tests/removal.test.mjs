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
        if (error.message !== "blocked: stale-revision")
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
        "a commented-out part": list("menu", added).replace(/^(?=.)/gm, "// "),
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

      it(`Nothing changes on ${operation} with half of two neighbors twice`, async (t) => {
        const pair = (one, two) =>
          `import ${one} from "zoom";\nimport ${two} from "fit";\n`;
        const file = (imports, after = "") =>
          `import a from "a";\n${imports}${functions(list("menu", items), after)}`;
        await refuses(
          t,
          [file(""), file(pair("zoom", "fit")), file(pair("zoomed", "fitted"))],
          file(pair("zoom", "fit"), `import zoom from "zoom";\n`),
          operation,
        );
      });

      it(`A one-line statement is clear on ${operation}, unless it is there twice`, async (t) => {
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
          text("Zoom", `function mine() {\n  ${title("Zoom")}}\n`),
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
  const mine = (now) => functions(list("other", ["x"]), list("mine", now));
  const before = {
    saved: { tree: "", mods: [] },
  };
  const start = await edit(before, { "a.ts": mine(items) });
  const adapted = { id: "zoom", patch: await patch(mine(items), mine(added)) };
  let state = await run(start, "install", mod, { adapted });
  assert.equal(await read(state), mine(added));
  state = await edit(state, { "a.ts": "import mine;\n" + mine(added) });
  state = await run(state, "remove", mod);
  assert.equal(await read(state), "import mine;\n" + mine(items));
});

it("Another mod that is no longer there doesn't explain a person's code", async (t) => {
  const original = functions(list("menu", items), list("last", items));
  const { base, run, edit, read, patch } = await editor(t, {
    "a.ts": original,
  });
  const mod = {
    id: "zoom",
    name: "Zoom",
    patch: await patch(
      original,
      functions(list("menu", added), list("last", items)),
    ),
  };
  // The person took the other mod out and wrote these lines where it was.
  const gone = await patch(
    original,
    functions(list("menu", items), list("last", [...items, "gone"])),
  );
  const state = await run({}, "install", mod, { composed: false });
  const mine = functions(
    list("menu", added.with(0, "mine")),
    list("last", items),
  );
  const edited = await edit(
    { saved: { ...state.saved, mods: [] } },
    { "a.ts": mine },
  );
  await assert.rejects(
    run(edited, "remove", mod, { composed: false, installed: [gone] }),
    { unclearPlace: true },
  );
  assert.equal(await read(edited), mine);
  assert.equal(
    (await run(state, "remove", mod, { composed: false, installed: [gone] }))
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

it("Mods an agent combined come off in any order, also with older receipts", async (t) => {
  const line = (text) => functions(`export const title = "${text}";\n`);
  const { base, run, read, patch, treeOf } = await editor(t, {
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
  const added = await run(await run({}, "install", one), "install", two, {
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
  for (const both of [added, together]) {
    assert.equal(await read(both), line("One + Two"));
    for (const older of [false, true])
      for (const order of [
        [one, two],
        [two, one],
      ]) {
        let state = structuredClone(both);
        if (older) for (const mod of state.saved.mods) delete mod.removal;
        for (const mod of order) state = await run(state, "remove", mod);
        assert.equal(treeOf(state), base);
      }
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
    "  go();\n  save();\n  save();\nfunction f() {\n\nx1\nx2\nx3\nx4\nx5\nlast\n";
  const { run, read, patch } = await editor(t, { "a.ts": original });
  const removed = original.replace("function f() {\n", "");
  const moved = removed.replace("x1", "function f() {");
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

it("A draft can move a whole function but cannot substitute a commented copy", async (t) => {
  const { changesBetween, doesOnly } = await import("../desktop/place.ts");
  const original = list("menu", items);
  const modified = list("menu", added);
  const { base, save, indexed } = await editor(t, { "a.ts": original });
  const tree = (text) => save({ "a.ts": text });
  const repo = { indexed };
  const changes = await changesBetween(
    repo,
    base,
    await tree(modified),
    "draft",
  );
  for (const [wrap, expected] of [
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
