import { cocoaManifest } from "./CompositorRustyFilesSupport.ts";

export const RUSTYFILES_NATIVE_MANIFEST = cocoaManifest({
  id: "rustyfiles",
  name: "RustyFiles",
  version: "1.3.0",
  sourceUrl: "https://github.com/gelenmedya/rustyfiles",
  url: "https://github.com/gelenmedya/rustyfiles/releases/download/v1.3.0/rustyfiles-mac.dmg",
  sha256: "0fc5fa1ca9731cb1cba5e48ef8b57798196204054e15451341d46052caf71052",
  bytes: 20_930_362,
  bundleName: "rustyfiles.app",
  executableName: "RustyFiles",
  bundleId: "com.rustyfiles.mac",
  teamId: "866R66G7BU",
  // Upstream uses RF_NOFERRY for a second copy without session writes, network
  // discovery, automatic folder organization or background update checks.
  env: { RF_NOFERRY: "1" },
  fixedArgs: [
    "-startup",
    "home",
    "-scriptState",
    "NO",
    "-globalHotKey",
    "",
    "-openMountedDisks",
    "NO",
    "-keepRunning",
    "NO",
  ],
  choices: {
    material: ["glass", "finder", "solid"],
    theme: ["system", "light", "dark", "black"],
    adaptiveLayout: [true, false],
    foldersFirst: [true, false],
  },
  mods: [
    {
      id: "compare-folders",
      name: "Compare folders",
      summary:
        "Find missing and changed files in two folders from the menu bar.",
      menuBar: true,
      defaults: {},
    },
    {
      id: "solid-surface",
      name: "Solid windows",
      summary: "Use an opaque window background for better contrast.",
      defaults: { material: "solid" },
    },
    {
      id: "adaptive-layout",
      name: "Media folders as tiles",
      summary:
        "Switch to tiles in folders that mostly contain photos or videos.",
      defaults: { adaptiveLayout: true },
    },
  ],
});
