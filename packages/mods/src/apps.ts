import { spawn } from "node:child_process";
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
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { type Catalog, payload } from "./catalog.ts";
import { fetchRepo, remoteRef } from "./packages.ts";
import {
  appHome,
  check,
  git,
  hash,
  json,
  save,
  slug,
  stateHome,
  command,
  rootOf,
} from "./runtime.ts";
import { project } from "./transaction.ts";

interface Installed {
  id: string;
  name: string;
  root: string;
  launch: string[];
  setup: string[];
  base: string;
  recipe: string[];
}
const registry = (id: string, dir?: string) =>
  join(
    stateHome(),
    "apps",
    hash(
      (existsSync(appHome(dir)) ? realpathSync(appHome(dir)) : appHome(dir)) +
        "\n" +
        id,
    ) + ".json",
  );
export function installed(id: string, dir?: string): Installed {
  check(
    slug(id) && existsSync(registry(id, dir)),
    "Unknown installed app: " + id,
  );
  const app: Installed = json(registry(id, dir));
  check(
    app.id === id && realpathSync(join(appHome(dir), id)) === app.root,
    "App location changed",
    3,
  );
  return app;
}
export function target(repo?: string, dir?: string) {
  if (repo && slug(repo) && existsSync(registry(repo, dir)))
    return installed(repo, dir).root;
  return resolve(repo || ".");
}
export function shellQuote(s: string) {
  return "'" + s.replaceAll("'", "'\\''") + "'";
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
export async function install(
  input: string,
  data: Catalog | undefined,
  dir?: string,
  dock = false,
  desktop = false,
  setup = true,
) {
  const known = data?.apps.find((a) => a.id === input);
  check(known || input.includes("/"), "Unknown app slug");
  const remote = remoteRef(known?.repo ?? input);
  const id =
    known?.id ??
    basename(remote.repo)
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
  check(slug(id) && !remote.path, "Expected app slug or owner/repo[@ref]");
  check(!dock || process.platform === "darwin", "Dock launchers require macOS");
  const parent = appHome(dir);
  mkdirSync(parent, { recursive: true });
  const root = join(realpathSync(parent), id);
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
  const pkg = existsSync(join(root, "package.json"))
    ? json(join(root, "package.json"))
    : {};
  const runner = existsSync(join(root, "yarn.lock"))
    ? "yarn"
    : existsSync(join(root, "pnpm-lock.yaml"))
      ? "pnpm"
      : "npm";
  const script = ["start", "dev", "serve"].find(
    (s) => typeof pkg.scripts?.[s] === "string",
  );
  const app: Installed = {
    id,
    name: known?.name ?? id,
    root,
    base,
    recipe,
    launch: script ? [runner, "run", script] : [],
    setup: script
      ? [
          runner,
          "install",
          "--ignore-scripts",
          ...(runner === "npm" ? [] : ["--frozen-lockfile"]),
        ]
      : [],
  };
  save(registry(id, dir), app);
  const prepare =
    setup &&
    known?.id === "excalidraw" &&
    known.repo === "excalidraw/excalidraw" &&
    app.setup.length > 0;
  if (prepare) command(root, runner, app.setup.slice(1));
  return {
    ...app,
    prepared: prepare,
    shortcut: dock ? shortcut(app, "add") : undefined,
    next: script
      ? "cd " + shellQuote(root) + " && " + app.launch.join(" ")
      : "Inspect the project's README for launch instructions.",
  };
}
export function openApp(app: Installed, foreground = false) {
  const executable = app.launch[0];
  check(executable, "No known launch command");
  const state = project(app.root).status();
  let cwd = app.root;
  if (state.published) {
    const { common } = rootOf(cwd);
    cwd = join(common, "agent-native", "launch", state.commit);
    if (!existsSync(cwd)) {
      git(app.root, ["worktree", "add", "--detach", cwd, state.commit]);
    }
    if (app.setup[0] && !existsSync(join(cwd, "node_modules")))
      command(cwd, app.setup[0], app.setup.slice(1));
  }
  return new Promise((ok, fail) => {
    const child = spawn(executable, app.launch.slice(1), {
      cwd,
      detached: !foreground,
      stdio: "ignore",
    });
    if (foreground)
      child.once("exit", (code) =>
        code === 0
          ? ok({ state: "closed", cwd })
          : fail(new Error("App exited with " + code)),
      );
    child.once("error", fail);
    if (!foreground)
      child.once("spawn", () => {
        child.unref();
        ok({ pid: child.pid, cwd, launch: app.launch, state: "started" });
      });
  });
}
