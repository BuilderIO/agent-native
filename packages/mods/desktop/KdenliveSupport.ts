// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Kdenlive helper scripts in a private profile.
import { KDENLIVE_PROJECT_JS } from "./KdenliveScripts.ts";
import {
  CUT_PAUSES_MOD_ID,
  MLT_MOD_SPECS,
  VERTICAL_COPY_MOD_ID,
  mltEditPrompt,
  mltManifestParts,
  syncMltMods,
  type MltEditor,
} from "./MltStoreMods.ts";
import type {
  NativeExternalManifest,
  NativeExternalStoredState,
} from "./nativeTypes.ts";

export const KDENLIVE_CUT_PAUSES_MOD_ID = CUT_PAUSES_MOD_ID;
export const KDENLIVE_VERTICAL_COPY_MOD_ID = VERTICAL_COPY_MOD_ID;
export const KDENLIVE_MOD_SPECS = MLT_MOD_SPECS;

const EDITOR: MltEditor = {
  name: "Kdenlive",
  projectFile: "kdenlive_project.mjs",
  projectSource: KDENLIVE_PROJECT_JS,
};

export const syncKdenliveMods = (
  profile: string,
  enabled: ReadonlySet<string>,
  state: NativeExternalStoredState,
) => syncMltMods(EDITOR, profile, enabled, state);

export const kdenliveEditPrompt = (workspace: string, runtime?: string) =>
  mltEditPrompt(
    {
      name: "Kdenlive",
      extension: "kdenlive",
      voice: '["A1"]',
      unsaved:
        "If Kdenlive asks about unsaved changes, Cancel keeps them; Do Not Save discards them.",
    },
    workspace,
    runtime,
  );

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
  editPrompt: (workspace) => kdenliveEditPrompt(workspace),
  ...mltManifestParts(EDITOR),
};
