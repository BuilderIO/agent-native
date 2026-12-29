// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes the Shotcut helper scripts in a private profile.
import * as NodePath from "node:path";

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
import { SHOTCUT_PROJECT_JS } from "./ShotcutScripts.ts";

export const SHOTCUT_CUT_PAUSES_MOD_ID = CUT_PAUSES_MOD_ID;
export const SHOTCUT_VERTICAL_COPY_MOD_ID = VERTICAL_COPY_MOD_ID;
export const SHOTCUT_MOD_SPECS = MLT_MOD_SPECS;

const EDITOR: MltEditor = {
  name: "Shotcut",
  projectFile: "shotcut_project.mjs",
  projectSource: SHOTCUT_PROJECT_JS,
  // Shotcut keeps its settings, recent files and presets here.
  profileDirs: ["appdata"],
};

export const syncShotcutMods = (
  profile: string,
  enabled: ReadonlySet<string>,
  state: NativeExternalStoredState,
) => syncMltMods(EDITOR, profile, enabled, state);

export const shotcutEditPrompt = (workspace: string, runtime?: string) =>
  mltEditPrompt(
    {
      name: "Shotcut",
      extension: "mlt",
      voice: '["V1"] or ["A1"], the track with the voice,',
      unsaved:
        "If Shotcut asks to save changes, Cancel keeps them open; No discards them.",
    },
    workspace,
    runtime,
  );

const VERSION = "26.11.15";

export const SHOTCUT_NATIVE_MANIFEST: NativeExternalManifest = {
  id: "shotcut",
  name: "Shotcut",
  version: VERSION,
  minCompatibleVersion: VERSION,
  normalizeVersion: (value) => (value === VERSION ? value : null),
  minDarwinMajor: 21,
  sourceUrl: "https://github.com/mltframework/shotcut",
  license: "GPL-3.0-only",
  urls: [
    "https://github.com/mltframework/shotcut/releases/download/v26.11.15/shotcut-macos-26.11.15.dmg",
  ],
  bytes: 211_234_714,
  maxDownloadBytes: 211_234_714,
  sha256: "664c6ea4195d58dbf3fd43f3d74ae46d59b6310f9ac628d5e70a8e2786a4f80b",
  bundleName: "Shotcut.app",
  bundleId: "com.Meltytech.Shotcut",
  executableName: "Shotcut",
  teamId: "Y6RX44QG2G",
  systemAppNames: [],
  stripCopyMetadataPreserveQuarantine: true,
  verifyGatekeeper: true,
  editPrompt: (workspace) => shotcutEditPrompt(workspace),
  ...mltManifestParts(EDITOR, (profile) => [
    "--appdata",
    NodePath.join(profile, "appdata"),
    "--noupgrade",
  ]),
};
