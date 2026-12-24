// English comparison edition. Only checks outside the core matrix belong here.
import type { Status } from "./store-photo-report-data";

type Tracker = {
  app: string;
  reference: string;
  rows: {
    feature: string;
    status: Status;
    note: string;
    url: string;
    originalUrl: string;
  }[];
};
const photocraft =
  "https://github.com/storytold/photocraft/blob/42e4304695ac98c5d41786dff32a767945268b72";
const gridcraft =
  "https://github.com/storytold/gridcraft/blob/894b418bf24f4366c83e35a964567c876cfe6df1";
const filmcraft =
  "https://github.com/storytold/filmcraft/blob/c4e987c11c3b06e9f2d337421b6697ce7bb081d0";
const figcraft =
  "https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20";
const wordcraft =
  "https://github.com/storytold/wordcraft/blob/4e1536b6abb46ad0f30d668483cdb28e51ea4546";
const deckcraft =
  "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d";
export const additionalFeatures: Partial<Record<string, Tracker>> = {
  photoshop: {
    app: "PhotoCraft",
    reference: "Photoshop",
    rows: [
      {
        feature: "Develop camera RAW",
        status: "partial",
        note: "PhotoCraft’s web edition, which is the one Get installs, opened a Canon CR2 photo, brightened it and saved it as a PSD. Its RAW preview stayed blank, so we couldn’t see the change until we opened the photo in the editor. We tried one photo. The command-line tool in its Mac app developed all ten camera RAW files we tried, including DNG, CR2, CR3, NEF and ARW. It lacked a color profile for one of the cameras.",
        url: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/camera-raw-web.md",
        originalUrl:
          "https://helpx.adobe.com/camera-raw/desktop/dng-and-file-formats/camera-raw-plug-supported-cameras.html",
      },
      {
        feature: "Embedded Smart Objects",
        status: "partial",
        note: "Save an embedded object in a PSD and keep its source editable. Some warped objects go flat in PhotoCraft when you replace their contents.",
        url: photocraft + "/docs/scorecard.md?plain=1#L160",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/create-manage-layers/smart-objects/create-embedded-smart-objects.html",
      },
      {
        feature: "Layered TIFF files",
        status: "verified",
        note: "Read and save TIFF files with their layers intact.",
        url: photocraft + "/docs/scorecard.md?plain=1#L166",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/save-and-export/save-files/save-in-tiff-format.html",
      },
      {
        feature: "Editable PDF content",
        status: "partial",
        note: "PDF pages open as raster images. Text and paths lose their editing controls.",
        url: photocraft + "/docs/file-format-parity.md?plain=1#L43",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/save-and-export/save-files/save-as-photoshop-pdf.html",
      },
      {
        feature: "Swatch exchange",
        status: "verified",
        note: "Import and export ACO and ASE color palettes.",
        url: photocraft + "/docs/scorecard.md?plain=1#L173",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/adjust-color/choose-colors/share-color-swatches-between-applications.html",
      },
      {
        feature: "Asset libraries",
        status: "missing",
        note: "Preset collections are available, but libraries of reusable images and layers are missing.",
        url: photocraft + "/docs/scorecard.md?plain=1#L180",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/get-started/learn-the-basics/creative-cloud-libraries-in-photoshop.html",
      },
      {
        feature: "Mixer Brush",
        status: "verified",
        note: "Adjust wetness, paint load and flow to mix colors on the canvas.",
        url: photocraft + "/docs/scorecard.md?plain=1#L193",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/apply-painting-techniques/create-fill-with-patterns/paint-with-mixer-brush.html",
      },
      {
        feature: "Patch tool",
        status: "verified",
        note: "Drag a selection over a clean area and preview the repair as you move.",
        url: photocraft + "/docs/scorecard.md?plain=1#L194",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/repair-retouch/clean-restore-images/repair-a-selected-area-with-the-patch-tool.html",
      },
      {
        feature: "Content-Aware Move",
        status: "verified",
        note: "Move a subject and fill the space it leaves behind.",
        url: photocraft + "/docs/scorecard.md?plain=1#L195",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/repair-retouch/remove-objects-fill-space/use-the-content-aware-move-tool.html",
      },
      {
        feature: "Pattern Stamp",
        status: "verified",
        note: "Paint with a repeating tile from the Patterns panel.",
        url: photocraft + "/docs/scorecard.md?plain=1#L206",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/apply-painting-techniques/create-fill-with-patterns/use-pattern-stamp-tool-for-hand-painted-look.html",
      },
      {
        feature: "Marquee selections",
        status: "verified",
        note: "Draw a square or circle, or start a selection from its center.",
        url: photocraft + "/docs/scorecard.md?plain=1#L208",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/make-selections/get-started-selections/make-selections-with-marquee-tools.html",
      },
      {
        feature: "Color Range",
        status: "verified",
        note: "Set fuzziness to zero to select only pixels that match the sampled color exactly.",
        url: photocraft + "/docs/scorecard.md?plain=1#L209",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/make-selections/freehand-selections/select-a-color-range-in-photoshop.html",
      },
      {
        feature: "Crop and straighten",
        status: "verified",
        note: "Set output dimensions and resolution, then straighten the image while cropping.",
        url: photocraft + "/docs/scorecard.md?plain=1#L215",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/crop-resize-transform/resize-adjust-resolution/crop-and-straighten-images.html",
      },
      {
        feature: "Pen paths",
        status: "verified",
        note: "Draw paths and adjust curve handles independently.",
        url: photocraft + "/docs/scorecard.md?plain=1#L216",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/draw-shapes-paths/draw-lines-curves/draw-paths-with-the-pen-tool.html",
      },
      {
        feature: "Red-eye correction",
        status: "verified",
        note: "Click a pupil and adjust the size and amount of darkening.",
        url: photocraft + "/docs/scorecard.md?plain=1#L223",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/repair-retouch/clean-restore-images/remove-red-eye-in-flash-photos.html",
      },
      {
        feature: "Smart Filter masks",
        status: "verified",
        note: "Paint a mask to limit a filter to part of the image and undo individual strokes.",
        url: photocraft + "/docs/scorecard.md?plain=1#L162",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/effects-filters/smart-filters/mask-smart-filter-effects.html",
      },
      {
        feature: "Variable fonts",
        status: "verified",
        note: "Adjust font axes with sliders and let optical size follow the type size.",
        url: photocraft + "/docs/scorecard.md?plain=1#L277",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/text-typography/select-manage-fonts/use-opentype-variable-fonts.html",
      },
      {
        feature: "Text on a path",
        status: "verified",
        note: "Drag text along a curve or across it to flip the lettering to the other side.",
        url: photocraft + "/docs/path-text-placement.md?plain=1#L3-L5",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/text-typography/text-on-paths-shapes/add-text-along-paths-or-inside-shapes.html",
      },
      {
        feature: "Warp Text",
        status: "verified",
        note: "Preview changes and reopen the dialog with the current warp settings.",
        url: photocraft + "/docs/scorecard.md?plain=1#L280",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/text-typography/text-on-paths-shapes/warp-and-unwarp-text.html",
      },
      {
        feature: "Content-Aware Fill workspace",
        status: "partial",
        note: "In the 0.24.6 Mac app, it opens in its own window with sampling brushes, fill settings and a preview. PhotoCraft’s documentation still lists the workspace as incomplete.",
        url: photocraft + "/docs/scorecard.md?plain=1#L221",
        originalUrl:
          "https://helpx.adobe.com/photoshop/desktop/repair-retouch/remove-objects-fill-space/adjust-content-aware-fill-settings.html",
      },
    ],
  },
  excel: {
    app: "GridCraft",
    reference: "Microsoft Excel",
    rows: [
      {
        feature: "Excel 97–2003 files",
        status: "partial",
        note: "Open XLS files with values and formulas. Save changes as XLSX.",
        url: gridcraft + "/docs/file-format-parity.md?plain=1#L89",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
      },
      {
        feature: "Password-protected workbooks",
        status: "partial",
        note: "Open supported encrypted workbooks with the password. Save As creates an unencrypted copy.",
        url: gridcraft + "/docs/file-format-parity.md?plain=1#L94",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/get-started/protect-an-excel-file",
      },
      {
        feature: "PivotTable calculated fields",
        status: "verified",
        note: "Define a field with a formula that uses totals from other fields.",
        url: gridcraft + "/crates/engine/src/cmd/pivot.rs#L64-L70",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/calculate-values-in-a-pivottable",
      },
      {
        feature: "Table slicers",
        status: "verified",
        note: "Click value tiles to filter a column in a table.",
        url: gridcraft + "/crates/engine/src/cmd/slicer.rs#L1-L6",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/get-started/use-slicers-to-filter-data",
      },
      {
        feature: "Power Query",
        status: "missing",
        note: "GridCraft imports several file types but lacks the Power Query editor and refreshable connections.",
        url: gridcraft + "/docs/target-app-parity.md?plain=1#L92",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/about-power-query-in-excel",
      },
      {
        feature: "Data Model relationships",
        status: "missing",
        note: "The Relationships command for linking tables is unavailable.",
        url: gridcraft + "/docs/parity-checklist.md?plain=1#L271-L276",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/relationships-between-tables-in-a-data-model",
      },
      {
        feature: "Forecast Sheet",
        status: "verified",
        note: "Build a forecast and choose an earlier start to compare predictions with known values, as in Excel for Windows.",
        url: gridcraft + "/docs/gaps.md?plain=1#L159-L161",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/create-a-forecast-in-excel-for-windows",
      },
      {
        feature: "Solver",
        status: "partial",
        note: "Linear and evolutionary solvers are available. Nonlinear problems use a different method from Excel’s GRG solver.",
        url: gridcraft + "/docs/gaps.md?plain=1#L162-L168",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/define-and-solve-a-problem-by-using-solver",
      },
      {
        feature: "Analysis ToolPak",
        status: "partial",
        note: "All 19 analysis tools produce reports, but they omit chart output.",
        url: gridcraft + "/docs/target-app-parity.md?plain=1#L91",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/use-the-analysis-toolpak-to-perform-complex-data-analysis",
      },
      {
        feature: "Show Changes",
        status: "missing",
        note: "GridCraft lacks Excel’s shared history of cell edits.",
        url: gridcraft + "/docs/parity-checklist.md?plain=1#L299-L303",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/show-changes-that-were-made-in-a-workbook",
      },
      {
        feature: "Accessibility Checker",
        status: "partial",
        note: "Checks cover missing picture descriptions, merged cells and default sheet names.",
        url: gridcraft + "/crates/engine/src/cmd/review.rs#L362-L379",
        originalUrl:
          "https://support.microsoft.com/en-us/accessibility/office-accessibility/check-accessibility-while-you-work-in-office-apps",
      },
      {
        feature: "Multiple workbook windows",
        status: "verified",
        note: "Open a second desktop window on the same workbook and arrange the views together.",
        url: gridcraft + "/docs/gaps.md?plain=1#L199-L202",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/compare-two-or-more-worksheets-at-the-same-time",
      },
      {
        feature: "Analyze Data",
        status: "missing",
        note: "The built-in service for asking questions about a range is unavailable.",
        url: gridcraft + "/docs/parity-checklist.md?plain=1#L271-L277",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/analyze-data-in-excel",
      },
      {
        feature: "Flash Fill",
        status: "verified",
        note: "Complete a column from examples with Flash Fill.",
        url: gridcraft + "/README.md?plain=1#L98-L101",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/using-flash-fill-in-excel",
      },
      {
        feature: "Paste Special",
        status: "verified",
        note: "Paste values, formulas, comments or formats separately, or transpose the range.",
        url: gridcraft + "/README.md?plain=1#L145-L146",
        originalUrl: "https://support.microsoft.com/en-us/excel/paste-options",
      },
      {
        feature: "Data validation",
        status: "verified",
        note: "Save and reopen XLSX workbooks with validation rules.",
        url: gridcraft + "/README.md?plain=1#L91-L93",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/get-started/apply-data-validation-to-cells",
      },
      {
        feature: "Pictures in cells",
        status: "verified",
        note: "Static pictures fit inside their cells and move with the data.",
        url: gridcraft + "/README.md?plain=1#L97",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/insert-picture-in-cell-in-excel",
      },
      {
        feature: "Office Scripts",
        status: "missing",
        note: "GridCraft records scripts in its own format and cannot run Excel Office Scripts.",
        url: gridcraft + "/docs/target-app-parity.md?plain=1#L95",
        originalUrl:
          "https://support.microsoft.com/en-us/excel/office-scripts/introduction-to-office-scripts-in-excel",
      },
    ],
  },
  "premiere-pro": {
    app: "FilmCraft",
    reference: "Premiere Pro",
    rows: [
      {
        feature: "Slip edits",
        status: "verified",
        note: "Change which frames a shot uses while keeping both cuts in place.",
        url: filmcraft + "/README.md?plain=1#L91",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/edit-projects/trim-clips/perform-slip-edits.html",
      },
      {
        feature: "Nested sequences",
        status: "verified",
        note: "Group several clips into a sequence and edit it as one clip.",
        url: filmcraft + "/README.md?plain=1#L93",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/edit-projects/edit-nested-sequences/nest-a-sequence-in-another-sequence.html",
      },
      {
        feature: "Custom keyboard shortcuts",
        status: "verified",
        note: "Assign shortcuts by panel and check for conflicts before saving.",
        url: filmcraft + "/README.md?plain=1#L94",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/get-started/keyboard-shortcuts/customize-keyboard-shortcuts.html",
      },
      {
        feature: "Loudness metering",
        status: "verified",
        note: "Check integrated loudness and true peaks against broadcast targets.",
        url: filmcraft + "/README.md?plain=1#L160",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/add-audio-effects/apply-audio-effects/about-loudness-meter.html",
      },
      {
        feature: "Mixer automation",
        status: "verified",
        note: "Record fader moves during playback in Touch, Latch or Write mode.",
        url: filmcraft + "/README.md?plain=1#L163",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/add-audio-effects/apply-audio-effects/audio-track-mixer-automation-modes.html",
      },
      {
        feature: "Scene detection",
        status: "verified",
        note: "Find cuts in footage that has already been edited into one file.",
        url: filmcraft + "/docs/gaps.md?plain=1#L269-L271",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/edit-projects/change-clip-sequence/detect-edit-points-using-scene-edit-detection.html",
      },
      {
        feature: "Camera stabilization",
        status: "partial",
        note: "FilmCraft’s Warp Stabilizer is limited to two-dimensional corrections.",
        url: filmcraft + "/docs/target-app-parity.md?plain=1#L115",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/commonly-used-effects/stabilize-shaky-footage-using-warp-stabilizer.html",
      },
      {
        feature: "Automatic reframing",
        status: "partial",
        note: "FilmCraft uses a rule-based crop. Check that the subject stays in frame.",
        url: filmcraft + "/docs/target-app-parity.md?plain=1#L115",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/commonly-used-effects/auto-reframe-overview.html",
      },
      {
        feature: "Automatic object masks",
        status: "missing",
        note: "FilmCraft lacks Premiere’s tool for isolating a selected object with AI.",
        url: filmcraft + "/docs/gaps.md?plain=1#L266-L268",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/object-masking.html",
      },
      {
        feature: "Generative clip extension",
        status: "missing",
        note: "FilmCraft can’t generate new frames to lengthen a shot.",
        url: filmcraft + "/docs/gaps.md?plain=1#L266-L268",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/edit-projects/edit-with-generative-ai/add-frames-using-generative-extend.html",
      },
      {
        feature: "Visual footage search",
        status: "missing",
        note: "FilmCraft searches spoken words in transcripts but can’t find clips by visual similarity.",
        url: filmcraft + "/docs/gaps.md?plain=1#L266-L271",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/organize-media/file-organization/search-for-similar-visuals-using-media-intelligence.html",
      },
      {
        feature: "Caption translation",
        status: "missing",
        note: "FilmCraft needs translated text supplied separately.",
        url: filmcraft + "/docs/gaps.md?plain=1#L266-L268",
        originalUrl:
          "https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/translate-captions.html",
      },
    ],
  },
  "final-cut-pro": {
    app: "FilmCraft",
    reference: "Final Cut Pro",
    rows: [
      {
        feature: "Three-point edits",
        status: "verified",
        note: "Mark a source range and insert or overwrite it at the playhead.",
        url: filmcraft + "/README.md?plain=1#L90",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/intro-to-three-point-editing-ver549f2208/mac",
      },
      {
        feature: "Slip edits",
        status: "verified",
        note: "Preview the surrounding frames as you change a shot’s source range.",
        url: filmcraft + "/README.md?plain=1#L91",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/make-slip-edits-ver1632d8e4/mac",
      },
      {
        feature: "Timeline markers",
        status: "verified",
        note: "Name and color markers to flag moments for review.",
        url: filmcraft + "/README.md?plain=1#L93",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/add-and-remove-markers-verf3fd3b5c/mac",
      },
      {
        feature: "Timeline snapping",
        status: "verified",
        note: "Snap clips into position to line up edits.",
        url: filmcraft + "/README.md?plain=1#L93",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/snap-to-items-in-the-timeline-ver9f7888dc3/mac",
      },
      {
        feature: "Custom shortcuts",
        status: "verified",
        note: "Remap editing commands and check for conflicting keys.",
        url: filmcraft + "/README.md?plain=1#L94",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/modify-keyboard-shortcuts-ver761c9236/mac",
      },
      {
        feature: "Video transitions",
        status: "verified",
        note: "Join shots with a dissolve, wipe or dip to black.",
        url: filmcraft + "/README.md?plain=1#L145",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/add-transitions-and-fades-ver761c7432/mac",
      },
      {
        feature: "Blend modes",
        status: "verified",
        note: "Choose how a clip combines with the image beneath it.",
        url: filmcraft + "/README.md?plain=1#L146",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/intro-to-blend-modes-vera85320379/mac",
      },
      {
        feature: "Audio effects",
        status: "verified",
        note: "Apply an equalizer, limiter or reverb to an individual clip.",
        url: filmcraft + "/README.md?plain=1#L161",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/add-audio-effects-verb71ca88f/mac",
      },
      {
        feature: "Audio panning",
        status: "verified",
        note: "Move sound left or right from the clip or track mixer.",
        url: filmcraft + "/README.md?plain=1#L162",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/pan-audio-verc1fabcd8/mac",
      },
      {
        feature: "Image sequence export",
        status: "verified",
        note: "Save individual frames as PNG, TIFF or DPX images.",
        url: filmcraft + "/docs/gaps.md?plain=1#L279-L281",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/export-image-sequences-ver2732ab3b4/mac",
      },
      {
        feature: "Camera stabilization",
        status: "partial",
        note: "FilmCraft corrects shake in two dimensions.",
        url: filmcraft + "/docs/target-app-parity.md?plain=1#L115",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/correct-shaky-video-verbacf92b/mac",
      },
      {
        feature: "Automatic reframing",
        status: "partial",
        note: "Check the crop after switching formats. FilmCraft estimates the new framing.",
        url: filmcraft + "/docs/target-app-parity.md?plain=1#L115",
        originalUrl:
          "https://support.apple.com/guide/final-cut-pro/adjust-framing-with-smart-conform-ver26664d93f/mac",
      },
    ],
  },
  capcut: {
    app: "FilmCraft",
    reference: "CapCut",
    rows: [
      {
        feature: "Trim clips",
        status: "verified",
        note: "Trim a shot one frame at a time or set the cut during playback.",
        url: filmcraft + "/README.md?plain=1#L91",
        originalUrl: "https://www.capcut.com/tools/online-video-trimmer",
      },
      {
        feature: "Change clip speed",
        status: "verified",
        note: "Drag with Rate Stretch to fit a clip into a shorter or longer space.",
        url: filmcraft + "/README.md?plain=1#L91",
        originalUrl: "https://www.capcut.com/tools/change-video-speed",
      },
      {
        feature: "Video transitions",
        status: "verified",
        note: "Choose a dissolve, wipe or slide between shots.",
        url: filmcraft + "/README.md?plain=1#L145",
        originalUrl: "https://www.capcut.com/tools/free-video-transitions",
      },
      {
        feature: "Background noise reduction",
        status: "verified",
        note: "Apply DeNoise or DeHummer to a noisy recording.",
        url: filmcraft + "/README.md?plain=1#L161",
        originalUrl:
          "https://www.capcut.com/tools/remove-background-noise-from-audio",
      },
      {
        feature: "Pitch adjustment",
        status: "verified",
        note: "Shift a voice up or down and vary the effect over time.",
        url: filmcraft + "/README.md?plain=1#L161",
        originalUrl: "https://www.capcut.com/tools/pitch-changer",
      },
      {
        feature: "Text to speech",
        status: "verified",
        note: "FilmCraft uses Kokoro to turn a script into narration.",
        url: filmcraft + "/docs/gaps.md?plain=1#L269-L271",
        originalUrl: "https://www.capcut.com/tools/text-to-speech",
      },
      {
        feature: "Scene detection",
        status: "verified",
        note: "Detect cuts in a finished video to find individual shots.",
        url: filmcraft + "/docs/gaps.md?plain=1#L269-L271",
        originalUrl: "https://www.capcut.com/tools/split-scene",
      },
      {
        feature: "MP3 audio export",
        status: "partial",
        note: "FilmCraft exports constant bitrate MP3 files without ID3 tags.",
        url: filmcraft + "/docs/gaps.md?plain=1#L277-L283",
        originalUrl: "https://www.capcut.com/tools/convert-mp4-to-mp3",
      },
      {
        feature: "Camera stabilization",
        status: "partial",
        note: "FilmCraft limits shake correction to two dimensions.",
        url: filmcraft + "/docs/target-app-parity.md?plain=1#L115",
        originalUrl: "https://www.capcut.com/tools/video-stabilization",
      },
      {
        feature: "Automatic reframing",
        status: "partial",
        note: "FilmCraft uses a rule-based crop when converting a wide shot to vertical video.",
        url: filmcraft + "/docs/target-app-parity.md?plain=1#L115",
        originalUrl: "https://www.capcut.com/tools/auto-reframe",
      },
      {
        feature: "Subtitle translation",
        status: "missing",
        note: "FilmCraft needs a separate translation step for multilingual subtitles.",
        url: filmcraft + "/docs/gaps.md?plain=1#L266-L268",
        originalUrl: "https://www.capcut.com/tools/subtitle-translator",
      },
    ],
  },
  figma: {
    app: "FigCraft",
    reference: "Figma",
    rows: [
      {
        feature: "Vector networks",
        status: "verified",
        note: "Branch a path or join points without starting a separate shape.",
        url: figcraft + "/README.md?plain=1#L197",
        originalUrl:
          "https://developers.figma.com/docs/plugins/api/VectorNode/",
      },
      {
        feature: "Editable boolean groups",
        status: "verified",
        note: "Combine or subtract shapes and keep the original paths editable.",
        url: figcraft + "/README.md?plain=1#L197",
        originalUrl:
          "https://developers.figma.com/docs/plugins/api/BooleanOperationNode/",
      },
      {
        feature: "Variable stroke width",
        status: "verified",
        note: "Drag width points along a path to taper a line.",
        url: figcraft + "/README.md?plain=1#L197",
        originalUrl:
          "https://developers.figma.com/docs/plugins/api/properties/nodes-variablewidthstrokeproperties/",
      },
      {
        feature: "Corner smoothing",
        status: "verified",
        note: "Soften the curve where a rounded corner meets a straight edge.",
        url: figcraft + "/README.md?plain=1#L197",
        originalUrl:
          "https://developers.figma.com/docs/plugins/api/properties/nodes-cornersmoothing/",
      },
      {
        feature: "Gradient fills",
        status: "verified",
        note: "Move gradient handles on the canvas for linear, radial, angular or diamond fills.",
        url: figcraft + "/README.md?plain=1#L201",
        originalUrl: "https://developers.figma.com/docs/plugins/api/Paint/",
      },
      {
        feature: "Layer blending",
        status: "verified",
        note: "Change how a layer’s colors mix with the artwork beneath it.",
        url: figcraft + "/README.md?plain=1#L201",
        originalUrl: "https://developers.figma.com/docs/plugins/api/BlendMode/",
      },
      {
        feature: "Layer masks",
        status: "verified",
        note: "Use one layer to control which parts of other layers stay visible.",
        url: figcraft + "/README.md?plain=1#L201",
        originalUrl:
          "https://developers.figma.com/docs/plugins/api/properties/nodes-ismask/",
      },
      {
        feature: "Shadows and blur",
        status: "verified",
        note: "Add inner or drop shadows and blur a layer or its background.",
        url: figcraft + "/README.md?plain=1#L201",
        originalUrl: "https://developers.figma.com/docs/plugins/api/Effect/",
      },
      {
        feature: "Mixed text styles",
        status: "verified",
        note: "Change the typeface or styling of a few words within one paragraph.",
        url: figcraft + "/README.md?plain=1#L207",
        originalUrl: "https://developers.figma.com/docs/plugins/api/TextNode/",
      },
      {
        feature: "Video fills",
        status: "missing",
        note: "Video fills won’t play in the Agent-Native version. The standalone desktop app can play H.264 fills.",
        url: figcraft + "/docs/gaps.md?plain=1#L487-L491",
        originalUrl: "https://developers.figma.com/docs/plugins/api/Paint/",
      },
      {
        feature: "Spell check",
        status: "missing",
        note: "FigCraft doesn’t underline spelling errors or suggest corrections while you type.",
        url: figcraft + "/docs/gaps.md?plain=1#L476-L478",
        originalUrl:
          "https://help.figma.com/hc/en-us/articles/27323589692055-Use-spell-check",
      },
    ],
  },
  word: {
    app: "WordCraft",
    reference: "Microsoft Word",
    rows: [
      {
        feature: "Paragraph styles",
        status: "verified",
        note: "Create a style and edit it to update matching paragraphs.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L65",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#apply-styles",
      },
      {
        feature: "Multilevel lists",
        status: "verified",
        note: "Nest numbered items and restart numbering for a new list.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L66",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#bullets-and-numbering",
      },
      {
        feature: "Table formatting",
        status: "verified",
        note: "Merge or split cells and save custom table styles in a Word document.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L67",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#rich-table-formatting",
      },
      {
        feature: "Headers and footers",
        status: "verified",
        note: "Give the first page a different header or alternate between odd and even pages.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L69",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#headers-and-footers",
      },
      {
        feature: "Table of contents",
        status: "verified",
        note: "Refresh the contents list after changing headings.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L69",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#table-of-contents",
      },
      {
        feature: "Footnotes and endnotes",
        status: "verified",
        note: "Edit notes and restart numbering by page or section.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L70",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#footnotes-and-endnotes",
      },
      {
        feature: "Equation editing",
        status: "verified",
        note: "Edit mathematical expressions in place and save them in Word’s equation format.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L76",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#equations",
      },
      {
        feature: "Picture formatting",
        status: "verified",
        note: "Crop or recolor a picture and choose how text wraps around it.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L75",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#picture-tools",
      },
      {
        feature: "Mail merge",
        status: "partial",
        note: "WordCraft creates letters from spreadsheets or CSV files but can’t send a merged email.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L74",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#mail-merge",
      },
      {
        feature: "Spelling and grammar",
        status: "partial",
        note: "Spelling depends on the language and installed dictionaries. English grammar checks use rules.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L73",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#editor",
      },
      {
        feature: "Dictation",
        status: "missing",
        note: "WordCraft lacks a built-in command for writing by voice.",
        url: wordcraft + "/docs/gaps.md?plain=1#L191",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#dictation-voice-typing",
      },
      {
        feature: "Document translation",
        status: "missing",
        note: "WordCraft lacks Word’s built-in translation command.",
        url: wordcraft + "/docs/parity-checklist.md?plain=1#L56-L58",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/word-online#document-translation",
      },
    ],
  },
  "google-docs": {
    app: "WordCraft",
    reference: "Google Docs",
    rows: [
      {
        feature: "Text columns",
        status: "verified",
        note: "Arrange text in multiple columns and balance the final column lengths.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L68",
        originalUrl: "https://support.google.com/docs/answer/7029052?hl=en",
      },
      {
        feature: "Page breaks and margins",
        status: "verified",
        note: "Start a new page at a chosen paragraph and adjust page margins.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L68",
        originalUrl: "https://support.google.com/docs/answer/11526892?hl=en",
      },
      {
        feature: "Line numbers",
        status: "verified",
        note: "Number lines so reviewers can point to a specific passage.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L68",
        originalUrl: "https://support.google.com/docs/answer/13820512?hl=en",
      },
      {
        feature: "Headers and footers",
        status: "verified",
        note: "Use a different header on the first page of a document.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L69",
        originalUrl: "https://support.google.com/docs/answer/86629?hl=en",
      },
      {
        feature: "Footnotes",
        status: "verified",
        note: "Add editable notes and let longer notes continue onto the next page.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L70",
        originalUrl: "https://support.google.com/docs/answer/86629?hl=en",
      },
      {
        feature: "Table of contents",
        status: "verified",
        note: "Update the list of headings after reorganizing a document.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L69",
        originalUrl: "https://support.google.com/docs/answer/116338?hl=en",
      },
      {
        feature: "Table cells",
        status: "verified",
        note: "Merge adjacent cells for a heading or split a cell into smaller ones.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L67",
        originalUrl: "https://support.google.com/docs/answer/1696711?hl=en",
      },
      {
        feature: "Math equations",
        status: "verified",
        note: "Build and edit equations directly in the document.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L76",
        originalUrl: "https://support.google.com/docs/answer/160749?hl=en",
      },
      {
        feature: "Find and replace",
        status: "verified",
        note: "Search the document and replace repeated text.",
        url: wordcraft + "/README.md?plain=1#L116",
        originalUrl: "https://support.google.com/docs/answer/62754?hl=en",
      },
      {
        feature: "Proofreading",
        status: "partial",
        note: "WordCraft’s spelling dictionaries depend on the language. Its English grammar checks use rules.",
        url: wordcraft + "/docs/target-app-parity.md?plain=1#L73",
        originalUrl: "https://support.google.com/docs/answer/57859?hl=en",
      },
      {
        feature: "Voice typing",
        status: "missing",
        note: "WordCraft has no built-in dictation command.",
        url: wordcraft + "/docs/gaps.md?plain=1#L191",
        originalUrl: "https://support.google.com/docs/answer/4492226?hl=en",
      },
      {
        feature: "Translate a document",
        status: "missing",
        note: "WordCraft has no built-in command to translate a document.",
        url: wordcraft + "/docs/parity-checklist.md?plain=1#L56-L58",
        originalUrl: "https://support.google.com/docs/answer/187189?hl=en",
      },
    ],
  },
  powerpoint: {
    app: "DeckCraft",
    reference: "Microsoft PowerPoint",
    rows: [
      {
        feature: "Hidden slides",
        status: "verified",
        note: "Skip a slide during the show while keeping it in the file.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L85",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#create-and-manage-slides",
      },
      {
        feature: "Slide sections",
        status: "verified",
        note: "Organize a long deck into named sections you can move or collapse.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L87",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#navigation---slide-sorter",
      },
      {
        feature: "Slide sorter",
        status: "verified",
        note: "Reorder slides in a grid of thumbnails.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L95",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#navigation---slide-sorter",
      },
      {
        feature: "Theme variants",
        status: "verified",
        note: "Switch between variations of the same presentation theme.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L107",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#apply-themes-and-theme-variants",
      },
      {
        feature: "Slide numbering",
        status: "verified",
        note: "Add slide numbers, dates and footer text across the deck.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L114",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#headers-and-footers",
      },
      {
        feature: "Object groups",
        status: "verified",
        note: "Group objects to move them together and ungroup them for individual edits.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L146",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#arrange-objects",
      },
      {
        feature: "Hyperlinks",
        status: "verified",
        note: "Link text to a website, another slide or an email address.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L172",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#hyperlinks",
      },
      {
        feature: "Editable tables",
        status: "verified",
        note: "Insert a table, merge cells and adjust borders or alignment.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L176-L182",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#table-creation-editing-and-formatting",
      },
      {
        feature: "Object animations",
        status: "verified",
        note: "Animate an object’s entrance or exit and choose when playback starts.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L214-L216",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#apply-basic-transitions-and-animations",
      },
      {
        feature: "Speaker notes",
        status: "verified",
        note: "DeckCraft can keep bold text, bullets and indentation in PPTX speaker notes.",
        url: deckcraft + "/crates/pptx/tests/it/notes.rs#L67-L108",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#view-and-edit-slide-notes",
      },
      {
        feature: "SmartArt diagrams",
        status: "partial",
        note: "Editing an imported outline redraws it with one of DeckCraft’s simpler layouts.",
        url: deckcraft + "/docs/gaps.md?plain=1#L197-L208",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#smartart",
      },
      {
        feature: "Media playback",
        status: "partial",
        note: "Slides can play audio and video, but DeckCraft can’t decode WMA or WMV files.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L202-L204",
        originalUrl:
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#insert-online-video",
      },
      {
        feature: "Password protection",
        status: "missing",
        note: "DeckCraft can’t require a password to open a presentation.",
        url: deckcraft + "/docs/parity-checklist.md?plain=1#L80",
        originalUrl:
          "https://support.microsoft.com/en-us/powerpoint/password-protection-for-presentations-in-powerpoint",
      },
    ],
  },

  audition: {
    app: "SoundCraft",
    reference: "Adobe Audition",
    rows: [
      {
        feature: "Dynamics processing",
        status: "verified",
        note: "Use the compressor and limiter to control peaks or the de-esser to soften sharp S sounds.",
        url: "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L124",
        originalUrl:
          "https://helpx.adobe.com/audition/desktop/effects-reference/amplitude-compression-effects.html",
      },
      {
        feature: "Room and plate reverb",
        status: "verified",
        note: "Add a sense of space with a room or plate reverb.",
        url: "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L125",
        originalUrl:
          "https://helpx.adobe.com/audition/desktop/effects-reference/reverb-effects.html",
      },
      {
        feature: "MP3 files",
        status: "partial",
        note: "Import an MP3 for editing. Save the mix as WAV, AIFF or FLAC and use a separate encoder for MP3.",
        url: "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/docs/file-format-parity.md?plain=1#L41",
        originalUrl:
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
      },
      {
        feature: "OMF export",
        status: "missing",
        note: "SoundCraft can’t package a multitrack session as an OMF file for another editor.",
        url: "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/docs/file-format-parity.md?plain=1#L23",
        originalUrl:
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
      },
    ],
  },
  "after-effects": {
    app: "EffectCraft",
    reference: "Adobe After Effects",
    rows: [
      {
        feature: "Track mattes",
        status: "verified",
        note: "Use one layer to control which parts of another layer show through.",
        url: "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L103",
        originalUrl:
          "https://helpx.adobe.com/sa_en/after-effects/desktop/work-with-transparency-and-compositing/work-with-track-mattes-and-traveling-mattes/track-mattes-and-traveling-mattes.html",
      },
      {
        feature: "Nested compositions",
        status: "verified",
        note: "Place a composition inside another as a single layer.",
        url: "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L102",
        originalUrl:
          "https://helpx.adobe.com/after-effects/desktop/work-with-compositions/precomposing-and-nesting/precomposing-nesting-pre-rendering.html",
      },
      {
        feature: "Motion blur",
        status: "verified",
        note: "Add blur to moving layers to soften the movement between frames.",
        url: "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L103",
        originalUrl:
          "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/assorted-animation-tools/assorted-animation-tools.html",
      },
      {
        feature: "Animation presets",
        status: "partial",
        note: "EffectCraft includes 76 presets and reads its own .ecpreset files. It can’t load After Effects .ffx presets.",
        url: "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/docs/gaps.md?plain=1#L66",
        originalUrl:
          "https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/effects-and-animation-presets/effects-animation-presets-overview.html",
      },
      {
        feature: "After Effects plug-ins",
        status: "missing",
        note: "EffectCraft uses its own WebAssembly plug-in format and can’t run plug-ins built for the After Effects SDK.",
        url: "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/docs/gaps.md?plain=1#L78",
        originalUrl:
          "https://helpx.adobe.com/after-effects/desktop/work-with-other-applications/work-with-third-party-plug-ins/plug-ins.html",
      },
    ],
  },
  outlook: {
    app: "MailCraft",
    reference: "Microsoft Outlook",
    rows: [
      {
        feature: "Attachment search",
        status: "unknown",
        note: "The desktop app supports has:attachment. We couldn’t verify that filter in the sample inbox.",
        url: "https://github.com/UCSLabs/mailcraft/blob/b7136c823e071d14ec82e07ce69a17a5c9c366a6/README.md?plain=1#L37",
        originalUrl:
          "https://support.microsoft.com/en-us/outlook/find-all-messages-with-attachments-in-outlook",
      },
      {
        feature: "Inbox rules",
        status: "missing",
        note: "The offline demo cannot receive mail or apply rules as it arrives. The desktop app supports incoming rules.",
        url: "https://github.com/UCSLabs/mailcraft/blob/b7136c823e071d14ec82e07ce69a17a5c9c366a6/README.md?plain=1#L39",
        originalUrl:
          "https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook",
      },
      {
        feature: "Read receipts",
        status: "missing",
        note: "The demo cannot send a receipt request. Desktop MailCraft lets senders request one.",
        url: "https://github.com/UCSLabs/mailcraft/blob/b7136c823e071d14ec82e07ce69a17a5c9c366a6/docs/gaps.md?plain=1#L35",
        originalUrl:
          "https://support.microsoft.com/en-us/outlook/mail/add-and-request-read-receipts-and-delivery-notifications-in-outlook",
      },
      {
        feature: "Quick Steps",
        status: "missing",
        note: "MailCraft lacks Outlook’s one-click shortcuts for running several actions on a selected message.",
        url: "https://github.com/UCSLabs/mailcraft/blob/b7136c823e071d14ec82e07ce69a17a5c9c366a6/docs/gaps.md?plain=1#L35",
        originalUrl:
          "https://support.microsoft.com/en-us/outlook/mail/automate-common-or-repetitive-tasks-with-quick-steps-in-outlook",
      },
    ],
  },
  onenote: {
    app: "NoteCraft",
    reference: "Microsoft OneNote",
    rows: [
      {
        feature: "Note tags",
        status: "verified",
        note: "You can tag a paragraph or mark it as a to-do during the session.",
        url: "https://github.com/AlienTechSoftware/notecraft/blob/f3b267d4c2e13ea82058001ad140839b9d851b0e/crates/ui-egui/src/app.rs#L9279-L9298",
        originalUrl:
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/apply-a-tag-to-a-note-in-onenote",
      },
      {
        feature: "Spoken-word search",
        status: "partial",
        note: "Search works on existing approved transcripts. Creating a transcript from a recording requires NoteCraft’s own desktop app.",
        url: "https://github.com/AlienTechSoftware/notecraft/blob/f3b267d4c2e13ea82058001ad140839b9d851b0e/crates/ui-egui/src/app.rs#L13946-L13955",
        originalUrl:
          "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/search-notes-in-onenote",
      },
      {
        feature: "Voice dictation",
        status: "missing",
        note: "The Agent-Native version leaves out the microphone control for dictation.",
        url: "https://github.com/AlienTechSoftware/notecraft/blob/f3b267d4c2e13ea82058001ad140839b9d851b0e/crates/ui-egui/src/app.rs#L7685-L7690",
        originalUrl:
          "https://support.microsoft.com/en-us/onenote/dictate-your-notes-in-onenote",
      },
    ],
  },
  solidworks: {
    app: "SolidCraft",
    reference: "SOLIDWORKS",
    rows: [
      {
        feature: "Part configurations",
        status: "verified",
        note: "Use configurations to give one part different sets of dimensions.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L11-L12",
        originalUrl:
          "https://help.solidworks.com/2012/english/solidworks/sldworks/configurations_overview.htm",
      },
      {
        feature: "Lofts and sweeps",
        status: "verified",
        note: "Join profiles with a loft or carry a profile along a path with a sweep.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L11-L12",
        originalUrl:
          "https://help.solidworks.com/2020/english/SolidWorks/acadhelp/c_feature_based_models.htm",
      },
      {
        feature: "Surface thickening",
        status: "verified",
        note: "Stitch surface patches together and give the result thickness.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L13-L14",
        originalUrl:
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/t_thicken_feature.htm",
      },
      {
        feature: "Thread features",
        status: "verified",
        note: "Add threads to a part as a modeling feature.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L11-L12",
        originalUrl:
          "https://help.solidworks.com/2025/english/SolidWorks/sldworks/c_thread_wizard.htm?id=23.6.39",
      },
      {
        feature: "Exploded views",
        status: "verified",
        note: "Separate components in a view to show how the assembly fits together.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L15-L16",
        originalUrl:
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_Exploded_Views_in_Assemblies.htm",
      },
      {
        feature: "Product rendering",
        status: "verified",
        note: "Light a model with a studio setup or an environment map and render a product image.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L18-L19",
        originalUrl:
          "https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_render_sw_visualize.htm?id=20.9.5",
      },
      {
        feature: "IGES exchange",
        status: "verified",
        note: "Read IGES solids or sew trimmed surfaces into solids. Export solids with names and colors.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/docs/book/src/guide/files.md?plain=1#L19",
        originalUrl:
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_IGES_Files_igs_iges.htm?id=18.16.16",
      },
      {
        feature: "Mesh import",
        status: "verified",
        note: "Bring STL, OBJ or 3MF geometry into a design as mesh bodies.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/docs/book/src/guide/files.md?plain=1#L22",
        originalUrl:
          "https://help.solidworks.com/2026/English/SolidWorks/sldworks/t_importing_mesh_file.htm",
      },
      {
        feature: "3MF printing",
        status: "verified",
        note: "SolidCraft exports one object per body by default. Check the arrangement in your slicer before printing.",
        url: "https://github.com/tangency-labs/solidcraft/blob/dd93d97dabb9425838c3523bcd2a2a827ea37c09/docs/book/src/guide/files.md?plain=1#L181-L196",
        originalUrl:
          "https://help.solidworks.com/2025/english/solidworks/sldworks/t_exporting_3D_print_files.htm",
      },
      {
        feature: "GLB export",
        status: "partial",
        note: "Export color, metallic and roughness. Transparent bodies and image textures can block export.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/docs/book/src/guide/files.md?plain=1#L31-L37",
        originalUrl:
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/t_export_using_extended_reality.htm?id=18.14",
      },
      {
        feature: "Integrated CNC machining",
        status: "missing",
        note: "SolidCraft lists its machining workspace as planned. SOLIDWORKS offers CAM as an add-on.",
        url: "https://github.com/tangency-labs/solidcraft/blob/97d97b0cb535c328de0f4f559961b2e1be29ff61/ROADMAP.md?plain=1#L39-L41",
        originalUrl: "https://www.solidworks.com/product/solidworks-cam",
      },
    ],
  },
  "substance-3d-designer": {
    app: "MaterialCraft",
    reference: "Substance 3D Designer",
    rows: [
      {
        feature: "Blur",
        status: "verified",
        note: "Soften an image with a box filter that handles fractional blur widths.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-parity-improvements.md?plain=1#L8-L9",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/blur",
      },
      {
        feature: "Directional blur",
        status: "verified",
        note: "Set the angle of a blur to soften detail along one direction.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-parity-improvements.md?plain=1#L10-L11",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/directional-blur",
      },
      {
        feature: "Sharpen",
        status: "verified",
        note: "Increase local contrast while retaining values above the standard brightness range.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-parity-improvements.md?plain=1#L12-L13",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/sharpen",
      },
      {
        feature: "Channel shuffle",
        status: "verified",
        note: "Choose from eight input channels to rearrange color and alpha.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-parity-improvements.md?plain=1#L16-L25",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/channel-shuffle",
      },
      {
        feature: "Pixel Processor",
        status: "verified",
        note: "Write a function that returns one value for grayscale or four for color.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L33-L37",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/pixel-processor",
      },
      {
        feature: "Value Processor",
        status: "verified",
        note: "Connect typed inputs and sample an image separately inside the function.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L108-L112",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/value-processor",
      },
      {
        feature: "FX-Map editing",
        status: "verified",
        note: "Connect Quadrant, Switch and Iterate nodes and choose the root of the pattern.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L38-L42",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-function-graphs/fx-maps/how-it-works",
      },
      {
        feature: "Frames and comments",
        status: "verified",
        note: "Move a frame to carry its nodes, comments and nested frames together.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L122-L125",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
      },
      {
        feature: "Navigation pins",
        status: "verified",
        note: "Mark locations in a graph and cycle through them with F2 or Shift+F2.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L114-L119",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
      },
      {
        feature: "SVG rendering",
        status: "partial",
        note: "Render vector geometry. External images and fonts in the SVG will not load.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L93-L94",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/svg",
      },
      {
        feature: "External font files",
        status: "missing",
        note: "Text uses the built-in stroke font. Referencing another font file raises an error.",
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/docs/atomic-workflow.md?plain=1#L93-L94",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/resources/font-resource",
      },
    ],
  },
  "substance-3d-painter": {
    app: "TextureCraft",
    reference: "Substance 3D Painter",
    rows: [
      {
        feature: "Automatic UV unwrapping",
        status: "verified",
        note: "Rebuild UVs when starting a project and save the new layout.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/ROADMAP.md?plain=1#L97",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/automatic-uv-unwrapping",
      },
      {
        feature: "UDIM tiles",
        status: "verified",
        note: "Use different resolutions for different tiles in the same project.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/ROADMAP.md?plain=1#L98",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/uv-tiles/uv-tiles",
      },
      {
        feature: "UV island fill",
        status: "verified",
        note: "Drag a rectangle to fill UV islands in the 2D view.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/ROADMAP.md?plain=1#L100",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/polygon-fill",
      },
      {
        feature: "Warp projection",
        status: "verified",
        note: "Warp a fill to fit the surface instead of editing the source image.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/ROADMAP.md?plain=1#L102",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/fill-projections/warp-projection",
      },
      {
        feature: "Channel blending",
        status: "verified",
        note: "Set how a layer blends separately for each material channel.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/README.md?plain=1#L118-L120",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/blending-modes",
      },
      {
        feature: "Camera rotation",
        status: "verified",
        note: "Switch between constrained and free rotation or snap the camera to an angle.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/docs/ui-parity.md?plain=1#L242-L245",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/viewport/viewport",
      },
      {
        feature: "2D view navigation",
        status: "verified",
        note: "Rotate, pan and zoom the UV view. Press F to reset the view.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/docs/ui-parity.md?plain=1#L250-L255",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/viewport/viewport",
      },
      {
        feature: "Path tracing",
        status: "verified",
        note: "Render a material with CPU or GPU path tracing.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/ROADMAP.md?plain=1#L105",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/iray-renderer/iray-renderer",
      },
      {
        feature: "Alembic import",
        status: "partial",
        note: "TextureCraft reads the first sample only and cannot open older HDF5 files.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/README.md?plain=1#L231",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/release-notes/old-versions/version-2018-2",
      },
      {
        feature: "OpenColorIO configuration",
        status: "missing",
        note: "The project form shows disabled controls for OpenColorIO. You cannot select a custom configuration.",
        url: "https://github.com/storytold/texturecraft/blob/a9bcffc905db6ae3d9c421474ac21b5c3d692227/ROADMAP.md?plain=1#L106",
        originalUrl:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/color-management/color-management-with-opencolorio",
      },
    ],
  },
  illustrator: {
    app: "VectorCraft",
    reference: "Adobe Illustrator",
    rows: [
      {
        feature: "Shape Builder",
        status: "verified",
        note: "Combine overlapping shapes into a single object.",
        url: "https://github.com/storytold/vectorcraft/blob/8b3e132210d20a4a8fbeb26c6a13215ad2b0c005/README.md?plain=1#L245",
        originalUrl:
          "https://helpx.adobe.com/illustrator/desktop/manage-objects/reshape-transform-objects/create-shapes-using-the-shape-builder-tool.html",
      },
      {
        feature: "Linked text objects",
        status: "verified",
        note: "Flow a story from one text object into the next.",
        url: "https://github.com/storytold/vectorcraft/blob/8b3e132210d20a4a8fbeb26c6a13215ad2b0c005/README.md?plain=1#L245",
        originalUrl:
          "https://helpx.adobe.com/illustrator/desktop/design-with-text/add-manage-text/create-text-threads-between-objects.html",
      },
      {
        feature: "Variable fonts",
        status: "verified",
        note: "Choose a named style or adjust individual font axes in the Character panel.",
        url: "https://github.com/storytold/vectorcraft/blob/8b3e132210d20a4a8fbeb26c6a13215ad2b0c005/docs/gaps.md?plain=1#L547-L551",
        originalUrl:
          "https://helpx.adobe.com/illustrator/desktop/design-with-text/fonts-and-scripts/find-apply-and-adjust-variable-fonts.html",
      },
      {
        feature: "Concept to Vector",
        status: "partial",
        note: "Choose from five offline tracing styles for an image. You can’t guide the result with a prompt.",
        url: "https://github.com/storytold/vectorcraft/blob/8b3e132210d20a4a8fbeb26c6a13215ad2b0c005/docs/gaps.md?plain=1#L1029-L1035",
        originalUrl:
          "https://helpx.adobe.com/illustrator/desktop/use-generative-ai/generate-vector-artwork-from-images.html",
      },
      {
        feature: "Generative Recolor",
        status: "missing",
        note: "You can’t describe a color scheme in words to recolor existing artwork.",
        url: "https://github.com/storytold/vectorcraft/blob/8b3e132210d20a4a8fbeb26c6a13215ad2b0c005/docs/gaps.md?plain=1#L1033-L1035",
        originalUrl:
          "https://helpx.adobe.com/illustrator/desktop/use-generative-ai/recolor-artwork-with-generative-recolor.html",
      },
    ],
  },
  lightroom: {
    app: "LightCraft",
    reference: "Adobe Lightroom",
    rows: [
      {
        feature: "Perspective correction",
        status: "verified",
        note: "Adjust vertical and horizontal perspective by hand to straighten leaning buildings.",
        url: "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/README.md?plain=1#L193-L196",
        originalUrl:
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/crop-rotate-geometry.html",
      },
      {
        feature: "HDR merge",
        status: "partial",
        note: "Combine bracketed exposures into a DNG. AI Denoise won’t run on the merged file.",
        url: "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L364",
        originalUrl:
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/hdr-panorama.html",
      },
      {
        feature: "RAW denoising",
        status: "partial",
        note: "Reduce noise in Bayer photos. The denoiser can’t process Fujifilm X-Trans files.",
        url: "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L217",
        originalUrl:
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/enhance-details.html",
      },
      {
        feature: "Super Resolution",
        status: "missing",
        note: "The Enhance tools lack Super Resolution for enlarging a photo.",
        url: "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L219",
        originalUrl:
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/enhance-details.html",
      },
      {
        feature: "Video trimming",
        status: "missing",
        note: "The catalog records a clip’s duration, but you can’t play or trim it.",
        url: "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L390-L394",
        originalUrl:
          "https://helpx.adobe.com/lightroom/desktop/edit-videos/edit-videos.html",
      },
    ],
  },
  indesign: {
    app: "DesignCraft",
    reference: "Adobe InDesign",
    rows: [
      {
        feature: "Baseline grid",
        status: "verified",
        note: "Align lines of body text across columns on a shared grid.",
        url: "https://github.com/storytold/designcraft/blob/e5000ffe675b4e0fc1b992e2ae81367c9e4034f3/README.md?plain=1#L91-L93",
        originalUrl:
          "https://helpx.adobe.com/indesign/desktop/layout-and-grid-tools/grids/use-a-baseline-grid.html",
      },
      {
        feature: "Tab stops",
        status: "verified",
        note: "Set tab alignment and leader characters on a ruler or in a paragraph style.",
        url: "https://github.com/storytold/designcraft/blob/e5000ffe675b4e0fc1b992e2ae81367c9e4034f3/docs/gaps.md?plain=1#L158-L159",
        originalUrl:
          "https://helpx.adobe.com/indesign/desktop/format-and-style-text/tabs-indents-and-spacing/set-and-repeat-tabs.html",
      },
      {
        feature: "Multilingual spell check",
        status: "partial",
        note: "English works out of the box. Other languages need an installed Hunspell dictionary.",
        url: "https://github.com/storytold/designcraft/blob/e5000ffe675b4e0fc1b992e2ae81367c9e4034f3/docs/gaps.md?plain=1#L168-L171",
        originalUrl:
          "https://helpx.adobe.com/indesign/desktop/language-and-proofing/spell-check/check-spelling.html",
      },
      {
        feature: "Print presets",
        status: "missing",
        note: "You can’t save a set of print settings to reuse on the next job.",
        url: "https://github.com/storytold/designcraft/blob/e5000ffe675b4e0fc1b992e2ae81367c9e4034f3/docs/gaps.md?plain=1#L149-L153",
        originalUrl:
          "https://helpx.adobe.com/indesign/desktop/print/print-production-and-file-creation/create-and-manage-print-presets.html",
      },
      {
        feature: "Color separations",
        status: "missing",
        note: "You can’t send separate plates for each ink directly to a printer.",
        url: "https://github.com/storytold/designcraft/blob/e5000ffe675b4e0fc1b992e2ae81367c9e4034f3/docs/gaps.md?plain=1#L149-L153",
        originalUrl:
          "https://helpx.adobe.com/indesign/desktop/print/color-output-and-separations/save-and-print-color-separations.html",
      },
    ],
  },
  acrobat: {
    app: "PdfCraft",
    reference: "Adobe Acrobat",
    rows: [
      {
        feature: "Extract pages",
        status: "verified",
        note: "Copy selected pages into a new PDF while keeping form fields interactive.",
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/README.md?plain=1#L202-L207",
        originalUrl:
          "https://helpx.adobe.com/acrobat/desktop/edit-documents/organize-pages/extract-pages.html",
      },
      {
        feature: "Split by page count",
        status: "verified",
        note: "Divide a long PDF into files of a fixed number of pages.",
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/README.md?plain=1#L202",
        originalUrl:
          "https://helpx.adobe.com/acrobat/desktop/edit-documents/organize-pages/split-pdfs.html",
      },
      {
        feature: "Open protected PDFs",
        status: "verified",
        note: "Open a password-protected file and keep it encrypted when saving edits.",
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/README.md?plain=1#L222-L227",
        originalUrl:
          "https://helpx.adobe.com/acrobat/desktop/protect-documents/protect-with-passwords/add-passwords-to-pdfs.html",
      },
      {
        feature: "Compare revisions",
        status: "partial",
        note: "Review two versions side by side. The visual filter groups images, comments and formatting together.",
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md?plain=1#L401-L408",
        originalUrl:
          "https://helpx.adobe.com/acrobat/desktop/share-and-review-documents/review-documents/compare-documents.html",
      },
      {
        feature: "Direct scanning",
        status: "missing",
        note: "Scan pages in another app first. PdfCraft can’t capture them directly from a scanner.",
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md?plain=1#L395-L398",
        originalUrl:
          "https://helpx.adobe.com/acrobat/desktop/create-documents/scan-documents-to-pdfs/scan.html",
      },
    ],
  },
  pixelmator: {
    app: "PhotoCraft",
    reference: "Pixelmator Pro",
    rows: [
      {
        feature: "Clone Stamp",
        status: "verified",
        note: "Copy pixels from a source area to cover a blemish or duplicate a detail.",
        url: "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/README.md?plain=1#L189",
        originalUrl:
          "https://support.apple.com/guide/pixelmator-pro/repair-remove-and-clone-objects-in-images-pixc5f9d789e/mac",
      },
      {
        feature: "Live drop shadows",
        status: "verified",
        note: "Add an editable shadow to a layer, including a text layer.",
        url: "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/README.md?plain=1#L112",
        originalUrl:
          "https://support.apple.com/guide/pixelmator-pro/add-a-drop-shadow-to-a-layer-pix5a414d7b8/mac",
      },
      {
        feature: "Geometric selections",
        status: "verified",
        note: "Select a rectangular or elliptical area with the marquee tools.",
        url: "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/README.md?plain=1#L189",
        originalUrl:
          "https://support.apple.com/guide/pixelmator-pro/make-geometric-selections-pix92eae1855/mac",
      },
      {
        feature: "HEIC exchange",
        status: "partial",
        note: "Open 8-bit or 16-bit HEIC photos, then choose another format to save edits.",
        url: "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/docs/file-format-parity.md?plain=1#L37",
        originalUrl:
          "https://support.apple.com/guide/pixelmator-pro/export-photos-videos-and-documents-pixa7f02d291/mac",
      },
      {
        feature: "Super Resolution",
        status: "missing",
        note: "PhotoCraft lacks AI upscaling for enlarging a photo while preserving detail.",
        url: "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/docs/gaps.md?plain=1#L236-L239",
        originalUrl:
          "https://support.apple.com/guide/pixelmator-pro/automatically-increase-image-resolution-pix1d6f0eac3/mac",
      },
    ],
  },
  autocad: {
    app: "CADCraft",
    reference: "AutoCAD",
    rows: [
      {
        feature: "Object snaps",
        status: "verified",
        note: "Pick an endpoint, midpoint or intersection without entering coordinates.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/README.md?plain=1#L119",
        originalUrl:
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-OnBoarding/files/ACD_FOUNDATIONS_MAIN6.html",
      },
      {
        feature: "Layer controls",
        status: "verified",
        note: "Isolate a layer while editing or lock it to protect its contents.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/README.md?plain=1#L120",
        originalUrl:
          "https://help.autodesk.com/view/ACD/2026/ENU/?guid=GUID-FA005756-B8F5-4A78-988F-31335A68D77C",
      },
      {
        feature: "Rectangular and polar arrays",
        status: "verified",
        note: "Adjust the count and spacing of a grid or arrange copies around a center.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L31",
        originalUrl:
          "https://www.autodesk.com/products/autocad/product-details",
      },
      {
        feature: "Associative path arrays",
        status: "missing",
        note: "Copies along a path do not update when the path changes.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L31",
        originalUrl:
          "https://www.autodesk.com/products/autocad/product-details",
      },
      {
        feature: "Multiline text",
        status: "partial",
        note: "Format notes on the canvas. Tabs and indents do not appear in their final positions while you type.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L35",
        originalUrl:
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E6BCE05D-B9E3-4875-BBBC-29134EA6FD51.htm",
      },
      {
        feature: "Linked table data",
        status: "partial",
        note: "The desktop app reads CSV links. It cannot link an Excel range or write changes back.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L36",
        originalUrl:
          "https://www.autodesk.com/products/autocad/product-details",
      },
      {
        feature: "Plot style tables",
        status: "partial",
        note: "Set line ends, joins and fills, but recreate styles from binary CTB or STB files.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L38",
        originalUrl:
          "https://help.autodesk.com/view/ACD/2025/ENU/?guid=GUID-2FD01085-DDD8-49D2-A910-E63EA45A7FED",
      },
      {
        feature: "Hatch editing",
        status: "partial",
        note: "Add or remove boundary loops. The hatch dialogs lack a preview.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L39",
        originalUrl:
          "https://help.autodesk.com/view/ACD/2026/ENU/?guid=GUID-55E323D8-5BC3-407E-A57C-B18273325604",
      },
      {
        feature: "Drawing comparison",
        status: "verified",
        note: "Compare the active tab and save the differences as a new drawing.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L46",
        originalUrl:
          "https://www.autodesk.com/products/autocad/product-details",
      },
      {
        feature: "Sheet Set Manager",
        status: "missing",
        note: "There is no manager for organizing sheets across drawing files.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L47",
        originalUrl:
          "https://www.autodesk.com/products/autocad/product-details",
      },
      {
        feature: "Trace overlays",
        status: "missing",
        note: "Reviewers cannot add feedback on a separate Trace overlay.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L47",
        originalUrl:
          "https://www.autodesk.com/products/autocad/product-details",
      },
      {
        feature: "Drawing packages",
        status: "missing",
        note: "Collect dependent files manually for delivery. CADCraft has no eTransmit command.",
        url: "https://github.com/storytold/cadcraft/blob/298515c692d8e90ad93683275c3fbb76b3a4a687/docs/gaps.md?plain=1#L47",
        originalUrl:
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-413A58AD-C86F-432F-A4AC-A2737237001A.htm",
      },
    ],
  },
};
