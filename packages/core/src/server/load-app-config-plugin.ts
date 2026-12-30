import fs from "node:fs";
import path from "node:path";

import { importRuntimeSourceModule } from "./runtime-source-module.js";

const CONFIG_PLUGIN_EXTENSIONS = [".ts", ".js", ".mjs"];

const loadedPluginsGlobal = globalThis as typeof globalThis & {
  __agentNativeLoadedAppConfigPlugins?: Set<string>;
};

function loadedPlugins(): Set<string> {
  return (loadedPluginsGlobal.__agentNativeLoadedAppConfigPlugins ??=
    new Set<string>());
}

export function resolveAppConfigPluginFile(
  cwd: string = process.cwd(),
): string | null {
  for (const extension of CONFIG_PLUGIN_EXTENSIONS) {
    const candidate = path.resolve(
      cwd,
      "server",
      "plugins",
      `config${extension}`,
    );
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export async function loadAppConfigPlugin(
  cwd: string = process.cwd(),
): Promise<boolean> {
  const file = resolveAppConfigPluginFile(cwd);
  if (!file) return false;
  const loaded = loadedPlugins();
  if (loaded.has(file)) return false;
  const mod = (await importRuntimeSourceModule(file)) as {
    default?: unknown;
  };
  if (typeof mod.default !== "function") {
    throw new Error(
      `App config plugin "${file}" must default-export a callable plugin (for example: export default defineAppConfig(...)).`,
    );
  }
  await mod.default(null);
  loaded.add(file);
  return true;
}

export function resetLoadedAppConfigPluginsForTests(): void {
  loadedPlugins().clear();
}
