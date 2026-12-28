// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the helper scripts in a private profile.
// "Cut the pauses" and "Make a vertical copy" for editors that save MLT XML.
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { MLT_JS, cutPausesJs, verticalCopyJs } from "./MltScripts.ts";
import { musicHomeEnv } from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalManifest,
  NativeExternalModSpec,
  NativeExternalStoredState,
} from "./nativeTypes.ts";

export const CUT_PAUSES_MOD_ID = "cut-pauses";
export const VERTICAL_COPY_MOD_ID = "vertical-copy";

export const MLT_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: CUT_PAUSES_MOD_ID,
    name: "Cut the pauses",
    summary:
      "Make a tighter copy of your timeline with the silent gaps removed.",
  },
  {
    id: VERTICAL_COPY_MOD_ID,
    name: "Make a vertical copy",
    summary:
      "Turn a wide project into a 9:16 copy you can still adjust clip by clip.",
  },
];

export interface MltEditor {
  readonly name: string;
  /** The module in each mod folder that reads this editor's projects. */
  readonly projectFile: string;
  readonly projectSource: string;
  /** Folders the app needs in its profile. */
  readonly profileDirs?: readonly string[];
}

// Each mod owns its folder, so removing one never affects the other.
const managedFor = (editor: MltEditor) =>
  (
    [
      [CUT_PAUSES_MOD_ID, "cut_pauses.mjs", cutPausesJs(editor.projectFile)],
      [
        VERTICAL_COPY_MOD_ID,
        "vertical_copy.mjs",
        verticalCopyJs(editor.projectFile),
      ],
    ] as const
  ).map(([id, script, source]) => ({
    id,
    files: [
      [script, source],
      [editor.projectFile, editor.projectSource],
      ["mlt.mjs", MLT_JS],
    ] as const,
  }));

async function privateDirectory(path: string, name: string) {
  await NodeFSP.mkdir(path, { recursive: true, mode: 0o700 });
  if (!(await NodeFSP.lstat(path)).isDirectory()) {
    throw new Error(`The ${name} profile must use real directories.`);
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

export async function syncMltMods(
  editor: MltEditor,
  profile: string,
  enabled: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const managedKeys = { ...state.managedKeys };
  const changes: Array<() => Promise<unknown>> = [];
  for (const mod of managedFor(editor)) {
    const installed = managedKeys[mod.id] !== undefined;
    if (!enabled.has(mod.id) && !installed) continue;
    await privateDirectory(NodePath.join(profile, "AgentNative"), editor.name);
    const folder = NodePath.join(profile, "AgentNative", mod.id);
    await privateDirectory(folder, editor.name);
    const previous = managedKeys[mod.id]?.value as
      | Record<string, string>
      | undefined;
    for (const [name, source] of mod.files) {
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
        value: Object.fromEntries(mod.files),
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
export function mltEditPrompt(
  app: {
    readonly name: string;
    readonly extension: string;
    /** Example tracks to name when music plays under the voice. */
    readonly voice: string;
    /** What the app's own unsaved-changes question does. */
    readonly unsaved: string;
  },
  workspace: string,
  runtime = process.execPath,
): string {
  return `Help with the user's ${app.name} project. Always: never edit, overwrite or delete a .${app.extension} file yourself; never close, quit or relaunch ${app.name}; never claim you changed the open window. If a tool reports an error, explain it and stop.
Tools read the last saved file, so ask the user to save first, and which project if unclear.
Run: cd ${quoteShell(workspace)} && ELECTRON_RUN_AS_NODE=1 ${quoteShell(runtime)} SCRIPT --request request.json
First write request.json in that folder with your file tool, such as {"project":"/full/path.${app.extension}","dryRun":true}. Never put a project path or track name in a command.
SCRIPT is cut-pauses/cut_pauses.mjs (options minPause, threshold, padding; voiceTracks ${app.voice} when music plays under the voice) or vertical-copy/vertical_copy.mjs (focus 0 to 1; clipFocus {"2":0.3}). Only mods the user turned on exist. Dry run first.
A returned "output" is a new copy: give its name and path, and say to open it with File > Open. ${app.unsaved} null means no copy was made. Name any checkByHand clips.`;
}

type ProfileParts = Pick<
  NativeExternalManifest,
  "guardWhileRunning" | "mods" | "editableRelativeDir" | "editableFiles"
> &
  Required<
    Pick<
      NativeExternalManifest,
      "syncProfile" | "cleanupProfile" | "buildLaunch"
    >
  >;

// Everything the two editors' manifests do the same way.
export function mltManifestParts(
  editor: MltEditor,
  args: (profile: string) => string[] = () => [],
): ProfileParts {
  const sync = (
    profile: string,
    enabled: ReadonlySet<string>,
    state: NativeExternalStoredState,
  ) => syncMltMods(editor, profile, enabled, state);
  return {
    guardWhileRunning: true,
    mods: MLT_MOD_SPECS,
    editableRelativeDir: "AgentNative",
    editableFiles: [],
    async syncProfile(profile, enabled, state) {
      await privateDirectory(NodePath.dirname(profile), editor.name);
      await privateDirectory(profile, editor.name);
      for (const name of [
        "Documents",
        "Library",
        "tmp",
        "AgentNative",
        ...(editor.profileDirs ?? []),
      ]) {
        await privateDirectory(NodePath.join(profile, name), editor.name);
      }
      return sync(profile, enabled, state);
    },
    async cleanupProfile(profile, state) {
      try {
        const cleaned = await sync(profile, new Set(), state);
        await NodeFSP.rm(
          NodePath.join(profile, "AgentNative", "request.json"),
          { force: true },
        );
        return { state: { ...cleaned, enabledMods: [] }, errors: [] };
      } catch (error) {
        return {
          state,
          errors: [
            error instanceof Error
              ? error.message
              : `Could not clean up ${editor.name} tools.`,
          ],
        };
      }
    },
    // HOME alone does not separate macOS preferences, so deny them; files stay
    // readable so media opens. The system's Open and Save windows run outside
    // the sandbox and still share their last folder and size by bundle ID.
    buildLaunch: (profile) => ({
      args: args(profile),
      env: {
        ...musicHomeEnv(profile),
        XDG_CONFIG_HOME: NodePath.join(profile, "config"),
        XDG_DATA_HOME: NodePath.join(profile, "data"),
        XDG_CACHE_HOME: NodePath.join(profile, "cache"),
      },
      sandboxProfile: "(version 1)\n(allow default)\n(deny user-preference*)",
    }),
  };
}
