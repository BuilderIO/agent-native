// @effect-diagnostics nodeBuiltinImport:off -- Electron main prepares Hex's private configuration and control directories.
import * as NodePath from "node:path";

import source from "../../../mods/hex/source.json" with { type: "json" };
import {
  musicHomeEnv,
  prepareMusicHome,
  privateDirectory,
} from "./MuseScoreHelioProfile.ts";
import type { NativeExternalManifest } from "./nativeTypes.ts";

const release = source.upstream.macosArm64Dmg;

export const HEX_NATIVE_MANIFEST: NativeExternalManifest = {
  ...release,
  id: "hex",
  name: source.name,
  version: release.shortVersion,
  minDarwinMajor: 24,
  minCompatibleVersion: release.shortVersion,
  normalizeVersion: (raw) => (raw === release.shortVersion ? raw : null),
  license: source.license.spdx,
  sourceUrl: source.upstream.repository,
  urls: [release.url],
  maxDownloadBytes: release.bytes,
  systemAppNames: [],
  verifyGatekeeper: true,
  guardWhileRunning: true,
  mods: [],
  editableRelativeDir: "../preferences",
  editableFiles: [],
  async syncProfile(profile, _, state) {
    await prepareMusicHome(profile);
    await privateDirectory(NodePath.join(profile, "support"));
    await privateDirectory(NodePath.join(profile, ".config"));
    await privateDirectory(NodePath.join(profile, ".config", "hex"));
    return state;
  },
  buildLaunch: (profile) => ({
    args: ["app"],
    env: {
      ...musicHomeEnv(profile),
      // Hex scopes its control endpoint and models here and skips linking a global CLI.
      HEX_APPLICATION_SUPPORT_DIR: NodePath.join(profile, "support"),
      HEX_DISABLE_UPDATES: "1",
    },
  }),
};
