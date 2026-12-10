import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { writeLazyActionRegistryForProject } from "../vite/action-types-plugin.js";

/**
 * Loads every action once at build time and writes a registry that defers
 * each action's module until first use. Returns the lazy registry path, or
 * null when the actions could not be loaded here; the bundle then keeps the
 * eager registry.
 */
export async function buildLazyActionRegistry(
  cwd: string,
  aliases: Record<string, string>,
): Promise<string | null> {
  const registryPath = path.join(cwd, ".generated", "actions-registry.ts");
  if (!fs.existsSync(registryPath)) return null;
  const startedAt = Date.now();
  let modules: Record<string, unknown>;
  try {
    const { createJiti } = await import("jiti");
    const jiti = createJiti(pathToFileURL(registryPath).href, {
      interopDefault: true,
      alias: aliases,
    });
    const loaded = (await jiti.import(registryPath)) as {
      default?: Record<string, unknown>;
    };
    modules = loaded.default ?? (loaded as Record<string, unknown>);
  } catch (error) {
    console.warn(
      `[deploy] Lazy action loading is off for this build: loading actions at build time failed (${
        error instanceof Error ? error.message : String(error)
      }). Every action loads at server startup.`,
    );
    return null;
  }

  const { loadActionsFromStaticRegistry } =
    await import("../server/action-discovery.js");
  const { serializeLazyActionManifest } =
    await import("../server/lazy-actions.js");
  const manifest: Record<string, unknown> = {};
  const eager: string[] = [];
  const { preloadedActionModuleSource } =
    await import("../server/lazy-actions.js");
  for (const [name, wrapped] of Object.entries(modules)) {
    const mod = preloadedActionModuleSource(wrapped);
    const entry = Object.values(
      loadActionsFromStaticRegistry({ [name]: mod }),
    ).at(0);
    if (!entry) continue;
    try {
      manifest[name] = serializeLazyActionManifest(entry);
    } catch (error) {
      eager.push(
        `${name} (${error instanceof Error ? error.message : String(error)})`,
      );
    }
  }
  const lazyPath = writeLazyActionRegistryForProject(cwd, manifest);
  console.log(
    `[deploy] Lazy action registry: ${Object.keys(manifest).length} actions load on first use (${Date.now() - startedAt}ms).`,
  );
  if (eager.length > 0) {
    console.warn(
      `[deploy] ${eager.length} action(s) load at startup because their metadata is not serializable: ${eager.join(", ")}`,
    );
  }
  return lazyPath;
}

export function lazyActionRegistryPlugin(cwd: string, lazyPath: string) {
  const eagerPath = path.join(cwd, ".generated", "actions-registry");
  return {
    name: "agent-native-lazy-action-registry",
    resolveId(source: string, importer: string | undefined) {
      if (!importer || !source.includes("actions-registry")) return null;
      const resolved = path
        .resolve(path.dirname(importer), source)
        .replace(/\.(ts|js|mjs)$/, "");
      return resolved === eagerPath ? lazyPath : null;
    },
  };
}
