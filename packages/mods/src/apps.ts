import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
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
  let releaseActiveLaunch: (() => void) | undefined;
  const native = app.launch[0] === "an-mod";
  const figcraft = app.id === "figcraft" && app.launch[0] === "cargo";
  if (native || figcraft || state.published || !managed) {
    const prepared = prepareLaunchWorktree(app.root, state.commit);
    cwd = prepared.cwd;
    releaseActiveLaunch = prepared.release;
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
    releaseActiveLaunch?.();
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
}

interface AdminOwnerMarker {
  schemaVersion: 1;
  kind: "launch-worktree";
  generation: string;
  commit: string;
  path: string;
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

const uuidRe = /^[\da-f-]{36}$/;
const adminOwnerFileName = "agent-native-launch-owner";
const pathBefore = /[\s="'`:,]/;
const pathAfter = /[/\\\s="'`:,]/;
const cargoCacheTagSignature = "Signature: 8a477f597d28d172789f06886806bc55";

// Exact launcher-generated artifact directory roots (each requires positive evidence of generator output).
const launcherArtifactRoots = [
  "target",
  "node_modules",
  ".build",
  "out",
  "out-build",
  "zig-out",
  ".zig-cache",
] as const;

const cargoTopEntries = new Set([
  "CACHEDIR.TAG",
  ".rustc_info.json",
  ".cargo-lock",
  "release",
  "debug",
  "My FigCraft.app",
]);

// Narrow allowlist of known PR_SET_DUMPABLE=0 Linux OS/session daemons (never generic /usr/bin/* like node).
const linuxSystemDaemonRe =
  /^(?:\/(?:usr\/)?(?:bin|sbin|lib(?:\/systemd)?|libexec)\/(?:ssh-agent|gpg-agent|systemd|dbus-daemon|dbus-broker|sd-pam|at-spi-bus-launcher|gnome-keyring-daemon|pipewire|wireplumber|pulseaudio)(?:\s|$)|\(sd-pam\)(?:\s|$))/;

function probePath(path: string): "missing" | "present" | "error" {
  try {
    lstatSync(path);
    return "present";
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" || code === "ENOTDIR" ? "missing" : "error";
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
    if (created) {
      const gitDir = resolveWorktreeGitDir(cwd, common);
      check(gitDir, "Launch worktree metadata could not be verified", 3);
      const generation = randomUUID();
      const adminMarker: AdminOwnerMarker = {
        schemaVersion: 1,
        kind: "launch-worktree",
        generation,
        commit,
        path: cwd,
      };
      const receipt: LaunchOwnerReceipt = {
        schemaVersion: 1,
        kind: "launch-worktree",
        generation,
        commit,
        path: cwd,
        gitDir,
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

function collectRunningUsage(): RunningUsage | undefined {
  if (process.platform !== "darwin" && process.platform !== "linux")
    return undefined;
  const psBin = probePath("/bin/ps") === "present" ? "/bin/ps" : "/usr/bin/ps";
  const ps = spawnSync(psBin, ["-eww", "-o", "pid=,uid=,stat=,args="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (ps.error || ps.status !== 0 || !ps.stdout.endsWith("\n"))
    return undefined;
  const currentUid =
    typeof process.getuid === "function" ? process.getuid() : undefined;
  const commands: string[] = [];
  const pidToCmd = new Map<number, string>();
  const sameUserLivePids: number[] = [];
  let seenSelfPs = false;
  for (const raw of ps.stdout.split("\n")) {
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
    pidToCmd.set(pid, cmd);
    if (pid === process.pid) {
      seenSelfPs = true;
      continue;
    }
    commands.push(cmd);
    const zombie = stat.startsWith("Z") || cmd === "<defunct>";
    if (!zombie && currentUid !== undefined && uid === currentUid) {
      sameUserLivePids.push(pid);
    }
  }
  if (!seenSelfPs) return undefined;

  const cwds: string[] = [];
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
    if (lsof.error || lsof.status !== 0 || !lsof.stdout.endsWith("\n"))
      return undefined;
    const lsofPids = new Set<number>();
    let currentPid = -1;
    let currentPidPaths = 0;
    let seenSelfLsof = false;
    for (const line of lsof.stdout.split("\n")) {
      if (!line) continue;
      const tag = line[0];
      const value = line.slice(1);
      if (tag === "p") {
        if (currentPid > 0 && currentPidPaths === 0) return undefined;
        if (!/^\d+$/.test(value)) return undefined;
        currentPid = Number(value);
        if (!Number.isSafeInteger(currentPid) || currentPid <= 0)
          return undefined;
        lsofPids.add(currentPid);
        currentPidPaths = 0;
      } else if (tag === "f") {
        if (currentPid <= 0) return undefined;
      } else if (tag === "n") {
        if (currentPid <= 0 || !value) return undefined;
        currentPidPaths += 1;
        if (currentPid === process.pid) {
          seenSelfLsof = true;
        } else {
          cwds.push(value);
        }
      } else {
        return undefined;
      }
    }
    if (currentPid > 0 && currentPidPaths === 0) return undefined;
    if (!seenSelfLsof) return undefined;
    // Reconcile same-user ps PIDs against lsof: fail closed if any surviving process is uncovered.
    for (const pid of sameUserLivePids) {
      if (lsofPids.has(pid)) continue;
      try {
        process.kill(pid, 0);
        return undefined;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") return undefined;
      }
    }
  } else {
    try {
      // Verify /proc readlink works on our own process before trusting the scan.
      readlinkSync("/proc/self/cwd");
      readlinkSync("/proc/self/exe");
      const seenProcPids = new Set<number>();
      let seenSelfProc = false;
      for (const entry of readdirSync("/proc")) {
        if (!/^\d+$/.test(entry)) continue;
        const pid = Number(entry);
        seenProcPids.add(pid);
        if (pid === process.pid) {
          seenSelfProc = true;
          continue;
        }
        let sameUser = true;
        try {
          const stat = lstatSync("/proc/" + entry);
          if (currentUid !== undefined) sameUser = stat.uid === currentUid;
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code === "ENOENT" || code === "ESRCH") continue;
          return undefined;
        }
        for (const link of ["cwd", "exe"]) {
          try {
            cwds.push(readlinkSync("/proc/" + entry + "/" + link));
          } catch (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (code === "ENOENT" || code === "ESRCH") continue;
            // Another OS user cannot access our 0700 launch folder; same-user EACCES is only
            // tolerated for exact known PR_SET_DUMPABLE=0 OS/session daemons.
            if (code === "EACCES") {
              if (!sameUser) continue;
              const cmd = pidToCmd.get(pid);
              if (cmd && linuxSystemDaemonRe.test(cmd)) continue;
            }
            return undefined;
          }
        }
      }
      if (!seenSelfProc) return undefined;
      for (const pid of sameUserLivePids) {
        if (seenProcPids.has(pid)) continue;
        try {
          process.kill(pid, 0);
          return undefined;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ESRCH")
            return undefined;
        }
      }
    } catch {
      // coercion-ok: fail closed when /proc cannot be inspected completely
      return undefined;
    }
  }
  return { commands, cwds };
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
    admin.path === expectedInitialPath
  );
}

// Recursively scan a directory without following symlinks to ensure no nested .git repo or .env file exists at any depth.
function containsForbiddenArtifactEntry(dir: string): boolean {
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    if (!current) continue;
    let entries: string[];
    try {
      entries = readdirSync(current);
    } catch {
      // coercion-ok: fail closed if an artifact subdirectory cannot be read
      return true;
    }
    for (const name of entries) {
      if (name === ".git" || name === ".env" || name.startsWith(".env."))
        return true;
      const full = join(current, name);
      try {
        const stat = lstatSync(full);
        if (stat.isSymbolicLink()) continue;
        if (stat.isDirectory()) stack.push(full);
      } catch {
        // coercion-ok: fail closed if an entry inside artifact directory cannot be statted
        return true;
      }
    }
  }
  return false;
}

// Require positive evidence that an artifact root was created by Cargo / npm / VS Code / Zig,
// and reject unexpected stray files such as target/notes.txt.
function isVerifiedLauncherArtifactPath(worktreeDir: string, rel: string) {
  const normalized = rel.endsWith("/") ? rel.slice(0, -1) : rel;
  const parts = normalized.split("/");
  const root = parts[0];
  const second = parts[1];
  if (
    !root ||
    parts.some((p) => p === ".git" || p === ".env" || p.startsWith(".env."))
  )
    return false;
  if (root === "target") {
    const tag = ownedRegularFile(worktreeDir, "target", "CACHEDIR.TAG");
    if (!tag) return false;
    try {
      if (!readFileSync(tag, "utf8").startsWith(cargoCacheTagSignature))
        return false;
    } catch {
      // coercion-ok: fail closed when Cargo CACHEDIR.TAG cannot be read
      return false;
    }
    if (second && !cargoTopEntries.has(second)) return false;
    // Also reject any stray top-level entry directly inside target/ even when git summarizes target/.
    try {
      for (const entry of readdirSync(join(worktreeDir, "target"))) {
        if (!cargoTopEntries.has(entry)) return false;
      }
    } catch {
      // coercion-ok: fail closed when target/ cannot be enumerated
      return false;
    }
    return true;
  }
  if (root === "node_modules") {
    const markers = [
      ".package-lock.json",
      ".modules.yaml",
      ".yarn-integrity",
      ".pnpm",
    ];
    return markers.some(
      (m) => probePath(join(worktreeDir, "node_modules", m)) === "present",
    );
  }
  if (root === ".build") {
    if (second && second !== "electron") return false;
    return !!ownedSubdir(worktreeDir, ".build", "electron");
  }
  if (root === "out" || root === "out-build") {
    return !!ownedRegularFile(worktreeDir, "out", "main.js");
  }
  if (root === "zig-out") {
    return !!ownedSubdir(worktreeDir, "zig-out", "bin");
  }
  if (root === ".zig-cache") {
    return !!ownedSubdir(worktreeDir, ".zig-cache", "h");
  }
  return false;
}

function isCleanOrLauncherArtifacts(worktreeDir: string, common: string) {
  try {
    // Reject any tracked file hidden from git status via assume-unchanged (lowercase) or skip-worktree ('S').
    const indexFlags = git(worktreeDir, ["ls-files", "-v", "-z"]);
    if (indexFlags) {
      for (const entry of indexFlags.split("\0")) {
        if (!entry) continue;
        if (!entry.startsWith("H ")) return false;
      }
    }

    // Reject any nested git repository or .env file at any depth inside allowed artifact directories.
    for (const root of launcherArtifactRoots) {
      const rootDir = join(worktreeDir, root);
      const rootProbe = probePath(rootDir);
      if (rootProbe === "error") return false;
      if (rootProbe === "present") {
        const stat = lstatSync(rootDir);
        if (stat.isSymbolicLink()) return false;
        if (stat.isDirectory() && containsForbiddenArtifactEntry(rootDir))
          return false;
      }
    }

    const full = git(worktreeDir, [
      "status",
      "--porcelain=v1",
      "-z",
      "--ignored=matching",
      "--untracked-files=all",
    ]);
    if (!full) return true;
    const records = full.split("\0");
    for (let i = 0; i < records.length; i += 1) {
      const entry = records[i];
      if (!entry) continue;
      if (entry.length < 4 || entry[2] !== " ") return false;
      const xy = entry.slice(0, 2);
      const rel = entry.slice(3);
      if (xy === "??" || xy === "!!") {
        if (!isVerifiedLauncherArtifactPath(worktreeDir, rel)) return false;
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
    typeof receipt.gitDir !== "string"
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
  if (!verifyAdminOwnerMarker(gitDir, receipt.generation, commit, launchDir))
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
    receipt.gitDir === info.gitDir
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

function verifyNoFollowDirectoryHandle(
  parentDir: string,
  childName: string,
  expectedPath: string,
) {
  const uid =
    typeof process.getuid === "function" ? process.getuid() : undefined;
  let parentFd: number | undefined;
  let dirFd: number | undefined;
  try {
    parentFd = openSync(
      parentDir,
      constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
    );
    const parentFdStat = fstatSync(parentFd);
    const parentPathStat = lstatSync(parentDir);
    if (
      parentPathStat.isSymbolicLink() ||
      parentFdStat.dev !== parentPathStat.dev ||
      parentFdStat.ino !== parentPathStat.ino ||
      (uid !== undefined && parentFdStat.uid !== uid) ||
      (parentFdStat.mode & 0o002) !== 0
    )
      return false;

    dirFd = openSync(
      expectedPath,
      constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
    );
    const dirFdStat = fstatSync(dirFd);
    const dirPathStat = lstatSync(expectedPath);
    if (
      dirPathStat.isSymbolicLink() ||
      dirFdStat.dev !== dirPathStat.dev ||
      dirFdStat.ino !== dirPathStat.ino ||
      (uid !== undefined && dirFdStat.uid !== uid) ||
      (dirFdStat.mode & 0o002) !== 0
    )
      return false;

    return ownedSubdir(parentDir, childName) === expectedPath;
  } catch {
    // coercion-ok: fail closed if no-follow handle verification fails
    return false;
  } finally {
    for (const fd of [dirFd, parentFd]) {
      if (fd !== undefined) {
        try {
          closeSync(fd);
        } catch {
          // coercion-ok: ignore close failure after verification
        }
      }
    }
  }
}

function retireOwnedReceipt(
  ownersRoot: string,
  receiptName: string,
  quarantineSlot: string,
  expected: {
    generation: string;
    commit: string;
    path: string;
    gitDir: string;
  },
) {
  const receiptFile = ownedRegularFile(ownersRoot, receiptName);
  if (!receiptFile) return;
  const staged = join(quarantineSlot, "receipt.json");
  try {
    renameSync(receiptFile, staged);
  } catch {
    // coercion-ok: leave receipt untouched if atomic move into quarantine slot fails
    return;
  }
  let parsed: Partial<LaunchOwnerReceipt> | undefined;
  try {
    parsed = json(staged);
  } catch {
    // coercion-ok: restore unparseable receipt rather than deleting unknown contents
  }
  if (
    parsed &&
    parsed.schemaVersion === 1 &&
    parsed.kind === "launch-worktree" &&
    parsed.generation === expected.generation &&
    parsed.commit === expected.commit &&
    parsed.path === expected.path &&
    parsed.gitDir === expected.gitDir
  ) {
    try {
      unlinkSync(staged);
    } catch {
      // coercion-ok: receipt unlink failure is non-fatal
    }
    return;
  }
  // Restore exclusively without overwriting a replacement receipt at receiptFile.
  try {
    linkSync(staged, receiptFile);
    unlinkSync(staged);
  } catch {
    // coercion-ok: if replacement exists (EEXIST), never overwrite it
  }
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
        if (
          !verifyNoFollowDirectoryHandle(launchRoot, commit, info.launchDir) ||
          !isCleanOrLauncherArtifacts(info.launchDir, common)
        ) {
          kept.push(commit);
          continue;
        }

        // Move into a private 0700 quarantine slot before deleting, then revalidate the captured object.
        const slot = join(quarantineRoot, commit + "-" + randomUUID());
        mkdirSync(slot, { mode: 0o700 });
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
            git(repoRoot, ["worktree", "move", quarantinedDir, info.launchDir]);
          } catch {
            // coercion-ok: best-effort restore if quarantine revalidation fails
          }
          removeEmptyDir(slot);
        };

        // Revalidate running processes, live references, receipt file identity, git metadata, and working tree.
        const recheckUsage = inspectRunning();
        const freshWorktrees = listWorktrees(repoRoot);
        const freshKeep = freshWorktrees
          ? referencedCommits(
              repoRoot,
              common,
              freshWorktrees,
              new Set([...ownedLaunchPaths, quarantinedDir]),
              options.keepCommit,
            )
          : undefined;
        const quarantinedGitDir = resolveWorktreeGitDir(quarantinedDir, common);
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
          !!recheckUsage &&
          !!freshKeep &&
          !freshKeep.has(commit) &&
          !pathMatchesProcess(info.launchDir, recheckUsage) &&
          !pathMatchesProcess(quarantinedDir, recheckUsage) &&
          verifyNoFollowDirectoryHandle(slot, commit, quarantinedDir) &&
          verifyReceiptUnchanged(ownersRoot, info, commit) &&
          quarantinedGitDir === info.gitDir &&
          probePath(join(info.gitDir, "locked")) === "missing" &&
          headMatches &&
          verifyAdminOwnerMarker(
            info.gitDir,
            info.generation,
            commit,
            info.launchDir,
          ) &&
          isCleanOrLauncherArtifacts(quarantinedDir, common);

        if (!stillValid) {
          restore();
          kept.push(commit);
          continue;
        }

        try {
          git(repoRoot, ["worktree", "remove", "--force", quarantinedDir]);
        } catch {
          // coercion-ok: preserve the quarantined worktree on any git removal failure
          restore();
          kept.push(commit);
          continue;
        }

        if (probePath(quarantinedDir) === "missing") {
          retireOwnedReceipt(ownersRoot, info.receiptName, slot, {
            generation: info.generation,
            commit,
            path: info.launchDir,
            gitDir: info.gitDir,
          });
          removeEmptyDir(slot);
          pruned.push(commit);
        } else {
          restore();
          kept.push(commit);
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
