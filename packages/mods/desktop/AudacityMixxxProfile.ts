// @effect-diagnostics nodeBuiltinImport:off -- Electron prepares a private home and resolves sandbox paths before launch.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import {
  musicHomeEnv,
  musicProfile,
  prepareMusicHome,
  privateDirectory,
} from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalManifest,
  NativeExternalModSpec,
} from "./nativeTypes.ts";

interface MusicApp extends Pick<
  NativeExternalManifest,
  | "name"
  | "version"
  | "minDarwinMajor"
  | "sourceUrl"
  | "license"
  | "bytes"
  | "sha256"
  | "bundleName"
  | "bundleId"
  | "executableName"
  | "teamId"
> {
  readonly id: "anarlog" | "audacity" | "meetily" | "mixxx";
  readonly url: string;
  readonly mod?: NativeExternalModSpec;
  readonly launch: (
    profile: string,
    enabled: boolean,
  ) => {
    args: string[];
    env: NodeJS.ProcessEnv;
  };
}

const largerControls = {
  id: "large-controls",
  name: "Larger controls",
  summary: "Enlarge controls and text to 125% or your chosen scale.",
};

const preferences = musicProfile<number>("scale.json", 125, (content) => {
  if (Buffer.byteLength(content) > 64)
    throw new Error("Expected a display percentage.");
  const percent: unknown = JSON.parse(content);
  if (typeof percent !== "number" || ![110, 125, 150].includes(percent)) {
    throw new Error("Choose 110, 125 or 150 percent.");
  }
  return percent;
});

// HOME alone cannot isolate macOS preferences, system plug-ins or external libraries.
// Keep the verified bundle read-only and exclude even private plug-ins from executable mappings.
// The audio component registrar stays reachable: without it Core Audio cannot open the microphone.
// Other makers' audio units would run in Apple's hosting service, outside this sandbox and its
// network block, so that service and the plug-in extension directory stay out of reach.
function sandbox(profile: string, bundleName: string) {
  const base = NodeFS.realpathSync(NodePath.dirname(profile));
  const home = NodePath.join(base, "profile");
  const bundle = NodePath.join(base, bundleName);
  if (
    NodeFS.realpathSync(profile) !== home ||
    !NodeFS.lstatSync(bundle).isDirectory()
  ) {
    throw new Error("Invalid music app directory.");
  }
  return `(version 1)
(allow default)
(deny file-read-data file-write* file-map-executable)
(allow file-read-data file-map-executable
  (subpath "/System") (subpath "/usr/lib") (subpath ${JSON.stringify(bundle)}))
(deny file-read-data file-map-executable (subpath "/System/Volumes/Data"))
(allow file-read-data (literal "/") (subpath "/usr/share") (subpath "/private/etc")
  (subpath "/Library/Fonts") (subpath "/dev"))
(allow file-read-data file-write* (subpath ${JSON.stringify(home)}) (literal "/dev/null"))
(deny user-preference*)
(deny network-outbound (remote ip "*:*"))
(deny mach-lookup (global-name "com.apple.pluginkit.pkd")
  (global-name-regex #"AUHostingService") (xpc-service-name-regex #"AUHostingService"))`;
}

export function musicManifest(app: MusicApp): NativeExternalManifest {
  const { url, mod, launch, ...release } = app;
  return {
    ...release,
    minCompatibleVersion: app.version,
    normalizeVersion: (value) => (value === app.version ? value : null),
    urls: [url],
    maxDownloadBytes: app.bytes,
    systemAppNames: [],
    stripCopyMetadataPreserveQuarantine: true,
    verifyGatekeeper: true,
    mods: mod ? [mod, largerControls] : [],
    ...(mod
      ? {
          ...preferences.settings,
          editPrompt: (workspace: string) =>
            `Edit only ${workspace}/scale.json. Use one number (110, 125 or 150) for the display percentage. Enable Larger controls and reopen ${app.name} to apply. Leave projects, libraries, plug-ins, devices and permissions untouched.`,
        }
      : {
          guardWhileRunning: true,
          editableRelativeDir: ".",
          editableFiles: [],
        }),
    async syncProfile(profile, enabled, state) {
      if (mod) await preferences.prepare(profile);
      else await prepareMusicHome(profile);
      if (app.id === "anarlog")
        await privateDirectory(NodePath.join(profile, "Downloads"));
      await Promise.all(
        ["Music", "plugins", "settings"].map((name) =>
          privateDirectory(NodePath.join(profile, name)),
        ),
      );
      if (mod && enabled.has(largerControls.id)) preferences.read(profile);
      return state;
    },
    cleanupProfile: async () => ({ state: { enabledMods: [] }, errors: [] }),
    buildLaunch(profile, _baseEnv, _options, enabled) {
      const enabledSet = enabled ? new Set(enabled) : new Set<string>();
      const custom = launch(
        profile,
        mod !== undefined && enabledSet.has(mod.id),
      );
      const plugins = NodePath.join(profile, "plugins");
      return {
        sandboxProfile:
          sandbox(profile, app.bundleName) +
          (app.id === "anarlog"
            ? `
(deny network-inbound (local ip "*:*"))
(allow file-read-data (literal "/private/var/db/eligibilityd/eligibility.plist"))
(allow user-preference-read (preference-domain "kcfpreferencesanyapplication"))`
            : ""),
        args: custom.args,
        env: {
          ...musicHomeEnv(profile),
          ...(mod && enabledSet.has(largerControls.id)
            ? { QT_SCALE_FACTOR: String(preferences.read(profile) / 100) }
            : {}),
          ...custom.env,
          LADSPA_PATH: plugins,
          LV2_PATH: plugins,
          VAMP_PATH: plugins,
          VST_PATH: plugins,
          VST3_PATH: plugins,
          XDG_CONFIG_HOME: NodePath.join(profile, "settings"),
          XDG_DATA_HOME: NodePath.join(profile, "Library"),
          XDG_CACHE_HOME: NodePath.join(profile, "tmp"),
        },
      };
    },
  };
}
