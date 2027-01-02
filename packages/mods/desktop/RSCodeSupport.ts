// @effect-diagnostics nodeBuiltinImport:off -- RSCode isolated profile and extension sync runs inside Electron main.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import type {
  NativeExternalManifest,
  NativeExternalModSpec,
  NativeExternalProfileCleanupResult,
  NativeExternalStoredState,
} from "./nativeTypes.ts";
import {
  RSCODE_PEEL_STACK_EXTENSION_ID,
  RSCODE_PEEL_STACK_MOD_ID,
  rscodePeelStackExtensionScript,
  rscodePeelStackPackageJson,
} from "./rscodePeelStackExtension.ts";
import {
  RSCODE_PR_MAP_EXTENSION_ID,
  RSCODE_PR_MAP_MOD_ID,
  rscodePrMapExtensionScript,
  rscodePrMapPackageJson,
} from "./rscodePrMapExtension.ts";

export {
  RSCODE_PEEL_STACK_EXTENSION_ID,
  RSCODE_PEEL_STACK_MOD_ID,
  RSCODE_PR_MAP_EXTENSION_ID,
  RSCODE_PR_MAP_MOD_ID,
};

export const RSCODE_RELEASE = {
  version: "1.151.0.6",
  minCompatibleVersion: "1.151.0.6",
  tag: "v1.151.0.6",
  commit: "408c9e284dbfa3ce12127391db5fb3cbb55e3b5d",
  sha256: "a36cefce12a8be538d8be00d2cd1e573293170307565587dd6d120c59422941d",
  bytes: 125_011_568,
  maxDownloadBytes: 200 * 1024 * 1024,
  url: "https://github.com/rokartur/rscode/releases/download/v1.151.0.6/RSCode-1.151.0.6-darwin-arm64.dmg",
  bundleName: "RSCode.app",
  executableName: "rscode",
  bundleId: "com.rokartur.rscode",
  bundleVersion: "1.151.0.6",
  teamId: "N529W98U62",
  license: "Apache-2.0",
  sourceUrl: "https://github.com/rokartur/rscode",
  minDarwinMajor: 22,
} as const;

export const RSCODE_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: RSCODE_PR_MAP_MOD_ID,
    name: "Pull Request Map",
    summary:
      "See every changed file as a treemap tile grouped by folder and zoom straight into its diff.",
  },
  {
    id: RSCODE_PEEL_STACK_MOD_ID,
    name: "Peel the Stack",
    summary:
      "Read a stack of commits or branches as one diff, then peel out any layer by itself.",
  },
];

interface ManagedExtensionDef {
  readonly modId: string;
  readonly id: string;
  readonly manifest: {
    readonly publisher: string;
    readonly name: string;
    readonly version: string;
  };
  readonly script: string;
}

const RSCODE_MANAGED_EXTENSIONS: readonly ManagedExtensionDef[] = [
  {
    modId: RSCODE_PR_MAP_MOD_ID,
    id: RSCODE_PR_MAP_EXTENSION_ID,
    manifest: rscodePrMapPackageJson,
    script: rscodePrMapExtensionScript,
  },
  {
    modId: RSCODE_PEEL_STACK_MOD_ID,
    id: RSCODE_PEEL_STACK_EXTENSION_ID,
    manifest: rscodePeelStackPackageJson,
    script: rscodePeelStackExtensionScript,
  },
];

async function ensureRealDirectory(
  dirPath: string,
  label: string,
): Promise<void> {
  try {
    const stat = await NodeFSP.lstat(dirPath);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`${label} must be a real directory, not a symlink.`);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code !== "ENOENT") throw error;
    await NodeFSP.mkdir(dirPath, { recursive: true, mode: 0o700 });
  }
}

async function atomicWriteFile(
  filePath: string,
  content: string,
  mode = 0o600,
): Promise<void> {
  const dir = NodePath.dirname(filePath);
  await ensureRealDirectory(dir, "RSCode profile directory");
  const temp = NodePath.join(
    dir,
    `.${NodePath.basename(filePath)}-${NodeCrypto.randomUUID()}.tmp`,
  );
  try {
    await NodeFSP.writeFile(temp, content, { flag: "wx", mode });
    await NodeFSP.rename(temp, filePath);
  } catch (error) {
    await NodeFSP.rm(temp, { force: true }).catch(() => {});
    throw error;
  }
}

function stripJsonComments(raw: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  let i = 0;
  while (i < raw.length) {
    const ch = raw.charAt(i);
    const next = raw.charAt(i + 1);
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < raw.length && raw[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < raw.length && !(raw[i] === "*" && raw[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

export function validateRSCodeEditableFile(
  file: string,
  content: string,
): void {
  if (file !== "settings.json" && file !== "keybindings.json") {
    throw new Error(`Unsupported RSCode editable file: ${file}`);
  }
  const trimmed = content.trim();
  if (!trimmed) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonComments(trimmed));
  } catch (error) {
    throw new Error(
      `RSCode ${file} contains invalid JSON. Fix the syntax before continuing.`,
      { cause: error },
    );
  }
  if (file === "settings.json") {
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("RSCode settings.json must be a JSON object.");
    }
  } else if (!Array.isArray(parsed)) {
    throw new Error("RSCode keybindings.json must be a JSON array.");
  }
}

export function rscodeUserDir(profileDir: string): string {
  return NodePath.join(profileDir, "ud", "User");
}

export function rscodeExtensionsDir(profileDir: string): string {
  return NodePath.join(profileDir, "ext");
}

async function syncManagedExtension(
  extensionsDir: string,
  ext: ManagedExtensionDef,
  enabled: boolean,
): Promise<void> {
  const extDir = NodePath.join(extensionsDir, ext.id);
  const indexPath = NodePath.join(extensionsDir, "extensions.json");
  const missing = (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  };
  const root = await NodeFSP.lstat(extensionsDir).catch(missing);
  if (!root && !enabled) return;
  if (!root?.isDirectory())
    throw new Error("Invalid RSCode extensions directory.");
  const index = await NodeFSP.lstat(indexPath).catch(missing);
  if (index && !index.isFile())
    throw new Error("Invalid RSCode extensions.json file.");
  const existing = await NodeFSP.lstat(extDir).catch(missing);
  if (existing && (existing.isSymbolicLink() || !existing.isDirectory())) {
    throw new Error(`Invalid RSCode extension directory: ${ext.id}`);
  }

  // A folder name alone does not grant ownership of an existing extension.
  const marker = NodePath.join(extDir, ".agent-native-managed");
  if (existing) {
    const owned = await NodeFSP.lstat(marker).catch(missing);
    if (
      !owned?.isFile() ||
      (await NodeFSP.readFile(marker, "utf8")) !== ext.id
    ) {
      if (!enabled) return;
      throw new Error(`An unmanaged extension already occupies ${ext.id}.`);
    }
  }
  const rawIndex = await NodeFSP.readFile(indexPath, "utf8").catch(missing);
  let entries: unknown[] = [];
  if (rawIndex !== undefined) {
    const parsed: unknown = JSON.parse(rawIndex);
    if (!Array.isArray(parsed)) {
      throw new Error("Invalid RSCode extensions.json list.");
    }
    entries = parsed;
  }

  if (enabled) {
    if (!existing) {
      await NodeFSP.mkdir(extDir, { mode: 0o700 });
      await atomicWriteFile(marker, ext.id);
    }
    await atomicWriteFile(
      NodePath.join(extDir, "package.json"),
      JSON.stringify(ext.manifest, null, 2) + "\n",
    );
    await atomicWriteFile(NodePath.join(extDir, "extension.js"), ext.script);
  }

  const next = entries.filter(
    (entry) =>
      !(
        typeof entry === "object" &&
        entry !== null &&
        (entry as { relativeLocation?: unknown }).relativeLocation === ext.id
      ),
  );
  if (enabled) {
    next.push({
      identifier: { id: ext.id },
      version: ext.manifest.version,
      location: { $mid: 1, fsPath: extDir, path: extDir, scheme: "file" },
      relativeLocation: ext.id,
    });
  }
  if (
    rawIndex === undefined
      ? enabled
      : JSON.stringify(next) !== JSON.stringify(entries)
  ) {
    await atomicWriteFile(indexPath, JSON.stringify(next, null, 2) + "\n");
  }

  if (!enabled && existing) {
    for (const file of [
      "package.json",
      "extension.js",
      ".agent-native-managed",
    ]) {
      await NodeFSP.rm(NodePath.join(extDir, file), { force: true });
    }
    await NodeFSP.rmdir(extDir).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOTEMPTY" && error.code !== "ENOENT") throw error;
    });
  }
}

export async function syncRSCodeProfile(
  profileDir: string,
  enabledMods: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const udDir = NodePath.join(profileDir, "ud");
  const userDir = rscodeUserDir(profileDir);
  const extDir = rscodeExtensionsDir(profileDir);
  const sharedDir = NodePath.join(profileDir, "shared");
  await ensureRealDirectory(profileDir, "RSCode profile");
  await ensureRealDirectory(udDir, "RSCode user data");
  await Promise.all([
    ensureRealDirectory(userDir, "RSCode User config"),
    ensureRealDirectory(extDir, "RSCode extensions"),
    ensureRealDirectory(sharedDir, "RSCode shared data"),
  ]);

  const settingsPath = NodePath.join(userDir, "settings.json");
  const hasSettings = await NodeFSP.lstat(settingsPath).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return undefined;
      throw error;
    },
  );
  if (hasSettings && !hasSettings.isFile())
    throw new Error("Invalid RSCode settings file.");
  if (!hasSettings) {
    await atomicWriteFile(
      settingsPath,
      JSON.stringify(
        {
          "telemetry.telemetryLevel": "off",
          "update.mode": "none",
        },
        null,
        2,
      ) + "\n",
    );
  }

  for (const ext of RSCODE_MANAGED_EXTENSIONS) {
    await syncManagedExtension(extDir, ext, enabledMods.has(ext.modId));
  }

  return state;
}

export async function cleanupRSCodeProfile(
  profileDir: string,
  state: NativeExternalStoredState,
): Promise<NativeExternalProfileCleanupResult> {
  const errors: string[] = [];
  const profile = await NodeFSP.lstat(profileDir).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
      return undefined;
    },
  );
  if (profile && !profile.isDirectory())
    return { state, errors: ["Invalid RSCode profile directory."] };
  const extDir = rscodeExtensionsDir(profileDir);
  for (const ext of RSCODE_MANAGED_EXTENSIONS) {
    try {
      await syncManagedExtension(extDir, ext, false);
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : `Could not remove RSCode extension ${ext.id}.`,
      );
    }
  }
  return {
    state: {
      ...state,
      enabledMods: errors.length ? state.enabledMods : [],
    },
    errors,
  };
}

export const RSCODE_NATIVE_MANIFEST: NativeExternalManifest = {
  id: "rscode",
  name: "RSCode",
  version: RSCODE_RELEASE.version,
  minCompatibleVersion: RSCODE_RELEASE.minCompatibleVersion,
  minDarwinMajor: RSCODE_RELEASE.minDarwinMajor,
  sha256: RSCODE_RELEASE.sha256,
  bytes: RSCODE_RELEASE.bytes,
  maxDownloadBytes: RSCODE_RELEASE.maxDownloadBytes,
  urls: [RSCODE_RELEASE.url],
  bundleName: RSCODE_RELEASE.bundleName,
  executableName: RSCODE_RELEASE.executableName,
  bundleId: RSCODE_RELEASE.bundleId,
  teamId: RSCODE_RELEASE.teamId,
  license: RSCODE_RELEASE.license,
  sourceUrl: RSCODE_RELEASE.sourceUrl,
  systemAppNames: [],
  stripCopyMetadataPreserveQuarantine: true,
  verifyGatekeeper: true,
  guardWhileRunning: true,
  editableRelativeDir: "ud/User",
  editableFiles: ["settings.json", "keybindings.json"],
  validateEditableFile: validateRSCodeEditableFile,
  editPrompt: (workspaceDir) =>
    `RSCode · Isolated profile customization\n\nEdit only settings.json or keybindings.json inside this isolated Agent-Native RSCode profile (${workspaceDir}). Never touch ~/.rscode, ~/Library/Application Support/RSCode, or global system settings. Keep changes valid JSON so RSCode live-reloads them cleanly and Undo restores cleanly.`,
  mods: RSCODE_MOD_SPECS,
  syncProfile: syncRSCodeProfile,
  cleanupProfile: cleanupRSCodeProfile,
  buildLaunch: (profileDir, baseEnv) => ({
    args: [
      "--user-data-dir",
      NodePath.join(profileDir, "ud"),
      "--extensions-dir",
      NodePath.join(profileDir, "ext"),
      "--shared-data-dir",
      NodePath.join(profileDir, "shared"),
      "--disable-updates",
      "--disable-telemetry",
      "--skip-welcome",
      "--skip-release-notes",
    ],
    env: { ...baseEnv },
  }),
};
