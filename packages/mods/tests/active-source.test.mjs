import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const { ensureActiveSource, openApp } = await import("../src/apps.ts");
const { activeSource, registry } = await import("../src/registry.ts");
const { brandedProduct } = await import("../src/native.ts");
const { hash, rootOf, save } = await import("../src/runtime.ts");

const savedEnv = { ...process.env };
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_COUNT: "0",
  GIT_AUTHOR_NAME: "Fixture",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "Fixture",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
  GIT_TERMINAL_PROMPT: "0",
});

const git = (cwd, ...args) =>
  execFileSync("git", args.flat(), {
    cwd,
    encoding: "utf8",
    env: process.env,
  }).trim();

// A managed install plus a published mods commit, built directly with Git
// plumbing: these tests cover the launch/source layer, not the transaction.
function setup(t, { id = "fixture", product = false } = {}) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-source-")));
  const previousHome = process.env.HOME;
  process.env.HOME = home; // guard:allow-env-mutation - test fixture isolates HOME per test
  t.after(() => {
    process.env.HOME = previousHome; // guard:allow-env-mutation - restore HOME after the test
    rmSync(home, { recursive: true, force: true });
  });
  const src = join(home, "src");
  mkdirSync(src);
  git(src, "init", "-q", "-b", "main");
  writeFileSync(join(src, "item.txt"), "original\n");
  writeFileSync(join(src, ".gitignore"), "node_modules/\n");
  writeFileSync(
    join(src, "package.json"),
    JSON.stringify({ scripts: { start: "node start.js" } }),
  );
  writeFileSync(
    join(src, "start.js"),
    'require("node:fs").writeFileSync(process.env.HOME + "/ran", process.cwd() + "\\n" + require("node:fs").readFileSync("item.txt", "utf8"))',
  );
  if (product)
    writeFileSync(
      join(src, "product.json"),
      JSON.stringify(
        {
          nameShort: "Code - OSS",
          nameLong: "Code - OSS",
          applicationName: "code-oss",
          dataFolderName: ".vscode-oss",
          sharedDataFolderName: ".vscode-oss-shared",
          darwinBundleIdentifier: "com.visualstudio.code.oss",
        },
        null,
        2,
      ) + "\n",
    );
  git(src, "add", ".");
  git(src, "commit", "-qm", "Base");
  const base = git(src, "rev-parse", "HEAD");

  const appsDir = join(home, "apps");
  mkdirSync(appsDir, { recursive: true });
  const root = join(appsDir, id);
  git(home, "clone", "-q", src, root);
  git(
    root,
    "remote",
    "set-url",
    "origin",
    "https://github.com/example/" + id + ".git",
  );
  const marker = join(root, ".git", "agent-native", "base.json");
  mkdirSync(join(root, ".git/agent-native"), { recursive: true });
  writeFileSync(marker, JSON.stringify({ base, recipe: [] }));
  const app = {
    id,
    name: id,
    root,
    base,
    recipe: [],
    launch: ["npm", "run", "start"],
    setup: ["npm", "install", "--ignore-scripts"],
  };
  save(registry(root), app);

  function publish(item) {
    const work = join(home, "publish-" + hash(item).slice(0, 8));
    git(root, ["worktree", "add", "-q", "--detach", work, base]);
    try {
      writeFileSync(join(work, "item.txt"), item + "\n");
      const commit = (() => {
        git(work, "add", ".");
        return git(
          work,
          "commit-tree",
          git(work, ["write-tree"]),
          "-p",
          base,
          "-m",
          "mod",
        );
      })();
      const tree = git(work, ["rev-parse", commit + "^{tree}"]);
      const lock = {
        schemaVersion: 1,
        upstream: base,
        repo: "example/" + id,
        stock: git(root, ["rev-parse", base + "^{tree}"]),
        payload: tree,
        mods: [
          {
            id: "mymod",
            source: "local:test",
            base,
            digest: hash(item),
            commit,
            intent: "test",
            checks: [{ file: "item.txt", includes: item }],
            adapted: false,
          },
        ],
        recipe: [],
      };
      mkdirSync(join(work, ".agent-native"), { recursive: true });
      writeFileSync(
        join(work, ".agent-native/mods.lock.json"),
        JSON.stringify(lock),
      );
      git(work, "add", ".agent-native/mods.lock.json");
      const withLock = git(work, [
        "commit-tree",
        git(work, ["write-tree"]),
        "-p",
        commit,
        "-m",
        "lock",
      ]);
      const { common } = rootOf(root);
      mkdirSync(join(common, "agent-native", "operations"), {
        recursive: true,
      });
      const branch = git(root, ["branch", "--show-current"]) || base;
      git(root, [
        "update-ref",
        "refs/heads/agent-native/mods/" + hash(branch).slice(0, 16),
        withLock,
      ]);
      return withLock;
    } finally {
      git(root, ["worktree", "remove", "--force", work]);
    }
  }
  return { home, appsDir, root, base, app, publish, src };
}

function captureErrors() {
  const lines = [];
  const original = console.error;
  console.error = (...args) => lines.push(args.join(" "));
  return {
    lines,
    restore: () => {
      console.error = original;
    },
  };
}

test("activeSource derives the visible sibling and keeps odd roots", () => {
  assert.equal(
    activeSource({ id: "fixture", root: "/apps/fixture" }),
    "/apps/fixture-source",
  );
  assert.equal(
    activeSource({ id: "fixture", root: "/mine/elsewhere" }),
    "/mine/elsewhere",
  );
});

test("managed modded app opens from the one visible editable source", async (t) => {
  const { home, root, app, publish } = setup(t);
  publish("mymod");
  const source = join(home, "apps", "fixture-source");
  const seen = captureErrors();
  let result;
  try {
    result = await openApp(app, true);
  } finally {
    seen.restore();
  }
  assert.equal(result.source, source);
  assert.equal(result.cwd, source);
  assert.ok(
    !source.split("/").includes(".git"),
    "source must not hide in .git",
  );
  assert.equal(realpathSync(source), source);
  assert.equal(readFileSync(join(source, "item.txt"), "utf8"), "mymod\n");
  assert.equal(readFileSync(join(root, "item.txt"), "utf8"), "original\n");
  assert.match(readFileSync(join(home, "ran"), "utf8"), /^.+\n/);
  assert.ok(readFileSync(join(home, "ran"), "utf8").startsWith(source + "\n"));
  assert.ok(
    seen.lines.some((l) =>
      l.includes("Preparing editable source in " + source),
    ),
  );

  // Edits in the visible source stay live on the next open.
  writeFileSync(join(source, "item.txt"), "edited\n");
  writeFileSync(join(source, "mine.txt"), "keep me\n");
  const again = captureErrors();
  let reopened;
  try {
    reopened = await openApp(app, true);
  } finally {
    again.restore();
  }
  assert.equal(reopened.cwd, source);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), source + "\nedited\n");
  assert.equal(readFileSync(join(source, "mine.txt"), "utf8"), "keep me\n");
  assert.ok(again.lines.some((l) => l.includes("Reusing editable source")));
});

test("clean source syncs to a new mods commit and keeps the warm build cache", async (t) => {
  const { home, root, app, publish } = setup(t);
  publish("mymod");
  const source = activeSource(app);
  await openApp(app, true);
  mkdirSync(join(source, "node_modules"), { recursive: true });
  writeFileSync(join(source, "node_modules/sentinel"), "warm\n");
  const next = publish("mymod2");
  const result = await openApp({ ...app }, true, next);
  assert.equal(result.cwd, source);
  assert.equal(git(source, ["rev-parse", "HEAD"]), next);
  assert.equal(readFileSync(join(source, "item.txt"), "utf8"), "mymod2\n");
  assert.equal(
    readFileSync(join(source, "node_modules/sentinel"), "utf8"),
    "warm\n",
  );
  assert.equal(readFileSync(join(root, "item.txt"), "utf8"), "original\n");
  assert.ok(home);
});

test("user edits block the sync but the current working app still opens", async (t) => {
  const { home, app, publish } = setup(t);
  publish("mymod");
  const source = activeSource(app);
  await openApp(app, true);
  writeFileSync(join(source, "item.txt"), "my edit\n");
  writeFileSync(join(source, "mine.txt"), "keep me\n");
  const next = publish("mymod2");
  const seen = captureErrors();
  let result;
  try {
    result = await openApp({ ...app }, true, next);
  } finally {
    seen.restore();
  }
  // The new working app opens from the fallback copy, and `source`
  // reports that actually-opened folder, never the preserved one.
  assert.notEqual(result.cwd, source);
  assert.equal(result.source, result.cwd);
  assert.equal(git(result.cwd, ["rev-parse", "HEAD"]), next);
  assert.equal(
    readFileSync(join(home, "ran"), "utf8"),
    result.cwd + "\nmymod2\n",
  );
  // …and the person's edits in the visible source are untouched.
  assert.equal(readFileSync(join(source, "item.txt"), "utf8"), "my edit\n");
  assert.equal(readFileSync(join(source, "mine.txt"), "utf8"), "keep me\n");
  assert.notEqual(git(source, ["rev-parse", "HEAD"]), next);
  assert.ok(seen.lines.some((l) => l.includes("are untouched")));

  // Once clean, the visible source catches up on the next open.
  git(source, ["checkout", "-q", "HEAD", "--", "item.txt"]);
  rmSync(join(source, "mine.txt"));
  const caught = await openApp({ ...app }, true, next);
  assert.equal(caught.cwd, source);
  assert.equal(git(source, ["rev-parse", "HEAD"]), next);
});

test("a foreign folder at the source path is never touched", async (t) => {
  const { home, appsDir, app, publish } = setup(t);
  publish("mymod");
  const source = join(appsDir, "fixture-source");
  mkdirSync(source, { recursive: true });
  writeFileSync(join(source, "precious.txt"), "not yours\n");
  const seen = captureErrors();
  let result;
  try {
    result = await openApp(app, true);
  } finally {
    seen.restore();
  }
  assert.notEqual(result.cwd, source);
  assert.equal(result.source, result.cwd);
  assert.equal(
    readFileSync(join(source, "precious.txt"), "utf8"),
    "not yours\n",
  );
  assert.ok(readFileSync(join(home, "ran"), "utf8").includes("mymod"));
  assert.ok(
    seen.lines.some((l) => l.includes("Keeping " + source + " untouched")),
  );
});

test("a user-owned custom checkout is its source and is never moved", async (t) => {
  const { home, root, publish } = setup(t);
  publish("mymod");
  const custom = {
    id: "fixture",
    name: "fixture",
    root,
    base: git(root, ["rev-parse", "HEAD"]),
    recipe: [],
    launch: ["npm", "run", "start"],
    setup: ["npm", "install", "--ignore-scripts"],
  };
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ scripts: { dev: "mine" } }),
  );
  const before = git(root, ["rev-parse", "HEAD"]);
  const result = await openApp(custom, true, undefined, false);
  // The opened folder is the verified detached copy, not the user's root.
  assert.equal(result.source, result.cwd);
  assert.notEqual(result.cwd, root);
  assert.equal(git(root, ["rev-parse", "HEAD"]), before);
  assert.equal(
    readFileSync(join(root, "package.json"), "utf8"),
    JSON.stringify({ scripts: { dev: "mine" } }),
  );
  assert.ok(readFileSync(join(home, "ran"), "utf8").includes("mymod"));
});

test("launcher branding alone does not block a source sync", (t) => {
  const { app, publish } = setup(t, { id: "vscode", product: true });
  const first = publish("mymod");
  const source = activeSource(app);
  assert.equal(ensureActiveSource(app, first).cwd, source);
  // Simulate the launcher branding product.json in the source folder.
  const productPath = join(source, "product.json");
  const stock = readFileSync(join(source, "product.json"), "utf8");
  writeFileSync(productPath, brandedProduct(stock));
  const next = publish("mymod2");
  const synced = ensureActiveSource(app, next);
  assert.equal(synced.cwd, source);
  assert.equal(git(source, ["rev-parse", "HEAD"]), next);
  // The new commit shares this branding, so it rides along untouched
  // (a warm build for either commit expects exactly this content).
  assert.equal(readFileSync(productPath, "utf8"), brandedProduct(stock));
  assert.equal(readFileSync(join(source, "item.txt"), "utf8"), "mymod2\n");
  assert.ok(existsSync(source));
});

process.env.HOME = savedEnv.HOME; // guard:allow-env-mutation - restore HOME after the suite

test("T3 uses one explicit home without seeding personal data when the mod changes", async (t) => {
  const { home, root, app, publish } = setup(t, { id: "t3" });
  const runner = join(home, "runner.mjs");
  writeFileSync(
    runner,
    'import {writeFileSync} from "node:fs"; writeFileSync(process.env.HOME+"/args.json", JSON.stringify(process.argv.slice(2)));',
  );
  const expected = join(rootOf(root).common, "agent-native", "t3-home");
  for (const change of ["first", "second"]) {
    publish(change);
    await openApp(
      { ...app, launch: [process.execPath, runner, "dev"], setup: [] },
      true,
    );
    assert.deepEqual(
      JSON.parse(readFileSync(join(home, "args.json"), "utf8")),
      ["dev", "--browser", "--home-dir", expected, "--no-seed"],
    );
  }
});

test("retry never opens an interrupted source checkout or overwrites files left there", (t) => {
  const { home, root, app, base } = setup(t);
  const hooks = join(home, "hooks");
  mkdirSync(hooks);
  git(root, "config", "core.hooksPath", hooks);
  // Leave the correct HEAD and an incomplete tree, as a kill during checkout can.
  writeFileSync(
    join(hooks, "post-checkout"),
    `#!/bin/sh
set -eu
if [ ! -e "$HOME/interrupted" ]; then
  pwd -P > "$HOME/interrupted"
  rm item.txt
  echo mine > personal.txt
  exit 1
fi
`,
    { mode: 0o755 },
  );
  ensureActiveSource(app, base);
  const partial = readFileSync(join(home, "interrupted"), "utf8").trim();
  assert.equal(git(partial, "rev-parse", "HEAD"), base);
  const retry = ensureActiveSource(app, base);
  assert.equal(retry.cwd, activeSource(app));
  assert.equal(readFileSync(join(retry.cwd, "item.txt"), "utf8"), "original\n");
  assert.equal(readFileSync(join(partial, "personal.txt"), "utf8"), "mine\n");
});

test("a pre-upgrade install without a setup record opens offline", async (t) => {
  const { home, app, publish } = setup(t);
  const commit = publish("existing");
  const { cwd } = ensureActiveSource(app, commit);
  mkdirSync(join(cwd, "node_modules"));
  const offline = {
    ...app,
    setup: [process.execPath, "-e", "process.exit(44)"],
    launch: [process.execPath, "start.js"],
  };
  await openApp(offline, true);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), cwd + "\nexisting\n");
});
