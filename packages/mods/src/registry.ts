import {
  type Dirent,
  existsSync,
  lstatSync,
  realpathSync,
  readdirSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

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
  base: string;
  recipe: string[];
  lastOpenedAt?: string;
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
  check(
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
  return app;
}

export function cliApps({
  all,
  dir,
  id,
  include,
  strict,
}: {
  all?: boolean | undefined;
  dir?: string | undefined;
  id?: string | undefined;
  include?: (app: Installed) => boolean;
  strict?: boolean | undefined;
} = {}) {
  const apps: (Installed & { owner: "cli" })[] = [],
    warnings: string[] = [];
  const parent = all ? undefined : dir || process.env.AGENT_NATIVE_APPS_DIR;
  const scope = parent && appHome(parent);
  const canonical = scope && existsSync(scope) ? realpathSync(scope) : scope;
  const appsFolder = folder();
  let folderStat: ReturnType<typeof lstatSync> | undefined;
  try {
    folderStat = lstatSync(appsFolder);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      warnings.push(appsFolder + ": " + String(error));
    }
    return { apps, warnings };
  }
  if (folderStat.isSymbolicLink() || !folderStat.isDirectory()) {
    warnings.push(
      appsFolder + ": Unexpected non-directory or symlink CLI registry root",
    );
    return { apps, warnings };
  }
  let entries: Dirent[];
  try {
    entries = readdirSync(appsFolder, { withFileTypes: true });
  } catch (error) {
    warnings.push(appsFolder + ": " + String(error));
    return { apps, warnings };
  }
  for (const entry of entries) {
    const name = entry.name;
    const file = join(appsFolder, name);
    if (entry.isSymbolicLink()) {
      warnings.push(file + ": Unexpected symlink in CLI registry");
      continue;
    }
    if (!name.endsWith(".json")) {
      if (strict) {
        warnings.push(file + ": Unexpected non-JSON entry in CLI registry");
      }
      continue;
    }
    if (!entry.isFile()) {
      warnings.push(file + ": Unexpected non-file entry in CLI registry");
      continue;
    }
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
  return basename(repo)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-");
}

export function opened(app: Installed) {
  const file = registry(app.root);
  const current = readApp(file, json(file));
  check(app.base === current.base, "App changed during launch", 3);
  const lastOpenedAt = new Date().toISOString();
  save(file, { ...current, lastOpenedAt });
  return lastOpenedAt;
}
