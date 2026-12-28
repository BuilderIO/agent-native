import type { Status } from "./store-photo-report-data";
const gimpSource = "https://github.com/GNOME/gimp/blob/GIMP_3_2_2/";
export const relatedFeatures: Partial<
  Record<string, Partial<Record<string, [Status, string, string]>>>
> = {
  gimp: {
    "open-psd": [
      "partial",
      "GIMP kept the layers and mask in our sample, but the text became pixels and the Curves layer came in empty.",
      gimpSource + "plug-ins/file-psd/psd-load.c",
    ],
    masks: [
      "verified",
      "In GIMP we could still paint on the mask after reopening the project.",
      gimpSource + "app/core/gimplayermask.c",
    ],
    curves: [
      "partial",
      "GIMP can apply Curves as an editable filter on a layer. It didn’t preserve the separate Curves adjustment layer in our PSD.",
      gimpSource + "app/tools/gimpcurvestool.c",
    ],
    "smart-filters": [
      "verified",
      "After reopening our GIMP project, we could still hide, reorder and edit its filters.",
      gimpSource + "app/core/gimpdrawablefilter.c",
    ],
    history: [
      "verified",
      "In GIMP, we chose Edit > Undo History, clicked an earlier step to go back, then clicked the last step to see the finished edit again.",
      gimpSource + "app/widgets/gimpundoeditor.c#L416-L465",
    ],
    divider: [
      "partial",
      "GIMP’s split view compares the current filter with the picture before that filter.",
      gimpSource + "app/tools/gimpfiltertool.c#L406-L490",
    ],
    "psd-handoff": [
      "partial",
      "GIMP can export layer masks, but the new text in our PSD came back as pixels when we reopened it in GIMP.",
      gimpSource + "plug-ins/file-psd/psd-export.c",
    ],
    actions: [
      "missing",
      "GIMP uses its own scripts for batch jobs and has no built-in player for Photoshop action sets.",
      gimpSource + "plug-ins/meson.build",
    ],
    plugins: [
      "missing",
      "GIMP loads its own plug-ins and has no host for Photoshop UXP panels.",
      gimpSource + "app/plug-in/gimppluginmanager-restore.c",
    ],
  },
  photoshop: {
    "open-psd": [
      "partial",
      "Compositor 2.1.1 opened 23 of our 26 sample files and turned down the three 32-bit ones. It skipped some color adjustments and showed others differently.",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    ],
    masks: [
      "verified",
      "Compositor imports layer masks and keeps their link settings.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDDocumentBuilder.swift#L113-L115",
    ],
    curves: [
      "partial",
      "Compositor’s code reads Curves adjustments, but in our sample file they made no visible difference. It leaves adjustment layers out of a PSD export.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDWriter.swift#L4-L41",
    ],
    "smart-filters": [
      "verified",
      "In Compositor 2.2.1 for Mac, a Gaussian Blur filter layer stayed editable after we saved, quit and reopened the file. We tried only that filter. Imported Photoshop Smart Objects become pixels.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDDocumentBuilder.swift#L42-L44",
    ],
    history: [
      "partial",
      "Compositor keeps undo history for the current session.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/Document/DocumentHistory.swift#L86-L94",
    ],
    divider: [
      "mod",
      "Compare edits adds a divider between two saved previews in Compositor.",
      "/apps/mods/compositor-compare-edits/",
    ],
    "psd-handoff": [
      "partial",
      "Compositor keeps masks but converts text to pixels on PSD export.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDWriter.swift#L4-L8",
    ],
    actions: [
      "missing",
      "Compositor 2.1.1 can’t play Photoshop action sets (.atn).",
      "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md",
    ],
    plugins: [
      "missing",
      "Compositor 2.1.1 can’t run Photoshop UXP panels.",
      "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md",
    ],
  },
  figma: {
    shapes: [
      "verified",
      "OpenPencil has dedicated rectangle and ellipse tools.",
      "https://openpencil.dev/user-guide/drawing-shapes",
    ],
    layout: [
      "verified",
      "OpenPencil supports automatic spacing, padding and resizing.",
      "https://openpencil.dev/user-guide/auto-layout",
    ],
    components: [
      "verified",
      "OpenPencil lets instances override text and colors.",
      "https://openpencil.dev/user-guide/components",
    ],
    libraries: [
      "partial",
      "OpenPencil supports local libraries. The Agent-Native version excludes hosted libraries, and we haven’t verified updates across local files.",
      "https://openpencil.dev/user-guide/component-libraries",
    ],
    prototypes: [
      "missing",
      "OpenPencil doesn’t support Figma’s interactive prototype flows.",
      "https://openpencil.dev/reference/figma-compatibility",
    ],
    collaboration: [
      "missing",
      "The Agent-Native version of OpenPencil can’t connect to a collaboration room.",
      "https://openpencil.dev/overview/privacy",
    ],
    inspection: [
      "partial",
      "In OpenPencil, inspect a selection and copy its code locally. The Agent-Native version can’t create a hosted review link.",
      "https://openpencil.dev/user-guide/specs",
    ],
    pdf: [
      "verified",
      "OpenPencil can put each frame on a separate PDF page.",
      "https://github.com/open-pencil/open-pencil/blob/992f6377d034dd68d9dabb17ecfaa9b7051ee1c1/packages/core/src/io/formats/pdf/plan.ts",
    ],
    fig: [
      "partial",
      "OpenPencil reads and writes .fig files. Check complex layouts after import.",
      "https://openpencil.dev/reference/file-format",
    ],
  },
};
