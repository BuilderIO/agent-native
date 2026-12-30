import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { cli, git, setup } from "./cli-fixture.ts";

function personalCommit(root: string) {
  writeFileSync(join(root, "work.txt"), "personal");
  git(root, "add", "work.txt");
  git(
    root,
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-qm",
    "My work",
  );
  return git(root, "rev-parse", "HEAD");
}

type SavedModSet = { branch: string; commit: string; recover: string };
function recover(
  report: { brief?: string; error?: string },
  saved: SavedModSet,
  env: NodeJS.ProcessEnv,
  home: string,
) {
  const message = report.brief ?? report.error;
  assert.ok(message);
  assert.ok(message.includes(saved.branch));
  assert.ok(message.includes(saved.recover));
  execFileSync("/bin/sh", ["-ec", saved.recover], {
    env,
    cwd: home,
    stdio: "pipe",
  });
}

test("detached commits keep saved mods visible and block unmodified launches and changes", (t) => {
  const { home, call, mod, env, base } = setup(t, true);
  const parent = join(home, "My apps' folder");
  const { root } = call([
    "install",
    "example/fixture",
    "--dir",
    parent,
    "--no-setup",
  ]);
  const first = call(["add", mod("first"), "--repo", root]);
  const personal = personalCommit(root);
  writeFileSync(join(root, "draft.txt"), "draft");
  const status = () => call(["status", "--repo", root]);
  const dirty = status();
  assert.match(dirty.brief, /commit or stash/i);
  assert.equal(readFileSync(join(root, "draft.txt"), "utf8"), "draft");
  rmSync(join(root, "draft.txt"));
  const report = status();
  assert.equal(report.published, false);
  assert.equal(report.commit, personal);
  assert.deepEqual(report.mods, []);
  assert.match(report.brief, /not active here/);
  assert.ok(!report.brief.includes("stash"));
  assert.equal(report.savedMods.length, 1);
  const [saved] = report.savedMods;
  assert.equal(saved.branch, first.branch);
  assert.equal(saved.commit, first.commit);
  assert.deepEqual(saved.mods, ["first"]);
  assert.ok(saved.recover.includes(base));
  const output = execFileSync(
    process.execPath,
    [cli, "status", "--repo", root],
    {
      env,
      encoding: "utf8",
    },
  );
  assert.equal(output.trim(), report.brief);
  const open = ["open", "fixture", "--dir", parent, "--foreground"];
  for (const args of [
    open,
    ["add", mod("second"), "--repo", root],
    ["remove", "first", "--repo", root],
    ["rollback", "--repo", root],
  ]) {
    const blocked = call(args, 3);
    assert.equal(blocked.error, report.brief);
    assert.deepEqual(blocked.savedMods, report.savedMods);
  }
  const refused = spawnSync(process.execPath, [cli, ...open], {
    env,
    encoding: "utf8",
  });
  assert.equal(refused.status, 3);
  assert.equal(refused.stderr.trim(), report.brief);
  assert.ok(!existsSync(join(home, "ran")));
  assert.equal(git(root, "rev-parse", "HEAD"), personal);
  assert.equal(git(root, "rev-parse", first.branch), first.commit);
  recover(report, saved, env, home);
  assert.equal(git(root, "rev-parse", "HEAD"), base);
  assert.equal(git(root, "rev-parse", report.backupBranch), personal);
  assert.equal(
    git(root, "show", report.backupBranch + ":work.txt"),
    "personal",
  );
  assert.equal(status().mods[0].id, "first");
  writeFileSync(
    join(home, "npm"),
    '#!/bin/sh\nif [ "$1" = run ]; then cat item.txt > "$HOME/ran"; fi\n',
    { mode: 0o755 },
  );
  env.PATH = home + ":/usr/bin:/bin";
  assert.equal(call([...open, "--yes"]).commit, first.commit);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), "first\n");
});

test("a detached commit can continue without its saved mods on the suggested branch", (t) => {
  const { home, call, mod, env } = setup(t, true);
  const { root } = call(["install", "example/fixture"]);
  const saved = call(["add", mod("first"), "--repo", root]);
  const personal = personalCommit(root);
  const { brief, backupBranch } = call(["status", "--repo", root]);
  const [hint, command] = brief.split("\n").slice(-2);
  assert.match(hint, /without these mods/);
  execFileSync("/bin/sh", ["-ec", command], { env, cwd: home, stdio: "pipe" });
  assert.equal(git(root, "branch", "--show-current"), backupBranch);
  assert.equal(call(["open", "fixture", "--foreground"]).commit, personal);
  assert.equal(git(root, "rev-parse", saved.branch), saved.commit);
});

test("a new named branch opens without the mods saved on another branch", (t) => {
  const { call, mod, home } = setup(t, true);
  const { root } = call(["install", "example/fixture"]);
  const saved = call(["add", mod("first"), "--repo", root]);
  git(root, "switch", "-qc", "my-changes");
  const personal = personalCommit(root);
  const report = call(["list"], 0, root);
  assert.deepEqual(report.mods, []);
  assert.ok(report.note.includes(saved.branch));
  assert.equal(call(["open", "fixture", "--foreground"]).commit, personal);
  assert.equal(readFileSync(join(home, "ran"), "utf8"), root);
  assert.equal(git(root, "rev-parse", saved.branch), saved.commit);
});

test("a changed branch explains how to save commits and recover each mod set", (t) => {
  const { call, mod, home, env, repo } = setup(t);
  const first = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-qc", "other");
  const second = call(["add", mod("second")], 0, repo);
  git(repo, "switch", "-q", "main");
  const personal = personalCommit(repo);
  git(repo, "branch", "mods-" + first.commit.slice(0, 8), personal);
  const report = call(["status"], 3, repo);
  assert.match(report.error, /main.*changed/);
  assert.match(report.error, /choose one/i);
  assert.equal(report.savedMods.length, 2);
  assert.equal(git(repo, "rev-parse", "HEAD"), personal);
  git(repo, "switch", "-q", "--detach", personal);
  const detached = call(["status"], 0, repo);
  assert.deepEqual(detached.savedMods, report.savedMods);
  assert.match(detached.brief, /choose one/i);
  git(repo, "switch", "-q", "main");
  for (const original of [first, second]) {
    const stale = call(["rollback"], 3, repo);
    const saved = stale.savedMods.find(
      (s: SavedModSet) => s.branch === original.branch,
    );
    assert.deepEqual(saved.mods, [original.mods[0].id]);
    assert.ok(saved.recover.includes(original.commit));
    recover(stale, saved, env, home);
    assert.equal(git(repo, "rev-parse", stale.backupBranch), personal);
    assert.equal(git(repo, "rev-parse", "main"), personal);
    assert.equal(git(repo, "rev-parse", "HEAD"), original.commit);
    assert.equal(call(["status"], 0, repo).mods[0].id, original.mods[0].id);
    git(repo, "switch", "-q", "main");
  }
});

test("recovery keeps an ignored local file that the saved mods would replace", (t) => {
  const { call, mod, env, home, repo } = setup(t);
  const origin = "https://github.com/example/fixture.git";
  git(repo, "remote", "add", "origin", origin);
  git(repo, "switch", "-qc", "tracked");
  writeFileSync(join(repo, "local.cfg"), "from the mods branch");
  git(repo, "add", "local.cfg");
  const identity = ["-c", "user.name=Fixture"];
  identity.push("-c", "user.email=test@example.invalid");
  git(repo, ...identity, "commit", "-qm", "Track settings");
  call(["add", mod("first")], 0, repo);
  git(repo, "rm", "-q", "--cached", "local.cfg");
  writeFileSync(join(repo, ".gitignore"), "local.cfg\n");
  git(repo, "add", ".gitignore");
  const personal = personalCommit(repo);
  writeFileSync(join(repo, "local.cfg"), "mine");
  const [saved] = call(["status"], 3, repo).savedMods;
  assert.throws(
    () =>
      execFileSync("/bin/sh", ["-ec", saved.recover], {
        env,
        cwd: home,
        stdio: "pipe",
      }),
    /local\.cfg/,
  );
  assert.equal(readFileSync(join(repo, "local.cfg"), "utf8"), "mine");
  assert.equal(git(repo, "rev-parse", "HEAD"), personal);
  git(repo, "switch", "-q", "--detach", personal);
  const [detached] = call(["status"], 0, repo).savedMods;
  assert.ok(detached.recover.includes("switch --no-overwrite-ignore"));
});

test("unreadable saved mods don't hide the sets that still work", (t) => {
  const { call, mod, env, home, repo } = setup(t);
  const broken = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-qc", "other");
  const healthy = call(["add", mod("second")], 0, repo);
  git(repo, "switch", "-q", "--detach", broken.commit);
  const lock = ".agent-native/mods.lock.json";
  writeFileSync(join(repo, lock), "{");
  git(repo, "add", lock);
  personalCommit(repo);
  git(repo, "update-ref", "refs/heads/" + broken.branch, "HEAD");
  git(repo, "switch", "-q", "main");
  for (const args of [["status"], ["add", mod("third")]]) {
    const current = call(args, 3, repo);
    assert.ok(
      current.error.startsWith(`The mods on ${broken.branch} can't be read.\n`),
    );
    assert.ok(!current.error.includes("Restore"));
    assert.deepEqual(
      current.savedMods.map((s: SavedModSet) => s.branch),
      [healthy.branch],
    );
    assert.ok(!current.error.includes("keep working"));
  }
  git(repo, "switch", "-qc", "named", "other");
  const named = call(["status"], 0, repo);
  assert.ok(named.note.includes(healthy.branch));
  assert.ok(named.note.includes("can't be read: " + broken.branch));
  git(repo, "switch", "-q", "--detach", "other");
  personalCommit(repo);
  const report = call(["status"], 0, repo);
  assert.deepEqual(
    report.savedMods.map((s: SavedModSet) => s.branch),
    [healthy.branch],
  );
  assert.ok(report.brief.includes("can't be read: " + broken.branch));
  recover(report, report.savedMods[0], env, home);
  assert.equal(git(repo, "rev-parse", "HEAD"), healthy.commit);
});

test("a saved set with the wrong kind of value doesn't hide the others", (t) => {
  const { call, mod, repo } = setup(t);
  const broken = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-qc", "other");
  const healthy = call(["add", mod("second")], 0, repo);
  const lock = ".agent-native/mods.lock.json";
  const stack = JSON.parse(git(repo, "show", broken.commit + ":" + lock));
  const [saved] = stack.mods;
  for (const damage of [
    { upstream: [stack.upstream] },
    { repo: undefined },
    { mods: [{ ...saved, id: [saved.id] }] },
    { mods: [{ ...saved, commit: [saved.commit] }] },
    { mods: [{ ...saved, checks: undefined }] },
    { mods: [{ ...saved, checks: [{ file: "a.txt" }] }] },
  ]) {
    git(repo, "switch", "-q", "--detach", broken.commit);
    writeFileSync(join(repo, lock), JSON.stringify({ ...stack, ...damage }));
    git(repo, "add", lock);
    personalCommit(repo);
    git(repo, "update-ref", "refs/heads/" + broken.branch, "HEAD");
    git(repo, "switch", "-q", "main");
    const current = call(["status"], 3, repo);
    assert.ok(current.error.startsWith(`The mods on ${broken.branch} can't`));
    git(repo, "switch", "-q", "--detach", "other");
    const report = call(["status"], 0, repo);
    assert.ok(report.brief.includes("can't be read: " + broken.branch));
    for (const { savedMods } of [current, report])
      assert.deepEqual(
        savedMods.map((s: SavedModSet) => s.branch),
        [healthy.branch],
      );
  }
});

test("a Git failure isn't reported as a damaged mods file", (t) => {
  const { call, mod, repo } = setup(t);
  const saved = call(["add", mod("first")], 0, repo);
  const lock = ".agent-native/mods.lock.json";
  git(repo, "switch", "-qc", "recovered", saved.commit);
  const blob = git(repo, "rev-parse", "HEAD:" + lock);
  const object = join(repo, ".git/objects", blob.slice(0, 2), blob.slice(2));
  renameSync(object, object + ".moved");
  const { error } = call(["status"], 1, repo);
  assert.match(error, /^fatal: /);
  assert.ok(!error.includes("Restore"));
  renameSync(object + ".moved", object);
  assert.equal(call(["status"], 0, repo).mods[0].id, "first");
});

test("a branch recreated with unrelated history still offers its saved mods", (t) => {
  const { call, mod, env, home, repo } = setup(t);
  const saved = call(["add", mod("first")], 0, repo);
  git(repo, "switch", "-q", "--orphan", "fresh");
  const unrelated = personalCommit(repo);
  git(repo, "branch", "-f", "main", unrelated);
  git(repo, "switch", "-q", "main");
  const report = call(["status"], 3, repo);
  assert.match(report.error, /^Branch main changed after you added mods\./);
  assert.deepEqual(
    report.savedMods.map((s: SavedModSet) => s.commit),
    [saved.commit],
  );
  recover(report, report.savedMods[0], env, home);
  assert.equal(git(repo, "rev-parse", "HEAD"), saved.commit);
  assert.equal(git(repo, "rev-parse", report.backupBranch), unrelated);
});

test("a committed mods file that can't be read names where it is and how to fix it", (t) => {
  const { call, mod, repo } = setup(t);
  const saved = call(["add", mod("first")], 0, repo);
  const lock = ".agent-native/mods.lock.json";
  git(repo, "switch", "-qc", "recovered", saved.commit);
  writeFileSync(join(repo, lock), "{");
  git(repo, "add", lock);
  const damaged = personalCommit(repo);
  const fix = `Restore ${lock} from an earlier commit.`;
  const named = call(["status"], 3, repo);
  assert.ok(
    named.error.startsWith(
      `The mods on branch recovered can't be read.\n${fix}\n`,
    ),
  );
  assert.deepEqual(
    named.savedMods.map((s: SavedModSet) => s.branch),
    [saved.branch],
  );
  git(repo, "switch", "-q", "--detach");
  assert.ok(
    call(["status"], 3, repo).error.startsWith(
      `The mods on commit ${damaged.slice(0, 8)} can't be read.\n`,
    ),
  );
  git(repo, "switch", "-q", "recovered");
  git(repo, "update-ref", "-d", "refs/heads/" + saved.branch);
  const alone = call(["status"], 3, repo);
  assert.equal(
    alone.error,
    `The mods on branch recovered can't be read.\n${fix}`,
  );
  assert.deepEqual(alone.savedMods, []);
  git(repo, "checkout", "-q", saved.commit, "--", lock);
  personalCommit(repo);
  assert.equal(call(["status"], 0, repo).mods[0].id, "first");
});
