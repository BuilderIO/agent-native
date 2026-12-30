import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

import {
  readManifestCommands,
  readSavedAppCommands,
  resolveExecutable,
  savedCommandsFile,
  selectRunPlan,
  validateAppCommands,
} from "../src/appCommands.ts";
import {
  clearAppCommands,
  hasLaunchCommand,
  launchCommands,
  openApp,
  saveAppCommands,
} from "../src/apps.ts";
import { installed, registry } from "../src/registry.ts";

const cli = resolve("src/cli.ts");
const git = (cwd, ...args) =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_COUNT: "0",
      GIT_AUTHOR_NAME: "Fixture",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Fixture",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
      GIT_TERMINAL_PROMPT: "0",
    },
  }).trim();

function setupFixture(t, files = {}, repoSlug = "native-tool") {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-app-cmds-")));
  const previousHome = process.env.HOME;
  t.after(() => {
    process.env.HOME = previousHome; // guard:allow-env-mutation - isolate user configuration in the test home and restore it on cleanup
    rmSync(home, { recursive: true, force: true });
  });

  const repo = join(home, repoSlug);
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "README.md"), "# Fixture\n");
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(repo, name, ".."), { recursive: true });
    writeFileSync(join(repo, name), content);
  }
  git(repo, "add", ".");
  git(repo, "commit", "-qm", "Base");
  const base = git(repo, "rev-parse", "HEAD");
  git(home, "clone", "-q", "--bare", repo, repoSlug + ".git");

  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    NODE_OPTIONS:
      "--import=" + new URL("./fixtures/revocations.mjs", import.meta.url).href,
    T3CODE_HOME: join(home, ".agent-native-desktop"),
    XDG_DATA_HOME: "",
    AGENT_NATIVE_APPS_DIR: "",
    GIT_ALLOW_PROTOCOL: "file",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "url.file://" + home + "/.insteadOf",
    GIT_CONFIG_VALUE_0: "https://github.com/example/",
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };

  function call(args, code = 0, cwd = home) {
    const r = spawnSync(process.execPath, [cli, ...args, "--json"], {
      cwd,
      env,
      encoding: "utf8",
    });
    assert.equal(
      r.status,
      code,
      JSON.stringify([args, r.stderr, r.stdout.slice(0, 800)]),
    );
    return JSON.parse(r.stdout);
  }

  return { home, repo, base, env, call, repoSlug };
}

test("validateAppCommands rejects shell concatenation, shell wrappers and arbitrary directories", () => {
  assert.deepEqual(
    validateAppCommands({
      setup: ["cargo", "fetch", "--locked"],
      build: ["cargo", "build", "--release"],
      dev: ["cargo", "run"],
      launch: ["./.build/release/my-app", "--port", "4040"],
    }),
    {
      setup: ["cargo", "fetch", "--locked"],
      build: ["cargo", "build", "--release"],
      dev: ["cargo", "run"],
      launch: ["./.build/release/my-app", "--port", "4040"],
    },
  );

  // String commands / shell concatenation
  assert.throws(
    () => validateAppCommands({ launch: "cargo run && rm -rf /" }),
    /argv array/,
  );
  assert.throws(() => validateAppCommands({ setup: [] }), /argv array/);

  // Shell interpreters and wrappers
  for (const shell of [
    "sh",
    "bash",
    "zsh",
    "cmd",
    "CMD.EXE",
    "powershell",
    "pwsh",
    "env",
    "cd",
    "sudo",
    "an-mod",
  ]) {
    assert.throws(
      () => validateAppCommands({ launch: [shell, "-c", "echo hi"] }),
      /shell or wrapper/,
      `should block ${shell}`,
    );
  }

  // Arbitrary directory / path traversal / .git executables
  for (const badPath of [
    "/usr/bin/node",
    "../outside/app",
    "./bin/../escape",
    "./.git/hooks/post-checkout",
    "scripts/run.mjs",
    "./bin\\run",
    "node server.js",
  ]) {
    assert.throws(
      () => validateAppCommands({ launch: [badPath] }),
      /executable|inside the repository|arbitrary directory|without spaces/i,
      `should block ${badPath}`,
    );
  }

  // Arbitrary directory / shell fields
  for (const field of ["cwd", "dir", "directory", "shell", "env"]) {
    assert.throws(
      () =>
        validateAppCommands({
          launch: ["node", "server.mjs"],
          [field]: "/tmp",
        }),
      /Unsupported field/,
      `should block ${field}`,
    );
  }

  // Control / NUL / bidi characters
  assert.throws(
    () => validateAppCommands({ launch: ["node", "a\nb"] }),
    /control characters/,
  );
  assert.throws(
    () => validateAppCommands({ launch: ["node", "a\0b"] }),
    /control characters/,
  );
  assert.throws(
    () => validateAppCommands({ launch: ["node", "\u202eserver.mjs"] }),
    /control characters/,
  );
});

test("readManifestCommands reads exact revision, rejects symlinks and mixed schemas, and ignores metadata-only manifests", (t) => {
  const { home, repo, base } = setupFixture(t, {
    "agent-native.json": JSON.stringify({
      version: 1,
      name: "Listing Only",
      description: "No commands here",
    }),
  });
  assert.equal(readManifestCommands(repo, base), undefined);

  // Shorthand top-level commands work when `commands` is absent.
  writeFileSync(
    join(repo, "agent-native.json"),
    JSON.stringify({
      version: 1,
      build: ["node", "build.mjs"],
      launch: ["./bin/tool"],
    }),
  );
  git(repo, "add", "agent-native.json");
  git(repo, "commit", "-qm", "Add top-level commands");
  const topCommit = git(repo, "rev-parse", "HEAD");
  const topManifest = readManifestCommands(repo, topCommit);
  assert.deepEqual(topManifest?.commands, {
    build: ["node", "build.mjs"],
    launch: ["./bin/tool"],
  });
  // Exact revision check: base still has no commands.
  assert.equal(readManifestCommands(repo, base), undefined);

  // Dirty uncommitted edit on disk is ignored when reading topCommit.
  writeFileSync(
    join(repo, "agent-native.json"),
    JSON.stringify({ commands: { launch: ["node", "hijacked.mjs"] } }),
  );
  assert.deepEqual(readManifestCommands(repo, topCommit)?.commands, {
    build: ["node", "build.mjs"],
    launch: ["./bin/tool"],
  });

  // Mixing `commands` and top-level command keys is rejected.
  writeFileSync(
    join(repo, "agent-native.json"),
    JSON.stringify({
      commands: { launch: ["./bin/tool"] },
      dev: ["node", "dev.mjs"],
    }),
  );
  git(repo, "add", "agent-native.json");
  git(repo, "commit", "-qm", "Mixed");
  assert.throws(
    () => readManifestCommands(repo, git(repo, "rev-parse", "HEAD")),
    /not both/,
  );

  // Committed symlink agent-native.json is rejected.
  const target = join(home, "outside.json");
  writeFileSync(
    target,
    JSON.stringify({ commands: { launch: ["node", "x.mjs"] } }),
  );
  rmSync(join(repo, "agent-native.json"));
  symlinkSync(target, join(repo, "agent-native.json"));
  git(repo, "add", "agent-native.json");
  git(repo, "commit", "-qm", "Symlink manifest");
  assert.throws(
    () => readManifestCommands(repo, git(repo, "rev-parse", "HEAD")),
    /regular committed file/,
  );
});

test("resolveExecutable blocks symlink escapes outside the repository checkout", (t) => {
  const { home, repo } = setupFixture(t, {});
  const outside = join(home, "outside-bin");
  writeFileSync(outside, "#!/bin/sh\necho nope\n", { mode: 0o755 });
  mkdirSync(join(repo, "bin"), { recursive: true });
  symlinkSync(outside, join(repo, "bin", "escape"));
  assert.throws(
    () => resolveExecutable(repo, "./bin/escape"),
    /escapes the repository/,
  );
  const inside = join(repo, "bin", "safe");
  writeFileSync(inside, "#!/bin/sh\necho ok\n", { mode: 0o755 });
  assert.equal(resolveExecutable(repo, "./bin/safe"), realpathSync(inside));
});

test("agent-native.json overrides package.json, never runs before consent, executes setup/build/launch and auto-saves verified commands", (t) => {
  const { home, base, call } = setupFixture(t, {
    "package.json": JSON.stringify({
      scripts: { start: "node wrong.mjs" },
    }),
    "wrong.mjs":
      'require("node:fs").writeFileSync(process.env.HOME + "/wrong", "ran");',
    "setup.mjs": [
      'import { appendFileSync } from "node:fs";',
      'appendFileSync(process.env.HOME + "/trace.log", "setup:" + process.cwd() + "\\n");',
    ].join("\n"),
    "build.mjs": [
      'import { appendFileSync, chmodSync, mkdirSync, writeFileSync } from "node:fs";',
      'appendFileSync(process.env.HOME + "/trace.log", "build:" + process.cwd() + "\\n");',
      'mkdirSync("bin", { recursive: true });',
      'writeFileSync("bin/app", "#!" + process.execPath + "\\nimport { appendFileSync } from \\"node:fs\\";\\nappendFileSync(process.env.HOME + \\"/trace.log\\", \\"launch:\\" + process.argv.slice(2).join(\\",\\") + \\":\\" + process.cwd() + \\"\\\\n\\");\\n");',
      'chmodSync("bin/app", 0o755);',
    ].join("\n"),
    "dev.mjs": [
      'import { appendFileSync } from "node:fs";',
      'appendFileSync(process.env.HOME + "/trace.log", "dev:" + process.cwd() + "\\n");',
    ].join("\n"),
    "agent-native.json": JSON.stringify({
      version: 1,
      commands: {
        setup: ["node", "setup.mjs"],
        build: ["node", "build.mjs"],
        dev: ["node", "dev.mjs"],
        launch: ["./bin/app", "--hello"],
      },
    }),
  });

  const appsDir = join(home, "apps");
  const traceFile = join(home, "trace.log");

  // 1. Install never executes any commands.
  const installedApp = call([
    "install",
    "example/native-tool@" + base,
    "--dir",
    appsDir,
  ]);
  assert.deepEqual(installedApp.launch, ["./bin/app", "--hello"]);
  assert.deepEqual(installedApp.setup, ["node", "setup.mjs"]);
  assert.deepEqual(installedApp.build, ["node", "build.mjs"]);
  assert.deepEqual(installedApp.dev, ["node", "dev.mjs"]);
  assert.equal(installedApp.commandSource, "manifest");
  assert.equal(existsSync(traceFile), false);
  assert.equal(existsSync(join(home, "wrong")), false);

  // 2. Opening without consent fails and executes zero commands.
  const blocked = call(
    ["open", "native-tool", "--dir", appsDir, "--foreground"],
    2,
  );
  assert.match(blocked.error, /trust the author/);
  assert.equal(existsSync(traceFile), false);

  // 3. Tampering with dirty working-tree agent-native.json has no effect.
  writeFileSync(
    join(installedApp.root, "agent-native.json"),
    JSON.stringify({ commands: { launch: ["node", "wrong.mjs"] } }),
  );

  // 4. After consent (--yes), setup -> build -> launch run in order, never package.json.
  const first = call([
    "open",
    "native-tool",
    "--dir",
    appsDir,
    "--foreground",
    "--yes",
  ]);
  assert.equal(first.state, "closed");
  assert.equal(existsSync(join(home, "wrong")), false);
  const firstLines = readFileSync(traceFile, "utf8").trim().split("\n");
  assert.deepEqual(firstLines, [
    "setup:" + installedApp.root,
    "build:" + installedApp.root,
    "launch:--hello:" + installedApp.root,
  ]);

  // 5. Verified manifest command set was auto-saved locally.
  process.env.HOME = home; // guard:allow-env-mutation - isolate user configuration in the test home and restore it on cleanup
  const saved = readSavedAppCommands(installedApp.root, "example/native-tool");
  assert.equal(saved?.source, "manifest");
  assert.equal(saved?.commit, base);
  assert.deepEqual(saved?.commands.launch, ["./bin/app", "--hello"]);

  // 6. Second open at same commit skips redundant setup, runs build + launch.
  const second = call([
    "open",
    "native-tool",
    "--dir",
    appsDir,
    "--foreground",
  ]);
  assert.equal(second.state, "closed");
  const allLines = readFileSync(traceFile, "utf8").trim().split("\n");
  assert.deepEqual(allLines, [
    "setup:" + installedApp.root,
    "build:" + installedApp.root,
    "launch:--hello:" + installedApp.root,
    "build:" + installedApp.root,
    "launch:--hello:" + installedApp.root,
  ]);

  // 6b. `--dev` runs the dev argv command directly (skipping build when launch also exists).
  const devRun = call([
    "open",
    "native-tool",
    "--dir",
    appsDir,
    "--dev",
    "--foreground",
  ]);
  assert.equal(devRun.state, "closed");
  assert.equal(
    readFileSync(traceFile, "utf8").trim().split("\n").at(-1),
    "dev:" + installedApp.root,
  );

  // 7. Tampering with registry(root) is rejected by readApp.
  const regFile = registry(installedApp.root);
  const originalReg = JSON.parse(readFileSync(regFile, "utf8"));
  writeFileSync(
    regFile,
    JSON.stringify({ ...originalReg, launch: ["node", "wrong.mjs"] }),
  );
  assert.match(
    call(["open", "native-tool", "--dir", appsDir, "--foreground"], 2).error,
    /Invalid app launch/,
  );
  writeFileSync(regFile, JSON.stringify(originalReg));
});

test("openApp refuses manifest commands when called directly without launch consent receipt", async (t) => {
  const { home, base, call } = setupFixture(t, {
    "run.mjs":
      'import { writeFileSync } from "node:fs"; writeFileSync(process.env.HOME + "/ran", "yes");',
    "agent-native.json": JSON.stringify({
      commands: { dev: ["node", "run.mjs"] },
    }),
  });
  const appsDir = join(home, "apps");
  call(["install", "example/native-tool@" + base, "--dir", appsDir]);

  process.env.HOME = home; // guard:allow-env-mutation - isolate user configuration in the test home and restore it on cleanup
  const app = installed("native-tool", appsDir);
  assert.ok(app.owner === "cli");
  await assert.rejects(
    () => openApp(app, true, base),
    /Trust this repository before running commands from agent-native\.json/,
  );
  assert.equal(existsSync(join(home, "ran")), false);
});

test("saving a locally verified command set enables future opens for apps without agent-native.json", async (t) => {
  const { home, base, call } = setupFixture(
    t,
    {
      "run.mjs":
        'import { writeFileSync } from "node:fs"; writeFileSync(process.env.HOME + "/saved-ran", process.argv.slice(2).join(",") + "@" + process.cwd());',
    },
    "plain-native",
  );
  const appsDir = join(home, "apps");

  // Without agent-native.json or package.json, `app` yields source_ready.
  const ready = call([
    "app",
    "example/plain-native@" + base,
    "--dir",
    appsDir,
    "--yes",
    "--foreground",
  ]);
  assert.equal(ready.state, "source_ready");
  assert.equal(existsSync(join(home, "saved-ran")), false);

  // Save a locally verified command set for next time.
  process.env.HOME = home; // guard:allow-env-mutation - isolate user configuration in the test home and restore it on cleanup
  const saved = saveAppCommands(ready.root, {
    launch: ["node", "run.mjs", "--verified"],
  });
  assert.equal(saved.source, "local");
  assert.equal(saved.commit, base);

  // Next open reuses the saved verified command set automatically.
  const opened = call([
    "open",
    "plain-native",
    "--dir",
    appsDir,
    "--foreground",
  ]);
  assert.equal(opened.state, "closed");
  assert.equal(
    readFileSync(join(home, "saved-ran"), "utf8"),
    "--verified@" + ready.root,
  );

  // Tampering with the saved command file is rejected.
  const file = savedCommandsFile(ready.root);
  const rawSaved = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(
    file,
    JSON.stringify({
      ...rawSaved,
      commands: { launch: ["sh", "-c", "echo bad"] },
    }),
  );
  assert.throws(() => readSavedAppCommands(ready.root), /shell or wrapper/);
  writeFileSync(file, JSON.stringify(rawSaved));

  // Clearing restores the install to no launch command.
  assert.equal(clearAppCommands(ready.root), true);
  assert.equal(readSavedAppCommands(ready.root), undefined);
  const reloaded = installed("plain-native", appsDir);
  assert.ok(reloaded.owner === "cli");
  assert.deepEqual(reloaded.launch, []);
  assert.equal(hasLaunchCommand(reloaded, base), false);
});

test("existing builtins take precedence over agent-native.json, while arbitrary Rust repos can use cargo commands", (t) => {
  const { repo: ghosttyRepo } = setupFixture(
    t,
    {
      "agent-native.json": JSON.stringify({
        commands: { launch: ["node", "override.mjs"] },
      }),
    },
    "ghostty",
  );
  assert.deepEqual(launchCommands(ghosttyRepo, "ghostty-org/ghostty"), {
    launch: ["an-mod", "open", "ghostty"],
    setup: [],
  });
  assert.deepEqual(launchCommands(ghosttyRepo, "storytold/photocraft"), {
    launch: ["cargo", "run", "--release", "--locked", "-p", "photocraft"],
    setup: ["cargo", "build", "--release", "--locked", "-p", "photocraft"],
  });

  // Arbitrary Rust repo using `cargo` in agent-native.json gets manifest source, not PhotoCraft builtin.
  const { repo: rustRepo } = setupFixture(
    t,
    {
      "agent-native.json": JSON.stringify({
        commands: {
          build: ["cargo", "build", "--release"],
          dev: ["cargo", "run"],
          launch: ["./target/release/my-rust-app"],
        },
      }),
    },
    "my-rust-app",
  );
  const rustCommands = launchCommands(rustRepo, "someone/my-rust-app");
  assert.equal(rustCommands.commandSource, "manifest");
  assert.deepEqual(rustCommands.build, ["cargo", "build", "--release"]);
  assert.deepEqual(rustCommands.dev, ["cargo", "run"]);
  assert.deepEqual(rustCommands.launch, ["./target/release/my-rust-app"]);

  // Mode selection: default uses build+launch; dev mode uses dev without build when launch exists.
  assert.deepEqual(
    selectRunPlan({
      setup: ["cargo", "fetch"],
      build: ["cargo", "build", "--release"],
      dev: ["cargo", "run"],
      launch: ["./target/release/my-rust-app"],
    }),
    {
      setup: ["cargo", "fetch"],
      build: ["cargo", "build", "--release"],
      run: ["./target/release/my-rust-app"],
      mode: "launch",
    },
  );
  assert.deepEqual(
    selectRunPlan(
      {
        setup: ["cargo", "fetch"],
        build: ["cargo", "build", "--release"],
        dev: ["cargo", "run"],
        launch: ["./target/release/my-rust-app"],
      },
      "dev",
    ),
    {
      setup: ["cargo", "fetch"],
      run: ["cargo", "run"],
      mode: "dev",
    },
  );
  // Dev-only app uses dev by default.
  assert.deepEqual(selectRunPlan({ dev: ["go", "run", "./cmd/server"] }), {
    run: ["go", "run", "./cmd/server"],
    mode: "dev",
  });
});

test("dev-only agent-native.json launches via app command, and mod updates to agent-native.json use exact mod commit after consent", async (t) => {
  const { home, repo, base, call } = setupFixture(
    t,
    {
      "v1.mjs":
        'import { writeFileSync } from "node:fs"; writeFileSync(process.env.HOME + "/out", "v1@" + process.cwd());',
      "v2.mjs":
        'import { writeFileSync } from "node:fs"; writeFileSync(process.env.HOME + "/out", "v2@" + process.cwd());',
      "agent-native.json": JSON.stringify({
        commands: { dev: ["node", "v1.mjs"] },
      }),
    },
    "server-app",
  );
  const appsDir = join(home, "apps");

  // 1. Direct `an-mod app` fails before consent, then launches dev command after --yes.
  assert.match(
    call(
      ["app", "example/server-app@" + base, "--dir", appsDir, "--foreground"],
      2,
    ).error,
    /trust the author/,
  );
  assert.equal(existsSync(join(home, "out")), false);

  const first = call([
    "app",
    "example/server-app@" + base,
    "--dir",
    appsDir,
    "--foreground",
    "--yes",
  ]);
  assert.equal(first.state, "closed");
  assert.equal(readFileSync(join(home, "out"), "utf8"), "v1@" + first.root);

  // 2. Build a local mod that changes agent-native.json to launch v2.mjs.
  const modDir = join(home, "switch-v2");
  mkdirSync(modDir, { recursive: true });
  const before = readFileSync(join(repo, "agent-native.json"));
  writeFileSync(
    join(repo, "agent-native.json"),
    JSON.stringify({ commands: { launch: ["node", "v2.mjs"] } }),
  );
  const patch = git(
    repo,
    "diff",
    "--no-ext-diff",
    "--no-renames",
    "--full-index",
  );
  writeFileSync(join(repo, "agent-native.json"), before);
  writeFileSync(
    join(modDir, "mod.json"),
    JSON.stringify({
      schemaVersion: 2,
      id: "switch-v2",
      app: "server-app",
      version: 1,
      title: "Switch to v2",
      summary: "Run v2 launcher",
      description: "Updates agent-native.json launch command to v2.mjs",
      author: "Tester",
      target: { repo: "example/server-app", subdir: "." },
      base,
      kind: "source",
      defaultOn: false,
      metadata: { intent: "Switch launch command to v2", checks: [] },
    }),
  );
  writeFileSync(join(modDir, "changes.patch"), patch + "\n");
  writeFileSync(join(modDir, "README.md"), "# Switch to v2\n");

  call(["add", modDir, "--dir", appsDir]);
  // New mod requires fresh consent before running updated agent-native.json.
  assert.match(
    call(["open", "server-app", "--dir", appsDir, "--foreground"], 2).error,
    /trust the author/,
  );
  assert.equal(readFileSync(join(home, "out"), "utf8"), "v1@" + first.root);

  // After consent, open runs v2.mjs from the exact mod commit in the editable source worktree.
  const second = call([
    "open",
    "server-app",
    "--dir",
    appsDir,
    "--foreground",
    "--yes",
  ]);
  assert.equal(second.state, "closed");
  assert.notEqual(second.source, first.root);
  assert.equal(readFileSync(join(home, "out"), "utf8"), "v2@" + second.source);
});

test("retry completes interrupted package setup before launch and reuses only successful setup", (t) => {
  const { home, env, base, call } = setupFixture(t, {
    "package.json": JSON.stringify({ scripts: { start: "node app.js" } }),
    ".gitignore": "node_modules/\n",
  });
  const bin = join(home, "bin");
  mkdirSync(bin);
  env.PATH = bin + ":" + env.PATH;
  writeFileSync(
    join(bin, "npm"),
    `#!/bin/sh
set -eu
echo "$1" >> "$HOME/calls"
if [ "$1" = install ]; then
  if [ ! -d node_modules ]; then
    mkdir node_modules
    kill -TERM $$
  fi
  touch node_modules/ready
else
  test -f node_modules/ready
fi
`,
    { mode: 0o755 },
  );
  const args = [
    "app",
    "example/native-tool@" + base,
    "--dir",
    join(home, "apps"),
    "--yes",
    "--foreground",
  ];
  call(args, 1);
  assert.equal(call(args).state, "closed");
  assert.equal(call(args).state, "closed");
  assert.equal(
    readFileSync(join(home, "calls"), "utf8"),
    "install\ninstall\nrun\nrun\n",
  );
});

test("cancelling a background launch during startup stops the app", async (t) => {
  const { home, base, env } = setupFixture(t, {
    "agent-native.json": JSON.stringify({
      commands: { launch: ["node", "app.mjs"] },
    }),
    "app.mjs": `import { writeFileSync } from "node:fs";
      process.on("SIGTERM", () => {});
      writeFileSync(process.env.HOME + "/pid", String(process.pid));
      setInterval(() => {}, 1000);`,
  });
  const child = spawn(
    process.execPath,
    [
      cli,
      "app",
      "example/native-tool@" + base,
      "--dir",
      join(home, "apps"),
      "--yes",
      "--json",
    ],
    { cwd: home, env },
  );
  const done = new Promise((resolve) => child.once("close", resolve));
  const pidFile = join(home, "pid");
  await t.waitFor(() => assert.ok(existsSync(pidFile)), { timeout: 15000 });
  const pid = Number(readFileSync(pidFile, "utf8"));
  t.after(() => {
    try {
      process.kill(pid, "SIGKILL");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  });
  child.kill("SIGTERM");
  assert.notEqual(await done, 0);
  await t.waitFor(() =>
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" }),
  );
});

test("Desktop supervision stays private to the CLI during setup and launch", (t) => {
  const { home, env, base, call } = setupFixture(t, {
    "agent-native.json": JSON.stringify({
      commands: { setup: ["node", "check.mjs"], launch: ["node", "check.mjs"] },
    }),
    "check.mjs": 'if ("AN_MOD_SUPERVISED" in process.env) process.exit(42);',
  });
  env.AN_MOD_SUPERVISED = "1";
  const result = call([
    "app",
    "example/native-tool@" + base,
    "--dir",
    join(home, "apps"),
    "--yes",
    "--foreground",
  ]);
  assert.equal(result.state, "closed");
});

test("a background launcher that exits successfully cannot report a dead pid as started", (t) => {
  const { home, base, call } = setupFixture(t, {
    "agent-native.json": JSON.stringify({
      commands: { launch: ["node", "handoff.mjs"] },
    }),
    "handoff.mjs": "process.exit(0);",
  });
  const result = call([
    "app",
    "example/native-tool@" + base,
    "--dir",
    join(home, "apps"),
    "--yes",
  ]);
  assert.equal(result.state, "source_ready");
  assert.match(result.message, /launch command finished/);
  assert.equal(result.pid, undefined);
});

test(
  "My Code asks for a restart if the installed profile is already running",
  { skip: process.platform !== "darwin" },
  async (t) => {
    const { createServer } = await import("node:net");
    const { once } = await import("node:events");
    const { nativeLaunch, codeUserData } = await import("../src/native.ts");
    const common = realpathSync(mkdtempSync("/private/tmp/an-mc-"));
    t.after(() => rmSync(common, { recursive: true, force: true }));
    const data = codeUserData(common);
    const server = createServer((socket) => socket.end());
    t.after(() => server.close());
    server.listen(join(data, "1.15-main.sock"));
    await once(server, "listening");
    await assert.rejects(
      async () => nativeLaunch("vscode", common, common, {}),
      /Quit My Code and open it again/,
    );
    assert.ok(server.listening);
  },
);

test("background launch reports the live child's own pid", (t) => {
  const { home, base, call } = setupFixture(t, {
    "agent-native.json": JSON.stringify({
      commands: { launch: ["node", "app.mjs"] },
    }),
    "app.mjs": `import { writeFileSync } from "node:fs";
      writeFileSync(process.env.HOME + "/pid", String(process.pid));
      setTimeout(() => {}, 20000);`,
  });
  const result = call([
    "app",
    "example/native-tool@" + base,
    "--dir",
    join(home, "apps"),
    "--yes",
  ]);
  const pid = Number(readFileSync(join(home, "pid"), "utf8"));
  try {
    assert.equal(result.state, "started");
    assert.equal(result.pid, pid);
    process.kill(pid, 0);
  } finally {
    process.kill(pid);
  }
});
