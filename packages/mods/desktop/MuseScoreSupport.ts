import { musicProfile } from "./MuseScoreHelioProfile.ts";
import {
  MUSESCORE_MOD_SPECS,
  syncMuseScoreMods,
} from "./MuseScoreModsSupport.ts";
import type { NativeExternalManifest } from "./nativeTypes.ts";

const version = "4.7.8";
const bytes = 207_020_503;
const sourceUrl = "https://github.com/musescore/MuseScore";
function parseStartup(content: string) {
  const value: unknown = JSON.parse(content);
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => key !== "session") ||
    ("session" in value &&
      value.session !== "start-empty" &&
      value.session !== "start-with-new")
  ) {
    throw new Error(
      "Use an empty object or set session to start-empty or start-with-new.",
    );
  }
  return value as { session?: "start-empty" | "start-with-new" };
}

const startup = musicProfile<ReturnType<typeof parseStartup>>(
  "startup.json",
  {},
  parseStartup,
);

export const MUSESCORE_NATIVE_MANIFEST: NativeExternalManifest = {
  id: "musescore",
  name: "MuseScore Studio",
  version,
  minCompatibleVersion: version,
  normalizeVersion: (raw) => (raw === version ? version : null),
  license: "GPL-3.0-only",
  sourceUrl,
  urls: [
    `${sourceUrl}/releases/download/v${version}/MuseScore-Studio-${version}.261202124.dmg`,
  ],
  bytes,
  maxDownloadBytes: bytes,
  sha256: "9d6f24d9cdf7293a1c6e9c5486e8f281ea18c91bf6794c48bc20ded255e63207",
  bundleName: "MuseScore 4.app",
  executableName: "mscore",
  bundleId: "org.musescore.MuseScore",
  teamId: "6EPAF2X3PR",
  systemAppNames: [],
  verifyGatekeeper: true,
  stripCopyMetadataPreserveQuarantine: true,
  mods: MUSESCORE_MOD_SPECS,
  ...startup.settings,
  editPrompt: (workspace) =>
    `Edit only startup.json in ${workspace}. Set "session" to "start-empty" for Home or "start-with-new" for the new score wizard. Use {} for the app default. Quit and reopen from the Store to apply. Leave scores, recovery data, plug-ins, sounds and other profiles alone.`,
  async syncProfile(profile, enabled, state) {
    await startup.prepare(profile);
    startup.read(profile);
    return syncMuseScoreMods(profile, enabled, state);
  },
  async cleanupProfile(profile, state) {
    try {
      const cleaned = await syncMuseScoreMods(profile, new Set(), {
        ...state,
        enabledMods: [],
      });
      return { state: { ...cleaned, enabledMods: [] }, errors: [] };
    } catch (error) {
      return {
        state,
        errors: [
          error instanceof Error
            ? error.message
            : "Could not clean up MuseScore plug-ins.",
        ],
      };
    }
  },
  buildLaunch(profile) {
    const { session } = startup.read(profile);
    return {
      args: session ? ["--session-type", session] : [],
      env: startup.env(profile),
    };
  },
};
