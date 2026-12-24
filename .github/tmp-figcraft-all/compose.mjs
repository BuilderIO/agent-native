// Adds the mods one after another with Desktop's own composer and transaction (without its build),
// then checks the result out. Usage: compose.mjs <this repo> <figcraft checkout> "<mod> <mod> …"
import { execFile } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [, , code, cwd, order] = process.argv;
const desk = join(code, "packages/mods/desktop");
const { createModComposer } = await import(pathToFileURL(join(desk, "AdaptedMods.ts")));
const { createTransaction } = await import(pathToFileURL(join(desk, "transaction.ts")));
const dir = join(code, "mods/figcraft");
const git = (args, input) => new Promise((ok, no) => {
  const p = execFile("git", ["-c", "core.hooksPath=/dev/null", ...args], { cwd, encoding: "utf8", maxBuffer: 64e6 },
    (e, out, err) => (e ? no(new Error(err || e.message)) : ok(out)));
  p.stdin.end(input ?? "");
});
const tree = async () => (await git(["write-tree"])).trim();
await git(["read-tree", "HEAD"]);
for (const f of readdirSync(dir).filter((f) => f.endsWith(".patch")).sort())
  await git(["apply", "--cached", "--whitespace=nowarn", "-"], readFileSync(join(dir, f), "utf8"));
const base = await tree();
const conflict = (f) => new Error(f.message, { cause: f.cause });
const blocked = (k, o) => new Error("blocked: " + k, o);
const { composeEditorChange } = createModComposer({ reviewedBlock: blocked, conflict, extractPatchFiles: () => undefined });
const commit = createTransaction({ blocked, conflict, changed: conflict, failure: (_k, m, o) => new Error(m, o) });
let state = {};
for (const id of order.split(" ").filter(Boolean)) {
  let live = state.saved?.tree ?? base;
  const repo = {
    indexed: git, tree,
    patch: (a, b) => git(["diff", "--no-ext-diff", "--no-renames", "--no-textconv", "--full-index", a, b]),
    snapshot: async () => live, savedTree: async (s) => s?.tree ?? base, assertClean: async () => live,
    replace: async (_from, to) => { live = to; },
  };
  const patch = readFileSync(join(dir, id, "changes.patch"), "utf8");
  const { change, mods } = await composeEditorChange(repo, base, live, state.saved?.mods ?? [],
    { operation: "install", patches: [{ id, name: id, patch }], signal: new AbortController().signal });
  await commit(state, repo, change, {
    build: async (t) => ({ tree: t, mods }), verify: async () => {}, publish: async (_o, n) => { state = n; }, retire: async () => {},
  });
  console.log("added", id, state.saved.tree);
}
await git(["read-tree", state.saved?.tree ?? base]);
await git(["checkout-index", "--all", "--force"]);
