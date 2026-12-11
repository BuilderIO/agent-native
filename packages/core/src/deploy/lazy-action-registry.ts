import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { bundleBoundedTaskSource } from "../collab/bounded-task-bundle.js";
import { writeLazyActionRegistryForProject } from "../vite/action-types-plugin.js";

const BOUNDED_TASK_QUERY = "?bounded-task";
const BOUNDED_TASK_IMPORT = /from\s+["']([^"']+\?bounded-task)["']/g;
const SKIPPED_DIRS = new Set(["node_modules", "dist", "build"]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith(".") && !SKIPPED_DIRS.has(entry.name)) {
        sourceFiles(full, out);
      }
    } else if (/\.(ts|tsx|mts|js|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

export async function boundedTaskVirtualModules(
  cwd: string,
): Promise<Record<string, unknown>> {
  const targets = new Map<string, string>();
  for (const file of sourceFiles(cwd)) {
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes(BOUNDED_TASK_QUERY)) continue;
    for (const match of text.matchAll(BOUNDED_TASK_IMPORT)) {
      const specifier = match[1];
      if (!specifier) continue;
      const target = path.resolve(
        path.dirname(file),
        specifier.slice(0, -BOUNDED_TASK_QUERY.length),
      );
      const known = targets.get(specifier);
      if (known && known !== target) {
        throw new Error(
          `"${specifier}" names two bounded task modules (${known} and ${target}); give one a distinct path.`,
        );
      }
      targets.set(specifier, target);
    }
  }
  const modules: Record<string, unknown> = {};
  for (const [specifier, target] of targets) {
    const bundled = await bundleBoundedTaskSource(target, {
      name: path.basename(target).replace(/\.[^.]+$/, ""),
    });
    modules[specifier] = {
      default: Object.freeze({
        kind: bundled.kind,
        name: bundled.name,
        code: bundled.code,
      }),
    };
  }
  return modules;
}

export function isLazyActionLoadingOff(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const value = env.AGENT_NATIVE_LAZY_ACTIONS?.trim().toLowerCase();
  return value === "off" || value === "0" || value === "false";
}

/**
 * Loads every action once at build time and writes a registry that defers
 * each action's module until first use. Returns the lazy registry path, or
 * null when the app has no action registry or `AGENT_NATIVE_LAZY_ACTIONS=off`
 * keeps the eager one. A failure to load the actions fails the build.
 */
export async function buildLazyActionRegistry(
  cwd: string,
  aliases: Record<string, string>,
): Promise<string | null> {
  const registryPath = path.join(cwd, ".generated", "actions-registry.ts");
  if (!fs.existsSync(registryPath)) return null;
  if (isLazyActionLoadingOff()) {
    console.log(
      "[deploy] Lazy action loading is off (AGENT_NATIVE_LAZY_ACTIONS=off): every action loads at server startup.",
    );
    return null;
  }
  const startedAt = Date.now();
  let modules: Record<string, unknown>;
  try {
    const { createJiti } = await import("jiti");
    const jiti = createJiti(pathToFileURL(registryPath).href, {
      interopDefault: true,
      alias: aliases,
      virtualModules: await boundedTaskVirtualModules(cwd),
    });
    const loaded = (await jiti.import(registryPath)) as {
      default?: Record<string, unknown>;
    };
    modules = loaded.default ?? (loaded as Record<string, unknown>);
  } catch (error) {
    throw new Error(
      `[deploy] Loading actions at build time failed, so lazy action loading cannot be built: ${
        error instanceof Error ? error.message : String(error)
      }. Fix the import, or set AGENT_NATIVE_LAZY_ACTIONS=off to load every action at server startup.`,
      { cause: error },
    );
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
  if (Object.keys(modules).length > 0 && Object.keys(manifest).length === 0) {
    throw new Error(
      `[deploy] The action registry lists ${Object.keys(modules).length} module(s) but none produced an action, so the lazy registry would be empty.`,
    );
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

export function lazyActionRegistryPlugin(
  cwd: string,
  lazyPath: string,
  onSwap: () => void = () => {},
) {
  const eagerPath = path.join(cwd, ".generated", "actions-registry");
  return {
    name: "agent-native-lazy-action-registry",
    resolveId(source: string, importer: string | undefined) {
      if (!importer || !source.includes("actions-registry")) return null;
      const resolved = path
        .resolve(path.dirname(importer), source)
        .replace(/\.(ts|js|mjs)$/, "");
      if (resolved !== eagerPath) return null;
      onSwap();
      return lazyPath;
    },
  };
}

export function assertLazyActionRegistryUsed(
  lazyPath: string | null,
  swapped: boolean,
): void {
  if (!lazyPath || swapped) return;
  throw new Error(
    `[deploy] The lazy action registry was built but nothing in the server bundle imported .generated/actions-registry, so every action still loads at startup. Import the registry through that path, or set AGENT_NATIVE_LAZY_ACTIONS=off.`,
  );
}
