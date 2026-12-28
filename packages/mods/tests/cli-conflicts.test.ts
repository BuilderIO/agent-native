import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { rootOf, withLease } from "../src/runtime.ts";
import { cli, git, setup } from "./cli-fixture.ts";

function resolver(run: ReturnType<typeof setup>["run"], operation: string) {
  return (flag: string, code = 0) => run(["resolve", operation, flag], code);
}

test("clone, plan, apply, edit a real conflict, verify, remove and roll back without touching the original index", (t) => {
  const { home, call, mod, base, env } = setup(t);
  if (process.platform === "darwin") env.PATH = "/usr/bin:/bin";
  const { root } = call([
    "install",
    "example/fixture@" + base,
    "--dir",
    join(home, "my apps"),
  ]);
  const run = (args: string[], code = 0) => call(args, code, root);
  const first = mod("first"),
    second = mod("second");
  const original = join(root, "item.txt");
  writeFileSync(original, "staged\n");
  git(root, "add", "item.txt");
  writeFileSync(original, "personal\n");
  const staged = git(root, "write-tree");
  const plan = run(["add", first, "--plan"]);
  assert.equal(plan.state, "planned");
  assert.equal(run(["list"]).published, false);
  const one = run(["add", first]);
  assert.equal(git(root, "show", one.branch + ":item.txt"), "first");
  const clash = run(["add", second], 4);
  assert.match(clash.brief, /^```text\n[\s\S]+\n```$/);
  const plain = spawnSync(process.execPath, [cli, "add", second], {
    cwd: root,
    env,
    encoding: "utf8",
  });
  assert.equal(plain.status, 4);
  assert.match(
    plain.stderr,
    /^second doesn't fit .* Your app hasn't changed\./,
  );
  assert.ok(
    plain.stderr.includes("  /an-mod-add " + second + " --repo " + root),
  );
  assert.ok(plain.stderr.includes("  npx an-mod skills install"));
  assert.ok(!plain.stderr.includes("diff --git"));
  assert.equal(run(["status"]).commit, one.commit);
  const resolveOp = ["resolve", clash.operation];
  const file = join(clash.candidate, "item.txt");
  // Coarse timestamps can leave the same cached stat for a same-size rewrite.
  git(root, "config", "core.checkStat", "minimal");
  git(root, "config", "core.trustctime", "false");
  writeFileSync(file, "first and second initial\n");
  utimesSync(file, 1700000000, 1700000000);
  writeFileSync(join(clash.candidate, "extra"), "unsafe");
  run([...resolveOp, "--verify"], 2);
  rmSync(join(clash.candidate, "extra"));
  run([...resolveOp, "--verify"]);
  writeFileSync(file, "first and second changed\n");
  utimesSync(file, 1700000000, 1700000000);
  run([...resolveOp, "--commit"], 3);
  run([...resolveOp, "--verify"]);
  const two = run([...resolveOp, "--commit"]);
  assert.equal(two.mods[1].adapted, true);
  assert.equal(run([...resolveOp, "--commit"]).commit, two.commit);
  assert.equal(run(["remove", "second"]).payload, one.payload);
  const restored = run(["rollback"]);
  assert.equal(restored.payload, two.payload);
  const receipt = JSON.parse(
    readFileSync(
      join(root, ".git/agent-native/operations", restored.operation + ".json"),
      "utf8",
    ),
  );
  assert.equal(receipt.result, restored.commit);
  assert.deepEqual(
    receipt.stack,
    JSON.parse(
      git(root, "show", restored.commit + ":.agent-native/mods.lock.json"),
    ),
  );
  assert.equal(git(root, "rev-parse", "HEAD"), base);
  assert.equal(git(root, "write-tree"), staged);
  assert.equal(readFileSync(original, "utf8"), "personal\n");
  assert.equal(
    git(root, "show", one.branch + ":item.txt"),
    "first and second changed",
  );
});
test("apps can commit files that their own filter rules would rewrite", (t) => {
  const { home, call, mod, base } = setup(t, false, {
    ".gitattributes": "*.bin filter=media -text\nitem.txt filter=media\n",
    "clip.bin": "raw\n",
  });
  const { root } = call([
    "install",
    "example/fixture@" + base,
    "--dir",
    join(home, "my apps"),
  ]);
  git(root, "config", "filter.media.clean", "sed s/raw/pointer/");
  git(root, "config", "filter.media.smudge", "cat");
  git(root, "config", "filter.media.required", "true");
  const run = (args: string[], code = 0) => call(args, code, root);
  const one = run(["add", mod("first")]);
  const clash = run(["add", mod("second")], 4);
  writeFileSync(join(clash.candidate, "item.txt"), "first and second raw\n");
  run(["resolve", clash.operation, "--verify"]);
  const two = run(["resolve", clash.operation, "--commit"]);
  assert.equal(git(root, "show", two.commit + ":clip.bin"), "raw");
  // Files the mod changes still go through the app's own filters.
  assert.equal(
    git(root, "show", two.commit + ":item.txt"),
    "first and second pointer",
  );
  assert.ok(!existsSync(clash.candidate));
  assert.equal(run(["remove", "second"]).payload, one.payload);
});
test("a save during cleanup survives in apps with files their filters would rewrite", (t) => {
  for (const place of ["path", "folder"]) {
    const { home, repo, call, mod, env } = setup(t, false, {
      ".gitattributes": "*.bin filter=media -text\n",
      "clip.bin": "raw\n",
    });
    const [first, second] = [mod("first"), mod("second")];
    git(repo, "config", "filter.media.clean", "sed s/raw/pointer/");
    git(repo, "config", "filter.media.smudge", "cat");
    call(["add", first], 0, repo);
    const clash = call(["add", second], 4, repo);
    writeFileSync(join(clash.candidate, "item.txt"), "first and second\n");
    call(["resolve", clash.operation, "--verify"], 0, repo);
    utimesSync(join(clash.candidate, "clip.bin"), 1e9, 1e9);
    // Save the filtered file after the cleanup has read its bytes: into the
    // checkout before it moves, or to its old path right after.
    const wrapper = join(home, "git");
    writeFileSync(
      wrapper,
      `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1 $2" = "worktree move" ] && [ ! -e "$HOME/moved" ]; then
  touch "$HOME/moved"
  if [ "$PLACE" = folder ]; then echo late edit > "$3/clip.bin"; exec git "$@"; fi
  git "$@" || exit 1
  mkdir -p "$3" && echo late edit > "$3/clip.bin"
  exit 0
fi
exec git "$@"
`,
      { mode: 0o755 },
    );
    env.ORIGINAL_PATH = env.PATH;
    env.PATH = home + ":" + env.PATH;
    env.PLACE = place;
    const { error } = call(["resolve", clash.operation, "--commit"], 3, repo);
    assert.match(error, /Save the remaining edits/);
    assert.equal(
      readFileSync(join(clash.candidate, "clip.bin"), "utf8"),
      "late edit\n",
    );
  }
});
test("an app's own merge rules still ask for a manual resolution", (t) => {
  const text = (changes: Record<string, string> = {}) =>
    "abcdefghij"
      .split("")
      .map((l) => (changes[l] ?? l) + "\n")
      .join("");
  const { home, repo, call, mod, base } = setup(t, false, {
    ".gitattributes": "manual.txt merge=binary\n",
    "manual.txt": text(),
    "merged.txt": text(),
  });
  const { root } = call([
    "install",
    "example/fixture@" + base,
    "--dir",
    join(home, "my apps"),
  ]);
  const edit = (id: string, target: string, line: string) => {
    const dir = mod(id, target);
    writeFileSync(join(repo, target), text({ [line]: id }));
    writeFileSync(
      join(dir, "changes.patch"),
      git(repo, "diff", "--full-index") + "\n",
    );
    git(repo, "checkout", "--", target);
    return dir;
  };
  // Neighboring edits need a three-way merge. Only one file allows it.
  call(["add", edit("merged-one", "merged.txt", "c")], 0, root);
  call(["add", edit("merged-two", "merged.txt", "e")], 0, root);
  call(["add", edit("manual-one", "manual.txt", "c")], 0, root);
  call(["add", edit("manual-two", "manual.txt", "e")], 4, root);
});
test("conflict resolution preserves separately staged edits in the detached candidate", (t) => {
  const { repo, run, mod, home, env } = setup(t);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(["add", mod("second")], 4);
  const resolve = resolver(run, operation);
  const file = join(candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  resolve("--verify");
  for (const path of [file, join(candidate, "README.md")]) {
    const original = readFileSync(path);
    writeFileSync(path, "staged draft\n");
    git(candidate, "add", path);
    const staged = git(candidate, "write-tree");
    writeFileSync(path, original);
    for (const flag of ["--verify", "--commit"]) {
      resolve(flag, 3);
      assert.equal(git(candidate, "write-tree"), staged);
      assert.deepEqual(readFileSync(path), original);
      assert.equal(git(repo, "rev-parse", first.branch), first.commit);
    }
    git(candidate, "add", path);
  }
  // Let another Git client stage a draft after the first index comparison.
  const wrapper = join(home, "git");
  writeFileSync(
    wrapper,
    `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1 $2" = "diff --cached" ] && [ ! -e "$HOME/staged" ]; then
  git "$@" || exit 1
  unset GIT_INDEX_FILE
  draft=$(echo concurrent | git hash-object -w --stdin) || exit 1
  git update-index --cacheinfo "100644,$draft,item.txt" && touch "$HOME/staged"
  exit $?
fi
exec git "$@"
`,
    { mode: 0o755 },
  );
  env.ORIGINAL_PATH = env.PATH;
  env.PATH = home + ":" + env.PATH;
  resolve("--commit", 3);
  assert.equal(git(candidate, "show", ":item.txt"), "concurrent");
  assert.equal(readFileSync(file, "utf8"), "first and second\n");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  git(candidate, "add", file);
  assert.equal(resolve("--commit").mods.length, 2);
});
test("retry after a crash during staging recovers only the mod writer's index lock", (t) => {
  const { home, repo, call, mod, env } = setup(t);
  const first = call(["add", mod("first")], 0, repo);
  const { candidate, operation } = call(["add", mod("second")], 4, repo);
  const file = join(candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  const verify = ["resolve", operation, "--verify"];
  const lock =
    git(
      candidate,
      "rev-parse",
      "--path-format=absolute",
      "--git-path",
      "index",
    ) + ".lock";
  const hook = join(home, "interrupt.mjs");
  writeFileSync(
    hook,
    `import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
const rename = fs.renameSync;
fs.renameSync = (from, to) => {
  if (from === ${JSON.stringify(lock)}) process.kill(process.pid, "SIGKILL");
  return rename(from, to);
};
syncBuiltinESMExports();
`,
  );
  const crash = () => {
    const result = spawnSync(
      process.execPath,
      ["--import", hook, cli, ...verify],
      {
        cwd: repo,
        env,
      },
    );
    assert.equal(result.signal, "SIGKILL");
    assert.equal(git(repo, "rev-parse", first.branch), first.commit);
    assert.equal(readFileSync(file, "utf8"), "first and second\n");
    return readFileSync(lock);
  };
  crash();
  // A previous Git child may still own the old per-operation staging path.
  const interrupted = join(
    rootOf(repo).common,
    "agent-native",
    operation + ".index.lock",
  );
  writeFileSync(interrupted, "partial index", { flag: "wx" });
  assert.equal(call(verify, 0, repo).state, "verified");
  assert.equal(readFileSync(interrupted, "utf8"), "partial index");
  const contents = crash();
  rmSync(lock);
  writeFileSync(lock, contents, { flag: "wx" });
  call(verify, 3, repo);
  assert.deepEqual(readFileSync(lock), contents);
  rmSync(lock);
  assert.equal(
    call(["resolve", operation, "--commit"], 0, repo).mods.length,
    2,
  );
});

test("a failed ref update cannot turn verification into publication or replay an older edit", (t) => {
  const { repo, run, mod } = setup(t);
  const one = run(["add", mod("first")]);
  const clash = run(["add", mod("second")], 4);
  const file = join(clash.candidate, "item.txt");
  const resolve = resolver(run, clash.operation);

  writeFileSync(file, "first and second\n");
  resolve("--verify");
  const lock = join(rootOf(repo).common, "refs/heads", one.branch + ".lock");
  writeFileSync(lock, "", { flag: "wx" });
  assert.match(resolve("--commit", 1).error, /cannot lock ref/);
  rmSync(lock);
  assert.equal(run(["status"]).commit, one.commit);

  git(clash.candidate, "switch", "-qc", "personal");
  writeFileSync(file, "staged personal edit\n");
  git(clash.candidate, "add", "item.txt");
  writeFileSync(file, "first and second\n");
  for (const flag of ["--verify", "--commit"]) {
    resolve(flag, 3);
    assert.equal(
      git(clash.candidate, "show", ":item.txt"),
      "staged personal edit",
    );
    assert.equal(git(repo, "rev-parse", one.branch), one.commit);
  }
  git(clash.candidate, "switch", "-q", "--detach");
  git(clash.candidate, "add", "item.txt");

  writeFileSync(file, "first and second revised\n");
  resolve("--commit", 3);
  assert.equal(resolve("--verify").state, "verified");
  assert.equal(run(["status"]).commit, one.commit);
  const result = resolve("--commit");
  assert.equal(
    git(repo, "show", result.branch + ":item.txt"),
    "first and second revised",
  );
  assert.equal(existsSync(clash.candidate), false);
  assert.equal(run(["rollback"]).payload, one.payload);
});
for (const phase of ["--verify", "--commit"]) {
  test(`switching the original branch during ${phase} keeps a multi-mod conflict retryable`, (t) => {
    const { repo, run, mod } = setup(t);
    const first = run(["add", mod("first")]);
    const { candidate, operation } = run(
      ["add", mod("second"), mod("third", "README.md")],
      4,
    );
    writeFileSync(join(candidate, "item.txt"), "first and second\n");
    const resolve = resolver(run, operation);
    if (phase === "--commit") resolve("--verify");

    // Switch to another branch at the same commit while Git stages the candidate.
    git(repo, "branch", "other");
    const hook = join(rootOf(repo).common, "hooks", "post-index-change");
    writeFileSync(
      hook,
      '#!/bin/sh\ngit --git-dir="$HOME/fixture/.git" symbolic-ref HEAD refs/heads/other\n',
      { mode: 0o755 },
    );
    resolve(phase, 3);
    rmSync(hook);
    assert.equal(git(repo, "branch", "--show-current"), "other");
    assert.equal(git(repo, "rev-parse", first.branch), first.commit);
    git(repo, "switch", "-q", "main");
    assert.equal(resolve("--verify").state, "verified");
    assert.equal(run(["status"]).commit, first.commit);
    assert.deepEqual(
      resolve("--commit").mods.map((m: { id: string; adapted: boolean }) => [
        m.id,
        m.adapted,
      ]),
      [
        ["first", false],
        ["second", true],
        ["third", false],
      ],
    );
  });
}
// Leave Git's real index and working files in place, but interrupt the
// writer before it can record either a clean apply or a new conflict.
function interruptApply(
  home: string,
  env: NodeJS.ProcessEnv,
  resolve: (flag: string, code: number) => void,
) {
  const wrapper = join(home, "git");
  writeFileSync(
    wrapper,
    `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1 $2" = "apply --index" ]; then
  shift
  git apply --3way "$@" 2>/dev/null
  exit 1
fi
exec git "$@"
`,
    { mode: 0o755 },
  );
  env.ORIGINAL_PATH = env.PATH;
  env.PATH = home + ":" + env.PATH;
  resolve("--commit", 1);
  env.PATH = env.ORIGINAL_PATH;
}
test("retry reports the next conflict after Git wrote it before the interruption", (t) => {
  const { repo, run, mod, home, env } = setup(t);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(["add", mod("second"), mod("third")], 4);
  const file = join(candidate, "item.txt");
  const resolve = resolver(run, operation);
  writeFileSync(file, "first and second\n");
  resolve("--verify");
  interruptApply(home, env, resolve);
  assert.ok(git(candidate, "ls-files", "-u", "item.txt"));
  const note = join(candidate, "README.md");
  writeFileSync(note, "private draft\n");
  git(candidate, "add", note);
  writeFileSync(note, "baseline\n");
  resolve("--commit", 3);
  assert.equal(git(candidate, "show", ":README.md"), "private draft");
  git(candidate, "add", note);
  const edited = "first and second with third\n";
  writeFileSync(file, edited);
  const next = resolve("--commit", 4);
  assert.equal(next.failed, "third");
  assert.equal(next.operation, operation);
  assert.equal(next.candidate, candidate);
  assert.equal(readFileSync(file, "utf8"), edited);
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  assert.equal(resolve("--verify").state, "verified");
  const result = resolve("--commit");
  assert.deepEqual(
    result.mods.map((m: { id: string; adapted: boolean }) => [m.id, m.adapted]),
    [
      ["first", false],
      ["second", true],
      ["third", true],
    ],
  );
  assert.equal(git(repo, "show", result.commit + ":item.txt"), edited.trim());
});
test("retry accepts a staged resolution among interrupted conflicts without losing a separate draft", (t) => {
  const { repo, run, mod, home, env } = setup(t);
  const note = join(repo, "README.md");
  writeFileSync(note, "first note\n");
  const first = mod("first");
  writeFileSync(note, "third note\n");
  const third = mod("third");
  writeFileSync(note, "baseline\n");
  const installed = run(["add", first]);
  const { candidate, operation } = run(["add", mod("second"), third], 4);
  const resolve = resolver(run, operation);
  const file = join(candidate, "item.txt");
  writeFileSync(file, "first and second\n");
  resolve("--verify");
  interruptApply(home, env, resolve);
  const other = join(candidate, "README.md");
  writeFileSync(other, "separate draft\n");
  git(candidate, "add", other);
  writeFileSync(other, "first and third notes\n");
  resolve("--verify", 3);
  assert.equal(git(candidate, "show", ":README.md"), "separate draft");
  assert.equal(readFileSync(other, "utf8"), "first and third notes\n");
  git(candidate, "add", other);
  const index = git(candidate, "ls-files", "--stage");
  assert.equal(resolve("--commit", 4).failed, "third");
  assert.equal(git(candidate, "ls-files", "--stage"), index);
  assert.equal(git(repo, "rev-parse", installed.branch), installed.commit);
  resolve("--verify", 2);
  writeFileSync(file, "first and second and third\n");
  assert.equal(resolve("--verify").state, "verified");
  const { commit } = resolve("--commit");
  assert.equal(
    git(repo, "show", commit + ":README.md"),
    "first and third notes",
  );
  assert.equal(
    git(repo, "show", commit + ":item.txt"),
    "first and second and third",
  );
});
test("a conflict can adapt clean files from the same patch without replacing staged drafts", (t) => {
  const { repo, run, mod } = setup(t);
  const first = run(["add", mod("first")]);
  const note = join(repo, "README.md");
  writeFileSync(note, "second note\n");
  const second = mod("second");
  writeFileSync(note, "baseline\n");
  const { candidate, operation } = run(["add", second], 4);
  const resolve = resolver(run, operation);
  const clean = join(candidate, "README.md");
  assert.equal(git(candidate, "show", ":README.md"), "second note");
  writeFileSync(join(candidate, "item.txt"), "first and second\n");
  writeFileSync(clean, "private draft\n");
  git(candidate, "add", "README.md");
  writeFileSync(clean, "edited note\n");
  resolve("--verify", 3);
  assert.equal(git(candidate, "show", ":README.md"), "private draft");
  assert.equal(readFileSync(clean, "utf8"), "edited note\n");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  writeFileSync(clean, "second note\n");
  git(candidate, "add", "README.md");
  writeFileSync(clean, "edited note\n");
  assert.equal(resolve("--verify").state, "verified");
  const result = resolve("--commit");
  assert.equal(git(repo, "show", result.commit + ":README.md"), "edited note");
  assert.equal(
    git(repo, "show", result.commit + ":item.txt"),
    "first and second",
  );
});
test("retry keeps a clean trailing mod distinct from the resolved conflict", (t) => {
  const { repo, run, mod, home, env } = setup(t);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(
    ["add", mod("second"), mod("third", "README.md")],
    4,
  );
  writeFileSync(join(candidate, "item.txt"), "first and second\n");
  const resolve = resolver(run, operation);
  resolve("--verify");
  interruptApply(home, env, resolve);
  assert.equal(git(candidate, "show", ":README.md"), "third");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  const file = join(candidate, "README.md");
  writeFileSync(file, "third with a private draft\n");
  git(candidate, "add", file);
  writeFileSync(file, "third\n");
  resolve("--commit", 3);
  assert.equal(
    git(candidate, "show", ":README.md"),
    "third with a private draft",
  );
  git(candidate, "add", file);
  assert.equal(resolve("--verify").state, "verified");
  assert.equal(git(repo, "rev-parse", first.branch), first.commit);
  const lock = join(rootOf(repo).common, "refs/heads", first.branch + ".lock");
  writeFileSync(lock, "", { flag: "wx" });
  assert.match(resolve("--commit", 1).error, /cannot lock ref/);
  rmSync(lock);
  assert.equal(resolve("--verify").state, "verified");
  assert.deepEqual(
    resolve("--commit").mods.map((m: { id: string; adapted: boolean }) => [
      m.id,
      m.adapted,
    ]),
    [
      ["first", false],
      ["second", true],
      ["third", false],
    ],
  );
});
test("retry after publication preserves newer candidate edits and finishes cleanup once", (t) => {
  const { repo, run, mod } = setup(t);
  const first = run(["add", mod("first")]);
  const { candidate, operation } = run(["add", mod("second")], 4);
  const file = join(candidate, "item.txt");
  const resolve = resolver(run, operation);
  writeFileSync(file, "first and second\n");
  resolve("--verify");

  // Block cleanup after Git has already advanced the review branch.
  git(repo, "worktree", "lock", candidate);
  resolve("--commit", 1);
  const published = git(repo, "rev-parse", first.branch);
  assert.equal(git(repo, "show", published + ":item.txt"), "first and second");
  git(repo, "worktree", "unlock", candidate);

  writeFileSync(file, "later edit\n");
  resolve("--commit", 3);
  assert.equal(readFileSync(file, "utf8"), "later edit\n");
  assert.equal(git(repo, "rev-parse", first.branch), published);
  git(candidate, "add", "item.txt");
  writeFileSync(file, "first and second\n");
  resolve("--verify", 3);
  assert.equal(git(candidate, "show", ":item.txt"), "later edit");
  git(candidate, "add", "item.txt");
  const note = join(candidate, "note");
  writeFileSync(note, "keep");
  resolve("--commit", 3);
  assert.equal(readFileSync(note, "utf8"), "keep");
  rmSync(note);
  assert.equal(resolve("--commit").commit, published);
  assert.equal(existsSync(candidate), false);
  assert.equal(resolve("--commit").commit, published);
  assert.equal(run(["rollback"]).payload, first.payload);
});
test("retry after a stopped writer removes only its clean unpublished checkout", (t) => {
  if (process.platform !== "linux" && process.platform !== "darwin")
    return t.skip("Lease recovery requires a boot identifier");
  const { repo, call, mod, env } = setup(t);
  const common = rootOf(repo).common;
  const runtime = new URL("../src/runtime.ts", import.meta.url).href;
  const stop = () => {
    const child = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { withLease } from ${JSON.stringify(runtime)};
         withLease(".git", () => process.exit(17));`,
      ],
      { cwd: repo, env },
    );
    assert.equal(child.status, 17, child.stderr.toString());
    const { id } = JSON.parse(
      readFileSync(join(common, "agent-native/writer/owner"), "utf8"),
    );
    const candidate = join(common, "agent-native/candidates", id);
    git(repo, "worktree", "add", "-q", "--detach", candidate);
    return candidate;
  };
  const edited = stop();
  writeFileSync(join(edited, "item.txt"), "personal");
  const abandoned = stop();
  const first = mod("first");
  call(["add", first, "--plan"], 0, repo);
  assert.ok(existsSync(abandoned));
  call(["add", first], 0, repo);
  assert.equal(existsSync(abandoned), false);
  assert.equal(readFileSync(join(edited, "item.txt"), "utf8"), "personal");
  assert.ok(!git(repo, "worktree", "list", "--porcelain").includes(abandoned));
});
test("a linked checkout cannot take the live writer's lease", (t) => {
  const { home, repo, call, mod } = setup(t);
  const linked = join(home, "linked");
  git(repo, "worktree", "add", "-q", "--detach", linked);
  const dir = mod("first");
  withLease(rootOf(repo).common, () => {
    assert.equal(call(["add", dir], 3, linked).state, "busy_or_stale");
  });
  assert.equal(call(["status"], 0, linked).published, false);
});
