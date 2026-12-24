import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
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
import { packageForPatch, sourcePackages } from "../desktop/sourcePackages.ts";
import { createTransaction } from "../desktop/transaction.ts";

const mods = readdirSync("../../mods/figcraft", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => ({
    id: name,
    name,
    patch: readFileSync(`../../mods/figcraft/${name}/changes.patch`, "utf8"),
  }));

// The lines the patches expect to find, at their own line numbers. Unique
// filler keeps unrelated edits apart, so the guest is never downloaded.
function original() {
  const files = new Map();
  for (const { patch } of mods) {
    for (const diff of patch.split(/^diff --git /m).slice(1)) {
      if (diff.includes("\n--- /dev/null\n")) continue;
      const path = diff.slice(2, diff.indexOf(" b/"));
      const lines = files.get(path) ?? [];
      files.set(path, lines);
      for (const hunk of diff.split(/^@@ -/m).slice(1)) {
        const [header, ...body] = hunk.split("\n");
        let at = Number.parseInt(header, 10) - 1;
        for (const line of body.slice(0, -1)) {
          if (line.startsWith("+") || line.startsWith("\\")) continue;
          const old = line.slice(1);
          assert.ok(
            lines[at] === undefined || lines[at] === old,
            `FigCraft patches disagree about ${path}:${at + 1}`,
          );
          lines[at++] = old;
        }
      }
    }
  }
  return files;
}

// Desktop's own composer and transaction, with only the build left out.
async function editor(cwd, base, lane) {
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
            GIT_INDEX_FILE: join(cwd, ".git", `index-${lane}`),
          },
        },
        (error, stdout, stderr) =>
          error ? reject(new Error(stderr || error.message)) : resolve(stdout),
      );
      child.stdin.on("error", () => {});
      child.stdin.end(input ?? "");
    });
  const tree = async () => (await git(["write-tree"])).trim();
  if (!base) {
    await git(["add", "."]);
    base = await tree();
  }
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
        git([
          "diff",
          "--no-ext-diff",
          "--no-renames",
          "--no-textconv",
          "--full-index",
          from,
          to,
        ]),
      snapshot: async () => live,
      savedTree: async (saved) => saved?.tree ?? base,
      assertClean: async () => live,
      replace: async (_from, to) => {
        live = to;
      },
    };
    const { change, mods: receipts } = await composeEditorChange(
      repo,
      base,
      live,
      state.saved?.mods ?? [],
      { operation, patches: [mod], signal: new AbortController().signal },
    );
    await commit(state, repo, change, {
      build: async (built) => ({ tree: built, mods: receipts }),
      verify: async () => {},
      publish: async (_previous, published) => {
        next = published;
      },
      retire: async () => {},
    });
    return next;
  };
  return { base, run, treeOf: (state) => state.saved?.tree ?? base };
}

test("FigCraft mods can be added and removed in any order", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "figcraft-mods-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const [path, lines] of original()) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(
      join(cwd, path),
      Array.from(lines, (line, i) => line ?? `gap ${i}`).join("\n") + "\n",
    );
  }
  execFileSync("git", ["init", "-q"], { cwd });
  const first = await editor(cwd, undefined, "alone");
  const { base, treeOf } = first;

  const alone = new Map();
  for (const mod of mods) {
    const state = await first.run({}, "install", mod);
    assert.notEqual(treeOf(state), base);
    assert.equal(treeOf(await first.run(state, "remove", mod)), base);
    alone.set(mod, state);
  }

  const failures = [];
  const together = new Map();
  const jobs = mods.flatMap((a) =>
    mods.filter((b) => b !== a).map((b) => [a, b]),
  );
  await Promise.all(
    Array.from({ length: 6 }, async (_, lane) => {
      const { run } = await editor(cwd, base, lane);
      for (let job; (job = jobs.shift()); ) {
        const [a, b] = job;
        try {
          const both = await run(alone.get(a), "install", b);
          const pair = a.id < b.id ? a.id + b.id : b.id + a.id;
          assert.equal(
            treeOf(both),
            together.get(pair) ?? treeOf(both),
            "The order changes the result",
          );
          together.set(pair, treeOf(both));
          for (const [gone, kept] of [
            [a, b],
            [b, a],
          ]) {
            const left = await run(both, "remove", gone);
            assert.equal(treeOf(left), treeOf(alone.get(kept)));
          }
        } catch (error) {
          failures.push(`${a.id}, then ${b.id}: ${error.message}`);
        }
      }
    }),
  );
  assert.deepEqual(failures, []);

  // Every mod at once, and off again in the same order.
  let all;
  for (const order of [mods, mods.toReversed()]) {
    let state = {};
    for (const mod of order) state = await first.run(state, "install", mod);
    assert.equal(treeOf(state), (all ??= treeOf(state)));
    for (const mod of order) state = await first.run(state, "remove", mod);
    assert.equal(treeOf(state), base);
  }
});

test("Desktop finds every FigCraft mod by the patch it ships", () => {
  const packaged = Object.entries(sourcePackages).filter(
    ([, mod]) => mod.manifest.app === "figcraft",
  );
  assert.ok(packaged.some(([id]) => id === "figcraft-explode-layers"));
  for (const [id, mod] of packaged) {
    const digest = createHash("sha256")
      .update(readFileSync(`../../mods/figcraft/${id}/changes.patch`))
      .digest("hex");
    assert.equal(mod.patchId, digest, id + " has an outdated patchId");
    assert.equal(packageForPatch("figcraft", digest)?.manifest.id, id);
  }
});
