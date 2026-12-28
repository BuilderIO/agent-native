import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import {
  type AppCommands,
  type AppRunMode,
  clearSavedAppCommands,
  hasLaunchConsent,
  installedCommandFields,
  readManifestCommands,
  readSavedAppCommands,
  resolveExecutable,
  saveVerifiedAppCommands,
  selectRunPlan,
} from "./appCommands.ts";
import { type App, type Catalog, payload } from "./catalog.ts";
import { brandedFigCraft, figCraftLaunch } from "./figcraft.ts";
import { activeZedPid, brandedContent, nativeLaunch } from "./native.ts";
import { fetchRepo, origin, remoteLocation } from "./packages.ts";
import {
  activeSource,
  type Installed,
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
  hash,
  json,
  read,
  save,
  shellQuote,
  slug,
  command,
  rootOf,
} from "./runtime.ts";
import { toolEnvironment } from "./toolchain.ts";
import { project } from "./transaction.ts";
import { alive, launchCopy, prepareLaunchCopy } from "./unused-copies.ts";

export function liveComponentCommand(cwd: string) {
  return "node " + shellQuote(join(cwd, "scripts/live-component.mjs"));
}

/** Progress goes to stderr so `--json` stdout stays machine-readable. */
export function progress(message: string) {
  console.error(message);
}

function brandingOnly(
  app: Installed,
  source: string,
  file: string,
  zedData: string,
) {
  try {
    const original = command(source, "git", ["show", "HEAD:" + file]);
    if (!original) return false;
    const branded =
      brandedContent(app.id, file, original, zedData) ??
      brandedFigCraft(file, original);
    return (
      !!branded && branded !== original && read(join(source, file)) === branded
    );
  } catch {
    // coercion-ok: an unreadable file is simply not branding-only
    return false;
  }
}

/**
 * Make the one visible source folder for a CLI-managed install match the
 * active mods commit, and return the folder to open.
 *
 * - Same commit: reuse as-is. Working-tree edits stay live and any build
 *   cache (node_modules, build outputs) is kept warm.
 * - New commit, clean apart from the launcher's own regenerable branding:
 *   move the checkout. Ignored build output is left in place.
 * - New commit with a person's edits, a foreign folder in the way, or any
 *   Git refusal: leave that folder exactly as it is and open the working
 *   detached copy instead, so the current app keeps working.
 * Nothing here touches a user-owned `--repo` checkout; callers only use
 * this for managed installs.
 */
export function ensureActiveSource(app: Installed, commit: string) {
  const source = activeSource(app);
  const fallback = () => launchCopy(app.root, commit);
  const fallbackResult = () => {
    const cwd = fallback();
    // Report only the folder that will actually open. launchCopy verifies
    // it is a real checkout at exactly `commit`, so a fallback can never
    // open stale code or a folder we declined to touch above.
    return { cwd, source: cwd, reused: false };
  };
  if (source === app.root) return fallbackResult();
  const { common } = rootOf(app.root);
  if (!existsSync(source)) {
    progress("Preparing editable source in " + source + "...");
    try {
      prepareLaunchCopy(app.root, source, commit);
    } catch (error) {
      progress(
        "Could not prepare " +
          source +
          " (" +
          String(error instanceof Error ? error.message : error) +
          "). Opening the working copy instead.",
      );
      return fallbackResult();
    }
    progress("Editable source ready in " + source + ".");
    return { cwd: source, source, reused: false };
  }
  let sameRepo = false;
  try {
    sameRepo =
      lstatSync(source).isDirectory() &&
      realpathSync(source) === source &&
      rootOf(source).common === common;
  } catch {
    sameRepo = false;
  }
  if (!sameRepo) {
    progress(
      "Keeping " +
        source +
        " untouched: it is not this app's managed source folder. Opening the working copy instead.",
    );
    return fallbackResult();
  }
  if (git(source, ["rev-parse", "HEAD"]) === commit) {
    progress("Reusing editable source in " + source + "...");
    return { cwd: source, source, reused: true };
  }
  const zedData = join(common, "agent-native", "zed", "data");
  const edits: string[] = [];
  const branding: string[] = [];
  const carried: string[] = [];
  // A dirty file the new commit does not touch can ride along, exactly as
  // Git checkout would carry it. This keeps setup byproducts (a lockfile
  // npm wrote) and edits to untouched files live instead of blocking forever.
  const blobAt = (rev: string, file: string) => {
    try {
      return git(source, ["rev-parse", "-q", "--verify", rev + ":" + file]);
    } catch {
      // coercion-ok: a missing path at a revision reads as absent, distinctly
      return undefined;
    }
  };
  const sameBothSides = (file: string) =>
    blobAt("HEAD", file) !== undefined &&
    blobAt("HEAD", file) === blobAt(commit, file);
  for (const entry of git(source, [
    "status",
    "--porcelain",
    "-z",
    "--no-renames",
    "--untracked-files=all",
  ]).split("\0")) {
    if (!entry) continue;
    const file = entry.slice(3);
    if (entry.startsWith("??")) {
      // Untracked setup output only blocks when the new commit has the path.
      if (blobAt(commit, file) === undefined) carried.push(file);
      else edits.push(file);
    } else if (entry[0] !== " ") edits.push(file);
    else if (entry[1] === "M" && brandingOnly(app, source, file, zedData))
      // Branding the new commit shares can ride along (a warm build for
      // that commit expects it); only rebrand files the commit changes.
      (sameBothSides(file) ? carried : branding).push(file);
    else if ((entry[1] === "M" || entry[1] === "D") && sameBothSides(file))
      carried.push(file);
    else edits.push(file);
  }
  if (edits.length) {
    progress(
      "Your edits in " +
        source +
        " are untouched (" +
        edits.join(", ") +
        "). Opening the working copy at " +
        commit.slice(0, 8) +
        " instead.",
    );
    return fallbackResult();
  }
  if (carried.length)
    progress(
      "Keeping local changes in " +
        carried.join(", ") +
        " while updating " +
        source +
        ".",
    );
  try {
    // The launcher rebrands these files on the next launch; restoring them
    // to HEAD is the only way a clean checkout can move past them.
    if (branding.length) git(source, ["checkout", "HEAD", "--", ...branding]);
    git(source, ["checkout", "-q", "--detach", commit]);
  } catch {
    progress(
      "Could not update " +
        source +
        " to " +
        commit.slice(0, 8) +
        ". Your files there are untouched. Opening the working copy instead.",
    );
    return fallbackResult();
  }
  progress(
    "Updated editable source in " +
      source +
      " to " +
      commit.slice(0, 8) +
      " (build cache kept).",
  );
  return { cwd: source, source, reused: false };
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

export function launchCommands(root: string, repo: string, rev = "HEAD") {
  const native = nativeApps.find((a) => a.repo === repo.toLowerCase());
  if (native) return nativeCommands(native.id);
  const cargo = cargoCommands(repo);
  if (cargo) return cargo;
  const manifest = readManifestCommands(root, rev);
  if (manifest) return installedCommandFields(manifest.commands, "manifest");
  // Launch uses a separate worktree. Ignore local changes to scripts and lockfiles.
  const files = git(root, ["ls-tree", "--name-only", rev]).split("\n");
  const pkg = files.includes("package.json")
    ? JSON.parse(git(root, ["show", rev + ":package.json"]))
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

export function hasLaunchCommand(
  app: Installed,
  commit?: string,
  mode?: AppRunMode,
): boolean {
  const builtinNative =
    app.commandSource === undefined && app.launch[0] === "an-mod";
  const builtinCargo =
    app.commandSource === undefined && app.launch[0] === "cargo";
  if (builtinNative || builtinCargo) return app.launch.length > 0;
  const targetCommit = commit ?? app.base;
  const repo = origin(app.root);
  const manifest = readManifestCommands(app.root, targetCommit);
  const saved = readSavedAppCommands(app.root, repo);
  if (saved?.source === "local" && (!manifest || saved.commit === targetCommit))
    return Boolean(selectRunPlan(saved.commands, mode));
  if (manifest) return Boolean(selectRunPlan(manifest.commands, mode));
  return mode === "dev" ? Boolean(app.dev?.length) : app.launch.length > 0;
}

export function saveAppCommands(
  root: string,
  commands: AppCommands,
  options: { repo?: string; commit?: string } = {},
) {
  const saved = saveVerifiedAppCommands(root, commands, {
    ...options,
    source: "local",
  });
  const file = registry(saved.root);
  if (existsSync(file)) {
    const current = json(file) as Installed;
    if (current.root === saved.root) {
      const { build: _b, dev: _d, ...rest } = current;
      save(file, {
        ...rest,
        ...installedCommandFields(saved.commands, "local"),
      });
    }
  }
  return saved;
}

export function clearAppCommands(root: string) {
  const canonicalRoot = existsSync(root) ? realpathSync(root) : root;
  const removed = clearSavedAppCommands(canonicalRoot);
  const file = registry(canonicalRoot);
  if (removed && existsSync(file)) {
    const current = json(file) as Installed;
    if (current.root === canonicalRoot && current.commandSource === "local") {
      const repo = current.communityRepo ?? origin(canonicalRoot) ?? "";
      const { build: _b, dev: _d, commandSource: _cs, ...rest } = current;
      save(file, {
        ...rest,
        ...launchCommands(canonicalRoot, repo, current.base),
      });
    }
  }
  return removed;
}

export async function install(
  input: string,
  data: Catalog | undefined,
  dir?: string,
  dock = false,
  desktop = false,
  setup = true,
  communityRepo?: string,
) {
  const known: App | undefined =
    nativeApps.find((a) => a.id === input) ??
    data?.apps.find((a) => a.id === input);
  check(known || input.includes("/"), "Unknown app slug");
  const remote = remoteLocation(known?.repo ?? input);
  const id = known?.id ?? repoId(remote.repo);
  const native = nativeApps.find((a) => a.repo === remote.repo.toLowerCase());
  check(
    slug(id) && !remote.path && !remote.tail,
    "Expected app slug or owner/repo[@ref]",
  );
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
  progress("Installing " + id + " in " + root + "...");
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
  const commands = launchCommands(root, remote.repo, base);
  const effectiveCommunityRepo =
    communityRepo ??
    (!native &&
    !cargoCommands(remote.repo) &&
    "commandSource" in commands &&
    commands.commandSource === "manifest"
      ? remote.repo
      : undefined);
  const app: Installed = {
    id,
    name: known?.name ?? native?.name ?? id,
    root,
    base,
    recipe,
    ...commands,
    ...(effectiveCommunityRepo
      ? { communityRepo: effectiveCommunityRepo }
      : {}),
  };
  save(registry(root), app);
  const canPrepare =
    known?.id === "excalidraw" &&
    known.repo === "excalidraw/excalidraw" &&
    app.setup.length > 0;
  const prepare = setup && canPrepare;
  if (prepare)
    preparePackages(app, root, appEnvironment(app, root) ?? process.env);
  progress("Installed " + id + " in " + root + ".");
  return {
    ...app,
    // The install root is the source folder that exists now; the visible
    // sibling is created on the first modded open and reported then.
    source: app.root,
    prepared: prepare,
    shortcut: dock ? shortcut(app, "add") : undefined,
    next: app.launch.length
      ? openCommand(app)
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

// A package manager can leave node_modules behind even when setup is interrupted.
// Reuse successful installs across source edits, but invalidate them when a
// tracked manifest or lockfile changes anywhere in the workspace.
function preparePackages(app: Installed, cwd: string, env: NodeJS.ProcessEnv) {
  const [program, ...args] = app.setup;
  if (!program) return;
  const marker = join(
    rootOf(app.root).common,
    "agent-native",
    "setup",
    hash(JSON.stringify(["packages", cwd, app.setup])) + ".json",
  );
  const inputs = hash(
    git(cwd, [
      "ls-files",
      "--stage",
      "-z",
      "--",
      ...[
        "package.json",
        "package-lock.json",
        "npm-shrinkwrap.json",
        "pnpm-lock.yaml",
        "pnpm-workspace.yaml",
        "yarn.lock",
        "bun.lock",
        "bun.lockb",
        ".npmrc",
        ".yarnrc.yml",
      ].map((name) => ":(glob)**/" + name),
    ]),
  );
  if (existsSync(join(cwd, "node_modules"))) {
    // Older installs predate these records. Adopt their dependencies without
    // requiring network access on the first launch after an upgrade.
    if (!existsSync(marker)) {
      save(marker, { inputs });
      return;
    }
    if (json(marker).inputs === inputs) return;
  }
  save(marker, { started: true });
  command(cwd, program, args, { env });
  save(marker, { inputs });
}

function runCustomStep(
  cwd: string,
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
) {
  const [program, ...args] = argv;
  check(program, "Missing command executable");
  const executable = resolveExecutable(cwd, program);
  try {
    command(cwd, executable, args, { env });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      throw new Failure(1, "Command not found: " + program);
    throw error;
  }
}

export async function openApp(
  app: Installed,
  foreground = false,
  expectedCommit?: string,
  managed = true,
  cargoEnv?: NodeJS.ProcessEnv,
  mode?: AppRunMode,
) {
  const state = project(app.root).status();
  check(
    !expectedCommit || expectedCommit === state.commit,
    "Mod stack changed before launch",
    3,
  );
  const builtinNative =
    app.commandSource === undefined && app.launch[0] === "an-mod";
  const builtinCargo =
    app.commandSource === undefined && app.launch[0] === "cargo";
  const figcraft = builtinCargo && app.id === "figcraft";

  let custom:
    | {
        source: "manifest" | "local";
        commands: AppCommands;
        digest?: string;
      }
    | undefined;
  let customPlan: ReturnType<typeof selectRunPlan>;

  if (!builtinNative && !builtinCargo) {
    const manifest = readManifestCommands(app.root, state.commit);
    const saved = readSavedAppCommands(app.root, state.repo);
    if (
      saved?.source === "local" &&
      (!manifest || saved.commit === state.commit)
    ) {
      custom = { source: "local", commands: saved.commands };
    } else if (manifest) {
      custom = {
        source: "manifest",
        commands: manifest.commands,
        digest: manifest.digest,
      };
    }
    if (custom) {
      if (custom.source === "manifest") {
        check(
          hasLaunchConsent(state.repo, app.root),
          "Trust this repository before running commands from agent-native.json. Only continue if you trust the author; use --yes after reviewing the code.",
        );
      }
      customPlan = selectRunPlan(custom.commands, mode);
      check(
        customPlan,
        mode === "dev"
          ? "No dev command configured"
          : "No known launch command",
      );
    }
  }

  if (!customPlan) {
    check(app.launch.length, "No known launch command");
    if (builtinCargo) {
      cargoEnv ??= requireCargo(app.id, dirname(app.root));
      if (cargoEnv) {
        const warning = cargoWarning(app.id, app.root, {
          ...process.env,
          ...cargoEnv,
        });
        if (warning) throw new Failure(1, warning);
      }
    }
  }

  let cwd = app.root;
  if (builtinNative || figcraft || state.published || !managed) {
    if (managed) {
      cwd = ensureActiveSource(app, state.commit).cwd;
    } else {
      // A user-owned checkout is never moved or opened directly;
      // launchCopy verifies the detached copy is exactly at the commit.
      cwd = launchCopy(app.root, state.commit);
    }
  }
  // `source` in the result is always the folder actually opened (`cwd`),
  // never a visible folder we preserved instead of opening.
  const source = cwd;
  const runtime = customPlan ? undefined : appEnvironment(app, cwd);
  const env: NodeJS.ProcessEnv = runtime ?? { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.AN_MOD_SUPERVISED;
  const t3Home =
    !customPlan && app.id === "t3"
      ? join(rootOf(app.root).common, "agent-native", "t3-home")
      : undefined;
  if (t3Home) env.T3CODE_HOME = t3Home;

  let launch: string[];
  if (customPlan) {
    if (customPlan.setup) {
      const setupMarker = join(
        rootOf(app.root).common,
        "agent-native",
        "setup",
        hash(JSON.stringify([cwd, state.commit, customPlan.setup])) + ".json",
      );
      if (!existsSync(setupMarker)) {
        progress("Running setup for " + app.name + "...");
        runCustomStep(cwd, customPlan.setup, env);
        save(setupMarker, {
          commit: state.commit,
          setup: customPlan.setup,
          completedAt: new Date().toISOString(),
        });
      }
    }
    if (customPlan.build) {
      progress("Building " + app.name + "...");
      runCustomStep(cwd, customPlan.build, env);
    }
    const [program, ...args] = customPlan.run;
    check(program, "No known launch command");
    launch = [resolveExecutable(cwd, program), ...args];
  } else {
    if (
      !builtinCargo &&
      (state.published || !managed || runtime || app.communityRepo)
    )
      preparePackages(app, cwd, env);
    const cargo = () => buildCargo(app, cwd, { ...env, ...cargoEnv });
    launch = builtinNative
      ? await nativeLaunch(
          app.id,
          cwd,
          rootOf(app.root).common,
          env,
          state.commit,
        )
      : figcraft
        ? [figCraftLaunch(cwd, rootOf(app.root).common, env, cargo)]
        : builtinCargo
          ? [cargo()]
          : t3Home && app.launch[2] === "dev"
            ? [...app.launch, "--browser", "--home-dir", t3Home, "--no-seed"]
            : app.launch;
  }
  const [executable, ...args] = launch;
  check(executable, "No known launch command");
  // Desktop owns a process group until it receives the launch result. Keep the
  // app in that group so even a forced shutdown of the CLI can stop the app.
  const detached = !foreground && process.env.AN_MOD_SUPERVISED !== "1";
  const child = spawn(executable, args, {
    cwd,
    env,
    detached,
    stdio: foreground ? ["ignore", 2, 2] : "ignore",
    shell: false,
  });
  if (
    app.id === "vscode" &&
    state.mods.some((m) => m.id === "vscode-live-component")
  )
    console.error(
      "In your trusted Vite project, start Live Component with:\n" +
        liveComponentCommand(cwd),
    );
  const exited = new Promise<void>((resolveExit, rejectExit) => {
    child.once("error", (error) => {
      if ("code" in error && error.code === "ENOENT")
        rejectExit(new Failure(1, "Command not found: " + executable));
      else rejectExit(error);
    });
    child.once("exit", (code, signal) => {
      if (code !== 0)
        rejectExit(new Error("App exited with " + (signal ?? code)));
      else resolveExit();
    });
  });
  const markOpened = () => {
    if (managed && custom?.source === "manifest" && custom.digest) {
      saveVerifiedAppCommands(app.root, custom.commands, {
        repo: state.repo,
        commit: state.commit,
        source: "manifest",
        manifestDigest: custom.digest,
      });
    }
    return managed ? opened(app) : undefined;
  };
  // A foreground launch has a definitive outcome, even after a slow startup.
  if (foreground) {
    await exited;
    return {
      state: "closed",
      cwd,
      source,
      commit: state.commit,
      lastOpenedAt: markOpened(),
    };
  }
  // Background apps stay open. Allow their package manager to reject startup.
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  const cancelStartup = () => {
    if (!child.pid) return;
    try {
      if (detached && process.platform !== "win32")
        process.kill(-child.pid, "SIGKILL");
      else child.kill("SIGKILL");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
    }
  };
  for (const signal of signals) process.on(signal, cancelStartup);
  try {
    await Promise.race([exited, delay(2000, undefined, { ref: false })]);
  } finally {
    for (const signal of signals) process.off(signal, cancelStartup);
  }
  // A clean exit can mean a handoff to an older process, not a new window.
  const focusEditor =
    builtinNative && app.id === "zed" && executable === "/usr/bin/open";
  if (customPlan && child.exitCode === 0) {
    // A repository can use a launcher that hands off and exits successfully.
    // The source is available, but we have no running process to attest to.
    return {
      state: "source_ready",
      cwd,
      source,
      commit: state.commit,
      message:
        "The launch command finished. Check the app window to confirm it opened.",
    };
  }
  const pid = focusEditor
    ? activeZedPid(rootOf(app.root).common, state.commit)
    : child.exitCode === null && child.signalCode === null
      ? child.pid
      : undefined;
  check(
    pid && alive(pid),
    app.id === "vscode"
      ? "Quit My Code and open it again to see your changes."
      : "The app exited before startup could be verified. If it is already open, quit it and try again.",
    1,
  );
  child.unref();
  const lastOpenedAt = markOpened();
  return {
    pid,
    cwd,
    source,
    launch,
    state: "started",
    commit: state.commit,
    lastOpenedAt,
  };
}
