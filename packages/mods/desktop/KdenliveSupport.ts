// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Kdenlive helper scripts in a private profile.
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import {
  KDENLIVE_CUT_PAUSES_JS,
  KDENLIVE_PROJECT_JS,
  KDENLIVE_VERTICAL_COPY_JS,
} from "./KdenliveScripts.ts";
import {
  musicHomeEnv,
  prepareMusicHome,
  privateDirectory,
} from "./MuseScoreHelioProfile.ts";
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

export function kdenliveEditPrompt(
  workspace: string,
  runtime = process.execPath,
): string {
  const run = (path: string) =>
    `ELECTRON_RUN_AS_NODE=1 ${quoteShell(runtime)} ${quoteShell(`${workspace}/${path}`)} PROJECT`;
  return `Help with the user's Kdenlive project. Tools are scripts under ${quoteShell(workspace)}; a folder exists only for a mod the user has turned on. Run them exactly as written here, replacing PROJECT with the project path in single quotes (write any single quote inside it as '\\''); they need no Python or developer tools.
Ask the user to save first. Both tools read the last saved .kdenlive file and leave unsaved timeline changes out of the copy. Ask which file to use if unclear.
Cut the pauses: ${run("cut-pauses/cut_pauses.mjs")} --dry-run, then without --dry-run. Options: --min-pause, --threshold, --padding, --voice-track A1 when music plays under the voice (music is then cut at the same places).
Vertical copy: ${run("vertical-copy/vertical_copy.mjs")}, with --focus 0..1 or --clip-focus CLIP=FOCUS to move the crop. Tell the user which clips are listed in checkByHand.
When the tool returns an output path, give the exact filename and path and explain how to open the copy with File > Open. If Kdenlive asks about unsaved changes, tell the user to choose Cancel to keep those edits on screen. Do Not Save discards them. A null output means no copy was made. To return to the original, reopen it after saving any edits you want to keep. Never edit, overwrite or delete the original, never close, quit or relaunch Kdenlive, and never claim to have changed the open window. If a script reports an error, explain it; do not edit the project by hand to get around it.`;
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
    await prepareMusicHome(profile);
    await privateDirectory(NodePath.join(profile, "AgentNative"));
    return syncKdenliveMods(profile, enabled, state);
  },
  async cleanupProfile(profile, state) {
    try {
      const cleaned = await syncKdenliveMods(profile, new Set(), state);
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
  buildLaunch: (profile) => ({ args: [], env: musicHomeEnv(profile) }),
};
