// Mods for one app must work together, whatever order a person adds them in.
// Everything runs through Desktop's own composer and transaction. Only the app
// build is left out, and nothing is downloaded.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it, test } from "node:test";

import { carryAdapted, createModComposer } from "../desktop/AdaptedMods.ts";
import { createTransaction } from "../desktop/transaction.ts";

// These change the same behavior, so the installer leaves them to a person or an agent.
const rewriteTheSameCode = [
  "opencode: opencode-diff-bookmarks + opencode-review",
  "openpencil: openpencil-remap-fonts + openpencil-stress-test-text",
  "openslide: openslide-loop-slides + openslide-skip-slides",
];

// Other hosts install these without the composer.
const installedElsewhere = ["ghostty", "t3", "vscode"];

const filesOf = (patch) =>
  [...patch.matchAll(/^diff --git a\/(.+) b\/\1$/gm)].map(([, path]) => path);

// Patches with old line numbers. Moving any other hunk could hide a real overlap.
const outdated = new Set();

// The lines the patches expect to find. Unique filler keeps unrelated edits apart.
function original(patches) {
  const files = {};
  for (const diff of patches.flatMap((p) =>
    p.split(/^diff --git /m).slice(1),
  )) {
    if (diff.includes("\n--- /dev/null\n")) continue;
    const path = diff.slice(2, diff.indexOf(" b/"));
    const lines = (files[path] ??= []);
    for (const hunk of diff.split(/^@@ -/m).slice(1)) {
      const old = hunk
        .split("\n")
        .slice(1, -1)
        .filter((line) => !/^[+\\]/.test(line))
        .map((line) => line.slice(1));
      let at = Number.parseInt(hunk, 10) - 1;
      // Patches can carry stale line numbers. Git finds the place by content.
      while (old.some((line, i) => (lines[at + i] ?? line) !== line)) {
        outdated.add(path);
        at++;
      }
      for (const line of old) lines[at++] = line;
    }
  }
  for (const [path, lines] of Object.entries(files))
    files[path] =
      Array.from(lines, (line, i) => line ?? `gap ${i}`).join("\n") + "\n";
  return files;
}

async function editor(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), "mods-together-"));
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
    for (const name of readdirSync(cwd))
      if (name !== ".git") rmSync(join(cwd, name), { recursive: true });
    for (const [path, text] of Object.entries(all)) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), text);
    }
    await git(["add", "--all"]);
    return tree();
  };
  const tree = async () => (await git(["write-tree"])).trim();
  await git(["init", "-q"]);
  const base = await save(files);
  const conflict = ({ message, cause }) => new Error(message, { cause });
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
  const run = async (state, operation, mod, adapted) => {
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
    const { change, mods } = await composeEditorChange(
      repo,
      base,
      live,
      state.saved?.mods ?? [],
      { operation, patches: [mod], signal: new AbortController().signal },
      adapted,
    );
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
    read: (state, path) => git(["show", `${state.saved.tree}:${path}`]),
    // The same change as a shipped patch.
    async mod(id, changes, before = {}) {
      const from = await save({ ...files, ...before });
      const to = await save({ ...files, ...changes });
      return { id, name: id, patch: await git(["diff", from, to]) };
    },
  };
}

const apps = readdirSync("../../mods", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name: app }) => {
    const dir = join("../../mods", app);
    const mods = readdirSync(dir)
      .filter((id) => existsSync(join(dir, id, "changes.patch")))
      .filter(
        (id) =>
          JSON.parse(readFileSync(join(dir, id, "mod.json"), "utf8")).kind ===
          "source",
      )
      .map((id) => ({
        id,
        name: id,
        patch: readFileSync(join(dir, id, "changes.patch"), "utf8"),
      }));
    return { app, mods };
  })
  .filter(
    ({ app, mods }) => mods.length > 1 && !installedElsewhere.includes(app),
  );

test(
  "Every pair of mods can be added and removed in either order",
  { concurrency: 6 },
  async (t) => {
    const refused = [];
    await Promise.all(
      apps.map(({ app, mods }) =>
        t.test(app, async (t) => {
          const { base, run, treeOf } = await editor(
            t,
            original(mods.map((mod) => mod.patch)),
          );
          const alone = new Map();
          for (const mod of mods) {
            const state = await run({}, "install", mod);
            assert.equal(treeOf(await run(state, "remove", mod)), base);
            alone.set(mod, state);
          }
          for (const [index, a] of mods.entries())
            for (const b of mods.slice(index + 1)) {
              // Mods without a file in common never reach each other's lines.
              const files = filesOf(a.patch);
              if (!filesOf(b.patch).some((file) => files.includes(file)))
                continue;
              const trees = [];
              for (const [first, second] of [
                [a, b],
                [b, a],
              ]) {
                const both = await run(
                  alone.get(first),
                  "install",
                  second,
                ).catch((error) => {
                  // A refusal leaves the first mod alone. Anything else is a bug.
                  assert.match(error.message, /conflicts with existing/);
                });
                trees.push(both && treeOf(both));
                // The same mods in the same source come off the same way.
                if (!both || trees[0] === trees[1]) continue;
                for (const [gone, kept] of [
                  [a, b],
                  [b, a],
                ]) {
                  const how = `${first.id}, then ${second.id}, without ${gone.id}`;
                  const left = await run(both, "remove", gone);
                  assert.equal(treeOf(left), treeOf(alone.get(kept)), how);
                  assert.equal(
                    treeOf(await run(left, "remove", kept)),
                    base,
                    how,
                  );
                }
              }
              assert.equal(trees[0], trees[1], "The order changes the result");
              if (!trees[0]) refused.push(`${app}: ${a.id} + ${b.id}`);
            }
        }),
      ),
    );
    assert.deepEqual(refused.toSorted(), rewriteTheSameCode);
    assert.deepEqual([...outdated], ["packages/excalidraw/components/App.tsx"]);
  },
);

// Refusing is fine. Installing something that can't be undone is not.
const refusal = /conflicts with existing|cannot be separated safely/;

const menu = "menu([\n  open,\n  save,\n]);\n\nstart();\n";

describe("Sharing a place", { concurrency: 6 }, () => {
  it("Three mods can add to the same place", async (t) => {
    const { base, run, read, treeOf, mod } = await editor(t, { "a.ts": menu });
    const add = (line) =>
      mod(line, { "a.ts": menu.replace("  save,\n", `  save,\n  ${line},\n`) });
    const mods = [await add("print"), await add("copy"), await add("zoom")];
    let joined;
    for (const order of [
      [0, 1, 2],
      [2, 0, 1],
      [1, 2, 0],
    ]) {
      let state = {};
      for (const i of order) state = await run(state, "install", mods[i]);
      const text = await read(state, "a.ts");
      assert.equal((joined ??= text), text);
      assert.deepEqual(text.split("\n").slice(3, 6).toSorted(), [
        "  copy,",
        "  print,",
        "  zoom,",
      ]);
      for (const i of order) state = await run(state, "remove", mods[i]);
      assert.equal(treeOf(state), base);
    }
  });

  it("Mods never share a place with a person's own lines", async (t) => {
    const { run, save, read, mod } = await editor(t, { "a.ts": menu });
    const print = await mod("print", {
      "a.ts": menu.replace("  save,\n", "  save,\n  print,\n"),
    });
    const mine = menu.replace("  save,\n", "  save,\n  mine,\n");
    const own = { saved: { tree: await save({ "a.ts": mine }), mods: [] } };
    await assert.rejects(run(own, "install", print), /conflicts with existing/);
    assert.equal(await read(own, "a.ts"), mine);

    // Not even when another mod already put its line there.
    const copy = await mod("copy", {
      "a.ts": menu.replace("  save,\n", "  save,\n  copy,\n"),
    });
    const first = await run({}, "install", copy);
    const mixed = mine.replace("  mine,\n", "  copy,\n  mine,\n");
    first.saved.tree = await save({ "a.ts": mixed });
    await assert.rejects(
      run(first, "install", print),
      /conflicts with existing/,
    );

    // Nor when another mod adds that very line somewhere else.
    const same = await mod("same", {
      "a.ts": menu.replace("start();\n", "start();\n  mine,\n"),
    });
    const elsewhere = await run({}, "install", same);
    elsewhere.saved.tree = await save({
      "a.ts": mine.replace("start();\n", "start();\n  mine,\n"),
    });
    await assert.rejects(
      run(elsewhere, "install", print),
      /conflicts with existing/,
    );

    // A line of their own right beside it stays exactly as it was.
    const beside = menu.replace("  save,", "  save, // mine");
    const kept = { saved: { tree: await save({ "a.ts": beside }), mods: [] } };
    const both = await run(kept, "install", print);
    assert.equal(
      await read(both, "a.ts"),
      beside.replace("// mine\n", "// mine\n  print,\n"),
    );
    assert.equal(await read(await run(both, "remove", print), "a.ts"), beside);
  });

  const orders = (list) =>
    list.length < 2
      ? [list]
      : list.flatMap((item, i) =>
          orders(list.toSpliced(i, 1)).map((rest) => [item, ...rest]),
        );

  it("Every order gives the same source and leaves nothing behind", async (t) => {
    const functions = "fn a() {\n  one\n}\nfn b() {\n  two\n}\n";
    const before = (text) => functions.replace("fn b", `${text}fn b`);
    for (const [results, path, start, ...changes] of [
      // Another mod's line close by moves where the additions seem to start.
      [
        1,
        "a.rs",
        functions,
        before("fn x() {\n  x\n}\n"),
        before("fn y() {\n  y\n}\n"),
        functions.replace("  one\n", "  one\n  near\n"),
      ],
      // The same line several times over, with one of them deleted.
      [0, "a.ts", "a\n}\n\n\nb\n", "a\n\n}\n\n\nb\n", "a\n\n\nb\n"],
    ]) {
      const { base, run, treeOf, mod } = await editor(t, { [path]: start });
      const mods = [];
      for (const [i, text] of changes.entries())
        mods.push(await mod(`mod-${i}`, { [path]: text }));
      const trees = new Set();
      for (const order of orders(mods)) {
        let all = {};
        try {
          for (const item of order) all = await run(all, "install", item);
        } catch (error) {
          // Refusing is fine. Installing something that can't be undone is not.
          assert.match(error.message, /conflicts with existing/);
          continue;
        }
        trees.add(treeOf(all));
        for (const back of [mods, mods.toReversed()]) {
          let state = all;
          for (const item of back) state = await run(state, "remove", item);
          assert.equal(treeOf(state), base);
        }
      }
      assert.equal(trees.size, results);
    }
  });

  it("A mod never replaces a person's own file", async (t) => {
    const lines = "one\ntwo\nthree\nfour\n";
    const { run, save, read, mod } = await editor(t, { "a.txt": lines });
    const adds = await mod("adds", {
      "a.txt": lines.replace("three", "3"),
      "notes/x": "from the mod\n",
    });
    const mine = { "a.txt": lines.replace("two", "2"), notes: "my work\n" };
    const state = { saved: { tree: await save(mine), mods: [] } };
    await assert.rejects(run(state, "install", adds));
    assert.equal(await read(state, "notes"), "my work\n");
  });

  async function assertRefused(run, a, b) {
    for (const [first, second] of [
      [a, b],
      [b, a],
    ])
      await assert.rejects(
        run(await run({}, "install", first), "install", second),
        /conflicts with existing/,
        second.patch,
      );
  }

  it("A mod an agent adapted comes off completely", async (t) => {
    const { base, run, treeOf, save, mod } = await editor(t, { "a.ts": menu });
    const add = (line, more = "") =>
      menu.replace("  save,\n", `  save,\n  ${line},\n`) + more;
    const print = await mod("print", { "a.ts": add("print") });
    const adapted = await mod("print", { "a.ts": add("print", "extra();\n") });
    const copy = await mod("copy", { "a.ts": add("copy") });
    const first = await run({}, "install", print, adapted);
    assert.equal(
      treeOf(first),
      await save({ "a.ts": add("print", "extra();\n") }),
    );
    await assert.rejects(
      run(first, "install", copy),
      /conflicts with existing/,
    );
    assert.equal(treeOf(await run(first, "remove", print)), base);

    const second = await run({}, "install", copy);
    assert.equal(treeOf(await run(second, "remove", copy)), base);
  });

  it("An edit a person and a mod both made stays the person's", async (t) => {
    const start = "one\nskip\nlist\nthree\nfour\nfive\nfive\nsix\n";
    const { run, save, read, treeOf, mod } = await editor(t, {
      "a.txt": start,
    });
    const own = await save({ "a.txt": start.replace("skip\n", "") });
    const both = await mod("both", {
      "a.txt": start.replace("skip\nlist\n", "list\nnew\n"),
    });
    const other = await mod("other", {
      "a.txt": start.replace("five\nfive\n", "five\nfunction\n"),
    });
    let state = { saved: { tree: own, mods: [] } };
    for (const item of [both, other]) state = await run(state, "install", item);
    for (const item of [other, both]) state = await run(state, "remove", item);
    assert.equal(treeOf(state), own, await read(state, "a.txt"));
  });

  it("An edit two mods share goes when both are gone, unless a person made it too", async (t) => {
    const start = Array.from({ length: 40 }, (_, i) => `line ${i};\n`);
    const changed = (edits) =>
      start.map((line, i) => edits[i] ?? line).join("");
    const plus = (at, line) => ({ [at]: `line ${at};\n${line}\n` });
    for (const shared of [
      plus(10, 'import s from "s";'),
      { 10: "LIMIT = 9;\n" },
      { 10: "" },
    ])
      for (const [near, far] of [
        [plus(12, "near();"), plus(30, "far();")],
        [plus(12, "above();"), plus(8, "below();")],
      ]) {
        const { run, save, treeOf, mod } = await editor(t, {
          "a.ts": start.join(""),
        });
        const mods = [
          await mod("a", { "a.ts": changed({ ...shared, ...near }) }),
          await mod("b", { "a.ts": changed({ ...shared, ...far }) }),
        ];
        for (const text of [start.join(""), changed(shared)]) {
          const own = await save({ "a.ts": text });
          for (const order of orders(mods)) {
            let all = { saved: { tree: own, mods: [] } };
            try {
              for (const item of order) all = await run(all, "install", item);
            } catch (error) {
              assert.match(error.message, refusal);
              continue;
            }
            for (const back of orders(mods)) {
              let state = all;
              for (const item of back) state = await run(state, "remove", item);
              assert.equal(treeOf(state), own);
            }
          }
        }
      }
  });

  it("A mod comes off after its lines moved", async (t) => {
    const calls = (name, count) =>
      Array.from({ length: count }, (_, i) => `  ${name}${i}();\n`).join("");
    const block = (name, body) => `function ${name}() {\n${body}}\n`;
    const other = block("other", calls("other", 20));
    const shown = calls("menu", 8);
    const print = shown.replace("menu3();\n", "menu3();\n  print();\n");
    const start = block("menu", shown) + other + "one();\ntwo();\nlast();\n";
    const { base, run, save, edit, treeOf, mod } = await editor(t, {
      "a.ts": start,
    });
    const item = await mod("print", {
      "a.ts": start.replace(shown, print),
    });
    const near = await mod("near", {
      "a.ts": start.replace("last();\n", "last();\nnear();\n"),
    });
    // The person moves the whole function, before or after adding the mods.
    const moved = (body, end = "") =>
      other + block("menu", body) + "one();\ntwo();\nlast();\n" + end;
    const own = await save({ "a.ts": moved(shown) });
    const plain = { saved: { tree: own, mods: [] } };
    const later = await edit(await run({}, "install", item), {
      "a.ts": moved(print),
    });
    for (const state of [await run(plain, "install", item), later]) {
      assert.equal(treeOf(state), await save({ "a.ts": moved(print) }));
      assert.equal(treeOf(await run(state, "remove", item)), own);
      const both = await run(state, "install", near);
      const left = await run(both, "remove", item);
      assert.equal(
        treeOf(left),
        await save({ "a.ts": moved(shown, "near();\n") }),
      );
      assert.equal(treeOf(await run(left, "remove", near)), own);
    }
    // An agent puts the mod's line somewhere else.
    const elsewhere = await mod("print", {
      "a.ts": start.replace("other3();\n", "other3();\n  print();\n"),
    });
    const adapted = await run({}, "install", item, elsewhere);
    assert.equal(treeOf(await run(adapted, "remove", item)), base);
  });

  it("Mods with the same lines in one place stay apart, whatever else a person changed", async (t) => {
    const calls = "line1;\ngo();\n}\nx1;\nx2;\nx3;\nx4;\nx5;\nlast;\n";
    const saves = "a();\n  open();\n  save();\n}\nb();\nc();\nd();\nlast;\n";
    const guard = "  if (busy) return;\n";
    for (const [start, ...changes] of [
      // Each adds a brace, but not the same one.
      [
        calls,
        calls.replace("go();\n", "function f() {\n}\ngo();\n"),
        calls.replace("go();\n}\n", "function f() {\n}\ngo();\n"),
      ],
      // Only one of them still saves, and it has to check first.
      [
        saves,
        saves.replace("  save();\n", guard),
        saves.replace("  save();\n", guard + "  save();\n"),
      ],
    ]) {
      const other = { "z.txt": "one\ntwo\n" };
      const { run, save, treeOf, mod } = await editor(t, {
        "a.ts": start,
        ...other,
      });
      const mods = [];
      for (const [i, text] of changes.entries())
        mods.push(await mod(`mod-${i}`, { "a.ts": text }));
      for (const mine of [
        { "a.ts": start, ...other },
        { "a.ts": start, "z.txt": "one\nmine\n" },
        { "a.ts": start.replace("last;", "mine;"), ...other },
      ]) {
        const own = { saved: { tree: await save(mine), mods: [] } };
        const alone = new Map();
        for (const item of mods)
          alone.set(item, treeOf(await run(own, "install", item)));
        for (const order of orders(mods)) {
          let all = own;
          try {
            for (const item of order) all = await run(all, "install", item);
          } catch (error) {
            assert.match(error.message, refusal);
            continue;
          }
          for (const [first, last] of orders(mods)) {
            const left = await run(all, "remove", first);
            assert.equal(treeOf(left), alone.get(last));
            assert.equal(treeOf(await run(left, "remove", last)), treeOf(own));
          }
        }
      }
    }
  });

  it("A mod whose lines an agent moved never stays behind in part", async (t) => {
    const start = Array.from({ length: 40 }, (_, i) => `line ${i};\n`);
    const text = (edits) =>
      start.map((line, i) => line + (edits[i] ?? "")).join("");
    const one = "const one = 1;\n";
    const two = "const two = 2;\n";
    const c = "const c = 3;\n";
    for (const moved of [20, 22, 24, 26]) {
      const { base, run, treeOf, mod } = await editor(t, {
        "a.ts": start.join(""),
      });
      const a = await mod("a", { "a.ts": text({ 10: one, 20: two }) });
      const third = await mod("c", { "a.ts": text({ 20: c }) });
      const b = await mod("b", { "a.ts": text({ 10: "const b = 4;\n" }) });
      let all;
      try {
        all = await run({}, "install", third);
        const adapted = await mod(
          "a",
          {
            "a.ts": text(
              moved === 20
                ? { 10: one, 20: c + two }
                : { 10: one, 20: c, [moved]: two },
            ),
          },
          { "a.ts": text({ 20: c }) },
        );
        all = await run(all, "install", a, adapted);
      } catch (error) {
        assert.match(error.message, refusal);
        continue;
      }
      const installed = [a, third];
      try {
        all = await run(all, "install", b);
        installed.push(b);
      } catch (error) {
        assert.match(error.message, refusal);
      }
      for (const back of orders(installed)) {
        let state = all;
        try {
          for (const item of back) state = await run(state, "remove", item);
        } catch (error) {
          assert.match(error.message, refusal);
          continue;
        }
        assert.equal(treeOf(state), base);
      }
    }
  });

  it("Joined mods stay together with a person's own edits", async (t) => {
    const { run, save, read, treeOf, mod } = await editor(t, { "a.ts": menu });
    const add = (line) => menu.replace("  save,\n", `  save,\n  ${line},\n`);
    const mods = [];
    for (const line of ["print", "copy", "zoom"])
      mods.push(await mod(line, { "a.ts": add(line) }));
    const text = menu + "mine();\n";
    const own = await save({ "a.ts": text });
    let state = { saved: { tree: own, mods: [] } };
    for (const item of mods) state = await run(state, "install", item);
    assert.match(await read(state, "a.ts"), /mine\(\);\n$/);
    for (const item of mods) state = await run(state, "remove", item);
    assert.equal(treeOf(state), own);
  });

  it("Entries and declarations with different names share a place", async (t) => {
    for (const [path, before, after, one, two] of [
      ["a.ts", "x = {\n", "};\n", "  save: a,\n", '  "open": b,\n'],
      ["a.ts", "x = {\n", "};\n", "  save() {},\n", "  open,\n"],
      ["a.json", "{\n", "}\n", '  "save": 1,\n', '  "open": 2,\n'],
      ["a.ts", "x = [\n", "];\n", '  ["save", a],\n', '  ["open", b],\n'],
      [
        "a.ts",
        "x = [\n",
        "];\n",
        '  { id: "save", run: a },\n',
        '  { id: "open", run: b },\n',
      ],
      [
        "a.ts",
        "a();\n",
        "b();\n",
        "const one = () => { a(); b(); };\n",
        "function two() { a(); b(); }\n",
      ],
      ["a.rs", "use a;\n", "go();\n", "struct A(u8);\n", "fn b() { c(); }\n"],
      ["a.css", "a {}\n", "b {}\n", ".a { top: 0; }\n", ".b { top: 0; }\n"],
    ]) {
      const { base, run, read, treeOf, mod } = await editor(t, {
        [path]: before + after,
      });
      const mods = [
        await mod("one", { [path]: before + one + after }),
        await mod("two", { [path]: before + two + after }),
      ];
      let state = {};
      for (const item of mods) state = await run(state, "install", item);
      const text = await read(state, path);
      assert.ok(text.includes(one) && text.includes(two), text);
      for (const item of mods) state = await run(state, "remove", item);
      assert.equal(treeOf(state), base);
    }
  });

  it("Additions that need each other's context are refused", async (t) => {
    const { run, mod } = await editor(t, { "a.ts": menu });
    const add = (id, text) =>
      mod(id, { "a.ts": menu.replace("\nstart();", `${text}\nstart();`) });
    const item = (id, text) =>
      mod(id, { "a.ts": menu.replace("  save,\n", `  save,\n${text}\n`) });
    for (const [a, b] of [
      // The same name twice.
      [
        await add("one", "const size = 1;\n"),
        await add("two", "const size = 2;\n"),
      ],
      // Without a comma after the last item, a second one breaks the list.
      [await item("one", "  print"), await item("two", "  zoom")],
      // Half a block.
      [await add("one", "if (a) {\n"), await add("two", "if (b) {\n")],
    ])
      await assertRefused(run, a, b);
    for (const [path, before, after, one, two] of [
      // The second one would land inside the other's function.
      [
        "a.py",
        "def setup():\n    a = 1\n",
        "",
        "    b = 2\n",
        "def other():\n    c = 3\n",
      ],
      // An attribute or a comment belongs to the line that follows it.
      [
        "a.rs",
        "use a;\n\n",
        "fn go() {}\n",
        "#[cfg(test)]\n",
        "fn helper() {}\n",
      ],
      ["a.ts", "a();\n", "b();\n", "// @ts-expect-error\n", "const c = 1;\n"],
      // No comma between the two.
      ["a.json", "[\n", "]\n", '  "a"\n', '  "b"\n'],
      ["a.ts", "[\n  a, // first\n", "];\n", "  b // last\n", "  c // last\n"],
      // The same name in another form.
      ["a.ts", "a();\n", "b();\n", "const size = 1;\n", "let size = 2;\n"],
      ["a.ts", "a();\n", "b();\n", "function f(a) {}\n", "function f(b) {}\n"],
      [
        "a.ts",
        'import "x";\n',
        "b();\n",
        'import { a } from "m";\n',
        'import { a, b } from "m";\n',
      ],
      // The same name in two kinds of code, or behind another one.
      ["a.rs", "use a;\n", "go();\n", "use x::{A, B};\n", "use y::{B, C};\n"],
      [
        "a.rs",
        "use a;\n",
        "go();\n",
        "use std::fmt::Result;\n",
        "use std::io::Result;\n",
      ],
      [
        "a.ts",
        'import "x";\n',
        "b();\n",
        'import { cn } from "./a";\n',
        'import { cn } from "./b";\n',
      ],
      [
        "a.ts",
        'import "x";\n',
        "b();\n",
        'import a from "m";\n',
        "import b from 'm';\n",
      ],
      [
        "a.ts",
        'import "x";\n',
        "b();\n",
        'import { size } from "./a";\n',
        "const size = 1;\n",
      ],
      [
        "a.ts",
        "a();\n",
        "b();\n",
        "const a1 = 1, size = 2;\n",
        "const size = 3;\n",
      ],
      ["a.ts", "x = {\n", "};\n", "  size: 1,\n", '  "size": 2,\n'],
      ["a.ts", "x = {\n", "};\n", "  a: 1, size: 1,\n", "  size: 2,\n"],
      ["a.json", "{\n", "}\n", '  "@x/a": "1",\n', '  "@x/a": "2",\n'],
      ["a.json", "{\n", "}\n", '  "Save as": "a",\n', '  "Save as": "b",\n'],
      [
        "a.rs",
        "use a;\n",
        "go();\n",
        "use std::fmt;\n",
        "use std::fmt::{self, Display};\n",
      ],
      // Two declarations on one line hide the second name.
      [
        "a.ts",
        "a();\n",
        "b();\n",
        "const a1 = 1; const size = a1;\n",
        "const b1 = 2; const size = b1;\n",
      ],
      [
        "a.ts",
        "a();\n",
        "b();\n",
        "class A {} function size() {}\n",
        "class B {} function size() {}\n",
      ],
      [
        "a.rs",
        "use a;\n",
        "go();\n",
        "const A: u8 = 1; const SIZE: u8 = A;\n",
        "const B: u8 = 2; const SIZE: u8 = B;\n",
      ],
      [
        "a.css",
        "a {}\n",
        "b {}\n",
        ".a { top: 0 } .size { top: 1px }\n",
        ".b { top: 0 } .size { top: 2px }\n",
      ],
      [
        "a.css",
        "a {}\n",
        "b {}\n",
        ".a, .size { top: 1px }\n",
        ".size { top: 2px }\n",
      ],
      // The same key, or one that only running the code would tell.
      [
        "a.ts",
        "x = {\n",
        "};\n",
        "  [Action.Save]: runA,\n",
        "  [Action.Save]: runB,\n",
      ],
      [
        "a.ts",
        "x = {\n",
        "};\n",
        "  [Action.Save]: runA,\n",
        "  [Action.Open]: runB,\n",
      ],
      ["a.ts", "x = {\n", "};\n", "  ...one,\n", "  ...two,\n"],
      ["a.ts", "x = {\n", "};\n", "  size: 1,\n", '  "si\\x7ae": 2,\n'],
      ["a.ts", "x = {\n", "};\n", "  1: a,\n", "  0x1: b,\n"],
      ["a.py", "x = {\n", "}\n", "  SAVE: 1,\n", "  STORE: 2,\n"],
      ["a.ts", "x = [\n", "];\n", '  ["save", runA],\n', '  ["save", runB],\n'],
      [
        "a.ts",
        "x = [\n",
        "];\n",
        "  [Action.Save, runA],\n",
        "  [Action.Open, runB],\n",
      ],
      [
        "a.ts",
        "x = [\n",
        "];\n",
        '  { id: "save", run: a },\n',
        "  { id: 'save', run: b },\n",
      ],
      // Read by position, so the second one would get another meaning.
      ["a.ts", "function f([\n  a,\n", "]) {}\n", "  b,\n", "  c,\n"],
      ["a.ts", "const [[\n  a,\n", "], z] = load();\n", "  b,\n", "  c,\n"],
      ["a.ts", "enum E {\n  A,\n", "}\n", "  B,\n", "  C,\n"],
      ["a.ts", "open(\n  file,\n", ");\n", "  readOnly,\n", "  callback,\n"],
      ["a.ts", "const [\n  a,\n", "] = load();\n", "  b,\n", "  c,\n"],
      ["a.ts", "run(([\n  a,\n", "]) => a);\n", "  b,\n", "  c,\n"],
      // One would land inside the other's tag.
      ["a.tsx", "<A />\n", "<B />\n", "<Wrap>\n<P />\n</Wrap>\n", "<Q />\n"],
      // Only one of them can run.
      [
        "a.ts",
        "if (x) {\n}\n",
        "b();\n",
        "else {\n  one();\n}\n",
        "else {\n  two();\n}\n",
      ],
      ["a.ts", "function f() {\n", "}\n", "  return one;\n", "  return two;\n"],
    ]) {
      const { run, mod } = await editor(t, { [path]: before + after });
      await assertRefused(
        run,
        await mod("one", { [path]: before + one + after }),
        await mod("two", { [path]: before + two + after }),
      );
    }
  });
});
