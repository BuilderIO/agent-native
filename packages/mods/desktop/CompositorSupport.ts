import { cocoaManifest } from "./CompositorRustyFilesSupport.ts";

export const COMPOSITOR_NATIVE_MANIFEST = cocoaManifest({
  id: "compositor",
  name: "Compositor",
  version: "1.9.5",
  sourceUrl: "https://github.com/robbietilton/Compositor",
  url: "https://github.com/robbietilton/Compositor/releases/download/v1.9.5/Compositor.dmg",
  sha256: "88cf83fc9ba33f4bfc4cf559c1cbb8999ea3c7d7eb50e73bb1149e9b42e65d31",
  bytes: 9_483_184,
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
