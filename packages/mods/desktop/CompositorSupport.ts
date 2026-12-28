import { cocoaManifest } from "./CompositorRustyFilesSupport.ts";

export const COMPOSITOR_NATIVE_MANIFEST = cocoaManifest({
  id: "compositor",
  name: "Compositor",
  version: "2.2.1",
  sourceUrl: "https://github.com/robbietilton/Compositor",
  url: "https://github.com/robbietilton/Compositor/releases/download/v2.2.1/Compositor.dmg",
  sha256: "616746940b069c0908d6b996bd4ebe552ea4c10729375f9fa9b49e3c76e4673b",
  bytes: 9_642_303,
  bundleName: "Compositor.app",
  executableName: "Compositor",
  bundleId: "com.wonderassembly.compositor",
  teamId: "3E4X3B9Z9T",
  fixedArgs: [
    "-mcpAccess",
    "denied",
    "-SUEnableAutomaticChecks",
    "NO",
    "-SUAutomaticallyUpdate",
    "NO",
    "-SUHasLaunchedBefore",
    "YES",
  ],
  choices: {
    compositorAppearance: ["Auto", "Dark", "Light"],
    "navigator.visible": [true, false],
  },
  mods: [
    {
      id: "compare-edits",
      name: "Compare edits",
      summary:
        "Drag a divider across two saved projects or images from the menu bar.",
      menuBar: true,
      defaults: {},
    },
    {
      id: "follow-system",
      name: "Match Mac appearance",
      summary: "Switch the editor between light and dark with macOS.",
      defaults: { compositorAppearance: "Auto" },
    },
    {
      id: "navigator",
      name: "Show Navigator",
      summary: "Show a map of the canvas when zoomed to 300% or more.",
      defaults: { "navigator.visible": true },
    },
  ],
});
