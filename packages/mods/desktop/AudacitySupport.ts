import { musicManifest } from "./AudacityMixxxProfile.ts";
import { AUDACITY_MOD_SPECS, syncAudacityMods } from "./AudacityModsSupport.ts";

const music = musicManifest({
  id: "audacity",
  name: "Audacity",
  version: "4.0.2",
  minDarwinMajor: 22,
  sourceUrl: "https://github.com/audacity/audacity",
  license: "GPL-3.0-only",
  url: "https://github.com/audacity/audacity/releases/download/Audacity-4.0.2/audacity-macOS-4.0.2-arm64.dmg",
  bytes: 50_030_766,
  sha256: "fd462da6204cbf9758b44c7ce1c29d5fe5cab4f31ba308d33c125f1b170401c3",
  bundleName: "Audacity 4.app",
  bundleId: "org.audacityteam.audacity4",
  executableName: "audacity",
  teamId: "6EPAF2X3PR",
  launch: (profile) => ({
    args: ["--crash-dumps-dir", profile + "/tmp"],
    // Skip both sides of Audacity 4's forwarding to a per-user singleton.
    env: { AU_ALLOW_MULTIPLE_PROCESSES: "1" },
  }),
});

// Mods are two Nyquist plug-ins in the private profile; the shared music launch stays as is.
export const AUDACITY_NATIVE_MANIFEST: typeof music = {
  ...music,
  mods: AUDACITY_MOD_SPECS,
  async syncProfile(profile, enabled, state) {
    return syncAudacityMods(
      profile,
      enabled,
      await music.syncProfile(profile, enabled, state),
    );
  },
  async cleanupProfile(profile, state) {
    try {
      const cleaned = await syncAudacityMods(profile, new Set(), state);
      return { state: { ...cleaned, enabledMods: [] }, errors: [] };
    } catch (error) {
      return {
        state,
        errors: [
          error instanceof Error
            ? error.message
            : "Could not clean up Audacity plug-ins.",
        ],
      };
    }
  },
};
