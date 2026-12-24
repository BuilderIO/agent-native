import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

// A person with a new Mac who follows the mod's README. Every command and the
// settings path come from that file. an-mod comes from npm and reads the list of
// mods on the website. The files here are only compared with what it installed.
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.arch, "arm64");
const tmp = process.env.RUNNER_TEMP!;
const out = join(tmp, "evidence");
// Pictures wait here. They join the evidence only after a clean, proven run.
const shots = join(tmp, "pictures");
mkdirSync(shots);
const home = homedir();
const folder = resolve("mods/ghostty/ghostty-tag-agent");
const patch = join(folder, "changes.patch");
const base = "83fb95624b0439ee660c2679b43b38c8b63769cd";
const readme = readFileSync(join(folder, "README.md"), "utf8");
const facts: Record<string, unknown> = {
  commit: process.env.GITHUB_SHA,
};

// Public results use these fixed names only. Details stay in the private log.
type Step =
  | "readme"
  | "published"
  | "setup"
  | "install"
  | "own-app"
  | "picker"
  | "quit"
  | "reopen"
  | "settings"
  | "no-rebuild"
  | "personal-settings"
  | "pack"
  | "remove"
  | "stock-refused";
const failed: Step[] = [];
const record = (name: Step, ok: boolean) => {
  if (!ok) failed.push(name);
  appendFileSync(join(tmp, ok ? "passed" : "failed"), name + "\n");
};
// Any failed step ends the run. Nothing is typed or opened after it.
function step<T>(name: Step, task: () => T): T {
  stage = "none";
  try {
    const result = task();
    record(name, true);
    return result;
  } catch (error) {
    record(name, false);
    throw error;
  }
}
const run = (cwd: string, program: string, ...args: string[]) =>
  execFileSync(program, args, { cwd, encoding: "utf8", timeout: 150_000 });

const commands = [...readme.matchAll(/npx an-mod[^`\n]+/g)].map((m) => m[0]);
const command = (verb: RegExp) => {
  const found = commands.find((c) => verb.test(c));
  assert(found, "The README lacks " + verb);
  return found;
};
// Settings a person may already have for their own Ghostty, in the current and
// the older file name. If the mod used one, this title would show in its window.
const library = "Library/Application Support";
const personal = {
  config: join(home, ".config/ghostty/config.ghostty"),
  configOld: join(home, ".config/ghostty/config"),
  library: join(home, library, "com.mitchellh.ghostty/config.ghostty"),
  libraryOld: join(home, library, "com.mitchellh.ghostty/config"),
};
// The same file in a folder that no program knows. When this one is read too,
// something on this Mac reads files like these without looking for Ghostty's.
const files = {
  ...personal,
  control: join(home, library, "com.example.no-such-app/config.ghostty"),
};
type Name = keyof typeof files;
const names = Object.keys(files) as Name[];
const personalTitle = "Personal Ghostty settings";
const personalText = `title = ${personalTitle}\nfont-size = 40\n`;
const prompts = join(tmp, "prompts");
const quiet = 30_000;
const pause = (ms: number) =>
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// macOS updates the date of the last read only while it is older than the date
// of the last change. With a change in the future, every single read shows.
const future = new Date("2040-01-01T00:00:00Z");
const lastRead = (name: Name) =>
  statSync(files[name], { bigint: true, throwIfNoEntry: false })?.atimeNs;
let before: (bigint | undefined)[] = [];
// Which files were read since the end of the setup. Looks at dates only.
const reads: Record<string, Record<string, boolean>> = {};
const note = (moment: string) => {
  reads[moment] = Object.fromEntries(
    names.map((name, i) => [name, lastRead(name) !== before[i]]),
  );
  facts.readSinceSetup = reads;
};

interface Opened {
  pid: number;
  cwd: string;
  commit: string;
  launch: string[];
  // Only the install command prints this. "open" has no such field.
  root?: string;
}
// Where in a step it ended. Fixed names only, like the steps.
type Stage =
  | "command"
  | "output"
  | "place"
  | "process"
  | "source"
  | "window"
  | "none";
let stage: Stage = "none";
const binaryOf = (app: Opened) =>
  join(
    app.cwd,
    "macos/build/ReleaseLocal/GhosttyTag.app/Contents/MacOS/ghostty",
  );
// The helper refuses any process that isn't this exact Ghostty Tag build.
const tool = (app: Opened, ...args: string[]) =>
  run(
    home,
    join(tmp, "window"),
    String(app.pid),
    binaryOf(app),
    ...args,
  ).trim();

let env: NodeJS.ProcessEnv = {};
const type = (line: string) =>
  execFileSync("/bin/zsh", ["-c", line], {
    cwd: home,
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", 2],
    timeout: 40 * 60_000,
  });

// "unproven" is true from the moment a command may have opened an app until
// that app is proven to be ours, or proven not to have opened.
let unproven = false;
let opened: Opened | undefined;
let running: Opened | undefined;
const open = (line: string) => {
  unproven = true;
  opened = undefined;
  stage = "command";
  const text = type(line);
  stage = "output";
  opened = JSON.parse(text) as Opened;
  return opened;
};
// The first install, once it is proven. Every later app has to be this one.
let own: { root: string; commit: string; cwd: string } | undefined;
// Compares what a command printed with the place we expect. Runs before the
// helper may touch the process, in cleanup too.
const inPlace = (app: Opened) => {
  assert(Number.isInteger(app.pid) && app.pid > 1);
  const root = own?.root ?? join(home, ".agent-native/apps/ghostty");
  if (!own || app.root !== undefined) assert.equal(app.root, root);
  assert.match(app.commit, /^[a-f0-9]{40}$/);
  assert.equal(app.cwd, join(root, ".git/agent-native/launch", app.commit));
  assert.equal(app.launch[0], binaryOf(app));
  if (own) {
    assert.equal(app.commit, own.commit);
    assert.equal(app.cwd, own.cwd);
  }
  return root;
};
const prove = (app: Opened) => {
  stage = "place";
  const root = inPlace(app);
  stage = "process";
  tool(app, "identify");
  running = app;
  unproven = false;
  stage = "source";
  run(app.cwd, "git", "apply", "--reverse", "--check", patch);
  own ??= { root, commit: app.commit, cwd: app.cwd };
  stage = "window";
  return root;
};
const quit = () => {
  stage = "process";
  tool(running!, "quit");
  running = undefined;
};

let finished = false;
try {
  const steps = step("readme", () => ({
    install: command(/^npx an-mod\S* ghostty ghostty-tag-agent$/),
    open: command(/^npx an-mod\S* open ghostty$/),
    remove: command(/^npx an-mod\S* remove ghostty-tag-agent\b/),
    settings: readme.match(/`([^`\n]*config\.ghostty)`/)![1]!,
  }));
  facts.readme = steps;

  step("setup", () => {
    for (const name of names) {
      const file = files[name];
      assert(!existsSync(file));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, personalText);
      utimesSync(file, new Date(), future);
    }
    // macOS may read new files by itself. Wait until it leaves them alone, with
    // no app of ours on this Mac yet.
    const start = Date.now();
    let since = start;
    before = names.map(lastRead);
    while (Date.now() - since < quiet) {
      assert(Date.now() - start < 5 * quiet, "Something keeps reading them");
      pause(quiet / 60);
      const now = names.map(lastRead);
      if (now.some((date, i) => date !== before[i])) since = Date.now();
      before = now;
    }
    facts.settledSeconds = Math.round((Date.now() - start) / 1000);
    // The comparison without an app: the same wait again, and nothing may move.
    pause(quiet);
    note("setup");
    assert(!Object.values(reads.setup!).includes(true));
    // Observe prompts from the shell so the test never types too early. This
    // changes nothing the mod uses.
    appendFileSync(
      join(home, ".zshrc"),
      `\nprecmd_functions+=(test_prompt)\ntest_prompt() { print prompt >> ${prompts} }\n`,
    );
  });
  env = {
    HOME: home,
    USER: process.env.USER,
    LOGNAME: process.env.USER,
    TMPDIR: process.env.TMPDIR,
    LANG: "en_US.UTF-8",
    // zsh is the default shell on a new Mac. GitHub's image uses bash.
    SHELL: "/bin/zsh",
    // Only macOS and the tools the README asks for.
    PATH: process.env.README_PATH,
  };

  const first = step("install", () => {
    // Watches the free space, because a build needs more than it leaves behind.
    const log = join(tmp, "free");
    const free = () =>
      Number(run(home, "/bin/df", "-k", home).split("\n")[1]!.split(/\s+/)[3]);
    const room = free();
    const watch = spawn(
      "/bin/bash",
      ["-c", 'while /bin/df -k "$HOME" >> "$1"; do sleep 3; done', "df", log],
      { stdio: "ignore" },
    );
    const start = Date.now();
    try {
      const app = open(steps.install);
      facts.installSeconds = Math.round((Date.now() - start) / 1000);
      return app;
    } finally {
      watch.kill();
      const seen = readFileSync(log, "utf8")
        .split("\n")
        .filter((line) => line.startsWith("/"))
        .map((line) => Number(line.split(/\s+/)[3]));
      facts.peakMegabytes = Math.round((room - Math.min(...seen)) / 1024);
      facts.keptMegabytes = Math.round((room - free()) / 1024);
    }
  });
  const stamp = step("own-app", () => {
    prove(first);
    writeFileSync(join(tmp, "ghostty-source"), first.cwd);
    assert.notEqual(
      tool(first, "title", "", join(shots, "first.png")),
      personalTitle,
    );
    return statSync(binaryOf(first)).mtimeMs;
  });
  const { root } = own!;
  // What npm and the website delivered, compared with the files on main.
  step("published", () => {
    const hash = (file: string) =>
      createHash("sha256").update(readFileSync(file)).digest("hex");
    const load = (file: string) => JSON.parse(readFileSync(file, "utf8"));
    const cache = join(home, ".npm/_npx");
    const installs = readdirSync(cache).filter((name) =>
      existsSync(join(cache, name, "node_modules/an-mod")),
    );
    assert.equal(installs.length, 1);
    const modules = join(cache, installs[0]!, "node_modules");
    facts.versions = Object.fromEntries(
      ["an-mod", "@agent-native/mod"].map((name) => [
        name,
        load(join(modules, name, "package.json")).version,
      ]),
    );
    // an-mod saves this file only after it downloaded the list. When the
    // website doesn't answer, it uses the list in its package instead.
    const list = load(join(home, ".agent-native/mods/catalog.json")) as {
      mods: { id: string; source: Record<string, string> }[];
    };
    const listed = list.mods.find(({ id }) => id === "ghostty-tag-agent")!;
    const lock = JSON.parse(
      run(root, "git", "show", own!.commit + ":.agent-native/mods.lock.json"),
    ) as { mods: Record<string, unknown>[] };
    facts.listed = listed.source;
    facts.installed = lock.mods;
    facts.patchOnMain = hash(patch);
    assert.equal(listed.source.patch, hash(patch));
    assert.equal(listed.source.manifest, hash(join(folder, "mod.json")));
    assert.equal(lock.mods.length, 1);
    assert.equal(lock.mods[0]!.id, "ghostty-tag-agent");
    assert.equal(lock.mods[0]!.digest, hash(patch));
  });
  const binary = binaryOf(first);
  note("install");
  step("picker", () => console.error(tool(first, "picker", prompts, shots)));
  step("quit", quit);
  note("quit");
  // For the README only. A failed measurement doesn't end the run.
  try {
    const used = run(home, "/usr/bin/du", "-sk", root).split("\t")[0];
    facts.diskMegabytes = Math.round(Number(used) / 1024);
  } catch (error) {
    console.error("disk use", error);
  }

  // The README's settings file, one visible setting, then the README's command.
  const title = "Set in the README's file";
  const shown = step("reopen", () => {
    const file = steps.settings.startsWith("~/")
      ? join(home, steps.settings.slice(2))
      : join(root, steps.settings);
    assert(existsSync(file), "The README names a file that doesn't exist");
    writeFileSync(file, `title = ${title}\nfont-size = 22\n`);
    const app = open(steps.open);
    prove(app);
    assert.equal(binaryOf(app), binary);
    // The helper waits for the title, then prints what the window really shows.
    const text = tool(app, "title", title, join(shots, "settings.png"));
    assert(text, "The window has no title");
    assert.notEqual(text, personalTitle);
    return text;
  });
  // The one failure that may continue. The app is ours, its window was captured
  // and its title was read. It's just not the title from the README's file.
  record("settings", shown === title);
  note("reopen");
  step("no-rebuild", () => assert.equal(statSync(binary).mtimeMs, stamp));
  step("quit", quit);
  note("second-quit");

  // Ghostty Tag never used them: own-app and reopen already saw that no window
  // shows their title. Here, nothing changed them either. Read dates are only
  // recorded, because something on this Mac reads the control file too, and a
  // date never says who read a file.
  step("personal-settings", () => {
    const dates = names.map(
      (name) => statSync(files[name], { throwIfNoEntry: false })?.mtimeMs,
    );
    facts.unchangedDate = dates.every((date) => date === future.getTime());
    facts.unchangedText = names.every(
      (name) =>
        existsSync(files[name]) &&
        readFileSync(files[name], "utf8") === personalText,
    );
    const after = names.map(lastRead);
    pause(50);
    for (const name of names) readFileSync(files[name]);
    facts.readsShow = names.every((name, i) => lastRead(name) !== after[i]);
    assert(facts.unchangedDate, "A date changed");
    assert(facts.unchangedText, "A text changed");
    assert(facts.readsShow, "This Mac doesn't show reads");
  });

  // The app exactly as the public command built it. Runs after the last quit.
  step("pack", () => {
    const folder = dirname(dirname(dirname(dirname(binary))));
    const name = "GhosttyTag.app";
    const file = join(out, name + ".tgz");
    const verify = (app: string) =>
      run(home, "/usr/bin/codesign", "--verify", "--deep", "--strict", app);
    const list = (at: string) =>
      execFileSync(
        "/bin/bash",
        [
          "-euo",
          "pipefail",
          "-c",
          `cd "$1"; find "$2" -type f -print0 | sort -z | xargs -0 shasum -a 256
           find "$2" -type l -print0 | sort -z | xargs -0 stat -f '%N -> %Y'`,
          "list",
          at,
          name,
        ],
        { encoding: "utf8", maxBuffer: 16 * 1024 ** 2 },
      );
    verify(join(folder, name));
    execFileSync("/usr/bin/tar", ["-czf", file, "-C", folder, name], {
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    const again = join(tmp, "unpacked");
    mkdirSync(again);
    run(home, "/usr/bin/tar", "-xzf", file, "-C", again);
    verify(join(again, name));
    const files = list(folder);
    assert.equal(list(again), files);
    assert.deepEqual(readdirSync(again), [name]);
    writeFileSync(join(out, "files.txt"), files);
    facts.app = {
      sha256: createHash("sha256").update(readFileSync(file)).digest("hex"),
      bytes: statSync(file).size,
      commit: own!.commit,
    };
  });

  step("remove", () => {
    const result = JSON.parse(type(steps.remove));
    assert.deepEqual(result.mods, []);
    const diff = [
      base,
      result.commit,
      "--",
      ".",
      ":!.agent-native/mods.lock.json",
    ];
    run(root, "git", "diff", "--exit-code", ...diff);
    assert.equal(run(root, "git", "status", "--porcelain"), "");
  });
  // Without the mod, the command must not open an app that shares the
  // person's own Ghostty name and settings.
  step("stock-refused", () => {
    unproven = true;
    opened = undefined;
    assert.throws(
      () => type(steps.open + " --json"),
      (error: unknown) =>
        /Install ghostty-tag-agent first/.test(
          String((error as { stdout?: string }).stdout),
        ),
    );
    unproven = false;
  });
  finished = true;
} catch (error) {
  console.error(error);
}

// The helper still refuses to touch an app it can't identify.
let appStopped = !unproven && !running;
const left = running ?? (unproven ? opened : undefined);
if (left) {
  try {
    inPlace(left);
    tool(left, "stop");
    appStopped = !unproven;
  } catch (error) {
    console.error("app cleanup", error);
  }
}
const proven =
  finished &&
  appStopped &&
  failed.every((name) => name === "settings");
if (proven) {
  for (const name of readdirSync(shots))
    copyFileSync(join(shots, name), join(out, name));
  // Only this line lets the workflow run the app's own tests.
  appendFileSync(process.env.GITHUB_OUTPUT!, "proven=yes\n");
}
const passed = join(tmp, "passed");
Object.assign(facts, {
  passed: existsSync(passed)
    ? readFileSync(passed, "utf8").trim().split("\n")
    : [],
  failed,
  stage,
  finished,
  appStopped,
  pictures: proven,
});
writeFileSync(join(out, "facts.json"), JSON.stringify(facts, null, 2) + "\n");
process.exit(proven && !failed.length ? 0 : 1);
