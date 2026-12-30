import { musicManifest } from "./AudacityMixxxProfile.ts";

export const MIXXX_NATIVE_MANIFEST = musicManifest({
  id: "mixxx",
  name: "Mixxx",
  version: "2.5.6",
  minDarwinMajor: 20,
  sourceUrl: "https://github.com/mixxxdj/mixxx",
  license: "GPL-2.0-or-later",
  url: "https://downloads.mixxx.org/releases/2.5.6/mixxx-2.5.6-macosarm.dmg",
  bytes: 65_741_985,
  sha256: "f724cd8b0048a60963f11694acbffb2438a89c1cf732117559ac3031f8486e27",
  bundleName: "Mixxx.app",
  bundleId: "org.mixxx.mixxx",
  executableName: "Mixxx",
  teamId: "JBLRSP95FC",
  mod: {
    id: "classic-meters",
    name: "Classic meters",
    summary: "Use the classic VU meters in the mixer.",
  },
  launch: (profile, classicMeters) => ({
    args: [
      "--settings-path",
      profile + "/settings",
      ...(classicMeters ? ["--enable-legacy-vumeter"] : []),
    ],
    env: {},
  }),
});
