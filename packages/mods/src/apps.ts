import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  closeSync,
  constants,
  cpSync,
  existsSync,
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
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { type App, type Catalog, payload } from "./catalog.ts";
import { desktopApps } from "./desktop.ts";
import {
  type CargoBuildResult,
  type CargoReportedTarget,
  figCraftLaunch,
  isExpectedFigCraftBranding,
} from "./figcraft.ts";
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

function parseCargoPackageName(packageId: unknown): string | undefined {
  if (typeof packageId !== "string" || !packageId) return undefined;
  const hashIdx = packageId.indexOf("#");
  if (hashIdx !== -1) {
    const fragment = packageId.slice(hashIdx + 1);
    const atIdx = fragment.indexOf("@");
    if (atIdx > 0) {
      const name = fragment.slice(0, atIdx);
      return cargoProfileNameRe.test(name) ? name : undefined;
    }
    const beforeHash = packageId.slice(0, hashIdx);
    const lastSeg = beforeHash.split("/").at(-1) ?? "";
    return lastSeg && cargoProfileNameRe.test(lastSeg) ? lastSeg : undefined;
  }
  const firstToken = packageId.split(/\s+/)[0] ?? "";
  return firstToken && cargoProfileNameRe.test(firstToken)
    ? firstToken
    : undefined;
}

export function parseCargoBuildMessages(
  stdout: string,
  executableTargetName?: string,
) {
  let executable: string | undefined;
  const reportedFiles: string[] = [];
  const buildScriptOutDirs: string[] = [];
  const reportedTargets: CargoReportedTarget[] = [];
  for (const line of stdout.trimEnd().split("\n")) {
    if (!line) continue;
    let msg: {
      reason?: unknown;
      package_id?: unknown;
      filenames?: unknown;
      executable?: unknown;
      out_dir?: unknown;
      target?: { name?: unknown; kind?: unknown };
    };
    try {
      msg = JSON.parse(line) as typeof msg;
    } catch {
      // coercion-ok: skip non-JSON lines if Cargo emits plain status output
      continue;
    }
    if (msg.reason === "compiler-artifact") {
      const msgFiles: string[] = [];
      if (Array.isArray(msg.filenames)) {
        for (const f of msg.filenames) {
          if (typeof f === "string" && isAbsolute(f)) {
            reportedFiles.push(f);
            msgFiles.push(f);
          }
        }
      }
      if (typeof msg.executable === "string" && isAbsolute(msg.executable)) {
        reportedFiles.push(msg.executable);
        msgFiles.push(msg.executable);
        if (
          executableTargetName &&
          msg.target?.name === executableTargetName &&
          Array.isArray(msg.target.kind) &&
          msg.target.kind.includes("bin")
        ) {
          executable = msg.executable;
        }
      }
      const pkgName = parseCargoPackageName(msg.package_id);
      const tgtName =
        typeof msg.target?.name === "string" ? msg.target.name : undefined;
      const kinds = Array.isArray(msg.target?.kind)
        ? msg.target.kind.filter((k): k is string => typeof k === "string")
        : [];
      if (pkgName && tgtName && msgFiles.length) {
        reportedTargets.push({
          packageName: pkgName,
          targetName: tgtName,
          kinds,
          files: msgFiles,
        });
      }
    } else if (
      msg.reason === "build-script-executed" &&
      typeof msg.out_dir === "string" &&
      isAbsolute(msg.out_dir)
    ) {
      buildScriptOutDirs.push(msg.out_dir);
    }
  }
  return { executable, reportedFiles, buildScriptOutDirs, reportedTargets };
}

// Cargo checks its cache on repeat launches. Wait for the actual binary rather
// than counting a still-running compiler as a successful background launch.
function buildCargo(
  app: Installed,
  cwd: string,
  env: NodeJS.ProcessEnv,
): CargoBuildResult {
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
  const { executable, reportedFiles, buildScriptOutDirs, reportedTargets } =
    parseCargoBuildMessages(build.stdout, app.id);
  check(executable, "Cargo did not report a " + name + " executable.", 1);
  return { executable, reportedFiles, buildScriptOutDirs, reportedTargets };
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
    let artifactProvenance: BuildArtifactProvenance = { kind: "none" };
    let launch: string[];
    if (native) {
      launch = nativeLaunch(app.id, cwd, rootOf(app.root).common, env);
    } else if (figcraft) {
      const built = figCraftLaunch(cwd, rootOf(app.root).common, env, cargo);
      artifactProvenance = {
        kind: "cargo",
        reportedFiles: built.reportedFiles,
        ...(built.bundleFiles ? { bundleFiles: built.bundleFiles } : {}),
        buildScriptOutDirs: built.buildScriptOutDirs,
        ...(built.reportedTargets
          ? { reportedTargets: built.reportedTargets }
          : {}),
      };
      launch = [built.executable];
    } else if (app.launch[0] === "cargo") {
      const built = cargo();
      artifactProvenance = {
        kind: "cargo",
        reportedFiles: built.reportedFiles,
        buildScriptOutDirs: built.buildScriptOutDirs,
        ...(built.reportedTargets
          ? { reportedTargets: built.reportedTargets }
          : {}),
      };
      launch = [built.executable];
    } else if (app.id === "t3" && app.launch[2] === "dev") {
      launch = [...app.launch, "--browser"];
    } else {
      launch = app.launch;
    }
    if (preparedLaunch) {
      preparedLaunch.recordArtifacts(artifactProvenance);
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

export type BuildArtifactProvenance =
  | { kind: "none" }
  | {
      kind: "cargo";
      reportedFiles: string[];
      bundleFiles?: string[];
      buildScriptOutDirs: string[];
      reportedTargets?: CargoReportedTarget[];
    };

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
  dotGitIdentity: [string, string];
  adminDirDev: string;
  adminDirIno: string;
  adminOwnerMarkerIdentity: [string, string];
  adminCommondir: string;
  adminOrigHead: string | null;
  adminLogsHeadSha256: string | null;
  trackedDirs: Record<string, [string, string]>;
  trackedFiles: Record<string, [string, string]>;
  adminSubdirs: Record<string, [string, string]>;
  adminFiles: Record<string, [string, string]>;
  artifactManifest: [string, string, string] | null;
}

interface AdminOwnerMarker {
  schemaVersion: 1;
  kind: "launch-worktree";
  generation: string;
  commit: string;
  path: string;
  dirDev: string;
  dirIno: string;
  dotGitIdentity: [string, string];
  adminDirDev: string;
  adminDirIno: string;
  adminCommondir: string;
  adminOrigHead: string | null;
  adminLogsHeadSha256: string | null;
  trackedDirs: Record<string, [string, string]>;
  trackedFiles: Record<string, [string, string]>;
  adminSubdirs: Record<string, [string, string]>;
  adminFiles: Record<string, [string, string]>;
  artifactManifest: [string, string, string] | null;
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
  gitDir: string;
  head: string;
  bare: boolean;
  detached: boolean;
  locked: boolean;
  prunable: boolean;
}

export interface VerifiedDeletionFile {
  parentParentDir: string;
  parentName: string;
  parentDir: string;
  parentIdentity: DirectoryIdentity;
  name: string;
  fileIdentity: {
    dev: bigint;
    ino: bigint;
    size: bigint;
    mtimeNs: bigint;
    ctimeNs: bigint;
    mode: bigint;
    expectedNlink: bigint;
  };
  isSymlink: boolean;
}

export interface VerifiedDeletionDir {
  parentParentDir: string;
  parentName: string;
  parentDir: string;
  parentIdentity: DirectoryIdentity;
  name: string;
  dirPath: string;
  dirIdentity: DirectoryIdentity;
}

export type ManifestSnapshot =
  | { present: false }
  | { present: true; dev: bigint; ino: bigint; sha256: string };

export interface VerifiedDeletionPlan {
  files: VerifiedDeletionFile[];
  dirs: VerifiedDeletionDir[];
  manifestSnapshot?: ManifestSnapshot;
}

interface LaunchArtifactManifest {
  schemaVersion: 1;
  kind: "launch-artifacts";
  generation: string;
  commit: string;
  path: string;
  files: Record<string, [string, string, string, string, string]>;
  symlinks: Record<string, [string, string, string]>;
  dirs: Record<string, [string, string]>;
}

interface DirectoryIdentity {
  dev: string;
  ino: string;
}

const uuidRe =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const decimalIntRe = /^\d+$/;
const sha256HexRe = /^[0-9a-f]{64}$/;
const adminOwnerFileName = "agent-native-launch-owner";
const pathBefore = /[\s="'`:,]/;
const pathAfter = /[/\\\s="'`:,]/;

const launchArtifactManifestKeys = new Set([
  "schemaVersion",
  "kind",
  "generation",
  "commit",
  "path",
  "files",
  "symlinks",
  "dirs",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function isValidTargetManifestPath(rel: unknown, allowTargetRoot: boolean) {
  if (typeof rel !== "string" || !rel) return false;
  if (allowTargetRoot && rel === "target") return true;
  if (!rel.startsWith("target/")) return false;
  if (rel.includes("\\") || rel.includes("\0") || rel.endsWith("/"))
    return false;
  const segments = rel.split("/");
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || isForbiddenArtifactName(seg))
      return false;
  }
  return true;
}

function isStructurallyAllowedArtifactFilePath(rel: string) {
  if (!isValidTargetManifestPath(rel, false)) return false;
  if (
    rel === "target/CACHEDIR.TAG" ||
    rel === "target/.rustc_info.json" ||
    rel === "target/.cargo-lock"
  )
    return true;
  const parts = rel.split("/");
  const tail = parts.slice(1);
  // macOS launcher app bundle under target/<AppName>.app/Contents/(Info.plist|MacOS/<AppName>)
  if (
    tail.length === 3 &&
    tail[0]?.endsWith(".app") &&
    tail[1] === "Contents" &&
    tail[2] === "Info.plist"
  )
    return true;
  if (
    tail.length === 4 &&
    tail[0]?.endsWith(".app") &&
    tail[1] === "Contents" &&
    tail[2] === "MacOS" &&
    tail[3] === tail[0].slice(0, -4)
  )
    return true;
  // Require at least target/<profile>/<entry> — never arbitrary files directly under target/.
  if (tail.length < 2) return false;
  const seg0 = tail[0] ?? "";
  if (!cargoProfileNameRe.test(seg0)) return false;
  if (tail.length === 2) {
    const file = tail[1] ?? "";
    return (
      file === ".cargo-lock" ||
      file === ".cargo-artifact-lock" ||
      file === ".cargo-build-lock" ||
      !file.startsWith(".")
    );
  }
  const seg1 = tail[1] ?? "";
  if (cargoStandardProfileSubdirs.has(seg1)) return true;
  if (seg1.endsWith(".dSYM") && tail[2] === "Contents") return true;
  // Optional <triple>/<profile>/...
  if (cargoProfileNameRe.test(seg1) && tail.length >= 3) {
    const seg2 = tail[2] ?? "";
    if (tail.length === 3) {
      return (
        seg2 === ".cargo-lock" ||
        seg2 === ".cargo-artifact-lock" ||
        seg2 === ".cargo-build-lock" ||
        !seg2.startsWith(".")
      );
    }
    if (cargoStandardProfileSubdirs.has(seg2)) return true;
    if (seg2.endsWith(".dSYM") && tail[3] === "Contents") return true;
  }
  return false;
}

function isStrictLaunchArtifactManifest(
  parsed: unknown,
  expected: { generation: string; commit: string; launchDir: string },
): parsed is LaunchArtifactManifest {
  if (!isPlainObject(parsed)) return false;
  const keys = Object.keys(parsed);
  if (
    keys.length !== launchArtifactManifestKeys.size ||
    !keys.every((k) => launchArtifactManifestKeys.has(k))
  )
    return false;
  if (
    parsed.schemaVersion !== 1 ||
    parsed.kind !== "launch-artifacts" ||
    typeof parsed.generation !== "string" ||
    !uuidRe.test(parsed.generation) ||
    parsed.generation !== expected.generation ||
    parsed.commit !== expected.commit ||
    parsed.path !== expected.launchDir
  )
    return false;
  if (
    !isPlainObject(parsed.files) ||
    !isPlainObject(parsed.symlinks) ||
    !isPlainObject(parsed.dirs)
  )
    return false;
  for (const [rel, tuple] of Object.entries(parsed.files)) {
    if (!isStructurallyAllowedArtifactFilePath(rel)) return false;
    if (!Array.isArray(tuple) || tuple.length !== 5) return false;
    const [dev, ino, size, mtimeNs, sha256] = tuple as unknown[];
    if (
      typeof dev !== "string" ||
      !decimalIntRe.test(dev) ||
      typeof ino !== "string" ||
      !decimalIntRe.test(ino) ||
      typeof size !== "string" ||
      !decimalIntRe.test(size) ||
      typeof mtimeNs !== "string" ||
      !decimalIntRe.test(mtimeNs) ||
      typeof sha256 !== "string" ||
      !sha256HexRe.test(sha256)
    )
      return false;
  }
  for (const [rel, tuple] of Object.entries(parsed.symlinks)) {
    if (!isValidTargetManifestPath(rel, false)) return false;
    if (!Array.isArray(tuple) || tuple.length !== 3) return false;
    const [dev, ino, rawTarget] = tuple as unknown[];
    if (
      typeof dev !== "string" ||
      !decimalIntRe.test(dev) ||
      typeof ino !== "string" ||
      !decimalIntRe.test(ino) ||
      typeof rawTarget !== "string" ||
      !rawTarget ||
      isAbsolute(rawTarget)
    )
      return false;
  }
  for (const [dirRel, tuple] of Object.entries(parsed.dirs)) {
    if (!isValidTargetManifestPath(dirRel, true)) return false;
    if (!Array.isArray(tuple) || tuple.length !== 2) return false;
    const [dev, ino] = tuple as unknown[];
    if (
      typeof dev !== "string" ||
      !decimalIntRe.test(dev) ||
      typeof ino !== "string" ||
      !decimalIntRe.test(ino)
    )
      return false;
  }
  return true;
}

function isValidRelativeDirPath(rel: unknown) {
  if (typeof rel !== "string" || !rel) return false;
  if (
    rel.startsWith("/") ||
    rel.endsWith("/") ||
    rel.includes("\\") ||
    rel.includes("\0")
  )
    return false;
  for (const seg of rel.split("/")) {
    if (!seg || seg === "." || seg === ".." || isForbiddenArtifactName(seg))
      return false;
  }
  return true;
}

function isValidAdminSubdirKey(key: unknown) {
  if (typeof key !== "string") return false;
  if (key === "logs" || key === "refs") return true;
  if (key.startsWith("refs/")) {
    const sub = key.slice("refs/".length);
    return allowedWorktreeRefsSubdirs.has(sub);
  }
  return false;
}

const trackedAdminFileKeys = new Set([
  "HEAD",
  "ORIG_HEAD",
  "commondir",
  "gitdir",
  "index",
  "logs/HEAD",
]);

function isValidAdminFileKey(key: unknown) {
  return typeof key === "string" && trackedAdminFileKeys.has(key);
}

function isValidIdentityTuple(value: unknown): value is [string, string] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [dev, ino] = value as unknown[];
  return (
    typeof dev === "string" &&
    decimalIntRe.test(dev) &&
    typeof ino === "string" &&
    decimalIntRe.test(ino)
  );
}

function identityTuplesEqual(a: [string, string], b: [string, string]) {
  return a[0] === b[0] && a[1] === b[1];
}

function isValidArtifactManifestBinding(
  value: unknown,
): value is [string, string, string] | null {
  if (value === null) return true;
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    typeof value[0] === "string" &&
    decimalIntRe.test(value[0]) &&
    typeof value[1] === "string" &&
    decimalIntRe.test(value[1]) &&
    typeof value[2] === "string" &&
    sha256HexRe.test(value[2])
  );
}

function artifactManifestBindingsEqual(
  a: [string, string, string] | null,
  b: [string, string, string] | null,
) {
  if (a === null || b === null) return a === b;
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function isValidDirIdentityMap(
  value: unknown,
  isAllowedKey: (key: string) => boolean,
): value is Record<string, [string, string]> {
  if (!isPlainObject(value)) return false;
  for (const [k, tuple] of Object.entries(value)) {
    if (!isAllowedKey(k)) return false;
    if (!isValidIdentityTuple(tuple)) return false;
  }
  return true;
}

function dirIdentityMapsEqual(
  a: Record<string, [string, string]>,
  b: Record<string, [string, string]>,
) {
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  for (const k of keysA) {
    if (!Object.hasOwn(b, k)) return false;
    const ta = a[k];
    const tb = b[k];
    if (!ta || !tb || ta[0] !== tb[0] || ta[1] !== tb[1]) return false;
  }
  return true;
}

const adminOwnerMarkerKeys = new Set([
  "schemaVersion",
  "kind",
  "generation",
  "commit",
  "path",
  "dirDev",
  "dirIno",
  "dotGitIdentity",
  "adminDirDev",
  "adminDirIno",
  "adminCommondir",
  "adminOrigHead",
  "adminLogsHeadSha256",
  "trackedDirs",
  "trackedFiles",
  "adminSubdirs",
  "adminFiles",
  "artifactManifest",
]);

const launchOwnerReceiptKeys = new Set([
  "schemaVersion",
  "kind",
  "generation",
  "commit",
  "path",
  "gitDir",
  "dirDev",
  "dirIno",
  "dotGitIdentity",
  "adminDirDev",
  "adminDirIno",
  "adminOwnerMarkerIdentity",
  "adminCommondir",
  "adminOrigHead",
  "adminLogsHeadSha256",
  "trackedDirs",
  "trackedFiles",
  "adminSubdirs",
  "adminFiles",
  "artifactManifest",
]);

function isStrictLaunchOwnerReceipt(
  receipt: Partial<LaunchOwnerReceipt>,
  expectedCommit: string,
  expectedPath: string,
  common: string,
): receipt is LaunchOwnerReceipt {
  if (!isPlainObject(receipt)) return false;
  const keys = Object.keys(receipt);
  if (
    keys.length !== launchOwnerReceiptKeys.size ||
    !keys.every((k) => launchOwnerReceiptKeys.has(k))
  )
    return false;
  if (
    receipt.schemaVersion !== 1 ||
    receipt.kind !== "launch-worktree" ||
    typeof receipt.generation !== "string" ||
    !uuidRe.test(receipt.generation) ||
    receipt.commit !== expectedCommit ||
    receipt.path !== expectedPath ||
    typeof receipt.gitDir !== "string" ||
    typeof receipt.dirDev !== "string" ||
    !decimalIntRe.test(receipt.dirDev) ||
    typeof receipt.dirIno !== "string" ||
    !decimalIntRe.test(receipt.dirIno) ||
    !isValidIdentityTuple(receipt.dotGitIdentity) ||
    typeof receipt.adminDirDev !== "string" ||
    !decimalIntRe.test(receipt.adminDirDev) ||
    typeof receipt.adminDirIno !== "string" ||
    !decimalIntRe.test(receipt.adminDirIno) ||
    !isValidIdentityTuple(receipt.adminOwnerMarkerIdentity) ||
    typeof receipt.adminCommondir !== "string" ||
    !receipt.adminCommondir ||
    (receipt.adminOrigHead !== null &&
      receipt.adminOrigHead !== expectedCommit) ||
    (receipt.adminLogsHeadSha256 !== null &&
      (typeof receipt.adminLogsHeadSha256 !== "string" ||
        !/^[0-9a-f]{64}$/.test(receipt.adminLogsHeadSha256))) ||
    !isValidDirIdentityMap(receipt.trackedDirs, isValidRelativeDirPath) ||
    !isValidDirIdentityMap(receipt.trackedFiles, isValidRelativeDirPath) ||
    !isValidDirIdentityMap(receipt.adminSubdirs, isValidAdminSubdirKey) ||
    !isValidDirIdentityMap(receipt.adminFiles, isValidAdminFileKey) ||
    !Object.hasOwn(receipt.adminFiles, "gitdir") ||
    !isValidArtifactManifestBinding(receipt.artifactManifest)
  )
    return false;
  const worktreesPrefix = join(common, "worktrees") + sep;
  if (!receipt.gitDir.startsWith(worktreesPrefix)) return false;
  const adminSeg = receipt.gitDir.slice(worktreesPrefix.length);
  return (
    adminSeg.length > 0 &&
    adminSeg !== "." &&
    adminSeg !== ".." &&
    !adminSeg.includes(sep)
  );
}

// Cargo artifact structure patterns used together with Cargo JSON provenance reports.
const cargoProfileNameRe = /^[a-zA-Z0-9_-]+$/;
const cargoHashedPkgRe = /^[a-zA-Z0-9_-]+-[0-9a-f]{16}$/;
const cargoFingerprintTargetFileRe =
  /^(?:dep-|output-)?(lib|bin|test|example|bench)-([a-zA-Z0-9_-]+)(?:\.json)?$/;
const cargoFingerprintBuildScriptFiles = new Set([
  "build-script-build-script-build",
  "build-script-build-script-build.json",
  "dep-build-script-build-script-build",
  "output-build-script-build-script-build",
  "run-build-script-build-script-build",
  "run-build-script-build-script-build.json",
  "output-build-script-build",
  "root-build-script-build",
]);
const cargoProfileLockFiles = new Set([
  ".cargo-lock",
  ".cargo-artifact-lock",
  ".cargo-build-lock",
]);
const cargoUnitHashRe = /^[0-9a-f]{16}$/;
const cargoDepInfoTargetExtRe =
  /^(?:\.(?:rlib|rmeta|d|o|a|dylib|so|dll|lib|pdb|exp|exe|rcgu\.o)|\.[a-z0-9]+\.rcgu\.o)$/;
const cargoArArchiveMagic = Buffer.from("!<arch>\n", "ascii");
const cargoWindowsPdbMagic = Buffer.from(
  "Microsoft C/C++ MSF 7.00\r\n\x1aDS\0\0\0",
  "binary",
);
const cargoEncodedDepInfoMagic = Buffer.from([0x01, 0x00, 0x00, 0x00, 0xff]);
const cargoBuildScriptMetaFiles = new Set([
  "invoked.timestamp",
  "output",
  "stdout",
  "root-output",
  "stderr",
]);
const cargoIncrementalSessionRe = /^s-\d+-[a-z0-9]+(?:-working)?$/;
const cargoIncrementalSessionFileRe =
  /^(?:dep-graph\.bin|query-cache\.bin|work-products\.bin|[a-zA-Z0-9_.-]+\.rcgu\.o)$/;
const cargoIncrementalLockRe = /^s-\d+-[a-z0-9]+\.lock$/;
const cargoStandardProfileSubdirs = new Set([
  "deps",
  "build",
  "examples",
  "incremental",
  ".fingerprint",
]);
const allowedWorktreeAdminFiles = new Set([
  "HEAD",
  "ORIG_HEAD",
  "commondir",
  "gitdir",
  "index",
  adminOwnerFileName,
]);
const allowedWorktreeRefsSubdirs = new Set(["bisect", "rewritten", "worktree"]);

// Safety-critical Git invocation that fails closed on any non-zero status OR stderr warning
// (catching e.g. `git for-each-ref` warning on broken refs while still exiting 0).
function strictGit(
  cwd: string,
  args: string[],
  options: { trim?: boolean } = {},
): string | undefined {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const name of [
    "GIT_DIR",
    "GIT_INDEX_FILE",
    "GIT_WORK_TREE",
    "GIT_COMMON_DIR",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  ])
    delete env[name];
  env.GIT_TERMINAL_PROMPT = "0";
  env.LC_ALL = "C";
  env.GIT_OPTIONAL_LOCKS = "0";
  try {
    const result = spawnSync("git", args, {
      cwd,
      env,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    if (result.error || result.status !== 0 || result.stderr.trim().length > 0)
      return undefined;
    return options.trim === false ? result.stdout : result.stdout.trimEnd();
  } catch {
    // coercion-ok: fail closed when safety-critical git command cannot be executed
    return undefined;
  }
}

function sha256RegularFile(filePath: string): string | undefined {
  let fd: number | undefined;
  try {
    fd = openSync(filePath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(filePath, { bigint: true });
    if (
      pathStat.isSymbolicLink() ||
      !fdStat.isFile() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return undefined;
    return createHash("sha256").update(readFileSync(fd)).digest("hex");
  } catch {
    // coercion-ok: fail closed when file cannot be hashed safely
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after sha256 read
      }
    }
  }
}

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
    const state = probeExactEnoent(next);
    if (state === "error") return undefined;
    const createdDir = state === "enoent";
    if (createdDir) {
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
      // Never mutate directory permissions post-creation; validate restrictive mode and fail closed.
      if (
        (fdStat.mode & 0o002) !== 0 ||
        (createdDir && (fdStat.mode & 0o077) !== 0)
      )
        return undefined;
    } catch {
      // coercion-ok: fail closed if no-follow descriptor validation fails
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
    const agentNativeDir = ownedSubdir(common, "agent-native");
    const activeIdentity =
      agentNativeDir && activeRoot
        ? inspectNoFollowDirectoryHandle(
            agentNativeDir,
            "launch-active",
            activeRoot,
          )
        : undefined;
    check(
      launchRoot &&
        ownersRoot &&
        activeRoot &&
        agentNativeDir &&
        activeIdentity,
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
    let adminMeta:
      | {
          dotGitIdentity: [string, string];
          adminDirDev: string;
          adminDirIno: string;
          adminCommondir: string;
          adminOrigHead: string | null;
          adminLogsHeadSha256: string | null;
          trackedDirs: Record<string, [string, string]>;
          trackedFiles: Record<string, [string, string]>;
          adminSubdirs: Record<string, [string, string]>;
          adminFiles: Record<string, [string, string]>;
        }
      | undefined;
    let recorded = false;
    if (created) {
      check(dirIdentity, "Launch directory identity could not be verified", 3);
      gitDir = resolveWorktreeGitDir(cwd, common);
      check(gitDir, "Launch worktree metadata could not be verified", 3);
      const dotGitPath = ownedRegularFile(cwd, ".git");
      check(dotGitPath, "Launch worktree .git file could not be verified", 3);
      const dotGitStat = lstatSync(dotGitPath, { bigint: true });
      check(
        !dotGitStat.isSymbolicLink() &&
          dotGitStat.isFile() &&
          dotGitStat.nlink === 1n,
        "Launch worktree .git identity could not be verified",
        3,
      );
      const dotGitIdentity: [string, string] = [
        String(dotGitStat.dev),
        String(dotGitStat.ino),
      ];
      const worktreesDir = ownedSubdir(common, "worktrees");
      check(
        worktreesDir && gitDir.startsWith(worktreesDir + sep),
        "Launch worktree administrative directory could not be verified",
        3,
      );
      const adminName = gitDir.slice(worktreesDir.length + sep.length);
      const adminDirIdentity =
        adminName && !adminName.includes(sep)
          ? inspectNoFollowDirectoryHandle(worktreesDir, adminName, gitDir)
          : undefined;
      check(
        adminDirIdentity,
        "Launch worktree administrative identity could not be verified",
        3,
      );
      const ownersIdentity = inspectNoFollowDirectoryHandle(
        agentNativeDir,
        "launch-owners",
        ownersRoot,
      );
      check(
        ownersIdentity,
        "Launch owners directory identity could not be verified",
        3,
      );
      const commondirFile = ownedRegularFile(gitDir, "commondir");
      check(
        commondirFile,
        "Launch worktree commondir could not be verified",
        3,
      );
      const adminCommondir = readFileSync(commondirFile, "utf8").trim();
      const origHeadFile = ownedRegularFile(gitDir, "ORIG_HEAD");
      const adminOrigHead = origHeadFile
        ? readFileSync(origHeadFile, "utf8").trim()
        : null;
      check(
        adminOrigHead === null || adminOrigHead === commit,
        "Launch worktree ORIG_HEAD mismatch",
        3,
      );
      const logsHeadFile = ownedRegularFile(gitDir, "logs", "HEAD");
      const adminLogsHeadSha256 = logsHeadFile
        ? (sha256RegularFile(logsHeadFile) ?? null)
        : null;
      check(
        !logsHeadFile || adminLogsHeadSha256 !== null,
        "Launch worktree reflog could not be hashed",
        3,
      );
      const trackedInit = trackedPathIndex(cwd, gitDir);
      check(
        trackedInit,
        "Launch worktree tracked directories could not be enumerated",
        3,
      );
      const trackedDirs: Record<string, [string, string]> = {};
      const sortedTrackedDirs = Array.from(
        trackedInit.trackedAncestorDirs,
      ).sort((a, b) => a.split("/").length - b.split("/").length);
      for (const rel of sortedTrackedDirs) {
        const segs = rel.split("/");
        const name = segs.at(-1);
        check(name, "Invalid tracked directory path", 3);
        const parentAbs =
          segs.length > 1 ? join(cwd, ...segs.slice(0, -1)) : cwd;
        const abs = join(parentAbs, name);
        const id = inspectNoFollowDirectoryHandle(parentAbs, name, abs);
        check(id, "Tracked directory identity could not be verified", 3);
        trackedDirs[rel] = [id.dev, id.ino];
      }
      const trackedFiles: Record<string, [string, string]> = {};
      for (const rel of trackedInit.trackedFiles) {
        const abs = join(cwd, ...rel.split("/"));
        const st = lstatSync(abs, { bigint: true });
        check(
          (st.isFile() || st.isSymbolicLink()) && st.nlink === 1n,
          "Tracked file identity could not be verified",
          3,
        );
        trackedFiles[rel] = [String(st.dev), String(st.ino)];
      }
      const adminSubdirs: Record<string, [string, string]> = {};
      const adminFiles: Record<string, [string, string]> = {};
      const adminEntries = readStrictUtf8Entries(gitDir);
      check(
        adminEntries,
        "Launch worktree administrative entries could not be enumerated",
        3,
      );
      for (const entryName of adminEntries) {
        const entryPath = join(gitDir, entryName);
        const entryStat = lstatSync(entryPath, { bigint: true });
        if (entryStat.isSymbolicLink()) continue;
        if (entryStat.isFile() && trackedAdminFileKeys.has(entryName)) {
          check(
            entryStat.nlink === 1n,
            "Admin file link count could not be verified",
            3,
          );
          adminFiles[entryName] = [
            String(entryStat.dev),
            String(entryStat.ino),
          ];
          continue;
        }
        if (!entryStat.isDirectory()) continue;
        if (entryName === "logs" || entryName === "refs") {
          const id = inspectNoFollowDirectoryHandle(
            gitDir,
            entryName,
            entryPath,
          );
          check(id, "Admin subdirectory identity could not be verified", 3);
          adminSubdirs[entryName] = [id.dev, id.ino];
          if (entryName === "logs") {
            const logHeadPath = ownedRegularFile(entryPath, "HEAD");
            if (logHeadPath) {
              const logStat = lstatSync(logHeadPath, { bigint: true });
              check(
                !logStat.isSymbolicLink() &&
                  logStat.isFile() &&
                  logStat.nlink === 1n,
                "Admin reflog identity could not be verified",
                3,
              );
              adminFiles["logs/HEAD"] = [
                String(logStat.dev),
                String(logStat.ino),
              ];
            }
          }
          if (entryName === "refs") {
            const refSubs = readStrictUtf8Entries(entryPath);
            check(refSubs, "Admin refs entries could not be enumerated", 3);
            for (const refSub of refSubs) {
              if (!allowedWorktreeRefsSubdirs.has(refSub)) continue;
              const subPath = join(entryPath, refSub);
              const subStat = lstatSync(subPath, { bigint: true });
              if (!subStat.isDirectory() || subStat.isSymbolicLink()) continue;
              const subId = inspectNoFollowDirectoryHandle(
                entryPath,
                refSub,
                subPath,
              );
              check(
                subId,
                "Admin refs subdirectory identity could not be verified",
                3,
              );
              adminSubdirs["refs/" + refSub] = [subId.dev, subId.ino];
            }
          }
        }
      }
      generation = randomUUID();
      adminMeta = {
        dotGitIdentity,
        adminDirDev: adminDirIdentity.dev,
        adminDirIno: adminDirIdentity.ino,
        adminCommondir,
        adminOrigHead,
        adminLogsHeadSha256,
        trackedDirs,
        trackedFiles,
        adminSubdirs,
        adminFiles,
      };
      const adminMarker: AdminOwnerMarker = {
        schemaVersion: 1,
        kind: "launch-worktree",
        generation,
        commit,
        path: cwd,
        dirDev: dirIdentity.dev,
        dirIno: dirIdentity.ino,
        ...adminMeta,
        artifactManifest: null,
      };
      const adminPublished = publishExclusiveFile(
        worktreesDir,
        adminName,
        gitDir,
        adminDirIdentity,
        "." + adminOwnerFileName + "." + randomUUID() + ".tmp",
        adminOwnerFileName,
        JSON.stringify(adminMarker, null, 2) + "\n",
      );
      if (adminPublished) {
        const markerFile = ownedRegularFile(gitDir, adminOwnerFileName);
        const markerStat = markerFile
          ? lstatSync(markerFile, { bigint: true })
          : undefined;
        if (
          markerStat &&
          !markerStat.isSymbolicLink() &&
          markerStat.isFile() &&
          markerStat.nlink === 1n
        ) {
          const receipt: LaunchOwnerReceipt = {
            schemaVersion: 1,
            kind: "launch-worktree",
            generation,
            commit,
            path: cwd,
            gitDir,
            dirDev: dirIdentity.dev,
            dirIno: dirIdentity.ino,
            adminOwnerMarkerIdentity: [
              String(markerStat.dev),
              String(markerStat.ino),
            ],
            ...adminMeta,
            artifactManifest: null,
          };
          const receiptName = commit + ".json";
          const receiptJson = JSON.stringify(receipt, null, 2) + "\n";
          const receiptPath = join(ownersRoot, receiptName);
          if (probeExactEnoent(receiptPath) === "enoent") {
            publishExclusiveFile(
              agentNativeDir,
              "launch-owners",
              ownersRoot,
              ownersIdentity,
              "." + commit + "." + randomUUID() + ".receipt.tmp",
              receiptName,
              receiptJson,
            );
          } else {
            // Only replace a preexisting file at launch-owners/<commit>.json if it is a complete,
            // strictly validated single-link stale launcher receipt for this exact (commit, path)
            // with no unknown fields; preserve any unrelated or partial file byte-for-byte.
            const prev = readReceiptWithIdentity(ownersRoot, receiptName);
            if (
              prev &&
              isStrictLaunchOwnerReceipt(prev.receipt, commit, cwd, common) &&
              prev.receipt.generation !== generation
            ) {
              replaceVerifiedSingleLinkFile(
                agentNativeDir,
                "launch-owners",
                ownersRoot,
                ownersIdentity,
                receiptName,
                { dev: prev.dev, ino: prev.ino },
                "." + commit + "." + randomUUID() + ".receipt.tmp",
                receiptJson,
              );
            }
          }
        }
      }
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
    const markerPath = join(activeRoot, markerName);
    const markerBytes = Buffer.from(
      JSON.stringify(marker, null, 2) + "\n",
      "utf8",
    );
    const markerSha256 = createHash("sha256").update(markerBytes).digest("hex");
    let markerFd: number | undefined;
    let markerIdentity: {
      dev: bigint;
      ino: bigint;
      size: bigint;
      mtimeNs: bigint;
      ctimeNs: bigint;
      mode: bigint;
      sha256: string;
    };
    try {
      markerFd = openSync(
        markerPath,
        constants.O_CREAT |
          constants.O_EXCL |
          constants.O_WRONLY |
          constants.O_NOFOLLOW,
        0o600,
      );
      writeFileSync(markerFd, markerBytes);
      const markerStat = fstatSync(markerFd, { bigint: true });
      check(
        markerStat.isFile() &&
          markerStat.nlink === 1n &&
          markerStat.size === BigInt(markerBytes.length),
        "Cannot verify active launch marker",
        3,
      );
      markerIdentity = {
        dev: markerStat.dev,
        ino: markerStat.ino,
        size: markerStat.size,
        mtimeNs: markerStat.mtimeNs,
        ctimeNs: markerStat.ctimeNs,
        mode: markerStat.mode,
        sha256: markerSha256,
      };
    } finally {
      if (markerFd !== undefined) {
        try {
          closeSync(markerFd);
        } catch {
          // coercion-ok: ignore close failure on active-launch marker descriptor
        }
      }
    }
    const createdMarkerIdentity = markerIdentity;
    let released = false;
    return {
      cwd,
      created,
      recordArtifacts(provenance: BuildArtifactProvenance = { kind: "none" }) {
        // Record provenance strictly once on the initial creation build; never adopt files on repeat launches.
        if (
          !created ||
          recorded ||
          !generation ||
          !gitDir ||
          !dirIdentity ||
          !adminMeta
        )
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
          adminMeta,
          provenance,
        );
      },
      release() {
        if (released) return;
        released = true;
        unlinkVerifiedOwnedFile(
          agentNativeDir,
          "launch-active",
          activeRoot,
          activeIdentity,
          markerName,
          createdMarkerIdentity,
          1n,
        );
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
    const validPrev =
      !prev ||
      pathBefore.test(prev) ||
      (at >= 2 && cmd[at - 2] === "-" && /[A-Za-z]/.test(prev));
    if (validPrev && (!next || pathAfter.test(next))) return true;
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
  const seenPids = new Set<number>();
  let seenSelfPs = false;
  for (const raw of stdout.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const match = /^(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);
    if (!match) {
      // A command can contain line breaks. Search its later lines like any other command, but
      // refuse a process row without a command, or text before the first row.
      if (!seenPids.size || /^\d+\s+\d+\s+\S+$/.test(line)) return undefined;
      commands.push(line);
      continue;
    }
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
    // A later line can imitate a row. Never let it stand in for a real process.
    if (seenPids.has(pid) || match[3]?.includes("/")) return undefined;
    seenPids.add(pid);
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

function listWorktrees(
  repoRoot: string,
  common: string,
): WorktreeEntry[] | undefined {
  try {
    // Enumerate administrative registrations under <common>/worktrees directly so unreadable or
    // corrupt entries silently omitted by `git worktree list` still fail closed.
    const adminEntries: {
      gitDir: string;
      wtPath: string;
      canonicalWtPath: string;
      head: string;
      detached: boolean;
      locked: boolean;
    }[] = [];
    const worktreesPath = join(common, "worktrees");
    const wtDirState = probePath(worktreesPath);
    if (wtDirState === "error") return undefined;
    if (wtDirState === "present") {
      const worktreesDir = ownedSubdir(common, "worktrees");
      if (!worktreesDir) return undefined;
      const names = readStrictUtf8Entries(worktreesDir);
      if (!names) return undefined;
      for (const name of names) {
        const adminDir = ownedSubdir(worktreesDir, name);
        if (!adminDir) return undefined;
        const gitdirFile = ownedRegularFile(adminDir, "gitdir");
        if (!gitdirFile) return undefined;
        const rawGitdir = readFileSync(gitdirFile, "utf8").trim();
        if (!rawGitdir) return undefined;
        const resolvedDotGit = resolve(adminDir, rawGitdir);
        if (basename(resolvedDotGit) !== ".git") return undefined;
        const wtPath = dirname(resolvedDotGit);
        let canonicalWtPath = wtPath;
        const wtPathState = probePath(wtPath);
        if (wtPathState === "error") return undefined;
        if (wtPathState === "present") {
          canonicalWtPath = realpathSync(wtPath);
        }
        const headFile = ownedRegularFile(adminDir, "HEAD");
        if (!headFile) return undefined;
        const rawHead = readFileSync(headFile, "utf8").trim();
        let head = "";
        let detached = false;
        if (oid(rawHead)) {
          if (strictGit(repoRoot, ["cat-file", "-t", rawHead]) !== "commit")
            return undefined;
          head = rawHead;
          detached = true;
        } else if (rawHead.startsWith("ref: ")) {
          const refName = rawHead.slice(5).trim();
          if (!refName) return undefined;
          const resolved = strictGit(repoRoot, [
            "rev-parse",
            "--verify",
            "--quiet",
            refName + "^{commit}",
          ]);
          if (!resolved || !oid(resolved)) return undefined;
          head = resolved;
        } else {
          return undefined;
        }
        const lockedState = probePath(join(adminDir, "locked"));
        if (lockedState === "error") return undefined;
        adminEntries.push({
          gitDir: adminDir,
          wtPath,
          canonicalWtPath,
          head,
          detached,
          locked: lockedState === "present",
        });
      }
    }

    const porcelain = strictGit(repoRoot, ["worktree", "list", "--porcelain"]);
    if (porcelain === undefined) return undefined;
    const rawBlocks: {
      path: string;
      canonical: string;
      head: string;
      bare: boolean;
      detached: boolean;
      locked: boolean;
      prunable: boolean;
    }[] = [];
    for (const block of porcelain.split(/\n\n+/)) {
      if (!block.trim()) continue;
      let wtPath = "";
      let wtHead = "";
      let bare = false;
      let detached = false;
      let locked = false;
      let prunable = false;
      for (const line of block.split("\n")) {
        if (!line) continue;
        if (line.startsWith("worktree ")) wtPath = line.slice(9).trim();
        else if (line.startsWith("HEAD ")) wtHead = line.slice(5).trim();
        else if (line.trim() === "bare") bare = true;
        else if (line.trim() === "detached") detached = true;
        else if (line === "locked" || line.startsWith("locked ")) locked = true;
        else if (line === "prunable" || line.startsWith("prunable "))
          prunable = true;
      }
      if (!wtPath) return undefined;
      if (!bare && !oid(wtHead)) return undefined;
      const pState = probePath(wtPath);
      if (pState === "error") return undefined;
      let canonical = wtPath;
      if (pState === "present") {
        canonical = realpathSync(wtPath);
      }
      rawBlocks.push({
        path: wtPath,
        canonical,
        head: wtHead,
        bare,
        detached,
        locked,
        prunable,
      });
    }
    if (!rawBlocks.length) return undefined;
    const [mainBlock, ...linkedBlocks] = rawBlocks;
    if (!mainBlock) return undefined;
    if (linkedBlocks.length !== adminEntries.length) return undefined;

    const entries: WorktreeEntry[] = [{ ...mainBlock, gitDir: common }];
    const usedBlocks = new Set<number>();
    for (const admin of adminEntries) {
      let matchIdx = -1;
      for (let i = 0; i < linkedBlocks.length; i += 1) {
        if (usedBlocks.has(i)) continue;
        const block = linkedBlocks[i];
        if (!block) continue;
        const pathMatches =
          block.path === admin.wtPath ||
          block.canonical === admin.wtPath ||
          block.canonical === admin.canonicalWtPath;
        if (pathMatches && block.head === admin.head) {
          matchIdx = i;
          break;
        }
      }
      if (matchIdx === -1) return undefined;
      usedBlocks.add(matchIdx);
      const matched = linkedBlocks[matchIdx];
      if (!matched) return undefined;
      entries.push({
        ...matched,
        gitDir: admin.gitDir,
        detached: matched.detached && admin.detached,
        locked: matched.locked || admin.locked,
      });
    }
    return entries;
  } catch {
    // coercion-ok: fail closed and skip pruning when git worktree list or admin state cannot be verified
    return undefined;
  }
}

function verifyAdminOwnerMarker(
  gitDir: string,
  expectedGeneration: string,
  expectedCommit: string,
  expectedInitialPath: string,
  expectedDirIdentity: DirectoryIdentity,
  expectedAdminMeta?: {
    dotGitIdentity: [string, string];
    adminDirDev: string;
    adminDirIno: string;
    adminOwnerMarkerIdentity?: [string, string];
    adminCommondir: string;
    adminOrigHead: string | null;
    adminLogsHeadSha256: string | null;
    trackedDirs: Record<string, [string, string]>;
    trackedFiles: Record<string, [string, string]>;
    adminSubdirs: Record<string, [string, string]>;
    adminFiles: Record<string, [string, string]>;
    artifactManifest?: [string, string, string] | null;
  },
) {
  const adminFile = ownedRegularFile(gitDir, adminOwnerFileName);
  if (!adminFile) return false;
  let admin: unknown;
  try {
    const st = lstatSync(adminFile, { bigint: true });
    if (st.isSymbolicLink() || !st.isFile() || st.nlink !== 1n) return false;
    if (
      expectedAdminMeta?.adminOwnerMarkerIdentity &&
      (String(st.dev) !== expectedAdminMeta.adminOwnerMarkerIdentity[0] ||
        String(st.ino) !== expectedAdminMeta.adminOwnerMarkerIdentity[1])
    )
      return false;
    admin = json(adminFile);
  } catch {
    // coercion-ok: fail closed when admin ownership marker cannot be parsed
    return false;
  }
  if (!isPlainObject(admin)) return false;
  const adminKeys = Object.keys(admin);
  if (
    adminKeys.length !== adminOwnerMarkerKeys.size ||
    !adminKeys.every((k) => adminOwnerMarkerKeys.has(k))
  )
    return false;
  const marker = admin as Partial<AdminOwnerMarker>;
  return (
    marker.schemaVersion === 1 &&
    marker.kind === "launch-worktree" &&
    typeof marker.generation === "string" &&
    uuidRe.test(marker.generation) &&
    marker.generation === expectedGeneration &&
    marker.commit === expectedCommit &&
    marker.path === expectedInitialPath &&
    typeof marker.dirDev === "string" &&
    decimalIntRe.test(marker.dirDev) &&
    marker.dirDev === expectedDirIdentity.dev &&
    typeof marker.dirIno === "string" &&
    decimalIntRe.test(marker.dirIno) &&
    marker.dirIno === expectedDirIdentity.ino &&
    isValidIdentityTuple(marker.dotGitIdentity) &&
    typeof marker.adminDirDev === "string" &&
    decimalIntRe.test(marker.adminDirDev) &&
    typeof marker.adminDirIno === "string" &&
    decimalIntRe.test(marker.adminDirIno) &&
    typeof marker.adminCommondir === "string" &&
    marker.adminCommondir.length > 0 &&
    (marker.adminOrigHead === null ||
      marker.adminOrigHead === expectedCommit) &&
    (marker.adminLogsHeadSha256 === null ||
      (typeof marker.adminLogsHeadSha256 === "string" &&
        sha256HexRe.test(marker.adminLogsHeadSha256))) &&
    isValidDirIdentityMap(marker.trackedDirs, isValidRelativeDirPath) &&
    isValidDirIdentityMap(marker.trackedFiles, isValidRelativeDirPath) &&
    isValidDirIdentityMap(marker.adminSubdirs, isValidAdminSubdirKey) &&
    isValidDirIdentityMap(marker.adminFiles, isValidAdminFileKey) &&
    isValidArtifactManifestBinding(marker.artifactManifest) &&
    (!expectedAdminMeta ||
      (identityTuplesEqual(
        marker.dotGitIdentity,
        expectedAdminMeta.dotGitIdentity,
      ) &&
        marker.adminDirDev === expectedAdminMeta.adminDirDev &&
        marker.adminDirIno === expectedAdminMeta.adminDirIno &&
        marker.adminCommondir === expectedAdminMeta.adminCommondir &&
        marker.adminOrigHead === expectedAdminMeta.adminOrigHead &&
        marker.adminLogsHeadSha256 === expectedAdminMeta.adminLogsHeadSha256 &&
        dirIdentityMapsEqual(
          marker.trackedDirs,
          expectedAdminMeta.trackedDirs,
        ) &&
        dirIdentityMapsEqual(
          marker.trackedFiles,
          expectedAdminMeta.trackedFiles,
        ) &&
        dirIdentityMapsEqual(
          marker.adminSubdirs,
          expectedAdminMeta.adminSubdirs,
        ) &&
        dirIdentityMapsEqual(marker.adminFiles, expectedAdminMeta.adminFiles) &&
        (expectedAdminMeta.artifactManifest === undefined ||
          artifactManifestBindingsEqual(
            marker.artifactManifest,
            expectedAdminMeta.artifactManifest,
          ))))
  );
}

function fingerprintRegularFileWithStat(fullPath: string):
  | {
      tuple: [string, string, string, string, string];
      stat: {
        dev: bigint;
        ino: bigint;
        size: bigint;
        mtimeNs: bigint;
        ctimeNs: bigint;
        mode: bigint;
        nlink: bigint;
      };
    }
  | undefined {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(fullPath, { bigint: true });
    if (
      pathStat.isSymbolicLink() ||
      !fdStat.isFile() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino ||
      fdStat.nlink !== pathStat.nlink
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
      endStat.mtimeNs !== fdStat.mtimeNs ||
      endStat.ctimeNs !== fdStat.ctimeNs ||
      endStat.mode !== fdStat.mode ||
      endStat.nlink !== fdStat.nlink
    )
      return undefined;
    return {
      tuple: [
        String(fdStat.dev),
        String(fdStat.ino),
        String(fdStat.size),
        String(fdStat.mtimeNs),
        digest.digest("hex"),
      ],
      stat: {
        dev: fdStat.dev,
        ino: fdStat.ino,
        size: fdStat.size,
        mtimeNs: fdStat.mtimeNs,
        ctimeNs: fdStat.ctimeNs,
        mode: fdStat.mode,
        nlink: fdStat.nlink,
      },
    };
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

function fingerprintRegularFile(
  fullPath: string,
): [string, string, string, string, string] | undefined {
  return fingerprintRegularFileWithStat(fullPath)?.tuple;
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
  expectedFileIdentity: {
    dev: bigint;
    ino: bigint;
    size?: bigint;
    mtimeNs?: bigint;
    ctimeNs?: bigint;
    mode?: bigint;
    sha256?: string;
  },
  expectedNlink: bigint,
) {
  const pinnedParent = openPinnedNoFollowDirectory(
    parentParentDir,
    parentName,
    parentDir,
    parentIdentity,
  );
  if (!pinnedParent) return;
  let fd: number | undefined;
  try {
    const filePath = ownedRegularFile(parentDir, fileName);
    if (!filePath) return;
    if (expectedFileIdentity.sha256 !== undefined) {
      fd = openSync(filePath, constants.O_RDONLY | constants.O_NOFOLLOW);
      const fdStat = fstatSync(fd, { bigint: true });
      const raw = readFileSync(fd);
      const endStat = fstatSync(fd, { bigint: true });
      closeSync(fd);
      fd = undefined;
      if (
        !fdStat.isFile() ||
        fdStat.dev !== expectedFileIdentity.dev ||
        fdStat.ino !== expectedFileIdentity.ino ||
        fdStat.nlink !== expectedNlink ||
        BigInt(raw.length) !== fdStat.size ||
        endStat.size !== fdStat.size ||
        endStat.mtimeNs !== fdStat.mtimeNs ||
        endStat.ctimeNs !== fdStat.ctimeNs ||
        endStat.mode !== fdStat.mode ||
        endStat.nlink !== expectedNlink ||
        createHash("sha256").update(raw).digest("hex") !==
          expectedFileIdentity.sha256
      )
        return;
    }
    const liveStat = lstatSync(filePath, { bigint: true });
    if (
      liveStat.isSymbolicLink() ||
      !liveStat.isFile() ||
      liveStat.dev !== expectedFileIdentity.dev ||
      liveStat.ino !== expectedFileIdentity.ino ||
      liveStat.nlink !== expectedNlink ||
      (expectedFileIdentity.size !== undefined &&
        liveStat.size !== expectedFileIdentity.size) ||
      (expectedFileIdentity.mtimeNs !== undefined &&
        liveStat.mtimeNs !== expectedFileIdentity.mtimeNs) ||
      (expectedFileIdentity.ctimeNs !== undefined &&
        liveStat.ctimeNs !== expectedFileIdentity.ctimeNs) ||
      (expectedFileIdentity.mode !== undefined &&
        liveStat.mode !== expectedFileIdentity.mode)
    )
      return;
    unlinkSync(filePath);
  } catch {
    // coercion-ok: preserve any file whose identity cannot be verified before cleanup
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure on verified-unlink descriptor
      }
    }
    pinnedParent.close();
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
  let published = false;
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
      preLinkStat.nlink !== 1n ||
      preLinkStat.dev !== tmpIdentity.dev ||
      preLinkStat.ino !== tmpIdentity.ino
    )
      return false;
    linkSync(tmpPath, finalPath);
    published = true;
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
        published ? 2n : 1n,
      );
    }
  }
}

function replaceVerifiedSingleLinkFile(
  parentParentDir: string,
  parentName: string,
  parentDir: string,
  parentIdentity: DirectoryIdentity,
  targetName: string,
  expectedTargetIdentity: { dev: bigint; ino: bigint },
  tmpName: string,
  content: string,
  expectedTargetNlink = 1n,
): { dev: string; ino: string } | undefined {
  if (
    !inspectNoFollowDirectoryHandle(
      parentParentDir,
      parentName,
      parentDir,
      parentIdentity,
    )
  )
    return undefined;
  const targetPath = ownedRegularFile(parentDir, targetName);
  if (!targetPath) return undefined;
  const tmpPath = join(parentDir, tmpName);
  if (probeExactEnoent(tmpPath) !== "enoent") return undefined;
  let tmpFd: number | undefined;
  let tmpIdentity: { dev: bigint; ino: bigint } | undefined;
  let replaced = false;
  let pinnedParent:
    | { identity: DirectoryIdentity; close: () => void }
    | undefined;
  try {
    tmpFd = openSync(
      tmpPath,
      constants.O_CREAT |
        constants.O_EXCL |
        constants.O_WRONLY |
        constants.O_NOFOLLOW,
      0o600,
    );
    const tmpStat = fstatSync(tmpFd, { bigint: true });
    if (!tmpStat.isFile() || tmpStat.nlink !== 1n) return undefined;
    tmpIdentity = { dev: tmpStat.dev, ino: tmpStat.ino };
    writeFileSync(tmpFd, content);
    closeSync(tmpFd);
    tmpFd = undefined;
    pinnedParent = openPinnedNoFollowDirectory(
      parentParentDir,
      parentName,
      parentDir,
      parentIdentity,
    );
    if (!pinnedParent) return undefined;
    const liveTarget = lstatSync(targetPath, { bigint: true });
    const liveTmp = lstatSync(tmpPath, { bigint: true });
    if (
      liveTarget.isSymbolicLink() ||
      !liveTarget.isFile() ||
      liveTarget.nlink !== expectedTargetNlink ||
      liveTarget.dev !== expectedTargetIdentity.dev ||
      liveTarget.ino !== expectedTargetIdentity.ino ||
      liveTmp.isSymbolicLink() ||
      !liveTmp.isFile() ||
      liveTmp.nlink !== 1n ||
      liveTmp.dev !== tmpIdentity.dev ||
      liveTmp.ino !== tmpIdentity.ino
    )
      return undefined;
    renameSync(tmpPath, targetPath);
    replaced = true;
    return { dev: String(tmpIdentity.dev), ino: String(tmpIdentity.ino) };
  } catch {
    // coercion-ok: preserve target file if atomic single-link replacement fails
    return undefined;
  } finally {
    pinnedParent?.close();
    if (tmpFd !== undefined) {
      try {
        closeSync(tmpFd);
      } catch {
        // coercion-ok: ignore close failure on replacement temp descriptor
      }
    }
    if (!replaced && tmpIdentity) {
      unlinkVerifiedOwnedFile(
        parentParentDir,
        parentName,
        parentDir,
        parentIdentity,
        tmpName,
        tmpIdentity,
        1n,
      );
    }
  }
}

function isForbiddenArtifactName(name: string) {
  return name === ".git" || name.startsWith(".env");
}

function trackedPathIndex(worktreeDir: string, gitDir?: string) {
  // Reject any tracked file hidden from git status via assume-unchanged (lowercase) or skip-worktree ('S').
  const indexFlags = strictGit(
    worktreeDir,
    gitDir
      ? [
          "--git-dir",
          gitDir,
          "--work-tree",
          worktreeDir,
          "ls-files",
          "-v",
          "-z",
        ]
      : ["ls-files", "-v", "-z"],
    { trim: false },
  );
  if (indexFlags === undefined) return undefined;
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

function headTreeIndex(
  worktreeDir: string,
  gitDir: string,
): Map<string, { mode: string; oid: string }> | undefined {
  const raw = strictGit(
    worktreeDir,
    ["--git-dir", gitDir, "ls-tree", "-r", "-z", "HEAD"],
    { trim: false },
  );
  if (raw === undefined) return undefined;
  const map = new Map<string, { mode: string; oid: string }>();
  if (!raw) return map;
  for (const record of raw.split("\0")) {
    if (!record) continue;
    const tab = record.indexOf("\t");
    if (tab === -1) return undefined;
    const header = record.slice(0, tab);
    const rel = record.slice(tab + 1);
    const parts = header.split(" ");
    if (parts.length !== 3) return undefined;
    const [mode, type, blobOid] = parts;
    if (
      !rel ||
      type !== "blob" ||
      (mode !== "100644" && mode !== "100755" && mode !== "120000") ||
      !blobOid ||
      !oid(blobOid)
    )
      return undefined;
    map.set(rel, { mode, oid: blobOid });
  }
  return map;
}

function gitBlobSha1RegularFile(fullPath: string):
  | {
      sha1: string;
      dev: bigint;
      ino: bigint;
      size: bigint;
      mtimeNs: bigint;
      ctimeNs: bigint;
      mode: bigint;
      nlink: bigint;
    }
  | undefined {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(fullPath, { bigint: true });
    if (
      pathStat.isSymbolicLink() ||
      !fdStat.isFile() ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino ||
      fdStat.nlink !== pathStat.nlink
    )
      return undefined;
    const digest = createHash("sha1");
    digest.update("blob " + String(fdStat.size) + "\0");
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
      endStat.mtimeNs !== fdStat.mtimeNs ||
      endStat.ctimeNs !== fdStat.ctimeNs ||
      endStat.mode !== fdStat.mode ||
      endStat.nlink !== fdStat.nlink
    )
      return undefined;
    return {
      sha1: digest.digest("hex"),
      dev: fdStat.dev,
      ino: fdStat.ino,
      size: fdStat.size,
      mtimeNs: fdStat.mtimeNs,
      ctimeNs: fdStat.ctimeNs,
      mode: fdStat.mode,
      nlink: fdStat.nlink,
    };
  } catch {
    // coercion-ok: fail closed if tracked file cannot be opened or hashed safely
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after git blob hashing
      }
    }
  }
}

function gitBlobSha1Symlink(fullPath: string):
  | {
      sha1: string;
      dev: bigint;
      ino: bigint;
      size: bigint;
      mtimeNs: bigint;
      ctimeNs: bigint;
      mode: bigint;
      nlink: bigint;
    }
  | undefined {
  try {
    const st = lstatSync(fullPath, { bigint: true });
    if (!st.isSymbolicLink() || st.nlink !== 1n) return undefined;
    const targetBuf = readlinkSync(fullPath, { encoding: "buffer" });
    const digest = createHash("sha1");
    digest.update("blob " + String(targetBuf.length) + "\0");
    digest.update(targetBuf);
    return {
      sha1: digest.digest("hex"),
      dev: st.dev,
      ino: st.ino,
      size: st.size,
      mtimeNs: st.mtimeNs,
      ctimeNs: st.ctimeNs,
      mode: st.mode,
      nlink: st.nlink,
    };
  } catch {
    // coercion-ok: fail closed if tracked symlink cannot be hashed safely
    return undefined;
  }
}

function toTargetRelativePath(cwd: string, absPath: string) {
  const targetRoot = join(cwd, "target");
  if (!isAbsolute(absPath)) return undefined;
  const normalized = resolve(absPath);
  if (!normalized.startsWith(targetRoot + sep)) return undefined;
  const rel = normalized
    .slice(cwd.length + sep.length)
    .split(sep)
    .join("/");
  if (!rel.startsWith("target/") || rel.includes("/../") || rel.endsWith("/.."))
    return undefined;
  return rel;
}

function cargoFingerprintKindPrefix(kind: string): string | undefined {
  if (
    kind === "lib" ||
    kind === "rlib" ||
    kind === "dylib" ||
    kind === "cdylib" ||
    kind === "staticlib" ||
    kind === "proc-macro"
  )
    return "lib";
  if (
    kind === "bin" ||
    kind === "test" ||
    kind === "example" ||
    kind === "bench"
  )
    return kind;
  return undefined;
}

function cargoFingerprintTargetFileName(
  kindPrefix: string,
  targetName: string,
) {
  // Cargo converts hyphens to underscores in library crate names, while preserving exact
  // case and exact hyphens for binary/test/example/bench target names.
  return kindPrefix === "lib" ? targetName.replaceAll("-", "_") : targetName;
}

function extractCargoProfileRoot(rel: string): string | undefined {
  const parts = rel.split("/");
  if (parts[0] !== "target" || parts.length < 3) return undefined;
  const seg1 = parts[1] ?? "";
  const seg2 = parts[2] ?? "";
  const seg3 = parts[3] ?? "";
  if (!cargoProfileNameRe.test(seg1)) return undefined;
  if (
    parts.length >= 4 &&
    !cargoStandardProfileSubdirs.has(seg2) &&
    cargoProfileNameRe.test(seg2) &&
    (cargoStandardProfileSubdirs.has(seg3) ||
      seg2 === "release" ||
      seg2 === "debug")
  ) {
    return "target/" + seg1 + "/" + seg2;
  }
  return "target/" + seg1;
}

const CARGO_INVOKED_TIMESTAMP_BYTES = Buffer.from(
  "This file has an mtime of when this was started.",
  "ascii",
);
const cargoHashFileRe = /^[0-9a-f]{16}$/;
const machoMagics = new Set([
  0xcffaedfe, 0xcefaedfe, 0xfeedfacf, 0xfeedface, 0xcafebabe, 0xbebafeca,
]);

function splitMakefilePaths(raw: string) {
  const tokens: string[] = [];
  let current = "";
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === "\\" && raw[i + 1] === " ") {
      current += " ";
      i += 2;
      continue;
    }
    if (ch && /\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      i += 1;
      continue;
    }
    current += ch ?? "";
    i += 1;
  }
  if (current) tokens.push(current);
  return tokens;
}

function isExistingRegularFilePath(worktreeDir: string, depPath: string) {
  if (!depPath || depPath.includes("\0")) return false;
  const resolved = isAbsolute(depPath)
    ? depPath
    : resolve(worktreeDir, depPath);
  try {
    const st = lstatSync(resolved);
    return !st.isSymbolicLink() && st.isFile();
  } catch {
    // coercion-ok: treat missing or unreadable dependency paths as invalid
    return false;
  }
}

// Cargo lists a build script's rerun-if-changed folders beside the source files. Accept one only
// when it is a real folder that the launched commit itself tracks.
function isTrackedSourceDir(
  worktreeDir: string,
  depPath: string,
  trackedDirs: Set<string>,
) {
  const resolved = resolve(worktreeDir, depPath);
  if (!resolved.startsWith(worktreeDir + sep)) return false;
  const rel = resolved
    .slice(worktreeDir.length + sep.length)
    .split(sep)
    .join("/");
  try {
    return (
      trackedDirs.has(rel) &&
      lstatSync(resolved).isDirectory() &&
      realpathSync(resolved) === resolved
    );
  } catch {
    // coercion-ok: treat missing or unreadable dependency folders as invalid
    return false;
  }
}

function isValidCargoDepInfoFile(
  fullPath: string,
  expectedTargetBase: string,
  worktreeDir: string,
  allowExtensionSuffix = false,
  trackedDirs = new Set<string>(),
) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (
      !st.isFile() ||
      st.nlink !== 1n ||
      st.size === 0n ||
      st.size > 16777216n
    )
      return false;
    const raw = readFileSync(fd);
    const text = strictUtf8Decoder.decode(raw);
    if (!expectedTargetBase) return false;
    const logicalLines = text
      .replace(/\\\r?\n/g, " ")
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);
    if (!logicalLines.length) return false;
    const matchesTargetLhs = (lhs: string) => {
      const base = lhs.split(/[/\\]/).at(-1) ?? "";
      const rawBases = expectedTargetBase.startsWith("lib")
        ? [expectedTargetBase, expectedTargetBase.slice(3)]
        : [expectedTargetBase, "lib" + expectedTargetBase];
      const bases = new Set<string>();
      for (const b of rawBases) {
        bases.add(b);
        bases.add(b.replaceAll("-", "_"));
      }
      for (const candidate of bases) {
        if (base === candidate) return true;
        if (allowExtensionSuffix && base.startsWith(candidate + ".")) {
          const suffix = base.slice(candidate.length);
          if (cargoDepInfoTargetExtRe.test(suffix)) return true;
        }
      }
      return false;
    };
    const seenDeps = new Set<string>();
    let matchedPrimaryTarget = false;
    let sawPhonyOrComment = false;
    // rustc also lists the dep-info file itself as a rule target. Accept only this
    // exact path, and never count it as the rule that names the build output.
    const isOwnPath = (lhs: string) =>
      !allowExtensionSuffix && lhs === fullPath;
    for (const line of logicalLines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("#")) {
        if (!matchedPrimaryTarget) return false;
        sawPhonyOrComment = true;
        if (/^# env-dep:[^\s=]+(?:=.*)?$/.test(trimmed)) continue;
        const cksumMatch = /^# checksum:[^\s]+ file_len:\d+ (.+)$/.exec(
          trimmed,
        );
        if (cksumMatch?.[1]) {
          const depPath = cksumMatch[1].replaceAll("\\ ", " ").trim();
          if (seenDeps.has(depPath)) continue;
        }
        return false;
      }
      const sepMatch = /:(?:\s|$)/.exec(line);
      if (!sepMatch || sepMatch.index <= 0) return false;
      const colonIdx = sepMatch.index;
      const lhs = line.slice(0, colonIdx).replaceAll("\\ ", " ").trim();
      const afterColon = line.slice(colonIdx + 1);
      const rhsTokens = splitMakefilePaths(afterColon.trim());
      if (rhsTokens.length === 0) {
        // rustc emits phony `<dep>:` lines only after target rules, for listed dependencies.
        if (!matchedPrimaryTarget || !seenDeps.has(lhs)) return false;
        sawPhonyOrComment = true;
      } else {
        if (sawPhonyOrComment) return false;
        if (!isOwnPath(lhs)) {
          if (!matchesTargetLhs(lhs)) return false;
          matchedPrimaryTarget = true;
        }
        for (const dep of rhsTokens) {
          if (
            !isExistingRegularFilePath(worktreeDir, dep) &&
            !isTrackedSourceDir(worktreeDir, dep, trackedDirs)
          )
            return false;
          seenDeps.add(dep);
        }
      }
    }
    return matchedPrimaryTarget && seenDeps.size > 0;
  } catch {
    // coercion-ok: reject unreadable or non-dep-info .d sidecar files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after .d inspection
      }
    }
  }
}

function isValidCargoFingerprintJsonFile(fullPath: string) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size === 0n || st.size > 4194304n)
      return false;
    const parsed = JSON.parse(readFileSync(fd, "utf8")) as unknown;
    if (!isPlainObject(parsed)) return false;
    return (
      typeof parsed.rustc === "number" &&
      typeof parsed.target === "number" &&
      typeof parsed.profile === "number" &&
      typeof parsed.path === "number" &&
      Array.isArray(parsed.deps) &&
      Array.isArray(parsed.local)
    );
  } catch {
    // coercion-ok: reject malformed or non-Cargo fingerprint JSON files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after fingerprint JSON inspection
      }
    }
  }
}

function isValidCargoFingerprintHashFile(fullPath: string) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size !== 16n) return false;
    const raw = readFileSync(fd, "ascii");
    return cargoHashFileRe.test(raw);
  } catch {
    // coercion-ok: reject non-hash fingerprint files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after hash file inspection
      }
    }
  }
}

function isValidCargoEncodedDepInfoFile(fullPath: string) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size < 14n || st.size > 16777216n)
      return false;
    const raw = readFileSync(fd);
    if (raw.length < 14) return false;
    const isV1 =
      raw.subarray(0, 5).equals(cargoEncodedDepInfoMagic) && raw[5] === 1;
    let offset = isV1 ? 6 : 0;
    const readU8 = (): number | undefined => {
      if (offset + 1 > raw.length) return undefined;
      const v = raw[offset];
      offset += 1;
      return v;
    };
    const readU32 = (): number | undefined => {
      if (offset + 4 > raw.length) return undefined;
      const v = raw.readUInt32LE(offset);
      offset += 4;
      return v;
    };
    const readBytes = (len: number): Buffer | undefined => {
      if (len < 0 || offset + len > raw.length) return undefined;
      const slice = raw.subarray(offset, offset + len);
      offset += len;
      return slice;
    };
    const nfiles = readU32();
    if (nfiles === undefined || nfiles > 100000 || (!isV1 && nfiles === 0))
      return false;
    for (let i = 0; i < nfiles; i += 1) {
      const ty = readU8();
      if (ty !== 0 && ty !== 1) return false;
      const pathLen = readU32();
      if (pathLen === undefined || pathLen === 0 || pathLen > 65536)
        return false;
      const pathBytes = readBytes(pathLen);
      if (!pathBytes || pathBytes.includes(0)) return false;
      strictUtf8Decoder.decode(pathBytes);
      if (isV1) {
        const hasChecksum = readU8();
        if (hasChecksum !== 0 && hasChecksum !== 1) return false;
        if (hasChecksum === 1) {
          if (!readBytes(8)) return false;
          const cksumLen = readU32();
          if (cksumLen === undefined || cksumLen === 0 || cksumLen > 1024)
            return false;
          const cksumBytes = readBytes(cksumLen);
          if (!cksumBytes) return false;
          strictUtf8Decoder.decode(cksumBytes);
        }
      }
    }
    const nenv = readU32();
    if (nenv === undefined || nenv > 100000) return false;
    for (let i = 0; i < nenv; i += 1) {
      const keyLen = readU32();
      if (keyLen === undefined || keyLen === 0 || keyLen > 65536) return false;
      const keyBytes = readBytes(keyLen);
      if (!keyBytes) return false;
      strictUtf8Decoder.decode(keyBytes);
      const hasVal = readU8();
      if (hasVal !== 0 && hasVal !== 1) return false;
      if (hasVal === 1) {
        const valLen = readU32();
        if (valLen === undefined || valLen > 1048576) return false;
        const valBytes = readBytes(valLen);
        if (!valBytes) return false;
        strictUtf8Decoder.decode(valBytes);
      }
    }
    return offset === raw.length;
  } catch {
    // coercion-ok: reject invalid Cargo encoded dep-info files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after encoded dep-info inspection
      }
    }
  }
}

function isValidCargoMessageCacheFile(fullPath: string) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size > 16777216n) return false;
    if (st.size === 0n) return true;
    const text = strictUtf8Decoder.decode(readFileSync(fd));
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (!lines.length) return false;
    for (const line of lines) {
      const parsed = JSON.parse(line) as unknown;
      if (
        !isPlainObject(parsed) ||
        (typeof parsed.$message_type !== "string" &&
          typeof parsed.rendered !== "string")
      )
        return false;
    }
    return true;
  } catch {
    // coercion-ok: reject non-Cargo compiler message cache files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after message cache inspection
      }
    }
  }
}

function isValidHeaderMagicFile(
  fullPath: string,
  magic: Buffer,
  requireSingleLink = true,
) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (
      !st.isFile() ||
      (requireSingleLink && st.nlink !== 1n) ||
      st.size < BigInt(magic.length)
    )
      return false;
    const header = Buffer.alloc(magic.length);
    if (readSync(fd, header, 0, magic.length, 0) !== magic.length) return false;
    return header.equals(magic);
  } catch {
    // coercion-ok: reject unreadable or non-matching binary magic files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after magic header inspection
      }
    }
  }
}

function isValidCargoBuildScriptPathPointer(
  fullPath: string,
  expectedSuffix: string,
) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size === 0n || st.size > 4096n)
      return false;
    const text = strictUtf8Decoder.decode(readFileSync(fd)).trim();
    if (!text || text.includes("\n") || text.includes("\r")) return false;
    const normalized = text.replaceAll("\\", "/");
    return (
      normalized === expectedSuffix || normalized.endsWith("/" + expectedSuffix)
    );
  } catch {
    // coercion-ok: reject invalid build-script pointer files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after pointer inspection
      }
    }
  }
}

function isValidCargoInvokedTimestampFile(fullPath: string) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (
      !st.isFile() ||
      st.nlink !== 1n ||
      st.size !== BigInt(CARGO_INVOKED_TIMESTAMP_BYTES.length)
    )
      return false;
    const raw = readFileSync(fd);
    return raw.equals(CARGO_INVOKED_TIMESTAMP_BYTES);
  } catch {
    // coercion-ok: reject non-Cargo invoked.timestamp files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after invoked.timestamp inspection
      }
    }
  }
}

function isValidMachOBinary(fullPath: string) {
  let fd: number | undefined;
  try {
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size < 4n) return false;
    const header = Buffer.alloc(4);
    if (readSync(fd, header, 0, 4, 0) !== 4) return false;
    return machoMagics.has(header.readUInt32BE(0));
  } catch {
    // coercion-ok: reject non-Mach-O DWARF files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after Mach-O inspection
      }
    }
  }
}

function isValidDsymInfoPlist(fullPath: string, expectedDwarfPath: string) {
  let fd: number | undefined;
  try {
    if (!isValidMachOBinary(expectedDwarfPath)) return false;
    fd = openSync(fullPath, constants.O_RDONLY | constants.O_NOFOLLOW);
    const st = fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.nlink !== 1n || st.size === 0n || st.size > 65536n)
      return false;
    const text = strictUtf8Decoder.decode(readFileSync(fd));
    return (
      text.includes("<?xml") &&
      text.includes("<plist") &&
      text.includes("<key>CFBundlePackageType</key>") &&
      text.includes("<string>dSYM</string>")
    );
  } catch {
    // coercion-ok: reject non-dSYM Info.plist files
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after dSYM Info.plist inspection
      }
    }
  }
}

function isZeroByteRegularFile(fullPath: string) {
  try {
    const st = lstatSync(fullPath, { bigint: true });
    return (
      !st.isSymbolicLink() && st.isFile() && st.nlink === 1n && st.size === 0n
    );
  } catch {
    // coercion-ok: reject unreadable or non-empty timestamp/lock files
    return false;
  }
}

interface CargoBinaryIdentity {
  dev: bigint;
  ino: bigint;
  size: bigint;
  sha256: string;
  ext: string;
}

function matchesReportedBinaryIdentity(
  fullPath: string,
  ext: string,
  expectedList: CargoBinaryIdentity[] | undefined,
) {
  if (!expectedList?.length) return false;
  const candidate = fingerprintRegularFileWithStat(fullPath);
  if (!candidate) return false;
  return expectedList.some(
    (u) =>
      u.ext === ext &&
      ((candidate.stat.dev === u.dev && candidate.stat.ino === u.ino) ||
        (candidate.stat.size === u.size && candidate.tuple[4] === u.sha256)),
  );
}

function isVerifiedCargoArtifactFile(
  rel: string,
  fullPath: string,
  worktreeDir: string,
  trackedDirs: Set<string>,
  reportedRelFiles: Set<string>,
  reportedBundleRelFiles: Set<string>,
  reportedProfileRoots: Set<string>,
  reportedIncrementalCrateKeys: Set<string>,
  allowedFingerprintTargetsByPkg: Map<string, Set<string>>,
  reportedUnitHashesByTarget: Map<string, Set<string>>,
  reportedDepStemsByProfile: Map<string, Set<string>>,
  reportedUpliftedBinsByCrateKey: Map<string, CargoBinaryIdentity[]>,
  reportedBuildScriptBinsByKey: Map<string, CargoBinaryIdentity[]>,
  reportedBuildPkgDirs: Set<string>,
  reportedOutDirs: string[],
) {
  if (!rel.startsWith("target/")) return false;
  if (rel === "target/CACHEDIR.TAG") {
    try {
      const st = lstatSync(fullPath);
      if (st.isSymbolicLink() || !st.isFile() || st.size > 512) return false;
      const text = readFileSync(fullPath, "utf8");
      return text.startsWith("Signature: 8a477f597d28d172789f06886806bc55");
    } catch {
      // coercion-ok: reject unreadable CACHEDIR.TAG
      return false;
    }
  }
  if (rel === "target/.rustc_info.json") {
    try {
      const st = lstatSync(fullPath);
      if (st.isSymbolicLink() || !st.isFile() || st.size > 2 * 1024 * 1024)
        return false;
      const parsed = JSON.parse(readFileSync(fullPath, "utf8")) as {
        rustc_fingerprint?: unknown;
        outputs?: unknown;
      };
      return (
        typeof parsed.rustc_fingerprint === "number" &&
        typeof parsed.outputs === "object" &&
        parsed.outputs !== null
      );
    } catch {
      // coercion-ok: reject malformed rustc_info.json
      return false;
    }
  }
  // Launcher-created macOS bundle files (Info.plist, executable) match exact paths only — never .d or .dSYM.
  if (reportedBundleRelFiles.has(rel)) return true;
  if (reportedRelFiles.has(rel)) return true;
  if (rel.endsWith(".d")) {
    const reportedTarget = rel.slice(0, -2);
    if (reportedRelFiles.has(reportedTarget)) {
      const targetBase = reportedTarget.split("/").at(-1) ?? "";
      return isValidCargoDepInfoFile(
        fullPath,
        targetBase,
        worktreeDir,
        false,
        trackedDirs,
      );
    }
    for (const ext of [
      ".rlib",
      ".rmeta",
      ".so",
      ".dylib",
      ".dll",
      ".a",
      ".exe",
    ]) {
      if (reportedRelFiles.has(reportedTarget + ext)) {
        const targetBase = reportedTarget.split("/").at(-1) ?? "";
        return isValidCargoDepInfoFile(
          fullPath,
          targetBase,
          worktreeDir,
          true,
          trackedDirs,
        );
      }
    }
    // rustc writes <crate>-<hash>.d beside lib<crate>-<hash>.rlib, also for crates named lib*.
    const stem = basename(reportedTarget);
    const libTarget = dirname(reportedTarget) + "/lib" + stem;
    if (
      /-[0-9a-f]{16}$/.test(stem) &&
      (reportedRelFiles.has(libTarget + ".rlib") ||
        reportedRelFiles.has(libTarget + ".rmeta"))
    )
      return isValidCargoDepInfoFile(fullPath, "lib" + stem, worktreeDir, true);
    // Fall through so target/<profile>/deps/<stem>.d and build/<pkg>/<hash>/out/*.d reach handlers below.
  }
  const dsymIdx = rel.indexOf(".dSYM/Contents/");
  if (dsymIdx !== -1) {
    const reportedTarget = rel.slice(0, dsymIdx);
    let targetAuthorized = reportedRelFiles.has(reportedTarget);
    if (!targetAuthorized) {
      const targetProfile = extractCargoProfileRoot(reportedTarget);
      if (targetProfile) {
        const depPrefix = targetProfile + "/deps/";
        if (reportedTarget.startsWith(depPrefix)) {
          const depFile = reportedTarget.slice(depPrefix.length);
          const depMatch = /^([a-zA-Z0-9_]+)-[0-9a-f]{16}(\.exe)?$/.exec(
            depFile,
          );
          if (depMatch?.[1]) {
            const targetFullPath = join(worktreeDir, reportedTarget);
            targetAuthorized = matchesReportedBinaryIdentity(
              targetFullPath,
              depMatch[2] ?? "",
              reportedUpliftedBinsByCrateKey.get(
                targetProfile + "\0" + depMatch[1],
              ),
            );
          }
        }
      }
    }
    if (targetAuthorized) {
      const inside = rel.slice(dsymIdx + ".dSYM/Contents/".length);
      const binBase = reportedTarget.split("/").at(-1) ?? "";
      if (binBase.length > 0 && inside === "Resources/DWARF/" + binBase) {
        return isValidMachOBinary(fullPath);
      }
      if (binBase.length > 0 && inside === "Info.plist") {
        const expectedDwarf = join(
          dirname(fullPath),
          "Resources",
          "DWARF",
          binBase,
        );
        return isValidDsymInfoPlist(fullPath, expectedDwarf);
      }
    }
  }
  // Cargo lock files only at target/.cargo-lock or directly inside a reported profile root.
  if (rel === "target/.cargo-lock" && reportedProfileRoots.size > 0) {
    return isZeroByteRegularFile(fullPath);
  }
  const lastSlash = rel.lastIndexOf("/");
  if (lastSlash !== -1) {
    const lockParent = rel.slice(0, lastSlash);
    const lockName = rel.slice(lastSlash + 1);
    if (
      cargoProfileLockFiles.has(lockName) &&
      reportedProfileRoots.has(lockParent)
    ) {
      return isZeroByteRegularFile(fullPath);
    }
  }
  const parts = rel.split("/");
  const tail = parts.slice(1);
  // Normalize optional <triple> segment before <profile>
  let profileTail = tail;
  let profilePrefix = "target";
  if (
    profileTail.length >= 4 &&
    !cargoStandardProfileSubdirs.has(profileTail[1] ?? "") &&
    cargoStandardProfileSubdirs.has(profileTail[2] ?? "")
  ) {
    const triple = profileTail[0];
    if (!triple || !cargoProfileNameRe.test(triple)) return false;
    profilePrefix = "target/" + triple;
    profileTail = profileTail.slice(1);
  }
  if (profileTail.length < 3) return false;
  const [profile, bucket, ...rest] = profileTail;
  if (!profile || !cargoProfileNameRe.test(profile) || !bucket) return false;
  const profileRoot = profilePrefix + "/" + profile;
  if (!reportedProfileRoots.has(profileRoot)) return false;
  const verifyFingerprintEntry = (
    exactPkg: string,
    unitHash: string,
    buildPkgDir: string,
    fpDir: string,
    file: string,
    filePath: string,
  ) => {
    const pkgKey = profileRoot + "\0" + exactPkg;
    const allowedTargets = allowedFingerprintTargetsByPkg.get(pkgKey);
    if (!allowedTargets) return false;
    const checkFingerprintMember = (member: string, memberPath: string) => {
      const targetMatch = cargoFingerprintTargetFileRe.exec(member);
      if (targetMatch?.[1] && targetMatch[2]) {
        const kindPrefix = targetMatch[1];
        const exactTarget = targetMatch[2];
        const targetSpec = kindPrefix + ":" + exactTarget;
        if (!allowedTargets.has(targetSpec)) return false;
        const knownHashes = reportedUnitHashesByTarget.get(
          pkgKey + "\0" + targetSpec,
        );
        if (knownHashes && knownHashes.size > 0 && !knownHashes.has(unitHash))
          return false;
        if (member.endsWith(".json")) {
          return isValidCargoFingerprintJsonFile(memberPath);
        }
        const baseMember = member.startsWith("dep-")
          ? member.slice(4)
          : member.startsWith("output-")
            ? member.slice(7)
            : member;
        const jsonSibling = join(fpDir, baseMember + ".json");
        if (!isValidCargoFingerprintJsonFile(jsonSibling)) return false;
        if (member.startsWith("dep-")) {
          return isValidCargoEncodedDepInfoFile(memberPath);
        }
        if (member.startsWith("output-")) {
          return isValidCargoMessageCacheFile(memberPath);
        }
        return isValidCargoFingerprintHashFile(memberPath);
      }
      if (cargoFingerprintBuildScriptFiles.has(member)) {
        if (!reportedBuildPkgDirs.has(buildPkgDir)) return false;
        if (member.endsWith(".json")) {
          return isValidCargoFingerprintJsonFile(memberPath);
        }
        if (member === "output-build-script-build") {
          return (
            isValidCargoFingerprintJsonFile(
              join(fpDir, "run-build-script-build-script-build.json"),
            ) &&
            isValidCargoBuildScriptPathPointer(
              memberPath,
              buildPkgDir + "/output",
            )
          );
        }
        if (member === "root-build-script-build") {
          return (
            isValidCargoFingerprintJsonFile(
              join(fpDir, "run-build-script-build-script-build.json"),
            ) &&
            isValidCargoBuildScriptPathPointer(memberPath, buildPkgDir + "/out")
          );
        }
        if (member === "dep-build-script-build-script-build") {
          return (
            isValidCargoFingerprintJsonFile(
              join(fpDir, "build-script-build-script-build.json"),
            ) && isValidCargoEncodedDepInfoFile(memberPath)
          );
        }
        if (member === "output-build-script-build-script-build") {
          return (
            isValidCargoFingerprintJsonFile(
              join(fpDir, "build-script-build-script-build.json"),
            ) && isValidCargoMessageCacheFile(memberPath)
          );
        }
        return (
          isValidCargoFingerprintJsonFile(join(fpDir, member + ".json")) &&
          isValidCargoFingerprintHashFile(memberPath)
        );
      }
      return false;
    };
    if (file === "invoked.timestamp") {
      if (!isValidCargoInvokedTimestampFile(filePath)) return false;
      const siblings = readStrictUtf8Entries(fpDir);
      if (!siblings) return false;
      return siblings.some(
        (sib) =>
          sib.endsWith(".json") &&
          checkFingerprintMember(sib, join(fpDir, sib)),
      );
    }
    return checkFingerprintMember(file, filePath);
  };
  if (bucket === ".fingerprint") {
    if (rest.length !== 2) return false;
    const [pkg, file] = rest;
    if (!pkg || !file || !cargoHashedPkgRe.test(pkg)) return false;
    return verifyFingerprintEntry(
      pkg.slice(0, -17),
      pkg.slice(-16),
      profileRoot + "/build/" + pkg,
      dirname(fullPath),
      file,
      fullPath,
    );
  }
  if (bucket === "deps") {
    if (rest.length !== 1) return false;
    const [file] = rest;
    if (!file) return false;
    const stemMatch = /^((?:lib)?([a-zA-Z0-9_]+)-[0-9a-f]{16})(.*)$/.exec(file);
    if (!stemMatch) return false;
    const [, stem, crateIdent, ext] = stemMatch;
    if (!stem || !crateIdent || ext === undefined) return false;
    const profileStems = reportedDepStemsByProfile.get(profileRoot);
    const upliftedBins = reportedUpliftedBinsByCrateKey.get(
      profileRoot + "\0" + crateIdent,
    );
    if (ext === ".d") {
      const stemAuthorized =
        (profileStems?.has(stem) ?? false) ||
        (!stem.startsWith("lib") && !!upliftedBins?.length);
      if (!stemAuthorized) return false;
      return isValidCargoDepInfoFile(fullPath, stem, worktreeDir, true);
    }
    if ((ext === "" || ext === ".exe") && !stem.startsWith("lib")) {
      return matchesReportedBinaryIdentity(fullPath, ext, upliftedBins);
    }
    if (ext === ".rmeta") {
      if (!reportedRelFiles.has(profileRoot + "/deps/" + stem + ".rlib"))
        return false;
      return isValidHeaderMagicFile(fullPath, cargoArArchiveMagic);
    }
    if (ext === ".pdb") {
      const pdbAuthorized =
        reportedRelFiles.has(profileRoot + "/deps/" + stem + ".exe") ||
        reportedRelFiles.has(profileRoot + "/deps/" + stem + ".dll") ||
        (!stem.startsWith("lib") && !!upliftedBins?.length);
      if (!pdbAuthorized) return false;
      return isValidHeaderMagicFile(fullPath, cargoWindowsPdbMagic);
    }
    return false;
  }
  if (bucket === "build") {
    if (rest.length < 2) return false;
    const [pkg, ...sub] = rest;
    if (!pkg) return false;
    // New Cargo build-dir layout: target/<profile>/build/<pkg>/<16hex>/{fingerprint,out,run}/...
    if (
      cargoProfileNameRe.test(pkg) &&
      sub.length >= 2 &&
      cargoUnitHashRe.test(sub[0] ?? "")
    ) {
      const [unitHash, unitSub, ...unitRest] = sub;
      if (!unitHash || !unitSub) return false;
      const unitDir = profileRoot + "/build/" + pkg + "/" + unitHash;
      if (unitSub === "fingerprint" && unitRest.length === 1 && unitRest[0]) {
        return verifyFingerprintEntry(
          pkg,
          unitHash,
          unitDir,
          dirname(fullPath),
          unitRest[0],
          fullPath,
        );
      }
      if (unitSub === "run" && unitRest.length === 1 && unitRest[0]) {
        const metaFile = unitRest[0];
        if (
          !reportedBuildPkgDirs.has(unitDir) ||
          !cargoBuildScriptMetaFiles.has(metaFile)
        )
          return false;
        if (metaFile === "invoked.timestamp") {
          return isValidCargoInvokedTimestampFile(fullPath);
        }
        if (metaFile === "root-output") {
          return isValidCargoBuildScriptPathPointer(fullPath, unitDir + "/out");
        }
        return true;
      }
      if (unitSub === "out") {
        if (reportedOutDirs.some((outDir) => rel.startsWith(outDir + "/")))
          return true;
        if (unitRest.length === 1 && unitRest[0]) {
          const outFile = unitRest[0];
          const pkgKey = profileRoot + "\0" + pkg;
          const allowedTargets = allowedFingerprintTargetsByPkg.get(pkgKey);
          if (outFile.endsWith(".d")) {
            const stem = outFile.slice(0, -2);
            const strippedHash = stem.replace(/-[0-9a-f]{16}$/, "");
            const bareIdent = strippedHash.startsWith("lib")
              ? strippedHash.slice(3)
              : strippedHash;
            const uplifted =
              reportedUpliftedBinsByCrateKey.get(
                profileRoot + "\0" + bareIdent,
              ) ??
              reportedUpliftedBinsByCrateKey.get(
                profileRoot + "\0" + bareIdent.replaceAll("-", "_"),
              );
            const hasPkgTarget =
              !!allowedTargets &&
              Array.from(allowedTargets).some((spec) => {
                const targetName = spec.slice(spec.indexOf(":") + 1);
                return (
                  targetName === bareIdent ||
                  targetName.replaceAll("-", "_") === bareIdent
                );
              });
            const hasBs =
              reportedBuildScriptBinsByKey.has(unitDir + "\0" + bareIdent) ||
              reportedBuildScriptBinsByKey.has(
                unitDir + "\0" + bareIdent.replaceAll("-", "_"),
              );
            if (!uplifted?.length && !hasPkgTarget && !hasBs) return false;
            return isValidCargoDepInfoFile(fullPath, stem, worktreeDir, true);
          }
          const outMatch =
            /^(?:lib)?([a-zA-Z0-9_-]+?)(?:-[0-9a-f]{16})?(\.(?:exe|rlib|so|dylib|dll|a))?$/.exec(
              outFile,
            );
          if (outMatch?.[1]) {
            const ident = outMatch[1];
            const ext = outMatch[2] ?? "";
            const uplifted =
              reportedUpliftedBinsByCrateKey.get(profileRoot + "\0" + ident) ??
              reportedUpliftedBinsByCrateKey.get(
                profileRoot + "\0" + ident.replaceAll("-", "_"),
              );
            if (matchesReportedBinaryIdentity(fullPath, ext, uplifted))
              return true;
            const bsBins =
              reportedBuildScriptBinsByKey.get(unitDir + "\0" + ident) ??
              reportedBuildScriptBinsByKey.get(
                unitDir + "\0" + ident.replaceAll("-", "_"),
              );
            if (matchesReportedBinaryIdentity(fullPath, ext, bsBins))
              return true;
          }
        }
      }
      return false;
    }
    if (!cargoHashedPkgRe.test(pkg)) return false;
    const buildPkgDir = profileRoot + "/build/" + pkg;
    if (sub.length === 1) {
      const file = sub[0] ?? "";
      if (cargoBuildScriptMetaFiles.has(file)) {
        if (!reportedBuildPkgDirs.has(buildPkgDir)) return false;
        if (file === "invoked.timestamp") {
          return isValidCargoInvokedTimestampFile(fullPath);
        }
        if (file === "root-output") {
          return isValidCargoBuildScriptPathPointer(
            fullPath,
            buildPkgDir + "/out",
          );
        }
        return true;
      }
      const bsMatch = /^(([a-zA-Z0-9_-]+)-[0-9a-f]{16})(.*)$/.exec(file);
      if (bsMatch?.[1] && bsMatch[2] && bsMatch[3] !== undefined) {
        const [, bsStem, bsIdent, bsExt] = bsMatch;
        const bsBins =
          reportedBuildScriptBinsByKey.get(buildPkgDir + "\0" + bsIdent) ??
          reportedBuildScriptBinsByKey.get(
            buildPkgDir + "\0" + bsIdent.replaceAll("-", "_"),
          );
        if (bsExt === ".d" && bsBins?.length) {
          return isValidCargoDepInfoFile(fullPath, bsStem, worktreeDir, true);
        }
        if (bsExt === "" || bsExt === ".exe") {
          return matchesReportedBinaryIdentity(fullPath, bsExt, bsBins);
        }
      }
    }
    return reportedOutDirs.some((outDir) => rel.startsWith(outDir + "/"));
  }
  if (bucket === "incremental") {
    if (rest.length === 2) {
      const [pkg, file] = rest;
      if (!pkg || !file || !cargoHashedPkgRe.test(pkg)) return false;
      const crateKey = profileRoot + "\0" + pkg.slice(0, -17);
      return (
        reportedIncrementalCrateKeys.has(crateKey) &&
        cargoIncrementalLockRe.test(file)
      );
    }
    if (rest.length === 3) {
      const [pkg, session, file] = rest;
      if (!pkg || !session || !file || !cargoHashedPkgRe.test(pkg))
        return false;
      const crateKey = profileRoot + "\0" + pkg.slice(0, -17);
      return (
        reportedIncrementalCrateKeys.has(crateKey) &&
        cargoIncrementalSessionRe.test(session) &&
        cargoIncrementalSessionFileRe.test(file)
      );
    }
    return false;
  }
  return false;
}

function isAllowedCargoEmptyStructuralDir(
  rel: string,
  reportedProfileRoots: Set<string>,
) {
  if (!reportedProfileRoots.size) return false;
  if (rel === "target") return true;
  if (reportedProfileRoots.has(rel)) return true;
  for (const profileRoot of reportedProfileRoots) {
    if (profileRoot.startsWith(rel + "/")) return true;
    if (rel.startsWith(profileRoot + "/")) {
      const sub = rel.slice(profileRoot.length + 1);
      if (cargoStandardProfileSubdirs.has(sub)) return true;
    }
  }
  return false;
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
  adminMeta: {
    dotGitIdentity: [string, string];
    adminDirDev: string;
    adminDirIno: string;
    adminCommondir: string;
    adminOrigHead: string | null;
    adminLogsHeadSha256: string | null;
    trackedDirs: Record<string, [string, string]>;
    trackedFiles: Record<string, [string, string]>;
    adminSubdirs: Record<string, [string, string]>;
    adminFiles: Record<string, [string, string]>;
  },
  provenance: BuildArtifactProvenance,
) {
  withLease(common, () => {
    // Revalidate launchRoot, ownersRoot, and admin directory fresh after the build; never trust pre-build pathnames.
    const liveAgentNative = ownedSubdir(common, "agent-native");
    const liveLaunchRoot = ownedSubdir(common, "agent-native", "launch");
    const liveOwnersRoot = ownedSubdir(common, "agent-native", "launch-owners");
    const liveWorktreesDir = ownedSubdir(common, "worktrees");
    const adminName =
      liveWorktreesDir && gitDir.startsWith(liveWorktreesDir + sep)
        ? gitDir.slice(liveWorktreesDir.length + sep.length)
        : "";
    if (
      !liveAgentNative ||
      liveLaunchRoot !== launchRoot ||
      liveOwnersRoot !== ownersRoot ||
      !liveWorktreesDir ||
      !adminName ||
      adminName.includes(sep) ||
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
      !inspectNoFollowDirectoryHandle(liveWorktreesDir, adminName, gitDir, {
        dev: adminMeta.adminDirDev,
        ino: adminMeta.adminDirIno,
      }) ||
      resolveWorktreeGitDir(cwd, common) !== gitDir ||
      !verifyAdminOwnerMarker(
        gitDir,
        generation,
        commit,
        cwd,
        dirIdentity,
        adminMeta,
      )
    )
      return;
    const manifestPath = join(
      liveOwnersRoot,
      commit + "-" + generation + ".artifacts.json",
    );
    if (probeExactEnoent(manifestPath) !== "enoent") return;
    const tracked = trackedPathIndex(cwd, gitDir);
    if (!tracked) return;

    const reportedRelFiles = new Set<string>();
    const reportedBundleRelFiles = new Set<string>();
    const reportedProfileRoots = new Set<string>();
    const reportedIncrementalCrateKeys = new Set<string>();
    const allowedFingerprintTargetsByPkg = new Map<string, Set<string>>();
    const reportedUnitHashesByTarget = new Map<string, Set<string>>();
    const reportedDepStemsByProfile = new Map<string, Set<string>>();
    const reportedUpliftedBinsByCrateKey = new Map<
      string,
      CargoBinaryIdentity[]
    >();
    const reportedBuildScriptBinsByKey = new Map<
      string,
      CargoBinaryIdentity[]
    >();
    const reportedBuildPkgDirs = new Set<string>();
    const reportedOutDirs: string[] = [];
    const addBinaryIdentity = (
      map: Map<string, CargoBinaryIdentity[]>,
      key: string,
      absFile: string,
    ) => {
      const fp = fingerprintRegularFileWithStat(absFile);
      if (!fp) return;
      const extMatch = /\.(?:exe|rlib|so|dylib|dll|a)$/.exec(absFile);
      const ext = extMatch ? extMatch[0] : "";
      let list = map.get(key);
      if (!list) {
        list = [];
        map.set(key, list);
      }
      list.push({
        dev: fp.stat.dev,
        ino: fp.stat.ino,
        size: fp.stat.size,
        sha256: fp.tuple[4],
        ext,
      });
    };
    const addProfileDepStem = (profileRoot: string, stem: string) => {
      let set = reportedDepStemsByProfile.get(profileRoot);
      if (!set) {
        set = new Set<string>();
        reportedDepStemsByProfile.set(profileRoot, set);
      }
      set.add(stem);
    };
    const addAllowedFingerprintTarget = (
      profileRoot: string,
      exactPkg: string,
      kindAndTarget: string,
    ) => {
      const pkgKey = profileRoot + "\0" + exactPkg;
      let set = allowedFingerprintTargetsByPkg.get(pkgKey);
      if (!set) {
        set = new Set<string>();
        allowedFingerprintTargetsByPkg.set(pkgKey, set);
      }
      set.add(kindAndTarget);
    };
    const addReportedUnitHash = (
      profileRoot: string,
      exactPkg: string,
      kindAndTarget: string,
      unitHash: string,
    ) => {
      const key = profileRoot + "\0" + exactPkg + "\0" + kindAndTarget;
      let set = reportedUnitHashesByTarget.get(key);
      if (!set) {
        set = new Set<string>();
        reportedUnitHashesByTarget.set(key, set);
      }
      set.add(unitHash);
    };
    if (provenance.kind === "cargo") {
      if (provenance.bundleFiles) {
        for (const file of provenance.bundleFiles) {
          const rel = toTargetRelativePath(cwd, file);
          if (rel) reportedBundleRelFiles.add(rel);
        }
      }
      if (provenance.reportedTargets) {
        for (const entry of provenance.reportedTargets) {
          const exactPkg = entry.packageName;
          for (const file of entry.files) {
            const rel = toTargetRelativePath(cwd, file);
            if (!rel) continue;
            const profileRoot = extractCargoProfileRoot(rel);
            if (!profileRoot) continue;
            reportedProfileRoots.add(profileRoot);
            const pkgKey = profileRoot + "\0" + exactPkg;
            const depHashMatch =
              /(?:\/deps\/(?:lib)?[a-zA-Z0-9_]+-([0-9a-f]{16})(?:\.|$)|\/build\/[a-zA-Z0-9_-]+\/([0-9a-f]{16})\/out\/)/.exec(
                rel,
              );
            const extractedHash = depHashMatch?.[1] ?? depHashMatch?.[2];
            for (const kind of entry.kinds) {
              if (kind === "custom-build") {
                if (!allowedFingerprintTargetsByPkg.has(pkgKey)) {
                  allowedFingerprintTargetsByPkg.set(pkgKey, new Set());
                }
                const bsDirMatch =
                  /^((target\/(?:[a-zA-Z0-9_.-]+\/)?[a-zA-Z0-9_-]+)\/build\/(?:[a-zA-Z0-9_-]+-[0-9a-f]{16}|[a-zA-Z0-9_-]+\/[0-9a-f]{16}))\/(?:out\/)?[^/]+$/.exec(
                    rel,
                  );
                if (bsDirMatch?.[1]) {
                  reportedBuildPkgDirs.add(bsDirMatch[1]);
                  addBinaryIdentity(
                    reportedBuildScriptBinsByKey,
                    bsDirMatch[1] + "\0" + entry.targetName,
                    file,
                  );
                  const underscored = entry.targetName.replaceAll("-", "_");
                  if (underscored !== entry.targetName) {
                    addBinaryIdentity(
                      reportedBuildScriptBinsByKey,
                      bsDirMatch[1] + "\0" + underscored,
                      file,
                    );
                  }
                }
                continue;
              }
              const kindPrefix = cargoFingerprintKindPrefix(kind);
              if (kindPrefix) {
                const exactTargetName = cargoFingerprintTargetFileName(
                  kindPrefix,
                  entry.targetName,
                );
                const targetSpec = kindPrefix + ":" + exactTargetName;
                addAllowedFingerprintTarget(profileRoot, exactPkg, targetSpec);
                if (extractedHash) {
                  addReportedUnitHash(
                    profileRoot,
                    exactPkg,
                    targetSpec,
                    extractedHash,
                  );
                }
                if (
                  rel.startsWith(profileRoot + "/") &&
                  !rel.slice(profileRoot.length + 1).includes("/")
                ) {
                  addBinaryIdentity(
                    reportedUpliftedBinsByCrateKey,
                    profileRoot + "\0" + entry.targetName.replaceAll("-", "_"),
                    file,
                  );
                  if (entry.targetName.includes("-")) {
                    addBinaryIdentity(
                      reportedUpliftedBinsByCrateKey,
                      profileRoot + "\0" + entry.targetName,
                      file,
                    );
                  }
                }
                reportedIncrementalCrateKeys.add(
                  profileRoot + "\0" + exactTargetName,
                );
              }
            }
          }
        }
      }
      for (const file of provenance.reportedFiles) {
        const rel = toTargetRelativePath(cwd, file);
        if (rel) {
          reportedRelFiles.add(rel);
          const profileRoot = extractCargoProfileRoot(rel);
          if (profileRoot) {
            reportedProfileRoots.add(profileRoot);
            const baseName = rel.split("/").at(-1) ?? "";
            const stemMatch =
              /^((?:lib)?[a-zA-Z0-9_]+-[0-9a-f]{16})(?:\.|$)/.exec(baseName);
            if (stemMatch?.[1]) {
              addProfileDepStem(profileRoot, stemMatch[1]);
              const unprefixed = stemMatch[1].startsWith("lib")
                ? stemMatch[1].slice(3)
                : stemMatch[1];
              addProfileDepStem(profileRoot, unprefixed);
              reportedIncrementalCrateKeys.add(
                profileRoot + "\0" + unprefixed.slice(0, -17),
              );
            }
          }
          const buildDirMatch =
            /^((target\/(?:[a-zA-Z0-9_.-]+\/)?[a-zA-Z0-9_-]+)\/build\/([a-zA-Z0-9_-]+)-[0-9a-f]{16})\//.exec(
              rel,
            );
          if (buildDirMatch?.[1] && buildDirMatch[2] && buildDirMatch[3]) {
            const buildProfileRoot = buildDirMatch[2];
            const exactPkg = buildDirMatch[3];
            const pkgKey = buildProfileRoot + "\0" + exactPkg;
            reportedProfileRoots.add(buildProfileRoot);
            reportedBuildPkgDirs.add(buildDirMatch[1]);
            if (!allowedFingerprintTargetsByPkg.has(pkgKey)) {
              allowedFingerprintTargetsByPkg.set(pkgKey, new Set());
            }
          }
        }
      }
      for (const outDir of provenance.buildScriptOutDirs) {
        const rel = toTargetRelativePath(cwd, outDir);
        const outMatch =
          /^((target\/(?:[a-zA-Z0-9_.-]+\/)?[a-zA-Z0-9_-]+)\/build\/(?:([a-zA-Z0-9_-]+)-[0-9a-f]{16}|([a-zA-Z0-9_-]+)\/[0-9a-f]{16}))\/out$/.exec(
            rel ?? "",
          );
        const exactPkg = outMatch?.[3] ?? outMatch?.[4];
        if (rel && outMatch?.[1] && outMatch[2] && exactPkg) {
          const buildProfileRoot = outMatch[2];
          const pkgKey = buildProfileRoot + "\0" + exactPkg;
          reportedOutDirs.push(rel);
          reportedProfileRoots.add(buildProfileRoot);
          reportedBuildPkgDirs.add(outMatch[1]);
          if (!allowedFingerprintTargetsByPkg.has(pkgKey)) {
            allowedFingerprintTargetsByPkg.set(pkgKey, new Set());
          }
        }
      }
    }

    const files: Record<string, [string, string, string, string, string]> = {};
    const symlinks: Record<string, [string, string, string]> = {};
    const candidateDirs = new Map<string, [string, string]>();
    const verifiedFileAncestors = new Set<string>();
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
        let stat: ReturnType<typeof lstatSync>;
        try {
          stat = lstatSync(full, { bigint: true });
        } catch {
          // coercion-ok: abort manifest recording if any entry cannot be statted
          return;
        }
        if (stat.isDirectory()) {
          if (stat.isSymbolicLink()) return;
          if (!tracked.trackedAncestorDirs.has(rel)) {
            if (provenance.kind !== "cargo" || topRoot !== "target") return;
            const dirId = inspectNoFollowDirectoryHandle(
              current.abs,
              name,
              full,
            );
            if (!dirId) return;
            candidateDirs.set(rel, [dirId.dev, dirId.ino]);
          }
          stack.push({ abs: full, rel });
        } else if (stat.isFile()) {
          if (tracked.trackedFiles.has(rel)) continue;
          if (provenance.kind !== "cargo") return;
          if (
            !isVerifiedCargoArtifactFile(
              rel,
              full,
              cwd,
              tracked.trackedAncestorDirs,
              reportedRelFiles,
              reportedBundleRelFiles,
              reportedProfileRoots,
              reportedIncrementalCrateKeys,
              allowedFingerprintTargetsByPkg,
              reportedUnitHashesByTarget,
              reportedDepStemsByProfile,
              reportedUpliftedBinsByCrateKey,
              reportedBuildScriptBinsByKey,
              reportedBuildPkgDirs,
              reportedOutDirs,
            )
          )
            return;
          const fingerprint = fingerprintRegularFile(full);
          if (!fingerprint) return;
          files[rel] = fingerprint;
          let slash = rel.indexOf("/");
          while (slash !== -1) {
            verifiedFileAncestors.add(rel.slice(0, slash));
            slash = rel.indexOf("/", slash + 1);
          }
        } else if (stat.isSymbolicLink()) {
          if (tracked.trackedFiles.has(rel)) continue;
          // Cargo builds do not emit arbitrary user symlinks; refuse unverified symlinks.
          return;
        } else {
          return;
        }
      }
    }

    // Every recorded untracked directory must contain a verified Cargo artifact, be a standard Cargo
    // structural dir, or be an OUT_DIR that Cargo reported by exact path and its build script left empty.
    // The manifest lists no entry inside that last kind, so anything found there later keeps the copy.
    for (const [dirRel, [dev, ino]] of candidateDirs) {
      if (
        verifiedFileAncestors.has(dirRel) ||
        isAllowedCargoEmptyStructuralDir(dirRel, reportedProfileRoots)
      )
        continue;
      const dirPath = join(cwd, dirRel);
      if (
        !reportedOutDirs.includes(dirRel) ||
        !inspectNoFollowDirectoryHandle(
          dirname(dirPath),
          basename(dirPath),
          dirPath,
          { dev, ino },
        ) ||
        readStrictUtf8Entries(dirPath)?.length !== 0
      )
        return;
    }

    const manifest: LaunchArtifactManifest = {
      schemaVersion: 1,
      kind: "launch-artifacts",
      generation,
      commit,
      path: cwd,
      files,
      symlinks,
      dirs: Object.fromEntries(candidateDirs),
    };
    // Revalidate ownersRoot, receipt, and admin marker immediately before publishing,
    // then cryptographically bind the published manifest (dev, ino, sha256) into BOTH
    // the admin ownership marker and the launch owner receipt (once, from null).
    const ownersIdentity = inspectNoFollowDirectoryHandle(
      liveAgentNative,
      "launch-owners",
      liveOwnersRoot,
    );
    const adminDirIdentity = inspectNoFollowDirectoryHandle(
      liveWorktreesDir,
      adminName,
      gitDir,
      { dev: adminMeta.adminDirDev, ino: adminMeta.adminDirIno },
    );
    if (!ownersIdentity || !adminDirIdentity) return;
    const receiptName = commit + ".json";
    const liveReceipt = readReceiptWithIdentity(liveOwnersRoot, receiptName);
    if (
      !liveReceipt ||
      !isStrictLaunchOwnerReceipt(liveReceipt.receipt, commit, cwd, common) ||
      liveReceipt.receipt.generation !== generation ||
      liveReceipt.receipt.artifactManifest !== null ||
      !verifyAdminOwnerMarker(gitDir, generation, commit, cwd, dirIdentity, {
        ...adminMeta,
        adminOwnerMarkerIdentity: liveReceipt.receipt.adminOwnerMarkerIdentity,
        artifactManifest: null,
      })
    )
      return;
    const manifestName = commit + "-" + generation + ".artifacts.json";
    const tmpName = "." + commit + "." + randomUUID() + ".artifacts.tmp";
    const manifestJson = JSON.stringify(manifest);
    const published = publishExclusiveFile(
      liveAgentNative,
      "launch-owners",
      liveOwnersRoot,
      ownersIdentity,
      tmpName,
      manifestName,
      manifestJson,
    );
    if (!published) return;
    const loadedPublished = readArtifactManifest(
      liveOwnersRoot,
      { generation, launchDir: cwd },
      commit,
    );
    const expectedManifestSha = createHash("sha256")
      .update(manifestJson, "utf8")
      .digest("hex");
    if (!loadedPublished || loadedPublished.sha256 !== expectedManifestSha) {
      if (loadedPublished) {
        unlinkVerifiedOwnedFile(
          liveAgentNative,
          "launch-owners",
          liveOwnersRoot,
          ownersIdentity,
          manifestName,
          {
            dev: loadedPublished.dev,
            ino: loadedPublished.ino,
            sha256: loadedPublished.sha256,
          },
          1n,
        );
      }
      return;
    }
    const manifestBinding: [string, string, string] = [
      String(loadedPublished.dev),
      String(loadedPublished.ino),
      loadedPublished.sha256,
    ];
    const updatedAdminMarker: AdminOwnerMarker = {
      schemaVersion: 1,
      kind: "launch-worktree",
      generation,
      commit,
      path: cwd,
      dirDev: dirIdentity.dev,
      dirIno: dirIdentity.ino,
      ...adminMeta,
      artifactManifest: manifestBinding,
    };
    const replacedAdmin = replaceVerifiedSingleLinkFile(
      liveWorktreesDir,
      adminName,
      gitDir,
      adminDirIdentity,
      adminOwnerFileName,
      {
        dev: BigInt(liveReceipt.receipt.adminOwnerMarkerIdentity[0]),
        ino: BigInt(liveReceipt.receipt.adminOwnerMarkerIdentity[1]),
      },
      "." + adminOwnerFileName + "." + randomUUID() + ".tmp",
      JSON.stringify(updatedAdminMarker, null, 2) + "\n",
    );
    if (!replacedAdmin) {
      unlinkVerifiedOwnedFile(
        liveAgentNative,
        "launch-owners",
        liveOwnersRoot,
        ownersIdentity,
        manifestName,
        {
          dev: loadedPublished.dev,
          ino: loadedPublished.ino,
          sha256: loadedPublished.sha256,
        },
        1n,
      );
      return;
    }
    const updatedReceipt: LaunchOwnerReceipt = {
      ...liveReceipt.receipt,
      adminOwnerMarkerIdentity: [replacedAdmin.dev, replacedAdmin.ino],
      artifactManifest: manifestBinding,
    };
    const replacedReceipt = replaceVerifiedSingleLinkFile(
      liveAgentNative,
      "launch-owners",
      liveOwnersRoot,
      ownersIdentity,
      receiptName,
      { dev: liveReceipt.dev, ino: liveReceipt.ino },
      "." + commit + "." + randomUUID() + ".receipt.tmp",
      JSON.stringify(updatedReceipt, null, 2) + "\n",
    );
    if (!replacedReceipt) {
      unlinkVerifiedOwnedFile(
        liveAgentNative,
        "launch-owners",
        liveOwnersRoot,
        ownersIdentity,
        manifestName,
        {
          dev: loadedPublished.dev,
          ino: loadedPublished.ino,
          sha256: loadedPublished.sha256,
        },
        1n,
      );
    }
  });
}

function readArtifactManifest(
  ownersRoot: string,
  expected: { generation: string; launchDir: string },
  commit: string,
):
  | {
      manifest: LaunchArtifactManifest;
      dev: bigint;
      ino: bigint;
      sha256: string;
    }
  | undefined {
  const file = ownedRegularFile(
    ownersRoot,
    commit + "-" + expected.generation + ".artifacts.json",
  );
  if (!file) return undefined;
  let fd: number | undefined;
  try {
    fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(file, { bigint: true });
    if (
      !fdStat.isFile() ||
      pathStat.isSymbolicLink() ||
      fdStat.nlink !== 1n ||
      pathStat.nlink !== 1n ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return undefined;
    const raw = readFileSync(fd);
    const sha256 = createHash("sha256").update(raw).digest("hex");
    const parsed = JSON.parse(raw.toString("utf8")) as unknown;
    if (
      !isStrictLaunchArtifactManifest(parsed, {
        generation: expected.generation,
        commit,
        launchDir: expected.launchDir,
      })
    )
      return undefined;
    return {
      manifest: parsed,
      dev: fdStat.dev,
      ino: fdStat.ino,
      sha256,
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

function inspectWorktreeCleanlinessAndBuildPlan(
  parentParentDir: string,
  parentName: string,
  parentDir: string,
  dirName: string,
  worktreeDir: string,
  worktreeIdentity: DirectoryIdentity,
  gitDir: string,
  common: string,
  ownersRoot: string,
  info: {
    generation: string;
    launchDir: string;
    dotGitIdentity: [string, string];
    trackedDirs: Record<string, [string, string]>;
    trackedFiles: Record<string, [string, string]>;
    artifactManifest: [string, string, string] | null;
  },
  commit: string,
  expectedParentIdentity?: DirectoryIdentity,
  expectedManifestSnapshot?: ManifestSnapshot,
): VerifiedDeletionPlan | undefined {
  try {
    const parentIdentity = inspectNoFollowDirectoryHandle(
      parentParentDir,
      parentName,
      parentDir,
      expectedParentIdentity,
    );
    if (!parentIdentity) return undefined;
    if (
      !inspectNoFollowDirectoryHandle(
        parentDir,
        dirName,
        worktreeDir,
        worktreeIdentity,
      )
    )
      return undefined;

    // Verify artifact manifest presence, inode, and SHA-256 against the independently
    // persisted receipt + admin marker binding (never trust an unbound or replaced manifest).
    const manifestProbe = probeExactEnoent(
      join(ownersRoot, commit + "-" + info.generation + ".artifacts.json"),
    );
    if (manifestProbe === "error") return undefined;
    let loadedManifest:
      | {
          manifest: LaunchArtifactManifest;
          dev: bigint;
          ino: bigint;
          sha256: string;
        }
      | undefined;
    if (info.artifactManifest === null) {
      if (manifestProbe !== "enoent") return undefined;
    } else {
      if (manifestProbe !== "present") return undefined;
      loadedManifest = readArtifactManifest(ownersRoot, info, commit);
      if (
        !loadedManifest ||
        String(loadedManifest.dev) !== info.artifactManifest[0] ||
        String(loadedManifest.ino) !== info.artifactManifest[1] ||
        loadedManifest.sha256 !== info.artifactManifest[2]
      )
        return undefined;
    }
    const manifestSnapshot: ManifestSnapshot = loadedManifest
      ? {
          present: true,
          dev: loadedManifest.dev,
          ino: loadedManifest.ino,
          sha256: loadedManifest.sha256,
        }
      : { present: false };
    if (expectedManifestSnapshot) {
      if (expectedManifestSnapshot.present !== manifestSnapshot.present)
        return undefined;
      if (
        expectedManifestSnapshot.present &&
        manifestSnapshot.present &&
        (expectedManifestSnapshot.dev !== manifestSnapshot.dev ||
          expectedManifestSnapshot.ino !== manifestSnapshot.ino ||
          expectedManifestSnapshot.sha256 !== manifestSnapshot.sha256)
      )
        return undefined;
    }

    const headEntries = headTreeIndex(worktreeDir, gitDir);
    if (!headEntries) return undefined;
    const tracked = trackedPathIndex(worktreeDir, gitDir);
    if (!tracked) return undefined;
    if (tracked.trackedFiles.size !== headEntries.size) return undefined;
    for (const rel of tracked.trackedFiles) {
      if (!headEntries.has(rel)) return undefined;
    }
    const cachedDiff = strictGit(worktreeDir, [
      "--git-dir",
      gitDir,
      "--work-tree",
      worktreeDir,
      "diff",
      "--cached",
      "--name-only",
      "HEAD",
    ]);
    if (cachedDiff === undefined || cachedDiff.length > 0) return undefined;

    // Exhaustively walk the entire worktree without following symlinks:
    // - Every tracked file must match raw HEAD Git blob SHA-1 bit-for-bit (catching clean/ident filters)
    //   or match an exact expected launcher branding transform.
    // - Every tracked symlink must match raw HEAD Git blob SHA-1.
    // - Every untracked or ignored entry must exactly match the launcher-recorded provenance manifest.
    // - Every link to every file inode must be accounted for inside this authorized plan (zero external hard links).
    const planFiles: VerifiedDeletionFile[] = [];
    const planDirs: VerifiedDeletionDir[] = [
      {
        parentParentDir,
        parentName,
        parentDir,
        parentIdentity,
        name: dirName,
        dirPath: worktreeDir,
        dirIdentity: worktreeIdentity,
      },
    ];
    const seenTracked = new Set<string>();
    const seenTrackedDirs = new Set<string>();
    const seenArtifactDirs = new Set<string>();
    const seenArtifactFiles = new Set<string>();
    const seenArtifactSymlinks = new Set<string>();
    let sawDotGit = false;
    const stack: {
      parentDir: string;
      name: string;
      abs: string;
      rel: string;
      identity: DirectoryIdentity;
    }[] = [
      {
        parentDir,
        name: dirName,
        abs: worktreeDir,
        rel: "",
        identity: worktreeIdentity,
      },
    ];
    while (stack.length) {
      const current = stack.pop();
      if (!current) continue;
      const entries = readStrictUtf8Entries(current.abs);
      if (!entries) return undefined;
      for (const name of entries) {
        const fullPath = join(current.abs, name);
        if (!current.rel && name === ".git") {
          const dotGit = ownedRegularFile(worktreeDir, ".git");
          if (!dotGit) return undefined;
          const dotGitStat = lstatSync(dotGit, { bigint: true });
          if (
            dotGitStat.isSymbolicLink() ||
            !dotGitStat.isFile() ||
            dotGitStat.nlink !== 1n ||
            String(dotGitStat.dev) !== info.dotGitIdentity[0] ||
            String(dotGitStat.ino) !== info.dotGitIdentity[1]
          )
            return undefined;
          sawDotGit = true;
          planFiles.push({
            parentParentDir: current.parentDir,
            parentName: current.name,
            parentDir: current.abs,
            parentIdentity: current.identity,
            name,
            fileIdentity: {
              dev: dotGitStat.dev,
              ino: dotGitStat.ino,
              size: dotGitStat.size,
              mtimeNs: dotGitStat.mtimeNs,
              ctimeNs: dotGitStat.ctimeNs,
              mode: dotGitStat.mode,
              expectedNlink: 1n,
            },
            isSymlink: false,
          });
          continue;
        }
        if (isForbiddenArtifactName(name)) return undefined;
        const rel = current.rel ? current.rel + "/" + name : name;
        const topRoot = current.rel ? (current.rel.split("/")[0] ?? "") : name;
        const stat = lstatSync(fullPath, { bigint: true });
        if (stat.isDirectory()) {
          if (stat.isSymbolicLink()) return undefined;
          let expectedDirIdentity: DirectoryIdentity | undefined;
          if (tracked.trackedAncestorDirs.has(rel)) {
            if (!Object.hasOwn(info.trackedDirs, rel)) return undefined;
            const expectedTuple = info.trackedDirs[rel];
            if (!expectedTuple) return undefined;
            expectedDirIdentity = {
              dev: expectedTuple[0],
              ino: expectedTuple[1],
            };
            seenTrackedDirs.add(rel);
          } else {
            if (topRoot !== "target") return undefined;
            if (
              !loadedManifest ||
              !Object.hasOwn(loadedManifest.manifest.dirs, rel)
            )
              return undefined;
            const expectedTuple = loadedManifest.manifest.dirs[rel];
            if (!expectedTuple) return undefined;
            expectedDirIdentity = {
              dev: expectedTuple[0],
              ino: expectedTuple[1],
            };
            seenArtifactDirs.add(rel);
          }
          const childIdentity = inspectNoFollowDirectoryHandle(
            current.abs,
            name,
            fullPath,
            expectedDirIdentity,
          );
          if (!childIdentity) return undefined;
          planDirs.push({
            parentParentDir: current.parentDir,
            parentName: current.name,
            parentDir: current.abs,
            parentIdentity: current.identity,
            name,
            dirPath: fullPath,
            dirIdentity: childIdentity,
          });
          stack.push({
            parentDir: current.abs,
            name,
            abs: fullPath,
            rel,
            identity: childIdentity,
          });
        } else if (stat.isFile()) {
          if (stat.isSymbolicLink()) return undefined;
          const headEntry = headEntries.get(rel);
          if (headEntry) {
            if (headEntry.mode !== "100644" && headEntry.mode !== "100755")
              return undefined;
            if (!Object.hasOwn(info.trackedFiles, rel)) return undefined;
            const expectedFileId = info.trackedFiles[rel];
            if (!expectedFileId) return undefined;
            const hashed = gitBlobSha1RegularFile(fullPath);
            if (!hashed) return undefined;
            if (process.platform !== "win32") {
              const modeNum = Number(hashed.mode);
              const modeMatches =
                headEntry.mode === "100755"
                  ? (modeNum & 0o100) !== 0
                  : (modeNum & 0o111) === 0;
              if (!modeMatches) return undefined;
            }
            const identityMatches =
              String(hashed.dev) === expectedFileId[0] &&
              String(hashed.ino) === expectedFileId[1];
            if (hashed.sha1 !== headEntry.oid || !identityMatches) {
              const branded =
                isExpectedFigCraftBranding(worktreeDir, rel, gitDir) ||
                isExpectedNativeBranding(worktreeDir, common, rel, gitDir);
              if (!branded) return undefined;
            }
            seenTracked.add(rel);
            planFiles.push({
              parentParentDir: current.parentDir,
              parentName: current.name,
              parentDir: current.abs,
              parentIdentity: current.identity,
              name,
              fileIdentity: {
                dev: hashed.dev,
                ino: hashed.ino,
                size: hashed.size,
                mtimeNs: hashed.mtimeNs,
                ctimeNs: hashed.ctimeNs,
                mode: hashed.mode,
                expectedNlink: hashed.nlink,
              },
              isSymlink: false,
            });
            continue;
          }
          if (topRoot !== "target") return undefined;
          if (
            !loadedManifest ||
            !Object.hasOwn(loadedManifest.manifest.files, rel)
          )
            return undefined;
          const expected: unknown = loadedManifest.manifest.files[rel];
          const actualInfo = fingerprintRegularFileWithStat(fullPath);
          if (
            !actualInfo ||
            !Array.isArray(expected) ||
            expected.length !== 5 ||
            expected[0] !== actualInfo.tuple[0] ||
            expected[1] !== actualInfo.tuple[1] ||
            expected[2] !== actualInfo.tuple[2] ||
            expected[3] !== actualInfo.tuple[3] ||
            expected[4] !== actualInfo.tuple[4]
          )
            return undefined;
          seenArtifactFiles.add(rel);
          planFiles.push({
            parentParentDir: current.parentDir,
            parentName: current.name,
            parentDir: current.abs,
            parentIdentity: current.identity,
            name,
            fileIdentity: {
              dev: actualInfo.stat.dev,
              ino: actualInfo.stat.ino,
              size: actualInfo.stat.size,
              mtimeNs: actualInfo.stat.mtimeNs,
              ctimeNs: actualInfo.stat.ctimeNs,
              mode: actualInfo.stat.mode,
              expectedNlink: actualInfo.stat.nlink,
            },
            isSymlink: false,
          });
        } else if (stat.isSymbolicLink()) {
          if (stat.nlink !== 1n) return undefined;
          const headEntry = headEntries.get(rel);
          if (headEntry) {
            if (headEntry.mode !== "120000") return undefined;
            if (!Object.hasOwn(info.trackedFiles, rel)) return undefined;
            const expectedFileId = info.trackedFiles[rel];
            if (!expectedFileId) return undefined;
            const hashed = gitBlobSha1Symlink(fullPath);
            if (
              !hashed ||
              hashed.sha1 !== headEntry.oid ||
              String(hashed.dev) !== expectedFileId[0] ||
              String(hashed.ino) !== expectedFileId[1]
            )
              return undefined;
            seenTracked.add(rel);
            planFiles.push({
              parentParentDir: current.parentDir,
              parentName: current.name,
              parentDir: current.abs,
              parentIdentity: current.identity,
              name,
              fileIdentity: {
                dev: hashed.dev,
                ino: hashed.ino,
                size: hashed.size,
                mtimeNs: hashed.mtimeNs,
                ctimeNs: hashed.ctimeNs,
                mode: hashed.mode,
                expectedNlink: 1n,
              },
              isSymlink: true,
            });
            continue;
          }
          if (topRoot !== "target") return undefined;
          if (
            !loadedManifest ||
            !Object.hasOwn(loadedManifest.manifest.symlinks, rel)
          )
            return undefined;
          const expected: unknown = loadedManifest.manifest.symlinks[rel];
          const rawTarget = readlinkSync(fullPath);
          if (
            !Array.isArray(expected) ||
            expected.length !== 3 ||
            expected[0] !== String(stat.dev) ||
            expected[1] !== String(stat.ino) ||
            expected[2] !== rawTarget ||
            isAbsolute(rawTarget) ||
            !realpathSync(fullPath).startsWith(worktreeDir + sep)
          )
            return undefined;
          seenArtifactSymlinks.add(rel);
          planFiles.push({
            parentParentDir: current.parentDir,
            parentName: current.name,
            parentDir: current.abs,
            parentIdentity: current.identity,
            name,
            fileIdentity: {
              dev: stat.dev,
              ino: stat.ino,
              size: stat.size,
              mtimeNs: stat.mtimeNs,
              ctimeNs: stat.ctimeNs,
              mode: stat.mode,
              expectedNlink: 1n,
            },
            isSymlink: true,
          });
        } else {
          return undefined;
        }
      }
    }
    if (!sawDotGit) return undefined;
    if (seenTracked.size !== headEntries.size) return undefined;
    if (seenTracked.size !== Object.keys(info.trackedFiles).length)
      return undefined;
    if (seenTrackedDirs.size !== Object.keys(info.trackedDirs).length)
      return undefined;
    if (loadedManifest) {
      if (
        seenArtifactFiles.size !==
          Object.keys(loadedManifest.manifest.files).length ||
        seenArtifactSymlinks.size !==
          Object.keys(loadedManifest.manifest.symlinks).length ||
        seenArtifactDirs.size !==
          Object.keys(loadedManifest.manifest.dirs).length
      )
        return undefined;
    }

    // Account for every link to every file inode within this authorized deletion plan so
    // external hard links to tracked files or build artifacts are always rejected, while
    // internal Cargo hard links (e.g. target/release/<bin> <-> target/release/deps/<bin>-<hash>)
    // remain eligible only when all links live inside this verified plan.
    const inodePlanCounts = new Map<string, bigint>();
    for (const f of planFiles) {
      if (f.isSymlink) continue;
      const key = String(f.fileIdentity.dev) + ":" + String(f.fileIdentity.ino);
      inodePlanCounts.set(key, (inodePlanCounts.get(key) ?? 0n) + 1n);
    }
    for (const f of planFiles) {
      if (f.isSymlink) {
        if (f.fileIdentity.expectedNlink !== 1n) return undefined;
        continue;
      }
      const key = String(f.fileIdentity.dev) + ":" + String(f.fileIdentity.ino);
      const count = inodePlanCounts.get(key) ?? 0n;
      if (f.parentDir === worktreeDir && f.name === ".git") {
        if (count !== 1n || f.fileIdentity.expectedNlink !== 1n)
          return undefined;
        continue;
      }
      if (count === 0n || f.fileIdentity.expectedNlink !== count)
        return undefined;
    }

    planFiles.sort(
      (a, b) => b.parentDir.split(sep).length - a.parentDir.split(sep).length,
    );
    planDirs.sort(
      (a, b) => b.dirPath.split(sep).length - a.dirPath.split(sep).length,
    );
    return {
      files: planFiles,
      dirs: planDirs,
      manifestSnapshot,
    };
  } catch {
    // coercion-ok: fail closed and preserve worktree if working-tree cleanliness cannot be verified
    return undefined;
  }
}

function inspectWorktreeAdminDir(
  common: string,
  gitDir: string,
  expected: {
    commit: string;
    expectedDotGitPath: string;
    expectedGitdirFileIdentity?: [string, string];
    adminDirDev: string;
    adminDirIno: string;
    adminOwnerMarkerIdentity: [string, string];
    adminCommondir: string;
    adminOrigHead: string | null;
    adminLogsHeadSha256: string | null;
    adminSubdirs: Record<string, [string, string]>;
    adminFiles: Record<string, [string, string]>;
  },
): VerifiedDeletionPlan | undefined {
  try {
    const worktreesDir = ownedSubdir(common, "worktrees");
    if (!worktreesDir || !gitDir.startsWith(worktreesDir + sep))
      return undefined;
    const adminName = gitDir.slice(worktreesDir.length + sep.length);
    if (!adminName || adminName.includes(sep)) return undefined;
    const worktreesIdentity = inspectNoFollowDirectoryHandle(
      common,
      "worktrees",
      worktreesDir,
    );
    const gitDirIdentity = inspectNoFollowDirectoryHandle(
      worktreesDir,
      adminName,
      gitDir,
      { dev: expected.adminDirDev, ino: expected.adminDirIno },
    );
    if (!worktreesIdentity || !gitDirIdentity) return undefined;

    const files: VerifiedDeletionFile[] = [];
    const dirs: VerifiedDeletionDir[] = [
      {
        parentParentDir: common,
        parentName: "worktrees",
        parentDir: worktreesDir,
        parentIdentity: worktreesIdentity,
        name: adminName,
        dirPath: gitDir,
        dirIdentity: gitDirIdentity,
      },
    ];

    let sawOrigHead = false;
    let sawLogsHead = false;
    let sawAdminOwnerMarker = false;
    let sawGitdir = false;
    const seenAdminFiles = new Set<string>();
    const seenAdminSubdirs = new Set<string>();
    const entries = readStrictUtf8Entries(gitDir);
    if (!entries) return undefined;
    for (const name of entries) {
      const fullPath = join(gitDir, name);
      const st = lstatSync(fullPath, { bigint: true });
      if (st.isSymbolicLink()) return undefined;
      if (st.isFile()) {
        if (!allowedWorktreeAdminFiles.has(name)) return undefined;
        // Reject multiply-linked administrative files to prevent touching external hard-linked aliases.
        if (st.nlink !== 1n) return undefined;
        if (name === adminOwnerFileName) {
          if (
            String(st.dev) !== expected.adminOwnerMarkerIdentity[0] ||
            String(st.ino) !== expected.adminOwnerMarkerIdentity[1]
          )
            return undefined;
          sawAdminOwnerMarker = true;
        } else if (name === "gitdir") {
          sawGitdir = true;
          const rawGitdir = readFileSync(fullPath, "utf8").trim();
          if (
            !rawGitdir ||
            resolve(gitDir, rawGitdir) !== expected.expectedDotGitPath
          )
            return undefined;
          const expectedGitdirId =
            expected.expectedGitdirFileIdentity ?? expected.adminFiles.gitdir;
          if (
            !expectedGitdirId ||
            String(st.dev) !== expectedGitdirId[0] ||
            String(st.ino) !== expectedGitdirId[1]
          )
            return undefined;
          seenAdminFiles.add("gitdir");
        } else {
          if (!Object.hasOwn(expected.adminFiles, name)) return undefined;
          const expectedFileId = expected.adminFiles[name];
          if (
            !expectedFileId ||
            String(st.dev) !== expectedFileId[0] ||
            String(st.ino) !== expectedFileId[1]
          )
            return undefined;
          seenAdminFiles.add(name);
        }
        if (name === "HEAD") {
          if (readFileSync(fullPath, "utf8").trim() !== expected.commit)
            return undefined;
        } else if (name === "ORIG_HEAD") {
          sawOrigHead = true;
          if (
            expected.adminOrigHead === null ||
            readFileSync(fullPath, "utf8").trim() !== expected.adminOrigHead
          )
            return undefined;
        } else if (name === "commondir") {
          if (readFileSync(fullPath, "utf8").trim() !== expected.adminCommondir)
            return undefined;
        }
        files.push({
          parentParentDir: worktreesDir,
          parentName: adminName,
          parentDir: gitDir,
          parentIdentity: gitDirIdentity,
          name,
          fileIdentity: {
            dev: st.dev,
            ino: st.ino,
            size: st.size,
            mtimeNs: st.mtimeNs,
            ctimeNs: st.ctimeNs,
            mode: st.mode,
            expectedNlink: 1n,
          },
          isSymlink: false,
        });
      } else if (st.isDirectory()) {
        if (name === "logs") {
          if (!Object.hasOwn(expected.adminSubdirs, "logs")) return undefined;
          const expectedLogs = expected.adminSubdirs.logs;
          if (!expectedLogs) return undefined;
          const logsIdentity = inspectNoFollowDirectoryHandle(
            gitDir,
            "logs",
            fullPath,
            { dev: expectedLogs[0], ino: expectedLogs[1] },
          );
          if (!logsIdentity) return undefined;
          seenAdminSubdirs.add("logs");
          dirs.push({
            parentParentDir: worktreesDir,
            parentName: adminName,
            parentDir: gitDir,
            parentIdentity: gitDirIdentity,
            name: "logs",
            dirPath: fullPath,
            dirIdentity: logsIdentity,
          });
          const logEntries = readStrictUtf8Entries(fullPath);
          if (!logEntries) return undefined;
          for (const logName of logEntries) {
            if (logName !== "HEAD") return undefined;
            const logFile = join(fullPath, logName);
            const logStat = lstatSync(logFile, { bigint: true });
            if (
              logStat.isSymbolicLink() ||
              !logStat.isFile() ||
              logStat.nlink !== 1n
            )
              return undefined;
            if (!Object.hasOwn(expected.adminFiles, "logs/HEAD"))
              return undefined;
            const expectedLogId = expected.adminFiles["logs/HEAD"];
            if (
              !expectedLogId ||
              String(logStat.dev) !== expectedLogId[0] ||
              String(logStat.ino) !== expectedLogId[1]
            )
              return undefined;
            seenAdminFiles.add("logs/HEAD");
            sawLogsHead = true;
            if (
              expected.adminLogsHeadSha256 === null ||
              sha256RegularFile(logFile) !== expected.adminLogsHeadSha256
            )
              return undefined;
            files.push({
              parentParentDir: gitDir,
              parentName: "logs",
              parentDir: fullPath,
              parentIdentity: logsIdentity,
              name: logName,
              fileIdentity: {
                dev: logStat.dev,
                ino: logStat.ino,
                size: logStat.size,
                mtimeNs: logStat.mtimeNs,
                ctimeNs: logStat.ctimeNs,
                mode: logStat.mode,
                expectedNlink: 1n,
              },
              isSymlink: false,
            });
          }
        } else if (name === "refs") {
          if (!Object.hasOwn(expected.adminSubdirs, "refs")) return undefined;
          const expectedRefs = expected.adminSubdirs.refs;
          if (!expectedRefs) return undefined;
          const refsIdentity = inspectNoFollowDirectoryHandle(
            gitDir,
            "refs",
            fullPath,
            { dev: expectedRefs[0], ino: expectedRefs[1] },
          );
          if (!refsIdentity) return undefined;
          seenAdminSubdirs.add("refs");
          dirs.push({
            parentParentDir: worktreesDir,
            parentName: adminName,
            parentDir: gitDir,
            parentIdentity: gitDirIdentity,
            name: "refs",
            dirPath: fullPath,
            dirIdentity: refsIdentity,
          });
          const refEntries = readStrictUtf8Entries(fullPath);
          if (!refEntries) return undefined;
          for (const refSub of refEntries) {
            const subKey = "refs/" + refSub;
            if (
              !allowedWorktreeRefsSubdirs.has(refSub) ||
              !Object.hasOwn(expected.adminSubdirs, subKey)
            )
              return undefined;
            const expectedSub = expected.adminSubdirs[subKey];
            if (!expectedSub) return undefined;
            const subPath = join(fullPath, refSub);
            const subStat = lstatSync(subPath, { bigint: true });
            if (subStat.isSymbolicLink() || !subStat.isDirectory())
              return undefined;
            const subIdentity = inspectNoFollowDirectoryHandle(
              fullPath,
              refSub,
              subPath,
              { dev: expectedSub[0], ino: expectedSub[1] },
            );
            if (!subIdentity) return undefined;
            seenAdminSubdirs.add(subKey);
            const subEntries = readStrictUtf8Entries(subPath);
            if (!subEntries || subEntries.length !== 0) return undefined;
            dirs.push({
              parentParentDir: gitDir,
              parentName: "refs",
              parentDir: fullPath,
              parentIdentity: refsIdentity,
              name: refSub,
              dirPath: subPath,
              dirIdentity: subIdentity,
            });
          }
        } else {
          return undefined;
        }
      } else {
        return undefined;
      }
    }
    if (!sawAdminOwnerMarker || !sawGitdir) return undefined;
    if (expected.adminOrigHead !== null && !sawOrigHead) return undefined;
    if (expected.adminLogsHeadSha256 !== null && !sawLogsHead) return undefined;
    if (seenAdminFiles.size !== Object.keys(expected.adminFiles).length)
      return undefined;
    if (seenAdminSubdirs.size !== Object.keys(expected.adminSubdirs).length)
      return undefined;
    files.sort(
      (a, b) => b.parentDir.split(sep).length - a.parentDir.split(sep).length,
    );
    dirs.sort(
      (a, b) => b.dirPath.split(sep).length - a.dirPath.split(sep).length,
    );
    return { files, dirs };
  } catch {
    // coercion-ok: fail closed when worktree administrative directory contains unexpected entries
    return undefined;
  }
}

export function executeVerifiedDeletionPlan(
  plan: VerifiedDeletionPlan,
  beforeRootRmdir?: () => void,
) {
  // Enforce self-contained link-count accounting across the plan before unlinking anything:
  // every link to every planned file inode must belong to this plan (zero external aliases).
  const planInodeCounts = new Map<string, bigint>();
  for (const f of plan.files) {
    if (f.isSymlink) {
      if (f.fileIdentity.expectedNlink !== 1n) return false;
      continue;
    }
    const key = String(f.fileIdentity.dev) + ":" + String(f.fileIdentity.ino);
    planInodeCounts.set(key, (planInodeCounts.get(key) ?? 0n) + 1n);
  }
  for (const f of plan.files) {
    if (f.isSymlink) continue;
    const key = String(f.fileIdentity.dev) + ":" + String(f.fileIdentity.ino);
    const count = planInodeCounts.get(key) ?? 0n;
    if (count === 0n || f.fileIdentity.expectedNlink !== count) return false;
  }

  const unlinkedByInode = new Map<string, bigint>();
  for (const f of plan.files) {
    const pinnedParent = openPinnedNoFollowDirectory(
      f.parentParentDir,
      f.parentName,
      f.parentDir,
      f.parentIdentity,
    );
    if (!pinnedParent) return false;
    try {
      const fullPath = join(f.parentDir, f.name);
      const inodeKey =
        String(f.fileIdentity.dev) + ":" + String(f.fileIdentity.ino);
      const alreadyUnlinked = f.isSymlink
        ? 0n
        : (unlinkedByInode.get(inodeKey) ?? 0n);
      const expectedRemainingNlink =
        f.fileIdentity.expectedNlink - alreadyUnlinked;
      if (expectedRemainingNlink < 1n) return false;
      const live = lstatSync(fullPath, { bigint: true });
      const kindMatches = f.isSymlink
        ? live.isSymbolicLink()
        : !live.isSymbolicLink() && live.isFile();
      const ctimeMatches =
        alreadyUnlinked === 0n
          ? live.ctimeNs === f.fileIdentity.ctimeNs
          : live.ctimeNs >= f.fileIdentity.ctimeNs;
      if (
        !kindMatches ||
        live.dev !== f.fileIdentity.dev ||
        live.ino !== f.fileIdentity.ino ||
        live.size !== f.fileIdentity.size ||
        live.mtimeNs !== f.fileIdentity.mtimeNs ||
        !ctimeMatches ||
        live.mode !== f.fileIdentity.mode ||
        live.nlink !== expectedRemainingNlink
      )
        return false;
      unlinkSync(fullPath);
      if (!f.isSymlink) {
        unlinkedByInode.set(inodeKey, alreadyUnlinked + 1n);
      }
    } catch {
      // coercion-ok: stop deletion immediately if any verified file changed or cannot be unlinked
      return false;
    } finally {
      pinnedParent.close();
    }
  }
  for (let i = 0; i < plan.dirs.length; i += 1) {
    const d = plan.dirs[i];
    if (!d) return false;
    const pinnedParent = openPinnedNoFollowDirectory(
      d.parentParentDir,
      d.parentName,
      d.parentDir,
      d.parentIdentity,
    );
    if (!pinnedParent) return false;
    try {
      if (i === plan.dirs.length - 1) beforeRootRmdir?.();
      const live = lstatSync(d.dirPath, { bigint: true });
      if (
        live.isSymbolicLink() ||
        !live.isDirectory() ||
        String(live.dev) !== d.dirIdentity.dev ||
        String(live.ino) !== d.dirIdentity.ino
      )
        return false;
      rmdirSync(d.dirPath);
    } catch {
      // coercion-ok: stop deletion immediately if any verified directory changed or is non-empty
      return false;
    } finally {
      pinnedParent.close();
    }
  }
  return true;
}

function updateVerifiedWorktreeGitdirPointer(
  common: string,
  gitDir: string,
  expectedAdminDirIdentity: DirectoryIdentity,
  expectedOldDotGit: string,
  newDotGit: string,
  expectedGitdirFileIdentity: [string, string],
  backupSlot?: {
    quarantineRoot: string;
    slotName: string;
    slot: string;
    slotIdentity: DirectoryIdentity;
    backupName: string;
  },
):
  | { dev: string; ino: string; backedUp: boolean; origSha256: string }
  | undefined {
  const worktreesDir = ownedSubdir(common, "worktrees");
  if (!worktreesDir || !gitDir.startsWith(worktreesDir + sep)) return undefined;
  const adminName = gitDir.slice(worktreesDir.length + sep.length);
  if (!adminName || adminName.includes(sep)) return undefined;
  const gitDirIdentity = inspectNoFollowDirectoryHandle(
    worktreesDir,
    adminName,
    gitDir,
    expectedAdminDirIdentity,
  );
  if (!gitDirIdentity) return undefined;
  const pointerFile = ownedRegularFile(gitDir, "gitdir");
  if (!pointerFile) return undefined;
  let readFd: number | undefined;
  let backedUp = false;
  let origStat: { dev: bigint; ino: bigint } | undefined;
  try {
    readFd = openSync(pointerFile, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(readFd, { bigint: true });
    const pathStat = lstatSync(pointerFile, { bigint: true });
    // Reject multiply-linked gitdir files so external hard links can never be affected.
    if (
      pathStat.isSymbolicLink() ||
      !fdStat.isFile() ||
      fdStat.nlink !== 1n ||
      pathStat.nlink !== 1n ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino ||
      String(fdStat.dev) !== expectedGitdirFileIdentity[0] ||
      String(fdStat.ino) !== expectedGitdirFileIdentity[1]
    )
      return undefined;
    origStat = { dev: fdStat.dev, ino: fdStat.ino };
    const rawBytes = readFileSync(readFd);
    closeSync(readFd);
    readFd = undefined;
    const origSha256 = createHash("sha256").update(rawBytes).digest("hex");
    const raw = rawBytes.toString("utf8").trim();
    if (!raw) return undefined;
    const resolved = resolve(gitDir, raw);
    if (resolved !== expectedOldDotGit) return undefined;
    let expectedNlink = 1n;
    if (backupSlot) {
      if (
        !inspectNoFollowDirectoryHandle(
          backupSlot.quarantineRoot,
          backupSlot.slotName,
          backupSlot.slot,
          backupSlot.slotIdentity,
        )
      )
        return undefined;
      const backupPath = join(backupSlot.slot, backupSlot.backupName);
      if (probeExactEnoent(backupPath) !== "enoent") return undefined;
      try {
        linkSync(pointerFile, backupPath);
        backedUp = true;
        expectedNlink = 2n;
      } catch {
        // coercion-ok: fail closed if the original gitdir inode backup cannot be established
        return undefined;
      }
    }
    const replaced = replaceVerifiedSingleLinkFile(
      worktreesDir,
      adminName,
      gitDir,
      gitDirIdentity,
      "gitdir",
      origStat,
      ".gitdir." + randomUUID() + ".tmp",
      newDotGit + "\n",
      expectedNlink,
    );
    if (!replaced) {
      if (backedUp && backupSlot) {
        unlinkVerifiedOwnedFile(
          backupSlot.quarantineRoot,
          backupSlot.slotName,
          backupSlot.slot,
          backupSlot.slotIdentity,
          backupSlot.backupName,
          { ...origStat, sha256: origSha256 },
          2n,
        );
      }
      return undefined;
    }
    return { ...replaced, backedUp, origSha256 };
  } catch {
    // coercion-ok: fail closed when gitdir pointer cannot be replaced safely
    if (backedUp && backupSlot && origStat) {
      unlinkVerifiedOwnedFile(
        backupSlot.quarantineRoot,
        backupSlot.slotName,
        backupSlot.slot,
        backupSlot.slotIdentity,
        backupSlot.backupName,
        origStat,
        2n,
      );
    }
    return undefined;
  } finally {
    if (readFd !== undefined) {
      try {
        closeSync(readFd);
      } catch {
        // coercion-ok: ignore close failure after gitdir pointer read
      }
    }
  }
}

function verifyBackedUpGitdirFile(
  gitDir: string,
  slot: string,
  backupName: string,
  expectedOrigGitdirId: [string, string],
  expectedOrigGitdirSha256: string,
  expectedOldDotGit: string,
) {
  let fd: number | undefined;
  try {
    const backupFile = ownedRegularFile(slot, backupName);
    if (!backupFile) return undefined;
    fd = openSync(backupFile, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(backupFile, { bigint: true });
    if (
      pathStat.isSymbolicLink() ||
      !fdStat.isFile() ||
      fdStat.nlink !== 1n ||
      pathStat.nlink !== 1n ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino ||
      String(fdStat.dev) !== expectedOrigGitdirId[0] ||
      String(fdStat.ino) !== expectedOrigGitdirId[1]
    )
      return undefined;
    const rawBytes = readFileSync(fd);
    const endStat = fstatSync(fd, { bigint: true });
    closeSync(fd);
    fd = undefined;
    if (
      BigInt(rawBytes.length) !== fdStat.size ||
      endStat.size !== fdStat.size ||
      endStat.mtimeNs !== fdStat.mtimeNs ||
      endStat.ctimeNs !== fdStat.ctimeNs ||
      endStat.mode !== fdStat.mode ||
      endStat.nlink !== 1n
    )
      return undefined;
    if (
      createHash("sha256").update(rawBytes).digest("hex") !==
      expectedOrigGitdirSha256
    )
      return undefined;
    const text = rawBytes.toString("utf8").trim();
    if (!text || resolve(gitDir, text) !== expectedOldDotGit) return undefined;
    return {
      backupFile,
      size: fdStat.size,
      mtimeNs: fdStat.mtimeNs,
      ctimeNs: fdStat.ctimeNs,
      mode: fdStat.mode,
    };
  } catch {
    // coercion-ok: reject unreadable or altered gitdir backup file
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after backup gitdir verification
      }
    }
  }
}

function restoreBackedUpWorktreeGitdirPointer(
  common: string,
  gitDir: string,
  expectedAdminDirIdentity: DirectoryIdentity,
  expectedQuarantinedGitdirId: [string, string],
  expectedQuarantinedDotGit: string,
  expectedOrigGitdirId: [string, string],
  expectedOrigGitdirSha256: string,
  expectedOldDotGit: string,
  quarantineRoot: string,
  slotName: string,
  slot: string,
  slotIdentity: DirectoryIdentity,
  backupName: string,
) {
  const worktreesDir = ownedSubdir(common, "worktrees");
  if (!worktreesDir || !gitDir.startsWith(worktreesDir + sep)) return false;
  const adminName = gitDir.slice(worktreesDir.length + sep.length);
  if (!adminName || adminName.includes(sep)) return false;
  const pinnedAdmin = openPinnedNoFollowDirectory(
    worktreesDir,
    adminName,
    gitDir,
    expectedAdminDirIdentity,
  );
  const pinnedSlot = openPinnedNoFollowDirectory(
    quarantineRoot,
    slotName,
    slot,
    slotIdentity,
  );
  if (!pinnedAdmin || !pinnedSlot) {
    pinnedAdmin?.close();
    pinnedSlot?.close();
    return false;
  }
  let ptrFd: number | undefined;
  try {
    const pointerFile = ownedRegularFile(gitDir, "gitdir");
    if (!pointerFile) return false;
    ptrFd = openSync(pointerFile, constants.O_RDONLY | constants.O_NOFOLLOW);
    const ptrStat = fstatSync(ptrFd, { bigint: true });
    const ptrPathStat = lstatSync(pointerFile, { bigint: true });
    if (
      ptrPathStat.isSymbolicLink() ||
      !ptrStat.isFile() ||
      ptrStat.nlink !== 1n ||
      ptrPathStat.nlink !== 1n ||
      ptrStat.dev !== ptrPathStat.dev ||
      ptrStat.ino !== ptrPathStat.ino ||
      String(ptrStat.dev) !== expectedQuarantinedGitdirId[0] ||
      String(ptrStat.ino) !== expectedQuarantinedGitdirId[1]
    )
      return false;
    const ptrText = readFileSync(ptrFd, "utf8").trim();
    closeSync(ptrFd);
    ptrFd = undefined;
    if (!ptrText || resolve(gitDir, ptrText) !== expectedQuarantinedDotGit)
      return false;
    const verifiedBackup = verifyBackedUpGitdirFile(
      gitDir,
      slot,
      backupName,
      expectedOrigGitdirId,
      expectedOrigGitdirSha256,
      expectedOldDotGit,
    );
    if (!verifiedBackup) return false;
    const liveBackup = lstatSync(verifiedBackup.backupFile, { bigint: true });
    if (
      liveBackup.isSymbolicLink() ||
      !liveBackup.isFile() ||
      liveBackup.nlink !== 1n ||
      String(liveBackup.dev) !== expectedOrigGitdirId[0] ||
      String(liveBackup.ino) !== expectedOrigGitdirId[1] ||
      liveBackup.size !== verifiedBackup.size ||
      liveBackup.mtimeNs !== verifiedBackup.mtimeNs ||
      liveBackup.ctimeNs !== verifiedBackup.ctimeNs ||
      liveBackup.mode !== verifiedBackup.mode
    )
      return false;
    renameSync(verifiedBackup.backupFile, pointerFile);
    return true;
  } catch {
    // coercion-ok: fail closed if original gitdir inode cannot be restored atomically
    return false;
  } finally {
    if (ptrFd !== undefined) {
      try {
        closeSync(ptrFd);
      } catch {
        // coercion-ok: ignore close failure after gitdir pointer check
      }
    }
    pinnedAdmin.close();
    pinnedSlot.close();
  }
}

function readReceiptWithIdentity(ownersRoot: string, receiptName: string) {
  const receiptFile = ownedRegularFile(ownersRoot, receiptName);
  if (!receiptFile) return undefined;
  let fd: number | undefined;
  try {
    fd = openSync(receiptFile, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    const pathStat = lstatSync(receiptFile, { bigint: true });
    if (
      !fdStat.isFile() ||
      pathStat.isSymbolicLink() ||
      fdStat.nlink !== 1n ||
      pathStat.nlink !== 1n ||
      fdStat.dev !== pathStat.dev ||
      fdStat.ino !== pathStat.ino
    )
      return undefined;
    const raw = readFileSync(fd);
    const sha256 = createHash("sha256").update(raw).digest("hex");
    const receipt = JSON.parse(
      raw.toString("utf8"),
    ) as Partial<LaunchOwnerReceipt>;
    return { receipt, dev: fdStat.dev, ino: fdStat.ino, sha256 };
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
  const {
    receipt,
    dev: receiptDev,
    ino: receiptIno,
    sha256: receiptSha256,
  } = loaded;
  if (!isStrictLaunchOwnerReceipt(receipt, commit, launchDir, common))
    return undefined;
  const dirIdentity: DirectoryIdentity = {
    dev: receipt.dirDev,
    ino: receipt.dirIno,
  };
  const adminDirIdentity: DirectoryIdentity = {
    dev: receipt.adminDirDev,
    ino: receipt.adminDirIno,
  };
  const adminMeta = {
    dotGitIdentity: receipt.dotGitIdentity,
    adminDirDev: receipt.adminDirDev,
    adminDirIno: receipt.adminDirIno,
    adminOwnerMarkerIdentity: receipt.adminOwnerMarkerIdentity,
    adminCommondir: receipt.adminCommondir,
    adminOrigHead: receipt.adminOrigHead,
    adminLogsHeadSha256: receipt.adminLogsHeadSha256,
    trackedDirs: receipt.trackedDirs,
    trackedFiles: receipt.trackedFiles,
    adminSubdirs: receipt.adminSubdirs,
    adminFiles: receipt.adminFiles,
    artifactManifest: receipt.artifactManifest,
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
      w.gitDir === receipt.gitDir &&
      (w.path === launchDir || w.canonical === launchDir),
  );
  if (!registered) return undefined;
  const gitDir = resolveWorktreeGitDir(launchDir, common);
  if (!gitDir || gitDir !== receipt.gitDir) return undefined;
  const worktreesDir = ownedSubdir(common, "worktrees");
  if (!worktreesDir || !gitDir.startsWith(worktreesDir + sep)) return undefined;
  const adminName = gitDir.slice(worktreesDir.length + sep.length);
  if (
    !adminName ||
    adminName.includes(sep) ||
    !inspectNoFollowDirectoryHandle(
      worktreesDir,
      adminName,
      gitDir,
      adminDirIdentity,
    )
  )
    return undefined;
  if (probePath(join(gitDir, "locked")) !== "missing") return undefined;
  if (
    !verifyAdminOwnerMarker(
      gitDir,
      receipt.generation,
      commit,
      launchDir,
      dirIdentity,
      adminMeta,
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
    dotGitIdentity: receipt.dotGitIdentity,
    adminDirDev: receipt.adminDirDev,
    adminDirIno: receipt.adminDirIno,
    adminOwnerMarkerIdentity: receipt.adminOwnerMarkerIdentity,
    adminCommondir: receipt.adminCommondir,
    adminOrigHead: receipt.adminOrigHead,
    adminLogsHeadSha256: receipt.adminLogsHeadSha256,
    trackedDirs: receipt.trackedDirs,
    trackedFiles: receipt.trackedFiles,
    adminSubdirs: receipt.adminSubdirs,
    adminFiles: receipt.adminFiles,
    artifactManifest: receipt.artifactManifest,
    receiptName,
    receiptDev,
    receiptIno,
    receiptSha256,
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
    dotGitIdentity: [string, string];
    adminDirDev: string;
    adminDirIno: string;
    adminOwnerMarkerIdentity: [string, string];
    adminCommondir: string;
    adminOrigHead: string | null;
    adminLogsHeadSha256: string | null;
    trackedDirs: Record<string, [string, string]>;
    trackedFiles: Record<string, [string, string]>;
    adminSubdirs: Record<string, [string, string]>;
    adminFiles: Record<string, [string, string]>;
    artifactManifest: [string, string, string] | null;
    receiptName: string;
    receiptDev: bigint;
    receiptIno: bigint;
    receiptSha256: string;
  },
  commit: string,
) {
  const loaded = readReceiptWithIdentity(ownersRoot, info.receiptName);
  if (!loaded) return false;
  const { receipt, dev, ino, sha256 } = loaded;
  return (
    dev === info.receiptDev &&
    ino === info.receiptIno &&
    sha256 === info.receiptSha256 &&
    Object.keys(receipt).length === launchOwnerReceiptKeys.size &&
    receipt.schemaVersion === 1 &&
    receipt.kind === "launch-worktree" &&
    receipt.generation === info.generation &&
    receipt.commit === commit &&
    receipt.path === info.launchDir &&
    receipt.gitDir === info.gitDir &&
    receipt.dirDev === info.dirDev &&
    receipt.dirIno === info.dirIno &&
    isValidIdentityTuple(receipt.dotGitIdentity) &&
    identityTuplesEqual(receipt.dotGitIdentity, info.dotGitIdentity) &&
    receipt.adminDirDev === info.adminDirDev &&
    receipt.adminDirIno === info.adminDirIno &&
    isValidIdentityTuple(receipt.adminOwnerMarkerIdentity) &&
    identityTuplesEqual(
      receipt.adminOwnerMarkerIdentity,
      info.adminOwnerMarkerIdentity,
    ) &&
    receipt.adminCommondir === info.adminCommondir &&
    receipt.adminOrigHead === info.adminOrigHead &&
    receipt.adminLogsHeadSha256 === info.adminLogsHeadSha256 &&
    isValidDirIdentityMap(receipt.trackedDirs, isValidRelativeDirPath) &&
    isValidDirIdentityMap(receipt.trackedFiles, isValidRelativeDirPath) &&
    isValidDirIdentityMap(receipt.adminSubdirs, isValidAdminSubdirKey) &&
    isValidDirIdentityMap(receipt.adminFiles, isValidAdminFileKey) &&
    dirIdentityMapsEqual(receipt.trackedDirs, info.trackedDirs) &&
    dirIdentityMapsEqual(receipt.trackedFiles, info.trackedFiles) &&
    dirIdentityMapsEqual(receipt.adminSubdirs, info.adminSubdirs) &&
    dirIdentityMapsEqual(receipt.adminFiles, info.adminFiles) &&
    isValidArtifactManifestBinding(receipt.artifactManifest) &&
    artifactManifestBindingsEqual(
      receipt.artifactManifest,
      info.artifactManifest,
    )
  );
}

const activeMarkerNameRe =
  /^([0-9a-f]{40})-(\d+)-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.json$/;
const activeMarkerKeys = new Set([
  "schemaVersion",
  "commit",
  "pid",
  "host",
  "boot",
]);

function activeLaunchCommits(common: string): Set<string> | undefined {
  const activePath = join(common, "agent-native", "launch-active");
  const activeState = probeExactEnoent(activePath);
  if (activeState === "enoent") return new Set();
  if (activeState === "error") return undefined;
  const activeRoot = ownedSubdir(common, "agent-native", "launch-active");
  if (!activeRoot) return undefined;
  const active = new Set<string>();
  const host = hostname();
  const boot = currentBoot();
  const entries = readStrictUtf8Entries(activeRoot);
  if (!entries) return undefined;
  try {
    for (const name of entries) {
      const nameMatch = activeMarkerNameRe.exec(name);
      if (!nameMatch?.[1] || !nameMatch[2]) return undefined;
      const expectedCommit = nameMatch[1];
      const expectedPid = Number(nameMatch[2]);
      if (!Number.isSafeInteger(expectedPid) || expectedPid <= 0)
        return undefined;
      const file = ownedRegularFile(activeRoot, name);
      if (!file) return undefined;
      const st = lstatSync(file, { bigint: true });
      if (st.isSymbolicLink() || !st.isFile() || st.nlink !== 1n)
        return undefined;
      let rawMarker: unknown;
      try {
        rawMarker = json(file);
      } catch {
        // coercion-ok: fail closed when an active-launch marker cannot be parsed
        return undefined;
      }
      if (!isPlainObject(rawMarker)) return undefined;
      const keys = Object.keys(rawMarker);
      if (
        keys.length !== activeMarkerKeys.size ||
        !keys.every((k) => activeMarkerKeys.has(k))
      )
        return undefined;
      const marker = rawMarker as Partial<ActiveLaunchMarker>;
      if (
        marker.schemaVersion !== 1 ||
        marker.commit !== expectedCommit ||
        marker.pid !== expectedPid ||
        typeof marker.host !== "string" ||
        (marker.boot !== null && typeof marker.boot !== "string")
      )
        return undefined;
      if (marker.host === host && boot && marker.boot === boot) {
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
  const home = homedir();
  const cliStateRoot = stateHome();
  const desktopRoot = resolve(
    process.env.T3CODE_HOME?.trim() || join(home, ".agent-native-desktop"),
  );
  const paths = [
    join(home, ".agent-native"),
    cliStateRoot,
    join(cliStateRoot, "apps"),
    desktopRoot,
    join(desktopRoot, "userdata"),
    join(desktopRoot, "userdata", "launcher-packages"),
  ];
  for (const p of paths) {
    const state = probeExactEnoent(p);
    if (state === "error") return false;
    if (state === "present") {
      try {
        const st = lstatSync(p);
        if (st.isSymbolicLink() || !st.isDirectory()) return false;
      } catch {
        // coercion-ok: fail closed if registry root cannot be statted
        return false;
      }
    }
  }
  return true;
}

function collectRefsFromGitDir(
  repoRoot: string,
  gitDir: string,
  keep: Set<string>,
  onlyPrivateWorktreeRefs: boolean,
) {
  const args = [
    "--git-dir",
    gitDir,
    "for-each-ref",
    "--format=%(refname)%00%(objecttype)%00%(objectname)%00%(*objecttype)%00%(*objectname)",
    ...(onlyPrivateWorktreeRefs
      ? ["refs/worktree/", "refs/bisect/", "refs/rewritten/"]
      : []),
  ];
  const refs = strictGit(repoRoot, args);
  if (refs === undefined) return false;
  for (const line of refs.split("\n")) {
    if (!line) continue;
    const parts = line.split("\0");
    if (parts.length !== 5) return false;
    const [refName, objType, objOid, peeledType, peeledOid] = parts;
    if (!refName || !objType || !objOid || !oid(objOid)) return false;
    if (refName.startsWith("refs/heads/agent-native/mods/")) {
      if (
        objType !== "commit" ||
        strictGit(repoRoot, ["--git-dir", gitDir, "cat-file", "-t", objOid]) !==
          "commit"
      )
        return false;
      keep.add(objOid);
      continue;
    }
    if (objType === "commit") {
      if (
        strictGit(repoRoot, ["--git-dir", gitDir, "cat-file", "-t", objOid]) !==
        "commit"
      )
        return false;
      keep.add(objOid);
    } else if (objType === "tag") {
      if (!peeledOid || !oid(peeledOid)) return false;
      if (peeledType === "commit") {
        if (
          strictGit(repoRoot, [
            "--git-dir",
            gitDir,
            "cat-file",
            "-t",
            peeledOid,
          ]) !== "commit"
        )
          return false;
        keep.add(peeledOid);
      } else if (peeledType === "tag") {
        const peeledTarget = strictGit(repoRoot, [
          "--git-dir",
          gitDir,
          "rev-parse",
          "--verify",
          objOid + "^{}",
        ]);
        if (!peeledTarget || !oid(peeledTarget)) return false;
        const peeledTargetType = strictGit(repoRoot, [
          "--git-dir",
          gitDir,
          "cat-file",
          "-t",
          peeledTarget,
        ]);
        if (!peeledTargetType) return false;
        if (peeledTargetType === "commit") keep.add(peeledTarget);
      }
    }
  }
  return true;
}

function referencedCommits(
  repoRoot: string,
  common: string,
  worktrees: WorktreeEntry[],
  excludedGitDirs: Set<string>,
  keepCommit?: string,
) {
  const keep = new Set<string>();
  if (keepCommit && oid(keepCommit)) keep.add(keepCommit);
  const head = strictGit(repoRoot, ["rev-parse", "HEAD"]);
  if (
    !head ||
    !oid(head) ||
    strictGit(repoRoot, ["cat-file", "-t", head]) !== "commit"
  )
    return undefined;
  keep.add(head);
  if (!collectRefsFromGitDir(repoRoot, common, keep, false)) return undefined;
  for (const wt of worktrees) {
    if (excludedGitDirs.has(wt.gitDir)) continue;
    if (wt.bare) continue;
    if (!oid(wt.head)) return undefined;
    keep.add(wt.head);
    if (
      wt.gitDir !== common &&
      !collectRefsFromGitDir(repoRoot, wt.gitDir, keep, true)
    )
      return undefined;
  }
  const active = activeLaunchCommits(common);
  if (!active) return undefined;
  for (const commit of active) keep.add(commit);
  if (!registryRootsAccessible()) return undefined;
  const cli = cliApps({ all: true, strict: true });
  const desktopWarnings: string[] = [];
  const desktop = desktopApps(desktopWarnings, undefined, {
    deduplicate: false,
    strict: true,
  });
  // Any unreadable app registration creates uncertainty about whether another install shares this repo.
  if (cli.warnings.length || desktopWarnings.length) return undefined;
  for (const inst of [...cli.apps, ...desktop]) {
    if ("base" in inst && inst.base && oid(inst.base)) {
      keep.add(inst.base);
    }
    if (probePath(inst.root) !== "present") return undefined;
    const inspected = inspectGitRepo(inst.root);
    if (inspected.kind === "error") return undefined;
    if (inspected.kind === "non-git" || inspected.common !== common) continue;
    const instHead = strictGit(inspected.root, ["rev-parse", "HEAD"]);
    if (
      !instHead ||
      !oid(instHead) ||
      strictGit(inspected.root, ["cat-file", "-t", instHead]) !== "commit"
    )
      return undefined;
    keep.add(instHead);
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
    expectedFileIdentity?: { dev: bigint; ino: bigint; sha256?: string };
    expectedOwnersIdentity?: DirectoryIdentity;
  },
) {
  const ownersParent = dirname(ownersRoot);
  const ownersName = basename(ownersRoot);
  const ownersIdentity = inspectNoFollowDirectoryHandle(
    ownersParent,
    ownersName,
    ownersRoot,
    options?.expectedOwnersIdentity,
  );
  if (!ownersIdentity) return false;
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
    if (st.isSymbolicLink() || !st.isFile() || st.nlink !== 1n) return false;
    if (
      options?.expectedFileIdentity &&
      (st.dev !== options.expectedFileIdentity.dev ||
        st.ino !== options.expectedFileIdentity.ino)
    )
      return false;
    srcStat = { dev: st.dev, ino: st.ino };
  } catch {
    // coercion-ok: leave metadata file untouched if stat fails
    return false;
  }
  const stagedName =
    options?.stagedName ?? prefix + "-" + randomUUID() + ".json";
  const staged = join(quarantineSlot, stagedName);
  if (probeExactEnoent(staged) !== "enoent") return false;
  const pinnedSlotForStage = openPinnedNoFollowDirectory(
    quarantineRoot,
    slotName,
    quarantineSlot,
    slotIdentity,
  );
  const pinnedOwnersForStage = openPinnedNoFollowDirectory(
    ownersParent,
    ownersName,
    ownersRoot,
    ownersIdentity,
  );
  if (!pinnedSlotForStage || !pinnedOwnersForStage) {
    pinnedSlotForStage?.close();
    pinnedOwnersForStage?.close();
    return false;
  }
  try {
    // Atomic exclusive hardlink into pinned quarantine slot: fails on EEXIST and never overwrites.
    linkSync(srcFile, staged);
  } catch {
    // coercion-ok: leave metadata file untouched if exclusive staging link fails
    return false;
  } finally {
    pinnedSlotForStage.close();
    pinnedOwnersForStage.close();
  }
  let fd: number | undefined;
  let retired = false;
  let pinnedOwnersForUnlink:
    | { identity: DirectoryIdentity; close: () => void }
    | undefined;
  let pinnedSlotForUnlink:
    | { identity: DirectoryIdentity; close: () => void }
    | undefined;
  try {
    options?.afterStage?.(staged);
    if (
      !inspectNoFollowDirectoryHandle(
        quarantineRoot,
        slotName,
        quarantineSlot,
        slotIdentity,
      )
    )
      return false;
    fd = openSync(staged, constants.O_RDONLY | constants.O_NOFOLLOW);
    const fdStat = fstatSync(fd, { bigint: true });
    if (
      !fdStat.isFile() ||
      fdStat.nlink !== 2n ||
      fdStat.dev !== srcStat.dev ||
      fdStat.ino !== srcStat.ino
    )
      return false;
    const raw = readFileSync(fd);
    if (
      options?.expectedFileIdentity?.sha256 !== undefined &&
      createHash("sha256").update(raw).digest("hex") !==
        options.expectedFileIdentity.sha256
    )
      return false;
    const parsed = JSON.parse(raw.toString("utf8")) as unknown;
    if (!isPlainObject(parsed)) return false;
    if (!matches(parsed)) return false;
    pinnedSlotForUnlink = openPinnedNoFollowDirectory(
      quarantineRoot,
      slotName,
      quarantineSlot,
      slotIdentity,
    );
    pinnedOwnersForUnlink = openPinnedNoFollowDirectory(
      ownersParent,
      ownersName,
      ownersRoot,
      ownersIdentity,
    );
    if (!pinnedSlotForUnlink || !pinnedOwnersForUnlink) return false;
    const liveStat = lstatSync(srcFile, { bigint: true });
    if (
      liveStat.isSymbolicLink() ||
      !liveStat.isFile() ||
      liveStat.nlink !== 2n ||
      liveStat.dev !== srcStat.dev ||
      liveStat.ino !== srcStat.ino
    )
      return false;
    unlinkSync(srcFile);
    retired = true;
    return true;
  } catch {
    // coercion-ok: preserve metadata file on any verification or unlink error
    return false;
  } finally {
    pinnedOwnersForUnlink?.close();
    pinnedSlotForUnlink?.close();
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // coercion-ok: ignore close failure after metadata verification
      }
    }
    unlinkVerifiedOwnedFile(
      quarantineRoot,
      slotName,
      quarantineSlot,
      slotIdentity,
      stagedName,
      srcStat,
      retired ? 1n : 2n,
    );
  }
}

function retireOwnedArtifactManifest(
  ownersRoot: string,
  ownersIdentity: DirectoryIdentity,
  manifestName: string,
  quarantineRoot: string,
  slotName: string,
  quarantineSlot: string,
  slotIdentity: DirectoryIdentity,
  expected: {
    generation: string;
    commit: string;
    path: string;
    fileIdentity: { dev: bigint; ino: bigint; sha256: string };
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
      isStrictLaunchArtifactManifest(parsed, {
        generation: expected.generation,
        commit: expected.commit,
        launchDir: expected.path,
      }),
    {
      expectedFileIdentity: expected.fileIdentity,
      expectedOwnersIdentity: ownersIdentity,
    },
  );
}

function retireOwnedReceipt(
  common: string,
  ownersRoot: string,
  ownersIdentity: DirectoryIdentity,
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
    dotGitIdentity: [string, string];
    adminDirDev: string;
    adminDirIno: string;
    adminOwnerMarkerIdentity: [string, string];
    adminCommondir: string;
    adminOrigHead: string | null;
    adminLogsHeadSha256: string | null;
    trackedDirs: Record<string, [string, string]>;
    trackedFiles: Record<string, [string, string]>;
    adminSubdirs: Record<string, [string, string]>;
    adminFiles: Record<string, [string, string]>;
    artifactManifest: [string, string, string] | null;
    fileIdentity: { dev: bigint; ino: bigint; sha256: string };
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
      isStrictLaunchOwnerReceipt(
        parsed as Partial<LaunchOwnerReceipt>,
        expected.commit,
        expected.path,
        common,
      ) &&
      parsed.generation === expected.generation &&
      parsed.gitDir === expected.gitDir &&
      parsed.dirDev === expected.dirDev &&
      parsed.dirIno === expected.dirIno &&
      identityTuplesEqual(
        parsed.dotGitIdentity as [string, string],
        expected.dotGitIdentity,
      ) &&
      parsed.adminDirDev === expected.adminDirDev &&
      parsed.adminDirIno === expected.adminDirIno &&
      identityTuplesEqual(
        parsed.adminOwnerMarkerIdentity as [string, string],
        expected.adminOwnerMarkerIdentity,
      ) &&
      parsed.adminCommondir === expected.adminCommondir &&
      parsed.adminOrigHead === expected.adminOrigHead &&
      parsed.adminLogsHeadSha256 === expected.adminLogsHeadSha256 &&
      dirIdentityMapsEqual(
        parsed.trackedDirs as Record<string, [string, string]>,
        expected.trackedDirs,
      ) &&
      dirIdentityMapsEqual(
        parsed.trackedFiles as Record<string, [string, string]>,
        expected.trackedFiles,
      ) &&
      dirIdentityMapsEqual(
        parsed.adminSubdirs as Record<string, [string, string]>,
        expected.adminSubdirs,
      ) &&
      dirIdentityMapsEqual(
        parsed.adminFiles as Record<string, [string, string]>,
        expected.adminFiles,
      ) &&
      artifactManifestBindingsEqual(
        parsed.artifactManifest as [string, string, string] | null,
        expected.artifactManifest,
      ),
    {
      expectedFileIdentity: expected.fileIdentity,
      expectedOwnersIdentity: ownersIdentity,
    },
  );
}

function removeVerifiedEmptyDir(
  parentDir: string,
  name: string,
  dirPath: string,
  expectedIdentity: DirectoryIdentity,
) {
  const pinned = openPinnedNoFollowDirectory(
    parentDir,
    name,
    dirPath,
    expectedIdentity,
  );
  if (!pinned) return;
  try {
    const live = lstatSync(dirPath, { bigint: true });
    if (
      live.isSymbolicLink() ||
      !live.isDirectory() ||
      String(live.dev) !== expectedIdentity.dev ||
      String(live.ino) !== expectedIdentity.ino
    )
      return;
    rmdirSync(dirPath);
  } catch {
    // coercion-ok: leave non-empty, substituted, or already-removed directory untouched
  } finally {
    pinned.close();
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
      const agentNativeDir = ownedSubdir(common, "agent-native");
      const launchRoot = ownedSubdir(common, "agent-native", "launch");
      const ownersRoot = ownedSubdir(common, "agent-native", "launch-owners");
      const ownersRootIdentity =
        ownersRoot && agentNativeDir
          ? inspectNoFollowDirectoryHandle(
              agentNativeDir,
              "launch-owners",
              ownersRoot,
            )
          : undefined;
      const candidates = oidDirectories(launchRoot);
      if (
        !candidates.length ||
        !agentNativeDir ||
        !launchRoot ||
        !ownersRoot ||
        !ownersRootIdentity
      )
        return { pruned: [] as string[], kept: candidates };
      const worktrees = listWorktrees(repoRoot, common);
      if (!worktrees) return { pruned: [] as string[], kept: candidates };

      const verified = new Map<
        string,
        {
          launchDir: string;
          gitDir: string;
          generation: string;
          dirDev: string;
          dirIno: string;
          dotGitIdentity: [string, string];
          adminDirDev: string;
          adminDirIno: string;
          adminOwnerMarkerIdentity: [string, string];
          adminCommondir: string;
          adminOrigHead: string | null;
          adminLogsHeadSha256: string | null;
          trackedDirs: Record<string, [string, string]>;
          trackedFiles: Record<string, [string, string]>;
          adminSubdirs: Record<string, [string, string]>;
          adminFiles: Record<string, [string, string]>;
          artifactManifest: [string, string, string] | null;
          receiptName: string;
          receiptDev: bigint;
          receiptIno: bigint;
          receiptSha256: string;
        }
      >();
      const ownedLaunchGitDirs = new Set<string>();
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
          ownedLaunchGitDirs.add(info.gitDir);
        }
      }
      if (!verified.size) return { pruned: [] as string[], kept: candidates };

      const keep = referencedCommits(
        repoRoot,
        common,
        worktrees,
        ownedLaunchGitDirs,
        options.keepCommit,
      );
      if (!keep) return { pruned: [] as string[], kept: candidates };

      const inspectRunning = options.runningProcesses ?? collectRunningUsage;
      const usage = inspectRunning();
      if (!usage) return { pruned: [] as string[], kept: candidates };

      const quarantinePath = join(common, "agent-native", "launch-quarantine");
      const quarantineProbe = probePath(quarantinePath);
      if (quarantineProbe === "error")
        return { pruned: [] as string[], kept: candidates };
      const quarantineExisted = quarantineProbe === "present";
      const quarantineRoot = ensurePrivateOwnedSubdir(
        common,
        "agent-native",
        "launch-quarantine",
      );
      if (!quarantineRoot) return { pruned: [] as string[], kept: candidates };
      const quarantineRootIdentity = inspectNoFollowDirectoryHandle(
        agentNativeDir,
        "launch-quarantine",
        quarantineRoot,
      );
      if (!quarantineRootIdentity)
        return { pruned: [] as string[], kept: candidates };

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
        const expectedAdminDirIdentity: DirectoryIdentity = {
          dev: info.adminDirDev,
          ino: info.adminDirIno,
        };
        const origGitdirIdentity = info.adminFiles.gitdir;
        if (!origGitdirIdentity) {
          kept.push(commit);
          continue;
        }
        const expectedAdmin = {
          commit,
          expectedDotGitPath: join(info.launchDir, ".git"),
          dotGitIdentity: info.dotGitIdentity,
          adminDirDev: info.adminDirDev,
          adminDirIno: info.adminDirIno,
          adminOwnerMarkerIdentity: info.adminOwnerMarkerIdentity,
          adminCommondir: info.adminCommondir,
          adminOrigHead: info.adminOrigHead,
          adminLogsHeadSha256: info.adminLogsHeadSha256,
          trackedDirs: info.trackedDirs,
          trackedFiles: info.trackedFiles,
          adminSubdirs: info.adminSubdirs,
          adminFiles: info.adminFiles,
          artifactManifest: info.artifactManifest,
        };
        const initialWorktreePlan =
          inspectNoFollowDirectoryHandle(
            launchRoot,
            commit,
            info.launchDir,
            expectedDirIdentity,
          ) && inspectWorktreeAdminDir(common, info.gitDir, expectedAdmin)
            ? inspectWorktreeCleanlinessAndBuildPlan(
                agentNativeDir,
                "launch",
                launchRoot,
                commit,
                info.launchDir,
                expectedDirIdentity,
                info.gitDir,
                common,
                ownersRoot,
                info,
                commit,
              )
            : undefined;
        if (!initialWorktreePlan?.manifestSnapshot) {
          kept.push(commit);
          continue;
        }
        const initialManifestSnapshot = initialWorktreePlan.manifestSnapshot;

        // Move into a freshly created empty private 0700 quarantine slot via renameSync
        // (never nesting into an existing directory), then atomically replace gitdir.
        const slotName = commit + "-" + randomUUID();
        const slot = join(quarantineRoot, slotName);
        mkdirSync(slot, { mode: 0o700 });
        const slotIdentity = inspectNoFollowDirectoryHandle(
          quarantineRoot,
          slotName,
          slot,
        );
        const slotEntries = slotIdentity
          ? readStrictUtf8Entries(slot)
          : undefined;
        const quarantinedDir = join(slot, commit);
        if (
          !slotIdentity ||
          !slotEntries ||
          slotEntries.length !== 0 ||
          probeExactEnoent(quarantinedDir) !== "enoent" ||
          !inspectNoFollowDirectoryHandle(
            launchRoot,
            commit,
            info.launchDir,
            expectedDirIdentity,
          )
        ) {
          if (slotIdentity) {
            removeVerifiedEmptyDir(
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
            );
          }
          kept.push(commit);
          continue;
        }
        try {
          renameSync(info.launchDir, quarantinedDir);
        } catch {
          // coercion-ok: preserve worktree if quarantine rename fails
          removeVerifiedEmptyDir(quarantineRoot, slotName, slot, slotIdentity);
          kept.push(commit);
          continue;
        }
        const backupGitdirName = ".orig-gitdir";
        const quarantinedGitdir =
          inspectNoFollowDirectoryHandle(
            quarantineRoot,
            slotName,
            slot,
            slotIdentity,
          ) &&
          inspectNoFollowDirectoryHandle(
            slot,
            commit,
            quarantinedDir,
            expectedDirIdentity,
          )
            ? updateVerifiedWorktreeGitdirPointer(
                common,
                info.gitDir,
                expectedAdminDirIdentity,
                join(info.launchDir, ".git"),
                join(quarantinedDir, ".git"),
                origGitdirIdentity,
                {
                  quarantineRoot,
                  slotName,
                  slot,
                  slotIdentity,
                  backupName: backupGitdirName,
                },
              )
            : undefined;
        if (!quarantinedGitdir) {
          // Roll back rename only if slot identity matches, destination is strictly ENOENT, and dir identity matches.
          try {
            if (
              ownedSubdir(common, "agent-native", "launch") === launchRoot &&
              inspectNoFollowDirectoryHandle(
                quarantineRoot,
                slotName,
                slot,
                slotIdentity,
              ) &&
              probeExactEnoent(info.launchDir) === "enoent" &&
              inspectNoFollowDirectoryHandle(
                slot,
                commit,
                quarantinedDir,
                expectedDirIdentity,
              )
            ) {
              renameSync(quarantinedDir, info.launchDir);
            }
          } catch {
            // coercion-ok: leave quarantined copy safely in slot if rollback rename fails
          }
          if (probeExactEnoent(quarantinedDir) === "enoent")
            removeVerifiedEmptyDir(
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
            );
          kept.push(commit);
          continue;
        }
        const quarantinedGitdirId: [string, string] = [
          quarantinedGitdir.dev,
          quarantinedGitdir.ino,
        ];
        const quarantinedAdminExpected = {
          ...expectedAdmin,
          expectedDotGitPath: join(quarantinedDir, ".git"),
          expectedGitdirFileIdentity: quarantinedGitdirId,
        };

        const restore = () => {
          try {
            // Revalidate launchRoot, original slotIdentity, strict destination ENOENT, directory
            // identity, BOTH Git worktree pointers, and admin ownership marker before restoring.
            if (ownedSubdir(common, "agent-native", "launch") !== launchRoot)
              return;
            if (
              !inspectNoFollowDirectoryHandle(
                quarantineRoot,
                slotName,
                slot,
                slotIdentity,
              )
            )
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
            if (resolveWorktreeGitDir(quarantinedDir, common) !== info.gitDir)
              return;
            if (
              !verifyAdminOwnerMarker(
                info.gitDir,
                info.generation,
                commit,
                info.launchDir,
                expectedDirIdentity,
                expectedAdmin,
              )
            )
              return;
            if (
              !verifyBackedUpGitdirFile(
                info.gitDir,
                slot,
                backupGitdirName,
                origGitdirIdentity,
                quarantinedGitdir.origSha256,
                join(info.launchDir, ".git"),
              )
            )
              return;
            renameSync(quarantinedDir, info.launchDir);
            const restoredPointer = restoreBackedUpWorktreeGitdirPointer(
              common,
              info.gitDir,
              expectedAdminDirIdentity,
              quarantinedGitdirId,
              join(quarantinedDir, ".git"),
              origGitdirIdentity,
              quarantinedGitdir.origSha256,
              join(info.launchDir, ".git"),
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
              backupGitdirName,
            );
            if (!restoredPointer) {
              // If the pointer could not be restored, move back into the verified quarantine slot if safe.
              if (
                inspectNoFollowDirectoryHandle(
                  quarantineRoot,
                  slotName,
                  slot,
                  slotIdentity,
                ) &&
                probeExactEnoent(quarantinedDir) === "enoent" &&
                inspectNoFollowDirectoryHandle(
                  launchRoot,
                  commit,
                  info.launchDir,
                  expectedDirIdentity,
                )
              ) {
                renameSync(info.launchDir, quarantinedDir);
              }
            }
          } catch {
            // coercion-ok: keep quarantined copy intact if restore fails
          }
          if (probeExactEnoent(quarantinedDir) === "enoent")
            removeVerifiedEmptyDir(
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
            );
        };

        // Revalidate inside per-candidate try/finally while holding O_NOFOLLOW directory descriptors
        // open on POSIX so the captured directory inode cannot be recycled during validation/removal.
        let deleted = false;
        let deletionStarted = false;
        let pinnedQuarantine:
          | { identity: DirectoryIdentity; close: () => void }
          | undefined;
        try {
          const slotStillMatches = !!inspectNoFollowDirectoryHandle(
            quarantineRoot,
            slotName,
            slot,
            slotIdentity,
          );
          pinnedQuarantine = slotStillMatches
            ? openPinnedNoFollowDirectory(
                slot,
                commit,
                quarantinedDir,
                expectedDirIdentity,
              )
            : undefined;
          const recheckUsage = inspectRunning();
          const freshWorktrees = listWorktrees(repoRoot, common);
          // Exclude only the verified quarantined candidate's admin gitDir during final reference collection.
          const freshKeep = freshWorktrees
            ? referencedCommits(
                repoRoot,
                common,
                freshWorktrees,
                new Set([info.gitDir]),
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
          const adminPlan =
            quarantinedGitDir === info.gitDir
              ? inspectWorktreeAdminDir(
                  common,
                  info.gitDir,
                  quarantinedAdminExpected,
                )
              : undefined;
          const worktreePlan =
            !!pinnedQuarantine &&
            !!inspectNoFollowDirectoryHandle(
              quarantineRoot,
              slotName,
              slot,
              slotIdentity,
            ) &&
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
              expectedAdmin,
            ) &&
            !!adminPlan
              ? inspectWorktreeCleanlinessAndBuildPlan(
                  quarantineRoot,
                  slotName,
                  slot,
                  commit,
                  quarantinedDir,
                  expectedDirIdentity,
                  info.gitDir,
                  common,
                  ownersRoot,
                  info,
                  commit,
                  slotIdentity,
                  initialManifestSnapshot,
                )
              : undefined;

          if (!worktreePlan || !adminPlan) continue;

          // Delete every verified file, symlink, and empty directory bottom-up with per-entry
          // parent + target identity verification — zero external `git worktree remove --force`
          // and zero recursive `rmSync`.
          deletionStarted = true;
          const removedWorktree = executeVerifiedDeletionPlan(
            worktreePlan,
            () => {
              if (process.platform === "win32") {
                pinnedQuarantine?.close();
                pinnedQuarantine = undefined;
              }
            },
          );
          if (
            removedWorktree &&
            probeExactEnoent(quarantinedDir) === "enoent"
          ) {
            const removedAdmin = executeVerifiedDeletionPlan(adminPlan);
            if (removedAdmin && probeExactEnoent(info.gitDir) === "enoent") {
              deleted = true;
              pruned.push(commit);
              unlinkVerifiedOwnedFile(
                quarantineRoot,
                slotName,
                slot,
                slotIdentity,
                backupGitdirName,
                {
                  dev: BigInt(origGitdirIdentity[0]),
                  ino: BigInt(origGitdirIdentity[1]),
                  sha256: quarantinedGitdir.origSha256,
                },
                1n,
              );
              retireOwnedReceipt(
                common,
                ownersRoot,
                ownersRootIdentity,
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
                  dotGitIdentity: info.dotGitIdentity,
                  adminDirDev: info.adminDirDev,
                  adminDirIno: info.adminDirIno,
                  adminOwnerMarkerIdentity: info.adminOwnerMarkerIdentity,
                  adminCommondir: info.adminCommondir,
                  adminOrigHead: info.adminOrigHead,
                  adminLogsHeadSha256: info.adminLogsHeadSha256,
                  trackedDirs: info.trackedDirs,
                  trackedFiles: info.trackedFiles,
                  adminSubdirs: info.adminSubdirs,
                  adminFiles: info.adminFiles,
                  artifactManifest: info.artifactManifest,
                  fileIdentity: {
                    dev: info.receiptDev,
                    ino: info.receiptIno,
                    sha256: info.receiptSha256,
                  },
                },
              );
              if (initialManifestSnapshot.present) {
                retireOwnedArtifactManifest(
                  ownersRoot,
                  ownersRootIdentity,
                  commit + "-" + info.generation + ".artifacts.json",
                  quarantineRoot,
                  slotName,
                  slot,
                  slotIdentity,
                  {
                    generation: info.generation,
                    commit,
                    path: info.launchDir,
                    fileIdentity: {
                      dev: initialManifestSnapshot.dev,
                      ino: initialManifestSnapshot.ino,
                      sha256: initialManifestSnapshot.sha256,
                    },
                  },
                );
              }
              pinnedQuarantine?.close();
              pinnedQuarantine = undefined;
              removeVerifiedEmptyDir(
                quarantineRoot,
                slotName,
                slot,
                slotIdentity,
              );
            }
          }
        } catch {
          // coercion-ok: restore quarantined worktree on any revalidation exception
        } finally {
          pinnedQuarantine?.close();
          if (!deleted) {
            if (!deletionStarted) restore();
            kept.push(commit);
          }
        }
      }
      if (!quarantineExisted) {
        removeVerifiedEmptyDir(
          agentNativeDir,
          "launch-quarantine",
          quarantineRoot,
          quarantineRootIdentity,
        );
      }
      return { pruned, kept };
    });
  } catch {
    // coercion-ok: fail closed and never turn an already-committed mod removal into an error
    return { pruned: [] as string[], kept: [] as string[] };
  }
}
