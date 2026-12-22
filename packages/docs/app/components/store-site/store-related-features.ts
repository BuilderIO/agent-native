import type { Status } from "./store-photo-report-data";
export const relatedFeatures: Record<
  string,
  Partial<Record<string, [Status, string, string]>>
> = {
  photoshop: {
    "open-psd": [
      "partial",
      "We ran Compositor 2.1.1’s own PSD reader outside the app, and it handled 23 of the 26 files. It rejected all three 32-bit files.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDReader.swift#L29-L49",
    ],
    masks: [
      "verified",
      "Compositor imports layer masks and keeps their link settings.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDDocumentBuilder.swift#L113-L115",
    ],
    curves: [
      "partial",
      "Compositor reads Curves adjustments but leaves adjustment layers out of a PSD export.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDWriter.swift#L4-L41",
    ],
    "smart-filters": [
      "missing",
      "Compositor turns imported Smart Objects into pixels.",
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
      "/apps/?tab=mods&mod=compositor-compare-edits",
    ],
    "psd-handoff": [
      "partial",
      "Compositor keeps masks but converts text to pixels on PSD export.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/IO/PSD/PSDWriter.swift#L4-L8",
    ],
    actions: [
      "missing",
      "Compositor 1.9.5 can’t play Photoshop action sets (.atn).",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/Document/EditorSession.swift#L1187-L1273",
    ],
    plugins: [
      "missing",
      "Compositor 1.9.5 can’t run Photoshop UXP panels.",
      "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/Compositor/UI/FloatingPanel.swift#L51-L69",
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
      "OpenPencil supports local libraries. The Store edition excludes hosted libraries, and we haven’t verified updates across local files.",
      "https://openpencil.dev/user-guide/component-libraries",
    ],
    prototypes: [
      "missing",
      "OpenPencil doesn’t support Figma’s interactive prototype flows.",
      "https://openpencil.dev/reference/figma-compatibility",
    ],
    collaboration: [
      "missing",
      "Store OpenPencil can’t connect to a collaboration room.",
      "https://openpencil.dev/overview/privacy",
    ],
    inspection: [
      "partial",
      "In OpenPencil, inspect a selection and copy its code locally. The Store edition can’t create a hosted review link.",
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
