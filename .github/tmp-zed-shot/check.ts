import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

// Follows the mod's README on a disposable GitHub Mac. The commands and the
// settings path come from that file.
assert.equal(process.env.GITHUB_ACTIONS, "true");
const phase = process.argv[2]!;
const tmp = process.env.RUNNER_TEMP!;
const home = homedir();
const out = join(tmp, "evidence");
const folder = resolve("mods/zed/zed-test-screenshot");
const readme = readFileSync(join(folder, "README.md"), "utf8");
const root = join(home, ".agent-native/apps/zed");
const demo = join(home, "halo-shop");
const base = "3b41dc26161f439597e42a189131869c46775d8c";
const factsFile = join(out, "facts.json");
const facts: Record<string, unknown> = existsSync(factsFile)
  ? JSON.parse(readFileSync(factsFile, "utf8"))
  : {};
const note = (more: Record<string, unknown>) => {
  Object.assign(facts, more);
  writeFileSync(factsFile, JSON.stringify(facts, null, 2) + "\n");
  console.log(JSON.stringify(more));
};
const command = (verb: RegExp) => {
  const found = [...readme.matchAll(/npx an-mod[^`\n]+/g)]
    .map((m) => m[0])
    .find((c) => verb.test(c));
  assert(found, "The README lacks " + verb);
  return found;
};
const settings = join(home, readme.match(/`~\/([^`\n]*settings\.json)`/)![1]!);
// Only macOS and the README's tools.
const env = (path = process.env.README_PATH!) => ({
  HOME: home,
  USER: process.env.USER,
  LOGNAME: process.env.USER,
  TMPDIR: process.env.TMPDIR,
  LANG: "en_US.UTF-8",
  SHELL: "/bin/zsh",
  PATH: path,
  // The public run uses npm and the public list, like everyone.
  ...(process.env.PUBLIC
    ? {}
    : {
        AGENT_NATIVE_MODS_CATALOG: resolve(
          "packages/docs/public/mods/index.json",
        ),
      }),
});
const type = (line: string, path?: string) => {
  const start = Date.now();
  const r = spawnSync("/bin/zsh", ["-c", line], {
    cwd: home,
    env: env(path),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120 * 60_000,
  });
  console.log("$ " + line + "\n" + r.stdout + r.stderr);
  return { ...r, seconds: Math.round((Date.now() - start) / 1000) };
};
const run = (cwd: string, program: string, ...args: string[]) =>
  execFileSync(program, args, { cwd, encoding: "utf8" });
const free = () =>
  Number(run(home, "/bin/df", "-k", home).split("\n")[1]!.split(/\s+/)[3]) /
  1024;
const size = (path: string) =>
  existsSync(path)
    ? Math.round(
        Number(run(home, "/usr/bin/du", "-sk", path).split("\t")[0]) / 1024,
      )
    : 0;

// Files of a Zed that the person already has. My Editor must not use or change them.
const personal = [
  ".config/zed/settings.json",
  "Library/Application Support/Zed/db/marker",
].map((f) => join(home, f));
const personalText = '{ "theme": "One Light", "ui_font_size": 40 }\n';
const keychain = () =>
  (
    run(home, "/usr/bin/security", "dump-keychain").match(
      /zed|agentnative|my.?editor/gi,
    ) ?? []
  ).length;

interface Opened {
  pid: number;
  cwd: string;
  commit: string;
  launch: string[];
}
const profile = join(root, ".git/agent-native/zed");
const copies = () =>
  run(home, "/bin/ps", "-axww", "-o", "pid=,command=")
    .split("\n")
    .filter(
      (l) => l.includes(profile + "/built/") && !l.includes("--crash-handler"),
    )
    .map((l) => Number.parseInt(l));
const saved = join(tmp, "opened.json");
const open = (line: string) => {
  const r = type(line);
  assert.equal(r.status, 0);
  const app = JSON.parse(r.stdout) as Opened;
  assert(app.launch[0]!.startsWith(root + "/.git/agent-native/zed/built/"));
  writeFileSync(saved, JSON.stringify(app));
  return { ...app, seconds: r.seconds };
};
const ui = (name: string, ...lines: string[]) => {
  const app = JSON.parse(readFileSync(saved, "utf8")) as Opened;
  const file = join(tmp, name + ".ui");
  writeFileSync(file, lines.join("\n").replaceAll("@", out + "/"));
  const r = spawnSync(
    join(tmp, "ui"),
    [String(app.pid), app.launch[0]!, file],
    { encoding: "utf8", env: { ...process.env }, timeout: 600_000 },
  );
  console.log(`== ${name}\n` + r.stdout + r.stderr);
  assert.equal(r.status, 0, name);
  return r.stdout;
};
const click = JSON.parse(
  readFileSync(resolve(".github/tmp-zed-shot/points.json"), "utf8"),
) as Record<string, string>;

const phases: Record<string, () => void> = {
  prepare() {
    for (const file of personal) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, personalText);
    }
    // The website doesn't list the mod yet, so its two files wait where an-mod keeps downloads.
    if (!process.env.PUBLIC) {
      const index = JSON.parse(
        readFileSync("packages/docs/public/mods/index.json", "utf8"),
      );
      const { source } = index.mods.find(
        (m: { id: string }) => m.id === "zed-test-screenshot",
      );
      const objects = join(home, ".agent-native/mods/objects");
      mkdirSync(objects, { recursive: true });
      cpSync(join(folder, "mod.json"), join(objects, source.manifest));
      cpSync(join(folder, "changes.patch"), join(objects, source.patch));
    }
    note({
      commit: process.env.GITHUB_SHA,
      keychainBefore: keychain(),
      mac: run(home, "/usr/bin/sw_vers", "-productVersion").trim(),
      cpu: run(
        home,
        "/usr/sbin/sysctl",
        "-n",
        "machdep.cpu.brand_string",
      ).trim(),
      cores: run(home, "/usr/sbin/sysctl", "-n", "hw.ncpu").trim(),
      memoryGB:
        Number(run(home, "/usr/sbin/sysctl", "-n", "hw.memsize")) / 2 ** 30,
    });
  },
  missing() {
    const r = type(command(/zed zed-test-screenshot$/), process.env.BARE_PATH);
    assert.notEqual(r.status, 0);
    const text = r.stdout + r.stderr;
    note({
      missingSeconds: r.seconds,
      missing: [...text.matchAll(/(?:^|\\n|\n)- ([^\n\\]+)/g)].map((m) => m[1]),
    });
    assert.match(text, /Rust 1\.100 or later/);
    assert.match(text, /CMake/);
    assert.doesNotMatch(text, /Command Line Tools/);
  },
  install() {
    const log = join(tmp, "free");
    const room = free();
    const watch = spawn(
      "/bin/bash",
      ["-c", 'while /bin/df -k "$HOME" >> "$1"; do sleep 3; done', "df", log],
      { stdio: "ignore" },
    );
    const app = open(command(/zed zed-test-screenshot$/));
    watch.kill();
    const seen = readFileSync(log, "utf8")
      .split("\n")
      .filter((l) => l.startsWith("/"))
      .map((l) => Number(l.split(/\s+/)[3]) / 1024);
    note({
      installSeconds: app.seconds,
      peakMB: Math.round(room - Math.min(...seen)),
      keptMB: Math.round(room - free()),
      folderMB: size(root),
      appMB: size(dirname(dirname(dirname(app.launch[0]!)))),
      cargoMB: size(join(home, ".cargo")),
      registryMB:
        size(join(home, ".cargo/registry")) + size(join(home, ".cargo/git")),
      rustMB: size(
        join(home, ".rustup/toolchains/1.100.0-aarch64-apple-darwin"),
      ),
      toolchains: readdirSync(join(home, ".rustup/toolchains")),
      rustup: run(app.cwd, "rustup", "toolchain", "list").trim().split("\n"),
      rustc: run(app.cwd, "rustc", "--version").trim(),
      cmake: run(home, "cmake", "--version").split("\n")[0],
      tools: run(home, "/usr/bin/xcode-select", "-p").trim(),
      sdk: run(
        home,
        "/usr/bin/xcrun",
        "--sdk",
        "macosx",
        "--show-sdk-version",
      ).trim(),
    });
    run(
      app.cwd,
      "git",
      "apply",
      "--reverse",
      "--check",
      join(folder, "changes.patch"),
    );
  },
  first() {
    assert.deepEqual(JSON.parse(readFileSync(settings, "utf8")), {
      telemetry: { diagnostics: false, metrics: false },
    });
    ui("first", "front", "wait 6000", "windows", "shot @01-first.png", "quit");
    // From Finder or the Dock it gets no arguments.
    const app = JSON.parse(readFileSync(saved, "utf8")) as Opened;
    run(home, "/usr/bin/open", dirname(dirname(dirname(app.launch[0]!))));
    let pids: number[] = [];
    for (let i = 0; i < 40 && !pids.length; i++) {
      run(home, "/bin/sleep", "0.5");
      pids = copies();
    }
    assert.equal(pids.length, 1);
    writeFileSync(saved, JSON.stringify({ ...app, pid: pids[0] }));
    ui("dock", "front", "wait 6000", "shot @01-dock.png", "quit");
    assert(!existsSync(join(home, "Library/Application Support/My-Editor")));
    note({ firstSettings: "telemetry off", dock: "own data folder" });
  },
  interrupt() {
    // A separate Mac: Control-C in the middle of the build, then a personal Cargo target.
    const line = command(/zed zed-test-screenshot$/);
    const target = join(profile, "target");
    const code = execFileSync(
      process.execPath,
      [resolve(".github/tmp-zed-shot/interrupt.ts"), line, target, "700"],
      { cwd: home, env: env(), encoding: "utf8" },
    );
    console.log(code);
    assert.match(code, /exit 130/);
    assert(!existsSync(target));
    writeFileSync(
      join(home, ".cargo/config.toml"),
      '[build]\ntarget = "wasm32-wasip2"\n',
    );
    const app = open(line);
    assert(!existsSync(target));
    note({
      controlC: "exit 130, build files gone",
      secondInstall: app.seconds,
    });
  },
  project() {
    // A normal project: the page is right, its reference screenshot is saved, then a change hides the button.
    cpSync(resolve(".github/tmp-zed-shot/demo"), demo, { recursive: true });
    const page = join(demo, "shop.html");
    const broken = readFileSync(page, "utf8");
    writeFileSync(page, broken.replace("visibility:hidden; ", ""));
    const sh = (line: string) =>
      execFileSync("/bin/zsh", ["-c", line], {
        cwd: demo,
        env: env(),
        stdio: "inherit",
      });
    sh(
      "npm ci --no-audit --no-fund && npx playwright install chromium && npx playwright test --update-snapshots && npx playwright test",
    );
    writeFileSync(page, broken);
    const task = readme.match(/```json\n([\s\S]*?)```/)![1]!;
    writeFileSync(join(demo, ".zed/tasks.json"), task);
  },
  open() {
    writeFileSync(
      settings,
      '{ "telemetry": { "diagnostics": false, "metrics": false }, "theme": "One Dark", "enable_language_server": false, "cursor_blink": false }\n',
    );
    const before = statSync(
      JSON.parse(readFileSync(saved, "utf8")).launch[0],
    ).mtimeMs;
    const app = open(command(/open zed$/));
    note({ reopenSeconds: app.seconds });
    assert.equal(
      statSync(app.launch[0]!).mtimeMs,
      before,
      "It was built again",
    );
    ui(
      "open",
      "front",
      "wait 5000",
      "size 1280 800",
      "shot @02-reopened.png",
      "key cmd o",
      "wait 2500",
      "windows",
      "key cmd shift g",
      "wait 1500",
      "type " + demo,
      "wait 800",
      "key return",
      "wait 1500",
      "key return",
      "wait 5000",
      "windows",
      "shot @03-project.png",
    );
    ui(
      "trust",
      ...click.trust!.split(";"),
      "wait 2500",
      "shot @04-trusted.png",
      "key cmd p",
      "wait 1200",
      "type shop.spec",
      "wait 1500",
      "key return",
      "wait 4000",
      "shot @05-spec.png",
    );
    // The same command again, while another app is in front.
    run(home, "/usr/bin/open", "-a", "Finder");
    run(home, "/bin/sleep", "2");
    const again = type(command(/open zed$/));
    assert.equal(again.status, 0);
    ui("again", "active", "wait 1000", "shot @05-again.png");
    assert.deepEqual(copies(), [app.pid]);
    note({ secondOpen: "one copy, in front" });
  },
  fail() {
    ui(
      "fail",
      "cream",
      `click ${click.run}`,
      "until shown 60",
      "move 700 700 200",
      "wait 1500",
      "shot @06-failed.png",
      "cream",
    );
    note({
      reportFilesLeft: readdirSync(process.env.TMPDIR!).filter((f) =>
        f.startsWith("zed-playwright-"),
      ),
    });
  },
  film() {
    ui(
      "film",
      ...readFileSync(resolve(".github/tmp-zed-shot/film.txt"), "utf8")
        .trim()
        .split("\n"),
    );
  },
  fixed() {
    const page = join(demo, "shop.html");
    writeFileSync(
      page,
      readFileSync(page, "utf8").replace("visibility:hidden; ", ""),
    );
    // Running it again takes the old picture away. A failure would bring a new one back within these seconds.
    ui(
      "fixed",
      `click ${click.run}`,
      "until gone 20",
      "wait 9000",
      "cream",
      "until gone 1",
      "shot @20-passed.png",
      "quit",
    );
  },
  layout() {
    // The folders from Playwright's documentation: tests in one, reference screenshots in another.
    const page = join(demo, "shop.html");
    const right = readFileSync(page, "utf8");
    const config = join(demo, "playwright.config.ts");
    const spec = join(demo, "tests/lamp.spec.ts");
    mkdirSync(dirname(spec));
    renameSync(join(demo, "shop.spec.ts"), spec);
    const text = readFileSync(config, "utf8").replace(
      "defineConfig({",
      "defineConfig({\n  testDir: './tests',\n  snapshotPathTemplate: '__screenshots__/{testFilePath}/{arg}{ext}',",
    );
    writeFileSync(config, text);
    execFileSync("/bin/zsh", ["-c", "npx playwright test --update-snapshots"], {
      cwd: demo,
      env: env(),
      stdio: "inherit",
    });
    assert(existsSync(join(demo, "__screenshots__/lamp.spec.ts/halo.png")));
    writeFileSync(
      page,
      readFileSync(resolve(".github/tmp-zed-shot/demo/shop.html")),
    );
    assert.notEqual(readFileSync(page, "utf8"), right);
    const before = readFileSync(spec, "utf8");
    open(command(/open zed$/));
    ui(
      "layout",
      "front",
      "wait 6000",
      "shot @21-restored.png",
      "key cmd p",
      "wait 1200",
      "type lamp.spec",
      "wait 1500",
      "key return",
      "wait 4000",
      // Spaces at the end of a line go away when the task saves the file.
      "key cmd right",
      "type   ",
      "wait 500",
      "shot @22-edited.png",
      `click ${click.run}`,
      "until shown 60",
      "move 700 700 200",
      "wait 1500",
      "shot @23-layout.png",
      "quit",
    );
    assert.equal(readFileSync(spec, "utf8"), before);
    note({ layout: "testDir and snapshotPathTemplate, saved at the start" });
  },
  after() {
    for (const file of personal)
      assert.equal(readFileSync(file, "utf8"), personalText);
    assert.deepEqual(readdirSync(dirname(personal[0]!)), ["settings.json"]);
    assert.deepEqual(
      readdirSync(join(home, "Library/Application Support/Zed")),
      ["db"],
    );
    const data = join(root, ".git/agent-native/zed/data");
    const found = run(
      home,
      "/usr/bin/find",
      ".config",
      "Library",
      ".local",
      ".cache",
      "-maxdepth",
      "4",
      "-iname",
      "*zed*",
      "-prune",
      "-o",
      "-iname",
      "My-Editor*",
      "-prune",
    )
      .trim()
      .split("\n");
    note({
      keychainAfter: keychain(),
      ownFiles: found,
      dataMode: (statSync(data).mode & 0o777).toString(8),
      dataFolder: readdirSync(data),
      config: readdirSync(join(data, "config")),
    });
    assert.equal(facts.keychainAfter, facts.keychainBefore);
  },
  remove() {
    const r = type(command(/remove zed-test-screenshot/));
    assert.equal(r.status, 0);
    const result = JSON.parse(r.stdout);
    assert.deepEqual(result.mods, []);
    run(
      root,
      "git",
      "diff",
      "--exit-code",
      base,
      result.commit,
      "--",
      ".",
      ":!.agent-native/mods.lock.json",
    );
    assert.equal(run(root, "git", "status", "--porcelain"), "");
    note({ removed: true, sourceEqualToZed: true });
  },
  rebuild() {
    const before = JSON.parse(readFileSync(saved, "utf8")) as Opened;
    const app = open(command(/open zed$/));
    assert.notEqual(app.launch[0], before.launch[0]);
    assert(
      !existsSync(join(app.cwd, "crates/editor/src/runnables/screenshot.rs")),
    );
    ui("rebuild", "front", "wait 6000", "shot @30-without-mod.png", "quit");
    assert.deepEqual(copies(), []);
    note({ rebuildSeconds: app.seconds, folderAfterRebuildMB: size(root) });
  },
};
phases[phase]!();
note({ passed: [...((facts.passed as string[]) ?? []), phase] });
