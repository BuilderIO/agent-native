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
    { adapted, composed = true } = {},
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
      const original = file(one("menu", items));
      const app = await editor(t, { "a.ts": original });
      const texts = [added, updated].map((now) => file(one("menu", now)));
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

    it("A comment above a file that is one block changes nothing", async (t) => {
      const file = (first) => "{\n" + first + "}\n";
      const one = (_name, now) => now.map((item) => `  "${item}",\n`).join("");
      const { edit, read, original, texts, change, installed } = await setUp(
        t,
        file,
        one,
      );
      const state = await edit(installed, { "a.ts": "// mine\n" + texts[0] });
      const after = await read(await change(state, "remove"));
      assert.equal(after, "// mine\n" + original);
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
