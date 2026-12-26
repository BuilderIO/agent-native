import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { type App, type Catalog, payload } from "./catalog.ts";
import { desktopApps } from "./desktop.ts";
import { figCraftLaunch } from "./figcraft.ts";
import { nativeLaunch } from "./native.ts";
import { fetchRepo, origin, remoteRef } from "./packages.ts";
import {
  type Installed,
  cliApps,
  installed,
  opened,
  cargoCommands,
  nativeApps,
  nativeCommands,
  registry,
  repoId,
  setupArgs,
} from "./registry.ts";
import {
  appHome,
  Failure,
  assertCliPath,
  check,
  git,
  json,
  oid,
  save,
  shellQuote,
  slug,
  command,
  rootOf,
  withLease,
} from "./runtime.ts";
import { toolEnvironment } from "./toolchain.ts";
import { project } from "./transaction.ts";

export function liveComponentCommand(cwd: string) {
  return "node " + shellQuote(join(cwd, "scripts/live-component.mjs"));
}

export const xml = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function shortcut(
  app: Installed,
  action: string,
  applications = join(homedir(), "Applications"),
) {
  check(action === "add" || action === "remove", "Use shortcut add or remove");
  const name = app.name.replace(/[^\p{L}\p{N} ._&-]/gu, "").trim() + " Custom";
  check(name.length > 7 && slug(app.id), "Invalid launcher name");
  const bundle = join(applications, name + ".app"),
    marker = join(bundle, "Contents", "owner.json");
  if (existsSync(bundle)) {
    check(
      lstatSync(bundle).isDirectory() &&
        existsSync(marker) &&
        json(marker).root === app.root,
      "Refusing to change another app",
    );
    if (action === "remove") rmSync(bundle, { recursive: true });
    return bundle;
  }
  if (action === "remove") return bundle;
  check(app.launch.length, "No known launch command");
  mkdirSync(applications, { recursive: true });
  const temp = mkdtempSync(join(applications, ".an-mods-"));
  try {
    const bin = join(temp, "Contents/MacOS");
    mkdirSync(bin, { recursive: true });
    save(join(temp, "Contents/owner.json"), { root: app.root });
    writeFileSync(
      join(temp, "Contents/Info.plist"),
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleExecutable</key><string>launch</string><key>CFBundleIdentifier</key><string>com.agent-native.custom.' +
        app.id +
        "</string><key>CFBundleName</key><string>" +
        xml(name) +
        "</string><key>CFBundlePackageType</key><string>APPL</string><key>NSHighResolutionCapable</key><true/></dict></plist>",
    );
    const resource = join(temp, "Contents/Resources");
    const source = dirname(fileURLToPath(import.meta.url));
    cpSync(source, resource, { recursive: true, verbatimSymlinks: true });
    save(join(resource, "package.json"), { type: "module" });
    const cli = existsSync(join(resource, "cli.js")) ? "cli.js" : "cli.ts";
    const args = [
      process.execPath,
      join(bundle, "Contents/Resources", cli),
      "open",
      app.id,
      "--dir",
      dirname(app.root),
      "--foreground",
    ];
    const script = [
      "#!/bin/sh",
      "set -eu",
      "export PATH=" + shellQuote(process.env.PATH ?? "/usr/bin:/bin"),
      "cd " + shellQuote(app.root),
      "exec " + args.map(shellQuote).join(" "),
      "",
    ].join("\n");
    writeFileSync(join(bin, "launch"), script, { mode: 0o755 });
    renameSync(temp, bundle);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return bundle;
}

function appEnvironment(app: Installed, cwd: string) {
  if (
    app.id !== "excalidraw" ||
    app.launch[0] !== "yarn" ||
    origin(app.root) !== "excalidraw/excalidraw"
  )
    return;
  const pkg = json(join(cwd, "package.json"));
  if (
    pkg.engines?.node !== "18.0.0 - 22.x.x" ||
    pkg.packageManager !== "yarn@1.22.22"
  )
    return;

  return toolEnvironment(
    "22.24.0",
    "yarn",
    "1.22.22",
    "Excalidraw needs Node 22.x and Yarn Classic 1.22.22. Check npm access or put them on PATH for this command only, then retry with " +
      openCommand(app),
  );
}

function openCommand(app: Installed) {
  return (
    "npx an-mod open " + app.id + " --dir " + shellQuote(dirname(app.root))
  );
}

export function launchCommands(root: string, repo: string) {
  const native = nativeApps.find((a) => a.repo === repo.toLowerCase());
  if (native) return nativeCommands(native.id);
  const cargo = cargoCommands(repo);
  if (cargo) return cargo;
  // Launch uses a separate worktree. Ignore local changes to scripts and lockfiles.
  const files = git(root, ["ls-tree", "--name-only", "HEAD"]).split("\n");
  const pkg = files.includes("package.json")
    ? JSON.parse(git(root, ["show", "HEAD:package.json"]))
    : {};
  const runner =
    files.includes("bun.lock") || files.includes("bun.lockb")
      ? "bun"
      : files.includes("yarn.lock")
        ? "yarn"
        : files.includes("pnpm-lock.yaml")
          ? "pnpm"
          : "npm";
  // T3's start serves a prebuilt app. OpenCode's default dev script starts its terminal UI.
  const scripts =
    repo.toLowerCase() === "pingdotgg/t3code"
      ? ["dev"]
      : repo.toLowerCase() === "anomalyco/opencode"
        ? ["dev:desktop"]
        : ["start", "dev", "serve"];
  const script = scripts.find((s) => typeof pkg.scripts?.[s] === "string");
  return {
    launch: script ? [runner, "run", script] : [],
    setup: script ? setupArgs(runner) : [],
  };
}

export async function install(
  input: string,
  data: Catalog | undefined,
  dir?: string,
  dock = false,
  desktop = false,
  setup = true,
) {
  const known: App | undefined =
    nativeApps.find((a) => a.id === input) ??
    data?.apps.find((a) => a.id === input);
  check(known || input.includes("/"), "Unknown app slug");
  const remote = remoteRef(known?.repo ?? input);
  const id = known?.id ?? repoId(remote.repo);
  const native = nativeApps.find((a) => a.repo === remote.repo.toLowerCase());
  check(slug(id) && !remote.path, "Expected app slug or owner/repo[@ref]");
  check(!dock || process.platform === "darwin", "Dock launchers require macOS");
  check(
    !installed(id, dir, false),
    "Already installed. Use open " + id + " or specify a different --dir.",
  );
  if (!known && cargoCommands(remote.repo)) requireCargo(id, dir);
  const parent = appHome(dir);
  assertCliPath(parent);
  mkdirSync(parent, { recursive: true });
  const root = join(realpathSync(parent), id);
  assertCliPath(root);
  check(!existsSync(root), "Destination already exists: " + root);
  const stage = mkdtempSync(join(parent, ".install-"));
  const recipe: string[] = [];
  let base: string;
  try {
    base = fetchRepo(stage, remote.url, known?.base ?? remote.ref);
    if (desktop) {
      check(known?.recipe?.length && data, "No Desktop recipe for this target");
      for (const r of known.recipe) {
        const patch = await payload(data, id + "/" + r.file, r.digest);
        git(stage, ["apply", "--index", "-"], patch);
        recipe.push(r.file + ":" + r.digest);
      }
      const proof = data.mods.find(
        (m) => m.app === id && m.source?.proof?.recipe === "desktop",
      )?.source?.proof;
      if (proof)
        check(
          git(stage, ["write-tree"]) === proof.stock,
          "Incomplete or changed Desktop recipe",
        );
      git(stage, ["commit", "-q", "-m", "Apply pinned Desktop base recipe"]);
    }
    save(join(stage, ".git", "agent-native", "base.json"), { base, recipe });
    renameSync(stage, root);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  const app: Installed = {
    id,
    name: known?.name ?? native?.name ?? id,
    root,
    base,
    recipe,
    ...launchCommands(root, remote.repo),
  };
  save(registry(root), app);
  const canPrepare =
    known?.id === "excalidraw" &&
    known.repo === "excalidraw/excalidraw" &&
    app.setup.length > 0;
  const prepare = setup && canPrepare;
  if (prepare && app.setup[0])
    command(root, app.setup[0], app.setup.slice(1), {
      env: appEnvironment(app, root) ?? process.env,
    });
  return {
    ...app,
    prepared: prepare,
    shortcut: dock ? shortcut(app, "add") : undefined,
    next:
      canPrepare || native || app.launch[0] === "cargo"
        ? openCommand(app)
        : app.launch.length
          ? "cd " + shellQuote(root) + " && " + app.launch.join(" ")
          : "Inspect the project's README for launch instructions.",
  };
}
function cargoMessage(id: string) {
  return (
    (id === "figcraft" ? "FigCraft" : "PhotoCraft") +
    " needs Rust 1.95 or later and Cargo. Install them from https://rustup.rs and retry."
  );
}

export function cargoTools(id: string, directory?: string) {
  if (!cargoCommands("storytold/" + id)) return;
  const cwd = directory && existsSync(directory) ? directory : homedir();
  const env: NodeJS.ProcessEnv = { ...process.env, RUSTUP_AUTO_INSTALL: "0" };
  if (!env.RUSTUP_TOOLCHAIN) {
    const active = spawnSync("rustup", ["show", "active-toolchain"], {
      cwd,
      env,
      encoding: "utf8",
      timeout: 10000,
    });
    const name = active.status === 0 && active.stdout.trim().split(/\s+/)[0];
    if (name) env.RUSTUP_TOOLCHAIN = name;
  }
  return {
    env: {
      RUSTUP_AUTO_INSTALL: env.RUSTUP_AUTO_INSTALL,
      RUSTUP_TOOLCHAIN: env.RUSTUP_TOOLCHAIN,
    },
    warning: cargoWarning(id, cwd, env),
  };
}

function cargoWarning(id: string, cwd: string, env: NodeJS.ProcessEnv) {
  const probe = (tool: string) =>
    spawnSync(tool, ["--version"], {
      cwd,
      env,
      encoding: "utf8",
      timeout: 10000,
    });
  const rust = probe("rustc");
  const version = /^rustc (\d+)\.(\d+)\./.exec(rust.stdout);
  if (
    rust.status === 0 &&
    version &&
    (Number(version[1]) > 1 ||
      (version[1] === "1" && Number(version[2]) >= 95)) &&
    probe("cargo").status === 0
  )
    return;
  return cargoMessage(id);
}

export function requireCargo(id: string, directory?: string) {
  const tools = cargoTools(id, directory);
  if (tools?.warning) throw new Failure(1, tools.warning);
  return tools?.env;
}

// Cargo checks its cache on repeat launches. Wait for the actual binary rather
// than counting a still-running compiler as a successful background launch.
function buildCargo(
  app: Installed,
  cwd: string,
  env: NodeJS.ProcessEnv,
): string {
  const name = app.id === "figcraft" ? "FigCraft" : "PhotoCraft";
  console.error("Building " + name + ". The first build can take 20 minutes.");
  const build = spawnSync(
    "cargo",
    [...app.setup.slice(1), "--message-format=json-render-diagnostics"],
    {
      cwd,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", 2],
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  if (build.error && "code" in build.error && build.error.code === "ENOENT")
    throw new Failure(1, cargoMessage(app.id));
  if (build.error) throw build.error;
  check(
    build.status === 0,
    name + " failed to build. Check the Cargo diagnostics above.",
    1,
  );
  for (const line of build.stdout.trimEnd().split("\n")) {
    if (!line) continue;
    const msg = JSON.parse(line);
    if (
      msg.reason === "compiler-artifact" &&
      msg.target?.name === app.id &&
      msg.target.kind.includes("bin") &&
      msg.executable &&
      isAbsolute(msg.executable)
    )
      return msg.executable;
  }
  throw new Failure(1, "Cargo did not report a " + name + " executable.");
}

export async function openApp(
  app: Installed,
  foreground = false,
  expectedCommit?: string,
  managed = true,
  cargoEnv?: NodeJS.ProcessEnv,
) {
  check(app.launch.length, "No known launch command");
  if (app.launch[0] === "cargo") {
    cargoEnv ??= requireCargo(app.id, dirname(app.root));
    if (cargoEnv) {
      const warning = cargoWarning(app.id, app.root, {
        ...process.env,
        ...cargoEnv,
      });
      if (warning) throw new Failure(1, warning);
    }
  }
  const state = project(app.root).status();
  check(
    !expectedCommit || expectedCommit === state.commit,
    "Mod stack changed before launch",
    3,
  );
  let cwd = app.root;
  const native = app.launch[0] === "an-mod";
  const figcraft = app.id === "figcraft" && app.launch[0] === "cargo";
  if (native || figcraft || state.published || !managed) {
    const { common } = rootOf(cwd);
    cwd = join(common, "agent-native", "launch", state.commit);
    if (!existsSync(cwd)) {
      git(app.root, ["worktree", "add", "--detach", cwd, state.commit]);
    }
    check(
      realpathSync(cwd) === cwd &&
        rootOf(cwd).common === common &&
        git(cwd, ["rev-parse", "HEAD"]) === state.commit,
      "Launch checkout changed",
      3,
    );
  }
  const runtime = appEnvironment(app, cwd);
  const env: NodeJS.ProcessEnv = runtime ?? { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  if (app.id === "t3")
    env.T3CODE_HOME = join(rootOf(app.root).common, "agent-native", "t3-home");
  if (
    app.setup[0] !== "cargo" &&
    (state.published || !managed || runtime) &&
    app.setup[0] &&
    !existsSync(join(cwd, "node_modules"))
  )
    command(cwd, app.setup[0], app.setup.slice(1), { env });
  const cargo = () => buildCargo(app, cwd, { ...env, ...cargoEnv });
  const launch = native
    ? nativeLaunch(app.id, cwd, rootOf(app.root).common, env)
    : figcraft
      ? [figCraftLaunch(cwd, rootOf(app.root).common, env, cargo)]
      : app.launch[0] === "cargo"
        ? [cargo()]
        : app.id === "t3" && app.launch[2] === "dev"
          ? [...app.launch, "--browser"]
          : app.launch;
  const [executable, ...args] = launch;
  check(executable, "No known launch command");
  const child = spawn(executable, args, {
    cwd,
    env,
    detached: !foreground,
    stdio: foreground ? ["ignore", 2, 2] : "ignore",
  });
  if (
    app.id === "vscode" &&
    state.mods.some((m) => m.id === "vscode-live-component")
  )
    console.error(
      "In your trusted Vite project, start Live Component with:\n" +
        liveComponentCommand(cwd),
    );
  const exited = once(child, "exit").then(([code, signal]) => {
    if (code !== 0) throw new Error("App exited with " + (signal ?? code));
  });
  const markOpened = () => (managed ? opened(app) : undefined);
  // A foreground launch has a definitive outcome, even after a slow startup.
  if (foreground) {
    await exited;
    return {
      state: "closed",
      cwd,
      commit: state.commit,
      lastOpenedAt: markOpened(),
    };
  }
  // Background apps stay open. Allow their package manager to reject startup.
  await Promise.race([exited, delay(2000, undefined, { ref: false })]);
  child.unref();
  const lastOpenedAt = markOpened();
  return {
    pid: child.pid,
    cwd,
    launch,
    state: "started",
    commit: state.commit,
    lastOpenedAt,
  };
}

export interface RunningUsage {
  commands: string[];
  cwds: string[];
}

export interface PruneLaunchOptions {
  keepCommit?: string;
  runningProcesses?: () => RunningUsage | undefined;
}

const pathBefore = /[\s="'`:,]/;
const pathAfter = /[/\\\s="'`:,]/;

function realDirectory(path: string) {
  if (!existsSync(path)) return false;
  try {
    const stat = lstatSync(path);
    return (
      !stat.isSymbolicLink() &&
      stat.isDirectory() &&
      realpathSync(path) === path
    );
  } catch {
    // coercion-ok: fail closed and treat unreadable paths as non-owned
    return false;
  }
}

// Walk every path segment from an owned base so no intermediate symlink can redirect us.
function ownedSubdir(baseDir: string, ...segments: string[]) {
  if (!realDirectory(baseDir)) return undefined;
  let current = baseDir;
  for (const segment of segments) {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      segment.includes(sep)
    )
      return undefined;
    const next = join(current, segment);
    if (!next.startsWith(current + sep) || !realDirectory(next))
      return undefined;
    current = next;
  }
  return current;
}

function ownedRegularFile(dir: string, ...segments: string[]) {
  const name = segments.at(-1);
  if (!name || name === "." || name === ".." || name.includes(sep))
    return undefined;
  const parent =
    segments.length > 1 ? ownedSubdir(dir, ...segments.slice(0, -1)) : dir;
  if (!parent || !realDirectory(parent)) return undefined;
  const file = join(parent, name);
  if (!file.startsWith(parent + sep) || !existsSync(file)) return undefined;
  try {
    const stat = lstatSync(file);
    if (stat.isSymbolicLink() || !stat.isFile() || realpathSync(file) !== file)
      return undefined;
    return file;
  } catch {
    // coercion-ok: fail closed and treat unreadable files as non-owned
    return undefined;
  }
}

function oidDirectories(parent: string | undefined) {
  if (!parent || !realDirectory(parent)) return [];
  const commits: string[] = [];
  for (const name of readdirSync(parent)) {
    if (!oid(name)) continue;
    if (ownedSubdir(parent, name)) commits.push(name);
  }
  return commits;
}

function commandMentionsPath(cmd: string, target: string) {
  let at = cmd.indexOf(target);
  while (at !== -1) {
    const prev = at === 0 ? "" : (cmd[at - 1] ?? "");
    const next = cmd[at + target.length] ?? "";
    if ((!prev || pathBefore.test(prev)) && (!next || pathAfter.test(next)))
      return true;
    at = cmd.indexOf(target, at + target.length);
  }
  return false;
}

function pathVariants(target: string) {
  const paths = new Set<string>([target]);
  try {
    paths.add(realpathSync(target));
  } catch {
    // coercion-ok: retain raw target path if realpath resolution fails
  }
  if (process.platform === "darwin") {
    for (const p of Array.from(paths)) {
      if (p.startsWith("/private/var/") || p.startsWith("/private/tmp/")) {
        paths.add(p.slice("/private".length));
      } else if (p.startsWith("/var/") || p.startsWith("/tmp/")) {
        paths.add("/private" + p);
      }
    }
  }
  return Array.from(paths);
}

function pathMatchesProcess(target: string, usage: RunningUsage) {
  for (const candidate of pathVariants(target)) {
    const prefix = candidate + sep;
    for (const cwd of usage.cwds) {
      if (cwd === candidate || cwd.startsWith(prefix)) return true;
    }
    for (const cmd of usage.commands) {
      if (commandMentionsPath(cmd, candidate)) return true;
    }
  }
  return false;
}

function collectRunningUsage(): RunningUsage | undefined {
  if (process.platform !== "darwin" && process.platform !== "linux")
    return undefined;
  const psBin = existsSync("/bin/ps") ? "/bin/ps" : "/usr/bin/ps";
  const ps = spawnSync(psBin, ["-eww", "-o", "pid=,args="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (ps.error || ps.status !== 0) return undefined;
  const commands: string[] = [];
  for (const raw of ps.stdout.split("\n")) {
    const line = raw.trimStart();
    if (!line) continue;
    const space = line.search(/\s/);
    if (space === -1) continue;
    const pid = Number(line.slice(0, space));
    if (pid === process.pid) continue;
    const cmd = line.slice(space).trim();
    if (cmd) commands.push(cmd);
  }
  const cwds: string[] = [];
  if (process.platform === "darwin") {
    const uid =
      typeof process.getuid === "function"
        ? String(process.getuid())
        : undefined;
    const lsofArgs = uid
      ? ["-nP", "-a", "-u", uid, "-d", "cwd", "-F", "pn"]
      : ["-nP", "-d", "cwd", "-F", "pn"];
    const lsof = spawnSync("/usr/sbin/lsof", lsofArgs, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    if (lsof.error || lsof.status !== 0) return undefined;
    let currentPid = -1;
    for (const line of lsof.stdout.split("\n")) {
      if (!line) continue;
      if (line.startsWith("p")) {
        currentPid = Number(line.slice(1));
      } else if (line.startsWith("n") && currentPid !== process.pid) {
        const dir = line.slice(1);
        if (dir) cwds.push(dir);
      }
    }
  } else {
    const uid =
      typeof process.getuid === "function" ? process.getuid() : undefined;
    try {
      for (const entry of readdirSync("/proc")) {
        if (!/^\d+$/.test(entry) || Number(entry) === process.pid) continue;
        let sameUser = false;
        if (uid !== undefined) {
          try {
            sameUser = lstatSync("/proc/" + entry).uid === uid;
          } catch {
            // coercion-ok: process exited while scanning /proc
            continue;
          }
        }
        for (const link of ["cwd", "exe"]) {
          try {
            cwds.push(readlinkSync("/proc/" + entry + "/" + link));
          } catch (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (sameUser && code !== "ENOENT" && code !== "ESRCH")
              return undefined;
          }
        }
      }
    } catch {
      // coercion-ok: fail closed when /proc cannot be read
      return undefined;
    }
  }
  return { commands, cwds };
}

interface WorktreeEntry {
  path: string;
  canonical: string;
  head: string;
  detached: boolean;
}

function listWorktrees(repoRoot: string): WorktreeEntry[] | undefined {
  try {
    const porcelain = git(repoRoot, ["worktree", "list", "--porcelain"]);
    const entries: WorktreeEntry[] = [];
    for (const block of porcelain.split(/\n\n+/)) {
      let wtPath = "";
      let wtHead = "";
      let detached = false;
      for (const line of block.split("\n")) {
        if (line.startsWith("worktree ")) wtPath = line.slice(9).trim();
        else if (line.startsWith("HEAD ")) wtHead = line.slice(5).trim();
        else if (line.trim() === "detached") detached = true;
      }
      if (!wtPath) continue;
      let canonical = wtPath;
      if (existsSync(wtPath)) {
        try {
          canonical = realpathSync(wtPath);
        } catch {
          // coercion-ok: keep git-reported path if worktree disappeared mid-scan
        }
      }
      entries.push({ path: wtPath, canonical, head: wtHead, detached });
    }
    return entries;
  } catch {
    // coercion-ok: fail closed and skip pruning when git worktree list fails
    return undefined;
  }
}

function isOwnedLaunchWorktree(
  launchDir: string,
  common: string,
  worktrees: WorktreeEntry[],
) {
  const registered = worktrees.find(
    (w) => w.detached && (w.path === launchDir || w.canonical === launchDir),
  );
  if (!registered) return false;
  const dotGit = ownedRegularFile(launchDir, ".git");
  if (!dotGit) return false;
  const worktreesDir = ownedSubdir(common, "worktrees");
  if (!worktreesDir) return false;
  try {
    const text = readFileSync(dotGit, "utf8").trim();
    if (!text.startsWith("gitdir:")) return false;
    const rawGitDir = text.slice(7).trim();
    const gitDir = isAbsolute(rawGitDir)
      ? rawGitDir
      : join(launchDir, rawGitDir);
    if (!realDirectory(gitDir)) return false;
    return gitDir.startsWith(worktreesDir + sep);
  } catch {
    // coercion-ok: fail closed and keep directory if .git metadata cannot be verified
    return false;
  }
}

function isOwnedZedBundle(zedDir: string) {
  try {
    const entries = readdirSync(zedDir);
    if (entries.length !== 1 || entries[0] !== "My Editor.app") return false;
    const plist = ownedRegularFile(
      zedDir,
      "My Editor.app",
      "Contents",
      "Info.plist",
    );
    if (!plist) return false;
    return readFileSync(plist, "utf8").includes("com.agentnative.myeditor");
  } catch {
    // coercion-ok: fail closed and keep directory if bundle identity cannot be verified
    return false;
  }
}

function referencedCommits(
  repoRoot: string,
  common: string,
  launchRoot: string | undefined,
  worktrees: WorktreeEntry[],
  keepCommit?: string,
) {
  const keep = new Set<string>();
  if (keepCommit && oid(keepCommit)) keep.add(keepCommit);
  const head = git(repoRoot, ["rev-parse", "HEAD"]);
  if (oid(head)) keep.add(head);
  const refs = git(repoRoot, [
    "for-each-ref",
    "--format=%(objectname)",
    "refs/heads/agent-native/mods/",
  ]);
  for (const line of refs.split("\n")) {
    const commit = line.trim();
    if (oid(commit)) keep.add(commit);
  }
  const launchPrefix = launchRoot ? launchRoot + sep : undefined;
  for (const wt of worktrees) {
    const inLaunch =
      !!launchRoot &&
      !!launchPrefix &&
      (wt.path === launchRoot ||
        wt.path.startsWith(launchPrefix) ||
        wt.canonical === launchRoot ||
        wt.canonical.startsWith(launchPrefix));
    if (!inLaunch && oid(wt.head)) keep.add(wt.head);
  }
  const cli = cliApps({ all: true });
  const desktopWarnings: string[] = [];
  const desktop = desktopApps(desktopWarnings);
  // Any unreadable app registration creates uncertainty about whether another install shares this repo.
  if (cli.warnings.length || desktopWarnings.length) return undefined;
  for (const inst of [...cli.apps, ...desktop]) {
    if (!existsSync(inst.root)) continue;
    let instRepo: { root: string; common: string };
    try {
      instRepo = rootOf(inst.root);
    } catch {
      // coercion-ok: non-git Desktop app cannot share this repository's launch folder
      continue;
    }
    if (instRepo.common !== common) continue;
    try {
      const instHead = git(instRepo.root, ["rev-parse", "HEAD"]);
      if (oid(instHead)) keep.add(instHead);
      const instCommit = project(instRepo.root).status().commit;
      if (oid(instCommit)) keep.add(instCommit);
    } catch {
      // coercion-ok: fail closed when a sibling install sharing common cannot be inspected
      return undefined;
    }
  }
  return keep;
}

export function pruneUnusedLaunchCopies(
  root: string,
  options: PruneLaunchOptions = {},
) {
  const { root: repoRoot, common } = rootOf(root);
  const launchRoot = ownedSubdir(common, "agent-native", "launch");
  const zedBuiltRoot = ownedSubdir(common, "agent-native", "zed", "built");
  const candidates = Array.from(
    new Set([...oidDirectories(launchRoot), ...oidDirectories(zedBuiltRoot)]),
  );
  if (!candidates.length)
    return { pruned: [] as string[], kept: [] as string[] };
  try {
    return withLease(common, () => {
      const worktrees = listWorktrees(repoRoot);
      if (!worktrees) return { pruned: [] as string[], kept: candidates };
      const keep = referencedCommits(
        repoRoot,
        common,
        launchRoot,
        worktrees,
        options.keepCommit,
      );
      if (!keep) return { pruned: [] as string[], kept: candidates };
      const usage = (options.runningProcesses ?? collectRunningUsage)();
      if (!usage) return { pruned: [] as string[], kept: candidates };
      const pruned: string[] = [];
      const kept: string[] = [];
      for (const commit of candidates) {
        if (keep.has(commit)) {
          kept.push(commit);
          continue;
        }
        const launchDir = launchRoot
          ? ownedSubdir(launchRoot, commit)
          : undefined;
        const zedDir = zedBuiltRoot
          ? ownedSubdir(zedBuiltRoot, commit)
          : undefined;
        const canRemoveLaunch =
          !!launchDir && isOwnedLaunchWorktree(launchDir, common, worktrees);
        const canRemoveZed = !!zedDir && isOwnedZedBundle(zedDir);
        if (
          (launchDir && !canRemoveLaunch) ||
          (zedDir && !canRemoveZed) ||
          (!canRemoveLaunch && !canRemoveZed)
        ) {
          kept.push(commit);
          continue;
        }
        if (
          (launchDir && pathMatchesProcess(launchDir, usage)) ||
          (zedDir && pathMatchesProcess(zedDir, usage))
        ) {
          kept.push(commit);
          continue;
        }
        if (launchDir && canRemoveLaunch) {
          try {
            git(repoRoot, ["worktree", "remove", "--force", launchDir]);
          } catch {
            // coercion-ok: fall back to direct removal if git worktree remove rejects untracked build files
          }
          if (launchRoot && ownedSubdir(launchRoot, commit) === launchDir) {
            try {
              rmSync(launchDir, { recursive: true, force: true });
            } catch {
              // coercion-ok: leave partially removed directory tracked in kept below
            }
          }
        }
        if (zedDir && canRemoveZed) {
          try {
            rmSync(zedDir, { recursive: true, force: true });
          } catch {
            // coercion-ok: leave unremovable bundle tracked in kept below
          }
        }
        if (
          (!launchDir || !existsSync(launchDir)) &&
          (!zedDir || !existsSync(zedDir))
        ) {
          for (const appId of ["vscode", "ghostty"]) {
            const builtDir = ownedSubdir(
              common,
              "agent-native",
              appId,
              "built",
            );
            const marker = builtDir
              ? ownedRegularFile(builtDir, commit)
              : undefined;
            if (!marker) continue;
            try {
              if (readFileSync(marker, "utf8").trim() === "true")
                rmSync(marker, { force: true });
            } catch {
              // coercion-ok: stale build marker cleanup is best-effort
            }
          }
          pruned.push(commit);
        } else {
          kept.push(commit);
        }
      }
      if (pruned.length) {
        try {
          git(repoRoot, ["worktree", "prune"]);
        } catch {
          // coercion-ok: metadata prune is best-effort after worktree directories are removed
        }
      }
      return { pruned, kept };
    });
  } catch {
    // coercion-ok: fail closed and skip pruning if writer lease is busy or unavailable
    return { pruned: [] as string[], kept: candidates };
  }
}
