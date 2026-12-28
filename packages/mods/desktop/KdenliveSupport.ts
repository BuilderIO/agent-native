// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Kdenlive helper scripts in a private profile.
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import {
  KDENLIVE_CUT_PAUSES_JS,
  KDENLIVE_PROJECT_JS,
  KDENLIVE_VERTICAL_COPY_JS,
} from "./KdenliveScripts.ts";
import { musicHomeEnv } from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalManifest,
  NativeExternalModSpec,
  NativeExternalStoredState,
} from "./nativeTypes.ts";

export const KDENLIVE_CUT_PAUSES_MOD_ID = "cut-pauses";
export const KDENLIVE_VERTICAL_COPY_MOD_ID = "vertical-copy";

export const KDENLIVE_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: KDENLIVE_CUT_PAUSES_MOD_ID,
    name: "Cut the pauses",
    summary:
      "Make a tighter copy of your timeline with the silent gaps removed.",
  },
  {
    id: KDENLIVE_VERTICAL_COPY_MOD_ID,
    name: "Make a vertical copy",
    summary:
      "Turn a wide project into a 9:16 copy you can still adjust clip by clip.",
  },
];

// Each mod owns its folder, so removing one never affects the other.
const MANAGED = [
  {
    id: KDENLIVE_CUT_PAUSES_MOD_ID,
    script: "cut_pauses.mjs",
    source: KDENLIVE_CUT_PAUSES_JS,
  },
  {
    id: KDENLIVE_VERTICAL_COPY_MOD_ID,
    script: "vertical_copy.mjs",
    source: KDENLIVE_VERTICAL_COPY_JS,
  },
] as const;

const filesFor = (mod: (typeof MANAGED)[number]) =>
  [
    [mod.script, mod.source],
    ["kdenlive_project.mjs", KDENLIVE_PROJECT_JS],
  ] as const;

async function privateDirectory(path: string) {
  await NodeFSP.mkdir(path, { recursive: true, mode: 0o700 });
  if (!(await NodeFSP.lstat(path)).isDirectory()) {
    throw new Error("The Kdenlive profile must use real directories.");
  }
}

async function read(path: string) {
  const stat = await NodeFSP.lstat(path).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return undefined;
      throw error;
    },
  );
  if (!stat) return undefined;
  if (!stat.isFile() || stat.nlink !== 1) return null;
  return NodeFSP.readFile(path, "utf8");
}

export async function syncKdenliveMods(
  profile: string,
  enabled: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const managedKeys = { ...state.managedKeys };
  const changes: Array<() => Promise<unknown>> = [];
  for (const mod of MANAGED) {
    const installed = managedKeys[mod.id] !== undefined;
    if (!enabled.has(mod.id) && !installed) continue;
    await privateDirectory(NodePath.join(profile, "AgentNative"));
    const folder = NodePath.join(profile, "AgentNative", mod.id);
    await privateDirectory(folder);
    const previous = managedKeys[mod.id]?.value as
      | Record<string, string>
      | undefined;
    for (const [name, source] of filesFor(mod)) {
      const target = NodePath.join(folder, name);
      const existing = await read(target);
      const ours =
        typeof existing === "string" &&
        (existing === previous?.[name] || existing === source);
      if (enabled.has(mod.id)) {
        if (existing !== undefined && !ours) {
          throw new Error(
            `A changed ${name} is already there. Turn off this mod to keep your copy.`,
          );
        }
        if (existing !== source) {
          changes.push(() =>
            NodeFSP.writeFile(target, source, { mode: 0o600 }),
          );
        }
      } else if (ours) {
        changes.push(() => NodeFSP.unlink(target));
      }
    }
    if (enabled.has(mod.id)) {
      managedKeys[mod.id] = {
        value: Object.fromEntries(filesFor(mod)),
        hadPrevious: false,
      };
    } else {
      delete managedKeys[mod.id];
      // Only an empty folder goes; a file the user changed keeps it.
      changes.push(() =>
        NodeFSP.rmdir(folder).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOTEMPTY") throw error;
        }),
      );
    }
  }
  // Every file is checked above before any of them changes.
  for (const apply of changes) await apply();
  return {
    ...state,
    managedKeys: Object.keys(managedKeys).length ? managedKeys : undefined,
  };
}

// Desktop's own binary runs as Node, so a clean Mac needs nothing installed.
// Literal shell argument: nothing inside single quotes is expanded.
const quoteShell = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`;

// Desktop keeps only the first 2,000 characters, so the safety rules lead and
// each long path appears once. User text goes in request.json, never the shell.
export function kdenliveEditPrompt(
  workspace: string,
  runtime = process.execPath,
): string {
  return `Help with the user's Kdenlive project. Always: never edit, overwrite or delete a .kdenlive file yourself; never close, quit or relaunch Kdenlive; never claim you changed the open window. If a tool reports an error, explain it and stop.
Tools read the last saved file, so ask the user to save first, and which project if unclear.
Run: cd ${quoteShell(workspace)} && ELECTRON_RUN_AS_NODE=1 ${quoteShell(runtime)} SCRIPT --request request.json
First write request.json in that folder with your file tool, such as {"project":"/full/path.kdenlive","dryRun":true}. Never put a project path or track name in a command.
SCRIPT is cut-pauses/cut_pauses.mjs (options minPause, threshold, padding; voiceTracks ["A1"] when music plays under the voice) or vertical-copy/vertical_copy.mjs (focus 0 to 1; clipFocus {"2":0.3}). Only mods the user turned on exist. Dry run first.
A returned "output" is a new copy: give its name and path, and say to open it with File > Open. If Kdenlive asks about unsaved changes, Cancel keeps them; Do Not Save discards them. null means no copy was made. Name any checkByHand clips.`;
}

const VERSION = "26.12";

export const KDENLIVE_NATIVE_MANIFEST: NativeExternalManifest = {
  id: "kdenlive",
  name: "Kdenlive",
  version: VERSION,
  minCompatibleVersion: VERSION,
  normalizeVersion: (value) => (value === VERSION ? value : null),
  minDarwinMajor: 22,
  sourceUrl: "https://invent.kde.org/multimedia/kdenlive",
  license: "GPL-3.0-only",
  urls: [
    "https://download.kde.org/stable/kdenlive/26.12/macOS/kdenlive-26.12.0-arm64.dmg",
  ],
  bytes: 142_596_198,
  maxDownloadBytes: 142_596_198,
  sha256: "cce81689424ecc5a8b70ba442d4c8bdb7e7842724f3675dd4b7ec690fa860b65",
  bundleName: "kdenlive.app",
  bundleId: "org.kde.Kdenlive",
  executableName: "kdenlive",
  teamId: "5433B4KXM8",
  systemAppNames: [],
  stripCopyMetadataPreserveQuarantine: true,
  verifyGatekeeper: true,
  guardWhileRunning: true,
  mods: KDENLIVE_MOD_SPECS,
  editableRelativeDir: "AgentNative",
  editableFiles: [],
  editPrompt: (workspace) => kdenliveEditPrompt(workspace),
  async syncProfile(profile, enabled, state) {
    await privateDirectory(NodePath.dirname(profile));
    await privateDirectory(profile);
    for (const name of ["Documents", "Library", "tmp", "AgentNative"]) {
      await privateDirectory(NodePath.join(profile, name));
    }
    return syncKdenliveMods(profile, enabled, state);
  },
  async cleanupProfile(profile, state) {
    try {
      const cleaned = await syncKdenliveMods(profile, new Set(), state);
      await NodeFSP.rm(NodePath.join(profile, "AgentNative", "request.json"), {
        force: true,
      });
      return { state: { ...cleaned, enabledMods: [] }, errors: [] };
    } catch (error) {
      return {
        state,
        errors: [
          error instanceof Error
            ? error.message
            : "Could not clean up Kdenlive tools.",
        ],
      };
    }
  },
  // HOME alone does not separate macOS preferences, so deny them; files stay
  // readable so media opens. The system's Open and Save windows run outside the
  // sandbox and still share their last folder and size by bundle ID.
  buildLaunch: (profile) => ({
    args: [],
    env: {
      ...musicHomeEnv(profile),
      XDG_CONFIG_HOME: NodePath.join(profile, "config"),
      XDG_DATA_HOME: NodePath.join(profile, "data"),
      XDG_CACHE_HOME: NodePath.join(profile, "cache"),
    },
    sandboxProfile: "(version 1)\n(allow default)\n(deny user-preference*)",
  }),
};
