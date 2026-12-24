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
import { test } from "node:test";

import { createModComposer } from "../desktop/AdaptedMods.ts";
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

// The lines the patches expect to find. Unique filler keeps unrelated edits apart.
function original(patches) {
  const files = {};
  for (const diff of patches.flatMap((p) =>
    p.split(/^diff --git /m).slice(1),
  )) {
    if (diff.includes("\n--- /dev/null\n")) continue;
    const lines = (files[diff.slice(2, diff.indexOf(" b/"))] ??= []);
    for (const hunk of diff.split(/^@@ -/m).slice(1)) {
      const old = hunk
        .split("\n")
        .slice(1, -1)
        .filter((line) => !/^[+\\]/.test(line))
        .map((line) => line.slice(1));
      let at = Number.parseInt(hunk, 10) - 1;
      // Patches can carry stale line numbers. Git finds the place by content.
      while (old.some((line, i) => (lines[at + i] ?? line) !== line)) at++;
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
  const save = async (changes) => {
    for (const [path, text] of Object.entries(changes)) {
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
  const run = async (state, operation, mod) => {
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
    treeOf: (state) => state.saved?.tree ?? base,
    read: (state, path) => git(["show", `${state.saved.tree}:${path}`]),
    // The same change as a shipped patch.
    async mod(id, changes) {
      const to = await save({ ...files, ...changes });
      return { id, name: id, patch: await git(["diff", base, to]) };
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
                if (!both) continue;
                for (const [gone, kept] of [
                  [a, b],
                  [b, a],
                ])
                  assert.equal(
                    treeOf(await run(both, "remove", gone)),
                    treeOf(alone.get(kept)),
                    `${first.id}, then ${second.id}, without ${gone.id}`,
                  );
              }
              assert.equal(trees[0], trees[1], "The order changes the result");
              if (!trees[0]) refused.push(`${app}: ${a.id} + ${b.id}`);
            }
        }),
      ),
    );
    assert.deepEqual(refused.toSorted(), rewriteTheSameCode);
  },
);

const menu = "menu([\n  open,\n  save,\n]);\n\nstart();\n";

test("Three mods can add to the same place", async (t) => {
  const { base, run, read, treeOf, mod } = await editor(t, { "a.ts": menu });
  const add = (line) =>
    mod(line, { "a.ts": menu.replace("  save,\n", `  save,\n  ${line},\n`) });
  const mods = [await add("print"), await add("copy"), await add("zoom")];
  for (const order of [
    [0, 1, 2],
    [2, 0, 1],
    [1, 2, 0],
  ]) {
    let state = {};
    for (const i of order) state = await run(state, "install", mods[i]);
    assert.equal(
      await read(state, "a.ts"),
      menu.replace("  save,\n", "  save,\n  copy,\n  print,\n  zoom,\n"),
    );
    for (const i of order) state = await run(state, "remove", mods[i]);
    assert.equal(treeOf(state), base);
  }
});

test("Mods never share a place with a person's own lines", async (t) => {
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
  await assert.rejects(run(first, "install", print), /conflicts with existing/);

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

test("Additions that need each other's context are refused", async (t) => {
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
    for (const [first, second] of [
      [a, b],
      [b, a],
    ])
      await assert.rejects(
        run(await run({}, "install", first), "install", second),
        /conflicts with existing/,
      );
});
