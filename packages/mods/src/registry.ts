import { existsSync, lstatSync, realpathSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { desktopApps, type DesktopApp } from "./desktop.ts";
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
  const [runner, run, script] = app.launch;
  check(
    (app.launch.length === 0 ||
      (app.launch.length === 3 &&
        runner &&
        ["npm", "yarn", "pnpm"].includes(runner) &&
        run === "run" &&
        script &&
        ["start", "dev", "serve"].includes(script))) &&
      JSON.stringify(app.setup) ===
        JSON.stringify(runner ? setupArgs(runner) : []),
    "Invalid app launch or setup command",
  );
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

export function opened(app: Installed) {
  const file = registry(app.root);
  const current = readApp(file, json(file));
  check(app.base === current.base, "App changed during launch", 3);
  const lastOpenedAt = new Date().toISOString();
  save(file, { ...current, lastOpenedAt });
  return lastOpenedAt;
}
