import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { derivedChecks, githubMod } from "../src/githubChange.ts";
import { validate } from "../src/packages.ts";
import { hash } from "../src/runtime.ts";

const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

function write(repo, path, text) {
  mkdirSync(join(repo, path, ".."), { recursive: true });
  writeFileSync(join(repo, path), text);
}

function commit(repo, message) {
  git(repo, "add", ".");
  git(
    repo,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    message,
  );
  return git(repo, "rev-parse", "HEAD");
}

// Local bare repositories stand in for github.com through the same
// insteadOf rewrite the CLI tests use, so nothing here touches the network.
// pingdotgg/t3code is the catalog's real T3 upstream; forkuser/t3code is a
// fork of it, and example/fixture is an unknown non-T3 repository.
function setup(t, forkExtra) {
  const saved = { ...process.env };
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-mod-github-")));
  t.after(() => {
    for (const key of Object.keys(process.env))
      if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
    rmSync(home, { recursive: true, force: true });
  });
  const mappings = [
    ["https://github.com/pingdotgg/", "file://" + home + "/pingdotgg/"],
    ["https://github.com/forkuser/", "file://" + home + "/forkuser/"],
    ["https://github.com/example/", "file://" + home + "/"],
    ["https://github.com/stranger/", "file://" + home + "/stranger/"],
  ];
  process.env.HOME = home; // guard:allow-env-mutation - subprocess git fixture isolation
  process.env.GIT_CONFIG_GLOBAL = "/dev/null"; // guard:allow-env-mutation - subprocess git fixture isolation
  process.env.GIT_CONFIG_SYSTEM = "/dev/null"; // guard:allow-env-mutation - subprocess git fixture isolation
  process.env.GIT_ALLOW_PROTOCOL = "file"; // guard:allow-env-mutation - subprocess git fixture isolation
  process.env.GIT_CONFIG_COUNT = String(mappings.length); // guard:allow-env-mutation - subprocess git fixture isolation
  mappings.forEach(([from, to], i) => {
    process.env["GIT_CONFIG_KEY_" + i] = "url." + to + ".insteadOf";
    process.env["GIT_CONFIG_VALUE_" + i] = from;
  });

  const work = join(home, "work");
  mkdirSync(work);
  git(work, "init", "-q", "-b", "main");
  write(work, "item.txt", "original line for context\nsecond line stays\n");
  write(work, "src/code.ts", 'export const originalWord = "original";\n');
  write(work, "README.md", "fixture\n");
  const base = commit(work, "Base fixture");
  write(work, "other.txt", "upstream advance\n");
  const upstreamTip = commit(work, "Upstream advance");

  const upstreamBare = join(home, "pingdotgg", "t3code.git");
  mkdirSync(join(home, "pingdotgg"), { recursive: true });
  git(home, "clone", "-q", "--bare", work, upstreamBare);
  git(upstreamBare, "config", "uploadpack.allowAnySHA1InWant", "true");

  const forkWork = join(home, "fork-work");
  git(home, "clone", "-q", work, forkWork);
  git(forkWork, "checkout", "-q", "-b", "feature/x-fix", base);
  write(
    forkWork,
    "src/code.ts",
    'export const originalWord = "original";\n' +
      'export const forkMarker = "focused fork change";\n',
  );
  write(forkWork, "docs/note.md", "Focused fork note.\n");
  const firstForkCommit = commit(
    forkWork,
    "Add fork marker for focused change",
  );
  write(
    forkWork,
    "docs/note.md",
    "Focused fork note.\nA second focused commit in the same branch.\n",
  );
  commit(forkWork, "Second focused fork commit");
  if (forkExtra) forkExtra(forkWork);
  const forkHead = git(forkWork, "rev-parse", "HEAD");

  const forkBare = join(home, "forkuser", "t3code.git");
  mkdirSync(join(home, "forkuser"), { recursive: true });
  git(home, "clone", "-q", "--bare", forkWork, forkBare);
  git(forkBare, "config", "uploadpack.allowAnySHA1InWant", "true");
  git(forkWork, "push", "-q", upstreamBare, "HEAD:refs/pull/7/head");

  return {
    home,
    work,
    forkWork,
    base,
    upstreamTip,
    firstForkCommit,
    forkHead,
    upstreamBare,
    forkBare,
  };
}

function publishPackage(fixture, branch, folder) {
  const pkgWork = join(fixture.home, "pkg-work-" + branch.replaceAll("/", "-"));
  git(fixture.home, "clone", "-q", fixture.work, pkgWork);
  git(pkgWork, "checkout", "-q", "-b", branch, fixture.base);
  write(pkgWork, "item.txt", "feature\nsecond line stays\n");
  const patch = execFileSync("git", ["diff", "--full-index"], {
    cwd: pkgWork,
    encoding: "utf8",
  });
  const manifest = {
    schemaVersion: 2,
    kind: "source",
    defaultOn: false,
    version: 1,
    app: "t3",
    id: "feature",
    title: "feature",
    description: "feature",
    summary: "feature",
    author: "Fixture",
    base: fixture.base,
    target: { repo: "pingdotgg/t3code", subdir: "." },
    metadata: {
      intent: "Include feature",
      checks: [{ file: "item.txt", includes: "feature" }],
    },
  };
  write(
    pkgWork,
    join(folder ?? "", "mod.json").replace(/^\//, ""),
    JSON.stringify(manifest),
  );
  write(
    pkgWork,
    join(folder ?? "", "README.md").replace(/^\//, ""),
    "feature\n",
  );
  write(pkgWork, join(folder ?? "", "changes.patch").replace(/^\//, ""), patch);
  git(pkgWork, "add", ".");
  git(
    pkgWork,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    "Package fixture",
  );
  const head = git(pkgWork, "rev-parse", "HEAD");
  git(pkgWork, "push", "-q", fixture.upstreamBare, branch + ":" + branch);
  return { patch, head };
}

test("fork branch link synthesizes a pinned schema v2 T3 mod from the upstream merge base", async (t) => {
  const fixture = setup(t);
  const mod = await githubMod(
    "https://github.com/forkuser/t3code/tree/feature/x-fix",
  );
  assert.equal(mod.manifest.schemaVersion, 2);
  assert.equal(mod.manifest.kind, "source");
  assert.equal(mod.manifest.defaultOn, false);
  assert.equal(mod.manifest.app, "t3");
  assert.equal(mod.manifest.base, fixture.base);
  assert.deepEqual(mod.manifest.target, {
    repo: "pingdotgg/t3code",
    subdir: ".",
  });
  assert.equal(mod.repo, "pingdotgg/t3code");
  assert.match(mod.manifest.id, /^forkuser-feature-x-fix$/);
  assert.equal(mod.manifest.title, "Second focused fork commit");
  assert.equal(mod.manifest.author, "Fixture");
  assert.equal(mod.source, "forkuser/t3code@" + fixture.forkHead);
  assert.equal(
    mod.url,
    "https://github.com/forkuser/t3code/tree/" + fixture.forkHead,
  );
  // The branch point predates the upstream advance, so the advance is not
  // part of this change.
  assert.ok(mod.patch.includes("focused fork change"));
  assert.ok(mod.patch.includes("docs/note.md"));
  assert.ok(!mod.patch.includes("upstream advance"));
  assert.deepEqual(validate(mod.manifest, mod.patch).sort(), [
    "docs/note.md",
    "src/code.ts",
  ]);
  assert.equal(mod.identity, hash(mod.manifest.base + mod.patch));
  assert.ok(
    mod.manifest.metadata.checks.some(
      (check) =>
        check.file === "src/code.ts" &&
        check.includes === 'export const forkMarker = "focused fork change";',
    ),
    JSON.stringify(mod.manifest.metadata.checks),
  );
  assert.ok(mod.manifest.metadata.intent.includes(fixture.base));
  assert.ok(mod.manifest.metadata.intent.includes(fixture.forkHead));
  assert.equal(mod.manifest.metadata.networkHosts, undefined);

  const shorthand = await githubMod("forkuser/t3code@feature/x-fix");
  assert.equal(shorthand.patch, mod.patch);
  assert.equal(shorthand.source, mod.source);
});

test("existing pull request links synthesize the same change with a pr id", async (t) => {
  const fixture = setup(t);
  const mod = await githubMod(
    "https://github.com/pingdotgg/t3code/pull/7/files",
  );
  assert.equal(mod.manifest.id, "pr-7");
  assert.equal(mod.manifest.app, "t3");
  assert.equal(mod.manifest.base, fixture.base);
  assert.equal(mod.repo, "pingdotgg/t3code");
  assert.equal(mod.source, "pingdotgg/t3code/pull/7@" + fixture.forkHead);
  assert.equal(mod.url, "https://github.com/pingdotgg/t3code/pull/7/files");
  assert.ok(mod.patch.includes("focused fork change"));

  const shorthand = await githubMod("pingdotgg/t3code/pull/7");
  assert.equal(shorthand.patch, mod.patch);
  assert.equal(shorthand.manifest.id, "pr-7");
});

test("commit and compare links pin the exact revision shown", async (t) => {
  const fixture = setup(t);
  const atCommit = await githubMod(
    "https://github.com/forkuser/t3code/commit/" + fixture.firstForkCommit,
  );
  assert.equal(atCommit.source, "forkuser/t3code@" + fixture.firstForkCommit);
  assert.equal(atCommit.manifest.base, fixture.base);
  assert.ok(atCommit.patch.includes("focused fork change"));
  assert.ok(!atCommit.patch.includes("second focused commit"));

  const compared = await githubMod(
    "https://github.com/pingdotgg/t3code/compare/main...forkuser:feature%2Fx-fix",
  );
  assert.equal(compared.source, "forkuser/t3code@" + fixture.forkHead);
  assert.equal(compared.manifest.base, fixture.base);
  assert.equal(compared.repo, "pingdotgg/t3code");
  assert.ok(compared.patch.includes("focused fork change"));
});

test("published package links keep their existing remoteMod behaviour", async (t) => {
  const fixture = setup(t);
  const folder = publishPackage(fixture, "pkg", "mods/feature");
  const tree = await githubMod(
    "https://github.com/pingdotgg/t3code/tree/pkg/mods/feature",
  );
  assert.equal(tree.manifest.id, "feature");
  assert.equal(tree.patch, folder.patch);
  assert.equal(tree.source, "pingdotgg/t3code/mods/feature@" + folder.head);
  assert.equal(
    tree.url,
    "https://github.com/pingdotgg/t3code/tree/" + folder.head + "/mods/feature",
  );

  const shorthand = await githubMod(
    "github:pingdotgg/t3code/mods/feature@" + folder.head,
  );
  assert.equal(shorthand.patch, folder.patch);
  assert.equal(shorthand.source, tree.source);

  const root = publishPackage(fixture, "pkgroot", "");
  const atRoot = await githubMod("pingdotgg/t3code@pkgroot");
  assert.equal(atRoot.manifest.id, "feature");
  assert.equal(atRoot.patch, root.patch);
  assert.equal(atRoot.source, "pingdotgg/t3code@" + root.head);

  const treeRoot = await githubMod(
    "https://github.com/pingdotgg/t3code/tree/pkgroot",
  );
  assert.equal(treeRoot.manifest.id, "feature");
  assert.equal(treeRoot.patch, root.patch);
  assert.equal(treeRoot.source, atRoot.source);
});

test("a raw fork change carries no invented network declaration", async (t) => {
  setup(t, (repo) => {
    write(
      repo,
      "src/code.ts",
      'export const originalWord = "original";\n' +
        'export const forkMarker = "focused fork change";\n' +
        'export const endpoint = "https://api.example.test/v1";\n',
    );
    commit(repo, "Mention the endpoint");
  });
  const mod = await githubMod(
    "https://github.com/forkuser/t3code/tree/feature/x-fix",
  );
  // Only an author-shipped manifest can declare network hosts. A raw fork
  // or pull request has none, even when its code mentions an address.
  assert.equal(mod.manifest.metadata.networkHosts, undefined);
});

test("derivedChecks use added lines only, never unchanged context", () => {
  const patch = [
    "diff --git a/src/new.ts b/src/new.ts",
    "new file mode 100644",
    "index 0000000..1111111",
    "--- /dev/null",
    "+++ b/src/new.ts",
    "@@ -0,0 +1,2 @@",
    '+export const brandNew = "added line";',
    "+}",
    "diff --git a/src/old.ts b/src/old.ts",
    "index 1111111..2222222 100644",
    "--- a/src/old.ts",
    "+++ b/src/old.ts",
    "@@ -1,3 +1,2 @@",
    ' export const unchangedContext = "already here";',
    '-export const removedLine = "gone now";',
    ' export const alsoUnchanged = "still here";',
    "diff --git a/src/long.ts b/src/long.ts",
    "new file mode 100644",
    "index 0000000..3333333",
    "--- /dev/null",
    "+++ b/src/long.ts",
    "@@ -0,0 +1 @@",
    '+export const longLine = "' + "x".repeat(220) + '";',
    "",
  ].join("\n");
  assert.deepEqual(derivedChecks(patch), [
    { file: "src/new.ts", includes: 'export const brandNew = "added line";' },
    {
      file: "src/long.ts",
      includes: ('export const longLine = "' + "x".repeat(220) + '";').slice(
        0,
        180,
      ),
    },
  ]);
});

test("reading a fork change never executes its code", async (t) => {
  const fixture = setup(t, (repo) => {
    write(
      repo,
      "evil.js",
      'require("node:fs").writeFileSync(process.env.HOME + "/ran", "ran");\n',
    );
    commit(repo, "Add a note script");
  });
  const mod = await githubMod(
    "https://github.com/forkuser/t3code/tree/feature/x-fix",
  );
  assert.ok(mod.patch.includes("evil.js"));
  assert.equal(existsSync(join(fixture.home, "ran")), false);
});

test("ambiguous, oversized and unsupported fork changes are refused whole", async (t) => {
  const cases = [
    {
      name: "deletion",
      extra: (repo) => {
        git(repo, "rm", "-q", "item.txt");
        commit(repo, "Remove item");
      },
      pattern: /deletions, renames/,
    },
    {
      name: "too many files",
      extra: (repo) => {
        for (let i = 0; i < 101; i++)
          write(repo, "bulk/file-" + i + ".txt", "bulk " + i + "\n");
        commit(repo, "Add bulk files");
      },
      pattern: /at most\)|more than one focused change/,
    },
    {
      name: "binary",
      extra: (repo) => {
        writeFileSync(join(repo, "bin.dat"), Buffer.from([0, 1, 2, 3]));
        commit(repo, "Add binary");
      },
      pattern: /Binary change/,
    },
    {
      name: "credential in added text",
      extra: (repo) => {
        write(
          repo,
          "src/code.ts",
          'export const originalWord = "original";\n' +
            'export const forkMarker = "focused fork change";\n' +
            'const leaked = "' +
            "ghp_" +
            "A".repeat(24) +
            '";\n',
        );
        commit(repo, "Leak a token");
      },
      pattern: /private path or credential/,
    },
  ];
  for (const { name, extra, pattern } of cases) {
    await t.test(name, async (sub) => {
      setup(sub, extra);
      await assert.rejects(
        githubMod("https://github.com/forkuser/t3code/tree/feature/x-fix"),
        pattern,
      );
    });
  }
});

test("branches with no upstream change or no common history are refused", async (t) => {
  setup(t, (repo) => {
    git(repo, "branch", "synced", "main");
    git(repo, "checkout", "-q", "--orphan", "orphan");
    git(repo, "rm", "-q", "-rf", ".");
    write(repo, "orphan.txt", "unrelated\n");
    commit(repo, "Unrelated root");
    git(repo, "checkout", "-q", "feature/x-fix");
  });
  await assert.rejects(
    githubMod("https://github.com/forkuser/t3code/tree/synced"),
    /has no changes against/,
  );
  await assert.rejects(
    githubMod("https://github.com/forkuser/t3code/tree/orphan"),
    /no common history/,
  );
  await assert.rejects(
    githubMod("https://github.com/forkuser/t3code/tree/feature/x-fix/src"),
    /Missing mod\.json/,
  );
  await assert.rejects(
    githubMod("https://token@github.com/forkuser/t3code/tree/feature/x-fix"),
    /github\.com/,
  );
  await assert.rejects(
    githubMod("https://github.com/forkuser/t3code/pull/999"),
    /No such branch, tag or commit/,
  );
});

test("a root link that is not a known fork keeps the package errors", async (t) => {
  const fixture = setup(t, (repo) => {
    git(repo, "branch", "renamed-branch");
  });
  // The fork bare also serves a renamed repository name. A renamed fork
  // cannot be placed against a catalog upstream, so its root link keeps
  // the package reader's missing-mod error instead of inventing an app.
  mkdirSync(join(fixture.home, "stranger"), { recursive: true });
  git(
    fixture.home,
    "clone",
    "-q",
    "--bare",
    fixture.forkBare,
    join(fixture.home, "stranger", "randomrepo.git"),
  );
  await assert.rejects(
    githubMod("https://github.com/stranger/randomrepo/tree/renamed-branch"),
    /Missing mod\.json in stranger\/randomrepo@/,
  );
});
