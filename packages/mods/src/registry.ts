import { existsSync, lstatSync, realpathSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import {
  installedCommandFields,
  readManifestCommands,
  readSavedAppCommands,
  sameInstalledCommands,
} from "./appCommands.ts";
import { desktopApps, type DesktopApp } from "./desktop.ts";
import { nativeApps } from "./native-apps.ts";
import { origin } from "./packages.ts";
import {
  assertCliPath,
  appHome,
  check,
  hash,
  json,
  oid,
  save,
  slug,
  stateHome,
} from "./runtime.ts";

export interface Installed {
  id: string;
  name: string;
  root: string;
  launch: string[];
  setup: string[];
  build?: string[];
  dev?: string[];
  commandSource?: "manifest" | "local";
  base: string;
  recipe: string[];
  lastOpenedAt?: string;
  communityRepo?: string;
  /** Visible editable source folder for a CLI-managed install, when recorded. */
  source?: string;
}

/**
 * The one visible folder a CLI-managed install is edited and opened from once
 * mods are active: a sibling of the install root, never inside `.git`.
 * Derived from the root (not stored) so a moved apps home keeps working;
 * anything that is not a plain managed install keeps its own root.
 */
export function activeSource(app: Installed) {
  if (!slug(app.id) || basename(app.root) !== app.id) return app.root;
  return join(dirname(app.root), app.id + "-source");
}
type App = (Installed & { owner: "cli" }) | DesktopApp;
const folder = () => join(stateHome(), "apps");
export const registry = (root: string) =>
  join(folder(), hash(dirname(root) + "\n" + basename(root)) + ".json");

export { nativeApps };

export function nativeCommands(id: string) {
  return { launch: ["an-mod", "open", id], setup: [] };
}

export function cargoCommands(repo: string) {
  const id = ["photocraft", "figcraft"].find(
    (app) => repo.toLowerCase() === "storytold/" + app,
  );
  if (!id) return;
  const flags = ["--release", "--locked", "-p", id];
  return {
    launch: ["cargo", "run", ...flags],
    setup: ["cargo", "build", ...flags],
  };
}

export function setupArgs(runner: string) {
  return [
    runner,
    "install",
    "--ignore-scripts",
    ...(runner === "npm" ? [] : ["--frozen-lockfile"]),
  ];
}

function readApp(file: string, app: Installed) {
  check(
    typeof app.root === "string" && !/[\p{Cc}\p{Bidi_Control}]/u.test(app.root),
    "Invalid app path",
  );
  assertCliPath(app.root);
  check(
    slug(app.id) &&
      typeof app.name === "string" &&
      app.name.trim() &&
      !/[\p{Cc}\p{Bidi_Control}]/u.test(app.name) &&
      basename(app.root) === app.id &&
      registry(app.root) === file &&
      realpathSync(app.root) === app.root &&
      lstatSync(join(app.root, ".git")).isDirectory(),
    "App location changed",
    3,
  );
  if (app.communityRepo !== undefined)
    check(
      app.communityRepo &&
        origin(app.root)?.toLowerCase() === app.communityRepo.toLowerCase(),
      "Community app repository changed",
      3,
    );
  const marker = join(app.root, ".git", "agent-native", "base.json");
  check(realpathSync(marker) === marker, "Invalid app marker", 3);
  const base = json(marker);
  check(
    oid(app.base) &&
      base.base === app.base &&
      Array.isArray(app.recipe) &&
      JSON.stringify(base.recipe) === JSON.stringify(app.recipe),
    "App base changed",
    3,
  );
  check(Array.isArray(app.launch), "Invalid app launch");
  check(
    app.source === undefined || app.source === activeSource(app),
    "Invalid app source folder",
    3,
  );
  const native = nativeApps.find((a) => a.id === app.id);
  if (native && origin(app.root)?.toLowerCase() === native.repo) {
    const commands = nativeCommands(app.id);
    check(
      Array.isArray(app.setup) &&
        !app.setup.length &&
        (!app.launch.length ||
          JSON.stringify(app.launch) === JSON.stringify(commands.launch)),
      "Invalid app launch or setup command",
    );
    return { ...app, ...commands };
  }
  const [runner, run, script] = app.launch;
  const cargo = cargoCommands("storytold/" + app.id);
  if (cargo && origin(app.root)?.toLowerCase() === "storytold/" + app.id) {
    check(
      (!app.launch.length && Array.isArray(app.setup) && !app.setup.length) ||
        (JSON.stringify(app.launch) === JSON.stringify(cargo.launch) &&
          JSON.stringify(app.setup) === JSON.stringify(cargo.setup)),
      "Invalid " + app.id + " command",
    );
    // Older installs predate support for launching Cargo apps.
    return { ...app, ...cargo };
  }
  const repo = origin(app.root);
  if (app.commandSource === "manifest") {
    const manifest = readManifestCommands(app.root, app.base);
    check(
      manifest && sameInstalledCommands(app, manifest.commands),
      "Invalid app launch or setup command",
    );
    const saved = readSavedAppCommands(app.root, repo);
    if (saved?.source === "local") {
      return { ...app, ...installedCommandFields(saved.commands, "local") };
    }
    return app;
  }
  if (app.commandSource === "local") {
    const saved = readSavedAppCommands(app.root, repo);
    check(
      saved?.source === "local" && sameInstalledCommands(app, saved.commands),
      "Invalid app launch or setup command",
    );
    return app;
  }
  check(
    !("commandSource" in app) &&
      app.build === undefined &&
      app.dev === undefined &&
      (app.launch.length === 0 ||
        (app.launch.length === 3 &&
          runner &&
          ["npm", "yarn", "pnpm", "bun"].includes(runner) &&
          run === "run" &&
          script &&
          ["start", "dev", "dev:desktop", "serve"].includes(script))) &&
      JSON.stringify(app.setup) ===
        JSON.stringify(runner ? setupArgs(runner) : []),
    "Invalid app launch or setup command",
  );
  const saved = readSavedAppCommands(app.root, repo);
  if (saved?.source === "local") {
    return { ...app, ...installedCommandFields(saved.commands, "local") };
  }
  return app;
}

export function cliApps({
  dir,
  id,
  include,
}: {
  dir?: string | undefined;
  id?: string | undefined;
  include?: (app: Installed) => boolean;
} = {}) {
  const apps: (Installed & { owner: "cli" })[] = [],
    warnings: string[] = [];
  const parent = dir || process.env.AGENT_NATIVE_APPS_DIR;
  const scope = parent && appHome(parent);
  const canonical = scope && existsSync(scope) ? realpathSync(scope) : scope;
  if (existsSync(folder())) {
    for (const name of readdirSync(folder())) {
      if (!name.endsWith(".json")) continue;
      const file = join(folder(), name);
      if (id && canonical && file !== registry(join(canonical, id))) continue;
      let selected = false;
      try {
        const app: Installed = json(file);
        if (id && id !== app.id) continue;
        if (canonical && dirname(app.root) !== canonical) continue;
        if (include && !include(app)) continue;
        selected = !!id;
        apps.push({ ...readApp(file, app), owner: "cli" });
      } catch (error) {
        if (
          selected ||
          (id && (canonical || file === registry(join(appHome(), id))))
        )
          throw error;
        warnings.push(name + ": " + String(error));
      }
    }
  }
  return { apps, warnings };
}

export function inventory(dir?: string, id?: string) {
  const result = cliApps({ dir, id });
  const { warnings } = result;
  const apps: App[] = result.apps;
  if (!dir && !process.env.AGENT_NATIVE_APPS_DIR)
    apps.push(...desktopApps(warnings, id));
  return { apps, warnings };
}

export function installed(key: string, dir?: string, required = true) {
  const desktop = key.startsWith("desktop:");
  const id = desktop ? key.slice(8) : key;
  check(slug(id), "Invalid app ID");
  check(!desktop || !dir, "Use --dir for CLI installs only");
  const apps = desktop ? desktopApps([], id) : inventory(dir, id).apps;
  check(
    apps.length <= 1,
    "Multiple installs of " +
      id +
      ". Use --dir <parent> or desktop:" +
      id +
      ".",
    3,
  );
  check(!required || apps.length, "Unknown installed app: " + id);
  return apps[0];
}

export function modInstall(id: string, repo: string | undefined, dir?: string) {
  const app = installed(id, dir, false);
  if (!repo) return app;
  // An owner/repo install uses the repository name, which may differ from the Store ID.
  const name = repoId(repo);
  if (name === id || !slug(name)) return app;
  const matches = cliApps({ dir, id: name }).apps.filter(
    (a) => origin(a.root)?.toLowerCase() === repo.toLowerCase(),
  );
  check(
    matches.length + Number(!!app) <= 1,
    "Multiple installs of " +
      id +
      ". Select one with --repo <path> or --dir <parent>.",
    3,
  );
  return app ?? matches[0];
}

export function repoId(repo: string) {
  return (
    basename(repo)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "app-" + hash(repo).slice(0, 12)
  );
}

export function opened(app: Installed) {
  const file = registry(app.root);
  const current = readApp(file, json(file));
  check(app.base === current.base, "App changed during launch", 3);
  const lastOpenedAt = new Date().toISOString();
  save(file, { ...current, lastOpenedAt });
  return lastOpenedAt;
}
