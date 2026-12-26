import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  type Stats,
  closeSync,
  constants,
  cpSync,
  existsSync,
  fchmodSync,
  fstatSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  readSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir, hostname } from "node:os";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { type App, type Catalog, payload } from "./catalog.ts";
import { desktopApps } from "./desktop.ts";
import { figCraftLaunch, isExpectedFigCraftBranding } from "./figcraft.ts";
import { isExpectedNativeBranding, nativeLaunch } from "./native.ts";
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
  stateHome,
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
  let preparedLaunch: ReturnType<typeof prepareLaunchWorktree> | undefined;
  const native = app.launch[0] === "an-mod";
  const figcraft = app.id === "figcraft" && app.launch[0] === "cargo";
  if (native || figcraft || state.published || !managed) {
    preparedLaunch = prepareLaunchWorktree(app.root, state.commit);
    cwd = preparedLaunch.cwd;
  }
  try {
    const runtime = appEnvironment(app, cwd);
    const env: NodeJS.ProcessEnv = runtime ?? { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    if (app.id === "t3")
      env.T3CODE_HOME = join(
        rootOf(app.root).common,
        "agent-native",
        "t3-home",
      );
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
    if (preparedLaunch) {
      preparedLaunch.recordArtifacts();
    }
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
  } finally {
    preparedLaunch?.release();
  }
}

export interface RunningUsage {
  commands: string[];
  cwds: string[];
}

export interface PruneLaunchOptions {
  keepCommit?: string;
  runningProcesses?: () => RunningUsage | undefined;
}

interface LaunchOwnerReceipt {
  schemaVersion: 1;
  kind: "launch-worktree";
  generation: string;
  commit: string;
  path: string;
  gitDir: string;
  dirDev: string;
  dirIno: string;
}

interface AdminOwnerMarker {
  schemaVersion: 1;
  kind: "launch-worktree";
  generation: string;
  commit: string;
  path: string;
  dirDev: string;
  dirIno: string;
}

interface ActiveLaunchMarker {
  schemaVersion: 1;
  commit: string;
  pid: number;
  host: string;
  boot: string | null;
}

interface WorktreeEntry {
  path: string;
  canonical: string;
  head: string;
  detached: boolean;
  locked: boolean;
  prunable: boolean;
}

interface LaunchArtifactManifest {
  schemaVersion: 1;
  kind: "launch-artifacts";
  generation: string;
  commit: string;
  path: string;
  files: Record<string, [string, string, string, string, string]>;
  symlinks: Record<string, [string, string, string]>;
  dirs: string[];
}

interface DirectoryIdentity {
  dev: string;
  ino: string;
}

const uuidRe = /^[\da-f-]{36}$/;
const decimalIntRe = /^\d+$/;
const adminOwnerFileName = "agent-native-launch-owner";
const pathBefore = /[\s="'`:,]/;
const pathAfter = /[/\\\s="'`:,]/;

// Exact launcher-generated artifact directory roots eligible for manifest provenance recording.
const launcherArtifactRoots = new Set([
  "target",
  "node_modules",
  ".build",
  "out",
  "out-build",
  "zig-out",
  ".zig-cache",
]);

const lsofErrorAnnotationRe =
  /\s\((?:readlink|stat|lstat|unknown|Permission denied|Operation not permitted|No such file|revoked|error)/i;

function probePath(path: string): "missing" | "present" | "error" {
  try {
    lstatSync(path);
    return "present";
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" || code === "ENOTDIR" ? "missing" : "error";
  }
}

function probeExactEnoent(path: string): "enoent" | "present" | "error" {
  try {
    lstatSync(path);
    return "present";
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" ? "enoent" : "error";
  }
}

function currentBoot() {
  try {
    if (process.platform === "linux")
      return readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
    if (process.platform === "darwin")
      return command("/", "/usr/sbin/sysctl", ["-n", "kern.boottime"]).trim();
  } catch {
    // coercion-ok: null boot token forces fail-closed preservation of active-launch markers
  }
  return null;
}

function realDirectory(path: string) {
  if (probePath(path) !== "present") return false;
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
  if (!file.startsWith(parent + sep) || probePath(file) !== "present")
    return undefined;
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

// Validate every existing ancestor before creating any missing directory component one step at a time.
function ensurePrivateOwnedSubdir(baseDir: string, ...segments: string[]) {
  if (!realDirectory(baseDir)) return undefined;
  const uid =
    typeof process.getuid === "function" ? process.getuid() : undefined;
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
    if (!next.startsWith(current + sep)) return undefined;
    const state = probePath(next);
    if (state === "error") return undefined;
    if (state === "missing") {
      try {
        mkdirSync(next, { mode: 0o700 });
      } catch {
        // coercion-ok: fail closed if private directory component cannot be created
        return undefined;
      }
    }
    if (!realDirectory(next)) return undefined;
    let fd: number | undefined;
    try {
      fd = openSync(
        next,
        constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
      );
      const fdStat = fstatSync(fd);
      const pathStat = lstatSync(next);
      if (
        pathStat.isSymbolicLink() ||
        fdStat.dev !== pathStat.dev ||
        fdStat.ino !== pathStat.ino ||
        (uid !== undefined && fdStat.uid !== uid)
      )
        return undefined;
      fchmodSync(fd, 0o700);
    } catch {
      // coercion-ok: fail closed if no-follow descriptor validation or fchmod fails
      return undefined;
    } finally {
      if (fd !== undefined) {
        try {
          closeSync(fd);
        } catch {
          // coercion-ok: ignore close failure after descriptor check
        }
      }
    }
    current = next;
  }
  return current;
}

function unlinkOwnedRegularFile(parentDir: string, name: string) {
  const file = ownedRegularFile(parentDir, name);
  if (!file) return;
  let fd: number | undefined;
  try {
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd);
    const pathStat = lstatSync(file);
    if (
      !fdStat.isFile() ||
      pathStat.isSymbolicLink() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return;
    unlinkSync(file);
  } catch {
    // coercion-ok: active-marker cleanup is best-effort and never deletes unverified targets
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after unlink attempt
      }
    }
  }
}

function resolveWorktreeGitDir(launchDir: string, common: string) {
  const dotGit = ownedRegularFile(launchDir, ".git");
  if (!dotGit) return undefined;
  const worktreesDir = ownedSubdir(common, "worktrees");
  if (!worktreesDir) return undefined;
  try {
    const text = readFileSync(dotGit, "utf8").trim();
    if (!text.startsWith("gitdir:")) return undefined;
    const rawGitDir = text.slice(7).trim();
    if (!rawGitDir) return undefined;
    const candidate = isAbsolute(rawGitDir)
      ? rawGitDir
      : join(launchDir, rawGitDir);
    if (!realDirectory(candidate)) return undefined;
    if (!candidate.startsWith(worktreesDir + sep)) return undefined;
    const rel = candidate.slice(worktreesDir.length + sep.length);
    if (!rel || rel.includes(sep)) return undefined;
    const backPointer = ownedRegularFile(candidate, "gitdir");
    if (!backPointer) return undefined;
    const backRaw = readFileSync(backPointer, "utf8").trim();
    const backResolved = isAbsolute(backRaw)
      ? backRaw
      : join(candidate, backRaw);
    if (
      probePath(backResolved) !== "present" ||
      realpathSync(backResolved) !== dotGit
    )
      return undefined;
    return candidate;
  } catch {
    // coercion-ok: fail closed if bidirectional git worktree metadata cannot be verified
    return undefined;
  }
}

export function prepareLaunchWorktree(appRoot: string, commit: string) {
  check(oid(commit), "Invalid launch commit");
  const { root: repoRoot, common } = rootOf(appRoot);
  return withLease(common, () => {
    const launchRoot = ensurePrivateOwnedSubdir(
      common,
      "agent-native",
      "launch",
    );
    const ownersRoot = ensurePrivateOwnedSubdir(
      common,
      "agent-native",
      "launch-owners",
    );
    const activeRoot = ensurePrivateOwnedSubdir(
      common,
      "agent-native",
      "launch-active",
    );
    check(
      launchRoot && ownersRoot && activeRoot,
      "Refusing to use a redirected launch folder.",
      3,
    );
    const cwd = join(launchRoot, commit);
    const existing = probePath(cwd);
    check(existing !== "error", "Cannot inspect launch folder.", 3);
    const created = existing === "missing";
    if (created) {
      git(repoRoot, ["worktree", "add", "--detach", cwd, commit]);
    }
    check(
      ownedSubdir(launchRoot, commit) === cwd &&
        rootOf(cwd).common === common &&
        git(cwd, ["rev-parse", "HEAD"]) === commit,
      "Launch checkout changed",
      3,
    );
    const dirIdentity = inspectNoFollowDirectoryHandle(launchRoot, commit, cwd);
    let generation: string | undefined;
    let gitDir: string | undefined;
    let recorded = false;
    if (created) {
      check(dirIdentity, "Launch directory identity could not be verified", 3);
      gitDir = resolveWorktreeGitDir(cwd, common);
      check(gitDir, "Launch worktree metadata could not be verified", 3);
      generation = randomUUID();
      const adminMarker: AdminOwnerMarker = {
        schemaVersion: 1,
        kind: "launch-worktree",
        generation,
        commit,
        path: cwd,
        dirDev: dirIdentity.dev,
        dirIno: dirIdentity.ino,
      };
      const receipt: LaunchOwnerReceipt = {
        schemaVersion: 1,
        kind: "launch-worktree",
        generation,
        commit,
        path: cwd,
        gitDir,
        dirDev: dirIdentity.dev,
        dirIno: dirIdentity.ino,
      };
      save(join(gitDir, adminOwnerFileName), adminMarker);
      save(join(ownersRoot, commit + ".json"), receipt);
    }
    const markerName =
      commit + "-" + process.pid + "-" + randomUUID() + ".json";
    const marker: ActiveLaunchMarker = {
      schemaVersion: 1,
      commit,
      pid: process.pid,
      host: hostname(),
      boot: currentBoot(),
    };
    save(join(activeRoot, markerName), marker);
    return {
      cwd,
      created,
      recordArtifacts() {
        // Record provenance strictly once on the initial creation build; never adopt files on repeat launches.
        if (!created || recorded || !generation || !gitDir || !dirIdentity)
          return;
        recorded = true;
        recordLauncherArtifacts(
          common,
          launchRoot,
          ownersRoot,
          commit,
          cwd,
          gitDir,
          generation,
          dirIdentity,
        );
      },
      release() {
        unlinkOwnedRegularFile(activeRoot, markerName);
      },
    };
  });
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

function isResolvedPosixPath(value: string) {
  return value.startsWith("/") && !lsofErrorAnnotationRe.test(value);
}

function defaultIsPidAlive(pid: number): "alive" | "exited" | "unknown" {
  try {
    process.kill(pid, 0);
    return "alive";
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ESRCH"
      ? "exited"
      : "unknown";
  }
}

export function parsePsSnapshot(
  stdout: string,
  selfPid: number,
  currentUid: number | undefined,
) {
  if (!stdout.endsWith("\n")) return undefined;
  const commands: string[] = [];
  const sameUserLivePids: number[] = [];
  const sameUserZombiePids = new Set<number>();
  let seenSelfPs = false;
  for (const raw of stdout.split("\n")) {
    const line = raw.trimStart();
    if (!line) continue;
    const match = /^(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);
    if (!match) return undefined;
    const pid = Number(match[1]);
    const uid = Number(match[2]);
    const stat = match[3] ?? "";
    const cmd = (match[4] ?? "").trim();
    if (
      !Number.isSafeInteger(pid) ||
      pid <= 0 ||
      !Number.isSafeInteger(uid) ||
      !cmd
    )
      return undefined;
    if (pid === selfPid) {
      seenSelfPs = true;
      continue;
    }
    commands.push(cmd);
    if (currentUid !== undefined && uid === currentUid) {
      // Rely strictly on the kernel process state column, never on the command string (e.g. "<defunct>").
      if (stat.startsWith("Z")) {
        sameUserZombiePids.add(pid);
      } else {
        sameUserLivePids.push(pid);
      }
    }
  }
  if (!seenSelfPs) return undefined;
  return { commands, sameUserLivePids, sameUserZombiePids };
}

function parseLinuxProcZombieState(statContent: string) {
  const closeParen = statContent.lastIndexOf(")");
  if (closeParen === -1) return false;
  const state = statContent.slice(closeParen + 1).trimStart()[0];
  return state === "Z";
}

export function reconcileMacLsofOutput(
  stdout: string,
  selfPid: number,
  sameUserLivePids: number[],
  isPidAlive: (
    pid: number,
  ) => "alive" | "exited" | "unknown" = defaultIsPidAlive,
  sameUserZombiePids: ReadonlySet<number> = new Set<number>(),
): string[] | undefined {
  if (!stdout.endsWith("\n")) return undefined;
  const cwds: string[] = [];
  const lsofCwdPids = new Set<number>();
  const lsofTxtPids = new Set<number>();
  const requiredPids = new Set<number>(sameUserLivePids);
  let currentPid = -1;
  let currentFd = "";
  let pendingFd = "";
  for (const line of stdout.split("\n")) {
    if (!line) continue;
    const tag = line[0];
    const value = line.slice(1);
    if (tag === "p") {
      if (pendingFd === "cwd" || pendingFd === "txt") return undefined;
      if (!/^\d+$/.test(value)) return undefined;
      currentPid = Number(value);
      if (!Number.isSafeInteger(currentPid) || currentPid <= 0)
        return undefined;
      if (currentPid !== selfPid && !sameUserZombiePids.has(currentPid)) {
        requiredPids.add(currentPid);
      }
      currentFd = "";
      pendingFd = "";
    } else if (tag === "f") {
      if (pendingFd === "cwd" || pendingFd === "txt") return undefined;
      if (currentPid <= 0 || !value) return undefined;
      currentFd = value;
      pendingFd = value;
    } else if (tag === "n") {
      if (currentPid <= 0 || !currentFd || !value) return undefined;
      if (currentFd === "cwd" || currentFd === "txt") {
        // Apple's lsof writes inspection errors (e.g. "(unknown)", "(readlink: Permission denied)")
        // in the name field; require an actual resolved absolute path for every cwd/txt record.
        if (!isResolvedPosixPath(value)) return undefined;
        if (currentFd === "cwd") lsofCwdPids.add(currentPid);
        else lsofTxtPids.add(currentPid);
        if (currentPid !== selfPid) cwds.push(value);
        pendingFd = "";
      }
    } else {
      return undefined;
    }
  }
  if (pendingFd === "cwd" || pendingFd === "txt") return undefined;
  if (!lsofCwdPids.has(selfPid) || !lsofTxtPids.has(selfPid)) return undefined;
  for (const pid of requiredPids) {
    if (lsofCwdPids.has(pid) && lsofTxtPids.has(pid)) continue;
    if (isPidAlive(pid) !== "exited") return undefined;
  }
  return cwds;
}

export function reconcileLinuxProcCoverage(
  selfPid: number,
  sameUserLivePids: number[],
  entries: {
    pid: number;
    sameUser: boolean;
    zombie?: boolean;
    cwd: { ok: true; path: string } | { ok: false; code?: string | undefined };
    exe: { ok: true; path: string } | { ok: false; code?: string | undefined };
  }[],
  isPidAlive: (
    pid: number,
  ) => "alive" | "exited" | "unknown" = defaultIsPidAlive,
): string[] | undefined {
  const cwds: string[] = [];
  const procCwdPids = new Set<number>([selfPid]);
  const procExePids = new Set<number>([selfPid]);
  const requiredPids = new Set<number>(sameUserLivePids);
  for (const item of entries) {
    if (item.pid === selfPid) continue;
    if (item.sameUser && !item.zombie) {
      requiredPids.add(item.pid);
    }
    for (const [res, covered] of [
      [item.cwd, procCwdPids],
      [item.exe, procExePids],
    ] as const) {
      if (res.ok) {
        if (!res.path.startsWith("/")) {
          if (item.sameUser) return undefined;
          continue;
        }
        cwds.push(res.path);
        covered.add(item.pid);
      } else {
        if (res.code === "ENOENT" || res.code === "ESRCH") continue;
        // Another OS user cannot access our 0700 launch directory; every surviving same-user
        // process must have actual resolved cwd and exe paths (no command-string exemptions).
        if (res.code === "EACCES" && !item.sameUser) continue;
        return undefined;
      }
    }
  }
  for (const pid of requiredPids) {
    if (procCwdPids.has(pid) && procExePids.has(pid)) continue;
    if (isPidAlive(pid) !== "exited") return undefined;
  }
  return cwds;
}

export function collectRunningUsage(): RunningUsage | undefined {
  if (process.platform !== "darwin" && process.platform !== "linux")
    return undefined;
  const psBin = probePath("/bin/ps") === "present" ? "/bin/ps" : "/usr/bin/ps";
  const ps = spawnSync(psBin, ["-eww", "-o", "pid=,uid=,stat=,args="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (ps.error || ps.status !== 0) return undefined;
  const currentUid =
    typeof process.getuid === "function" ? process.getuid() : undefined;
  const parsedPs = parsePsSnapshot(ps.stdout, process.pid, currentUid);
  if (!parsedPs) return undefined;
  const { commands, sameUserLivePids, sameUserZombiePids } = parsedPs;

  if (process.platform === "darwin") {
    // Inspect both cwd and txt (executable + mapped binaries) so argv cannot hide an active app.
    const lsofArgs =
      currentUid !== undefined
        ? ["-nP", "-a", "-u", String(currentUid), "-d", "cwd,txt", "-F", "pn"]
        : ["-nP", "-d", "cwd,txt", "-F", "pn"];
    const lsof = spawnSync("/usr/sbin/lsof", lsofArgs, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    if (lsof.error || lsof.status !== 0) return undefined;
    const cwds = reconcileMacLsofOutput(
      lsof.stdout,
      process.pid,
      sameUserLivePids,
      defaultIsPidAlive,
      sameUserZombiePids,
    );
    if (!cwds) return undefined;
    return { commands, cwds };
  }

  try {
    // Verify /proc readlink works on our own process before trusting the scan.
    if (
      !readlinkSync("/proc/self/cwd").startsWith("/") ||
      !readlinkSync("/proc/self/exe").startsWith("/")
    )
      return undefined;
    const entries: {
      pid: number;
      sameUser: boolean;
      zombie: boolean;
      cwd:
        | { ok: true; path: string }
        | { ok: false; code?: string | undefined };
      exe:
        | { ok: true; path: string }
        | { ok: false; code?: string | undefined };
    }[] = [];
    for (const entry of readdirSync("/proc")) {
      if (!/^\d+$/.test(entry)) continue;
      const pid = Number(entry);
      if (pid === process.pid) continue;
      let sameUser = true;
      try {
        const stat = lstatSync("/proc/" + entry);
        if (currentUid !== undefined) sameUser = stat.uid === currentUid;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ENOENT" || code === "ESRCH") continue;
        return undefined;
      }
      let zombie = false;
      if (sameUser) {
        if (sameUserZombiePids.has(pid)) {
          zombie = true;
        } else {
          try {
            zombie = parseLinuxProcZombieState(
              readFileSync("/proc/" + entry + "/stat", "utf8"),
            );
          } catch (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (code === "ENOENT" || code === "ESRCH") continue;
            // Conservative: if /proc/<pid>/stat cannot be read, treat as non-zombie requiring coverage.
            zombie = false;
          }
        }
      }
      const readProcLink = (
        link: "cwd" | "exe",
      ):
        | { ok: true; path: string }
        | { ok: false; code?: string | undefined } => {
        try {
          return {
            ok: true,
            path: readlinkSync("/proc/" + entry + "/" + link),
          };
        } catch (error) {
          return { ok: false, code: (error as NodeJS.ErrnoException).code };
        }
      };
      entries.push({
        pid,
        sameUser,
        zombie,
        cwd: readProcLink("cwd"),
        exe: readProcLink("exe"),
      });
    }
    const cwds = reconcileLinuxProcCoverage(
      process.pid,
      sameUserLivePids,
      entries,
    );
    if (!cwds) return undefined;
    return { commands, cwds };
  } catch {
    // coercion-ok: fail closed when /proc cannot be inspected completely
    return undefined;
  }
}

function listWorktrees(repoRoot: string): WorktreeEntry[] | undefined {
  try {
    const porcelain = git(repoRoot, ["worktree", "list", "--porcelain"]);
    const entries: WorktreeEntry[] = [];
    for (const block of porcelain.split(/\n\n+/)) {
      let wtPath = "";
      let wtHead = "";
      let detached = false;
      let locked = false;
      let prunable = false;
      for (const line of block.split("\n")) {
        if (line.startsWith("worktree ")) wtPath = line.slice(9).trim();
        else if (line.startsWith("HEAD ")) wtHead = line.slice(5).trim();
        else if (line.trim() === "detached") detached = true;
        else if (line === "locked" || line.startsWith("locked ")) locked = true;
        else if (line === "prunable" || line.startsWith("prunable "))
          prunable = true;
      }
      if (!wtPath) continue;
      let canonical = wtPath;
      if (probePath(wtPath) === "present") {
        try {
          canonical = realpathSync(wtPath);
        } catch {
          // coercion-ok: keep git-reported path if worktree disappeared mid-scan
        }
      }
      entries.push({
        path: wtPath,
        canonical,
        head: wtHead,
        detached,
        locked,
        prunable,
      });
    }
    return entries;
  } catch {
    // coercion-ok: fail closed and skip pruning when git worktree list fails
    return undefined;
  }
}

function verifyAdminOwnerMarker(
  gitDir: string,
  expectedGeneration: string,
  expectedCommit: string,
  expectedInitialPath: string,
  expectedDirIdentity: DirectoryIdentity,
) {
  const adminFile = ownedRegularFile(gitDir, adminOwnerFileName);
  if (!adminFile) return false;
  let admin: Partial<AdminOwnerMarker>;
  try {
    admin = json(adminFile);
  } catch {
    // coercion-ok: fail closed when admin ownership marker cannot be parsed
    return false;
  }
  return (
    admin.schemaVersion === 1 &&
    admin.kind === "launch-worktree" &&
    admin.generation === expectedGeneration &&
    admin.commit === expectedCommit &&
    admin.path === expectedInitialPath &&
    admin.dirDev === expectedDirIdentity.dev &&
    admin.dirIno === expectedDirIdentity.ino
  );
}

function fingerprintRegularFile(
  fullPath: string,
): [string, string, string, string, string] | undefined {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(fullPath, { bigint: true });
    if (
      pathStat.isSymbolicLink() ||
      !fdStat.isFile() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return undefined;
    const digest = createHash("sha256");
    const buf = Buffer.allocUnsafe(262144);
    let totalBytes = 0n;
    let bytesRead = readSync(fd, buf, 0, buf.length, null);
    while (bytesRead > 0) {
      digest.update(buf.subarray(0, bytesRead));
      totalBytes += BigInt(bytesRead);
      bytesRead = readSync(fd, buf, 0, buf.length, null);
    }
    const endStat = fstatSync(fd, { bigint: true });
    if (
      totalBytes !== fdStat.size ||
      endStat.size !== fdStat.size ||
      endStat.mtimeNs !== fdStat.mtimeNs
    )
      return undefined;
    return [
      String(fdStat.dev),
      String(fdStat.ino),
      String(fdStat.size),
      String(fdStat.mtimeNs),
      digest.digest("hex"),
    ];
  } catch {
    // coercion-ok: fail closed if artifact file cannot be opened or fingerprinted safely
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after fingerprinting
      }
    }
  }
}

const strictUtf8Decoder = new TextDecoder("utf-8", {
  fatal: true,
  ignoreBOM: true,
});

function readStrictUtf8Entries(dir: string): string[] | undefined {
  let rawEntries: Buffer[];
  try {
    rawEntries = readdirSync(dir, { encoding: "buffer" });
  } catch {
    // coercion-ok: fail closed when directory entries cannot be read
    return undefined;
  }
  const names: string[] = [];
  for (const raw of rawEntries) {
    try {
      const decoded = strictUtf8Decoder.decode(raw);
      if (!Buffer.from(decoded, "utf8").equals(raw)) return undefined;
      names.push(decoded);
    } catch {
      // coercion-ok: fail closed on non-UTF-8 raw filename bytes (prevents decoding collisions)
      return undefined;
    }
  }
  return names;
}

function unlinkVerifiedOwnedFile(
  parentParentDir: string,
  parentName: string,
  parentDir: string,
  parentIdentity: DirectoryIdentity,
  fileName: string,
  expectedFileIdentity: { dev: bigint; ino: bigint },
) {
  if (
    !inspectNoFollowDirectoryHandle(
      parentParentDir,
      parentName,
      parentDir,
      parentIdentity,
    )
  )
    return;
  const filePath = ownedRegularFile(parentDir, fileName);
  if (!filePath) return;
  try {
    const liveStat = lstatSync(filePath, { bigint: true });
    if (
      liveStat.isSymbolicLink() ||
      !liveStat.isFile() ||
      liveStat.dev !== expectedFileIdentity.dev ||
      liveStat.ino !== expectedFileIdentity.ino
    )
      return;
    unlinkSync(filePath);
  } catch {
    // coercion-ok: preserve any file whose identity cannot be verified before cleanup
  }
}

export function publishExclusiveFile(
  parentParentDir: string,
  parentName: string,
  parentDir: string,
  parentIdentity: DirectoryIdentity,
  tmpName: string,
  finalName: string,
  content: string,
) {
  if (
    !inspectNoFollowDirectoryHandle(
      parentParentDir,
      parentName,
      parentDir,
      parentIdentity,
    )
  )
    return false;
  const tmpPath = join(parentDir, tmpName);
  const finalPath = join(parentDir, finalName);
  if (
    probeExactEnoent(tmpPath) !== "enoent" ||
    probeExactEnoent(finalPath) !== "enoent"
  )
    return false;
  let tmpFd: number | undefined;
  let tmpIdentity: { dev: bigint; ino: bigint } | undefined;
  try {
    tmpFd = openSync(
      tmpPath,
      constants.O_CREAT |
        constants.O_EXCL |
        constants.O_WRONLY |
        constants.O_NOFOLLOW,
      0o600,
    );
    const fdStat = fstatSync(tmpFd, { bigint: true });
    if (!fdStat.isFile()) return false;
    tmpIdentity = { dev: fdStat.dev, ino: fdStat.ino };
    writeFileSync(tmpFd, content);
    closeSync(tmpFd);
    tmpFd = undefined;
    if (
      !inspectNoFollowDirectoryHandle(
        parentParentDir,
        parentName,
        parentDir,
        parentIdentity,
      )
    )
      return false;
    const preLinkStat = lstatSync(tmpPath, { bigint: true });
    if (
      preLinkStat.isSymbolicLink() ||
      !preLinkStat.isFile() ||
      preLinkStat.dev !== tmpIdentity.dev ||
      preLinkStat.ino !== tmpIdentity.ino
    )
      return false;
    linkSync(tmpPath, finalPath);
    return true;
  } catch {
    // coercion-ok: refuse to overwrite an existing file or publish through a replaced directory
    return false;
  } finally {
    if (tmpFd !== undefined) {
      try {
        closeSync(tmpFd);
      } catch {
        // coercion-ok: ignore close failure on temp descriptor
      }
    }
    if (tmpIdentity) {
      unlinkVerifiedOwnedFile(
        parentParentDir,
        parentName,
        parentDir,
        parentIdentity,
        tmpName,
        tmpIdentity,
      );
    }
  }
}

function isForbiddenArtifactName(name: string) {
  return name === ".git" || name.startsWith(".env");
}

function trackedPathIndex(worktreeDir: string) {
  // Reject any tracked file hidden from git status via assume-unchanged (lowercase) or skip-worktree ('S').
  const indexFlags = git(worktreeDir, ["ls-files", "-v", "-z"]);
  const trackedFiles = new Set<string>();
  const trackedAncestorDirs = new Set<string>();
  if (indexFlags) {
    for (const entry of indexFlags.split("\0")) {
      if (!entry) continue;
      if (!entry.startsWith("H ")) return undefined;
      const rel = entry.slice(2);
      trackedFiles.add(rel);
      let slash = rel.indexOf("/");
      while (slash !== -1) {
        trackedAncestorDirs.add(rel.slice(0, slash));
        slash = rel.indexOf("/", slash + 1);
      }
    }
  }
  return { trackedFiles, trackedAncestorDirs };
}

function recordLauncherArtifacts(
  common: string,
  launchRoot: string,
  ownersRoot: string,
  commit: string,
  cwd: string,
  gitDir: string,
  generation: string,
  dirIdentity: DirectoryIdentity,
) {
  withLease(common, () => {
    // Revalidate both launchRoot and ownersRoot fresh after the build; never trust pre-build pathnames.
    const liveAgentNative = ownedSubdir(common, "agent-native");
    const liveLaunchRoot = ownedSubdir(common, "agent-native", "launch");
    const liveOwnersRoot = ownedSubdir(common, "agent-native", "launch-owners");
    if (
      !liveAgentNative ||
      liveLaunchRoot !== launchRoot ||
      liveOwnersRoot !== ownersRoot ||
      !inspectNoFollowDirectoryHandle(
        liveAgentNative,
        "launch-owners",
        liveOwnersRoot,
      ) ||
      !inspectNoFollowDirectoryHandle(
        liveLaunchRoot,
        commit,
        cwd,
        dirIdentity,
      ) ||
      resolveWorktreeGitDir(cwd, common) !== gitDir ||
      !verifyAdminOwnerMarker(gitDir, generation, commit, cwd, dirIdentity)
    )
      return;
    const manifestPath = join(
      liveOwnersRoot,
      commit + "-" + generation + ".artifacts.json",
    );
    if (probeExactEnoent(manifestPath) !== "enoent") return;
    const tracked = trackedPathIndex(cwd);
    if (!tracked) return;
    const files: Record<string, [string, string, string, string, string]> = {};
    const symlinks: Record<string, [string, string, string]> = {};
    const dirs: string[] = [];
    const stack: { abs: string; rel: string }[] = [{ abs: cwd, rel: "" }];
    while (stack.length) {
      const current = stack.pop();
      if (!current) continue;
      const entries = readStrictUtf8Entries(current.abs);
      if (!entries) return;
      for (const name of entries) {
        if (!current.rel && name === ".git") continue;
        if (isForbiddenArtifactName(name)) return;
        const rel = current.rel ? current.rel + "/" + name : name;
        const topRoot = current.rel ? (current.rel.split("/")[0] ?? "") : name;
        const full = join(current.abs, name);
        let stat: Stats;
        try {
          stat = lstatSync(full);
        } catch {
          // coercion-ok: abort manifest recording if any entry cannot be statted
          return;
        }
        if (stat.isDirectory()) {
          if (!tracked.trackedAncestorDirs.has(rel)) {
            if (!launcherArtifactRoots.has(topRoot)) return;
            dirs.push(rel);
          }
          stack.push({ abs: full, rel });
        } else if (stat.isFile()) {
          if (tracked.trackedFiles.has(rel)) continue;
          if (!launcherArtifactRoots.has(topRoot)) return;
          const fingerprint = fingerprintRegularFile(full);
          if (!fingerprint) return;
          files[rel] = fingerprint;
        } else if (stat.isSymbolicLink()) {
          if (tracked.trackedFiles.has(rel)) continue;
          if (!launcherArtifactRoots.has(topRoot)) return;
          try {
            const bigStat = lstatSync(full, { bigint: true });
            const rawTarget = readlinkSync(full);
            if (isAbsolute(rawTarget)) return;
            const resolved = realpathSync(full);
            if (!resolved.startsWith(cwd + sep)) return;
            symlinks[rel] = [
              String(bigStat.dev),
              String(bigStat.ino),
              rawTarget,
            ];
          } catch {
            // coercion-ok: refuse to record dangling or escaping symlinks
            return;
          }
        } else {
          return;
        }
      }
    }
    const manifest: LaunchArtifactManifest = {
      schemaVersion: 1,
      kind: "launch-artifacts",
      generation,
      commit,
      path: cwd,
      files,
      symlinks,
      dirs,
    };
    // Revalidate ownersRoot immediately before writing and publish exclusively without overwriting.
    const ownersIdentity = inspectNoFollowDirectoryHandle(
      liveAgentNative,
      "launch-owners",
      liveOwnersRoot,
    );
    if (!ownersIdentity) return;
    const manifestName = commit + "-" + generation + ".artifacts.json";
    const tmpName = "." + commit + "." + randomUUID() + ".artifacts.tmp";
    publishExclusiveFile(
      liveAgentNative,
      "launch-owners",
      liveOwnersRoot,
      ownersIdentity,
      tmpName,
      manifestName,
      JSON.stringify(manifest),
    );
  });
}

function readArtifactManifest(
  ownersRoot: string,
  expected: { generation: string; launchDir: string },
  commit: string,
): { manifest: LaunchArtifactManifest; dirSet: Set<string> } | undefined {
  const file = ownedRegularFile(
    ownersRoot,
    commit + "-" + expected.generation + ".artifacts.json",
  );
  if (!file) return undefined;
  let fd: number | undefined;
  try {
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd);
    const pathStat = lstatSync(file);
    if (
      !fdStat.isFile() ||
      pathStat.isSymbolicLink() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return undefined;
    const parsed = JSON.parse(
      readFileSync(fd, "utf8"),
    ) as Partial<LaunchArtifactManifest>;
    if (
      parsed.schemaVersion !== 1 ||
      parsed.kind !== "launch-artifacts" ||
      parsed.generation !== expected.generation ||
      parsed.commit !== commit ||
      parsed.path !== expected.launchDir ||
      !parsed.files ||
      typeof parsed.files !== "object" ||
      !parsed.symlinks ||
      typeof parsed.symlinks !== "object" ||
      !Array.isArray(parsed.dirs)
    )
      return undefined;
    return {
      manifest: parsed as LaunchArtifactManifest,
      dirSet: new Set(parsed.dirs),
    };
  } catch {
    // coercion-ok: fail closed when artifact manifest cannot be opened or verified
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after artifact manifest read
      }
    }
  }
}

function isCleanOrLauncherArtifacts(
  worktreeDir: string,
  common: string,
  ownersRoot: string,
  info: { generation: string; launchDir: string },
  commit: string,
) {
  try {
    const tracked = trackedPathIndex(worktreeDir);
    if (!tracked) return false;

    const full = git(worktreeDir, [
      "status",
      "--porcelain=v1",
      "-z",
      "--ignored=matching",
      "--untracked-files=all",
    ]);
    if (full) {
      const records = full.split("\0");
      for (let i = 0; i < records.length; i += 1) {
        const entry = records[i];
        if (!entry) continue;
        if (entry.length < 4 || entry[2] !== " ") return false;
        const xy = entry.slice(0, 2);
        const rel = entry.slice(3);
        if (xy === "??" || xy === "!!") {
          // Verified exhaustively below against the launcher-recorded artifact manifest.
          continue;
        } else if (xy === " M") {
          const branded =
            isExpectedFigCraftBranding(worktreeDir, rel) ||
            isExpectedNativeBranding(worktreeDir, common, rel);
          if (!branded) return false;
        } else {
          // Staged edits, deletions, renames, copies, typechanges, or conflicts: preserve.
          return false;
        }
      }
    }

    // Exhaustively walk the entire worktree without following symlinks. Every untracked or ignored
    // directory, file, or symlink must exactly match a launcher-recorded provenance entry bound
    // to this worktree's creation generation; any unrecognized or modified entry preserves the copy.
    let loadedManifest:
      | { manifest: LaunchArtifactManifest; dirSet: Set<string> }
      | undefined;
    let triedManifest = false;
    const ensureManifest = () => {
      if (!triedManifest) {
        triedManifest = true;
        loadedManifest = readArtifactManifest(ownersRoot, info, commit);
      }
      return loadedManifest;
    };

    const stack: { abs: string; rel: string }[] = [
      { abs: worktreeDir, rel: "" },
    ];
    while (stack.length) {
      const current = stack.pop();
      if (!current) continue;
      const entries = readStrictUtf8Entries(current.abs);
      if (!entries) return false;
      for (const name of entries) {
        if (!current.rel && name === ".git") continue;
        if (isForbiddenArtifactName(name)) return false;
        const rel = current.rel ? current.rel + "/" + name : name;
        const topRoot = current.rel ? (current.rel.split("/")[0] ?? "") : name;
        const fullPath = join(current.abs, name);
        const stat = lstatSync(fullPath);
        if (stat.isDirectory()) {
          if (!tracked.trackedAncestorDirs.has(rel)) {
            if (!launcherArtifactRoots.has(topRoot)) return false;
            const loaded = ensureManifest();
            if (!loaded || !loaded.dirSet.has(rel)) return false;
          }
          stack.push({ abs: fullPath, rel });
        } else if (stat.isFile()) {
          if (tracked.trackedFiles.has(rel)) continue;
          if (!launcherArtifactRoots.has(topRoot)) return false;
          const loaded = ensureManifest();
          if (!loaded || !Object.hasOwn(loaded.manifest.files, rel))
            return false;
          const expected: unknown = loaded.manifest.files[rel];
          const actual = fingerprintRegularFile(fullPath);
          if (
            !actual ||
            !Array.isArray(expected) ||
            expected.length !== 5 ||
            expected[0] !== actual[0] ||
            expected[1] !== actual[1] ||
            expected[2] !== actual[2] ||
            expected[3] !== actual[3] ||
            expected[4] !== actual[4]
          )
            return false;
        } else if (stat.isSymbolicLink()) {
          if (tracked.trackedFiles.has(rel)) continue;
          if (!launcherArtifactRoots.has(topRoot)) return false;
          const loaded = ensureManifest();
          if (!loaded || !Object.hasOwn(loaded.manifest.symlinks, rel))
            return false;
          const expected: unknown = loaded.manifest.symlinks[rel];
          const bigStat = lstatSync(fullPath, { bigint: true });
          const rawTarget = readlinkSync(fullPath);
          if (
            !Array.isArray(expected) ||
            expected.length !== 3 ||
            expected[0] !== String(bigStat.dev) ||
            expected[1] !== String(bigStat.ino) ||
            expected[2] !== rawTarget ||
            isAbsolute(rawTarget) ||
            !realpathSync(fullPath).startsWith(worktreeDir + sep)
          )
            return false;
        } else {
          return false;
        }
      }
    }
    return true;
  } catch {
    // coercion-ok: fail closed and preserve worktree if working-tree status cannot be inspected
    return false;
  }
}

function readReceiptWithIdentity(ownersRoot: string, receiptName: string) {
  const receiptFile = ownedRegularFile(ownersRoot, receiptName);
  if (!receiptFile) return undefined;
  let fd: number | undefined;
  try {
    fd = openSync(receiptFile, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd);
    const pathStat = lstatSync(receiptFile);
    if (
      !fdStat.isFile() ||
      pathStat.isSymbolicLink() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return undefined;
    const receipt = JSON.parse(
      readFileSync(fd, "utf8"),
    ) as Partial<LaunchOwnerReceipt>;
    return { receipt, dev: fdStat.dev, ino: fdStat.ino };
  } catch {
    // coercion-ok: fail closed when ownership receipt cannot be opened or parsed safely
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after receipt read
      }
    }
  }
}

function verifyOwnedLaunchWorktree(
  commit: string,
  launchRoot: string,
  ownersRoot: string,
  common: string,
  worktrees: WorktreeEntry[],
) {
  const launchDir = ownedSubdir(launchRoot, commit);
  if (!launchDir) return undefined;
  const receiptName = commit + ".json";
  const loaded = readReceiptWithIdentity(ownersRoot, receiptName);
  if (!loaded) return undefined;
  const { receipt, dev: receiptDev, ino: receiptIno } = loaded;
  if (
    receipt.schemaVersion !== 1 ||
    receipt.kind !== "launch-worktree" ||
    typeof receipt.generation !== "string" ||
    !uuidRe.test(receipt.generation) ||
    receipt.commit !== commit ||
    receipt.path !== launchDir ||
    typeof receipt.gitDir !== "string" ||
    typeof receipt.dirDev !== "string" ||
    !decimalIntRe.test(receipt.dirDev) ||
    typeof receipt.dirIno !== "string" ||
    !decimalIntRe.test(receipt.dirIno)
  )
    return undefined;
  const dirIdentity: DirectoryIdentity = {
    dev: receipt.dirDev,
    ino: receipt.dirIno,
  };
  if (
    !inspectNoFollowDirectoryHandle(launchRoot, commit, launchDir, dirIdentity)
  )
    return undefined;
  const registered = worktrees.find(
    (w) =>
      w.detached &&
      !w.locked &&
      !w.prunable &&
      w.head === commit &&
      (w.path === launchDir || w.canonical === launchDir),
  );
  if (!registered) return undefined;
  const gitDir = resolveWorktreeGitDir(launchDir, common);
  if (!gitDir || gitDir !== receipt.gitDir) return undefined;
  if (probePath(join(gitDir, "locked")) !== "missing") return undefined;
  if (
    !verifyAdminOwnerMarker(
      gitDir,
      receipt.generation,
      commit,
      launchDir,
      dirIdentity,
    )
  )
    return undefined;
  const headFile = ownedRegularFile(gitDir, "HEAD");
  if (!headFile) return undefined;
  try {
    if (readFileSync(headFile, "utf8").trim() !== commit) return undefined;
  } catch {
    // coercion-ok: fail closed when worktree HEAD file cannot be read
    return undefined;
  }
  return {
    launchDir,
    gitDir,
    generation: receipt.generation,
    dirDev: receipt.dirDev,
    dirIno: receipt.dirIno,
    receiptName,
    receiptDev,
    receiptIno,
  };
}

function verifyReceiptUnchanged(
  ownersRoot: string,
  info: {
    launchDir: string;
    gitDir: string;
    generation: string;
    dirDev: string;
    dirIno: string;
    receiptName: string;
    receiptDev: number;
    receiptIno: number;
  },
  commit: string,
) {
  const loaded = readReceiptWithIdentity(ownersRoot, info.receiptName);
  if (!loaded) return false;
  const { receipt, dev, ino } = loaded;
  return (
    dev === info.receiptDev &&
    ino === info.receiptIno &&
    receipt.schemaVersion === 1 &&
    receipt.kind === "launch-worktree" &&
    receipt.generation === info.generation &&
    receipt.commit === commit &&
    receipt.path === info.launchDir &&
    receipt.gitDir === info.gitDir &&
    receipt.dirDev === info.dirDev &&
    receipt.dirIno === info.dirIno
  );
}

function activeLaunchCommits(common: string): Set<string> | undefined {
  const activePath = join(common, "agent-native", "launch-active");
  const activeState = probePath(activePath);
  if (activeState === "missing") return new Set();
  if (activeState === "error") return undefined;
  const activeRoot = ownedSubdir(common, "agent-native", "launch-active");
  if (!activeRoot) return undefined;
  const active = new Set<string>();
  const host = hostname();
  const boot = currentBoot();
  try {
    for (const name of readdirSync(activeRoot)) {
      if (!name.endsWith(".json")) continue;
      const file = ownedRegularFile(activeRoot, name);
      if (!file) return undefined;
      let marker: Partial<ActiveLaunchMarker>;
      try {
        marker = json(file);
      } catch {
        // coercion-ok: fail closed when an active-launch marker cannot be parsed
        return undefined;
      }
      if (marker.schemaVersion !== 1 || !marker.commit || !oid(marker.commit))
        return undefined;
      if (
        marker.host === host &&
        boot &&
        marker.boot === boot &&
        typeof marker.pid === "number" &&
        Number.isSafeInteger(marker.pid) &&
        marker.pid > 0
      ) {
        try {
          process.kill(marker.pid, 0);
          active.add(marker.commit);
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code !== "ESRCH") active.add(marker.commit);
        }
      } else {
        // Different host or unverifiable boot: keep the commit conservatively.
        active.add(marker.commit);
      }
    }
  } catch {
    // coercion-ok: fail closed when active-launch directory cannot be enumerated
    return undefined;
  }
  return active;
}

// Read-only repo locator that works for both CLI and Desktop checkouts without assertCliPath.
function inspectGitRepo(
  dir: string,
):
  | { kind: "non-git" }
  | { kind: "error" }
  | { kind: "repo"; root: string; common: string } {
  const dotGitState = probePath(join(dir, ".git"));
  if (dotGitState === "missing") return { kind: "non-git" };
  if (dotGitState === "error") return { kind: "error" };
  try {
    const top = realpathSync(git(dir, ["rev-parse", "--show-toplevel"]));
    const common = realpathSync(
      git(top, ["rev-parse", "--path-format=absolute", "--git-common-dir"]),
    );
    return { kind: "repo", root: top, common };
  } catch {
    // coercion-ok: signal error so caller fails closed rather than ignoring an uninspectable git install
    return { kind: "error" };
  }
}

function registryRootsAccessible() {
  const cliStateRoot = stateHome();
  const desktopRoot = resolve(
    process.env.T3CODE_HOME?.trim() || join(homedir(), ".agent-native-desktop"),
  );
  const paths = [
    cliStateRoot,
    join(cliStateRoot, "apps"),
    desktopRoot,
    join(desktopRoot, "userdata"),
    join(desktopRoot, "userdata", "launcher-packages"),
  ];
  for (const p of paths) {
    if (probePath(p) === "error") return false;
  }
  return true;
}

function referencedCommits(
  repoRoot: string,
  common: string,
  worktrees: WorktreeEntry[],
  excludedLaunchPaths: Set<string>,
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
  for (const wt of worktrees) {
    if (
      !excludedLaunchPaths.has(wt.path) &&
      !excludedLaunchPaths.has(wt.canonical) &&
      oid(wt.head)
    )
      keep.add(wt.head);
  }
  const active = activeLaunchCommits(common);
  if (!active) return undefined;
  for (const commit of active) keep.add(commit);
  if (!registryRootsAccessible()) return undefined;
  const cli = cliApps({ all: true });
  const desktopWarnings: string[] = [];
  const desktop = desktopApps(desktopWarnings);
  // Any unreadable app registration creates uncertainty about whether another install shares this repo.
  if (cli.warnings.length || desktopWarnings.length) return undefined;
  for (const inst of [...cli.apps, ...desktop]) {
    if (probePath(inst.root) !== "present") return undefined;
    const inspected = inspectGitRepo(inst.root);
    if (inspected.kind === "error") return undefined;
    if (inspected.kind === "non-git" || inspected.common !== common) continue;
    try {
      const instHead = git(inspected.root, ["rev-parse", "HEAD"]);
      if (oid(instHead)) keep.add(instHead);
    } catch {
      // coercion-ok: fail closed when a sibling install sharing common cannot be inspected
      return undefined;
    }
  }
  return keep;
}

function openPinnedNoFollowDirectory(
  parentDir: string,
  childName: string,
  expectedPath: string,
  expectedIdentity?: DirectoryIdentity,
): { identity: DirectoryIdentity; close: () => void } | undefined {
  const uid =
    typeof process.getuid === "function" ? process.getuid() : undefined;
  let parentFd: number | undefined;
  let dirFd: number | undefined;
  const closeBoth = () => {
    for (const fd of [dirFd, parentFd]) {
      if (fd !== undefined) {
        try {
          closeSync(fd);
        } catch {
          // coercion-ok: ignore close failure after handle release
        }
      }
    }
    dirFd = undefined;
    parentFd = undefined;
  };
  try {
    parentFd = openSync(
      parentDir,
      constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
    );
    const parentFdStat = fstatSync(parentFd, { bigint: true });
    const parentPathStat = lstatSync(parentDir, { bigint: true });
    if (
      parentPathStat.isSymbolicLink() ||
      parentFdStat.dev !== parentPathStat.dev ||
      parentFdStat.ino !== parentPathStat.ino ||
      (uid !== undefined && Number(parentFdStat.uid) !== uid) ||
      (Number(parentFdStat.mode) & 0o002) !== 0
    ) {
      closeBoth();
      return undefined;
    }

    dirFd = openSync(
      expectedPath,
      constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
    );
    const dirFdStat = fstatSync(dirFd, { bigint: true });
    const dirPathStat = lstatSync(expectedPath, { bigint: true });
    if (
      dirPathStat.isSymbolicLink() ||
      dirFdStat.dev !== dirPathStat.dev ||
      dirFdStat.ino !== dirPathStat.ino ||
      (uid !== undefined && Number(dirFdStat.uid) !== uid) ||
      (Number(dirFdStat.mode) & 0o002) !== 0
    ) {
      closeBoth();
      return undefined;
    }

    const identity: DirectoryIdentity = {
      dev: String(dirFdStat.dev),
      ino: String(dirFdStat.ino),
    };
    if (
      expectedIdentity &&
      (identity.dev !== expectedIdentity.dev ||
        identity.ino !== expectedIdentity.ino)
    ) {
      closeBoth();
      return undefined;
    }

    if (ownedSubdir(parentDir, childName) !== expectedPath) {
      closeBoth();
      return undefined;
    }
    return { identity, close: closeBoth };
  } catch {
    // coercion-ok: fail closed if no-follow handle verification fails
    closeBoth();
    return undefined;
  }
}

function inspectNoFollowDirectoryHandle(
  parentDir: string,
  childName: string,
  expectedPath: string,
  expectedIdentity?: DirectoryIdentity,
): DirectoryIdentity | undefined {
  const pinned = openPinnedNoFollowDirectory(
    parentDir,
    childName,
    expectedPath,
    expectedIdentity,
  );
  if (!pinned) return undefined;
  const { identity, close } = pinned;
  close();
  return identity;
}

export function retireOwnedJsonFile(
  ownersRoot: string,
  fileName: string,
  quarantineRoot: string,
  slotName: string,
  quarantineSlot: string,
  slotIdentity: DirectoryIdentity,
  prefix: string,
  matches: (parsed: Record<string, unknown>) => boolean,
  options?: {
    stagedName?: string;
    afterStage?: (stagedPath: string) => void;
  },
) {
  if (
    !inspectNoFollowDirectoryHandle(
      quarantineRoot,
      slotName,
      quarantineSlot,
      slotIdentity,
    )
  )
    return false;
  const srcFile = ownedRegularFile(ownersRoot, fileName);
  if (!srcFile) return false;
  let srcStat: { dev: bigint; ino: bigint };
  try {
    const st = lstatSync(srcFile, { bigint: true });
    if (st.isSymbolicLink() || !st.isFile()) return false;
    srcStat = { dev: st.dev, ino: st.ino };
  } catch {
    // coercion-ok: leave metadata file untouched if stat fails
    return false;
  }
  const stagedName =
    options?.stagedName ?? prefix + "-" + randomUUID() + ".json";
  const staged = join(quarantineSlot, stagedName);
  if (probeExactEnoent(staged) !== "enoent") return false;
  let stagedCreated = false;
  try {
    // Atomic exclusive hardlink into pinned quarantine slot: fails on EEXIST and never overwrites.
    linkSync(srcFile, staged);
    stagedCreated = true;
  } catch {
    // coercion-ok: leave metadata file untouched if exclusive staging link fails
    return false;
  }
  let fd: number | undefined;
  try {
    options?.afterStage?.(staged);
    fd = openSync(staged, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    if (
      !fdStat.isFile() ||
      fdStat.dev !== srcStat.dev ||
      fdStat.ino !== srcStat.ino
    )
      return false;
    const parsed = JSON.parse(readFileSync(fd, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return false;
    if (!matches(parsed as Record<string, unknown>)) return false;
    const liveStat = lstatSync(srcFile, { bigint: true });
    if (
      liveStat.isSymbolicLink() ||
      !liveStat.isFile() ||
      liveStat.dev !== srcStat.dev ||
      liveStat.ino !== srcStat.ino
    )
      return false;
    unlinkSync(srcFile);
    return true;
  } catch {
    // coercion-ok: preserve metadata file on any verification or unlink error
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after metadata verification
      }
    }
    if (stagedCreated) {
      unlinkVerifiedOwnedFile(
        quarantineRoot,
        slotName,
        quarantineSlot,
        slotIdentity,
        stagedName,
        srcStat,
      );
    }
  }
}

function retireOwnedArtifactManifest(
  ownersRoot: string,
  manifestName: string,
  quarantineRoot: string,
  slotName: string,
  quarantineSlot: string,
  slotIdentity: DirectoryIdentity,
  expected: {
    generation: string;
    commit: string;
    path: string;
  },
) {
  retireOwnedJsonFile(
    ownersRoot,
    manifestName,
    quarantineRoot,
    slotName,
    quarantineSlot,
    slotIdentity,
    "artifacts",
    (parsed) =>
      parsed.schemaVersion === 1 &&
      parsed.kind === "launch-artifacts" &&
      parsed.generation === expected.generation &&
      parsed.commit === expected.commit &&
      parsed.path === expected.path,
  );
}

function retireOwnedReceipt(
  ownersRoot: string,
  receiptName: string,
  quarantineRoot: string,
  slotName: string,
  quarantineSlot: string,
  slotIdentity: DirectoryIdentity,
  expected: {
    generation: string;
    commit: string;
    path: string;
    gitDir: string;
    dirDev: string;
    dirIno: string;
  },
) {
  retireOwnedJsonFile(
    ownersRoot,
    receiptName,
    quarantineRoot,
    slotName,
    quarantineSlot,
    slotIdentity,
    "receipt",
    (parsed) =>
      parsed.schemaVersion === 1 &&
      parsed.kind === "launch-worktree" &&
      parsed.generation === expected.generation &&
      parsed.commit === expected.commit &&
      parsed.path === expected.path &&
      parsed.gitDir === expected.gitDir &&
      parsed.dirDev === expected.dirDev &&
      parsed.dirIno === expected.dirIno,
  );
}

function removeEmptyDir(path: string) {
  try {
    rmdirSync(path);
  } catch {
    // coercion-ok: leave non-empty or already-removed quarantine slot untouched
  }
}

export function pruneUnusedLaunchCopies(
  root: string,
  options: PruneLaunchOptions = {},
) {
  try {
    const { root: repoRoot, common } = rootOf(root);
    const launchProbe = probePath(join(common, "agent-native", "launch"));
    if (launchProbe !== "present")
      return { pruned: [] as string[], kept: [] as string[] };
    return withLease(common, () => {
      const launchRoot = ownedSubdir(common, "agent-native", "launch");
      const ownersRoot = ownedSubdir(common, "agent-native", "launch-owners");
      const candidates = oidDirectories(launchRoot);
      if (!candidates.length || !launchRoot || !ownersRoot)
        return { pruned: [] as string[], kept: candidates };
      const worktrees = listWorktrees(repoRoot);
      if (!worktrees) return { pruned: [] as string[], kept: candidates };

      const verified = new Map<
        string,
        {
          launchDir: string;
          gitDir: string;
          generation: string;
          dirDev: string;
          dirIno: string;
          receiptName: string;
          receiptDev: number;
          receiptIno: number;
        }
      >();
      const ownedLaunchPaths = new Set<string>();
      for (const commit of candidates) {
        const info = verifyOwnedLaunchWorktree(
          commit,
          launchRoot,
          ownersRoot,
          common,
          worktrees,
        );
        if (info) {
          verified.set(commit, info);
          ownedLaunchPaths.add(info.launchDir);
        }
      }
      if (!verified.size) return { pruned: [] as string[], kept: candidates };

      const keep = referencedCommits(
        repoRoot,
        common,
        worktrees,
        ownedLaunchPaths,
        options.keepCommit,
      );
      if (!keep) return { pruned: [] as string[], kept: candidates };

      const inspectRunning = options.runningProcesses ?? collectRunningUsage;
      const usage = inspectRunning();
      if (!usage) return { pruned: [] as string[], kept: candidates };

      const quarantineRoot = ensurePrivateOwnedSubdir(
        common,
        "agent-native",
        "launch-quarantine",
      );
      if (!quarantineRoot) return { pruned: [] as string[], kept: candidates };

      const pruned: string[] = [];
      const kept: string[] = [];
      for (const commit of candidates) {
        const info = verified.get(commit);
        if (!info || keep.has(commit)) {
          kept.push(commit);
          continue;
        }
        if (pathMatchesProcess(info.launchDir, usage)) {
          kept.push(commit);
          continue;
        }
        const expectedDirIdentity: DirectoryIdentity = {
          dev: info.dirDev,
          ino: info.dirIno,
        };
        if (
          !inspectNoFollowDirectoryHandle(
            launchRoot,
            commit,
            info.launchDir,
            expectedDirIdentity,
          ) ||
          !isCleanOrLauncherArtifacts(
            info.launchDir,
            common,
            ownersRoot,
            info,
            commit,
          )
        ) {
          kept.push(commit);
          continue;
        }

        // Move into a private 0700 quarantine slot before deleting, then revalidate the captured object.
        const slotName = commit + "-" + randomUUID();
        const slot = join(quarantineRoot, slotName);
        mkdirSync(slot, { mode: 0o700 });
        const slotIdentity = inspectNoFollowDirectoryHandle(
          quarantineRoot,
          slotName,
          slot,
        );
        if (!slotIdentity) {
          removeEmptyDir(slot);
          kept.push(commit);
          continue;
        }
        const quarantinedDir = join(slot, commit);
        try {
          git(repoRoot, ["worktree", "move", info.launchDir, quarantinedDir]);
        } catch {
          // coercion-ok: preserve worktree if git refuses to move it (e.g. locked or modified)
          removeEmptyDir(slot);
          kept.push(commit);
          continue;
        }

        const restore = () => {
          try {
            // Never invoke `git worktree move` when launchRoot is redirected or launchDir is
            // not strictly absent (ENOENT): Git treats an existing directory (or symlink to
            // directory) as a parent destination and nests `<dest>/<commit>`.
            if (ownedSubdir(common, "agent-native", "launch") !== launchRoot)
              return;
            if (probeExactEnoent(info.launchDir) !== "enoent") return;
            if (
              !inspectNoFollowDirectoryHandle(
                slot,
                commit,
                quarantinedDir,
                expectedDirIdentity,
              )
            )
              return;
            git(repoRoot, ["worktree", "move", quarantinedDir, info.launchDir]);
          } catch {
            // coercion-ok: keep quarantined copy intact if restore fails
          }
          if (probeExactEnoent(quarantinedDir) === "enoent")
            removeEmptyDir(slot);
        };

        // Revalidate inside per-candidate try/finally while holding O_NOFOLLOW directory descriptors
        // open on POSIX so the captured directory inode cannot be recycled during validation/removal.
        let deleted = false;
        let pinnedQuarantine:
          | { identity: DirectoryIdentity; close: () => void }
          | undefined;
        try {
          pinnedQuarantine = openPinnedNoFollowDirectory(
            slot,
            commit,
            quarantinedDir,
            expectedDirIdentity,
          );
          const recheckUsage = inspectRunning();
          const freshWorktrees = listWorktrees(repoRoot);
          // Exclude only the verified quarantined candidate during final reference collection.
          const freshKeep = freshWorktrees
            ? referencedCommits(
                repoRoot,
                common,
                freshWorktrees,
                new Set([quarantinedDir]),
                options.keepCommit,
              )
            : undefined;
          const quarantinedGitDir = resolveWorktreeGitDir(
            quarantinedDir,
            common,
          );
          const headFile = quarantinedGitDir
            ? ownedRegularFile(quarantinedGitDir, "HEAD")
            : undefined;
          let headMatches = false;
          if (headFile) {
            try {
              headMatches = readFileSync(headFile, "utf8").trim() === commit;
            } catch {
              // coercion-ok: fail closed when quarantined HEAD cannot be read
              headMatches = false;
            }
          }
          const stillValid =
            !!pinnedQuarantine &&
            !!recheckUsage &&
            !!freshKeep &&
            !freshKeep.has(commit) &&
            !pathMatchesProcess(info.launchDir, recheckUsage) &&
            !pathMatchesProcess(quarantinedDir, recheckUsage) &&
            verifyReceiptUnchanged(ownersRoot, info, commit) &&
            quarantinedGitDir === info.gitDir &&
            probePath(join(info.gitDir, "locked")) === "missing" &&
            headMatches &&
            verifyAdminOwnerMarker(
              info.gitDir,
              info.generation,
              commit,
              info.launchDir,
              expectedDirIdentity,
            ) &&
            isCleanOrLauncherArtifacts(
              quarantinedDir,
              common,
              ownersRoot,
              info,
              commit,
            );

          if (!stillValid) continue;

          // Final path-to-inode recheck immediately before invoking git worktree remove.
          const finalStat = lstatSync(quarantinedDir, { bigint: true });
          if (
            finalStat.isSymbolicLink() ||
            String(finalStat.dev) !== expectedDirIdentity.dev ||
            String(finalStat.ino) !== expectedDirIdentity.ino
          )
            continue;

          if (process.platform === "win32") {
            pinnedQuarantine?.close();
            pinnedQuarantine = undefined;
          }
          git(repoRoot, ["worktree", "remove", "--force", quarantinedDir]);
          if (probeExactEnoent(quarantinedDir) === "enoent") {
            deleted = true;
            pruned.push(commit);
            retireOwnedReceipt(
              ownersRoot,
              info.receiptName,
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
              {
                generation: info.generation,
                commit,
                path: info.launchDir,
                gitDir: info.gitDir,
                dirDev: info.dirDev,
                dirIno: info.dirIno,
              },
            );
            retireOwnedArtifactManifest(
              ownersRoot,
              commit + "-" + info.generation + ".artifacts.json",
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
              {
                generation: info.generation,
                commit,
                path: info.launchDir,
              },
            );
            pinnedQuarantine?.close();
            pinnedQuarantine = undefined;
            removeEmptyDir(slot);
          }
        } catch {
          // coercion-ok: restore quarantined worktree on any revalidation or removal exception
        } finally {
          pinnedQuarantine?.close();
          if (!deleted) {
            restore();
            kept.push(commit);
          }
        }
      }
      removeEmptyDir(quarantineRoot);
      return { pruned, kept };
    });
  } catch {
    // coercion-ok: fail closed and never turn an already-committed mod removal into an error
    return { pruned: [] as string[], kept: [] as string[] };
  }
}
