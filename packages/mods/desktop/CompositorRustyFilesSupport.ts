// @effect-diagnostics nodeBuiltinImport:off -- Electron prepares the private home and reads a bounded preferences file before spawn.
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import type {
  NativeExternalManifest,
  NativeExternalModSpec,
} from "./nativeTypes.ts";

type Layout = Record<string, string | boolean>;
type CocoaMod = NativeExternalModSpec & { readonly defaults: Layout };

interface CocoaApp extends Pick<
  NativeExternalManifest,
  | "name"
  | "version"
  | "sourceUrl"
  | "sha256"
  | "bytes"
  | "bundleName"
  | "executableName"
  | "bundleId"
  | "teamId"
> {
  readonly id: "compositor" | "rustyfiles";
  readonly url: string;
  readonly choices: Readonly<Record<string, readonly (string | boolean)[]>>;
  readonly mods: readonly CocoaMod[];
  readonly fixedArgs: readonly string[];
  readonly env?: NodeJS.ProcessEnv;
}

const maxLayoutBytes = 4096;

function parseLayout(content: string, app: CocoaApp): Layout {
  if (Buffer.byteLength(content) > maxLayoutBytes) {
    throw new Error(`${app.name} layout.json exceeds 4 KiB.`);
  }
  const parsed: unknown = JSON.parse(content);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${app.name} layout.json must contain a JSON object.`);
  }
  const result: Layout = {};
  for (const [key, value] of Object.entries(
    parsed as Record<string, unknown>,
  )) {
    if (
      (typeof value !== "string" && typeof value !== "boolean") ||
      !Object.hasOwn(app.choices, key) ||
      !app.choices[key]?.includes(value)
    ) {
      throw new Error(
        `Unsupported ${app.name} preference or value in layout.json.`,
      );
    }
    result[key] = value;
  }
  return result;
}

function layoutDir(profileDir: string) {
  return NodePath.resolve(profileDir, "../layout");
}

async function ensureDirectory(path: string) {
  await NodeFSP.mkdir(path, { recursive: true, mode: 0o700 });
  if (!(await NodeFSP.lstat(path)).isDirectory()) {
    throw new Error("App folders must be real directories.");
  }
}

function readLayout(profileDir: string, app: CocoaApp) {
  const dir = layoutDir(profileDir);
  if (!NodeFS.lstatSync(dir).isDirectory())
    throw new Error("Invalid layout directory.");
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = NodeFS.constants;
  const fd = NodeFS.openSync(
    NodePath.join(dir, "layout.json"),
    O_RDONLY | O_NOFOLLOW | O_NONBLOCK,
  );
  try {
    const stat = NodeFS.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxLayoutBytes) {
      throw new Error("Use a regular layout.json file of at most 4 KiB.");
    }
    const buffer = Buffer.alloc(maxLayoutBytes + 1);
    const count = NodeFS.readSync(fd, buffer);
    if (count !== stat.size)
      throw new Error("The layout changed. Open the app again.");
    return parseLayout(buffer.toString("utf8", 0, count), app);
  } finally {
    NodeFS.closeSync(fd);
  }
}

// Cocoa reads these overrides from NSArgumentDomain for just this process. No defaults or
// preferences database needs patching, including on disable, undo or removal.
export function cocoaManifest(app: CocoaApp): NativeExternalManifest {
  const { choices, mods, fixedArgs, env, url, ...release } = app;
  const allowed = Object.entries(choices)
    .map(
      ([key, values]) =>
        `${key} (${values.map((v) => JSON.stringify(v)).join(", ")})`,
    )
    .join(", ");
  return {
    ...release,
    minCompatibleVersion: app.version,
    minDarwinMajor: 25,
    normalizeVersion: (version) => (version === app.version ? version : null),
    urls: [url],
    license: "MIT",
    maxDownloadBytes: app.bytes,
    systemAppNames: [],
    stripCopyMetadataPreserveQuarantine: true,
    verifyGatekeeper: true,
    guardWhileRunning: true,
    preserveLiveManagedStateOnRollback: true,
    mods: mods.map(({ defaults: _defaults, ...spec }) => spec),
    editableRelativeDir: "../layout",
    editableFiles: ["layout.json"],
    validateEditableFile: (_file, content) => {
      parseLayout(content, app);
    },
    editPrompt: (workspace) =>
      `Edit only ${workspace}/layout.json for ${app.name}. Use a flat JSON object with these optional keys and exact values: ${allowed}. These settings override mods on the next launch. Remove a key to follow the mod or app setting again. Leave the signed app, native preferences and user files untouched.`,
    syncProfile: async (profileDir, _enabledMods, state) => {
      await ensureDirectory(NodePath.dirname(profileDir));
      await ensureDirectory(profileDir);
      await ensureDirectory(NodePath.join(profileDir, "home"));
      await ensureDirectory(NodePath.join(profileDir, "tmp"));
      await ensureDirectory(layoutDir(profileDir));
      const file = NodePath.join(layoutDir(profileDir), "layout.json");
      try {
        await NodeFSP.writeFile(file, "{}\n", { flag: "wx", mode: 0o600 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
      readLayout(profileDir, app);
      return state;
    },
    cleanupProfile: async () => ({ state: { enabledMods: [] }, errors: [] }),
    buildLaunch: (profileDir, _baseEnv, _options, enabledMods = []) => {
      const enabled = new Set(enabledMods);
      const defaults: Layout = {};
      for (const mod of mods) {
        if (enabled.has(mod.id)) Object.assign(defaults, mod.defaults);
      }
      Object.assign(defaults, readLayout(profileDir, app));
      const home = NodePath.join(profileDir, "home");
      return {
        args: [
          "-AgentNativeProfileDir",
          profileDir,
          "-ApplePersistenceIgnoreState",
          "YES",
          ...fixedArgs,
          ...Object.entries(defaults).flatMap(([key, value]) => [
            `-${key}`,
            typeof value === "string" ? value : value ? "YES" : "NO",
          ]),
        ],
        env: {
          PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
          HOME: home,
          CFFIXED_USER_HOME: home,
          TMPDIR: NodePath.join(profileDir, "tmp") + NodePath.sep,
          ...env,
        },
      };
    },
  };
}
