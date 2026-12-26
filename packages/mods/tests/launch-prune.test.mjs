import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { withLease } from "../src/runtime.ts";
import {
  describeCopies,
  openPaths,
  processTable,
  runningPrograms,
  trashUnusedCopies,
  userTrash,
} from "../src/unused-copies.ts";

const cli = join(import.meta.dirname, "../src/cli.ts");
const source = join(import.meta.dirname, "../src/unused-copies.ts");
const posix = { skip: process.platform === "win32" && "Windows keeps copies" };
const stock = {
  nameShort: "Code - OSS",
  nameLong: "Code - OSS",
  applicationName: "code-oss",
  dataFolderName: ".vscode-oss",
  sharedDataFolderName: ".vscode-oss-shared",
  darwinBundleIdentifier: "com.visualstudio.code.oss",
};
const branded = {
  nameShort: "My Code",
  nameLong: "My Code",
  applicationName: "my-code",
  dataFolderName: ".my-code",
  sharedDataFolderName: ".my-code-shared",
  darwinBundleIdentifier: "com.agentnative.mycode",
};
const pretty = (value) => JSON.stringify(value, null, 2) + "\n";

// Everything, the Trash included, lives in one temporary folder.
function setup(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-mods-trash-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    T3CODE_HOME: join(home, ".agent-native-desktop"),
    AGENT_NATIVE_APPS_DIR: "",
    GIT_CONFIG_GLOBAL: join(home, ".gitconfig"),
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  delete env.XDG_DATA_HOME;
  const repo = join(home, "app");
  const git = (...args) =>
    execFileSync("git", args, { cwd: repo, encoding: "utf8", env }).trim();
  mkdirSync(repo);
  git("init", "-q", "-b", "main");
  writeFileSync(join(repo, ".gitignore"), ".env\ntarget/\n");
  writeFileSync(join(repo, "item.txt"), "base\n");
  writeFileSync(join(repo, "product.json"), pretty(stock));
  git("add", ".");
  git("commit", "-qm", "Base");
  const base = git("rev-parse", "HEAD");
  // A version that no branch or checkout is on, like one whose last mod was removed.
  writeFileSync(join(repo, "item.txt"), "first\n");
  const patch = git("diff", "--full-index") + "\n";
  git("commit", "-qam", "Modded");
  const commit = git("rev-parse", "HEAD");
  git("reset", "-q", "--hard", base);

  const open = (version = commit) => {
    const script =
      "const { launchCopy } = await import(process.argv[1]);" +
      "process.stdout.write(launchCopy(process.argv[2], process.argv[3]))";
    const path = execFileSync(
      process.execPath,
      ["--input-type=module", "-e", script, source, repo, version],
      { env, encoding: "utf8" },
    );
    mkdirSync(join(path, "target/release"), { recursive: true });
    writeFileSync(join(path, "target/release/app"), "binary\n");
    return path;
  };
  const trash = {
    files: join(home, "Trash/files"),
    info: join(home, "Trash/info"),
  };
  mkdirSync(trash.files, { recursive: true });
  mkdirSync(trash.info);
  const tidy = (options = {}) =>
    trashUnusedCopies(repo, {
      current: base,
      trash,
      programs: () => "",
      ...options,
    });
  return { home, env, repo, git, base, commit, patch, open, trash, tidy };
}

function files(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .map((f) => {
      const path = join(f.parentPath, f.name);
      return f.isFile() ? path + "=" + readFileSync(path, "utf8") : path;
    })
    .sort();
}

function assertKept(f, path, reason, options) {
  const before = files(path);
  const [result, ...rest] = f.tidy(options);
  assert.equal(rest.length, 0);
  assert.equal(result?.path, path);
  assert.match(result.kept ?? "moved to " + result.trashed, reason);
  assert.deepEqual(files(path), before);
  if (existsSync(f.trash.files))
    assert.deepEqual(readdirSync(f.trash.files), []);
  if (existsSync(f.trash.info)) assert.deepEqual(readdirSync(f.trash.info), []);
}

test("removing the last mod trashes its copy and says the app stays", (t) => {
  const { home, env, repo, base, patch, open } = setup(t);
  const trash = userTrash(process.platform, home, "");
  for (const path of Object.values(trash ?? {}))
    mkdirSync(path, { recursive: true });
  for (const id of ["first", "second"]) {
    const dir = join(home, id);
    mkdirSync(dir);
    const file = id === "first" ? "item.txt" : "second.txt";
    const added =
      "diff --git a/second.txt b/second.txt\nnew file mode 100644\nindex " +
      "0000000000000000000000000000000000000000..e019be006cf33489e2d0177a3837a2384eddebc5\n" +
      "--- /dev/null\n+++ b/second.txt\n@@ -0,0 +1 @@\n+second\n";
    writeFileSync(join(dir, "README.md"), id);
    writeFileSync(join(dir, "changes.patch"), id === "first" ? patch : added);
    writeFileSync(
      join(dir, "mod.json"),
      JSON.stringify({
        schemaVersion: 2,
        id,
        app: "fixture",
        version: 1,
        title: id,
        description: id,
        summary: id,
        author: "Fixture",
        base,
        kind: "source",
        defaultOn: false,
        target: { repo: "example/fixture", subdir: "." },
        metadata: { intent: id, checks: [{ file, includes: id }] },
      }),
    );
  }
  const call = (...args) => {
    const all = [cli, ...args, "--repo", repo, "--json"];
    const r = spawnSync(process.execPath, all, {
      cwd: repo,
      env,
      encoding: "utf8",
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return JSON.parse(r.stdout);
  };
  const copy = open(call("add", join(home, "first")).commit);
  call("add", join(home, "second"));
  assert.doesNotMatch(call("remove", "second").next ?? "", /build copy/);
  assert.equal(existsSync(copy), true);

  const { next, mods } = call("remove", "first");
  assert.deepEqual(mods, []);
  assert.match(next, /^All mods removed\. The app itself stays installed at /);
  assert.equal(readFileSync(join(repo, "item.txt"), "utf8"), "base\n");
  // A machine with a process that can't be inspected keeps the copy, and says why.
  if (existsSync(copy))
    assert.match(next, /Kept the build copy at .*can't tell/);
  else {
    assert.match(
      next,
      /Moved an unused build copy to the Trash\. To put it back/,
    );
    assert.match(next, /The space comes back when you empty the Trash\./);
    assert.equal(readdirSync(trash.files).length, 1);
  }
});

test("a trashed copy can be put back or built again", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  // The launcher's own name change and a stray file in build output don't keep a copy.
  writeFileSync(join(path, "product.json"), pretty({ ...stock, ...branded }));
  writeFileSync(join(path, "target/notes.txt"), "mine\n");
  const index = join(f.repo, ".git/worktrees", f.commit, "index");
  utimesSync(index, new Date(0), new Date(0));
  const before = files(path);
  const { ino } = lstatSync(path);
  const to = join(f.trash.files, f.commit);

  assert.deepEqual(f.tidy(), [{ path, trashed: to }]);
  assert.equal(existsSync(path), false);
  assert.deepEqual(
    files(to),
    before.map((line) => line.replace(path, to)),
  );
  const note = readFileSync(
    join(f.trash.info, f.commit + ".trashinfo"),
    "utf8",
  );
  assert.match(
    note,
    /^\[Trash Info\]\nPath=\/.*\nDeletionDate=[\d-]{10}T[\d:]{8}\n$/,
  );
  assert.equal(decodeURIComponent(/^Path=(.*)$/m.exec(note)[1]), path);

  f.git("worktree", "prune", "--expire=3.months.ago");
  renameSync(to, path);
  rmSync(join(f.trash.info, f.commit + ".trashinfo"));
  assert.equal(lstatSync(path).ino, ino);
  assert.deepEqual(files(path), before);
  assert.equal(f.open(), path);
  assert.equal(readFileSync(join(path, "target/notes.txt"), "utf8"), "mine\n");

  assert.deepEqual(f.tidy(), [{ path, trashed: to }]);
  assert.equal(f.open(), path);
  assert.equal(existsSync(join(path, "target/notes.txt")), false);
  assert.equal(existsSync(join(to, "target/notes.txt")), true);
});

test("names already in the Trash stay untouched", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  mkdirSync(join(f.trash.files, f.commit));
  symlinkSync(f.repo, join(f.trash.files, f.commit + " 2"));
  writeFileSync(join(f.trash.info, f.commit + " 3.trashinfo"), "theirs");
  const trashed = join(f.trash.files, f.commit + " 4");
  assert.deepEqual(f.tidy(), [{ path, trashed }]);
  assert.deepEqual(readdirSync(join(f.trash.files, f.commit)), []);
  assert.deepEqual(readdirSync(f.trash.info).sort(), [
    f.commit + " 3.trashinfo",
    f.commit + " 4.trashinfo",
  ]);
  assert.equal(
    readFileSync(join(f.trash.info, f.commit + " 3.trashinfo"), "utf8"),
    "theirs",
  );
  assert.equal(existsSync(join(f.repo, "item.txt")), true);
});

test(
  "a failed move leaves the whole copy and an unchanged Trash",
  posix,
  (t) => {
    if (process.getuid() === 0)
      return t.skip("root ignores folder permissions");
    const f = setup(t);
    const path = f.open();
    const parent = join(path, "..");
    chmodSync(parent, 0o500);
    try {
      assertKept(f, path, /could not be moved to the Trash/);
    } finally {
      chmodSync(parent, 0o700);
    }
  },
);

test("a missing, linked or distant Trash keeps the copy", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  assertKept(f, path, /no Trash that an-mod can use/, { trash: undefined });
  const missing = join(f.home, "missing");
  assertKept(f, path, /there is no Trash/, { trash: { files: missing } });
  assert.equal(existsSync(missing), false);
  symlinkSync(join(f.home, "Trash"), join(f.home, "linked"));
  symlinkSync(f.trash.files, join(f.home, "linked-files"));
  for (const files of ["linked/files", "linked-files"])
    assertKept(f, path, /is a link/, { trash: { files: join(f.home, files) } });
  const owner = t.mock.method(process, "getuid", () => -5);
  assertKept(f, path, /belongs to someone else/);
  owner.mock.restore();
  const { dev } = lstatSync(f.home);
  if (!existsSync("/dev/shm") || lstatSync("/dev/shm").dev === dev) return;
  const other = realpathSync(mkdtempSync("/dev/shm/an-mods-trash-"));
  t.after(() => rmSync(other, { recursive: true, force: true }));
  assertKept(f, path, /on another disk/, { trash: { files: other } });
  assert.deepEqual(readdirSync(other), []);
});

test("only the folder that the launcher made can move", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  const aside = join(f.home, "aside");
  renameSync(path, aside);
  symlinkSync(aside, path);
  assertKept(f, path, /not the folder that an-mod made/);
  rmSync(path);
  execFileSync("cp", ["-R", aside, path]);
  assertKept(f, path, /not the folder that an-mod made/);
  rmSync(path, { recursive: true });
  renameSync(aside, path);
  const record = join(
    f.repo,
    ".git/agent-native/launch-owners",
    f.commit + ".json",
  );
  renameSync(record, aside);
  assertKept(f, path, /no record of making it/);
  renameSync(aside, record);
  f.git("worktree", "lock", path);
  assertKept(f, path, /Git no longer lists it as an unlocked copy/);
  f.git("worktree", "unlock", path);
  assert.equal("trashed" in f.tidy()[0], true);
});

test("changed, extra and hidden files keep the copy", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  const item = join(path, "item.txt");
  const original = readFileSync(item);
  for (const name of ["item.txt", "notes.txt", ".env", "product.json"]) {
    const file = join(path, name);
    const old = existsSync(file) && readFileSync(file);
    writeFileSync(file, pretty({ ...stock, ...branded, mine: true }));
    assertKept(f, path, new RegExp("changed or extra file, " + name));
    if (old) writeFileSync(file, old);
    else rmSync(file);
  }
  writeFileSync(join(f.home, "ignore"), "diary/\n");
  f.git("config", "core.excludesFile", join(f.home, "ignore"));
  mkdirSync(join(path, "diary"));
  writeFileSync(join(path, "diary/today"), "mine\n");
  assertKept(f, path, /changed or extra file, diary/);
  rmSync(join(path, "diary"), { recursive: true });
  // A committed .gitignore marks build output. A private rule for this checkout does not.
  const exclude = join(f.repo, ".git/info/exclude");
  const rules = readFileSync(exclude);
  writeFileSync(exclude, "journal/\ntarget/\n");
  mkdirSync(join(path, "journal"));
  writeFileSync(join(path, "journal/today"), "mine\n");
  assertKept(f, path, /private Git rule hides files/);
  rmSync(join(path, "journal"), { recursive: true });
  writeFileSync(exclude, rules);
  f.git("-C", path, "update-index", "--assume-unchanged", "item.txt");
  writeFileSync(item, "mine\n");
  assertKept(f, path, /told to ignore changes/);
  writeFileSync(item, original);
  f.git("-C", path, "update-index", "--no-assume-unchanged", "item.txt");
  assert.equal("trashed" in f.tidy()[0], true);
});

test("a version that something can still open is left alone", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  assert.deepEqual(f.tidy({ current: f.commit }), []);
  f.git("tag", "-a", "mine", "-m", "mine", f.commit);
  assert.deepEqual(f.tidy(), []);
  f.git("tag", "-d", "mine");
  const other = join(f.home, "other");
  f.git("worktree", "add", "-q", "--detach", other, f.commit);
  assert.deepEqual(f.tidy(), []);
  f.git("worktree", "remove", other);
  const marker = join(f.repo, ".git/agent-native/launch-open", f.commit + ".1");
  for (const [pid, host] of [
    [process.pid, hostname()],
    [1, "elsewhere"],
    ["?", hostname()],
  ]) {
    writeFileSync(marker, JSON.stringify({ pid, host }));
    assertKept(f, path, /being opened/);
  }
  const { pid } = spawnSync(process.execPath, ["-e", ""]);
  writeFileSync(marker, JSON.stringify({ pid, host: hostname() }));
  assert.equal("trashed" in f.tidy()[0], true);
});

test("a running app keeps its copy", posix, async (t) => {
  const f = setup(t);
  const path = f.open();
  const app = spawn(
    process.execPath,
    ["-e", "console.log(1);setInterval(()=>{},1e3)"],
    {
      cwd: path,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  t.after(() => app.kill());
  await once(app.stdout, "data");
  const programs = runningPrograms();
  assertKept(f, path, programs ? /a running program uses it/ : /can't tell/, {
    programs: runningPrograms,
  });
  if (programs) assert.equal(programs.includes(f.commit), true);
  assertKept(f, path, /can't tell/, { programs: () => undefined });
});

test(
  "a program that only has a file of the copy open keeps it",
  posix,
  async (t) => {
    const f = setup(t);
    const path = f.open();
    // The name comes over stdin, so it is not in the command either.
    const script =
      "let s='';process.stdin.on('data',(d)=>{s+=d;if(!s.endsWith('\\n'))return;" +
      "require('fs').openSync(s.trim());console.log(1)});setInterval(()=>{},1e3)";
    const app = spawn(process.execPath, ["-e", script], {
      cwd: f.home,
      stdio: ["pipe", "pipe", "ignore"],
    });
    t.after(() => app.kill());
    app.stdin.write(join(path, "target/release/app") + "\n");
    await once(app.stdout, "data");
    assertKept(f, path, /a running program uses it|can't tell/, {
      programs: runningPrograms,
    });
    const programs = runningPrograms();
    if (programs) assert.equal(programs.includes(f.commit), true);
  },
);

test("an app that starts during the move gets its copy back", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  const { ino } = lstatSync(path);
  for (const [late, reason] of [
    [() => f.commit, /a running program uses it/],
    [() => undefined, /can't tell/],
    [() => assert.fail("broken"), /broken/],
  ]) {
    let calls = 0;
    const programs = () => (calls++ ? late() : "");
    assertKept(f, path, reason, { programs });
    assert.equal(calls, 2);
    assert.equal(lstatSync(path).ino, ino);
  }
  // If its old place was taken meanwhile, report where the copy really is.
  let calls = 0;
  const programs = () => {
    if (!calls++) return "";
    mkdirSync(path);
    writeFileSync(join(path, "new"), "theirs");
    return f.commit;
  };
  const trashed = join(f.trash.files, f.commit);
  const results = f.tidy({ programs });
  assert.deepEqual(results, [
    { path, trashed, needed: "a running program uses it" },
  ]);
  const message = describeCopies([{ path: "/a", trashed: "/b" }, ...results]);
  assert.match(message, /Don't empty the Trash yet\./);
  assert.match(message, /a running program uses it/);
  assert.equal(message.includes("It is now at " + trashed), true);
  assert.doesNotMatch(message, /space comes back/);
  assert.doesNotMatch(describeCopies(results), /unused/);
  assert.equal(readFileSync(join(path, "new"), "utf8"), "theirs");
  assert.equal(existsSync(join(f.trash.info, f.commit + ".trashinfo")), true);
});

test("a copy that is back is never reported as trashed", posix, (t) => {
  if (process.getuid() === 0) return t.skip("root ignores folder permissions");
  const f = setup(t);
  const path = f.open();
  let calls = 0;
  const programs = () => {
    if (!calls++) return "";
    chmodSync(f.trash.info, 0o500);
    return f.commit;
  };
  const results = f.tidy({ programs });
  chmodSync(f.trash.info, 0o700);
  assert.deepEqual(results, [{ path, kept: "a running program uses it" }]);
  assert.equal(existsSync(path), true);
  assert.deepEqual(readdirSync(f.trash.files), []);
});

test("an app that is opened during the move gets its copy back", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  const marker = join(f.repo, ".git/agent-native/launch-open", f.commit + ".1");
  let calls = 0;
  const programs = () => {
    if (calls++)
      writeFileSync(
        marker,
        JSON.stringify({ pid: process.pid, host: hostname() }),
      );
    return "";
  };
  assertKept(f, path, /being opened/, { programs });
  assert.equal(calls, 2);
});

test("a copy whose app is kept elsewhere stays and opens again", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  const built = join(f.repo, ".git/agent-native/zed/built", f.commit);
  mkdirSync(built, { recursive: true });
  assertKept(f, path, /My Editor was built from it/);
  assert.equal(f.open(), path);
  rmSync(built, { recursive: true });
  assert.equal("trashed" in f.tidy()[0], true);
});

test("a lease that a restart left behind blocks nothing", posix, (t) => {
  const f = setup(t);
  const lease = join(f.repo, ".git/agent-native/writer");
  const owner = join(lease, "owner");
  let id = "11111111-1111-4111-8111-111111111111";
  // This process ID is running, as a reused one would be.
  const leave = (boot, time, pid = process.pid) => {
    mkdirSync(lease, { recursive: true });
    const data = { id, pid, host: hostname(), boot };
    writeFileSync(owner, JSON.stringify(data));
    utimesSync(owner, time, time);
  };
  const other = "22222222-2222-4222-8222-222222222222";
  const boot = withLease(join(f.repo, ".git"), (_, directory) =>
    JSON.parse(readFileSync(join(directory, "owner"), "utf8")),
  ).boot;
  // Opening needs no lease, whoever holds it.
  leave(boot, new Date());
  const path = f.open();
  assert.equal(JSON.parse(readFileSync(owner, "utf8")).id, id);
  const { pid: ended } = spawnSync(process.execPath, ["-e", ""]);
  // This start, or another machine with this name, may still be running.
  for (const [value, time, pid] of [
    [boot, new Date(0)],
    [other, new Date()],
    [other, new Date(), ended],
    ["unknown", new Date(0)],
  ]) {
    leave(value, time, pid);
    assertKept(f, path, /Repository is busy/);
    assert.equal(JSON.parse(readFileSync(owner, "utf8")).id, id);
  }
  leave(other, new Date(0));
  assert.equal("trashed" in f.tidy()[0], true);
  assert.equal(existsSync(lease), false);
  id = other;
  leave(boot, new Date(), ended);
  assert.equal(
    withLease(join(f.repo, ".git"), () => true),
    true,
  );
});

test("a move is reported even if ending the lease fails", posix, (t) => {
  const f = setup(t);
  const path = f.open();
  let calls = 0;
  const programs = () => {
    if (calls++)
      rmSync(join(f.repo, ".git/agent-native/writer"), { recursive: true });
    return "";
  };
  const trashed = join(f.trash.files, f.commit);
  assert.deepEqual(f.tidy({ programs }), [{ path, trashed }]);
  assert.equal(existsSync(path), false);
});

test("an unclear process list means not certain", () => {
  const good =
    "    1     0 Ss\n    2    -2 S\n   50  1000 S+\n   60  1000 R<l\n   70  1000 Z\n";
  assert.deepEqual(processTable(good, 50, 1000), [60]);
  for (const extra of [
    "999 1000 Z done\n",
    "999 1000\n",
    "999 1000 ?\n",
    "60 1000 Z\n",
    "done\n",
    "\n",
    "999 1000 S",
  ])
    assert.equal(processTable(good + extra, 50, 1000), undefined, extra);
  assert.equal(processTable(good, 51, 1000), undefined);
  assert.equal(processTable("", 50, 1000), undefined);
  // The main thread ended, but others can still run.
  assert.deepEqual(processTable("50 1000 S\n70 1000 Zl\n", 50, 1000), [70]);
});

test("a process that lsof can't fully read means not certain", () => {
  const good = "p60\nfcwd\nn/copy\nftxt\nn/bin/app\n";
  const running = () => true;
  assert.deepEqual(openPaths(good, [60], running), ["/copy", "/bin/app"]);
  assert.deepEqual(openPaths(good + "f7\nn/copy/file\nf8\nn*:80\n", [60]), [
    "/copy",
    "/bin/app",
    "/copy/file",
    "*:80",
  ]);
  assert.equal(openPaths(good, [60, 61], running), undefined);
  assert.notEqual(
    openPaths(good, [60, 61], (pid) => pid !== 61),
    undefined,
  );
  for (const extra of [
    "p61\nfcwd\nn/\n",
    "p61\nfcwd\nn/ (readlink: Permission denied)\nftxt\nn/bin/app\n",
    "p61\nfcwd\nnunknown\nftxt\nn/bin/app\n",
    "p61\nf3\nn/file\n",
    "f3\nn/file (stat: Permission denied)\n",
    "what\n",
  ])
    assert.equal(openPaths(good + extra, [60], running), undefined, extra);
});

test("the Trash is found without creating it", posix, (t) => {
  const { home } = setup(t);
  assert.deepEqual(userTrash("darwin", home), { files: join(home, ".Trash") });
  const local = join(home, ".local/share/Trash");
  const expected = { files: join(local, "files"), info: join(local, "info") };
  assert.deepEqual(userTrash("linux", home, undefined), expected);
  assert.deepEqual(userTrash("linux", home, "relative"), expected);
  assert.equal(userTrash("linux", home, "/data").files, "/data/Trash/files");
  assert.equal(userTrash("win32", home), undefined);
  assert.equal(existsSync(join(home, ".Trash")) || existsSync(local), false);
});
