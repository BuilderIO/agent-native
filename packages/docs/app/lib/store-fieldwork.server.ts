import excelUniver from "../../scripts/store-evidence/fieldwork/office/excel-univer.json";
import localOffice from "../../scripts/store-evidence/fieldwork/office/local.json";
import powerpointOpenSlide from "../../scripts/store-evidence/fieldwork/office/powerpoint-open-slide.json";
import sharedOffice from "../../scripts/store-evidence/fieldwork/office/shared.json";
import wordCraft from "../../scripts/store-evidence/fieldwork/office/wordcraft.json";
import {
  communitySample,
  pilotIds,
} from "../components/store-site/store-community-data";
import type {
  Fieldwork,
  Feedback,
  Trial,
} from "../components/store-site/store-fieldwork";
import { evidenceUrl } from "../components/store-site/store-photo-report-data";

// Use the same sample, interpretation and source link on every comparison.
function dedicatedFeedback(name: string): Feedback {
  const id = pilotIds[name];
  if (!id) throw new Error("Missing community sample for " + name);
  const { sources, praise, criticism, href } = communitySample(id);
  return {
    name,
    sources,
    period: "December 2026",
    takeaway: praise + " " + criticism,
    href,
  };
}

const openSlideExport = evidenceUrl.replace(
  "/README.md",
  "/fieldwork/office/README.md#open-slide-text-export",
);

const graphvizOnlineFeedback: Feedback = {
  name: "Graphviz Online",
  period: "2016–2025",
  sources: [
    { label: "GitHub", counts: [3, 5, 8] },
    { label: "Hacker News", counts: [4, 0, 0] },
    { label: "Blog", counts: [1, 0, 0] },
  ],
  takeaway:
    "Users liked **trying DOT changes and sharing a graph by URL**. Most accounts came from the issue tracker, including older reports of large graphs failing to render or looking different from local output.",
  href: "graphviz-online.md",
};

const drawDBFeedback: Feedback = {
  name: "drawDB",
  period: "2024–2026",
  sources: [
    { label: "GitHub", counts: [0, 0, 21] },
    { label: "Hacker News", counts: [0, 2, 6] },
  ],
  takeaway:
    "One developer imported all the **SQLite tables** but saw none of the views. Others hit errors with primary keys or PostgreSQL defaults. Most reports came from the issue tracker, so they tell us little about how often imports succeed.",
  href: "drawdb.md",
};

const filmCraftFeedback: Feedback = {
  name: "FilmCraft",
  period: "2026",
  sources: [
    { label: "Reddit", counts: [9, 7, 24] },
    { label: "Hacker News", counts: [3, 0, 1] },
  ],
  takeaway:
    "Editors liked the **familiar Premiere controls** for simple cuts. Others saw **frozen previews or slow renders**. Try a short export with your own footage before committing to a long edit.",
  href: "filmcraft.md",
};

// Each study names the editions and participants cleared for timing. Older
// web and mixed Office series stay in the record, outside the public payload.
type RecordedTrial = Trial & {
  timing?: {
    kind: "desktop" | "web-first" | "cli" | "diagnostic";
    apps: string[];
  };
};

function publicTrial(record: RecordedTrial, base: string): Trial {
  const { timing, summary, method, source, images, scope, metric } = record;
  const checks = { summary, method, source: base + source, images };
  // An absent trial lets older consumers fall back to unrelated studies.
  if (!timing) return { ...checks, unranked: true, runs: [] };
  return {
    ...checks,
    ...(scope && { scope }),
    ...(metric && { metric }),
    ...(timing.kind === "diagnostic" && { unranked: true }),
    runs: record.runs.filter(({ app }) => timing.apps.includes(app)),
  };
}

const docsNavigation: RecordedTrial = {
  timing: { kind: "diagnostic", apps: ["Google Docs", "WordCraft"] },
  metric: "Navigating a long document",
  scope:
    "Google Docs and WordCraft for Mac both reached the right line in all six pairs. WordCraft showed it in the first screenshot. Docs took two or three. These times include the shortcut, scrolling and screen capture.",
  summary:
    "In a separate export check, both editors **saved the revised heading in DOCX**. Docs started from pasted text. WordCraft opened the original and flagged a missing font.",
  method:
    "December 20, 2026 · We used Command–Down Arrow and Command–Up Arrow to move between the title and last entry of the same 124 paragraphs in Google Docs in Chrome and WordCraft 0.21.0 for Mac. We excluded one pair for uneven disk activity. The six remaining pairs include automation time and do not affect the grade.",
  source: "office/wordcraft.md#navigating-a-long-document",
  runs: wordCraft.docs,
  images: [
    {
      app: "Google Docs",
      src: "/store-preview/workflows/office-google-docs.webp",
      caption:
        "Google Docs shows the edited heading in both the document outline and the pasted survey.",
    },
    {
      app: "WordCraft",
      src: "/store-preview/workflows/office-wordcraft.webp",
      caption:
        "The saved DOCX reopened in WordCraft with “Annual” in the heading and a warning about a missing font.",
    },
  ],
};

type Report = Omit<Fieldwork, "trial" | "additionalTrials"> & {
  trial: RecordedTrial;
  additionalTrials?: RecordedTrial[];
};
const reports: Partial<Record<string, Report>> = {
  "ableton-live": {
    grid: {
      apps: ["Ableton Live", "openDAW", "Helio"],
      rows: [
        {
          name: "Live clip launching",
          id: "live-clip-launching",
          values: ["verified", "verified", "missing"],
          note: "Live and openDAW can launch groups of clips during playback. Helio loops a selected stretch of the timeline.",
          sources: [
            "https://www.ableton.com/en/manual/session-view/",
            "https://github.com/andremichelle/openDAW/blob/main/packages/app/studio/src/ui/timeline/tracks/audio-unit/clips/GroupClipLauncher.ts",
            "https://github.com/helio-fm/helio-sequencer/blob/3fd7a39bd60282003ffaed900eb648ac3fcdb710/Source/UI/Sequencer/PatternRoll/PatternRoll.cpp#L1175-L1195",
          ],
        },
        {
          name: "Microphone recording",
          id: "microphone-recording",
          values: ["verified", "missing", "missing"],
          note: "Record vocals in Live. The Store edition of openDAW blocks microphone access, so import a recorded WAV. Helio records MIDI from a keyboard.",
          sources: [
            "https://www.ableton.com/en/live/compare-editions/",
            "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
            "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
          ],
        },
        {
          name: "Record a MIDI keyboard",
          id: "midi-performance-capture",
          values: ["verified", "missing", "verified"],
          note: "To record a MIDI keyboard, use Live or press F12 in Helio. The Store edition of openDAW blocks hardware MIDI. You can still import a MIDI file and edit the notes.",
          sources: [
            "https://www.ableton.com/en/live/compare-editions/",
            "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
            "https://docs.helio.fm/print.html",
          ],
        },
        {
          name: "Note editing",
          id: "note-editing",
          values: ["verified", "verified", "verified"],
          note: "Helio’s piano roll highlights notes in your scale. openDAW also lets you enter a part one note at a time.",
          sources: [
            "https://www.ableton.com/en/live/compare-editions/",
            "https://opendaw.org/",
            "https://docs.helio.fm/print.html",
          ],
        },
        {
          name: "Parameter automation",
          id: "parameter-automation",
          values: ["verified", "verified", "verified"],
          note: "Live offers multiple automation lanes. Helio lets you draw curves by hand, and openDAW can automate tempo changes.",
          sources: [
            "https://www.ableton.com/en/live/compare-editions/",
            "https://opendaw.org/",
            "https://docs.helio.fm/print.html",
          ],
        },
        {
          name: "Audio mix export",
          id: "audio-mix-export",
          values: ["verified", "verified", "verified"],
          note: "openDAW can export separate stems. Helio lets you render a section by marking its start and end.",
          sources: [
            "https://www.ableton.com/en/manual/managing-files-and-sets/",
            "https://opendaw.org/",
            "https://docs.helio.fm/print.html",
          ],
        },
      ],
    },
    trial: {
      summary:
        "openDAW kept all eight seconds of music and added **245 ms of silence** at the end. For a four-bar loop at 120 BPM in 4/4, trim to the music before repeating it.",
      method:
        "December 19–20, 2026 · In three openDAW 0.5.2 exports, the clip began two seconds in. Each WAV had 11,744 silent frames after the clip at 48 kHz. A separate four-second test added 151 ms, so check your own end point. We couldn’t verify Helio’s MIDI workflow and didn’t run Ableton Live.",
      source: "media/README.md#what-changed-in-the-wav",
      runs: [
        {
          app: "openDAW",
          tasks: [
            {
              task: "Export a four-second 24-bit WAV from the start",
              ms: [
                297.381, 314.149, 304.699, 324.48, 341.254, 302.33, 295.253,
                309.667,
              ],
              attempts: 8,
            },
            {
              task: "Export a four-second 24-bit WAV with two seconds of leading silence",
              ms: [346.436, 348.682, 355.339, 355.732, 340.802, 348.497],
              attempts: 6,
            },
            {
              task: "Mix until the Save button appears",
              ms: [815.8053330000002, 821.6663749999998, 811.2011659999998],
            },
          ],
        },
      ],
      images: [
        {
          app: "openDAW",
          src: "/store-preview/workflows/media-opendaw.webp",
          caption: "The waveform in openDAW starts one bar into the project.",
        },
      ],
    },
    feedback: [
      {
        name: "Ableton Live",
        period: "2005–2026",
        sources: [
          { label: "Hacker News", counts: [36, 19, 23] },
          { label: "KVR Audio Forum", counts: [4, 7, 2] },
          { label: "Personal blog", counts: [1, 1, 0] },
        ],
        takeaway:
          "Musicians like **Session View** for layering samples and trying arrangements before committing to a song structure. Real-time routing earns praise, though some find Live hard to learn or want smoother **MIDI editing** and conversion.",
        href: "ableton-live.md",
      },
      {
        name: "openDAW",
        period: "2025–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 21],
          },
        ],
        takeaway:
          "One Linux user enjoyed **arranging sample loops**. GitHub issues overrepresent breakage, with recurring reports of **audio dropouts**, monitoring going silent and instrument settings or timing changing when projects are exported or reopened.",
        href: "opendaw.md",
      },
      {
        name: "Helio",
        period: "2024–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 3, 21],
          },
        ],
        takeaway:
          "Users appreciate **note-editing shortcuts** but want finer control over selection, rests and triplets. GitHub issues overrepresent failures, with recurring reports of **plugin scans** stalling, overlooking SoundFonts or needing to run again after restart.",
        href: "helio.md",
      },
    ],
  },
  acrobat: {
    grid: {
      apps: ["Adobe Acrobat", "PdfCraft"],
      rows: [
        {
          name: "Searchable scans",
          id: "searchable-scans",
          values: ["verified", "verified"],
          note: "PdfCraft can recognize a range of pages in one PDF. For a batch, select individual PDFs. Each searchable copy downloads separately.",
          sources: [
            "https://www.adobe.com/acrobat/online/ocr-pdf.html",
            "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/ui-egui/src/workflows/ocr_web.rs#L444-L519",
          ],
        },
        {
          name: "OCR corrections",
          id: "ocr-corrections",
          values: ["verified", "verified"],
          note: "Acrobat flags uncertain words. PdfCraft’s built-in engine leaves that check to you. Select a region to run recognition again without redoing the page.",
          sources: [
            "https://helpx.adobe.com/nz/acrobat/desktop/create-documents/scan-documents-to-pdfs/fix-scanned-text.html",
            "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/ui-egui/src/workflows/ocr_verify/source.rs#L287-L310",
          ],
        },
        {
          name: "Accented text recognition",
          id: "accented-text-recognition",
          values: ["verified", "partial"],
          note: "PdfCraft’s built-in recognition covers unaccented Latin letters. Check names like José before indexing an archive.",
          sources: [
            "https://helpx.adobe.com/acrobat/web/share-review-and-export/export-and-print/ocr-supported-languages.html",
            "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
          ],
        },
        {
          name: "Permanent redaction",
          id: "permanent-redaction",
          values: ["verified", "verified"],
          note: "Both provide redaction tools for removing sensitive content before sharing a copy.",
          sources: [
            "https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html",
            "https://github.com/storytold/pdfcraft#readme",
          ],
        },
        {
          name: "Trusted timestamps",
          id: "trusted-timestamps",
          values: ["verified", "missing"],
          note: "PdfCraft lists Digitally sign separately from Timestamp. Timestamp is unavailable. We haven’t verified saving a certificate-signed PDF in the Store edition.",
          sources: [
            "https://helpx.adobe.com/acrobat/desktop/e-sign-documents/fill-sign-documents/add-time-stamps.html",
            "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/engine/src/catalog.rs#L383-L398",
          ],
        },
        {
          name: "Combine PDFs",
          id: "combine-pdfs",
          values: ["verified", "verified"],
          note: "PdfCraft gives each merged file a bookmark and nests its existing bookmarks underneath.",
          sources: [
            "https://helpx.adobe.com/acrobat/desktop/edit-documents/combine-files/combine-files.html",
            "https://github.com/storytold/pdfcraft#readme",
          ],
        },
        {
          name: "Review comments",
          id: "review-comments",
          values: ["verified", "verified"],
          note: "Acrobat supports callouts for precise feedback. PdfCraft also lets reviewers mark up a draft.",
          sources: [
            "https://helpx.adobe.com/acrobat/desktop/share-and-review-documents/review-documents/add-comments.html",
            "https://github.com/storytold/pdfcraft#readme",
          ],
        },
      ],
    },
    trial: {
      scope:
        "Both readers showed the same 15-page PDF. We kept six of 47 forward pairs and five of 28 return pairs. These warm, offline measurements include frame capture.",
      metric: "PDF page navigation speed",
      summary:
        "PdfCraft **rotated just the first page** and kept all six lines of text in order. Acrobat required sign-in to edit the file.",
      method:
        "December 19–20, 2026 · In four checks with a three-page PDF, PdfCraft 0.23.2 turned the first page 90° clockwise and left the other two upright. We then tested three-page and 60-page PDFs six times each in the web editor. All 12 downloads kept the page count and text.",
      source: "office/README.md#pdf-page-rotation",
      runs: [
        {
          app: "Adobe Acrobat",
          tasks: [
            {
              task: "Next page",
              ms: [32.236, 32.645, 31.989, 33.564, 32.882, 31.516],
              attempts: 47,
            },
            {
              task: "Previous page",
              ms: [32.708, 34.275, 35.442, 33.333, 32.64],
              attempts: 28,
            },
          ],
        },
        {
          app: "PdfCraft",
          tasks: [
            {
              task: "Next page",
              ms: [61.817, 58.792, 72.965, 73.964, 59.148, 58.869],
              attempts: 47,
            },
            {
              task: "Previous page",
              ms: [69.787, 76.563, 64.195, 65.114, 63.687],
              attempts: 28,
            },
            {
              task: "Open a three-page PDF",
              ms: [439, 359, 370, 340, 448, 357],
            },
            { task: "Open a 60-page PDF", ms: [353, 355, 359, 350, 352, 304] },
            {
              task: "Rotate page one and save three pages",
              ms: [609, 455, 400, 474, 421, 404],
            },
            {
              task: "Rotate page one and save 60 pages",
              ms: [760, 716, 583, 706, 582, 589],
            },
            {
              task: "Rotate one page and save a PDF",
              ms: [515, 514, 526, 522],
            },
          ],
        },
      ],
      images: [
        {
          app: "PdfCraft",
          src: "/store-preview/workflows/office-pdfcraft-reopened.webp",
          caption:
            "The saved PDF reopened with only the first page turned clockwise.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Adobe Acrobat", "PdfCraft"] },
        metric: "Navigating a 32-page PDF",
        scope:
          "Acrobat Pro reached the last page sooner in all six pairs. PdfCraft was quicker in all six when moving back one page. These results cover navigation in an open document only.",
        summary:
          "Both Mac apps reached station 32 with End and returned to station 31 with Page Up. We checked the two-digit station marker on each page.",
        method:
          "December 21, 2026 · M4 Max · Acrobat Pro 26.003.22210 and PdfCraft 0.23.2 for Mac. We opened the same local PDF at Fit Page. Each shortcut had six verified pairs. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "office/desktop-pdf.md",
        runs: [
          {
            app: "Adobe Acrobat",
            tasks: [
              {
                task: "Jump from page 1 to page 32",
                ms: [
                  51.000042, 61.081, 53.61375, 65.333375, 60.043042, 49.038459,
                ],
              },
              {
                task: "Return from page 32 to page 31",
                ms: [
                  65.624167, 75.837833, 51.652875, 56.954417, 54.187666,
                  59.9945,
                ],
              },
            ],
          },
          {
            app: "PdfCraft",
            tasks: [
              {
                task: "Jump from page 1 to page 32",
                ms: [
                  67.752583, 363.22075, 80.192417, 73.420875, 79.725542,
                  69.98625,
                ],
              },
              {
                task: "Return from page 32 to page 31",
                ms: [
                  51.713583, 39.357, 39.157375, 40.357542, 51.672333, 40.268458,
                ],
              },
            ],
          },
        ],
        images: [
          {
            app: "Adobe Acrobat",
            src: "/store-preview/workflows/acrobat-desktop.webp",
            caption:
              "Acrobat Pro shows station 01 on the first page of the 32-page field guide.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Adobe Acrobat",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [54, 78, 111],
          },
        ],
        takeaway:
          "Users keep Acrobat for **scanning and OCR**, extracting text from difficult PDFs and editing complex documents. Slow launches, payment prompts and **subscription costs** make it harder to justify for occasional reading or form filling.",
        href: "adobe-acrobat.md",
      },
      {
        name: "PdfCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 14],
          },
          {
            label: "Hacker News",
            counts: [5, 0, 1],
          },
        ],
        takeaway:
          "Users appreciate **smooth viewing** and a desktop option for occasional PDF work. GitHub issues skew toward breakage, with repeated reports of **soft text**, search arrows failing to advance and trouble saving filled or signed files.",
        href: "pdfcraft.md",
      },
    ],
  },
  "after-effects": {
    grid: {
      apps: ["Adobe After Effects", "HyperFrames", "EffectCraft"],
      rows: [
        {
          name: "Open AEP projects",
          id: "open-aep-projects",
          values: ["verified", "missing", "partial"],
          note: "EffectCraft can import .aep and .aepx files. Review any listed changes before choosing Import Anyway. For HyperFrames, render the footage first or rebuild the animation in HTML.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/work-with-projects/after-effects-projects/projects.html",
            "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/utils/project.ts#L46-L72",
            "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/crates/ui-egui/src/panels/aep_losses.rs#L1-L9",
          ],
        },
        {
          name: "Motion tracking",
          id: "motion-tracking",
          values: ["verified", "partial", "verified"],
          note: "EffectCraft can apply tracked motion to a layer. HyperFrames returns coordinates for a palm, fingertip or pinch in clips up to 15 seconds long.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/track-motion/tracking-stabilizing-motion-cs5.html",
            "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/commands/measure/hands.ts#L35-L78",
            "https://github.com/storytold/effectcraft/blob/main/crates/engine/src/cmd/track.rs",
          ],
        },
        {
          name: "Animated titles",
          id: "animated-titles",
          values: ["verified", "verified", "verified"],
          note: "HyperFrames animates HTML text with a script. EffectCraft puts text layers and their properties on a composition timeline.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/add-text/create-and-edit-text-layers/creating-editing-text-layers.html",
            "https://hyperframes.heygen.com/concepts/compositions",
            "https://github.com/storytold/effectcraft",
          ],
        },
        {
          name: "Keyframe easing",
          id: "keyframe-easing",
          values: ["verified", "verified", "verified"],
          note: "HyperFrames uses a GSAP timeline. EffectCraft offers Easy Ease and Bézier controls for adjusting motion by hand.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/animation-keyframes/keyframe-interpolation.html",
            "https://hyperframes.heygen.com/guides/gsap-animation",
            "https://github.com/storytold/effectcraft",
          ],
        },
        {
          name: "Layer expressions",
          id: "layer-expressions",
          values: ["verified", "missing", "verified"],
          note: "HyperFrames animates with JavaScript timelines (GSAP, CSS, Three.js), not After Effects layer expressions. Rewrite expressions such as wiggle and loopOut as timeline code.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/work-with-expressions/expression-basics/expression-basics.html",
            "https://github.com/heygen-com/hyperframes/blob/v0.10.42/packages/core/src/runtime/startExpression.ts",
            "https://github.com/storytold/effectcraft",
          ],
        },
        {
          name: "3D camera moves",
          id: "3d-camera-moves",
          values: ["verified", "verified", "verified"],
          note: "EffectCraft has cameras and lights for 3D layers. HyperFrames shows how to build a moving camera shot with Three.js.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/work-with-layers/camera-layer/cameras-lights-points-interest.html",
            "https://hyperframes.heygen.com/tools/ai-motion-graphics?src=studio-footer",
            "https://github.com/storytold/effectcraft",
          ],
        },
        {
          name: "Color keying",
          id: "color-keying",
          values: ["verified", "missing", "verified"],
          note: "After Effects and EffectCraft have keying controls. HyperFrames can isolate people. Its guide uses FFmpeg to remove a chosen color.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/keying/keying.html",
            "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/prompting/color-grading.mdx?plain=1#L339-L346",
            "https://github.com/storytold/effectcraft",
          ],
        },
        {
          name: "MP4 rendering",
          id: "mp4-rendering",
          values: ["verified", "unknown", "verified"],
          note: "The HyperFrames command-line tool produced an MP4. We haven’t verified movie export from HyperFrames Studio in the Store. EffectCraft offers H.264 for MP4 and ProRes 4444 for transparent overlays.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/render-and-export/export-h-264-from-the-after-effects/exporting-h264-from-the-after-effects-render-queue.html",
            "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/server/studioServer.ts#L1228-L1242",
            "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/crates/project/src/render_queue.rs#L518-L522",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["HyperFrames"] },
      metric: "Rendering a title with HyperFrames",
      summary:
        "All three HyperFrames movies contained **96 frames**. We checked the title and color patches on every frame. In EffectCraft we checked a single still from each run.",
      method:
        "December 19, 2026 · M2 Pro · HyperFrames CLI 0.10.42 used one worker at 24 fps. We decoded three four-second MP4s. In EffectCraft 0.26.0 we exported a PNG at one second and checked the same colors and title area. We didn’t test a full EffectCraft movie export. We didn’t run After Effects. Three runs per tested workflow on a shared Mac with uncontrolled background load. We didn’t compare speeds.",
      source: "media/README.md#titles-over-video",
      runs: [
        {
          app: "HyperFrames",
          tasks: [
            {
              task: "Render a four-second MP4 with the CLI",
              ms: [3937.3948329593986, 3805.996458977461, 3788.5635829879902],
            },
          ],
        },
        {
          app: "EffectCraft",
          tasks: [
            {
              task: "Export one titled frame as PNG",
              ms: [82.10462499999994, 81.26933400000007, 92.7667919999999],
            },
          ],
        },
      ],
      images: [
        {
          app: "EffectCraft",
          src: "/store-preview/workflows/media-effectcraft.webp",
          caption:
            "The selected title sits on its own layer above the imported clip in EffectCraft.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["Adobe After Effects", "EffectCraft"],
        },
        metric: "Checking a composition frame by frame",
        scope:
          "EffectCraft reached the next frame sooner in six of six pairs and the last frame sooner in five. This simple composition had one video layer and no effects. Complex previews and exports may behave differently.",
        summary:
          "We checked the frame number and timecode in the viewer. Both editors reached frame 001 with Page Down and frame 143 with End.",
        method:
          "December 21, 2026 · M4 Max · After Effects 2027 (27.0.1.10) and EffectCraft 0.26.0 for Mac. Both viewers were at 100% and full resolution. All six pairs passed for each shortcut. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "media/desktop-composition.md",
        runs: [
          {
            app: "Adobe After Effects",
            tasks: [
              {
                task: "Step forward one frame",
                ms: [
                  90.352125, 52.994292, 67.424417, 62.056542, 539.932958,
                  86.060791,
                ],
              },
              {
                task: "Jump to the final frame",
                ms: [
                  70.560458, 62.62325, 71.114708, 62.773416, 64.184, 69.440459,
                ],
              },
            ],
          },
          {
            app: "EffectCraft",
            tasks: [
              {
                task: "Step forward one frame",
                ms: [
                  38.558458, 45.380083, 59.746709, 35.217375, 37.555583,
                  41.303834,
                ],
              },
              {
                task: "Jump to the final frame",
                ms: [
                  47.787875, 60.432916, 57.104458, 38.77275, 67.5375, 54.804959,
                ],
              },
            ],
          },
        ],
        images: [
          {
            app: "Adobe After Effects",
            src: "/store-preview/workflows/after-effects-desktop.webp",
            caption:
              "After Effects shows the opening frame and one video layer in the composition.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Adobe After Effects",
        period: "2006–2026",
        sources: [
          { label: "Adobe Community", counts: [1, 26, 54] },
          { label: "Creative COW", counts: [2, 19, 43] },
          { label: "Graphic Design Stack Exchange", counts: [0, 2, 4] },
          { label: "Hacker News", counts: [7, 12, 10] },
          { label: "Video Production Stack Exchange", counts: [0, 9, 6] },
        ],
        takeaway:
          "Artists used the **effects library** for rotation, particle animation and product shots. Editors seeking help reported **preview glitches**, render failures and plugin errors after upgrades. Troubleshooting accounts make up 166 of the 195 reports, so we couldn’t grade overall satisfaction.",
        href: "adobe-after-effects.md",
      },
      {
        name: "HyperFrames",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 2, 16],
          },
          {
            label: "Hacker News",
            counts: [0, 1, 1],
          },
        ],
        takeaway:
          "Users describe completing edits and short exports despite sluggish timelines or crashes. GitHub issues skew toward breakage, including **missing media** in apparently successful renders, **incorrect playback frames** and command windows repeatedly interrupting Windows users.",
        href: "hyperframes.md",
      },
      {
        name: "EffectCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 20],
          },
        ],
        takeaway:
          "GitHub issues overrepresent breakage and offer little evidence of recurring praise. Users report **missing layers** after vector imports, disappearing shapes or motion paths and **memory growth** during rendering that can exhaust available resources.",
        href: "effectcraft.md",
      },
    ],
  },
  amplitude: {
    grid: {
      apps: ["Amplitude", "PostHog"],
      rows: [
        {
          name: "Conversion funnels",
          id: "conversion-funnels",
          values: ["verified", "verified"],
          note: "Match the step order and conversion window before comparing signup rates.",
          sources: [
            "https://amplitude.com/docs/analytics/charts/funnel-analysis/funnel-analysis-how-amplitude-computes-conversions",
            "https://posthog.com/docs/product-analytics/funnels",
          ],
        },
        {
          name: "Session replay",
          id: "session-replay",
          values: ["verified", "verified"],
          note: "Both can replay recorded visits. Start recording in the new project before you need to investigate a drop in conversions.",
          sources: [
            "https://amplitude.com/docs/session-replay",
            "https://posthog.com/docs/session-replay",
          ],
        },
        {
          name: "Retention windows",
          id: "retention-windows",
          values: ["verified", "verified"],
          note: "Use the same starting event, return event and interval to compare weekly retention.",
          sources: [
            "https://amplitude.com/docs/analytics/product-analytics",
            "https://posthog.com/docs/product-analytics/retention",
          ],
        },
        {
          name: "Behavioral cohorts",
          id: "behavioral-cohorts",
          values: ["verified", "verified"],
          note: "Rebuild the rules behind a cohort so new users can qualify as their behavior changes.",
          sources: [
            "https://amplitude.com/docs/analytics/create-cohorts",
            "https://posthog.com/docs/data/cohorts",
          ],
        },
        {
          name: "User paths",
          id: "user-paths",
          values: ["verified", "verified"],
          note: "Amplitude calls this view Journeys. In PostHog, anchor a path on the same event to see where users went next.",
          sources: [
            "https://amplitude.com/docs/analytics/charts/journeys/journeys-understand-paths",
            "https://posthog.com/docs/product-analytics/paths",
          ],
        },
        {
          name: "Replay masking",
          id: "replay-masking",
          values: ["verified", "verified"],
          note: "Check text and input masking separately before enabling recording on a form.",
          sources: [
            "https://amplitude.com/docs/session-replay/manage-privacy-settings-for-session-replay",
            "https://posthog.com/docs/session-replay/privacy",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "web-first", apps: ["Amplitude", "PostHog"] },
      scope:
        "We moved between two values on each public chart, then moved away. These six pairs cover tooltip response on different datasets. Dashboard loading is timed separately.",
      summary:
        "Once both charts were visible, **PostHog changed the tooltip in 46 ms** at the median. Amplitude took 107 ms. Moving away hid the tooltip in 49 and 66 ms respectively.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. Six alternating pairs on two public dashboards. We moved between categories in Amplitude and dates in PostHog, then moved outside the plot. We started with a visible tooltip and waited two frames after the new label and number appeared. For dismissal, we waited two frames after the tooltip disappeared. The separate M5 Pro chart load and next-day check cover only PostHog.",
      source: "dashboard.md",
      runs: [
        {
          app: "Amplitude",
          tasks: [
            {
              task: "Inspect a different chart value",
              ms: [95.6, 100.1, 100.3, 117, 113.5, 125.9],
              attempts: 6,
            },
            {
              task: "Move off the chart to hide the tooltip",
              ms: [62.9, 66.1, 66, 66, 66, 55.9],
              attempts: 6,
            },
          ],
        },
        {
          app: "PostHog",
          tasks: [
            {
              task: "Inspect a different chart value",
              ms: [40.8, 45.2, 46.8, 44.3, 48.3, 46.6],
              attempts: 6,
            },
            {
              task: "Move off the chart to hide the tooltip",
              ms: [37.6, 46.2, 49.6, 49.6, 49.5, 49.4],
              attempts: 6,
            },

            {
              task: "Open the daily active users chart",
              ms: [1281.8, 1338.1, 1307.4, 1287.8, 1319, 1286.8],
              attempts: 6,
            },
            {
              task: "Inspect the next day’s tooltip",
              ms: [20.8, 28.7, 19.6, 26.1, 30, 31.1],
              attempts: 6,
            },
          ],
        },
      ],
      images: [],
    },
    feedback: [
      {
        name: "Amplitude",
        period: "2015–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 11],
          },
          {
            label: "Hacker News",
            counts: [15, 5, 4],
          },
        ],
        takeaway:
          "Teams used **funnels and cohorts** to explore how people used a product. Some struggled to build the right chart or found the jump in price steep when they outgrew the free plan.",
        href: "amplitude.md",
      },
      {
        name: "PostHog",
        period: "2020–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [22, 12, 9],
          },
        ],
        takeaway:
          "Teams liked having **analytics, feature flags and session replay** in one place. Some found the interface hard to navigate or moved to the cloud when managing their own installation became too much work.",
        href: "posthog.md",
      },
    ],
  },
  "apple-notes": {
    grid: {
      apps: ["Apple Notes", "Memos"],
      rows: [
        {
          name: "Shared editing",
          id: "shared-editing",
          values: ["verified", "missing"],
          note: "Apple Notes lets people edit the same iCloud note together. Memos in the Store is a private notebook stored on your Mac, with no shared editing.",
          sources: [
            "https://support.apple.com/en-ca/guide/notes/apd4e6e2c9a6/mac",
            "https://www.agent-native.com/apps/store/memos/",
          ],
        },
        {
          name: "Photo attachments",
          id: "photo-attachments",
          values: ["verified", "verified"],
          note: "Both keep photos with the note. Apple also accepts PDFs dragged into the note.",
          sources: [
            "https://support.apple.com/guide/notes/not95edd2813/mac",
            "https://www.agent-native.com/apps/store/memos/",
          ],
        },
        {
          name: "Topic tags",
          id: "topic-tags",
          values: ["verified", "verified"],
          note: "Both recognize #topics. Apple can also use tags to populate Smart Folders.",
          sources: [
            "https://support.apple.com/guide/notes/apdc88ed7f1d/mac",
            "https://www.agent-native.com/apps/store/memos/",
          ],
        },
        {
          name: "Text search",
          id: "text-search",
          values: ["verified", "verified"],
          note: "Both find typed notes. Apple also searches text inside scanned documents.",
          sources: [
            "https://support.apple.com/guide/notes/not18ab658ed/mac",
            "https://www.agent-native.com/apps/store/memos/",
          ],
        },
        {
          name: "Formatted notes",
          id: "formatted-notes",
          values: ["verified", "verified"],
          note: "Apple offers formatting controls. Memos uses Markdown for structure in longer notes.",
          sources: [
            "https://support.apple.com/guide/notes/format-notes-apd1955d3b21/mac",
            "https://github.com/usememos/memos",
          ],
        },
        {
          name: "Note export",
          id: "note-export",
          values: ["verified", "partial"],
          note: "Apple Notes exports PDF or Markdown. In the Store edition of Memos, Copy Content gives you the Markdown text. Save attachments separately because the Store blocks the ZIP download.",
          sources: [
            "https://support.apple.com/guide/notes/not201900c07/mac",
            "https://github.com/usememos/memos/blob/26.11.3/web/src/lib/memo-export.ts#L32-L43",
          ],
        },
      ],
    },
    trial: {
      summary:
        "We could read a public checklist on a separate Memos server without signing in. The Store keeps your notes on your Mac. **Check that you have a copy of each photo** before moving a recipe.",
      method:
        "December 19–20, 2026 · The heading and last item appeared in all five visits to the public checklist. We also checked the Store’s download rules separately. We haven’t restored a notebook in the app.",
      source: "notes/memos-transfer.md",
      runs: [
        {
          app: "Memos",
          tasks: [
            {
              task: "Open the signed-out timeline and display a memo",
              ms: [200.33, 174.58, 201.42, 165.32, 206],
            },
          ],
        },
      ],
      images: [
        {
          app: "Memos",
          src: "/store-preview/workflows/notes-memos.webp",
          caption:
            "A synthetic public memo on the signed-out Memos timeline, served locally.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["Apple Notes", "Memos"],
        },
        metric: "Moving through a 100-item note",
        summary:
          "Apple Notes showed the last item in 41 ms and Memos in 169 ms. Returning to the first item took 37 ms in Apple Notes and 162 ms in Memos. These are medians from six pairs in each direction.",
        scope:
          "We measured navigation inside an open note. The times include scrolling and screen capture. We didn’t test search or sync speed.",
        method:
          "December 21, 2026 · M2 Pro · Apple Notes 4.13 for Mac and Memos 26.11.3 running locally in Chrome Canary 156. We used the same 100 items in equally sized windows. We timed Command-Down and Command-Up to the first frame showing the requested item, then checked each position independently.",
        source: "notes/notes-navigation.md",
        images: [],
        runs: [
          {
            app: "Apple Notes",
            tasks: [
              {
                task: "Reveal the last item",
                ms: [
                  41.077167, 37.183083, 42.544667, 41.663959, 42.075, 41.214125,
                ],
                attempts: 8,
              },
              {
                task: "Return to the first item",
                ms: [
                  40.698375, 35.611333, 37.873041, 44.166334, 35.258125,
                  31.937292,
                ],
                attempts: 8,
              },
            ],
          },
          {
            app: "Memos",
            tasks: [
              {
                task: "Reveal the last item",
                ms: [
                  153.827792, 169.160208, 166.1325, 171.392375, 169.4955,
                  170.519792,
                ],
                attempts: 8,
              },
              {
                task: "Return to the first item",
                ms: [
                  163.836125, 158.949083, 166.1345, 160.7455, 165.728625,
                  160.568125,
                ],
                attempts: 8,
              },
            ],
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Apple Notes",
        period: "2014–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [17, 8, 19],
          },
        ],
        takeaway:
          "Mac users kept Apple Notes for **everyday capture, checklists and running lists**, praising Spotlight search and simple folders. Reliability split sharply, from praised sync to **corrupted databases and notes lost when sync was disabled**, alongside missing markdown support.",
        href: "apple-notes.md",
      },
      {
        name: "Memos",
        period: "2023–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 16],
          },
          {
            label: "Hacker News",
            counts: [5, 2, 1],
          },
          { label: "Lemmy", counts: [3, 1, 0] },
          { label: "Zenn", counts: [1, 0, 0] },
          { label: "avonture.be", counts: [1, 0, 0] },
        ],
        takeaway:
          "People liked capturing notes **without picking a folder**. Reports of connection problems came from the public demo and self-hosted installations. The Store edition saves notes on your Mac.",
        href: "memos.md",
      },
    ],
  },
  arc: {
    grid: {
      apps: ["Arc", "Zen"],
      rows: [
        {
          name: "Sidebar migration",
          id: "sidebar-migration",
          values: ["verified", "verified"],
          note: "On Mac, Zen 1.26b reads the original Arc profile to rebuild Spaces, nonempty folders and pins. Deep folders can flatten. Favorites go to Essentials or overflow into pinned tabs. The Markdown export is for manual recovery.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
            "https://github.com/zen-browser/desktop/blob/a9b6d24f890de22ec0ea6b547d278431a2c02ed1/src/zen/migration/ZenMigrationUtils.sys.mjs#L286-L497",
          ],
        },
        {
          name: "Separate sign-ins",
          id: "separate-sign-ins",
          values: ["verified", "verified"],
          note: "Arc associates Spaces with profiles. Zen uses containers for additional Arc profiles. Check each sign-in after importing and assign different default containers to separate accounts.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/22513842649623-Arc-for-Windows-2023-2026-Release-Notes",
            "https://docs.zen-browser.app/user-manual/workspaces",
          ],
        },
        {
          name: "Project workspaces",
          id: "project-workspaces",
          values: ["verified", "verified"],
          note: "Zen’s sidebar switches between named tab groups much like Arc’s Spaces.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/22513842649623-Arc-for-Windows-2023-2026-Release-Notes",
            "https://docs.zen-browser.app/user-manual/workspaces",
          ],
        },
        {
          name: "Favorite sites",
          id: "favorite-sites",
          values: ["verified", "verified"],
          note: "Zen maps Arc Favorites to Essentials when importing a profile.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
            "https://github.com/zen-browser/desktop/blob/1.26b/src/zen/migration/ZenProfileMigrators.sys.mjs#L89-L96",
          ],
        },
        {
          name: "Link previews",
          id: "link-previews",
          values: ["verified", "verified"],
          note: "Arc calls this Peek. Zen’s Glance opens external links over pinned tabs and lets you move them into a split.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/22513842649623-Arc-for-Windows-2023-2026-Release-Notes",
            "https://docs.zen-browser.app/user-manual/glance",
          ],
        },
        {
          name: "Split tabs",
          id: "split-tabs",
          values: ["verified", "verified"],
          note: "Both display pages side by side. Zen can show up to four tabs together.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/22513842649623-Arc-for-Windows-2023-2026-Release-Notes",
            "https://docs.zen-browser.app/user-manual/split-view",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["Zen"] },
      metric: "Restoring a pinned tab in Zen",
      summary:
        "The pinned tab returned on **all three restarts**. We stopped the timer when the pin appeared in the sidebar and checked the page afterward. We pinned the tab by hand, so this leaves importing Arc Spaces untested.",
      method:
        "December 19, 2026 · Apple M4 Max · macOS 27.2 · Zen 1.27.1b. Three fresh profiles, each restarted once. Timed from relaunch setup until Zen’s sidebar reported a pinned Field guide tab with nonzero height, including automation startup and polling. We checked the local page after timing. Local load and caches were uncontrolled.",
      source: "zen/README.md",
      runs: [
        {
          app: "Zen",
          tasks: [
            {
              task: "Restart Zen until the sidebar pin returns",
              ms: [1018, 1020, 1020],
            },
          ],
        },
      ],
      images: [
        {
          app: "Zen",
          src: "/store-preview/workflows/zen-restored.webp",
          caption:
            "After restart, selecting the Field guide pin in Zen’s sidebar reopened the Point Reyes test page.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Dia", "Zen"] },
        metric: "Finding a row in Dia and Zen for Mac",
        summary:
          "Zen highlighted the match in 63 ms and Dia in 68 ms. Returning to the first row took 188 ms in Dia and 201 ms in Zen. Both median gaps were shorter than one frame at 60 Hz.",
        scope:
          "These timings compare Dia and Zen only. We did not time Arc or use these results to grade it.",
        method:
          "December 21, 2026 · M4 Max · Dia 1.62.2 (93918) and Zen 1.26b (126.12.10) for Mac. On a local 4,000-row page, we typed the final digit of FN-13862 into Find. Separately, we closed Find on row 3,862 and pressed Command-Up. We timed each keypress through the second matching screenshot, including scrolling and capture time. Six Find pairs and four return pairs passed.",
        source: "zen/dia-navigation.md",
        runs: [
          {
            app: "Dia",
            tasks: [
              {
                task: "Find row 3,862 with the last digit",
                ms: [
                  79.922084, 55.499541, 58.805042, 69.790083, 79.2725, 66.06675,
                ],
                attempts: 6,
              },
              {
                task: "Return to the first row",
                ms: [188.594708, 187.134291, 198.138667, 187.853416],
                attempts: 6,
              },
            ],
          },
          {
            app: "Zen",
            tasks: [
              {
                task: "Find row 3,862 with the last digit",
                ms: [
                  55.398666, 77.184041, 55.222667, 62.898083, 68.509291,
                  63.876417,
                ],
                attempts: 6,
              },
              {
                task: "Return to the first row",
                ms: [195.561292, 203.259834, 324.232542, 197.916625],
                attempts: 6,
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Arc",
        period: "2022–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [26, 18, 18],
          },
        ],
        takeaway:
          "Readers liked organizing tabs and saved pages in **Spaces**. Automatic tab cleanup kept clutter down for some but disrupted long projects for others. **Mandatory registration** drove several people away before they settled in.",
        href: "arc.md",
      },
      {
        name: "Zen Browser",
        period: "2024–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [26, 13, 16],
          },
        ],
        takeaway:
          "People moving from Arc found **vertical tabs and workspaces** familiar enough to keep using a Firefox-based browser. Some missed tab grouping or struggled with containers, and a few reported **high memory use**.",
        href: "zen-browser.md",
      },
    ],
  },
  audition: {
    grid: {
      apps: ["Adobe Audition", "Audacity", "SoundCraft"],
      rows: [
        {
          name: "Steady noise reduction",
          id: "steady-noise-reduction",
          values: ["verified", "verified", "missing"],
          note: "SoundCraft has gates and a de-esser, but no built-in cleanup that learns a steady fan or hum from a noise-only selection and removes it. Reduce the noise in Audacity before importing the WAV. The Store edition of SoundCraft can’t load external effects.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/effects-reference/noise-reduction-restoration-effects.html",
            "https://manual.audacityteam.org/man/noise_reduction.html",
            "https://github.com/storytold/soundcraft/blob/v0.21.0/docs/plugin-parity.md",
          ],
        },
        {
          name: "Spectral selection",
          id: "spectral-selection",
          values: ["verified", "verified", "missing"],
          note: "Audition and Audacity let you isolate a sound by time and frequency. SoundCraft selects a time range across tracks.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/editing-audio-files/selecting-audio.html",
            "https://manual.audacityteam.org/man/spectral_selection.html",
            "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/crates/engine/src/cmd/edit.rs#L499-L535",
          ],
        },
        {
          name: "Multitrack mixing",
          id: "multitrack-mixing",
          values: ["verified", "verified", "verified"],
          note: "Audacity can mix speech with a music bed. SoundCraft adds sends and buses for sharing effects across several voices.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/multitrack-editor-overview.html",
            "https://manual.audacityteam.org/man/mixing.html",
            "https://github.com/storytold/soundcraft",
          ],
        },
        {
          name: "Recording retakes",
          id: "recording-retakes",
          values: ["verified", "verified", "missing"],
          note: "The Store edition of SoundCraft shows a Loop Rec button but can’t accept microphone input. Record the new line in Audition or Audacity and import it as a WAV.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/importing-recording-and-playing/recording-audio.html",
            "https://manual.audacityteam.org/man/recording.html",
            "https://github.com/RustAudio/cpal/blob/e1612d5d98152f8dc2a62e1b51ef7cbf4f7f26b7/src/host/webaudio/mod.rs#L195-L200",
          ],
        },
        {
          name: "Volume automation",
          id: "volume-automation",
          values: ["verified", "verified", "verified"],
          note: "Draw an envelope to lower the music under a voice in Audacity. In SoundCraft, choose Touch in the mixer and ride the fader during playback.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/automating-mixes-envelopes1.html",
            "https://manual.audacityteam.org/man/envelope_tool.html",
            "https://github.com/storytold/soundcraft",
          ],
        },
        {
          name: "WAV mixdown",
          id: "wav-mixdown",
          values: ["verified", "verified", "verified"],
          note: "All three can deliver a WAV mix. To send voice and music separately from SoundCraft, solo each track in turn and export the same time range twice.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
            "https://manual.audacityteam.org/man/file_export_dialog.html",
            "https://github.com/storytold/soundcraft",
          ],
        },
      ],
    },
    trial: {
      summary:
        "SoundCraft kept the full eight-second clip. The left and right channels matched, each **3 dB below the mono source**.",
      method:
        "December 19–20, 2026 · We aligned all 384,000 samples in each of three SoundCraft 0.21.0 exports at 48 kHz. A separate four-second, 24-bit test showed the same level change at both start positions. Audacity stalled while checking plug-ins. We didn’t test WAV export in Audition.",
      source: "media/README.md#what-changed-in-the-wav",
      runs: [
        {
          app: "SoundCraft",
          tasks: [
            {
              task: "Export a four-second 24-bit WAV from the start",
              ms: [
                256.0, 246.544, 249.586, 260.557, 256.747, 252.251, 257.061,
                246.349,
              ],
              attempts: 8,
            },
            {
              task: "Export a four-second 24-bit WAV with two seconds of leading silence",
              ms: [369.088, 368.902, 363.999, 363.393, 364.741, 368.664],
              attempts: 6,
            },
            {
              task: "Mix and download a stereo WAV",
              ms: [626.8020830000005, 686.2432499999995, 680.417625],
            },
          ],
        },
      ],
      images: [
        {
          app: "SoundCraft",
          src: "/store-preview/workflows/media-soundcraft.webp",
          caption:
            "In SoundCraft, the recording starts about two seconds into the timeline.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Adobe Audition", "SoundCraft"] },
        metric: "Selecting audio and moving the cursor",
        scope:
          "The median gap for selecting the whole file was under 4 ms. SoundCraft showed the end position sooner in four of five pairs. These times cover the selection readouts only.",
        summary:
          "Both editors reported a 30-second selection after Select All. Pressing End from the beginning moved the cursor to 30 seconds with nothing selected.",
        method:
          "December 21, 2026 · M4 Max · Audition 2027 (27.0.1.2) and SoundCraft 0.21.0 for Mac. We kept six pairs for Select All and five for End. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "media/desktop-selection.md",
        runs: [
          {
            app: "Adobe Audition",
            tasks: [
              {
                task: "Select all 30 seconds",
                ms: [
                  45.758208, 47.202334, 60.476, 55.310667, 233.387709,
                  58.846208,
                ],
              },
              {
                task: "Place the cursor at 30 seconds",
                ms: [69.789958, 45.431167, 56.755333, 210.016583, 48.698792],
                attempts: 6,
              },
            ],
          },
          {
            app: "SoundCraft",
            tasks: [
              {
                task: "Select all 30 seconds",
                ms: [
                  61.347958, 62.207625, 45.492875, 38.859584, 71.710666,
                  39.082959,
                ],
              },
              {
                task: "Place the cursor at 30 seconds",
                ms: [49.519375, 56.532125, 39.924166, 35.764709, 37.042916],
                attempts: 6,
              },
            ],
          },
        ],
        images: [
          {
            app: "Adobe Audition",
            src: "/store-preview/workflows/audition-desktop.webp",
            caption:
              "Audition shows the stereo waveform and selection readouts for the 30-second recording.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Adobe Audition",
        period: "2008–2026",
        sources: [
          {
            label: "Creative COW",
            counts: [0, 1, 13],
          },
          {
            label: "Hacker News",
            counts: [12, 5, 3],
          },
        ],
        takeaway:
          "Editors used **multitrack controls** to clean up speech and keep music on the beat. One musician built a vocal line by moving individual syllables, a painstaking job in an older version of Audition. Others had trouble separating voices or playing exported audio.",
        href: "adobe-audition.md",
      },
      {
        name: "Audacity",
        period: "2009–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 15],
          },
          {
            label: "Hacker News",
            counts: [18, 11, 13],
          },
        ],
        takeaway:
          "Users liked how quickly they could **record a voice clip**, trim it and filter background noise. Some found the editing modes hard to learn. Other reports describe slow drawing on high-resolution screens and crashes during export.",
        href: "audacity.md",
      },
      {
        name: "SoundCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 20],
          },
        ],
        takeaway:
          "GitHub issues overrepresent breakage and provide little evidence of recurring praise. Musicians describe **plugin problems** ranging from failed loads to silent rendered tracks, plus difficulty disabling **live monitoring** while keeping a track armed.",
        href: "soundcraft.md",
      },
    ],
  },
  autocad: {
    grid: {
      apps: ["AutoCAD", "CADCraft"],
      rows: [
        {
          name: "DWG editing",
          id: "dwg-editing",
          values: ["verified", "missing"],
          note: "The Store uses CADCraft 0.21.0 for the web. Its file picker lists DWG, but this build can’t open or save it. Ask for DXF instead.",
          sources: [
            "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5692ECA7-091D-446B-B946-BC8FF893E296.htm",
            "https://github.com/storytold/craft-libs/blob/8fa4db64a9bb943520259ea95331a303ba788f21/crates/dwg/src/lib.rs#L1690-L1720",
          ],
        },
        {
          name: "External references",
          id: "external-references",
          values: ["verified", "verified"],
          note: "CADCraft attaches, reloads, binds and unloads external drawings, and loads them when the host drawing opens. Editing a referenced drawing in place is not available, so open it separately to change it.",
          sources: [
            "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT/files/GUID-7947385D-1A5D-4474-9AB9-FD5E46ADEF53.htm",
            "https://github.com/storytold/cadcraft/blob/v0.21.0/crates/io/tests/it/xref_roundtrip.rs",
          ],
        },
        {
          name: "DXF exchange",
          id: "dxf-exchange",
          values: ["verified", "verified"],
          note: "CADCraft reads ASCII R12 files and saves DXF in versions from 2000 through 2018. It can’t read binary R12.",
          sources: [
            "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5692ECA7-091D-446B-B946-BC8FF893E296.htm",
            "https://github.com/storytold/cadcraft/blob/8c0f7658a3cadea9c9b303bd1cc80b5108328bc6/docs/file-format-parity.md#L80-L85",
          ],
        },
        {
          name: "Reusable blocks",
          id: "reusable-blocks",
          values: ["verified", "verified"],
          note: "CADCraft supports nested blocks and attributes, useful for repeating doors with individual room numbers.",
          sources: [
            "https://www.autodesk.com/products/autocad/product-details",
            "https://github.com/storytold/cadcraft#readme",
          ],
        },
        {
          name: "Dimension styles",
          id: "dimension-styles",
          values: ["verified", "verified"],
          note: "CADCraft supports DIMSTYLE settings and overrides. Compare the printed dimensions with your office standard.",
          sources: [
            "https://www.autodesk.com/products/autocad/product-details",
            "https://github.com/storytold/cadcraft#readme",
          ],
        },
        {
          name: "Paper space layouts",
          id: "paper-space-layouts",
          values: ["verified", "verified"],
          note: "Both let you place model views on sheets. CADCraft can lock each viewport’s scale.",
          sources: [
            "https://www.autodesk.com/products/autocad/product-details",
            "https://github.com/storytold/cadcraft#readme",
          ],
        },
        {
          name: "Geometric constraints",
          id: "geometric-constraints",
          values: ["verified", "verified"],
          note: "Both can keep drawing elements aligned as you change dimensions.",
          sources: [
            "https://www.autodesk.com/products/autocad/product-details",
            "https://github.com/storytold/cadcraft#readme",
          ],
        },
      ],
    },
    trial: {
      summary:
        "CADCraft saved a **closed four-vertex polyline and a circle** in the DXF. Undo removed the circle. Redo restored the original file byte for byte.",
      method:
        "December 19, 2026 · Three exports from CADCraft 0.21.0 in Chromium were identical. We checked Undo and Redo separately. We didn’t test the desktop edition or AutoCAD.",
      source: "cad/README.md",
      runs: [
        {
          app: "CADCraft",
          tasks: [
            {
              task: "Draw a rectangle and circle, then save DXF",
              ms: [5790.1, 5878.4, 5785.5],
            },
          ],
        },
      ],
      images: [
        {
          app: "CADCraft",
          src: "/store-preview/workflows/cad-drawing.webp",
          caption:
            "The rectangular outline and circle in CADCraft before saving.",
        },
      ],
    },
    feedback: [
      {
        name: "AutoCAD",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [27, 3, 10],
          },
          {
            label: "Reddit",
            counts: [0, 0, 1],
          },
        ],
        takeaway:
          "Longtime users sped up **repetitive drawings with commands and scripts**. Others struggled to learn 3D modeling or keep older licenses working. These reports span several releases, including AutoCAD LT.",
        href: "autocad.md",
      },
      {
        name: "CADCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 2],
          },
          {
            label: "Hacker News",
            counts: [0, 1, 0],
          },
          {
            label: "Reddit",
            counts: [0, 1, 2],
          },
        ],
        takeaway:
          "People liked the **speed and familiar drafting controls**. Others ran into trouble with **selection and DWG files**. One drawing lost a hatch boundary on import.",
        href: "cadcraft.md",
      },
    ],
  },
  capcut: {
    grid: {
      apps: ["CapCut", "FilmCraft"],
      rows: [
        {
          name: "H.264 MP4 export",
          id: "h264-mp4-export",
          values: ["verified", "verified"],
          note: "CapCut exports H.264 MP4. The Store build includes a fix for H.264 export. We verified three MP4 exports in a locally patched FilmCraft build. Try a short clip in your installed version.",
          sources: [
            "https://www.capcut.com/resource/how-to-compress-a-video-on-pc",
            evidenceUrl.replace(
              "/README.md",
              "/fieldwork/media/README.md#filmcraft-0211",
            ),
          ],
        },
        {
          name: "Automatic captions",
          id: "automatic-captions",
          values: ["verified", "missing"],
          note: "CapCut recognizes speech on phones, desktop and web. In the Store edition of FilmCraft, import a timed SRT file or enter captions by hand.",
          sources: [
            "https://www.capcut.com/help/how-to-recognise-subtitles",
            "https://github.com/storytold/filmcraft/blob/b2853f13f27f3bafdaf96666f9c5f121bf98f7df/docs/transcripts.md",
          ],
        },
        {
          name: "Multitrack overlays",
          id: "multitrack-overlays",
          values: ["verified", "verified"],
          note: "Both can layer a second shot over narration. FilmCraft lets you target the track where the next edit lands.",
          sources: [
            "https://www.capcut.com/resource/pc-professional-video-editor",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Motion tracking",
          id: "motion-tracking",
          values: ["verified", "partial"],
          note: "FilmCraft can track an effect mask as the subject moves. CapCut can also attach a sticker to that subject.",
          sources: [
            "https://www.capcut.com/resource/pc-professional-video-editor",
            "https://github.com/storytold/filmcraft/blob/b2853f13f27f3bafdaf96666f9c5f121bf98f7df/crates/ui-egui/src/panels/masks.rs#L936-L970",
          ],
        },
        {
          name: "Animated zooms",
          id: "animated-zooms",
          values: ["verified", "verified"],
          note: "Keyframe scale and position to zoom in on a detail. FilmCraft’s velocity graph lets you refine how quickly the zoom settles.",
          sources: [
            "https://www.capcut.com/resource/pc-professional-video-editor",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Green screen",
          id: "green-screen",
          values: ["verified", "verified"],
          note: "CapCut calls this Chroma Key. In FilmCraft, look for Ultra Key in the video effects.",
          sources: [
            "https://www.capcut.com/resource/pc-professional-video-editor",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Color grading",
          id: "color-grading",
          values: ["verified", "verified"],
          note: "CapCut offers hue, saturation and lightness adjustments. FilmCraft also has RGB curves and separate controls for each tonal range.",
          sources: [
            "https://www.capcut.com/resource/pc-professional-video-editor",
            "https://github.com/storytold/filmcraft",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We timed undo and redo on a three-second title. Six of seven offline rounds passed browser checks. Only one of those six passed the original whole-disk check. Timings include screenshot capture.",
      summary:
        "FilmCraft’s MOV **kept the corrected caption and zooms**. Both builds produced the same MOV file.",
      method:
        "December 19, 2026 · We edited a caption in a four-second FilmCraft 0.21.1 project. All three MOV files played through all 96 frames. Our local build with the fix exported three MP4s. The original web release failed all three attempts. We didn’t test the packaged Store download or transfer the project to CapCut.",
      source: "media/README.md#filmcraft-0211",
      runs: [
        {
          app: "CapCut",
          tasks: [
            {
              task: "Undo deleting a title",
              ms: [101.581, 92.054, 90.036, 109.406, 108.072, 54.117],
              attempts: 7,
            },
            {
              task: "Redo deleting a title",
              ms: [47.227, 39.325, 39.722, 47.558, 47.436, 38.771],
              attempts: 7,
            },
          ],
        },
        {
          app: "FilmCraft",
          tasks: [
            {
              task: "Undo deleting a title",
              ms: [48.418, 44.351, 44.482, 46.161, 47.604, 46.201],
              attempts: 7,
            },
            {
              task: "Redo deleting a title",
              ms: [81.597, 59.314, 46.435, 43.182, 48.834, 46.064],
              attempts: 7,
            },
            {
              task: "Export a captioned MOV",
              ms: [2725.491834, 2719.8655409999997, 4249.717916],
            },
          ],
        },
      ],
      images: [
        {
          app: "FilmCraft",
          src: "/store-preview/workflows/media-filmcraft.webp",
          caption:
            "FilmCraft shows the edited caption beneath the highlighted Mint button.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["CapCut", "FilmCraft"] },
        metric: "Moving through a vertical video",
        summary:
          "Both Mac editors showed the correct frame in about 40 ms. Their medians were within 4 ms on both shortcuts.",
        scope:
          "We checked the frame number in the picture because CapCut’s timeline clock advanced before the picture during setup. These results cover two shortcuts in an open clip. They do not measure playback or export.",
        method:
          "December 21, 2026 · M4 Max · CapCut 10.0.0 (10.0.0.4893) and FilmCraft 0.21.1 for Mac. We started on frame 179 of the same six-second clip and pressed Left Arrow or Home. Four of ten pairs per shortcut passed the memory checks.",
        source: "media/portrait-timeline.md",
        runs: [
          {
            app: "CapCut",
            tasks: [
              {
                task: "Step back one frame",
                ms: [40.443417, 41.523458, 35.236208, 56.850833],
                attempts: 10,
              },
              {
                task: "Jump to the first frame",
                ms: [43.179833, 42.868875, 41.849334, 49.523875],
                attempts: 10,
              },
            ],
          },
          {
            app: "FilmCraft",
            tasks: [
              {
                task: "Step back one frame",
                ms: [37.572583, 40.0365, 44.085792, 35.413125],
                attempts: 10,
              },
              {
                task: "Jump to the first frame",
                ms: [38.545916, 41.198334, 36.074208, 42.3045],
                attempts: 10,
              },
            ],
          },
        ],
        images: [
          {
            app: "CapCut",
            src: "/store-preview/workflows/capcut-desktop.webp",
            caption:
              "CapCut for Mac shows the number 002 in the vertical video during setup, with the clip on the timeline below.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "CapCut",
        period: "2020–2026",
        sources: [
          { label: "App Store", counts: [3, 44, 12] },
          { label: "Reddit", counts: [10, 9, 22] },
          { label: "Hacker News", counts: [5, 1, 0] },
        ],
        takeaway:
          "Editors liked **automatic captions and quick cuts** for short videos. Some reported hitting a **paywall at export** when they wanted to remove the watermark.",
        href: "capcut.md",
      },
      filmCraftFeedback,
    ],
  },
  chatgpt: {
    grid: {
      apps: ["ChatGPT", "Open WebUI"],
      rows: [
        {
          name: "Model choice",
          id: "model-choice",
          values: ["verified", "verified"],
          note: "ChatGPT offers a managed model selection. Open WebUI can connect to an Ollama server running on your computer.",
          sources: [
            "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
            "https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/starting-with-ollama/",
          ],
        },
        {
          name: "Chat history transfer",
          id: "chat-history-transfer",
          values: ["verified", "verified"],
          note: "Export your ChatGPT data, then import conversations.json into Open WebUI. Edited messages and regenerated replies become branches.",
          sources: [
            "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
            "https://docs.openwebui.com/features/chat/files-import-export/",
          ],
        },
        {
          name: "Web search",
          id: "web-search",
          values: ["verified", "verified"],
          note: "ChatGPT can search and cite sources in a reply. An Open WebUI administrator first needs to configure a search provider.",
          sources: [
            "https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt",
            "https://docs.openwebui.com/features/web-search/",
          ],
        },
        {
          name: "Project context",
          id: "project-context",
          values: ["verified", "verified"],
          note: "ChatGPT projects group files, chats and instructions. Open WebUI folders can also set a default model and system prompt.",
          sources: [
            "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
            "https://docs.openwebui.com/features/folders/",
          ],
        },
        {
          name: "Reusable documents",
          id: "reusable-documents",
          values: ["verified", "verified"],
          note: "ChatGPT keeps reference files in a project. Open WebUI lets you attach a knowledge base to a chat or model. The Store edition doesn’t include document search. Searching by meaning requires a separate embedding service.",
          sources: [
            "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
            "https://docs.openwebui.com/features/knowledge/knowledge-bases/",
          ],
        },
        {
          name: "Python analysis",
          id: "python-analysis",
          values: ["verified", "verified"],
          note: "ChatGPT can run Python against uploaded data. Open WebUI defaults to in-browser Python with a fixed set of packages.",
          sources: [
            "https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt",
            "https://docs.openwebui.com/features/chat/code-execution/",
          ],
        },
        {
          name: "Voice conversations",
          id: "voice-conversations",
          values: ["verified", "verified"],
          note: "ChatGPT lets you switch between speaking and typing. Open WebUI’s standard voice mode transcribes speech and reads replies aloud.",
          sources: [
            "https://help.openai.com/en/articles/20001274-chatgpt-voice",
            "https://docs.openwebui.com/features/voice/voice-mode/",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["ChatGPT", "Open WebUI"] },
      metric: "Typing and undoing an unsent message",
      summary:
        "The words appeared in a median of 54 ms in ChatGPT and 33 ms in Open WebUI. Undo took 34 ms and 19 ms respectively.",
      scope:
        "We measured only how soon the text changed on screen. We sent no messages and timed no model replies.",
      method:
        "December 21, 2026 · M2 Pro · ChatGPT for Mac 26.1212.42035 in Temporary Chat and Store Open WebUI 0.14.0 running locally in Chrome Canary. We typed “harbor map” into an empty field and separately undid the whole edit. We checked the displayed text and the accessibility value. We kept six pairs per task and excluded three typing pairs for disk or paging activity.",
      source: "dev/chat-editing.md",
      runs: [
        {
          app: "ChatGPT",
          tasks: [
            {
              task: "Type “harbor map”",
              ms: [
                53.748959, 59.375125, 39.759083, 43.358958, 55.217708,
                56.291792,
              ],
              attempts: 9,
            },
            {
              task: "Undo the draft",
              ms: [
                36.285166, 29.753334, 29.819083, 38.632125, 31.918541,
                38.219042,
              ],
              attempts: 6,
            },
          ],
        },
        {
          app: "Open WebUI",
          tasks: [
            {
              task: "Type “harbor map”",
              ms: [
                22.735625, 33.947542, 33.104834, 37.457125, 32.583917,
                33.181166,
              ],
              attempts: 9,
            },
            {
              task: "Undo the draft",
              ms: [
                19.803542, 39.852208, 17.727666, 19.162042, 35.047458,
                14.082542,
              ],
              attempts: 6,
            },
          ],
        },
      ],
      images: [
        {
          app: "Open WebUI",
          src: "/store-preview/workflows/dev-18785.webp",
          caption:
            "An earlier restore check in standalone Open WebUI 0.14.3. A script supplied these three replies. We used the Store edition for the typing test.",
        },
      ],
    },
    feedback: [
      {
        name: "ChatGPT",
        period: "2023–2026",
        sources: [{ label: "Hacker News", counts: [20, 11, 23] }],
        takeaway:
          "Several people used ChatGPT to plan trips, outline fiction or study papers. Some built working software in Canvas, while others had to correct invented functions or syntax errors. Long conversations could slow down, and people had trouble finding old chats in a crowded sidebar.",
        href: "chatgpt.md",
      },
      {
        name: "Open WebUI",
        period: "2024–2026",
        sources: [{ label: "Hacker News", counts: [23, 15, 17] }],
        takeaway:
          "People used Open WebUI to share a home server with family, give teams access to several models and switch providers mid-conversation. Some connected to Ollama with a single command. Others struggled with large downloads, model settings or unreliable integrations.",
        href: "open-webui.md",
      },
    ],
  },
  "claude-code": {
    grid: {
      apps: ["Claude Code", "OpenCode"],
      rows: [
        {
          name: "Model choice",
          id: "model-choice",
          values: ["verified", "verified"],
          note: "Claude Code offers Claude model aliases such as Sonnet. OpenCode also connects to other providers, including a local Ollama server.",
          sources: [
            "https://code.claude.com/docs/en/model-config",
            "https://opencode.ai/docs/providers/",
          ],
        },
        {
          name: "Project instructions",
          id: "project-instructions",
          values: ["verified", "partial"],
          note: "OpenCode reads CLAUDE.md only when the same directory has no AGENTS.md. Check which file wins before switching.",
          sources: [
            "https://code.claude.com/docs/en/memory",
            "https://opencode.ai/docs/instructions/",
          ],
        },
        {
          name: "Tool permissions",
          id: "tool-permissions",
          values: ["verified", "verified"],
          note: "Recreate your allow and deny rules in OpenCode. Its V2 configuration uses the last matching rule.",
          sources: [
            "https://code.claude.com/docs/en/permissions",
            "https://opencode.ai/docs/permissions/",
          ],
        },
        {
          name: "Undo file edits",
          id: "undo-file-edits",
          values: ["verified", "verified"],
          note: "Claude checkpoints exclude changes made by shell commands. OpenCode stages a rollback with /undo and lets you cancel it with /redo.",
          sources: [
            "https://code.claude.com/docs/en/checkpointing",
            "https://opencode.ai/docs/snapshots/",
          ],
        },
        {
          name: "Custom subagents",
          id: "custom-subagents",
          values: ["verified", "verified"],
          note: "Both let you restrict a reviewer’s tools. In OpenCode, a subagent can have its own model and rules denying edits.",
          sources: [
            "https://code.claude.com/docs/en/sub-agents",
            "https://opencode.ai/docs/agents/",
          ],
        },
        {
          name: "Reusable skills",
          id: "reusable-skills",
          values: ["verified", "verified"],
          note: "Both use SKILL.md. OpenCode looks for project skills under .opencode/skills, while Claude Code lets you call a skill by slash command.",
          sources: [
            "https://code.claude.com/docs/en/skills",
            "https://opencode.ai/docs/skills/",
          ],
        },
        {
          name: "MCP connections",
          id: "mcp-connections",
          values: ["verified", "verified"],
          note: "Both support local processes and remote servers. Check the remote server’s authentication settings when moving it.",
          sources: [
            "https://code.claude.com/docs/en/mcp",
            "https://opencode.ai/docs/mcp-servers/",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "cli", apps: ["Claude Code", "OpenCode"] },
      scope:
        "We timed the command-line tools from launch to exit. Both received the same prompts and followed scripted tool calls. No AI model ran. These results don’t measure the OpenCode web app in the Store.",
      metric: "Scripted CLI speed",
      summary:
        "Both clients **returned the right release tag and applied the same one-line fix** in every measured round. OpenCode made one extra request for a title on each run. We couldn’t isolate how much time it added.",
      method:
        "December 20, 2026 · M4 Max · Claude Code 2.1.353 in bare mode and OpenCode 1.19.6. Six pairs per task after warmup, alternating which client ran first. We timed each fresh process from launch to exit. File checks ran afterward. The clients used different local protocols and startup paths. This test cannot predict the speed or quality of a model’s answers.",
      source: "dev/README.md",
      runs: [
        {
          app: "Claude Code",
          tasks: [
            {
              task: "Find a version number in a file",
              ms: [89.036, 86.977, 85.683, 89.384, 86.766, 96.058],
            },
            {
              task: "Fix a free shipping rule",
              ms: [118.283, 92.205, 108.227, 96.517, 93.505, 94.42],
            },
          ],
        },
        {
          app: "OpenCode",
          tasks: [
            {
              task: "Find a version number in a file",
              ms: [1167.507, 1023.047, 1098.671, 1034.083, 1098.987, 1064.013],
            },
            {
              task: "Fix a free shipping rule",
              ms: [1076.889, 1158.188, 1201.99, 1251.588, 1185.717, 1221.777],
            },
          ],
        },
      ],
      images: [
        {
          app: "Claude Code",
          src: "/store-preview/workflows/claude-code-shipping.webp",
          caption:
            "Claude Code printed DONE in bare mode. A separate diff shows the one-line fix to the free shipping calculation.",
        },
        {
          app: "OpenCode",
          src: "/store-preview/workflows/opencode-shipping.webp",
          caption:
            "OpenCode showed the same fix inline. Both clients applied a change supplied by a script.",
        },
        {
          app: "Claude Code",
          src: "/store-preview/workflows/claude-plugin.webp",
          caption:
            "A recorded terminal session shows Claude Code validating a local plugin and listing its skill and agent.",
        },
      ],
    },
    feedback: [
      {
        name: "Claude Code",
        period: "2025–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [26, 8, 23],
          },
        ],
        takeaway:
          "Developers used **memory and hooks** to resume long projects. Others reported missed instructions, usage limits or unexpected charges.",
        href: "claude-code.md",
      },
      {
        name: "OpenCode",
        period: "2025–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [20, 10, 22],
          },
        ],
        takeaway:
          "Users liked **switching providers** in the terminal. Others reported stalled tool calls, high memory use or trouble adapting to version 2.",
        href: "opencode.md",
      },
    ],
  },
  conductor: {
    grid: {
      apps: ["Conductor", "T3 Code"],
      rows: [
        {
          name: "Parallel worktrees",
          id: "parallel-worktrees",
          values: ["verified", "verified"],
          note: "Conductor gives each workspace a branch and working tree. In T3 Code, choose a separate worktree for each thread that needs one.",
          sources: [
            "https://www.conductor.build/docs/concepts/git-worktrees",
            "https://github.com/pingdotgg/t3code",
          ],
        },
        {
          name: "Coding agents",
          id: "coding-agents",
          values: ["verified", "verified"],
          note: "Conductor bundles Claude Code and Codex. T3 Code uses agents you have already set up on your machine.",
          sources: [
            "https://www.conductor.build/docs/reference/harnesses",
            "https://github.com/pingdotgg/t3code",
          ],
        },
        {
          name: "Runs with laptop closed",
          id: "runs-with-laptop-closed",
          values: ["verified", "partial"],
          note: "Conductor Cloud keeps running after you close your laptop. T3 Code needs an awake host, which can be a separate server.",
          sources: [
            "https://www.conductor.build/docs/cloud",
            "https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md",
          ],
        },
        {
          name: "Diff review",
          id: "diff-review",
          values: ["verified", "verified"],
          note: "Both show the diff before you commit. Conductor also lets you send inline comments back to the agent.",
          sources: [
            "https://www.conductor.build/docs/reference/diff-viewer",
            "https://github.com/pingdotgg/t3code",
          ],
        },
        {
          name: "Pull requests",
          id: "pull-requests",
          values: ["verified", "verified"],
          note: "T3 Code can commit, push and open a PR in one action. Conductor can also help draft the description and respond to review comments.",
          sources: [
            "https://www.conductor.build/docs/concepts/workflow",
            "https://github.com/pingdotgg/t3code",
          ],
        },
        {
          name: "Built-in terminal",
          id: "built-in-terminal",
          values: ["verified", "verified"],
          note: "Conductor can launch an agent preset in a new terminal tab. T3 Code keeps terminal output across reconnects.",
          sources: [
            "https://www.conductor.build/docs/reference/big-terminal-mode",
            "https://github.com/pingdotgg/t3code/blob/main/docs/user/terminal.md",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["T3 Code"] },
      metric: "Running a script in T3 Code",
      summary:
        "We ran a script in an open terminal before connecting an agent. It correctly totaled two paid orders at **$34.50** and skipped a void order. Conductor couldn’t open its database without a default keychain in our isolated profile.",
      method:
        "December 19, 2026 · M4 Max, macOS 27.2 · T3 Code Beta 0.1.15 and Conductor 0.107.0. We checked the terminal output in three runs without a project or model. The isolated setup can affect startup. We retained all three times in field notes. The original event logs are unavailable. Background load was uncontrolled. The timer ran from Enter to detecting the correct result on disk, with checks every 20 ms. This includes starting Node.",
      source: "dev/README.md#individual-local-timings-on-december-19",
      runs: [
        {
          app: "T3 Code",
          tasks: [{ task: "Run a local terminal script", ms: [128, 128, 128] }],
        },
      ],
      images: [
        {
          app: "T3 Code",
          src: "/store-preview/workflows/dev-t3-workspace.webp",
          caption:
            "T3 Code’s terminal shows the two paid orders totaling $34.50 beneath an empty chat.",
        },
      ],
    },
    feedback: [
      {
        name: "Conductor",
        period: "2025–2026",
        sources: [
          { label: "Hacker News", counts: [22, 7, 11] },
          { label: "Personal blog", counts: [3, 1, 1] },
          { label: "Substack", counts: [0, 1, 0] },
        ],
        takeaway:
          "Developers used Conductor to give each agent its own worktree and copy local settings into each workspace. Some had trouble with Docker ports or with changes that spanned several repositories.",
        href: "conductor.md",
      },
      {
        name: "T3 Code",
        period: "2026",
        sources: [
          { label: "Hacker News", counts: [26, 4, 5] },
          { label: "Personal blog", counts: [5, 3, 0] },
          { label: "note.com", counts: [0, 1, 0] },
        ],
        takeaway:
          "Developers liked switching providers mid-conversation and snoozing threads to keep track of parallel work. Some missed desktop features or found the layout too rigid.",
        href: "t3-code.md",
      },
    ],
  },
  cursor: {
    grid: {
      apps: ["Cursor", "Zed"],
      rows: [
        {
          name: "Edit predictions",
          id: "edit-predictions",
          values: ["verified", "verified"],
          note: "Cursor Tab anticipates your next edit. Zed lets you choose the provider behind its single-line and multiline suggestions.",
          sources: [
            "https://cursor.com/tab",
            "https://zed.dev/docs/ai/edit-prediction",
          ],
        },
        {
          name: "Parallel agents",
          id: "parallel-agents",
          values: ["verified", "verified"],
          note: "Cursor can isolate agents in worktrees or on remote machines. Zed lets you give concurrent threads their own Git worktrees.",
          sources: [
            "https://cursor.com/changelog/2-0",
            "https://zed.dev/docs/ai/parallel-agents",
          ],
        },
        {
          name: "Change review",
          id: "change-review",
          values: ["verified", "verified"],
          note: "Cursor opens a diff from chat. Zed lets you accept a single change and reject the rest.",
          sources: [
            "https://cursor.com/changelog/0-49",
            "https://zed.dev/docs/ai/agent-panel",
          ],
        },
        {
          name: "Project rules",
          id: "project-rules",
          values: ["verified", "verified"],
          note: "Cursor can attach rules by file pattern. Zed reads the first matching instructions file, including legacy .cursorrules.",
          sources: [
            "https://cursor.com/changelog/0-49",
            "https://zed.dev/docs/ai/instructions",
          ],
        },
        {
          name: "Terminal commands",
          id: "terminal-commands",
          values: ["verified", "verified"],
          note: "Cursor documents sandboxed agent commands on macOS. In Zed, enable agent sandboxing to restrict the terminal tool.",
          sources: [
            "https://cursor.com/changelog/2-0",
            "https://zed.dev/docs/ai/tools",
          ],
        },
        {
          name: "Reusable skills",
          id: "reusable-skills",
          values: ["verified", "verified"],
          note: "Both read SKILL.md files. Zed lets you invoke a skill directly from the message editor.",
          sources: [
            "https://cursor.com/changelog/2-4",
            "https://zed.dev/docs/ai/skills",
          ],
        },
        {
          name: "MCP tools",
          id: "mcp-tools",
          values: ["verified", "verified"],
          note: "Cursor can pass images through MCP. Zed accepts both local server commands and remote server URLs.",
          sources: [
            "https://cursor.com/changelog/0-49",
            "https://zed.dev/docs/ai/mcp",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["Cursor", "Zed"] },
      metric: "Offline file navigation",
      unranked: true,
      scope:
        "We jumped between the first and last lines of a 20,002-line JavaScript file on a Mac. Cursor reached the last line first in all six pairs. The return trip was closer. Different window sizes and editor settings keep these results out of the speed grade.",
      summary:
        "We timed each shortcut until the target line appeared in a window capture and checked it again at least 300 ms later. Six of 20 pairs passed our checks for disk activity, memory paging and CPU load.",
      method:
        "December 20, 2026 · M2 Pro · Cursor 3.13.13 and Zed 0.174.6. Both ran offline in a macOS sandbox. Cursor ran without extensions, updates or its inner Chromium sandbox. Zed had no language servers. The windows measured 1,280 × 800 and 1,024 × 701 points respectively. Capture time is included. We did not test completions or AI edits.",
      source: "dev/README.md#offline-file-navigation",
      runs: [
        {
          app: "Cursor",
          tasks: [
            {
              task: "Jump to the last line",
              ms: [
                44.68925, 46.828959, 48.667667, 43.046, 40.040334, 51.738833,
              ],
              attempts: 20,
            },
            {
              task: "Return to the first line",
              ms: [
                53.698208, 54.317792, 53.321167, 56.93775, 42.426375, 46.218958,
              ],
              attempts: 20,
            },
          ],
        },
        {
          app: "Zed",
          tasks: [
            {
              task: "Jump to the last line",
              ms: [
                52.110833, 61.3225, 80.007084, 56.351916, 86.548833, 79.236458,
              ],
              attempts: 20,
            },
            {
              task: "Return to the first line",
              ms: [
                60.334125, 52.374167, 54.152083, 121.977541, 53.288208,
                127.642667,
              ],
              attempts: 20,
            },
          ],
        },
      ],
      images: [
        {
          app: "Zed",
          src: "/store-preview/workflows/dev-zed.webp",
          caption:
            "In a separate launch check, Zed 1.33.0 opened the order calculation at line eight in restricted mode.",
        },
      ],
    },
    feedback: [
      {
        name: "Cursor",
        period: "2024–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [11, 17, 19],
          },
        ],
        takeaway:
          "Developers liked **switching models by task**. Some kept Cursor just for Tab completions. Others found billing hard to predict or missed familiar VS Code workflows after updates.",
        href: "cursor.md",
      },
      dedicatedFeedback("Zed"),
    ],
  },
  datagrip: {
    grid: {
      apps: ["DataGrip", "DBeaver"],
      rows: [
        {
          name: "Compare and sync rows",
          id: "compare-and-sync-rows",
          values: ["verified", "partial"],
          note: "DataGrip can copy differences between tables. DBeaver’s Data Compare requires Enterprise or Ultimate.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/compare-data.html",
            "https://dbeaver.com/docs/dbeaver/Data-compare/",
          ],
        },
        {
          name: "SQL completion",
          id: "sql-completion",
          values: ["verified", "verified"],
          note: "Both suggest schema objects. Check that the active schema is the same before comparing suggestions.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/auto-completing-code.html",
            "https://dbeaver.com/docs/dbeaver/SQL-Assist-and-Auto-Complete/",
          ],
        },
        {
          name: "Edit table rows",
          id: "edit-table-rows",
          values: ["verified", "verified"],
          note: "Both let you stage grid edits and inspect the SQL before saving changes.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
            "https://dbeaver.com/docs/dbeaver/Data-Viewing-and-Editing/",
          ],
        },
        {
          name: "Manual transactions",
          id: "manual-transactions",
          values: ["verified", "verified"],
          note: "Check the commit mode on each connection. Saving a grid edit can still leave a transaction open.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
            "https://dbeaver.com/docs/dbeaver/Auto-and-Manual-Commit-Modes/",
          ],
        },
        {
          name: "Execution plans",
          id: "execution-plans",
          values: ["verified", "verified"],
          note: "Both can show how a query runs. The connected database determines which plan details you get.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/query-execution-plan.html",
            "https://dbeaver.com/docs/dbeaver/Query-Execution-Plan/",
          ],
        },
        {
          name: "Schema diagrams",
          id: "schema-diagrams",
          values: ["verified", "verified"],
          note: "For a large schema, start with the tables involved in one query and expand their relationships.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/creating-diagrams.html",
            "https://dbeaver.com/docs/dbeaver/ER-Diagrams/",
          ],
        },
        {
          name: "CSV export",
          id: "csv-export",
          values: ["verified", "verified"],
          note: "DataGrip uses data extractors. In DBeaver, choose CSV in the data transfer wizard.",
          sources: [
            "https://www.jetbrains.com/help/datagrip/export-data.html",
            "https://dbeaver.com/docs/dbeaver/Data-export/",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "desktop", apps: ["DataGrip", "DBeaver"] },
      metric: "Running two local SQLite queries",
      scope:
        "DBeaver displayed the complete result first in all 12 matched pairs. Both apps returned the same 20 rows in the same order for each query.",
      summary:
        "We grouped 100,000 orders by region, then looked up the 20 largest purchases. We timed each query from Command-Return until two consecutive captures showed the expected grid. The measurements include the SQLite driver, drawing the rows and capturing the screen.",
      method:
        "December 21, 2026 · M4 Max · macOS 27.2 · DataGrip 2026.3.2 with SQLite JDBC 3.51.1.0 and DBeaver Community 26.3.0 with SQLite JDBC 3.55.0.0. Each app used an identical local database with temporary storage in memory. After warmup we alternated which app went first. We excluded two pairs for uneven CPU load and discarded an earlier series with an unstable toolbar. The separate CSV study used a different Mac and clock.",
      source: "sql/datagrip.md",
      runs: [
        {
          app: "DataGrip",
          tasks: [
            {
              task: "Group orders by region",
              attempts: 6,
              ms: [
                411.561375, 412.244875, 404.681541, 398.662917, 404.415875,
                402.799375,
              ],
            },
            {
              task: "Show the 20 largest purchases",
              attempts: 8,
              ms: [
                390.740542, 398.709125, 387.405291, 383.75375, 393.045416,
                390.351667,
              ],
            },
          ],
        },
        {
          app: "DBeaver",
          tasks: [
            {
              task: "Group orders by region",
              attempts: 6,
              ms: [
                148.288958, 153.158708, 143.031458, 142.133083, 128.649708,
                146.861917,
              ],
            },
            {
              task: "Show the 20 largest purchases",
              attempts: 8,
              ms: [
                116.908, 112.557167, 107.549208, 113.668, 112.819416,
                111.667042,
              ],
            },
          ],
        },
      ],
      images: [],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["DataGrip", "DBeaver"] },
        metric: "Saving a CSV in DataGrip and DBeaver",
        scope:
          "We timed three saves per app, from sending the final click to the file’s modification time. Both apps had already run the query. This single task carries no performance grade.",
        summary:
          "DataGrip and DBeaver exported **all 20 regional totals correctly** from 100,000 orders. DBeaver quoted the CSV headers, which matters for scripts that compare raw files.",
        method:
          "December 19, 2026 · M5 · macOS 27.2 · DataGrip 2026.3.2 and DBeaver Community 26.3.0. Each app saved one warm-up file first. Background load varied.",
        source: "sql/README.md#separate-csv-export-study",
        runs: [
          {
            app: "DataGrip",
            tasks: [
              {
                task: "Save a 20-row CSV after confirmation",
                ms: [148.578, 133.23, 140.593],
              },
            ],
          },
          {
            app: "DBeaver",
            tasks: [
              {
                task: "Save a 20-row CSV after confirmation",
                ms: [166.485603, 196.85274, 166.867921],
              },
            ],
          },
        ],
        images: [
          {
            app: "DataGrip",
            src: "/store-preview/workflows/sql-dg-after.webp",
            caption:
              "DataGrip shows the 20 regions after export. Each has 5,000 orders.",
          },
          {
            app: "DBeaver",
            src: "/store-preview/workflows/sql-db-after.webp",
            caption:
              "DBeaver groups 100,000 orders by region. Each row shows the order count and sales in cents.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "DataGrip",
        period: "2022–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [17, 11, 15],
          },
        ],
        takeaway:
          "Developers valued **SQL completion** for writing queries and quoting column names. Some reported slow startup or had to restart after sleep or an SSH connection failure.",
        href: "datagrip.md",
      },
      {
        name: "DBeaver",
        period: "2015–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [26, 9, 13],
          },
        ],
        takeaway:
          "People used **one free client across databases** to inspect tables, map relationships and query local files. Some SQLite users had to refresh connections to see changes.",
        href: "dbeaver.md",
      },
    ],
  },
  "dbdiagram-io": {
    grid: {
      apps: ["dbdiagram.io", "drawDB"],
      rows: [
        {
          name: "DBML editing",
          id: "dbml-editing",
          values: ["verified", "partial"],
          note: "dbdiagram.io updates the diagram as you type DBML. drawDB supports DBML import and export around a visual editor.",
          sources: [
            "https://docs.dbdiagram.io/basic-editing-experience/",
            "https://www.drawdb.app/",
          ],
        },
        {
          name: "SQL import",
          id: "sql-import",
          values: ["verified", "verified"],
          note: "Both can start from an existing SQL schema. Check the imported keys before editing relationships.",
          sources: [
            "https://dbdiagram.io/pricing",
            "https://github.com/drawdb-io/drawdb",
          ],
        },
        {
          name: "SQL generation",
          id: "sql-generation",
          values: ["verified", "verified"],
          note: "Both generate SQL. In our SQLite test, drawDB kept the foreign key but dropped the two declared VARCHAR lengths.",
          sources: [
            "https://docs.dbdiagram.io/basic-editing-experience/",
            "https://www.drawdb.app/",
          ],
        },
        {
          name: "Live editing",
          id: "live-editing",
          values: ["partial", "missing"],
          note: "dbdiagram.io requires a paid host for coediting. The Store edition of drawDB saves diagrams locally. Live collaboration requires a separate hosted workspace.",
          sources: [
            "https://docs.dbdiagram.io/collaborations/",
            "https://www.drawdb.app/docs/",
          ],
        },
        {
          name: "Version history",
          id: "version-history",
          values: ["partial", "missing"],
          note: "dbdiagram.io includes history on Pro. The Store edition of drawDB has no hosted version history. Export a copy before a major change.",
          sources: [
            "https://docs.dbdiagram.io/version-history/",
            "https://www.drawdb.app/docs/",
          ],
        },
        {
          name: "Image export",
          id: "image-export",
          values: ["verified", "verified"],
          note: "dbdiagram.io lists SVG, PDF and PNG. drawDB supports image export alongside editable schema files.",
          sources: ["https://dbdiagram.io/pricing", "https://www.drawdb.app/"],
        },
      ],
    },
    trial: {
      timing: { kind: "web-first", apps: ["dbdiagram.io", "drawDB"] },
      summary:
        "drawDB **imported the PostgreSQL file sooner in all six pairs**. Both editors took about 0.56 seconds to expand the diagram from two tables to five.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. We alternated which editor went first across six pairs. Import included file selection and each editor’s confirmation step. We then pasted the same expanded DBML. Timers ended after the expected diagram appeared plus two animation frames. The earlier December 19 tasks used different inputs and are shown separately.",
      scope:
        "We ran six pairs in the hosted web editors on the same Mac. Import includes validation and confirmation. Both drew the expanded schema in about 0.56 seconds. The difference was smaller than our 10 ms polling interval. We didn’t time the installed Store package.",
      source: "db/README.md#matched-schema-workflows",
      runs: [
        {
          app: "dbdiagram.io",
          tasks: [
            {
              task: "Import a two-table PostgreSQL file",
              ms: [1319.47, 1653.3, 1393.42, 1300.93, 1354.28, 1301.71],
            },
            {
              task: "Expand the diagram to five tables",
              ms: [557.56, 554.8, 555.47, 554.55, 555.7, 550.24],
            },
            {
              task: "Paste a DBML schema",
              ms: [528, 530, 525],
            },
          ],
        },
        {
          app: "drawDB",
          tasks: [
            {
              task: "Import a two-table PostgreSQL file",
              ms: [139.95, 137.79, 139.46, 137.67, 136.71, 131.21],
            },
            {
              task: "Expand the diagram to five tables",
              ms: [551.91, 568.91, 549.94, 566.44, 558.76, 552.42],
            },
            {
              task: "Import a PostgreSQL schema",
              ms: [114, 138, 135],
            },
          ],
        },
      ],
      images: [
        {
          app: "dbdiagram.io",
          src: "/store-preview/workflows/db-dbdiagram.webp",
          caption:
            "In dbdiagram.io, the last line of DBML connects each book to its author.",
        },
        {
          app: "drawDB",
          src: "/store-preview/workflows/db-drawdb.webp",
          caption:
            "The diagram shows VARCHAR(100) and VARCHAR(200). Both became plain VARCHAR in all four SQLite exports.",
        },
      ],
    },
    feedback: [
      {
        name: "dbdiagram.io",
        period: "2018–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [6, 0, 3],
          },
          {
            label: "dbdiagram Community",
            counts: [1, 1, 12],
          },
        ],
        takeaway:
          "Developers liked **sketching schemas in DBML** and revising them in team meetings. Several people in the support forum had to rearrange tables after losing a saved layout.",
        href: "dbdiagram-io.md",
      },
      drawDBFeedback,
    ],
  },
  dropbox: {
    grid: {
      apps: ["Dropbox", "Syncthing"],
      rows: [
        {
          name: "Hosted file storage",
          id: "hosted-file-storage",
          values: ["verified", "missing"],
          note: "Dropbox keeps a copy online. Syncthing exchanges files when devices are online together, so staggered schedules may need an always-on peer.",
          sources: [
            "https://help.dropbox.com/sync/sync-overview",
            "https://docs.syncthing.net/users/faq.html",
          ],
        },
        {
          name: "Client download links",
          id: "client-download-links",
          values: ["verified", "missing"],
          note: "Syncthing shares folders between paired devices, not public download links for clients. Use a hosting service such as Dropbox when someone needs a link.",
          sources: [
            "https://help.dropbox.com/share/share-outside-dropbox",
            "https://github.com/syncthing/syncthing/blob/v2.2.0/README.md",
          ],
        },
        {
          name: "Previous versions",
          id: "previous-versions",
          values: ["verified", "partial"],
          note: "Dropbox keeps history by plan. Syncthing archives incoming changes only when you enable versioning for that folder on the receiving device.",
          sources: [
            "https://help.dropbox.com/delete-restore/version-history-overview",
            "https://docs.syncthing.net/users/versioning.html",
          ],
        },
        {
          name: "Official iPhone app",
          id: "official-iphone-app",
          values: ["verified", "missing"],
          note: "Dropbox supports offline access on iPhone. Syncthing directs iOS users to third-party clients.",
          sources: [
            "https://help.dropbox.com/sync/access-files-offline",
            "https://docs.syncthing.net/users/faq.html",
          ],
        },
        {
          name: "Folder exclusions",
          id: "folder-exclusions",
          values: ["verified", "verified"],
          note: "Dropbox lets you deselect folders on each computer. Syncthing uses local ignore patterns for files and folders.",
          sources: [
            "https://help.dropbox.com/sync/selective-sync-overview",
            "https://docs.syncthing.net/users/ignoring.html",
          ],
        },
        {
          name: "Offline files",
          id: "offline-files",
          values: ["verified", "verified"],
          note: "Mark Dropbox files available offline before travel. Syncthing keeps synced copies on your own devices.",
          sources: [
            "https://help.dropbox.com/sync/access-files-offline",
            "https://docs.syncthing.net/users/faq.html",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["Syncthing"] },
      metric: "Syncing two folders on one Mac with Syncthing",
      summary:
        "All **24 file changes** reached the second folder. Most took about 2.3 seconds, though one deletion took 6.5 seconds. No files crossed the internet.",
      method:
        "December 19, 2026 · M2 Pro · Syncthing 2.2.0. We timed each file change until the second local peer reflected it, including automation and validation. We ran three rounds with each of two fresh pairs, checked every 25 ms and left background load uncontrolled. We didn’t time Dropbox.",
      source:
        "files/README.md#how-quickly-does-a-second-folder-reflect-my-change",
      runs: [
        {
          app: "Syncthing",
          tasks: [
            {
              task: "Create a file",
              ms: [2282.726, 2280.852, 2290.367, 2335.794, 2293.032, 2312.043],
            },
            {
              task: "Edit the contents",
              ms: [2277.46, 2292.348, 2295.794, 2295.078, 2302.591, 2289.156],
            },
            {
              task: "Rename the file",
              ms: [2266.433, 2306.212, 2289.483, 2312.016, 2278.158, 2307.839],
            },
            {
              task: "Delete the file",
              ms: [2299.182, 6501.039, 2287.881, 2267.271, 2275.453, 2285.078],
            },
          ],
        },
      ],
      images: [
        {
          app: "Syncthing",
          src: "/store-preview/workflows/files-syncthing.webp",
          caption:
            "Syncthing marks the shared Survey records folder as up to date on our local test device.",
        },
      ],
    },
    feedback: [
      {
        name: "Dropbox",
        period: "2009–2026",
        sources: [
          { label: "Hacker News", counts: [77, 33, 52] },
          { label: "MacRumors Forums", counts: [1, 0, 1] },
          { label: "DEV Community", counts: [0, 1, 0] },
        ],
        takeaway:
          "People repeatedly praised **low-maintenance sync**, especially for password databases shared across computers and phones. Others encountered **conflicting copies** or left over storage and device limits. Some wanted more control over encryption.",
        href: "dropbox.md",
      },
      {
        name: "Syncthing",
        period: "2014–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [41, 11, 5],
          },
        ],
        takeaway:
          "Users described years of dependable **password database and Markdown sync** across devices. Others had to resolve **conflicting edits** by hand, particularly with Obsidian or Git. Some kept a server online so devices could sync at different times.",
        href: "syncthing.md",
      },
    ],
  },
  excel: {
    grid: {
      apps: ["Microsoft Excel", "GridCraft", "Univer Sheets"],
      rows: [
        {
          name: "XLSX files",
          id: "xlsx-files",
          values: ["verified", "verified", "missing"],
          note: "GridCraft opens and saves XLSX files. The Store edition of Univer Sheets does neither.",
          sources: [
            "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
            "https://github.com/storytold/gridcraft#readme",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Run VBA macros",
          id: "vba-macros",
          values: ["verified", "missing", "missing"],
          note: "Neither alternative runs VBA. GridCraft opens XLSM files, but Save As in the Store downloads an XLSX copy without the VBA project. Keep the original in Excel.",
          sources: [
            "https://support.microsoft.com/en-us/excel/run-a-macro-in-excel",
            "https://github.com/storytold/gridcraft/blob/fc9fd456b70041e7beced6d295085b83349c3ea3/crates/ui-egui/src/app/commands.rs#L461-L478",
            "https://univer.ai/compare/",
          ],
        },
        {
          name: "Live coauthoring",
          id: "live-coauthoring",
          values: ["verified", "missing", "missing"],
          note: "GridCraft lacks live editing with teammates. This Univer edition edits on your Mac alone, and live coauthoring needs Univer's separate collaboration server.",
          sources: [
            "https://support.microsoft.com/en-us/excel/co-author-a-workbook",
            "https://github.com/storytold/gridcraft/blob/main/docs/gaps.md",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Cell formulas",
          id: "cell-formulas",
          values: ["verified", "verified", "verified"],
          note: "All three calculate cell formulas. GridCraft also documents dynamic arrays that spill into nearby cells.",
          sources: [
            "https://support.microsoft.com/en-us/excel/overview-of-formulas-in-excel-for-the-web",
            "https://github.com/storytold/gridcraft#readme",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Linked charts",
          id: "linked-charts",
          values: ["verified", "verified", "missing"],
          note: "GridCraft can plot a budget from its cells. Univer charts are paid Pro packages, so this Store edition has no linked charts. Plot the budget in Excel or GridCraft.",
          sources: [
            "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
            "https://github.com/storytold/gridcraft#readme",
            "https://docs.univer.ai/guides/sheets/features/charts",
          ],
        },
        {
          name: "Sorting and filtering",
          id: "sorting-and-filtering",
          values: ["verified", "verified", "verified"],
          note: "All three can narrow a transaction list and sort the remaining rows by amount.",
          sources: [
            "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
            "https://github.com/storytold/gridcraft#readme",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
      ],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["Microsoft Excel", "Univer Sheets"],
        },
        metric: "Selecting cells in Excel and Univer Sheets",
        scope:
          "The selection reached A28 in a median of **149.15 ms in Excel for Mac** and **39.28 ms in Univer Sheets**. Both apps selected all 30 cells in the second task. These times include animation and screen capture. We didn’t test GridCraft in this comparison.",
        summary:
          "We checked the highlighted cells against reference images twice in a row and again after a pause. All six pairs per task passed. These two selection tasks carry no performance grade.",
        method:
          "December 21, 2026 · On an M4 Max we loaded the same 186 cells in Excel for Mac 16.118 and the Store build of Univer Sheets 1.6.3 in Chrome. We alternated which app went first. Timing started when we pressed Enter after typing A28 or Command-Shift-Down from A2 and stopped at the second matching screenshot.",
        source: "office/excel-univer.md",
        runs: excelUniver,
        images: [],
      },
    ],
    trial: {
      local: localOffice.excel,
      scope:
        "The web test timed two keyboard selections in an open sheet. Four rounds per task passed. Capturing the selection took two screenshots in GridCraft and one in the other viewers.",
      summary:
        "Excel and GridCraft **kept all eight formulas** in the saved workbook. Changing one seasonal count by ten raised the annual total from 478 to 488.",
      method:
        "December 20, 2026 · We changed cell C6 from 148 to 158 in Excel for Mac 16.118 and GridCraft 0.20.0 in a browser. We checked five saved copies per editor. In a separate web test we could verify only four of seven Excel downloads. GridCraft missed digits when we typed too quickly and still showed unsaved changes after download. The Store edition of Univer Sheets can recalculate formulas but can’t save XLSX files.",
      source: "office/README.md#local-saves-and-exports",
      runs: [
        {
          app: "Univer Sheets",
          tasks: [
            {
              task: "Move from D10 to E10",
              ms: [
                41.45, 41.64337499999965, 30.653125000000728,
                37.354458000001614,
              ],
              attempts: 19,
            },
            {
              task: "Extend the selection to E11",
              ms: [34.17, 26.78, 36.49674999999843, 33.38508400000137],
              attempts: 10,
            },
          ],
        },

        {
          app: "Microsoft Excel",
          tasks: [
            {
              task: "Move from D10 to E10",
              ms: [
                17.96, 21.06379200000083, 5.7320829999989655, 5.622209000001021,
              ],
              attempts: 19,
            },
            {
              task: "Extend the selection to E11",
              ms: [16.95, 17.97, 11.650916999999026, 31.253834000002826],
              attempts: 10,
            },

            {
              task: "Change C6 and download a workbook copy",
              attempts: 7,
              ms: [1918, 1809, 2907, 1938],
            },
            {
              task: "Paste, fill and verify all 54 cells",
              attempts: 6,
              ms: [4138, 4152, 4136, 4167],
            },
          ],
        },
        {
          app: "GridCraft",
          tasks: [
            {
              task: "Move from D10 to E10",
              ms: [
                198.05, 202.34304200000042, 198.96849999999904,
                197.2196249999979,
              ],
              attempts: 19,
            },
            {
              task: "Extend the selection to E11",
              ms: [255.41, 262.08, 256.91958399999567, 256.78620900000533],
              attempts: 10,
            },

            {
              task: "Change one cell and save an XLSX",
              attempts: 4,
              ms: [795, 794, 795, 820],
            },
            ...sharedOffice.grid,
          ],
        },
        {
          app: "Univer Sheets Core",
          tasks: [
            {
              task: "Paste the table and fill eight totals",
              attempts: 4,
              ms: [758, 755, 802, 827],
            },
            {
              task: "Paste 24 rows",
              ms: [66.1, 65.2, 69.4, 60.9, 62.9, 64.9],
              attempts: 6,
            },
            {
              task: "Edit and recalculate 24 rows",
              ms: [71.5, 65.5, 74.9, 61.4, 63.0, 63.6],
              attempts: 6,
            },
            {
              task: "Paste 960 rows",
              ms: [118.8, 118.5, 121.0, 121.9, 123.1, 119.7],
              attempts: 6,
            },
            {
              task: "Edit and recalculate 960 rows",
              ms: [70.2, 70.9, 72.7, 65.5, 68.9, 67.8],
              attempts: 6,
            },
            ...sharedOffice.univer,
          ],
        },
      ],
      images: [
        {
          app: "Microsoft Excel",
          src: "/store-preview/interfaces/local-excel.webp",
          caption:
            "Excel for Mac · Excel and GridCraft both show 158 in C6 and a recalculated annual total of 488.",
        },
        {
          app: "GridCraft",
          src: "/store-preview/interfaces/local-gridcraft.webp",
          caption:
            "GridCraft in Chrome · Excel and GridCraft both show 158 in C6 and a recalculated annual total of 488.",
        },
        {
          app: "Excel for the web",
          src: "/store-preview/workflows/office-excel.webp",
          caption:
            "Excel shows the original survey after filling the annual totals down to Inlet. Its four counts add up to 344.",
        },
        {
          app: "GridCraft",
          src: "/store-preview/workflows/office-gridcraft.webp",
          caption:
            "Changing the estuary’s summer count from 148 to 158 raised its annual total to 488.",
        },
        {
          app: "Univer Sheets",
          src: "/store-preview/workflows/office-univer.webp",
          caption:
            "The original counts in Univer Sheets Core add up to 2,631 across the eight stations.",
        },
      ],
    },
    feedback: [
      {
        name: "Microsoft Excel",
        period: "2012–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [24, 10, 16],
          },
          {
            label: "App Store",
            counts: [10, 4, 41],
          },
          {
            label: "Super User",
            counts: [0, 4, 37],
          },
        ],
        takeaway:
          "Users rely on **automatic recalculation** to check models and on VBA to automate work. Mac reviewers describe sign-in loops that block saving. **Super User** questions skew toward problems, including unexpected results after sorting or refreshing data.",
        href: "microsoft-excel.md",
      },
      {
        name: "GridCraft",
        period: "2026",
        sources: [
          { label: "GitHub", counts: [0, 0, 47] },
          { label: "Reddit", counts: [5, 5, 17] },
          { label: "Hacker News", counts: [2, 2, 0] },
        ],
        takeaway:
          "Users like the quick startup and familiar controls for everyday spreadsheets. People working with bank statements and tax forms ran into problems with dates and decimal commas. Others saw column widths change when opening Excel files.",
        href: "gridcraft.md",
      },
      {
        name: "Univer Sheets",
        period: "2024–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 39],
          },
          {
            label: "Hacker News",
            counts: [0, 1, 0],
          },
        ],
        takeaway:
          "One developer built a **SQL spreadsheet** but needed substantial setup code. Almost all reports are upstream GitHub issues, which skew toward failures. Users describe **formulas pointing to the wrong rows** after sorting and results falling out of sync after inserting columns.",
        href: "univer-sheets.md",
      },
    ],
  },
  figma: {
    trial: {
      timing: { kind: "diagnostic", apps: ["Figma", "OpenPencil"] },
      metric: "Moving a rectangle and undoing the move",
      scope:
        "Both editors showed the correct coordinates in all six rounds of each task. The median gaps were smaller than one frame at 60 Hz. We left speed ungraded.",
      summary:
        "We moved a 100 × 100 rectangle ten units to the right with Shift-Right. In a separate test we pressed Command-Z to undo the move. We checked both position fields after each shortcut.",
      method:
        "December 21, 2026 · M4 Max · Figma 126.13.7 for Mac and the Store build of OpenPencil 0.19.0-beta.1 in Chrome 159.0.8154.108. We alternated the starting editor after warmup. Times include key dispatch and screen capture until the position fields matched in two consecutive frames. We did not time FigCraft.",
      source: "visual/position.md",
      runs: [
        {
          app: "Figma",
          tasks: [
            {
              task: "Move the rectangle 10 units right",
              ms: [
                50.982958, 43.296125, 55.510917, 60.303667, 63.232166,
                52.237041,
              ],
            },
            {
              task: "Undo the move",
              ms: [
                49.179333, 45.149583, 52.534333, 69.14475, 62.133, 71.844917,
              ],
            },
          ],
        },
        {
          app: "OpenPencil",
          tasks: [
            {
              task: "Move the rectangle 10 units right",
              ms: [
                51.669667, 46.265459, 41.293083, 58.768833, 85.378417, 76.85,
              ],
            },
            {
              task: "Undo the move",
              ms: [
                44.98, 52.590584, 264.672167, 47.818541, 61.783541, 36.796916,
              ],
            },
          ],
        },
      ],
      images: [],
    },
  },
  "final-cut-pro": {
    grid: {
      apps: ["Final Cut Pro", "FilmCraft"],
      rows: [
        {
          name: "FCPXML exchange",
          id: "fcpxml-exchange",
          values: ["verified", "partial"],
          note: "FilmCraft reads and writes FCPXML 1.9 through 1.11. Send a separate caption file and keep the original library for revisions.",
          sources: [
            "https://support.apple.com/guide/final-cut-pro/verdbd66ae/mac",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Connected cutaways",
          id: "connected-cutaways",
          values: ["verified", "partial"],
          note: "Final Cut attaches a cutaway to the primary storyline. FilmCraft imports connected clips into lanes. We haven’t verified that moving the underlying shot also moves the cutaway.",
          sources: [
            "https://support.apple.com/guide/final-cut-pro/ver7a77ef9e/mac",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Automatic captions",
          id: "automatic-captions",
          values: ["verified", "missing"],
          note: "Final Cut can caption spoken dialogue. Generate captions in Final Cut first and import the SRT file into FilmCraft. The Store edition can’t transcribe speech.",
          sources: [
            "https://www.apple.com/final-cut-pro/",
            "https://github.com/storytold/filmcraft/blob/b2853f13f27f3bafdaf96666f9c5f121bf98f7df/docs/transcripts.md",
          ],
        },
        {
          name: "Multicam editing",
          id: "multicam-editing",
          values: ["verified", "verified"],
          note: "Both can align camera angles by timecode. FilmCraft also lets you switch angles with the number keys during playback.",
          sources: [
            "https://support.apple.com/guide/final-cut-pro/ver23c764f1/mac",
            "https://github.com/storytold/filmcraft/blob/main/crates/engine/src/multicam.rs",
          ],
        },
        {
          name: "Ripple trimming",
          id: "ripple-trimming",
          values: ["verified", "verified"],
          note: "A ripple trim moves the following material with the cut. Watch the other tracks when trimming a layered interview in FilmCraft.",
          sources: [
            "https://support.apple.com/guide/final-cut-pro/ver1632d3c8/mac",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "SRT import",
          id: "srt-import",
          values: ["verified", "verified"],
          note: "Both can bring in a timed subtitle file. FilmCraft can also split or merge the cues in its Text panel.",
          sources: [
            "https://support.apple.com/guide/final-cut-pro/ver4185ef95a/mac",
            "https://github.com/storytold/filmcraft/blob/main/docs/captions.md",
          ],
        },
        {
          name: "Effect keyframes",
          id: "effect-keyframes",
          values: ["verified", "verified"],
          note: "Final Cut exposes keyframes in the Video Animation editor. FilmCraft puts them next to each parameter in Effect Controls.",
          sources: [
            "https://support.apple.com/guide/final-cut-pro/ver8e3f20ea/mac",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Color correction",
          id: "color-correction",
          values: ["verified", "verified"],
          note: "Final Cut offers automatic light and color balance. FilmCraft gives you separate wheels for shadows, midtones and highlights.",
          sources: [
            "https://www.apple.com/final-cut-pro/",
            "https://github.com/storytold/filmcraft",
          ],
        },
      ],
    },
    trial: {
      summary:
        "FilmCraft’s **MOV preserved the zooms after a caption edit**. We haven’t checked whether the timeline reopens correctly in Final Cut Pro.",
      method:
        "December 19, 2026 · We changed a caption in a four-second FilmCraft 0.21.1 project. All three MOV exports matched byte for byte and played at 24 frames per second. The Store build includes a fix for H.264 export. Our local build with the fix exported three MP4s. The original web release failed all three attempts. We didn’t test the packaged Store download.",
      source: "media/README.md#filmcraft-0211",
      runs: [
        {
          app: "FilmCraft",
          tasks: [
            {
              task: "Export a captioned MOV",
              ms: [2725.491834, 2719.8655409999997, 4249.717916],
            },
          ],
        },
      ],
      images: [
        {
          app: "FilmCraft",
          src: "/store-preview/workflows/media-filmcraft.webp",
          caption:
            "FilmCraft shows the edited caption beneath the highlighted Mint button.",
        },
      ],
    },
    feedback: [
      {
        name: "Final Cut Pro",
        period: "2011–2026",
        sources: [
          {
            label: "Mac App Store",
            counts: [194, 197, 685],
          },
          {
            label: "Hacker News",
            counts: [21, 10, 12],
          },
        ],
        takeaway:
          "Editors liked **trimming clips with the magnetic timeline** and cleaning up speech. Some had to relink missing media or retry exports. Reports span several versions, so older problems may no longer apply.",
        href: "final-cut-pro.md",
      },
      filmCraftFeedback,
    ],
  },
  finder: {
    grid: {
      apps: ["Finder", "RustyFiles"],
      rows: [
        {
          name: "Folder tabs",
          id: "folder-tabs",
          values: ["verified", "verified"],
          note: "Both keep several folders in one window. RustyFiles also puts two folders side by side in separate panes.",
          sources: [
            "https://support.apple.com/guide/mac-help/mchlp1032/mac",
            "https://github.com/gelenmedya/rustyfiles/tree/v1.3.0#readme",
          ],
        },
        {
          name: "Smart Folders",
          id: "smart-folders",
          values: ["verified", "partial"],
          note: "Create and edit Smart Folders in Finder. RustyFiles can rerun a saved search, but it skips the network portion of a search and returns up to 50,000 results.",
          sources: [
            "https://support.apple.com/guide/mac-help/mchlp2804/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/e8df0b4388445d16aad6bc0143b88ce3465b6105/macos/Sources/RustyFiles/Finderlike.swift#L39-L76",
          ],
        },
        {
          name: "AirDrop sharing",
          id: "airdrop-sharing",
          values: ["verified", "missing"],
          note: "The Agent-Native edition of RustyFiles disables Ferry, its nearby sharing feature, and can’t use AirDrop. Use Finder to send or receive files over AirDrop.",
          sources: [
            "https://support.apple.com/guide/mac-help/mh35868/mac",
            "https://github.com/BuilderIO/agent-native/blob/main/mods/rustyfiles/README.md#launch-preferences",
          ],
        },
        {
          name: "ZIP archives",
          id: "zip-archives",
          values: ["verified", "verified"],
          note: "Finder expands the whole ZIP. RustyFiles lets you browse subfolders and copy just the files you need.",
          sources: [
            "https://support.apple.com/guide/mac-help/zip-and-unzip-files-and-folders-on-mac-mchlp2528/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/e8df0b4388445d16aad6bc0143b88ce3465b6105/macos/Sources/RustyFiles/FileListController.swift#L1308-L1335",
          ],
        },
        {
          name: "Quick Look",
          id: "quick-look",
          values: ["verified", "verified"],
          note: "Press Space to preview a file in either app. Inside a ZIP, RustyFiles makes a temporary copy for Quick Look.",
          sources: [
            "https://support.apple.com/guide/mac-help/mh14119/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/e8df0b4388445d16aad6bc0143b88ce3465b6105/macos/Sources/RustyFiles/FileListController.swift#L2646-L2671",
          ],
        },
        {
          name: "Batch rename",
          id: "batch-rename",
          values: ["verified", "verified"],
          note: "In Finder, select the photos and choose Rename → Replace Text. In RustyFiles, Bulk rename previews each new name and disables Apply when it detects a conflict.",
          sources: [
            "https://support.apple.com/guide/mac-help/rename-files-folders-and-disks-on-mac-mchlp1144/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/e8df0b4388445d16aad6bc0143b88ce3465b6105/macos/Sources/RustyFiles/BulkRename.swift#L196-L208",
          ],
        },
        {
          name: "Color tags",
          id: "color-tags",
          values: ["verified", "verified"],
          note: "RustyFiles reads and changes Finder tags on your files. It keeps its own list of tag names and colors for the menu and sidebar.",
          sources: [
            "https://support.apple.com/guide/mac-help/organize-your-files-in-the-finder-mchle9f0a1b2/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/e8df0b4388445d16aad6bc0143b88ce3465b6105/macos/Sources/RustyFiles/ContextMenus.swift#L157-L178",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "desktop", apps: ["Finder", "RustyFiles"] },
      metric: "Grouping and compressing photos on Mac",
      scope:
        "Both apps put **just the two selected photos** in a new folder or ZIP. RustyFiles finished about 30 ms sooner for the folder and 18 ms sooner for the ZIP. Both commands took less than half a second in each app.",
      summary:
        "Both ZIPs preserved the original image bytes. Finder also included two hidden Mac metadata files. Neither app changed the other two photos.",
      method:
        "December 21, 2026 · M4 Max · macOS 27.2 · Finder 27.2 and RustyFiles 1.3.0. We selected two of four small JPEGs in a fresh folder for each task. We timed from releasing the mouse on the open menu command until the files reached the new folder or the ZIP had an end record. We checked all files and archive contents separately. After warmup we alternated which app went first across four pairs per task. The times include menu dismissal and exclude finding the command, renaming the folder and waiting for the window to refresh. The screenshots show an earlier folder copy test in Finder 26.4 and RustyFiles 1.3.1.",
      source: "finder/README.md",
      runs: [
        {
          app: "Finder",
          tasks: [
            {
              task: "Group two photos in a new folder",
              ms: [381.976, 388.468, 379.913, 387.687],
            },
            {
              task: "Compress two photos into a ZIP",
              ms: [382.019, 359.812, 383.767, 365.635],
            },
          ],
        },
        {
          app: "RustyFiles",
          tasks: [
            {
              task: "Group two photos in a new folder",
              ms: [354.914, 355.112, 353.817, 356.756],
            },
            {
              task: "Compress two photos into a ZIP",
              ms: [351.315, 357.403, 357.637, 354.602],
            },
          ],
        },
      ],
      images: [
        {
          app: "RustyFiles",
          src: "/store-preview/workflows/finder-rust.webp",
          caption: "RustyFiles selects the new folder, “Sample1 - Copy”.",
        },
        {
          app: "Finder",
          src: "/store-preview/workflows/finder-finder.webp",
          caption: "Finder lists “Sample1 copy” beside the original folder.",
        },
      ],
    },
    feedback: [
      {
        name: "Finder",
        period: "2012–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [12, 3, 27],
          },
        ],
        takeaway:
          "People liked how **column view** kept the path through nested folders visible. **Return to rename** split opinion. Some used it constantly, while others pressed Return expecting a file to open. Several people found unrelated results when Finder searched beyond the current folder. One person used **Quick Look** every day. Another saw only a thumbnail until they restarted Finder. These reports span several macOS releases.",
        href: "finder.md",
      },
      {
        name: "RustyFiles",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 27],
          },
        ],
        takeaway:
          "GitHub issues overrepresent bugs and offer little evidence of recurring praise. Reports describe **slow or misleading context menus**, awkward tab navigation and **dock display problems** during recording or remote sessions.",
        href: "rustyfiles.md",
      },
    ],
  },
  gmail: {
    grid: {
      apps: ["Gmail", "Agent-Native Mail"],
      rows: [
        {
          name: "Send from Gmail",
          id: "send-from-gmail",
          values: ["verified", "verified"],
          note: "Agent-Native Mail sends through your existing Gmail account. Your address stays the same.",
          sources: [
            "https://support.google.com/mail/answer/2819488?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Combined inbox",
          id: "combined-inbox",
          values: ["verified", "verified"],
          note: "Gmail’s mobile app offers All inboxes. Agent-Native Mail combines multiple Gmail accounts in its desktop inbox.",
          sources: [
            "https://support.google.com/mail/answer/6078445?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Automatic filing",
          id: "automatic-filing",
          values: ["verified", "verified"],
          note: "Gmail filters use search criteria. Agent-Native Mail takes instructions in plain language to label or archive messages.",
          sources: [
            "https://support.google.com/mail/answer/6579?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Keyboard shortcuts",
          id: "keyboard-shortcuts",
          values: ["verified", "verified"],
          note: "J, K, E and R carry over for navigation, archiving and replies. Enable keyboard shortcuts in Gmail first.",
          sources: [
            "https://support.google.com/mail/answer/6594?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Search across accounts",
          id: "search-across-accounts",
          values: ["unknown", "verified"],
          note: "Gmail’s Multiple inboxes setting groups mail by search criteria. We couldn’t verify one web search across two accounts. Search each separately. In Agent-Native Mail, select both inboxes under Accounts and search once. If one account fails to respond, the results may be incomplete.",
          sources: [
            "https://support.google.com/mail/answer/9694882?hl=en",
            "https://github.com/BuilderIO/agent-native/blob/ba8ae9568069da3ef9a730ed445c408920cb4a9b/templates/mail/server/lib/list-inbox-emails.ts#L116-L177",
          ],
        },
        {
          name: "Thread summaries",
          id: "thread-summaries",
          values: ["verified", "verified"],
          note: "Gmail offers summaries through Gemini on eligible accounts. Agent-Native Mail can summarize the thread you have open.",
          sources: [
            "https://support.google.com/mail/answer/14355636?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Message labels",
          id: "message-labels",
          values: ["verified", "verified"],
          note: "Gmail lets you organize conversations with labels. Agent-Native Mail can apply them as part of a sorting rule.",
          sources: [
            "https://support.google.com/mail/answer/118708?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
      ],
    },
    trial: {
      summary:
        "We gave Agent-Native Mail three messages from the same sender across two simulated inboxes. It returned **two conversations** and kept the unread message with the right account. If an invitation shows only a first name, expand the header to check both addresses.",
      method:
        "December 19–20, 2026 · We tested the search action with simulated mailbox responses and checked a sample invitation in the reader separately. No live Gmail accounts were connected.",
      source: "comms/mail-search.md",
      runs: [
        {
          app: "Agent-Native Mail · reader component",
          tasks: [
            {
              task: "Expand invitation details on Dec 20",
              ms: [61.921, 62.438, 51.468, 66.116, 62.201, 61.281],
            },
            {
              task: "Reveal sender and recipient on Dec 19",
              ms: [
                71.66491700000006, 77.42620799999986, 85.82458299999962,
                51.48924999999963, 58.499665999999706,
              ],
            },
          ],
        },
      ],
      images: [
        {
          app: "Agent-Native Mail",
          src: "/store-preview/workflows/comms-mail-before.webp",
          caption:
            "The invitation shows only the sender’s first name in the isolated Mail reader.",
        },
        {
          app: "Agent-Native Mail",
          src: "/store-preview/workflows/comms-mail-after.webp",
          caption:
            "Expanding the header reveals both addresses and the time of the invitation.",
        },
      ],
    },
    feedback: [
      {
        name: "Gmail",
        period: "2007–2026",
        sources: [
          { label: "Hacker News", counts: [72, 39, 73] },
          { label: "SiteJabber", counts: [38, 33, 17] },
          { label: "SoftwareSuggest", counts: [7, 11, 0] },
          { label: "Product Hunt", counts: [2, 9, 0] },
        ],
        takeaway:
          "Users relied on **search, labels and filters** to manage large inboxes. Some rarely saw spam, while others found scams in their inbox or had to rescue legitimate messages from the spam folder.",
        href: "gmail.md",
      },
    ],
  },
  "google-calendar": {
    grid: {
      apps: ["Google Calendar", "Agent-Native Calendar"],
      rows: [
        {
          name: "Create events",
          id: "create-events",
          values: ["verified", "verified"],
          note: "Agent-Native Calendar writes events to Google Calendar, so your team can keep its existing calendars.",
          sources: [
            "https://support.google.com/calendar/answer/72143?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
          ],
        },
        {
          name: "Public booking pages",
          id: "public-booking-pages",
          values: ["verified", "verified"],
          note: "Google lets you embed a booking page on a website. Agent-Native Calendar provides a public link for each booking page.",
          sources: [
            "https://support.google.com/calendar/answer/11608416?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
          ],
        },
        {
          name: "Weekly availability",
          id: "weekly-availability",
          values: ["verified", "verified"],
          note: "Both let you set a weekly schedule. Check the time zone before sharing a link across offices.",
          sources: [
            "https://support.google.com/calendar/answer/10729749?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
          ],
        },
        {
          name: "Booking form fields",
          id: "booking-form-fields",
          values: ["verified", "verified"],
          note: "Both accept custom fields, so you can ask for a project brief when someone books.",
          sources: [
            "https://support.google.com/calendar/answer/10729749?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
          ],
        },
        {
          name: "Co-hosts",
          id: "co-hosts",
          values: ["verified", "verified"],
          note: "Agent-Native Calendar checks a required co-host’s busy times. For both sets of working hours to apply, add each other to your calendar views and save your hours. In Google, include the co-host’s calendar in conflict checks.",
          sources: [
            "https://support.google.com/calendar/answer/16287054?hl=en",
            "https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/calendar/server/lib/booking-host-availability.ts#L57-L105",
          ],
        },
        {
          name: "Working location",
          id: "working-location",
          values: ["verified", "verified"],
          note: "Both support working locations. Google limits the feature to eligible Workspace accounts.",
          sources: [
            "https://support.google.com/calendar/answer/18616218?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
          ],
        },
        {
          name: "Calendar subscriptions",
          id: "calendar-subscriptions",
          values: ["verified", "verified"],
          note: "Agent-Native Calendar shows subscribed ICS events as read-only. A subscription alone won’t block bookings. To reserve the time, mark it Busy on your connected primary Google calendar.",
          sources: [
            "https://support.google.com/calendar/answer/37100?hl=en",
            "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/templates/calendar/server/handlers/bookings.ts#L709-L906",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We compared Google’s public calendar embed with an Agent-Native Calendar month view seeded with the same nine U.S. holidays. Six pairs passed for each task.",
      metric: "Calendar navigation speed",
      summary:
        "Agent-Native Calendar found **two, four, then two** shared half-hour starts on March 8, 15 and 29, 2027. Los Angeles and London change their clocks on different Sundays.",
      method:
        "December 20, 2026 · We checked the scheduling code offline with two hosts and simulated calendars. On March 15, one meeting and ten minutes of padding on each side left one opening. We didn’t publish a booking page or test Google’s live scheduler.",
      source: "comms/meeting-times.md",
      runs: [
        {
          app: "Google Calendar",
          tasks: [
            {
              task: "Go to December and back",
              ms: [588.974, 107.188, 118.823, 108.004, 108.477, 103.742],
              attempts: 11,
            },
            {
              task: "Open and close Thanksgiving Day",
              ms: [1133.402, 1125.371, 1129.749, 1123.406, 1131.375, 1129.685],
              attempts: 9,
            },
          ],
        },
        {
          app: "Agent-Native Calendar",
          tasks: [
            {
              task: "Go to December and back",
              ms: [183.859, 171.4, 182.11, 179.091, 173.395, 186.094],
              attempts: 11,
            },
            {
              task: "Open and close Thanksgiving Day",
              ms: [193.521, 190.199, 180.424, 192.17, 198.725, 184.265],
              attempts: 9,
            },
          ],
        },
        {
          app: "Agent-Native Calendar · search component",
          tasks: [
            {
              task: "Search for design on Dec 20",
              ms: [351.61, 341.89, 348.021, 350.191, 350.744, 344.293],
            },
            {
              task: "Find the design review on Dec 19",
              ms: [
                367.0241670000005, 329.7138330000007, 334.5383329999995,
                328.98145899999963, 336.68316699999923,
              ],
            },
          ],
        },
        {
          app: "Agent-Native Calendar · week view component",
          tasks: [
            {
              task: "Open event details in the week view",
              ms: [108.107, 88.642, 87.028, 87.86, 106.658, 73.122],
            },
          ],
        },
      ],
      images: [
        {
          app: "Agent-Native Calendar",
          src: "/store-preview/workflows/comms-calendar.webp",
          caption:
            "The isolated search view shows the matching review at 9:30 a.m. on November 4.",
        },
      ],
    },
    feedback: [
      {
        name: "Google Calendar",
        period: "2007–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [25, 7, 23],
          },
        ],
        takeaway:
          "People used **shared calendars** to coordinate family schedules and meetings across time zones. Others reported unwanted invitations, delayed alerts and events that failed to sync.",
        href: "google-calendar.md",
      },
    ],
  },
  "google-chrome": {
    grid: {
      apps: ["Google Chrome", "Brave"],
      rows: [
        {
          name: "Chrome Web Store extensions",
          id: "chrome-web-store-extensions",
          values: ["verified", "verified"],
          note: "Both install desktop extensions from the Chrome Web Store. Check your essential extensions individually.",
          sources: [
            "https://support.google.com/chrome/answer/2664769?hl=en",
            "https://support.brave.app/hc/en-us/articles/360017909112-How-can-I-add-extensions-to-Brave",
          ],
        },
        {
          name: "Bookmark import",
          id: "bookmark-import",
          values: ["verified", "verified"],
          note: "Brave can bring bookmarks over from Chrome during the switch.",
          sources: [
            "https://support.google.com/chrome/answer/96816?hl=en",
            "https://support.brave.app/hc/en-us/articles/360019782291-How-do-I-import-or-export-browsing-data",
          ],
        },
        {
          name: "Device sync",
          id: "device-sync",
          values: ["verified", "verified"],
          note: "Chrome uses a Google Account. Brave pairs devices in a separate Sync chain using a code or QR scan.",
          sources: [
            "https://support.google.com/chrome/answer/165139",
            "https://support.brave.app/hc/en-us/articles/360021218111-How-do-I-set-up-Sync",
          ],
        },
        {
          name: "Default ad blocking",
          id: "default-ad-blocking",
          values: ["partial", "verified"],
          note: "Chrome filters intrusive ads on qualifying sites. Brave blocks third-party ads by default.",
          sources: [
            "https://support.google.com/chrome/answer/7632919?hl=en",
            "https://brave.com/compare/chrome-vs-brave/",
          ],
        },
        {
          name: "Open tabs across devices",
          id: "open-tabs-across-devices",
          values: ["verified", "verified"],
          note: "Both can share open tabs, but your phone and computer need to join the same browser’s sync system.",
          sources: [
            "https://support.google.com/chrome/answer/165139",
            "https://support.brave.app/hc/en-us/articles/360021218111-How-do-I-set-up-Sync",
          ],
        },
        {
          name: "Private windows",
          id: "private-windows",
          values: ["verified", "verified"],
          note: "Chrome’s Incognito and Brave’s Private Window both keep the session out of local browsing history.",
          sources: [
            "https://support.google.com/chrome/answer/95464?hl=en",
            "https://support.brave.app/hc/en-us/articles/360017840332-What-is-a-Private-Window",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "desktop", apps: ["Google Chrome", "Brave"] },
      scope:
        "On a local page with 4,000 rows, **Chrome found the record first in all eight pairs**, even when Brave ran first. Brave finished the small file download first in six of eight pairs. Neither test measures internet speed.",
      summary:
        "Chrome opened the file first in seven pairs and restored the draft first in five. Both browsers recovered every draft and form. Chrome restored the four fields first in six pairs, yet **Brave’s median was 0.61 ms lower**. Each median uses that browser’s two middle times, which can come from different pairs.",
      method:
        "December 20, 2026 · M2 Pro · Chrome 159.0.8154.108 and Brave 1.101.67 (Chromium 159.0.8154.113). The record, download and draft tests used four profile pairs with two rounds each. A separate headless test used eight fresh profile pairs and alternated browser order. We timed window.find through text selection and scrolling, excluding the Find bar and final screen paint. After navigating back, we checked every form value. All 80 checks passed. Timings include automation and validation.",
      source: "files/README.md",
      runs: [
        {
          app: "Google Chrome",
          tasks: [
            {
              task: "Open a local HTML file",
              ms: [
                59.827, 60.698, 52.179, 54.511, 46.555, 52.781, 50.409, 43.019,
              ],
            },
            {
              task: "Download a file",
              ms: [
                35.72, 26.174, 30.464, 28.832, 38.35, 22.872, 42.758, 29.618,
              ],
            },
            {
              task: "Return to the draft",
              ms: [
                46.931, 29.029, 43.626, 18.456, 35.466, 28.661, 34.426, 33.729,
              ],
            },
            {
              task: "Find text in 4,000 rows",
              ms: [
                41.178, 23.768, 36.442, 28.786, 40.413, 41.788, 37.799, 44.842,
              ],
            },
            {
              task: "Restore four form fields",
              ms: [19.657, 19.9, 29.92, 21.047, 25.744, 30.369, 26.987, 28.717],
            },
          ],
        },
        {
          app: "Brave",
          tasks: [
            {
              task: "Open a local HTML file",
              ms: [
                63.114, 51.101, 57.326, 56.769, 62.674, 62.281, 63.187, 55.467,
              ],
            },
            {
              task: "Download a file",
              ms: [31.784, 45.38, 31.719, 27.797, 25.46, 19.878, 31.118, 27.64],
            },
            {
              task: "Return to the draft",
              ms: [
                41.496, 24.041, 56.511, 21.188, 40.878, 30.084, 46.487, 21.758,
              ],
            },
            {
              task: "Find text in 4,000 rows",
              ms: [
                55.479, 62.874, 46.694, 32.516, 52.764, 52.473, 40.305, 50.765,
              ],
            },
            {
              task: "Restore four form fields",
              ms: [
                21.951, 26.574, 23.845, 25.439, 26.066, 21.101, 29.881, 39.237,
              ],
            },
          ],
        },
      ],
      images: [],
    },
    feedback: [
      {
        name: "Google Chrome",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [27, 18, 24],
          },
        ],
        takeaway:
          "Readers stayed for **site compatibility and developer tools**. Memory use, battery drain and restrictions on ad blockers drove some back to Firefox or Safari.",
        href: "google-chrome.md",
      },
      {
        name: "Brave Browser",
        period: "2017–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [37, 14, 17],
          },
        ],
        takeaway:
          "Readers praised **built-in ad blocking**, especially on YouTube. Many turned off rewards and wallet features. Some reported sync failures or broken links on mobile.",
        href: "brave-browser.md",
      },
    ],
  },
  "google-docs": {
    grid: {
      apps: ["Google Docs", "WordCraft"],
      rows: [
        {
          name: "Live coauthoring",
          id: "live-coauthoring",
          values: ["verified", "missing"],
          note: "Keep a draft in Docs while teammates are writing together. WordCraft handles separate copies.",
          sources: [
            "https://support.google.com/drive/answer/2494822?hl=en",
            "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
          ],
        },
        {
          name: "Suggested edits",
          id: "suggested-edits",
          values: ["verified", "verified"],
          note: "Use Suggesting in Docs or Track Changes in WordCraft to review edits one at a time.",
          sources: [
            "https://support.google.com/docs/answer/6033474?hl=en",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "Version history",
          id: "version-history",
          values: ["verified", "partial"],
          note: "Docs records changes by author. WordCraft offers Track Changes, Compare documents and undo/redo, so keep saved copies as your snapshots when you need to go back.",
          sources: [
            "https://support.google.com/a/users/answer/9299931?hl=en",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "Word files",
          id: "word-files",
          values: ["verified", "verified"],
          note: "Docs can download a Word copy. WordCraft reads and saves DOCX directly.",
          sources: [
            "https://support.google.com/a/users/answer/9299931?hl=en",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "Offline writing",
          id: "offline-writing",
          values: ["verified", "verified"],
          note: "Set up offline access in Docs before traveling. WordCraft runs its writing tools locally.",
          sources: [
            "https://support.google.com/drive/answer/2375012?hl=en",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "Review comments",
          id: "review-comments",
          values: ["verified", "verified"],
          note: "Docs lets you share a draft with commenters. WordCraft shows comments alongside the text.",
          sources: [
            "https://support.google.com/a/users/answer/9299931?hl=en",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "PDF export",
          id: "pdf-export",
          values: ["verified", "verified"],
          note: "Both can produce a PDF for readers who only need the finished report.",
          sources: [
            "https://support.google.com/a/users/answer/9299931?hl=en",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
      ],
    },
    trial: docsNavigation,
    feedback: [
      {
        name: "Google Docs",
        period: "2009–2026",
        sources: [{ label: "Hacker News", counts: [22, 13, 22] }],
        takeaway:
          "Writers liked reviewing a draft together, especially when an editor could suggest changes without creating another copy. Some finished in Word for citations or page layout. One team ran into broken paragraph numbering while negotiating a contract in DOCX format.",
        href: "google-docs.md",
      },
      {
        name: "WordCraft",
        period: "2026",
        sources: [
          { label: "GitHub", counts: [0, 1, 41] },
          { label: "Reddit", counts: [18, 13, 14] },
          { label: "Hacker News", counts: [5, 3, 1] },
        ],
        takeaway:
          "Writers like the quick startup and familiar controls. Some moved documents between Word and WordCraft with tables intact. Others found that comments disappeared, drawings shifted or a thesis gained a page.",
        href: "wordcraft.md",
      },
    ],
  },
  "google-photos": {
    grid: {
      apps: ["Google Photos", "Immich"],
      rows: [
        {
          name: "Automatic phone backup",
          id: "automatic-phone-backup",
          values: ["verified", "missing"],
          note: "Google Photos can back up your phone automatically. The Store library runs locally. Phone backup needs a separate Immich server.",
          sources: [
            "https://support.google.com/photos/answer/6193313?hl=en",
            "https://docs.immich.app/features/mobile-backup",
          ],
        },
        {
          name: "Partner sharing across devices",
          id: "partner-sharing",
          values: ["verified", "missing"],
          note: "Google can filter by date or person. To reach a partner on another device, use a separate Immich server.",
          sources: [
            "https://support.google.com/photos/answer/7378858?hl=en",
            "https://docs.immich.app/features/partner-sharing",
          ],
        },
        {
          name: "Face grouping",
          id: "face-grouping",
          values: ["verified", "missing"],
          note: "Google limits face grouping in some regions. The Store edition of Immich disables the machine learning service that groups faces.",
          sources: [
            "https://support.google.com/photos/answer/6128838?hl=en",
            "https://docs.immich.app/features/facial-recognition",
          ],
        },
        {
          name: "Search by description",
          id: "search-by-description",
          values: ["verified", "missing"],
          note: "Store Immich has machine learning turned off. A separate server with a search model can index photos by subject.",
          sources: [
            "https://support.google.com/photos/answer/15235862?hl=en",
            "https://docs.immich.app/features/searching",
          ],
        },
        {
          name: "Share by link",
          id: "share-by-link",
          values: ["verified", "missing"],
          note: "The Store library has no public address. Passwords and expiry dates are useful on a separate Immich server that guests can reach.",
          sources: [
            "https://support.google.com/photos/answer/6131416?hl=en",
            "https://docs.immich.app/features/sharing",
          ],
        },
        {
          name: "Locked folder",
          id: "locked-folder",
          values: ["verified", "verified"],
          note: "Google uses your device lock or account password. Immich uses a PIN. While the folder is unlocked, its photos can appear in search. Choose Lock to hide them again.",
          sources: [
            "https://support.google.com/photos/answer/10694388?hl=en",
            "https://docs.immich.app/features/locked-folder",
          ],
        },
      ],
    },
    trial: {
      metric: "Photo panning speed",
      scope:
        "We moved an already loaded image 120 pixels left and back. The viewers used different pictures and zoom levels. These times cover panning only.",
      summary:
        "The Rank sharpness mod **put the sharper photo first** in a simulated row.",
      method:
        "December 19, 2026 · In all five checks the Immich mod put the sharp photo first, the blurred copy second and the unreadable file last. It kept our original selection and restored the original order when we turned it off. We used a simulated gallery without an Immich server.",
      source: "visual/README.md#what-worked",
      runs: [
        {
          app: "Google Photos",
          tasks: [
            {
              task: "Pan left 120 pixels",
              ms: [51.2, 51.2, 51.4, 50, 50, 50.1],
              attempts: 8,
            },
            {
              task: "Pan back to center",
              ms: [48.9, 50, 50, 48.9, 50, 50],
              attempts: 8,
            },
            {
              task: "Open a wallpaper in the shared album",
              ms: [516.4, 515, 515.4, 516.4, 517.1, 514.6],
            },
            {
              task: "Show the next wallpaper",
              ms: [345.6, 347.5, 330.7, 340.6, 341.1, 342.2],
            },
          ],
        },
        {
          app: "Immich",
          tasks: [
            {
              task: "Pan left 120 pixels",
              ms: [32.8, 27.1, 29.6, 21, 20.6, 30],
              attempts: 8,
            },
            {
              task: "Pan back to center",
              ms: [26.4, 20.3, 38.7, 34.5, 23.3, 35.6],
              attempts: 8,
            },
          ],
        },
        {
          app: "Rank sharpness mod only",
          tasks: [
            {
              task: "Rank three supplied entries",
              ms: [82.5, 69.5, 50.1, 74.1, 64.4],
            },
          ],
        },
      ],
      images: [],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Google Photos", "Immich"] },
        metric: "Confirmed navigation between photos",
        scope:
          "We timed the arrow key until both the image and the active photo in the viewer matched. The picture was already visible in the previous capture. These times include the extra check and don’t measure when the picture first appeared.",
        summary:
          "Moving forward and back took **65 ms and 63 ms** with local Immich, compared with **367 ms and 362 ms** in a shared Google Photos album. Both photos were already loaded. The local and hosted setups differ, so we left speed ungraded.",
        method:
          "December 21, 2026 · Apple M2 Pro · Chromium Headless Shell 156.0.8078.4. We used the same two originals in the signed-out Google Photos web viewer and a local server running upstream Immich 3.4.3 outside the Store. We kept three of six pairs in each direction and excluded the rest for paging or disk activity.",
        source: "visual/photo-navigation.md",
        runs: [
          {
            app: "Google Photos",
            tasks: [
              {
                task: "Show the next photo",
                ms: [367.029416, 362.120458, 377.681875],
                attempts: 6,
              },
              {
                task: "Return to the previous photo",
                ms: [361.758666, 361.586542, 360.975541],
                attempts: 6,
              },
            ],
          },
          {
            app: "Immich",
            tasks: [
              {
                task: "Show the next photo",
                ms: [65.854917, 60.904459, 65.317208],
                attempts: 6,
              },
              {
                task: "Return to the previous photo",
                ms: [63.090625, 62.931541, 61.663792],
                attempts: 6,
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Google Photos",
        period: "2015–2026",
        sources: [
          { label: "Hacker News", counts: [47, 27, 52] },
          { label: "Lemmy", counts: [3, 1, 4] },
          { label: "Blog", counts: [0, 1, 1] },
          { label: "DEV Community", counts: [0, 0, 1] },
        ],
        takeaway:
          "People liked **finding old photos quickly** and sharing albums across devices. Moving a large library elsewhere was harder. Some had trouble getting original files back in the form they wanted.",
        href: "google-photos.md",
      },
      {
        name: "Immich",
        period: "2023–2026",
        sources: [
          { label: "Hacker News", counts: [99, 50, 13] },
          { label: "Blog", counts: [7, 7, 0] },
          { label: "Lemmy", counts: [13, 14, 1] },
        ],
        takeaway:
          "People liked **keeping a photo library on their own hardware** and sharing albums with family. Some struggled with large imports, syncing away from home or keeping the server running through upgrades.",
        href: "immich.md",
      },
    ],
  },
  "google-sheets": {
    grid: {
      apps: ["Google Sheets", "Univer Sheets"],
      rows: [
        {
          name: "Live coauthoring",
          id: "live-coauthoring",
          values: ["verified", "missing"],
          note: "Google Sheets supports simultaneous edits. This Univer edition edits on your Mac alone, and live coauthoring needs Univer's separate collaboration server.",
          sources: [
            "https://support.google.com/drive/answer/2494822?hl=en",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Excel files",
          id: "excel-files",
          values: ["verified", "missing"],
          note: "Sheets can edit an Excel file in Drive. The Store edition of Univer Sheets excludes Excel import and export.",
          sources: [
            "https://support.google.com/docs/answer/9331167",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Version history",
          id: "version-history",
          values: ["verified", "partial"],
          note: "Sheets shows who changed a figure and lets you restore it. Univer gives you undo history in this edition, not a list of named versions by author, so keep key snapshots as separate sheets.",
          sources: [
            "https://support.google.com/a/users/answer/9300022?hl=en",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Cell formulas",
          id: "cell-formulas",
          values: ["verified", "verified"],
          note: "Both can calculate totals from cell references. Check specialized functions before moving a model.",
          sources: [
            "https://support.google.com/docs/answer/6000292?co=GENIE.Platform%3DDesktop&hl=en",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Sorting and filtering",
          id: "sorting-and-filtering",
          values: ["verified", "verified"],
          note: "Both can filter a list. Sheets also lets you save a named filter view for later.",
          sources: [
            "https://support.google.com/docs/answer/3540681?hl=en",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
        {
          name: "Cell comments",
          id: "cell-comments",
          values: ["verified", "verified"],
          note: "Both let you annotate a figure. Sharing the discussion with teammates is a separate question.",
          sources: [
            "https://support.google.com/a/users/answer/9300022?hl=en",
            "https://agent-native.com/apps/store/univer/",
          ],
        },
      ],
    },
    trial: {
      timing: {
        kind: "web-first",
        apps: ["Google Sheets", "Univer Sheets", "Univer Sheets Core"],
      },
      metric: "Selecting cells in Google Sheets and Univer Sheets",
      scope:
        "Google Sheets moved to A28 in **13.65 ms** and the local Store build of Univer Sheets took **23.8 ms**. Selecting 30 names took about 25 ms in Google Sheets and 22 ms in Univer. These small differences cover selection only.",
      summary:
        "Both editors selected **the same 30 names in order**. In a separate formula check, Google Sheets and Univer Sheets Core produced the same eight totals.",
      method:
        "December 21, 2026 · M4 Max · Chrome 159.0.8154.113. We opened Google’s public class list in view-only mode and loaded the same 186 cells in the Store build of Univer Sheets 1.6.3 in Chrome. After warmup we alternated six pairs per task. From A1 we timed Enter after typing A28 in the name box. From A2 we timed Command-Shift-Down. We stopped after two frames with the expected address and grid focus, then checked the highlighted rows and copied text. All 24 checks passed. Separate formula tests follow. December 19, 2026 · Google Sheets in Chrome on an M4 and Univer Sheets Core 1.6.3 on an M5 Pro. Both tests started with a paste. Sheets copied 54 cells for verification, while Univer read the totals directly. Different machines, scripted delays and background load rule out comparing these formula times. We didn’t test workbook import or export. On December 20, six additional pairs in Univer Sheets 1.6.3 on an M2 Pro timed a scripted paste and a formula update until the canvas received the expected values. Totals rose by 80 on all 12 sheets. In a separate test on the shared M5 Pro, Univer ran alongside an audio editor. We verified pasted cells, formula results and undo at both table sizes.",
      source: "office/README.md",
      runs: [
        {
          app: "Google Sheets",
          tasks: [
            {
              task: "Go to cell A28",
              ms: [11.3, 13.6, 14.2, 13.3, 13.7, 18],
            },
            {
              task: "Select A2 through A31",
              ms: [26.2, 23.1, 24.2, 28, 19.9, 25.3],
            },
            {
              task: "Paste, fill eight totals and verify 54 copied cells",
              attempts: 4,
              ms: [2662, 2682, 2664, 2662],
            },
          ],
        },
        {
          app: "Univer Sheets",
          tasks: [
            { task: "Go to cell A28", ms: [32.1, 18, 23.5, 24.1, 18.6, 33.1] },
            {
              task: "Select A2 through A31",
              ms: [28.7, 28.3, 20.3, 19.3, 17.1, 24.4],
            },
          ],
        },
        {
          app: "Univer Sheets Core",
          tasks: [
            {
              task: "Paste the table and fill eight totals",
              attempts: 4,
              ms: [758, 755, 802, 827],
            },
            {
              task: "Paste 24 rows",
              ms: [66.1, 65.2, 69.4, 60.9, 62.9, 64.9],
              attempts: 6,
            },
            {
              task: "Edit and recalculate 24 rows",
              ms: [71.5, 65.5, 74.9, 61.4, 63.0, 63.6],
              attempts: 6,
            },
            {
              task: "Paste 960 rows",
              ms: [118.8, 118.5, 121.0, 121.9, 123.1, 119.7],
              attempts: 6,
            },
            {
              task: "Edit and recalculate 960 rows",
              ms: [70.2, 70.9, 72.7, 65.5, 68.9, 67.8],
              attempts: 6,
            },
            ...sharedOffice.univer,
          ],
        },
      ],
      images: [
        {
          app: "Google Sheets",
          src: "/store-preview/workflows/office-google-sheets.webp",
          caption:
            "Google Sheets shows the filled formula for Inlet. Its four seasonal counts add up to 344.",
        },
        {
          app: "Univer Sheets",
          src: "/store-preview/workflows/office-univer.webp",
          caption:
            "The original counts in Univer Sheets Core add up to 2,631 across the eight stations.",
        },
      ],
    },
    feedback: [
      {
        name: "Google Sheets",
        period: "2013–2026",
        sources: [{ label: "Hacker News", counts: [26, 6, 27] }],
        takeaway:
          "Teams used shared sheets to keep budgets current and let colleagues explore data with pivot tables. A household budget with eight tabs opened in under two seconds for one person. Others waited on formulas that pulled data from dozens of sheets or saw large CSV imports stall.",
        href: "google-sheets.md",
      },
      {
        name: "Univer Sheets",
        period: "2024–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 39],
          },
          {
            label: "Hacker News",
            counts: [0, 1, 0],
          },
        ],
        takeaway:
          "One developer built a **SQL spreadsheet** but needed substantial setup code. Almost all reports are upstream GitHub issues, which skew toward failures. Users describe **formulas pointing to the wrong rows** after sorting and results falling out of sync after inserting columns.",
        href: "univer-sheets.md",
      },
    ],
  },
  illustrator: {
    grid: {
      apps: ["Adobe Illustrator", "VectorCraft", "SVG-Edit"],
      rows: [
        {
          name: "Editable AI exchange",
          id: "editable-ai-exchange",
          values: ["verified", "partial", "missing"],
          note: "VectorCraft can recover layers and text from some .ai files. A PDF-compatible copy gives it another way to open the artwork, but you may lose editable objects. Export SVG for SVG-Edit.",
          sources: [
            "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/save-artwork-in-illustrator-ai-format.html",
            "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/engine/src/cmd/fileio/load.rs#L260-L303",
            "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
          ],
        },
        {
          name: "SVG editing",
          id: "svg-editing",
          values: ["verified", "verified", "verified"],
          note: "SVG is the common format for a logo that needs further editing in all three apps.",
          sources: [
            "https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/supported-file-formats.html",
            "https://github.com/storytold/vectorcraft#readme",
            "https://github.com/SVG-Edit/svgedit#readme",
          ],
        },
        {
          name: "PDF/X delivery",
          id: "pdf-x-delivery",
          values: ["verified", "verified", "missing"],
          note: "Illustrator and VectorCraft offer PDF/X export. Ask the printer which preset to use and have them preflight a sample. SVG-Edit embeds a flattened PNG in its PDF.",
          sources: [
            "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/pdf-x-standards-compatibility-general-options.html",
            "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/pdf/src/pdfx.rs#L155-L188",
            "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
          ],
        },
        {
          name: "Draw paths",
          id: "draw-paths",
          values: ["verified", "verified", "verified"],
          note: "Look for the Path tool in SVG-Edit if you normally start with the Pen.",
          sources: [
            "https://helpx.adobe.com/illustrator/using/tool-techniques/pen-tool.html",
            "https://github.com/storytold/vectorcraft#readme",
            "https://github.com/SVG-Edit/svgedit/blob/master/src/editor/locale/lang.en.js",
          ],
        },
        {
          name: "Gradient fills",
          id: "gradient-fills",
          values: ["verified", "verified", "verified"],
          note: "SVG-Edit offers linear and radial gradients. VectorCraft also documents gradient meshes.",
          sources: [
            "https://helpx.adobe.com/illustrator/desktop/paint-and-fill/create-and-edit-gradients/gradients-overview.html",
            "https://github.com/storytold/vectorcraft#readme",
            "https://github.com/SVG-Edit/svgedit/blob/master/src/editor/locale/lang.en.js",
          ],
        },
        {
          name: "3D rendering",
          id: "3d-rendering",
          values: ["verified", "partial", "missing"],
          note: "VectorCraft shades 3D artwork without ray tracing or Adobe Substance materials. For SVG-Edit, render the object elsewhere and import the image.",
          sources: [
            "https://helpx.adobe.com/in/illustrator/desktop/special-effects-styles/create-3d-graphics/render-3d-vector-artwork.html",
            "https://github.com/storytold/vectorcraft#readme",
            "https://github.com/SVG-Edit/svgedit/blob/e6088422840858c1d6d2c4f2e894a38facd2f570/src/editor/panels/LeftPanel.js#L204-L221",
          ],
        },
      ],
    },
    trial: {
      summary:
        "VectorCraft kept **all 12 shapes and 11 colors**. The four blue rectangles still looked rounded, but they became paths. Keep the original if you’ll need to adjust the corner radius later.",
      method:
        "December 19–20, 2026 · In Chromium, 160 of 307,200 pixels differed between the original and the VectorCraft 0.25.3 export. In SVG-Edit 7.5.0, the optional Merge shades mod reduced 11 colors to six and kept the corners editable. Undo restored all 11 colors. In a separate test, both editors preserved the bounds of all four shapes after a move.",
      source: "visual/README.md#what-worked",
      runs: [
        {
          app: "VectorCraft",
          tasks: [
            {
              task: "Import a four-shape SVG",
              ms: [241.9, 274.4, 280.9, 283, 276.2, 388.9],
            },
            {
              task: "Move one rectangle 10 pixels",
              ms: [422.2, 466.6, 459.9, 449.3, 415.1, 615.7],
            },
            {
              task: "Save the edited SVG",
              ms: [34.3, 69.6, 44.9, 67.8, 101.8, 40.4],
            },
            {
              task: "Save a 12-shape SVG",
              ms: [42.8, 34.8, 60, 51.6, 31.1],
            },
          ],
        },
        {
          app: "SVG-Edit",
          tasks: [
            {
              task: "Import a four-shape SVG",
              ms: [59.5, 55, 58, 54.8, 58.4, 57.3],
            },
            {
              task: "Move one rectangle 10 pixels",
              ms: [32.1, 33.3, 33.4, 33.3, 33.3, 33.3],
            },
            {
              task: "Save the edited SVG",
              ms: [41.6, 32.1, 29.3, 29.3, 33.9, 28.4],
            },
          ],
        },
        {
          app: "SVG-Edit with Merge shades",
          tasks: [
            {
              task: "Apply the previewed colors",
              ms: [65.6, 64.4, 60.1, 68.5, 70.6],
            },
          ],
        },
      ],
      images: [
        {
          app: "VectorCraft",
          src: "/store-preview/workflows/visual-vector-source.webp",
          caption:
            "VectorCraft opened the sample with all 12 shapes, including the background.",
        },
        {
          app: "SVG-Edit",
          src: "/store-preview/workflows/visual-svg-dialog.webp",
          caption:
            "The SVG-Edit mod grouped similar blues, greens and reds for review.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Adobe Illustrator", "SVG-Edit"] },
        metric: "Selecting and moving a square",
        scope:
          "SVG-Edit showed the selection and the move sooner in all six pairs. We tested one square in an open SVG. We left speed ungraded because this comparison covers only two of the three editors.",
        summary:
          "We clicked the square and checked that the selection handles appeared. In a separate test we pressed Shift-Right with the square selected. Both editors moved it exactly 10 units without resizing it.",
        method:
          "December 21, 2026 · M4 Max · Illustrator 2027 (31.0.1) for Mac and SVG-Edit 7.5.0 in Chrome 159. We matched the square’s size on screen at 56.5% zoom in Illustrator and 100% in SVG-Edit. After warmup we alternated which editor went first. Times include input and two consecutive screen captures showing the expected result.",
        source: "visual/square-selection.md",
        runs: [
          {
            app: "Adobe Illustrator",
            tasks: [
              {
                task: "Select the square",
                ms: [
                  52.344833, 57.13575, 52.117334, 51.816958, 53.195042, 73.394,
                ],
              },
              {
                task: "Move the square 10 units right",
                ms: [
                  58.925416, 58.978917, 50.728583, 175.735417, 48.138,
                  67.768542,
                ],
              },
            ],
          },
          {
            app: "SVG-Edit",
            tasks: [
              {
                task: "Select the square",
                ms: [
                  37.150833, 46.948792, 34.787875, 46.064208, 40.344375,
                  53.719917,
                ],
              },
              {
                task: "Move the square 10 units right",
                ms: [
                  34.820208, 37.0805, 33.682708, 37.013041, 39.188375,
                  36.747125,
                ],
              },
            ],
          },
        ],
        images: [
          {
            app: "Adobe Illustrator",
            src: "/store-preview/workflows/illustrator-selection.webp",
            caption:
              "Illustrator shows handles around the selected square. The Transform panel lists its width and height as 100 points each.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Adobe Illustrator",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [22, 5, 15],
          },
        ],
        takeaway:
          "Designers relied on **artboards and print controls** for production work. Some preferred a lighter editor for interface design or saw artwork change when converting formats.",
        href: "adobe-illustrator.md",
      },
      {
        name: "VectorCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 8],
          },
          {
            label: "Hacker News",
            counts: [2, 0, 0],
          },
        ],
        takeaway:
          "One tester praised **familiar Illustrator controls**. Another preferred VectorCraft despite faster path effects in Inkscape. Most accounts were issue reports, including problems with pasted text, curve handles and PDF exports.",
        href: "vectorcraft.md",
      },
      {
        name: "SVG-Edit",
        period: "2018–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 9],
          },
        ],
        takeaway:
          "All the accounts came from GitHub issues. **Editing paths and ungrouping imported artwork** caused problems for several people. These reports highlight what to test on your own files, without showing how common failures are.",
        href: "svg-edit.md",
      },
    ],
  },
  indesign: {
    grid: {
      apps: ["Adobe InDesign", "DesignCraft"],
      rows: [
        {
          name: "IDML exchange",
          id: "idml-exchange",
          values: ["verified", "verified"],
          note: "Both editors open and export IDML. DesignCraft keeps endnote text and numbers, but the numbers won’t update if you insert another note. Save editorial notes separately before exporting.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
            "https://github.com/storytold/designcraft/blob/d1cedf0989c950dabd1204e6e343b40510f42feb/crates/idml/src/export/story.rs#L425-L446",
          ],
        },
        {
          name: "Open INDD files",
          id: "open-indd-files",
          values: ["verified", "verified"],
          note: "DesignCraft converts INDD documents and INDT templates to IDML as it opens them. Check conversion warnings. If a file won’t open, export IDML from InDesign and try that copy.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
            "https://github.com/storytold/designcraft/blob/d1cedf0989c950dabd1204e6e343b40510f42feb/crates/engine/src/cmd/interchange.rs#L485-L558",
          ],
        },
        {
          name: "Print PDF export",
          id: "print-pdf-export",
          values: ["verified", "verified"],
          note: "If the printer asks for PDF/X-4, choose that preset in DesignCraft. Commercial Printing adds crop and bleed marks but leaves the PDF standard set to None.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/print/print-production-and-file-creation/produce-print-ready-pdf-files.html",
            "https://github.com/storytold/designcraft/blob/d1cedf0989c950dabd1204e6e343b40510f42feb/crates/ui-egui/src/dialogs.rs#L1001-L1016",
          ],
        },
        {
          name: "Threaded text",
          id: "threaded-text",
          values: ["verified", "verified"],
          note: "Both can flow one story through linked frames as the copy changes.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/add-and-manage-text/add-and-import-text/thread-text-frames.html",
            "https://github.com/storytold/designcraft#readme",
          ],
        },
        {
          name: "Parent pages",
          id: "parent-pages",
          values: ["verified", "verified"],
          note: "Put repeating page numbers on a parent page to avoid editing every spread.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/create-and-organize-pages/create-and-manage-parent-pages/about-parent-pages.html",
            "https://github.com/storytold/designcraft#readme",
          ],
        },
        {
          name: "EPUB export",
          id: "epub-export",
          values: ["verified", "verified"],
          note: "Both can produce an ebook. Check the reading order separately from the print proof.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/save-export-and-publish/export-to-epub/export-to-epub.html",
            "https://github.com/storytold/designcraft#readme",
          ],
        },
      ],
    },
    trial: {
      summary:
        "DesignCraft’s sample magazine exported as a **four-page PDF with selectable text** throughout. Compatibility with existing InDesign layouts remains unverified.",
      method:
        "December 19, 2026 · We exported the magazine from DesignCraft 0.22.0 in Chrome and checked the page count and extracted text page by page.",
      source: "visual/README.md",
      runs: [
        {
          app: "DesignCraft",
          tasks: [
            {
              task: "Export a four-page magazine",
              ms: [205.9, 157.1, 158.8, 155.8, 148.8],
            },
          ],
        },
      ],
      images: [
        {
          app: "DesignCraft",
          src: "/store-preview/workflows/visual-design-source.webp",
          caption:
            "The magazine cover in DesignCraft with column guides visible.",
        },
        {
          app: "PDF output",
          src: "/store-preview/workflows/visual-pages.webp",
          caption: "All four pages rendered from the exported PDF.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Adobe InDesign", "DesignCraft"] },
        metric: "Selecting and moving a layout frame",
        scope:
          "The medians were within 1.1 ms on both tasks. Neither editor had a clear advantage. These results cover one frame in a simple layout.",
        summary:
          "Both Mac editors opened the same nine shapes from an IDML file. We selected the center square and checked that Shift-Right moved it exactly 10 points.",
        method:
          "December 21, 2026 · M4 Max · InDesign 2027 (22.0.1.10) and DesignCraft 0.22.0 for Mac. We matched the displayed size at 56.5% and 100% zoom respectively. We kept all six selection pairs and four movement pairs after excluding two for memory paging. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "visual/desktop-frame.md",
        runs: [
          {
            app: "Adobe InDesign",
            tasks: [
              {
                task: "Select the center frame",
                ms: [
                  36.428667, 35.749709, 38.904292, 39.430917, 39.098834,
                  37.643375,
                ],
              },
              {
                task: "Move the frame 10 points right",
                ms: [36.752167, 33.690542, 38.887125, 33.563208],
                attempts: 6,
              },
            ],
          },
          {
            app: "DesignCraft",
            tasks: [
              {
                task: "Select the center frame",
                ms: [
                  37.719708, 39.169292, 36.43175, 46.171792, 35.888417,
                  37.346667,
                ],
              },
              {
                task: "Move the frame 10 points right",
                ms: [34.953167, 40.488584, 36.270459, 36.315666],
                attempts: 6,
              },
            ],
          },
        ],
        images: [
          {
            app: "Adobe InDesign",
            src: "/store-preview/workflows/indesign-desktop.webp",
            caption:
              "InDesign shows selection handles around the center square in the nine-frame IDML layout.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Adobe InDesign",
        period: "2007–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [22, 14, 7],
          },
        ],
        takeaway:
          "Designers used **linked text frames and styles** to keep formatting consistent as pages changed. Some struggled with long edits or lost work when saving.",
        href: "adobe-indesign.md",
      },
    ],
  },
  lightroom: {
    grid: {
      apps: ["Adobe Lightroom", "LightCraft"],
      rows: [
        {
          name: "Classic catalog migration",
          id: "classic-catalog-migration",
          values: ["verified", "missing"],
          note: "The Store edition of LightCraft imports photos but can’t open a Lightroom Classic catalog. The standalone desktop app can import .lrcat files.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/migrate-photos/migrate-to-lightroom-cc.html",
            "https://github.com/storytold/lightcraft/blob/84fad67b66816941bd8b35adf86f60ec5155413c/docs/lightroom-catalog-import.md#L147-L151",
          ],
        },
        {
          name: "Built-in cloud sync",
          id: "built-in-cloud-sync",
          values: ["verified", "missing"],
          note: "Lightroom syncs cloud photos across devices. LightCraft keeps its catalog locally and has no cloud service.",
          sources: [
            "https://helpx.adobe.com/lightroom/mobile/get-started/manage-cloud-storage-and-sync.html",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Camera RAW support",
          id: "camera-raw-support",
          values: ["verified", "verified"],
          note: "LightCraft includes its own decoders for formats such as CR3, NEF and RAF. Check your camera model before moving a shoot.",
          sources: [
            "https://helpx.adobe.com/camera-raw/desktop/dng-and-file-formats/camera-raw-plug-supported-cameras.html",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Compare similar shots",
          id: "compare-similar-shots",
          values: ["verified", "verified"],
          note: "LightCraft can synchronize zoom so you can check the same detail across two frames.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/organize-photos/compare-photos.html",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Ratings and flags",
          id: "ratings-and-flags",
          values: ["verified", "verified"],
          note: "Both let you mark rejects separately from star ratings during a first pass.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/organize-photos/organize-photos.html",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Local masks",
          id: "local-masks",
          values: ["verified", "verified"],
          note: "Both offer radial and linear gradients for adjusting part of a frame.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Reusable presets",
          id: "reusable-presets",
          values: ["verified", "verified"],
          note: "Save a look in LightCraft and reuse it across a shoot. The Store edition has no file picker for importing Lightroom presets.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/edit-photos/presets.html",
            "https://github.com/storytold/lightcraft/blob/84fad67b66816941bd8b35adf86f60ec5155413c/apps/lightcraft-web/src/web.rs#L297-L309",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We adjusted the same open JPEG in Lightroom web and LightCraft. A single click raised exposure by 1.00 EV in Lightroom and 0.99 EV in LightCraft. A double-click reset both to zero.",
      metric: "Exposure adjustment speed",
      summary:
        "LightCraft **kept the five-star rating** in resized JPEGs. We couldn’t recover the Pick flag, so use stars to pass selections to another editor.",
      method:
        "December 19, 2026 · We marked a 3,900 × 3,900 photo as a Pick and gave it five stars in LightCraft 0.22.0. All five 2,048 × 2,048 JPEG exports matched byte for byte. The exported XMP metadata contained the rating but no Pick field. We didn’t test how Lightroom imports those ratings.",
      source: "visual/README.md#what-worked",
      runs: [
        {
          app: "Adobe Lightroom",
          tasks: [
            {
              task: "Raise exposure one stop",
              ms: [34.01, 41.5, 36.73, 28.58, 34.46, 27.93],
              attempts: 10,
            },
            {
              task: "Reset exposure",
              ms: [33.35, 37.53, 35.05, 35.8, 35.76, 34.23],
              attempts: 10,
            },
          ],
        },
        {
          app: "LightCraft",
          tasks: [
            {
              task: "Raise exposure one stop",
              ms: [271.63, 292.38, 299.41, 288.69, 279.33, 271.63],
              attempts: 10,
            },
            {
              task: "Reset exposure",
              ms: [249.73, 284.66, 268.62, 266.96, 277.7, 252.44],
              attempts: 10,
            },
            {
              task: "Export a 2,048 px JPEG",
              ms: [716.1, 645.5, 666.7, 653.1, 738.1],
            },
          ],
        },
      ],
      images: [
        {
          app: "LightCraft",
          src: "/store-preview/workflows/visual-light-dialog.webp",
          caption:
            "The export dialog shows the resize setting and the option to remove metadata. Photo by NASA / Buzz Aldrin, Apollo 11.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Adobe Lightroom", "LightCraft"] },
        metric: "Rating and flagging a local photo",
        scope:
          "The median gaps were under 2 ms. Lightroom went first in every retained rating pair, so the small difference is inconclusive. We checked toolbar feedback only.",
        summary:
          "Both editors showed three stars and a Pick flag. The shortcuts differ for picks. Press Z in Lightroom or P in LightCraft.",
        method:
          "December 21, 2026 · M4 Max · Lightroom 10.1 and LightCraft 0.22.0 for Mac. We kept three rating pairs and five flag pairs. The filmstrip was hidden for timing. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "visual/desktop-ratings.md",
        runs: [
          {
            app: "Adobe Lightroom",
            tasks: [
              {
                task: "Rate a photo three stars",
                ms: [43.373583, 46.124875, 79.456167],
                attempts: 6,
              },
              {
                task: "Flag the photo as a pick",
                ms: [42.241417, 53.461167, 46.948917, 42.421833, 46.617208],
                attempts: 6,
              },
            ],
          },
          {
            app: "LightCraft",
            tasks: [
              {
                task: "Rate a photo three stars",
                ms: [44.330333, 38.510625, 52.565708],
                attempts: 6,
              },
              {
                task: "Flag the photo as a pick",
                ms: [58.034375, 41.381583, 295.405959, 45.352042, 45.484791],
                attempts: 6,
              },
            ],
          },
        ],
        images: [
          {
            app: "Adobe Lightroom",
            src: "/store-preview/workflows/lightroom-desktop.webp",
            caption:
              "Lightroom’s Local view shows the test JPEG with the rating stars and flags below it.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Adobe Lightroom",
        period: "2013–2026",
        sources: [
          { label: "Hacker News", counts: [25, 11, 11] },
          { label: "Reddit", counts: [2, 0, 0] },
          { label: "Mac App Store", counts: [33, 56, 111] },
          { label: "Personal blog", counts: [0, 1, 0] },
        ],
        takeaway:
          "Photographers liked **finding and editing RAW files** in one place. Some used noise reduction to rescue low-light shots. Others lost edits after a crash or struggled to move photos between local storage and the cloud. Older reports include Lightroom Classic.",
        href: "adobe-lightroom.md",
      },
      {
        name: "LightCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 1],
          },
          {
            label: "Hacker News",
            counts: [1, 2, 2],
          },
          {
            label: "Reddit",
            counts: [1, 3, 3],
          },
        ],
        takeaway:
          "In this small sample, photographers liked **familiar color controls and Lightroom presets**. Masking drew the clearest criticism, with some users unhappy about the quality of local adjustments.",
        href: "lightcraft.md",
      },
    ],
  },
  loom: {
    grid: {
      apps: ["Loom", "Agent-Native Clips"],
      rows: [
        {
          name: "Screen and webcam",
          id: "screen-and-webcam",
          values: ["verified", "verified"],
          note: "Both can put your face over a screen recording. Clips also captures audio in the same take.",
          sources: [
            "https://www.loom.com/products/desktop-screen-recorder",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/clips#features",
          ],
        },
        {
          name: "Link permissions",
          id: "link-permissions",
          values: ["verified", "verified"],
          note: "Use Share → General access to limit who can open a Clips recording. Review existing invitations before sending the link.",
          sources: [
            "https://support.atlassian.com/loom/docs/manage-the-permissions-and-privacy-of-your-videos/",
            "https://github.com/BuilderIO/agent-native/blob/ba8ae9568069da3ef9a730ed445c408920cb4a9b/templates/clips/app/components/player/share-dialog.tsx#L216-L250",
          ],
        },
        {
          name: "Trim recordings",
          id: "trim-recordings",
          values: ["verified", "verified"],
          note: "Both trim unwanted footage. Loom also documents stitching multiple clips into one walkthrough.",
          sources: [
            "https://www.loom.com/products/desktop-screen-recorder",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/clips#features",
          ],
        },
        {
          name: "Transcripts",
          id: "transcripts",
          values: ["verified", "verified"],
          note: "Loom pairs transcripts with closed captions. Clips indexes transcripts alongside meetings and voice notes.",
          sources: [
            "https://support.atlassian.com/loom/docs/loom-video-transcription-and-closed-captions",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/clips#features",
          ],
        },
        {
          name: "Automatic chapters",
          id: "automatic-chapters",
          values: ["verified", "verified"],
          note: "Both generate chapter markers for new recordings. Existing Loom chapters need separate attention during a move.",
          sources: [
            "https://www.loom.com/products/ai-screen-recorder",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/clips#features",
          ],
        },
        {
          name: "Video downloads",
          id: "video-downloads",
          values: ["verified", "verified"],
          note: "Loom downloads omit chapters and closed captions. Download the original recording file from the Clips editor to archive a clip, and check captions separately.",
          sources: [
            "https://support.atlassian.com/loom/docs/download-your-loom-video/",
            "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/app/components/editor/editor-toolbar.tsx",
          ],
        },
      ],
    },
    trial: {
      metric: "Video playback speed",
      scope:
        "Both players streamed the same one-minute video. **Loom reached the 30-second mark sooner in all six pairs.** The playback start times overlapped.",
      summary:
        "Clips kept **both captions and all four timestamps** when we supplied matching SRT and WebVTT files. When the captions overlapped, the first ended as soon as the second began.",
      method:
        "December 19–20, 2026 · Eight offline checks covered the Clips import parser with a four-second video duration. In a separate export check, all ten SRT downloads matched our five-caption file byte for byte. We supplied the text and didn’t test speech recognition.",
      source: "comms/caption-import.md",
      runs: [
        {
          app: "Loom",
          tasks: [
            {
              task: "Start playback",
              ms: [257.18, 218.3, 212.29, 229.34, 230.82, 257.75],
              attempts: 8,
            },
            {
              task: "Seek to 30 seconds",
              ms: [236.24, 173.9, 192.21, 192.24, 159.31, 158.87],
              attempts: 8,
            },
          ],
        },
        {
          app: "Agent-Native Clips",
          tasks: [
            {
              task: "Start playback",
              ms: [213.51, 229.34, 229.62, 211.83, 230.68, 212.42],
              attempts: 8,
            },
            {
              task: "Seek to 30 seconds",
              ms: [309.07, 223.13, 224.61, 198.4, 191.28, 190.16],
              attempts: 8,
            },
          ],
        },
        {
          app: "Agent-Native Clips · transcript component",
          tasks: [
            {
              task: "Download and read captions",
              ms: [
                74.66012499999943, 25.142040999999153, 26.137040999999954,
                27.952499999999418, 36.593666999999186,
              ],
            },
          ],
        },
      ],
      images: [
        {
          app: "Agent-Native Clips",
          src: "/store-preview/workflows/comms-clips.webp",
          caption:
            "The transcript panel groups lines for reading. The downloaded SRT keeps each cue separate.",
        },
      ],
    },
    feedback: [
      {
        name: "Loom",
        period: "2017–2026",
        sources: [
          { label: "Hacker News", counts: [42, 13, 14] },
          { label: "G2 via Capterra", counts: [4, 37, 0] },
          { label: "Personal blog", counts: [1, 1, 0] },
        ],
        takeaway:
          "People used **short walkthroughs** to show bugs and review code. One developer got a pull request approved hours after sharing a three-minute video. Some viewers found videos harder to skim than written notes and relied on **transcripts and chapters**. Others reported slow processing or trouble finding older clips.",
        href: "loom.md",
      },
    ],
  },
  lucidchart: {
    grid: {
      apps: ["Lucidchart", "Mermaid Live Editor", "drawDB", "Graphviz Online"],
      rows: [
        {
          name: "Flowcharts",
          id: "flowcharts",
          values: ["verified", "verified", "missing", "verified"],
          note: "Place shapes by hand in Lucidchart or describe the branches in Mermaid or Graphviz. drawDB connects fields in database tables.",
          sources: [
            "https://lucid.co/diagram/flowchart",
            "https://github.com/mermaid-js/mermaid-live-editor",
            "https://github.com/drawdb-io/drawdb/blob/a249c7fb730c2de9b5c2ce6e863f2ea7344ac372/src/components/EditorCanvas/Canvas.jsx#L839-L887",
            "https://graphviz.org/doc/info/lang.html",
          ],
        },
        {
          name: "Live coediting",
          id: "live-coediting",
          values: ["verified", "missing", "missing", "missing"],
          note: "Lucidchart supports simultaneous editing. Store drawDB users can exchange exported copies. Mermaid links and Graphviz gists also share copies.",
          sources: [
            "https://help.lucid.co/hc/en-us/articles/13893815605268-Collaborate-in-Lucid",
            "https://github.com/mermaid-js/mermaid-live-editor",
            "https://www.drawdb.app/docs/",
            "https://github.com/dreampuf/GraphvizOnline",
          ],
        },
        {
          name: "Entity relationships",
          id: "entity-relationships",
          values: ["verified", "verified", "verified", "partial"],
          note: "Mermaid has ER syntax and drawDB models keys directly. Graphviz record shapes can depict fields, but you supply the relationships yourself.",
          sources: [
            "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
            "https://mermaid.js.org/syntax/entityRelationshipDiagram.html",
            "https://www.drawdb.app/",
            "https://graphviz.org/doc/info/shapes.html",
          ],
        },
        {
          name: "Sequence diagrams",
          id: "sequence-diagrams",
          values: ["verified", "verified", "missing", "partial"],
          note: "Lucidchart and Mermaid show messages between participants. In Graphviz, draw the lifelines yourself. drawDB links tables.",
          sources: [
            "https://help.lucid.co/hc/en-us/articles/16262874090900-Create-a-sequence-diagram-with-UML-markup-in-Lucidchart",
            "https://github.com/mermaid-js/mermaid-live-editor",
            "https://github.com/drawdb-io/drawdb/blob/a249c7fb730c2de9b5c2ce6e863f2ea7344ac372/src/data/constants.js#L57-L67",
            "https://graphviz.org/doc/info/lang.html",
          ],
        },
        {
          name: "SQL generation",
          id: "sql-generation",
          values: ["verified", "missing", "verified", "missing"],
          note: "Lucidchart and drawDB generate SQL. Our drawDB export kept the foreign key but lost two VARCHAR lengths. Mermaid and Graphviz export diagrams or their source.",
          sources: [
            "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
            "https://github.com/mermaid-js/mermaid-live-editor/blob/06eddc2f2b595a3cb524a3a957c1b478a8e440c8/src/lib/components/Actions.svelte#L124-L145",
            "https://www.drawdb.app/",
            "https://github.com/dreampuf/GraphvizOnline/blob/ecaf161aade6111e60f49abf03a5442a6f6beec5/index.html#L63-L73",
          ],
        },
        {
          name: "Image export",
          id: "image-export",
          values: ["verified", "verified", "verified", "verified"],
          note: "Mermaid can save SVG and Graphviz offers PNG and SVG. Keep the editable source with any image you hand off.",
          sources: [
            "https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document",
            "https://github.com/mermaid-js/mermaid-live-editor",
            "https://www.drawdb.app/",
            "https://raw.githubusercontent.com/dreampuf/GraphvizOnline/master/index.html",
          ],
        },
      ],
    },
    trial: {
      timing: {
        kind: "web-first",
        apps: [
          "Lucidchart",
          "drawDB",
          "Mermaid Live Editor",
          "Graphviz Online",
        ],
      },
      scope:
        "Five of 12 rounds passed our checks. In each one, all four web apps returned the diagram to its starting position. The same drag moved the diagrams different distances, so only the fit command qualified. One task is too few for a speed grade.",
      metric: "Restoring a diagram to fit the window",
      summary:
        "Moving the pointer **120 pixels left** shifted the diagram 108 pixels in drawDB, 120 in Mermaid and Graphviz, and 148 to 152 in Lucidchart. The evidence table keeps those drag times separately.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. We opened a public diagram in the Lucidchart viewer and recreated its three entities and two relationships in the other editors. After a ten-step drag, we timed each fit command until movement settled. This included opening a menu in Lucidchart and drawDB. Paging and disk reads ruled out seven whole rounds, leaving uneven app order. The separate flowchart tests below measured editing. December 19, 2026 · Apple M4 Max · Chromium 159 · Three runs per web editor under heavy, uncontrolled background load. We timed source entry until the SVG contained four nodes and both branch labels. This includes editor delays and ends before we check the final picture. We used Mermaid Live Editor 13.0.0 and Graphviz Online (script fingerprint 632895d71a98). Editing in Lucidchart required sign-in. The task covered flowcharts, so we left out drawDB, a database editor.",
      source: "db/README.md#canvas-navigation",
      runs: [
        {
          app: "Lucidchart",
          tasks: [
            {
              task: "Fit the diagram back into view",
              ms: [588.84, 591.33, 593.28, 589.69, 588.77],
              attempts: 12,
            },
          ],
        },
        {
          app: "drawDB",
          tasks: [
            {
              task: "Fit the diagram back into view",
              ms: [318.24, 317.33, 301.93, 317.85, 309.81],
              attempts: 12,
            },
          ],
        },

        {
          app: "Mermaid Live Editor",
          tasks: [
            {
              task: "Fit the diagram back into view",
              ms: [64.03, 67.52, 65.36, 67.26, 57.99],
              attempts: 12,
            },

            {
              task: "Render a Mermaid flowchart",
              ms: [31, 28, 27],
            },
          ],
        },
        {
          app: "Graphviz Online",
          tasks: [
            {
              task: "Fit the diagram back into view",
              ms: [40.64, 48.17, 51.26, 49.83, 42.27],
              attempts: 12,
            },

            {
              task: "Render a DOT flowchart",
              ms: [1528, 1523, 1529],
            },
          ],
        },
      ],
      images: [
        {
          app: "Mermaid Live Editor",
          src: "/store-preview/workflows/db-mermaid.webp",
          caption:
            "Mermaid Live Editor drew the same branches from four lines of text.",
        },
        {
          app: "Graphviz Online",
          src: "/store-preview/workflows/db-graphviz.webp",
          caption:
            "Graphviz Online placed both outcomes to the right of the stock check. The DOT source sets the direction.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Lucidchart", "Graphviz Online"] },
        metric: "Finding a field and restoring the full diagram",
        scope:
          "Both apps revealed the same fields in about 0.6 seconds. Graphviz Online restored the full diagram in 187 ms versus 569 ms in Lucidchart. This separate two-app study does not determine the four-app speed grade.",
        summary:
          "We moved each diagram 835 pixels left and 240 up to reveal Schedules and its Target date. For the second task, we started with Schedule history clipped and checked that all three entities, nine attributes and two relationships came back into view.",
        method:
          "December 21, 2026 · M2 Pro · Chromium 156. We used the public Lucidchart viewer and a matching Graphviz drawing. Times include input, screen capture and checks that the image stopped changing. After warmup, six of ten pan pairs and five of 18 fit pairs passed. We dropped whole pairs when the Mac paged memory to disk.",
        source: "db/viewport.md",
        runs: [
          {
            app: "Lucidchart",
            tasks: [
              {
                task: "Reveal Schedules and Target date",
                ms: [570.985, 606.575, 587.503, 582.784, 589.913, 604.669],
                attempts: 10,
              },
              {
                task: "Fit the entire diagram",
                ms: [574.353, 569.178, 563.474, 582.176, 556.885],
                attempts: 18,
              },
            ],
          },
          {
            app: "Graphviz Online",
            tasks: [
              {
                task: "Reveal Schedules and Target date",
                ms: [578.121, 563.738, 579.104, 586.993, 578.586, 578.307],
                attempts: 10,
              },
              {
                task: "Fit the entire diagram",
                ms: [191.83, 186.675, 176.498, 179.734, 186.549],
                attempts: 18,
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Lucidchart",
        period: "2009–2025",
        sources: [
          {
            label: "Hacker News",
            counts: [28, 18, 11],
          },
        ],
        takeaway:
          "People liked **building diagrams together** with ready-made icons and flexible connectors. Some found hand drawing quicker or ran into plan limits when sharing a diagram.",
        href: "lucidchart.md",
      },
      dedicatedFeedback("Mermaid Live Editor"),
      drawDBFeedback,
      graphvizOnlineFeedback,
    ],
  },
  manus: {
    grid: {
      apps: ["Manus", "OpenClaw"],
      rows: [
        {
          name: "Runs with laptop closed",
          id: "runs-with-laptop-closed",
          values: ["verified", "partial"],
          note: "Manus offers an always-on cloud computer. The local OpenClaw edition needs your Mac awake. Running it elsewhere requires a separate gateway.",
          sources: [
            "https://manus.im/en/blog/manus-cloud-computer",
            "https://docs.openclaw.ai/gateway/remote",
          ],
        },
        {
          name: "Scheduled reports",
          id: "scheduled-reports",
          values: ["verified", "missing"],
          note: "Manus can schedule a report. Agent-Native disables scheduled jobs in its OpenClaw edition. A separately hosted OpenClaw gateway can run them.",
          sources: [
            "https://manus.im/docs/automations",
            "https://docs.openclaw.ai/automation/cron-jobs",
          ],
        },
        {
          name: "Signed-in browsing",
          id: "signed-in-browsing",
          values: ["verified", "verified"],
          note: "Manus uses a browser extension. OpenClaw can attach to your signed-in Chrome session after you approve the first connection.",
          sources: [
            "https://manus.im/docs/features/browser-operator",
            "https://docs.openclaw.ai/tools/browser/profiles",
          ],
        },
        {
          name: "Separate browser sessions",
          id: "separate-browser-sessions",
          values: ["verified", "verified"],
          note: "Manus operates a dedicated cloud browser. OpenClaw can run a managed browser separately from your personal profile.",
          sources: [
            "https://manus.im/docs/features/cloud-browser",
            "https://docs.openclaw.ai/tools/browser",
          ],
        },
        {
          name: "Parallel research",
          id: "parallel-research",
          values: ["verified", "verified"],
          note: "Manus Wide Research assigns each item to a separate agent. OpenClaw supports concurrent subagents with configurable limits.",
          sources: [
            "https://manus.im/docs/features/wide-research",
            "https://docs.openclaw.ai/tools/subagents/operations",
          ],
        },
        {
          name: "Custom MCP servers",
          id: "custom-mcp-servers",
          values: ["verified", "verified"],
          note: "Manus asks for a hosted HTTPS endpoint. OpenClaw can also launch a local server over stdio.",
          sources: [
            "https://manus.im/docs/integrations/custom-mcp",
            "https://docs.openclaw.ai/tools/mcp",
          ],
        },
        {
          name: "Reusable skills",
          id: "reusable-skills",
          values: ["verified", "verified"],
          note: "Both work with SKILL.md files. OpenClaw can check for required tools before making a skill available.",
          sources: [
            "https://manus.im/docs/features/skills",
            "https://docs.openclaw.ai/tools/skills",
          ],
        },
      ],
    },
    trial: {
      metric: "Prompt editing speed",
      scope:
        "Both editors responded in about 25–30 ms. **The medians differed by less than a millisecond** on both tasks. We didn’t send a prompt or time an AI response.",
      summary:
        "We tested the signed-out Manus prompt box and OpenClaw’s local editor with its gateway disconnected.",
      method:
        "December 20, 2026 · We pasted and deleted text in Manus web and OpenClaw Control UI 2026.12.13. Both editors displayed the expected text and restored the placeholder after deletion. We didn’t send either prompt.",
      source: "dev/README.md",
      runs: [
        {
          app: "Manus",
          tasks: [
            {
              task: "Paste a prompt",
              ms: [29.5, 27.3, 29.8, 30.1, 29.4, 30.1],
            },
            {
              task: "Clear the selected prompt",
              ms: [23.1, 26.8, 25.5, 19, 21, 31.5],
            },
          ],
        },
        {
          app: "OpenClaw",
          tasks: [
            { task: "Paste a prompt", ms: [30.2, 28.8, 30.4, 30.2, 30.4, 30] },
            {
              task: "Clear the selected prompt",
              ms: [17.7, 25.2, 23.8, 22.5, 30.9, 27.4],
            },
          ],
        },
      ],
      images: [],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["Manus", "OpenClaw"],
        },
        metric: "Editing an unsent prompt on Mac",
        summary:
          "Replacing two digits took a median of 40 ms in Manus and 43 ms in OpenClaw. Undo took 34 ms and 37 ms respectively. With only three pairs per task and less than 3 ms between medians, we couldn’t distinguish a meaningful speed difference.",
        scope:
          "We timed the prompt editors. Nothing was sent, so these results say nothing about how quickly either agent completes a request.",
        method:
          "December 21, 2026 · M4 Max · Manus Studio 2.1.11 and OpenClaw 2026.12.13 for Mac. We replaced the selected number in a table request and separately pressed Command-Z to restore it. Timing included two matching screen captures. We also checked the full text and excluded pairs affected by CPU load or memory activity.",
        source: "dev/manus-editing.md",
        images: [],
        runs: [
          {
            app: "Manus",
            tasks: [
              {
                task: "Replace 53 with 61",
                ms: [52.376167, 40.218417, 31.242834],
                attempts: 6,
              },
              {
                task: "Undo the change",
                ms: [34.458416, 28.0945, 38.376375],
                attempts: 6,
              },
            ],
          },
          {
            app: "OpenClaw",
            tasks: [
              {
                task: "Replace 53 with 61",
                ms: [42.887125, 52.977167, 36.779459],
                attempts: 6,
              },
              {
                task: "Undo the change",
                ms: [37.241625, 41.62725, 27.85625],
                attempts: 6,
              },
            ],
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Manus",
        period: "2026",
        sources: [
          {
            label: "Hacker News",
            counts: [0, 2, 1],
          },
          {
            label: "Trustpilot",
            counts: [0, 0, 17],
          },
        ],
        takeaway:
          "Two mixed reports praised **research and PDF creation**. All 17 Trustpilot reports were negative, often about **credits running out** or refunds. OpenClaw’s sample came entirely from Hacker News, so the scores reflect different audiences.",
        href: "manus.md",
      },
      {
        name: "OpenClaw",
        period: "2026",
        sources: [
          {
            label: "Hacker News",
            counts: [11, 14, 24],
          },
        ],
        takeaway:
          "Some users kept costs down with **small, focused tasks**, while others reported high token use and slow responses from local models. The scheduled updates some praised are **disabled in the Store edition**, so channel-dependent reports describe upstream OpenClaw.",
        href: "openclaw.md",
      },
    ],
  },
  midjourney: {
    grid: {
      apps: ["Midjourney", "ComfyUI"],
      rows: [
        {
          name: "Text to image",
          id: "text-to-image",
          values: ["verified", "verified"],
          note: "Midjourney starts with a prompt. In ComfyUI, the initial workflow also specifies a model and sampler.",
          sources: [
            "https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics",
            "https://docs.comfy.org/get_started/first_generation",
          ],
        },
        {
          name: "Model selection",
          id: "model-selection",
          values: ["verified", "verified"],
          note: "Midjourney offers versions of its models. ComfyUI can load different model families, including Flux and Stable Diffusion.",
          sources: [
            "https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version",
            "https://github.com/Comfy-Org/ComfyUI#readme",
          ],
        },
        {
          name: "Image guidance",
          id: "image-guidance",
          values: ["verified", "verified"],
          note: "Midjourney treats a reference as inspiration. ComfyUI can feed a source image into an editing model.",
          sources: [
            "https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images",
            "https://github.com/Comfy-Org/ComfyUI#readme",
          ],
        },
        {
          name: "Masked regeneration",
          id: "masked-regeneration",
          values: ["verified", "verified"],
          note: "Erase the area in Midjourney’s editor or supply a mask to an inpainting workflow in ComfyUI.",
          sources: [
            "https://docs.midjourney.com/hc/en-us/articles/32764383466893-Editor",
            "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
          ],
        },
        {
          name: "Seed control",
          id: "seed-control",
          values: ["verified", "verified"],
          note: "Keep the model and settings fixed when comparing prompts. A seed alone cannot recreate the whole workflow.",
          sources: [
            "https://docs.midjourney.com/hc/en-us/articles/32604356340877-Seeds",
            "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
          ],
        },
        {
          name: "Upscaling",
          id: "upscaling",
          values: ["verified", "verified"],
          note: "Midjourney offers creative upscaling. ComfyUI’s basic scale node lets you choose dimensions and a resizing method.",
          sources: [
            "https://docs.midjourney.com/hc/en-us/articles/32804058614669-Upscalers",
            "https://github.com/Comfy-Org/ComfyUI/blob/master/nodes.py",
          ],
        },
      ],
    },
    trial: {
      summary:
        "ComfyUI saved **three 960 × 540 PNGs**. Red turned cyan, green turned magenta and blue turned yellow. Every pixel matched the expected color.",
      method:
        "December 19, 2026 · M4 Max, macOS 27.2 · We used four built-in nodes in ComfyUI 0.49.0 on CPU to create, invert, resize and save solid colors. This checks pixel accuracy without an image model. We left speed ungraded because Midjourney’s terms prohibit the automated input we use for timing.",
      source: "dev/README.md",
      runs: [],
      images: [
        {
          app: "ComfyUI",
          src: "/store-preview/workflows/dev-18783.webp",
          caption:
            "The graph turns a red image cyan and resizes it before saving.",
        },
      ],
    },
    feedback: [
      {
        name: "Midjourney",
        period: "2022–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [21, 11, 12],
          },
        ],
        takeaway:
          "People liked **exploring visual ideas** and discovering looks they hadn’t planned. Getting a specific detail right, then reproducing it across several images, was a more common frustration.",
        href: "midjourney.md",
      },
      {
        name: "ComfyUI",
        period: "2023–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [23, 11, 6],
          },
        ],
        takeaway:
          "People liked **reusing a workflow** once they had the pieces connected. Getting there took patience, particularly when a model needed more graphics memory than their setup could provide.",
        href: "comfyui.md",
      },
    ],
  },
  notion: {
    grid: {
      apps: ["Notion", "AppFlowy", "StackEdit"],
      rows: [
        {
          name: "Project databases",
          id: "project-databases",
          values: ["verified", "verified", "missing"],
          note: "Notion and AppFlowy keep project records in a database. StackEdit keeps tables as Markdown inside a file.",
          sources: [
            "https://www.notion.com/help/intro-to-databases",
            "https://www.agent-native.com/apps/store/appflowy/",
            "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/data/empties/emptyContent.js#L1-L9",
          ],
        },
        {
          name: "Offline writing",
          id: "offline-writing",
          values: ["verified", "verified", "verified"],
          note: "Download the pages you need in Notion. AppFlowy can start locally without an account, and StackEdit supports offline drafts.",
          sources: [
            "https://www.notion.com/help/use-pages-offline",
            "https://www.agent-native.com/apps/store/appflowy/",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Numbered lists",
          id: "numbered-lists",
          values: ["verified", "verified", "verified"],
          note: "Notion turns shortcuts into blocks. StackEdit keeps the Markdown characters visible beside the formatted page.",
          sources: [
            "https://www.notion.com/help/keyboard-shortcuts",
            "https://github.com/AppFlowy-IO/appflowy-editor",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Shared editing",
          id: "shared-editing",
          values: ["verified", "missing", "missing"],
          note: "Notion lets you grant page access. Both Store alternatives work locally. The hosted version of StackEdit can merge synced edits, but the Store edition can’t connect to cloud services.",
          sources: [
            "https://www.notion.com/help/sharing-and-permissions",
            "https://www.agent-native.com/apps/store/appflowy/",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Markdown export",
          id: "markdown-export",
          values: ["verified", "verified", "verified"],
          note: "Notion exports pages as Markdown and databases as CSV. AppFlowy can export a single document as a Markdown ZIP. Its optional Export Markdown mod handles nested pages but leaves out attachments, chats and database contents. Export databases separately as CSV. StackEdit edits Markdown directly.",
          sources: [
            "https://www.notion.com/help/export-your-content",
            "https://github.com/AppFlowy-IO/AppFlowy/blob/8fcee27d9bd93aad4ee0191d5d8d915d6a9a4e93/frontend/appflowy_flutter/lib/plugins/shared/share/export_tab.dart#L23-L81",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Comments",
          id: "comments",
          values: ["verified", "verified", "verified"],
          note: "Notion supports comments on selected text. AppFlowy shows comments on database pages, and StackEdit stores discussions in local files. Other people won’t see them through cloud sync in the Store edition.",
          sources: [
            "https://www.notion.com/help/comments-mentions-and-reminders",
            "https://github.com/AppFlowy-IO/AppFlowy",
            "https://stackedit.io/",
          ],
        },
      ],
    },
    trial: {
      summary:
        "AppFlowy and StackEdit both **showed the final instruction** after four scrolls and returned to the title. The separate Notion test below covers text selection.",
      method:
        "December 19–20, 2026 · We read the same event plan in AppFlowy’s public viewer and a Markdown recreation in StackEdit Reader. We could not open that event plan in Notion. With StackEdit 5.15.4 we also checked Markdown rendering, a 100-paragraph paste and five undos. The Typora guide shares these checks.",
      source: "notes/README.md#reading-an-event-plan",
      runs: [
        {
          app: "AppFlowy",
          tasks: [
            {
              task: "Scroll to the final instruction",
              ms: [158.87, 180.75, 167.93, 161.42, 183.54, 182.4],
              attempts: 9,
            },
            {
              task: "Scroll back to the title",
              ms: [214.84, 201.67, 198.73, 198.95, 200.67, 198.59],
              attempts: 9,
            },
          ],
        },

        {
          app: "StackEdit",
          tasks: [
            {
              task: "Scroll to the final instruction",
              ms: [145.74, 148.59, 150.12, 134.07, 148.75, 137.64],
              attempts: 9,
            },
            {
              task: "Scroll back to the title",
              ms: [129.09, 133.28, 133.42, 130.61, 134.37, 134.82],
              attempts: 9,
            },

            {
              task: "Paste and verify 100 paragraphs",
              ms: [125.05, 128.59, 128.24, 128.3, 128.46, 127.94],
            },
            {
              task: "Undo five insertions and verify text",
              ms: [187.62, 183.46, 171.9, 176.33, 180.84, 179.84],
            },
            {
              task: "Replace welcome text and render Markdown",
              ms: [169.37, 119.8, 151.33, 140.33, 117.8],
            },
          ],
        },
      ],
      images: [
        {
          app: "StackEdit",
          src: "/store-preview/workflows/notes-stack.webp",
          caption:
            "StackEdit shows the Markdown on the left and the formatted checklist on the right while offline.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Notion", "StackEdit"] },
        metric: "Selecting text in a note",
        scope:
          "Both editors selected the exact text in all six rounds. The median times differed by less than one frame at 60 Hz on both tasks, so we left speed ungraded.",
        summary:
          "With “South” selected, we pressed Command-Shift-Right to select the rest of the line. In a separate test we started with the whole line selected and pressed Shift-Left to leave out the period.",
        method:
          "December 21, 2026 · M4 Max · Notion 7.48.0 for Mac and StackEdit 5.15.4 in Chrome 159.0.8154.108. We alternated editors after warmup and timed each shortcut until two consecutive screenshots showed the expected selection. These times include screen capture. We did not time AppFlowy.",
        source: "notes/notion-selection.md",
        runs: [
          {
            app: "Notion",
            tasks: [
              {
                task: "Select to the end of the line",
                ms: [
                  53.006375, 53.197084, 53.077542, 40.205542, 52.128166,
                  29.389791,
                ],
              },
              {
                task: "Leave out the final period",
                ms: [
                  48.479708, 42.083792, 37.091667, 53.746625, 29.4265,
                  33.412875,
                ],
              },
            ],
          },
          {
            app: "StackEdit",
            tasks: [
              {
                task: "Select to the end of the line",
                ms: [
                  40.916708, 23.945292, 47.32525, 36.878625, 50.381166,
                  45.727917,
                ],
              },
              {
                task: "Leave out the final period",
                ms: [
                  44.545916, 53.127541, 32.713917, 26.709625, 28.591167,
                  24.852833,
                ],
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Notion",
        period: "2016–2026",
        sources: [
          { label: "Hacker News", counts: [68, 93, 71] },
          { label: "SoftwareSuggest", counts: [0, 11, 0] },
          { label: "Product Hunt", counts: [1, 11, 0] },
        ],
        takeaway:
          "Users valued **flexible blocks** for collecting notes, links and project documents in one place. **Slow loading**, especially on phones, pushed some toward other apps for quick notes. Search also frustrated regular users.",
        href: "notion.md",
      },
      {
        name: "AppFlowy",
        period: "2024–2026",
        sources: [
          { label: "GitHub", counts: [1, 1, 17] },
          { label: "Hacker News", counts: [0, 1, 1] },
          { label: "AlternativeTo", counts: [1, 0, 2] },
          { label: "Personal blog", counts: [0, 1, 0] },
          { label: "Medium", counts: [0, 1, 0] },
        ],
        takeaway:
          "People who tried **self-hosting** valued control of their data and access across devices. Some struggled with disconnects or maintenance. GitHub issues account for 19 of 26 reports and include desktop launch failures and lost edits.",
        href: "appflowy.md",
      },
      {
        name: "StackEdit",
        period: "2013–2026",
        sources: [
          {
            label: "GitHub",
            counts: [1, 0, 8],
          },
          {
            label: "Hacker News",
            counts: [20, 6, 4],
          },
        ],
        takeaway:
          "Readers liked **live Markdown previews**, math support and saving work to Drive or GitHub. In one early report, following a link to a heading scrolled both the editor and the preview to that section. **Mobile editing** and sync occasionally disrupted typing. GitHub issues overrepresent bugs in this mixed sample.",
        href: "stackedit.md",
      },
    ],
  },
  omnigraffle: {
    grid: {
      apps: ["OmniGraffle", "Graphviz Online"],
      rows: [
        {
          name: "Manual placement",
          id: "manual-placement",
          values: ["verified", "partial"],
          note: "OmniGraffle lets you drag shapes into position. In Graphviz, use neato or fdp and pin nodes at coordinates in the DOT source.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/features/",
            "https://graphviz.org/docs/attrs/pin/",
          ],
        },
        {
          name: "Automatic layout",
          id: "automatic-layout",
          values: ["verified", "verified"],
          note: "Graphviz Online lets you switch from dot for a hierarchy to circo for a circular layout without rewriting the connections.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/specs/",
            "https://raw.githubusercontent.com/dreampuf/GraphvizOnline/master/index.html",
          ],
        },
        {
          name: "Grouped shapes",
          id: "grouped-shapes",
          values: ["verified", "partial"],
          note: "OmniGraffle groups objects for editing. DOT clusters tell the layout engine which nodes belong together.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/features/",
            "https://graphviz.org/doc/info/lang.html",
          ],
        },
        {
          name: "Multiple canvases",
          id: "multiple-canvases",
          values: ["verified", "missing"],
          note: "OmniGraffle keeps several canvases in one file. Graphviz Online shows one drawing at a time. Save separate DOT files for separate pages.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/features/",
            "https://github.com/dreampuf/GraphvizOnline/blob/ecaf161aade6111e60f49abf03a5442a6f6beec5/main.js#L283-L310",
          ],
        },
        {
          name: "Shape choices",
          id: "shape-choices",
          values: ["verified", "verified"],
          note: "OmniGraffle has a shape tool and reusable stencils. In DOT, set the shape attribute on a node or define a default for the graph.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/features/",
            "https://graphviz.org/doc/info/shapes.html",
          ],
        },
        {
          name: "SVG export",
          id: "svg-export",
          values: ["partial", "verified"],
          note: "OmniGraffle requires Pro for SVG export. Graphviz Online includes SVG in its format menu.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/specs/",
            "https://raw.githubusercontent.com/dreampuf/GraphvizOnline/master/index.html",
          ],
        },
        {
          name: "PNG export",
          id: "png-export",
          values: ["verified", "verified"],
          note: "Both export PNG. Keep the Graffle document or DOT text if someone will need to revise the diagram.",
          sources: [
            "https://www.omnigroup.com/omnigraffle/specs/",
            "https://raw.githubusercontent.com/dreampuf/GraphvizOnline/master/index.html",
          ],
        },
      ],
    },
    trial: {
      summary:
        "Removing one arrow changed the shortest route from **two steps to three**. The diagram had no route back from Publish to Draft.",
      method:
        "December 20, 2026 · We rendered five nodes and six arrows with Graphviz Online’s bundled Viz.js 3.17.0. We checked the optional Shortest route and Trace branch mods on the resulting SVG in a simulated page. This separate route check covered Graphviz Online only.",
      source: "db/publication.md",
      runs: [
        {
          app: "Graphviz Online",
          tasks: [
            {
              task: "Render a DOT flowchart",
              ms: [1528, 1523, 1529],
            },
          ],
        },
      ],
      images: [
        {
          app: "Graphviz Online",
          src: "/store-preview/workflows/db-graphviz.webp",
          caption:
            "Graphviz Online placed both outcomes to the right of the stock check. The DOT source sets the direction.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["OmniGraffle", "Graphviz Online"],
        },
        metric: "Zooming in and fitting a diagram",
        scope:
          "In 15 of 16 observations, the new view was already visible in the first frame we captured. The differences between the medians were too small to call a winner.",
        summary:
          "We zoomed in until the outer boxes were partly offscreen, then checked how quickly each viewer brought all seven boxes back into view.",
        method:
          "December 21, 2026 · Apple M2 Pro · OmniGraffle 7.26.1 Free Viewer for Mac and Graphviz Online (Graphviz 13.1.2) in Chrome Canary. We used the same mouse input and screen capture method for both viewers. We kept four pairs per task after excluding one zoom pair for memory paging and one fit pair for disk activity.",
        source: "db/diagram-zoom.md",
        runs: [
          {
            app: "OmniGraffle",
            tasks: [
              {
                task: "Zoom in",
                ms: [17.285459, 15.09975, 23.635417, 16.440875],
                attempts: 5,
              },
              {
                task: "Fit the entire diagram",
                ms: [28.757917, 14.786208, 17.851167, 18.247958],
                attempts: 5,
              },
            ],
          },
          {
            app: "Graphviz Online",
            tasks: [
              {
                task: "Zoom in",
                ms: [15.631625, 15.907791, 18.936042, 14.964417],
                attempts: 5,
              },
              {
                task: "Fit the entire diagram",
                ms: [16.360791, 23.741084, 22.55525, 18.789541],
                attempts: 5,
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "OmniGraffle",
        period: "2006–2025",
        sources: [
          { label: "Hacker News", counts: [23, 10, 12] },
          { label: "Blog", counts: [1, 2, 0] },
        ],
        takeaway:
          "People liked **placing objects precisely** and reusing stencils to draw wireframes quickly. Some teams struggled to edit together across platforms or stay on the same version. These Mac reports span 2006 to 2025, so older accounts may describe behavior that has since changed.",
        href: "omnigraffle.md",
      },
      graphvizOnlineFeedback,
    ],
  },
  onenote: {
    grid: {
      apps: ["Microsoft OneNote", "NoteCraft"],
      rows: [
        {
          name: "Keep edits after closing",
          id: "keep-edits-after-closing",
          values: ["verified", "missing"],
          note: "OneNote saves as you work. In standalone NoteCraft, reloading clears your pages even if the browser remembers your settings.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Notebook sync",
          id: "notebook-sync",
          values: ["verified", "missing"],
          note: "OneNote syncs notebooks across devices. The Store edition of NoteCraft has no cross-device notebook sync.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/sync-a-notebook-in-onenote",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Text beside drawings",
          id: "text-beside-drawings",
          values: ["verified", "verified"],
          note: "Both let you put notes beside a sketch. Keep the lasting copy in OneNote.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Pen sketches",
          id: "pen-sketches",
          values: ["verified", "verified"],
          note: "NoteCraft works for trying out a drawing. Capture it before refreshing or closing the tab.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Shared notebooks",
          id: "shared-notebooks",
          values: ["verified", "missing"],
          note: "OneNote lets a team return to a shared notebook on OneDrive. NoteCraft’s invitation sessions are temporary.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/share-a-local-onenote-notebook-on-onedrive",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Import OneNote sections",
          id: "section-structure",
          values: ["verified", "missing"],
          note: "The Store edition can’t import .one sections or .onepkg notebooks. Copy the text you need from OneNote instead.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
            "https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/notecraft/001-web-build.patch#L1463-L1475",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We scrolled the same 22 lines in OneNote and NoteCraft. Six of 12 rounds passed browser checks. None passed the original whole-disk check. Timings include screenshot capture.",
      summary:
        "Refreshing the NoteCraft 0.0.39 demo **erased a newly titled page**. The Store ships 0.0.34. We haven’t run that reload check in the Store version.",
      method:
        "December 19, 2026 · We created a page titled “Harbor survey” in the NoteCraft 0.0.39 demo. The title appeared in all five checks. Reloading cleared the demo.",
      source: "notes/README.md#harbor-survey",
      runs: [
        {
          app: "Microsoft OneNote",
          tasks: [
            {
              task: "Scroll to the last bullet",
              ms: [26.626, 23.188, 22.482, 24.598, 25.035, 26.38],
              attempts: 12,
            },
            {
              task: "Scroll back to the title",
              ms: [51.643, 56.859, 53.135, 50.304, 49.319, 57.379],
              attempts: 12,
            },
          ],
        },
        {
          app: "NoteCraft",
          tasks: [
            {
              task: "Scroll to the last bullet",
              ms: [369.385, 354.311, 359.776, 356.762, 351.362, 364.689],
              attempts: 12,
            },
            {
              task: "Scroll back to the title",
              ms: [100.849, 139.914, 103.982, 172.207, 98.401, 183.809],
              attempts: 12,
            },
            {
              task: "Paste and verify 100 paragraphs",
              ms: [897.73, 530.85, 354.66, 596.39, 275.03, 383.99],
            },
            {
              task: "Undo five insertions and verify text",
              ms: [588.25, 642.66, 637.43, 423.58, 968.27, 917.64],
            },
            {
              task: "Add a page and type its title",
              ms: [1337.41, 4428.95, 4110.22, 2185.88, 3381.59],
            },
          ],
        },
      ],
      images: [
        {
          app: "NoteCraft",
          src: "/store-preview/workflows/notes-note.webp",
          caption:
            "The new page title appears in the page list and above the empty note body.",
        },
      ],
    },
    feedback: [
      {
        name: "Microsoft OneNote",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [29, 14, 9],
          },
          { label: "Mac App Store", counts: [279, 231, 939] },
        ],
        takeaway:
          "People used **notebooks and sections** to keep projects separate and search their notes. Some picked up where they left off on another device. Others found recent edits missing after syncing or saw page breaks cut through text when printing.",
        href: "microsoft-onenote.md",
      },
    ],
  },
  outlook: {
    grid: {
      apps: ["Microsoft Outlook", "MailCraft"],
      rows: [
        {
          name: "Live Outlook inbox",
          id: "live-outlook-inbox",
          values: ["verified", "missing"],
          note: "MailCraft opens sample messages. You can’t connect your Outlook mailbox in this edition.",
          sources: [
            "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
            "https://www.agent-native.com/apps/store/mailcraft/",
          ],
        },
        {
          name: "Send real email",
          id: "send-real-email",
          values: ["verified", "missing"],
          note: "Keep Outlook available to send replies from your account while exploring the sample inbox.",
          sources: [
            "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
            "https://www.agent-native.com/apps/store/mailcraft/",
          ],
        },
        {
          name: "Reading pane",
          id: "reading-pane",
          values: ["verified", "verified"],
          note: "MailCraft lets you judge the folder list and reading pane using its sample conversations.",
          sources: [
            "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
            "https://www.agent-native.com/apps/store/mailcraft/",
          ],
        },
        {
          name: "Calendar appointments",
          id: "calendar-appointments",
          values: ["verified", "partial"],
          note: "You can browse appointments in MailCraft’s offline calendar. Keep managing real invitations in Outlook.",
          sources: [
            "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
            "https://www.agent-native.com/apps/store/mailcraft/",
          ],
        },
        {
          name: "Contact list",
          id: "contact-list",
          values: ["verified", "partial"],
          note: "MailCraft shows sample contacts, so you can explore the layout without bringing in your address book.",
          sources: [
            "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
            "https://www.agent-native.com/apps/store/mailcraft/",
          ],
        },
        {
          name: "Task list",
          id: "task-list",
          values: ["verified", "partial"],
          note: "MailCraft puts sample tasks beside mail and appointments. Your Outlook follow-ups stay in Outlook.",
          sources: [
            "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
            "https://www.agent-native.com/apps/store/mailcraft/",
          ],
        },
      ],
    },
    trial: {
      summary:
        "MailCraft **opened the message and found it by subject** in all six runs. We couldn’t run the same tasks in Outlook.",
      method:
        "December 20, 2026 · In MailCraft 0.17.1 we checked the displayed message and the single matching subject among 13 offline examples. The screenshots show a separate check of the roadmap message.",
      source: "comms/README.md",
      runs: [
        {
          app: "MailCraft",
          tasks: [
            {
              task: "Open a sample message",
              ms: [14.8, 19.2, 17.6, 12.1, 12.5, 13],
            },
            {
              task: "Search by subject",
              ms: [155, 148, 143.7, 148.9, 150.9, 148.9],
            },
          ],
        },
      ],
      images: [
        {
          app: "MailCraft",
          src: "/store-preview/workflows/comms-mailcraft-before.webp",
          caption: "MailCraft’s sample inbox before selecting a message.",
        },
        {
          app: "MailCraft",
          src: "/store-preview/workflows/comms-mailcraft-after.webp",
          caption:
            "The reading pane shows the new review time alongside the rest of the inbox.",
        },
      ],
    },
    feedback: [
      {
        name: "Microsoft Outlook",
        period: "2007–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [8, 4, 29],
          },
          { label: "Mac App Store", counts: [86, 68, 1555] },
        ],
        takeaway:
          "People liked seeing **mail and calendars together**. When search missed mail from a known sender, one person spent ten minutes scrolling to the right day. Others had trouble opening or sending attachments.",
        href: "microsoft-outlook.md",
      },
      {
        name: "MailCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 18],
          },
        ],
        takeaway:
          "GitHub issues overrepresent bugs and provide little evidence of recurring praise. Users reported **account setup failures** across several providers and difficulty **tracking unread mail** when folders were collapsed or messages moved.",
        href: "mailcraft.md",
      },
    ],
  },
  pitch: {
    grid: {
      apps: ["Pitch", "Open Slide"],
      rows: [
        {
          name: "Viewer analytics",
          id: "viewer-analytics",
          values: ["verified", "missing"],
          note: "Pitch tracks engagement through analytics links. Open Slide’s exported HTML plays the deck without reporting who watched or for how long.",
          sources: [
            "https://help.pitch.com/en/articles/5592127-view-presentation-analytics",
            "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/lib/export-html.ts#L273-L351",
          ],
        },
        {
          name: "PowerPoint export",
          id: "powerpoint-export",
          values: ["partial", "partial"],
          note: "Pitch exports text and shapes but drops animations. In Open Slide, choose “Export as PPTX” for editable text and simple shapes. Complex effects can turn a group into a picture. “Export as image PPTX” makes each slide a single picture. Both options keep speaker notes.",
          sources: [
            "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
            "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/lib/export-pptx.ts#L43-L183",
          ],
        },
        {
          name: "Slide comments",
          id: "slide-comments",
          values: ["verified", "verified"],
          note: "Pitch supports replies during a presentation. Open Slide stores pinned feedback in the project source.",
          sources: [
            "https://help.pitch.com/en/articles/5335224-present-your-slides",
            "https://github.com/open-slide/open-slide#readme",
          ],
        },
        {
          name: "Speaker view",
          id: "speaker-view",
          values: ["verified", "verified"],
          note: "Open Slide shows the next slide, notes and a timer while the audience watches the deck.",
          sources: [
            "https://help.pitch.com/en/articles/4056889-present-using-speaker-view",
            "https://github.com/open-slide/open-slide#readme",
          ],
        },
        {
          name: "Slide transitions",
          id: "slide-transitions",
          values: ["verified", "verified"],
          note: "Pitch calls its matching-object transition Continuity. Open Slide offers shared-element morphs.",
          sources: [
            "https://help.pitch.com/en/articles/7958562-add-animations-to-a-presentation",
            "https://github.com/open-slide/open-slide#readme",
          ],
        },
        {
          name: "PDF export",
          id: "pdf-export",
          values: ["verified", "partial"],
          note: "Open Slide’s toolbar can export a PDF in browsers other than Safari.",
          sources: [
            "https://help.pitch.com/en/articles/3551638-export-a-presentation-to-pdf",
            "https://open-slide.dev/docs/core-feature/export",
          ],
        },
      ],
    },
    trial: {
      summary:
        "We built a three-slide deck in Open Slide and changed the label, heading and paragraph on every slide. All nine edits survived a reload. The PPTX contained **nine separate text boxes**. We changed one title in the file’s XML and checked that the other eight strings and all nine box positions and sizes stayed the same.",
      method:
        "December 20, 2026 · We checked the text and layout coordinates in the file exported by Open Slide 2.6.0. We haven’t opened this deck in PowerPoint.",
      scope:
        "We timed navigation between the first two slides in six pairs. The local Open Slide recreation matched the public Pitch deck’s text, with different fonts and illustrations. Times include viewer transitions until the new content appeared.",
      source: "office/README.md#open-slide-text-export",
      runs: [
        {
          app: "Pitch",
          tasks: sharedOffice.pitchViewer,
        },
        {
          app: "Open Slide",
          tasks: [
            ...sharedOffice.openViewer,
            {
              task: "Create, save and reload a deck",
              ms: [773, 1408, 809, 813],
            },
          ],
        },
      ],
      images: [
        {
          app: "Open Slide",
          src: "/store-preview/workflows/office-openslide.webp",
          caption:
            "The new title and subtitle in Open Slide appeared again after reloading the page.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Pitch", "Open Slide"] },
        metric: "Moving between slides in the editor",
        summary:
          "Open Slide showed the first slide in 76 ms versus 108 ms in Pitch. Advancing one slide took 54 ms versus 73 ms. Those are medians from three pairs per action.",
        scope:
          "The same subtitles wrapped onto two lines in Pitch and fit on one line in Open Slide. We checked that every word was visible. This comparison covers navigation in the editor, excluding import, export and presentation mode.",
        method:
          "December 21, 2026 · M4 Max · Pitch for Mac 2.158.0-stable.5 (ci8786026) and Open Slide 2.6.0 in Chrome 159.0.8154.108. We clicked a thumbnail or pressed Down Arrow and timed the wait for the slide to settle. Swap activity excluded seven of ten pairs for each action.",
        source: "office/slide-navigation.md",
        runs: [
          {
            app: "Pitch",
            tasks: [
              {
                task: "Click the first slide from slide three",
                ms: [98.491208, 108.604375, 107.722875],
                attempts: 10,
              },
              {
                task: "Advance from slide one to slide two",
                ms: [86.382209, 71.488041, 72.877],
                attempts: 10,
              },
            ],
          },
          {
            app: "Open Slide",
            tasks: [
              {
                task: "Click the first slide from slide three",
                ms: [69.433, 75.867875, 81.393625],
                attempts: 10,
              },
              {
                task: "Advance from slide one to slide two",
                ms: [54.174833, 78.9155, 45.732125],
                attempts: 10,
              },
            ],
          },
        ],
        images: [
          {
            app: "Pitch",
            src: "/store-preview/workflows/pitch-desktop.webp",
            caption:
              "Pitch for Mac shows all three thumbnails beside North ridge. The subtitle Amber marker wraps onto two lines.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Pitch",
        period: "2021–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [1, 1, 0],
          },
          {
            label: "TrustRadius",
            counts: [3, 0, 0],
          },
          {
            label: "Trustpilot",
            counts: [2, 1, 7],
          },
        ],
        takeaway:
          "Teams save time with **shared templates**, live editing and quick duplication of partner decks. Some want finer layout control, while several reviewers describe **cancellation difficulties** or charges they thought they had stopped.",
        href: "pitch.md",
      },
      {
        name: "Open Slide",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 2, 38],
          },
        ],
        takeaway:
          "Users report that **editable PowerPoint exports** can preserve text but lose animations or video playback. Others saw text overlap in Google Slides. All reports come from **GitHub issues**, which overrepresent failures.",
        href: "open-slide.md",
      },
    ],
  },
  photoshop: {
    trial: {
      timing: { kind: "diagnostic", apps: ["Photoshop", "Compositor"] },
      metric: "Duplicating a layer and undoing the copy",
      scope:
        "Photoshop updated the Layers panel sooner in all six rounds of both tasks. We measured only these two shortcuts on a small PNG. PhotoCraft was outside this comparison, so the results do not affect the grades.",
      summary:
        "We opened the same 512 × 512 image at 100% in both Mac apps. Command-J added a selected copy above the original. In a separate test, Command-Z removed the copy and selected the original again.",
      method:
        "December 21, 2026 · M4 Max · Photoshop 28.1.0 and Compositor 1.9.5 (91). We alternated the starting app after warmup and timed each shortcut through the second consecutive screenshot showing the expected layers and selection. Times include display and screen capture delays.",
      source: "visual/layers.md",
      runs: [
        {
          app: "Photoshop",
          tasks: [
            {
              task: "Duplicate the layer",
              ms: [
                53.765709, 50.522, 52.078084, 41.145916, 38.164625, 44.615833,
              ],
            },
            {
              task: "Undo the duplication",
              ms: [
                49.881417, 47.545417, 52.701292, 53.168708, 44.938666, 57.79325,
              ],
            },
          ],
        },
        {
          app: "Compositor",
          tasks: [
            {
              task: "Duplicate the layer",
              ms: [
                133.89375, 146.941291, 133.373416, 136.673125, 133.65075,
                129.669375,
              ],
            },
            {
              task: "Undo the duplication",
              ms: [
                117.8255, 141.305375, 131.762042, 127.832041, 117.022959,
                123.500416,
              ],
            },
          ],
        },
      ],
      images: [],
    },
  },
  pixelmator: {
    grid: {
      apps: ["Pixelmator Pro", "Compositor", "PhotoCraft", "LightCraft"],
      rows: [
        {
          name: "PSD import",
          id: "psd-import",
          values: ["verified", "partial", "verified", "partial"],
          note: "Compositor imports 8-bit RGB PSD files. Simple horizontal text can stay editable, while vertical text becomes pixels. PhotoCraft also reads CMYK and high-bit-depth files. LightCraft opens the merged image.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/supported-media-formats-a7veyq8q24zq/mac",
            "https://github.com/robbietilton/Compositor/blob/e2b9831308bbfbaa5cd955f1e86c9e56e61139ba/README.md#L89",
            "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/docs/file-format-parity.md#L26",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Develop camera RAW",
          id: "develop-camera-raw",
          values: ["verified", "verified", "partial", "verified"],
          note: "PhotoCraft develops most camera RAW files, including DNG, CR2, NEF and ARW. Canon CR3 files open from their embedded preview only, so sensor detail is not available for those.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/open-a-document-pix3732b64d7/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft/blob/v0.24.6/docs/gaps.md",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
        {
          name: "Layer groups",
          id: "layer-groups",
          values: ["verified", "verified", "verified", "missing"],
          note: "LightCraft edits photographs, not layered compositions, so it has no layer groups to move together. Use PhotoCraft or Compositor for grouped elements.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft#readme",
            "https://github.com/storytold/lightcraft/blob/v0.22.0/docs/parity-checklist.md",
          ],
        },
        {
          name: "Layer masks",
          id: "layer-masks",
          values: ["verified", "verified", "verified", "missing"],
          note: "LightCraft masks let you adjust part of a photo. For a mask that moves separately from a layer, use PhotoCraft.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft#readme",
            "https://github.com/storytold/lightcraft/blob/v0.22.0/docs/parity-checklist.md",
          ],
        },
        {
          name: "Editable text layers",
          id: "editable-text-layers",
          values: ["verified", "verified", "verified", "missing"],
          note: "LightCraft has no editable text layers. Add the lettering in PhotoCraft if you need to change it later.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft#readme",
            "https://github.com/storytold/lightcraft/blob/v0.22.0/docs/parity-checklist.md",
          ],
        },
        {
          name: "Adjustment layers",
          id: "adjustment-layers",
          values: ["verified", "verified", "verified", "missing"],
          note: "LightCraft adjustments are stored on the photograph, not on separate adjustment layers above it. Use PhotoCraft when corrections must stay editable as their own layer.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft#readme",
            "https://github.com/storytold/lightcraft/blob/v0.22.0/docs/parity-checklist.md",
          ],
        },
        {
          name: "PNG export",
          id: "png-export",
          values: ["verified", "verified", "verified", "verified"],
          note: "All four can deliver a PNG. Keep a separate working file if you need to revise the layers.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/supported-media-formats-a7veyq8q24zq/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft#readme",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
      ],
    },
    trial: {
      summary:
        "LightCraft **preserved the star rating in a smaller JPEG**. PhotoCraft exported two layered files after a horizontal flip. Undo restored **every original pixel** in both files.",
      method:
        "December 19–20, 2026 · We resized a 3,900 × 3,900 photo at JPEG quality 90 in LightCraft 0.22.0 and checked two PSDs after flipping and undoing in PhotoCraft 0.24.6. A separate poster kept all five layers after we inverted the title and saved it in the demo editor.",
      source: "visual/README.md",
      runs: [
        {
          app: "PhotoCraft",
          tasks: [
            {
              task: "Open a five-layer poster",
              ms: [913, 894.7, 889, 897.2, 1034.7, 943.6],
              attempts: 6,
            },
            {
              task: "Invert its title and save the PSD",
              ms: [391.267, 503.314, 519.709, 497.334, 517.46, 499.238],
              attempts: 6,
            },
            {
              task: "Export a flipped 512 × 512 PSD as PNG",
              ms: [162.76, 150, 134.6, 139.39, 168.97, 199.85],
            },
            {
              task: "Export a flipped 360 × 200 PSD as PNG",
              ms: [72.17, 122.29, 201.95, 178.44, 163.82, 142.29],
            },
          ],
        },
        {
          app: "LightCraft",
          tasks: [
            {
              task: "Export a 2,048 px JPEG",
              ms: [716.1, 645.5, 666.7, 653.1, 738.1],
            },
          ],
        },
      ],
      images: [
        {
          app: "LightCraft",
          src: "/store-preview/workflows/visual-light-source.webp",
          caption:
            "The five-star original in LightCraft before export. Photo by NASA / Buzz Aldrin, Apollo 11.",
        },
      ],
    },
    feedback: [
      {
        name: "Pixelmator Pro",
        period: "2017–2026",
        sources: [
          { label: "Hacker News", counts: [32, 12, 4] },
          { label: "Mac App Store", counts: [4, 21, 12] },
        ],
        takeaway:
          "Mac users liked **quick touch-ups and background removal**. Several enlarged old photos with good results. Some struggled to open RAW files from particular cameras or lost details when moving SVG artwork between editors.",
        href: "pixelmator-pro.md",
      },
      dedicatedFeedback("Compositor"),
      dedicatedFeedback("PhotoCraft"),
      {
        name: "LightCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 1],
          },
          {
            label: "Hacker News",
            counts: [1, 2, 2],
          },
          {
            label: "Reddit",
            counts: [1, 3, 3],
          },
        ],
        takeaway:
          "In this small sample, photographers liked **familiar color controls and Lightroom presets**. Masking drew the clearest criticism, with some users unhappy about the quality of local adjustments.",
        href: "lightcraft.md",
      },
    ],
  },
  powerpoint: {
    grid: {
      apps: ["Microsoft PowerPoint", "DeckCraft", "Open Slide"],
      rows: [
        {
          name: "Editable PPTX files",
          id: "editable-pptx-files",
          values: ["verified", "verified", "partial"],
          note: "We edited 40 titles and replaced four chart series in DeckCraft exports using another tool. In Open Slide, we chose “Export as PPTX” and found all nine text boxes in the file. We haven’t checked how PowerPoint renders them.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
            "https://github.com/storytold/deckcraft#readme",
            openSlideExport,
          ],
        },
        {
          name: "Slide layouts",
          id: "slide-layouts",
          values: ["verified", "verified", "partial"],
          note: "DeckCraft includes eleven layouts with placeholders. Open Slide has themes, but each page is built as a React component instead of chosen from placeholder layouts.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/training/apply-a-slide-layout",
            "https://github.com/storytold/deckcraft#readme",
            "https://open-slide.dev/docs",
          ],
        },
        {
          name: "Presenter view",
          id: "presenter-view",
          values: ["verified", "partial", "verified"],
          note: "DeckCraft’s web edition uses a separate window for notes, a timer and the next slide. It can’t place that window on a second screen automatically. Rehearse on your presentation setup.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/training/use-presenter-view-in-powerpoint",
            "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/slideshow-parity.md#L45-L52",
            "https://github.com/open-slide/open-slide#readme",
          ],
        },
        {
          name: "Slide comments",
          id: "slide-comments",
          values: ["verified", "verified", "verified"],
          note: "Open Slide saves feedback in the source code, attached to an element or region.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/training/add-change-hide-or-delete-comments-in-a-presentation",
            "https://github.com/storytold/deckcraft#readme",
            "https://github.com/open-slide/open-slide#readme",
          ],
        },
        {
          name: "Slide transitions",
          id: "slide-transitions",
          values: ["verified", "verified", "verified"],
          note: "All three support transitions. DeckCraft can play Morph, but some effects look different. Rehearse the transition between two slides with the same object before presenting.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/training/add-change-or-remove-transitions-between-slides",
            "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/animation-parity.md#L35-L48",
            "https://github.com/open-slide/open-slide#readme",
          ],
        },
        {
          name: "PDF export",
          id: "pdf-export",
          values: ["verified", "verified", "partial"],
          note: "DeckCraft can include notes pages or handouts. Open Slide exports one slide per page outside Safari.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
            "https://github.com/storytold/deckcraft#readme",
            "https://open-slide.dev/docs/core-feature/export",
          ],
        },
      ],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["Microsoft PowerPoint", "Open Slide"],
        },
        metric: "Moving between slides in PowerPoint and Open Slide",
        scope:
          "Both editors showed the correct slide in every run. The median times differed by **less than one screen capture interval** on both tasks, so we couldn’t tell which editor responded sooner.",
        summary:
          "We clicked the first thumbnail from slide 3, then used Down Arrow from slide 1 to reach slide 2. Each task had six pairs. We tested these two editors separately from DeckCraft and left the results out of the performance grade.",
        method:
          "December 21, 2026 · On an M4 Max we reopened a three-slide deck in the Store build of Open Slide 2.6.0 in Chrome and opened its editable PPTX export in PowerPoint for Mac 16.118. We alternated which app went first. We timed each click or keypress until two consecutive screenshots matched the target slide. We tested navigation in the editor only.",
        source: "office/powerpoint-open-slide.md",
        runs: powerpointOpenSlide,
        images: [],
      },
    ],
    trial: {
      local: localOffice.powerpoint,
      scope:
        "Slide navigation used the web viewers on a shared M5 Pro. Open Slide used a recreation with the same titles and diagram. We timed six rounds through the first matching screenshot.",
      summary:
        "PowerPoint and DeckCraft **kept the text of all three slides in order** in the exported PDFs. DeckCraft warned about a substituted font.",
      method:
        "December 20, 2026 · We checked all six lines of text in five PDF exports each from PowerPoint for Mac and DeckCraft in Chrome. This check covers text order only.",
      source: "office/README.md#local-saves-and-exports",
      runs: [
        {
          app: "Microsoft PowerPoint",
          tasks: [
            {
              task: "Advance to the architecture diagram",
              ms: [78.149, 43.597, 37.052, 36.453, 41.73, 40.998],
              attempts: 13,
            },
            {
              task: "Return to the introduction slide",
              ms: [58.227, 82.413, 41.872, 62.115, 45.937, 41.961],
              attempts: 13,
            },
            {
              task: "Select slide two and download a PDF copy",
              attempts: 5,
              ms: [3482, 3534, 3494, 3464],
            },
            {
              task: "Create a web presentation and verify the reloaded slide",
              attempts: 9,
              ms: [20013, 21174, 19847, 21064],
            },
          ],
        },
        {
          app: "DeckCraft",
          tasks: [
            {
              task: "Advance to the architecture diagram",
              ms: [86.886, 54.993, 92.752, 66.787, 49.284, 94.847],
              attempts: 13,
            },
            {
              task: "Return to the introduction slide",
              ms: [99.24, 49.181, 83.401, 100.231, 49.12, 92.713],
              attempts: 13,
            },
            {
              task: "Select a slide and export a PDF",
              attempts: 4,
              ms: [834, 916, 855, 839],
            },
            ...sharedOffice.deck,
          ],
        },
        {
          app: "Open Slide",
          tasks: [
            {
              task: "Advance to the architecture diagram",
              ms: [35.802, 38.42, 35.041, 43.298, 39.578, 38.875],
              attempts: 13,
            },
            {
              task: "Return to the introduction slide",
              ms: [39.727, 43.597, 32.739, 42.022, 43.82, 38.525],
              attempts: 13,
            },
            {
              task: "Create, save and reload a deck",
              attempts: 4,
              ms: [773, 1408, 809, 813],
            },
            ...sharedOffice.open,
          ],
        },
      ],
      images: [
        {
          app: "Microsoft PowerPoint",
          src: "/store-preview/interfaces/local-powerpoint.webp",
          caption:
            "PowerPoint for Mac · The coastal survey deck exported with all three pages and six lines of text in order.",
        },
        {
          app: "DeckCraft",
          src: "/store-preview/interfaces/local-deckcraft.webp",
          caption:
            "DeckCraft in Chrome · The coastal survey deck exported with all three pages and six lines of text in order.",
        },
        {
          app: "PowerPoint for the web",
          src: "/store-preview/workflows/office-powerpoint.webp",
          caption:
            "PowerPoint for the web shows the second slide, with the estuary count highlighted in yellow.",
        },
        {
          app: "DeckCraft",
          src: "/store-preview/workflows/office-deckcraft.webp",
          caption:
            "Slide two in DeckCraft highlights the estuary’s summer count. The PDF included all three slides.",
        },
        {
          app: "Open Slide",
          src: "/store-preview/workflows/office-openslide.webp",
          caption:
            "The new title and subtitle in Open Slide appeared again after reloading the page.",
        },
      ],
    },
    feedback: [
      {
        name: "Microsoft PowerPoint",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [19, 4, 18],
          },
          {
            label: "Trustpilot",
            counts: [1, 0, 0],
          },
          {
            label: "App Store",
            counts: [5, 1, 40],
          },
          {
            label: "Super User",
            counts: [1, 0, 43],
          },
        ],
        takeaway:
          "Presenters like using **speaker notes** and turning slides into clickable prototypes. Mac reviewers report trouble reopening older decks. **Super User** questions skew toward problems, including fonts and colors changing on export to PDF.",
        href: "microsoft-powerpoint.md",
      },
      {
        name: "DeckCraft",
        period: "2026",
        sources: [
          { label: "GitHub", counts: [0, 1, 40] },
          { label: "Reddit", counts: [1, 0, 0] },
          { label: "Hacker News", counts: [2, 0, 0] },
        ],
        takeaway:
          "One presenter switched from Google Slides after creating and presenting a deck full screen. Others edited PowerPoint files and printed simple slides to PDF. Reported problems include videos that would not play and slides that stopped advancing with the space bar.",
        href: "deckcraft.md",
      },
      {
        name: "Open Slide",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 2, 38],
          },
        ],
        takeaway:
          "Users report that **editable PowerPoint exports** can preserve text but lose animations or video playback. Others saw text overlap in Google Slides. All reports come from **GitHub issues**, which overrepresent failures.",
        href: "open-slide.md",
      },
    ],
  },
  "premiere-pro": {
    grid: {
      apps: ["Premiere Pro", "FilmCraft"],
      rows: [
        {
          name: "Open Premiere projects",
          id: "open-premiere-projects",
          values: ["verified", "missing"],
          note: "FilmCraft can’t open or save .prproj files. Export a short sequence from Premiere as Final Cut Pro 7 XML, then relink the media and check the cuts.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/organize-media/create-projects/open-projects.html",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Speech transcription",
          id: "speech-transcription",
          values: ["verified", "missing"],
          note: "The Store edition of FilmCraft can edit imported subtitles but can’t transcribe dialogue. Local recognition requires a compatible standalone build and a speech model.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/auto-transcribe-video-using-speech-to-text.html",
            "https://github.com/storytold/filmcraft/blob/b2853f13f27f3bafdaf96666f9c5f121bf98f7df/docs/transcripts.md",
          ],
        },
        {
          name: "Multicam editing",
          id: "multicam-editing",
          values: ["verified", "verified"],
          note: "FilmCraft can sync by audio, marker or timecode and record angle changes as the footage plays.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/edit-projects/set-up-multi-camera-sequences-for-editing/create-a-multi-camera-source-sequence.html",
            "https://github.com/storytold/filmcraft/blob/main/crates/engine/src/multicam.rs",
          ],
        },
        {
          name: "SRT subtitles",
          id: "srt-subtitles",
          values: ["verified", "verified"],
          note: "Bring an existing SRT file into either editor. FilmCraft can save revised subtitles separately or burn them into the video.",
          sources: [
            "https://helpx.adobe.com/pl/premiere/desktop/organize-media/import-files/supported-file-formats.html",
            "https://github.com/storytold/filmcraft/blob/main/docs/captions.md",
          ],
        },
        {
          name: "Ripple edits",
          id: "ripple-edits",
          values: ["verified", "verified"],
          note: "Both can close the gap as you shorten a shot. FilmCraft also lets you trim while the sequence plays.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/edit-projects/trim-clips/perform-ripple-edits.html",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Keyframe animation",
          id: "keyframe-animation",
          values: ["verified", "verified"],
          note: "FilmCraft has a keyframe lane for each animated parameter, with Bézier handles for fine timing adjustments.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/add-video-effects/control-effects-and-transitions-using-keyframes/add-keyframes.html",
            "https://github.com/storytold/filmcraft",
          ],
        },
      ],
    },
    trial: {
      summary:
        "FilmCraft produced a **playable MOV for review** after a caption edit. We haven’t tested transferring an editable Premiere sequence.",
      method:
        "December 19, 2026 · We replaced a caption in FilmCraft 0.21.1 and checked all three MOV files. Each contained 96 frames, with the caption visible for 60. The Store build includes a fix for H.264 export. Our local build with the fix exported three MP4s. The original web release failed all three attempts. We didn’t test the packaged Store download.",
      source: "media/README.md#filmcraft-0211",
      runs: [
        {
          app: "FilmCraft",
          tasks: [
            {
              task: "Export a captioned MOV",
              ms: [2725.491834, 2719.8655409999997, 4249.717916],
            },
          ],
        },
      ],
      images: [
        {
          app: "FilmCraft",
          src: "/store-preview/workflows/media-filmcraft.webp",
          caption:
            "FilmCraft shows the edited caption beneath the highlighted Mint button.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Premiere Pro", "FilmCraft"] },
        metric: "Stepping and returning to the first frame",
        scope:
          "Premiere Pro showed a softer first frame before it finished drawing. In three pairs where we could verify that earlier image, the correct frame was visible in about 47 ms in Premiere Pro and 43 ms in FilmCraft. The full second in the table measures the wait for final sharpness.",
        summary:
          "After a jump back to the start, FilmCraft reached its final image sooner in all five pairs. The single-frame step was close, with less than 4 ms between medians.",
        method:
          "December 21, 2026 · M4 Max · Premiere Pro 2027 (27.0.1.7) and FilmCraft 0.21.1 for Mac. Five verified pairs per shortcut. We measured the settled image in each program monitor. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "media/desktop-sequence.md",
        runs: [
          {
            app: "Premiere Pro",
            tasks: [
              {
                task: "Step forward one frame",
                ms: [44.564, 39.503917, 34.42825, 59.868667, 38.388709],
                attempts: 6,
              },
              {
                task: "Return to the first frame at full sharpness",
                ms: [
                  1079.933416, 1059.190875, 1095.207833, 1075.689334,
                  1073.111834,
                ],
                attempts: 6,
              },
            ],
          },
          {
            app: "FilmCraft",
            tasks: [
              {
                task: "Step forward one frame",
                ms: [43.3235, 36.118167, 59.969291, 305.901, 40.285084],
                attempts: 6,
              },
              {
                task: "Return to the first frame at full sharpness",
                ms: [44.028834, 39.556625, 43.285083, 40.571291, 53.651584],
                attempts: 6,
              },
            ],
          },
        ],
        images: [
          {
            app: "Premiere Pro",
            src: "/store-preview/workflows/premiere-pro-desktop.webp",
            caption:
              "Premiere Pro shows frame 000 of the six-second sequence above its timeline.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Premiere Pro",
        period: "2009–2026",
        sources: [
          {
            label: "Creative COW",
            counts: [1, 1, 15],
          },
          {
            label: "Hacker News",
            counts: [14, 9, 20],
          },
        ],
        takeaway:
          "Individual accounts mention reliable regular use or a preference for earlier masking controls. Troubleshooting posts describe **project crashes**, missing markers after reopening and **timing changes** when replacing proxies or exporting from the source monitor.",
        href: "premiere-pro.md",
      },
      filmCraftFeedback,
    ],
  },
  sibelius: {
    grid: {
      apps: ["Sibelius", "MuseScore Studio"],
      rows: [
        {
          name: "MusicXML exchange",
          id: "musicxml-exchange",
          values: ["verified", "verified"],
          note: "Use MusicXML to move the score, then check spacing and page turns. Sibelius export options depend on the edition.",
          sources: [
            "https://www.avid.com/sibelius/comparison",
            "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
          ],
        },
        {
          name: "Linked instrument parts",
          id: "linked-instrument-parts",
          values: ["verified", "verified"],
          note: "MuseScore creates parts from the score automatically. Sibelius Ultimate gives you the full set of controls for splitting and managing parts.",
          sources: [
            "https://www.avid.com/sibelius/comparison",
            "https://handbook.musescore.org/en_gb/basics/parts",
          ],
        },
        {
          name: "Page and system breaks",
          id: "page-and-system-breaks",
          values: ["verified", "verified"],
          note: "Place a break after a specific measure to keep a page turn out of a difficult passage. Check each part separately.",
          sources: [
            "https://www.avid.com/sibelius/comparison",
            "https://handbook.musescore.org/formatting/systems-and-horizontal-spacing",
          ],
        },
        {
          name: "MIDI keyboard entry",
          id: "midi-keyboard-entry",
          values: ["verified", "verified"],
          note: "Sibelius calls real-time entry Flexi-time. MuseScore also lets you enter pitches one at a time with a MIDI keyboard.",
          sources: [
            "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=285",
            "https://handbook.musescore.org/en_gb/basics/alternative-note-input-methods",
          ],
        },
        {
          name: "PDF parts",
          id: "pdf-parts",
          values: ["verified", "verified"],
          note: "MuseScore can export a selection of parts in one pass. Send PDFs when players need the exact layout you checked.",
          sources: [
            "https://www.avid.com/sibelius/comparison",
            "https://handbook.musescore.org/en_gb/basics/parts",
          ],
        },
        {
          name: "MIDI file export",
          id: "midi-file-export",
          values: ["verified", "verified"],
          note: "Use MIDI to move the performance into a sequencer. Keep the MusicXML copy for anyone editing the notation.",
          sources: [
            "https://www.avid.com/sibelius/comparison",
            "https://handbook.musescore.org/en_gb/file-management/file-export",
          ],
        },
        {
          name: "Audio rehearsal files",
          id: "audio-rehearsal-files",
          values: ["verified", "verified"],
          note: "MuseScore and paid Sibelius editions can export MP3 and WAV. MP3 keeps rehearsal files small enough to share easily.",
          sources: [
            "https://www.avid.com/sibelius/comparison",
            "https://handbook.musescore.org/en_gb/file-management/file-export",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["MuseScore Studio"] },
      metric: "Transposing a score in MuseScore Studio",
      summary:
        "All **32 notes** came back two semitones higher when we reopened the MusicXML file. We timed the transposition and export, then reopened the score and checked the pitches separately.",
      method:
        "December 19, 2026 · M2 Pro · MuseScore Studio 4.7.8. We checked all eight bars of the flute part and rendered a PNG. In the first bar, C, E, G, A should become D, F♯, A, B. We didn’t open the score in Sibelius or check page turns. Three runs per tested workflow on a shared Mac with uncontrolled background load. We didn’t compare speeds.",
      source: "media/README.md#transposing-a-score-in-musescore-studio-478",
      runs: [
        {
          app: "MuseScore Studio",
          tasks: [
            {
              task: "Transpose and export MusicXML",
              ms: [714.2790000070818, 657.5007089995779, 696.2510829907842],
            },
          ],
        },
      ],
      images: [],
    },
    additionalTrials: [
      {
        timing: {
          kind: "diagnostic",
          apps: ["Sibelius First", "MuseScore Studio"],
        },
        metric: "Selecting measures in a flute score",
        scope:
          "Both apps selected the right measures in all six rounds. The median gaps were smaller than one frame at 60 Hz, so we left speed ungraded.",
        summary:
          "We clicked the last measure with the first selected. In a separate test we started on the last measure and pressed Command-A. Both selections covered all 32 measures. Sibelius First also selected the title.",
        method:
          "December 21, 2026 · M4 Max · Sibelius First 2026.11 and MuseScore Studio 4.7.8 for Mac. We opened the same MusicXML score at 50% zoom. After warmup we alternated which app went first and timed each action until two consecutive captures showed the expected selection. We checked the measure numbers separately.",
        source: "media/flute-selection.md",
        runs: [
          {
            app: "Sibelius First",
            tasks: [
              {
                task: "Select the last measure",
                ms: [
                  61.289792, 83.241917, 106.394416, 68.505417, 88.150584,
                  84.739417,
                ],
              },
              {
                task: "Select all 32 measures",
                ms: [
                  45.030584, 46.857458, 63.349083, 64.271042, 63.340083,
                  65.58875,
                ],
              },
            ],
          },
          {
            app: "MuseScore Studio",
            tasks: [
              {
                task: "Select the last measure",
                ms: [
                  149.934167, 79.6925, 66.446792, 73.465334, 80.188333,
                  65.673375,
                ],
              },
              {
                task: "Select all 32 measures",
                ms: [88.592417, 67.71975, 61.966, 75.28525, 57.3665, 54.772333],
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Sibelius",
        period: "2002–2024",
        sources: [
          { label: "Hacker News", counts: [3, 7, 12] },
          { label: "Personal blog", counts: [0, 4, 0] },
          { label: "Audiofanzine", counts: [3, 12, 3] },
          { label: "ArtsJournal", counts: [0, 0, 1] },
          { label: "Piano World", counts: [1, 0, 0] },
        ],
        takeaway:
          "Musicians liked **entering notes with a keypad or MIDI keyboard** and extracting individual parts from an orchestral score. Some had trouble editing across measures or moving scores between apps with MusicXML.",
        href: "sibelius.md",
      },
      {
        name: "MuseScore Studio",
        period: "2015–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 10],
          },
          {
            label: "Hacker News",
            counts: [18, 18, 12],
          },
        ],
        takeaway:
          "Composers used **playback** to check notes as they wrote and exported scores to other tools for production or typesetting. Some found it awkward to specify each note’s duration before entering its pitch.",
        href: "musescore-studio.md",
      },
    ],
  },
  solidworks: {
    grid: {
      apps: ["SolidWorks", "SolidCraft"],
      rows: [
        {
          name: "Native assembly files",
          id: "native-assembly-files",
          values: ["verified", "missing"],
          note: "SolidCraft cannot open SolidWorks (.sldasm/.sldprt) files directly. Export the assembly as STEP from SolidWorks and open that here instead.",
          sources: [
            "https://help.solidworks.com/2026/english/solidworks/acadhelp/c_moving2d3d_types_files.htm",
            "https://github.com/tangency-labs/solidcraft/blob/v0.62.0/crates/io/src/native_cad/tests.rs",
          ],
        },
        {
          name: "Assembly motion",
          id: "assembly-motion",
          values: ["verified", "verified"],
          note: "SolidWorks uses mates to restrict movement. SolidCraft uses joints and supports gears and cams.",
          sources: [
            "https://help.solidworks.com/2020/english/solidworks/sldworks/c_Mates_Overview_Assemblies.htm",
            "https://github.com/tangency-labs/solidcraft#readme",
          ],
        },
        {
          name: "STEP exchange",
          id: "step-exchange",
          values: ["verified", "verified"],
          note: "SolidCraft imports the shape as an Import feature. Check a known dimension and keep the SolidWorks files for the original sketches and mates.",
          sources: [
            "https://help.solidworks.com/2024/english/SolidWorks/Sldworks/c_Step_Files.htm",
            "https://github.com/tangency-labs/solidcraft/blob/dd93d97dabb9425838c3523bcd2a2a827ea37c09/docs/step-import.md#L34-L76",
          ],
        },
        {
          name: "Constrained sketches",
          id: "constrained-sketches",
          values: ["verified", "verified"],
          note: "SolidCraft can rebuild a part from changed sketch parameters through its editable timeline.",
          sources: [
            "https://help.solidworks.com/2025/english/Solidworks/sldworks/c_FAQ_Sketch_Relations.htm",
            "https://github.com/tangency-labs/solidcraft#readme",
          ],
        },
        {
          name: "Interference checks",
          id: "interference-checks",
          values: ["verified", "verified"],
          note: "Both can flag overlapping components before you send parts out for machining.",
          sources: [
            "https://help.solidworks.com/2025/english/SolidWorks/sldworks/c_Interference_Detection.htm",
            "https://github.com/tangency-labs/solidcraft#readme",
          ],
        },
        {
          name: "Dimensioned drawings",
          id: "dimensioned-drawings",
          values: ["verified", "verified"],
          note: "SolidCraft supports section views, balloons and title blocks, with PDF and DXF output.",
          sources: [
            "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_Drawings_Overview_AcadHelp.htm",
            "https://github.com/tangency-labs/solidcraft#readme",
          ],
        },
        {
          name: "Flat pattern DXF",
          id: "flat-pattern-dxf",
          values: ["verified", "verified"],
          note: "Both can send an unfolded sheet metal part to a cutter as a DXF.",
          sources: [
            "https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_Exporting_to_DXF_or_DWG_Files.htm?format=P",
            "https://github.com/tangency-labs/solidcraft#readme",
          ],
        },
      ],
    },
    trial: {
      summary:
        "SolidCraft kept **all nine features** in the editable project. The STL contained 14,828 triangles. Keep the project if you’ll need to change a hole or fillet later.",
      method:
        "December 19, 2026 · In SolidCraft 0.62.0 for the web, the first attempt saved only the Sample Plate project. The next three produced identical STL files spanning 80 × 50 × 22 coordinate units. We didn’t check print readiness, desktop SolidCraft or SolidWorks.",
      source: "cad/README.md",
      runs: [
        {
          app: "SolidCraft",
          tasks: [
            {
              task: "Open Sample Plate, save SC and export STL",
              ms: [11627.2, 11554.5, 11705.1],
            },
          ],
        },
      ],
      images: [
        {
          app: "SolidCraft",
          src: "/store-preview/workflows/cad-plate.webp",
          caption: "The bundled plate and its feature tree before export.",
        },
      ],
    },
    feedback: [
      {
        name: "SolidWorks",
        period: "2011–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [10, 11, 11],
          },
        ],
        takeaway:
          "Users valued **modeling parts that move together** and preparing them for printing. Others struggled to round edges reliably or manage large assemblies with teammates.",
        href: "solidworks.md",
      },
      {
        name: "SolidCraft",
        period: "2026",
        sources: [
          {
            label: "Hacker News",
            counts: [15, 5, 0],
          },
        ],
        takeaway:
          "People described **turning measurements into printable parts**, often refining an AI-generated model by hand. Some needed repeated prompts for small changes or found rounded edges unreliable. Home projects dominate this sample.",
        href: "solidcraft.md",
      },
    ],
  },
  "substance-3d-designer": {
    grid: {
      apps: ["Substance Designer", "MaterialCraft"],
      rows: [
        {
          name: "Publish SBSAR",
          id: "publish-sbsar",
          values: ["verified", "missing"],
          note: "Designer publishes SBSAR packages. MaterialCraft’s Export material command offers MCMAT, a different format. We haven’t verified the MCMAT download.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
            "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/crates/ui-egui/src/export/mod.rs#L372-L380",
          ],
        },
        {
          name: "Edit SBS projects",
          id: "edit-sbs-projects",
          values: ["verified", "partial"],
          note: "MaterialCraft can open SBS projects and offers a ZIP with the graph and its resources. Check that your nodes and images survive the transfer.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
            "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/crates/ui-egui/src/web_files/package_save.rs#L71-L113",
          ],
        },
        {
          name: "Adjust controls in the painting app",
          id: "exposed-controls",
          values: ["verified", "missing"],
          note: "An artist can adjust the controls published from Designer in Substance Painter. Store TextureCraft can’t apply a MaterialCraft .mcmat file or change its sliders and colors.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/exposing-a-parameter",
            "https://github.com/storytold/texturecraft/blob/ba453860ff28cca2a571b95cebbe19753a8713e5/crates/engine/src/link_cmds/link_job.rs#L352-L357",
          ],
        },
        {
          name: "Procedural graphs",
          id: "procedural-graphs",
          values: ["verified", "verified"],
          note: "MaterialCraft uses a smaller catalog of primitives. Check which nodes your existing graph depends on.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/substance-compositing-graphs",
            "https://github.com/storytold/materialcraft#readme",
          ],
        },
        {
          name: "Bitmap export",
          id: "bitmap-export",
          values: ["verified", "partial"],
          note: "Designer exports finished maps. MaterialCraft documents bitmap export, but no download appeared during three browser attempts. Its command-line tool exported a 16-bit PNG height map from a different template.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/exporting-bitmaps",
            "https://github.com/storytold/materialcraft#readme",
          ],
        },
        {
          name: "3D material preview",
          id: "3d-material-preview",
          values: ["verified", "verified"],
          note: "Both show the material on a model so you can judge the surface as you edit the graph.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/workspace/3d-view/3d-view",
            "https://github.com/storytold/materialcraft#readme",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["MaterialCraft CLI"] },
      metric: "Exporting a height map with the MaterialCraft CLI",
      summary:
        "All three command-line exports from the Atomic template produced the same **16-bit height map**. The 1,024 × 1,024 PNG contained 19,092 distinct values. The time includes starting the program. We saw no download in three separate attempts in the browser editor.",
      method:
        "19 December 2026 · Shared Apple silicon Mac, macOS 27.2, uncontrolled load. MaterialCraft 0.5.0 standalone web build and CLI 0.5.0 (c913d46). Headless Chromium 156 recorded two SBS attempts and one MCRAFT attempt. Only the CLI export is timed, from process launch through exit, excluding graph creation and rendering. Desktop and the commercial alternative were untested.",
      source: "cad/README.md#read-the-measurements",
      runs: [
        {
          app: "MaterialCraft CLI",
          tasks: [
            {
              task: "Export a separate Atomic template to 16-bit PNG",
              ms: [720.72, 806.99, 798.06],
            },
          ],
        },
      ],
      images: [
        {
          app: "MaterialCraft",
          src: "/store-preview/workflows/cad-graph.webp",
          caption:
            "The Atomic graph with its cube and height previews in the web build.",
        },
        {
          app: "MaterialCraft",
          src: "/store-preview/workflows/cad-export.webp",
          caption:
            "Both outputs were selected in the PNG export dialog. No download event followed during observation.",
        },
      ],
    },
    feedback: [
      {
        name: "Substance Designer",
        period: "2016–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [1, 1, 0],
          },
          {
            label: "Steam",
            counts: [11, 3, 6],
          },
        ],
        takeaway:
          "Artists liked **building procedural materials they could revise later**. Steam reviewers also described crashes and trouble following connections in larger node graphs. Experiences varied by version and operating system.",
        href: "substance-designer.md",
      },
    ],
  },
  "substance-3d-painter": {
    grid: {
      apps: ["Substance Painter", "TextureCraft"],
      rows: [
        {
          name: "Open SPP projects",
          id: "open-spp-projects",
          values: ["verified", "missing"],
          note: "TextureCraft cannot open existing Substance Painter (.spp) projects with their layer stacks yet. Export the texture set from Painter, then paint on the mesh here.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-dev/painter-python/api/substancepainter-package/project",
            "https://github.com/storytold/texturecraft/blob/v0.7.3/docs/ui-parity.md",
          ],
        },
        {
          name: "Export presets",
          id: "export-presets",
          values: ["verified", "verified"],
          note: "Both offer export templates. Check the channel order before replacing an engine preset.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/export/output-templates/creating-export-presets",
            "https://github.com/storytold/texturecraft#readme",
          ],
        },
        {
          name: "Pen pressure",
          id: "pen-pressure",
          values: ["verified", "partial"],
          note: "TextureCraft lists pressure as unavailable on macOS, Linux and desktop browsers.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/paint-brush",
            "https://github.com/storytold/texturecraft#readme",
          ],
        },
        {
          name: "Mesh map baking",
          id: "mesh-map-baking",
          values: ["verified", "verified"],
          note: "Both can bake mesh maps for effects that follow the contours of a model.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps",
            "https://github.com/storytold/texturecraft#readme",
          ],
        },
        {
          name: "Layer masks",
          id: "layer-masks",
          values: ["verified", "verified"],
          note: "Both let you mask a layer so a paint change can stay confined to one area.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/layer-stack",
            "https://github.com/storytold/texturecraft#readme",
          ],
        },
        {
          name: "Smart materials",
          id: "smart-materials",
          values: ["verified", "verified"],
          note: "Both can use baked maps to place wear. Reusing a particular Painter asset in TextureCraft remains unconfirmed.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/smart-materials-and-masks",
            "https://github.com/storytold/texturecraft#readme",
          ],
        },
      ],
    },
    trial: {
      summary:
        "TextureCraft exported **five 1,024 × 1,024 PNGs**. The stroke appeared in base color, but the metallic and height maps stayed uniform.",
      method:
        "December 19, 2026 · We imported a UV tile into TextureCraft 0.7.3 for the web and painted one stroke. All three ZIP exports matched byte for byte. We didn’t test the desktop edition or Substance 3D Painter.",
      source: "cad/README.md",
      runs: [
        {
          app: "TextureCraft",
          tasks: [
            {
              task: "Import a UV tile, paint one stroke and export maps",
              ms: [14193.1, 15082, 13852.7],
            },
          ],
        },
      ],
      images: [
        {
          app: "TextureCraft",
          src: "/store-preview/workflows/cad-blank.webp",
          caption:
            "The imported tile before painting, shown in 3D and UV views.",
        },
        {
          app: "TextureCraft",
          src: "/store-preview/workflows/cad-stroke.webp",
          caption:
            "A single light stroke appears along the right edge in both views.",
        },
      ],
    },
    feedback: [
      {
        name: "Substance Painter",
        period: "2020–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [1, 2, 1],
          },
          {
            label: "Steam",
            counts: [6, 6, 4],
          },
        ],
        takeaway:
          "Artists liked **painting directly on detailed models** and moving work between Painter and Blender. Steam reviews raised concerns about licensing and opening files from newer versions. Some reported slowdowns with multiple large texture sets.",
        href: "substance-painter.md",
      },
      {
        name: "TextureCraft",
        period: "2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 4],
          },
          {
            label: "Reddit",
            counts: [0, 0, 1],
          },
        ],
        takeaway:
          "Four of five accounts came from **GitHub issues**, so problems dominate. One artist saw **harsher shadows after export**. Others flagged crashes and overlapping labels on Linux.",
        href: "texturecraft.md",
      },
    ],
  },
  superhuman: {
    grid: {
      apps: ["Superhuman", "Agent-Native Mail"],
      rows: [
        {
          name: "Gmail accounts",
          id: "gmail-accounts",
          values: ["verified", "verified"],
          note: "Both connect to multiple Gmail accounts. Agent-Native Mail brings those inboxes into one view.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Microsoft 365 mail",
          id: "microsoft-365-mail",
          values: ["verified", "missing"],
          note: "Superhuman supports Microsoft 365 accounts. Agent-Native Mail connects Gmail accounts only, so Microsoft 365 mail stays in another client.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
            "https://raw.githubusercontent.com/BuilderIO/agent-native/main/templates/mail/README.md",
          ],
        },
        {
          name: "Custom inbox splits",
          id: "custom-inbox-splits",
          values: ["verified", "verified"],
          note: "Superhuman turns a search into a separate inbox. In Mail, turn on Split inbox into tabs. One conversation can match more than one tab, so adding the counts can overstate the size of your inbox.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005636204941-Custom-Split-Inbox",
            "https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/mail/server/lib/inbox-tabs-server.ts#L133-L165",
          ],
        },
        {
          name: "Keyboard triage",
          id: "keyboard-triage",
          values: ["verified", "verified"],
          note: "In Agent-Native Mail, J and K move between messages, E archives and R replies.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005701270541-Keyboard-Shortcuts-in-Superhuman-Mail",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Draft replies",
          id: "draft-replies",
          values: ["verified", "verified"],
          note: "Superhuman can prepare replies automatically. In Agent-Native Mail, ask the agent to draft one from the open thread.",
          sources: [
            "https://superhuman.com/apps/mail",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
        {
          name: "Open tracking",
          id: "open-tracking",
          values: ["verified", "verified"],
          note: "Superhuman shows recent opens in a feed. Agent-Native Mail leaves tracking off by default. Before sending, go to Settings → Tracking and enable Track email opens or Track link clicks. Counts appear below the sent message once there’s activity.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005603745293-Read-Statuses-and-Recent-Opens-Feed",
            "https://github.com/BuilderIO/agent-native/blob/8053be697a781990d965b99998e1e2a1ed086ac8/templates/mail/app/pages/SettingsPage.tsx#L1319-L1359",
          ],
        },
        {
          name: "Inbox search",
          id: "inbox-search",
          values: ["verified", "verified"],
          note: "Superhuman’s Ask AI searches mail on Business and Enterprise plans. Agent-Native Mail can run one search across connected inboxes.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005676610829-Ask-AI",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
          ],
        },
      ],
    },
    trial: {
      summary:
        "Mail showed **one invoice in two tabs**. The Clients label and the Billing filter both matched. All counted the conversation once.",
      method:
        "December 20, 2026 · Nine offline checks used seven invented messages and Mail’s local inbox rules. We kept a draft, an archived message and a trashed message out of the inbox. We didn’t connect Gmail or test Superhuman.",
      source: "comms/inbox-tabs.md",
      runs: [
        {
          app: "Agent-Native Mail · reader component",
          tasks: [
            {
              task: "Expand invitation details on Dec 20",
              ms: [61.921, 62.438, 51.468, 66.116, 62.201, 61.281],
            },
            {
              task: "Reveal sender and recipient on Dec 19",
              ms: [
                71.66491700000006, 77.42620799999986, 85.82458299999962,
                51.48924999999963, 58.499665999999706,
              ],
            },
          ],
        },
      ],
      images: [
        {
          app: "Agent-Native Mail",
          src: "/store-preview/workflows/comms-mail-before.webp",
          caption:
            "The invitation shows only the sender’s first name in the isolated Mail reader.",
        },
        {
          app: "Agent-Native Mail",
          src: "/store-preview/workflows/comms-mail-after.webp",
          caption:
            "Expanding the header reveals both addresses and the time of the invitation.",
        },
      ],
    },
    feedback: [
      {
        name: "Superhuman",
        period: "2017–2025",
        sources: [
          {
            label: "Hacker News",
            counts: [13, 15, 13],
          },
        ],
        takeaway:
          "Users said **keyboard shortcuts** helped them clear busy inboxes quickly. One reviewer liked the app after a month but couldn’t justify paying for the whole team. Others missed seeing multiple accounts in one inbox.",
        href: "superhuman.md",
      },
    ],
  },
  tableplus: {
    grid: {
      apps: ["TablePlus", "DBeaver"],
      rows: [
        {
          name: "Database connections",
          id: "database-connections",
          values: ["verified", "verified"],
          note: "Both cover PostgreSQL, MySQL and SQLite. Check the driver for each less common engine before moving saved connections.",
          sources: [
            "https://tableplus.com/mac",
            "https://github.com/dbeaver/dbeaver",
          ],
        },
        {
          name: "Review pending edits",
          id: "review-pending-edits",
          values: ["verified", "verified"],
          note: "TablePlus shows pending changes before you commit. In DBeaver, use the data editor’s SQL preview to inspect the statements.",
          sources: [
            "https://tableplus.com/mac",
            "https://dbeaver.com/docs/dbeaver/Data-Viewing-and-Editing/",
          ],
        },
        {
          name: "Production safeguards",
          id: "production-safeguards",
          values: ["verified", "verified"],
          note: "TablePlus Safe Mode can prompt before a query runs. DBeaver lets you set SQL confirmation rules by connection type.",
          sources: [
            "https://tableplus.com/docs/gui-tools/code-review-and-safemode/safe-mode",
            "https://dbeaver.com/docs/dbeaver/Connection-Types/",
          ],
        },
        {
          name: "SQL completion",
          id: "sql-completion",
          values: ["verified", "verified"],
          note: "DBeaver can suggest table and column names as you type, so you can keep writing queries without opening the schema tree.",
          sources: [
            "https://tableplus.com/mac",
            "https://dbeaver.com/docs/dbeaver/SQL-Assist-and-Auto-Complete/",
          ],
        },
        {
          name: "Row filters",
          id: "row-filters",
          values: ["verified", "verified"],
          note: "TablePlus offers multiple filter controls. DBeaver also accepts a condition directly above the results.",
          sources: [
            "https://tableplus.com/mac",
            "https://dbeaver.com/docs/dbeaver/Data-Filters/",
          ],
        },
        {
          name: "CSV export",
          id: "csv-export",
          values: ["verified", "verified"],
          note: "Both can save query results as CSV. DBeaver’s export wizard lets you set the delimiter and encoding.",
          sources: [
            "https://tableplus.com/mac",
            "https://dbeaver.com/docs/dbeaver/Data-export/",
          ],
        },
        {
          name: "Schema diagrams",
          id: "schema-diagrams",
          values: ["verified", "verified"],
          note: "Both show foreign keys. DBeaver also lets you build a custom diagram for a subset of tables.",
          sources: [
            "https://tableplus.com/mac",
            "https://dbeaver.com/docs/dbeaver/ER-Diagrams/",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "desktop", apps: ["DBeaver", "TablePlus"] },
      scope:
        "TablePlus showed all 20 regional totals **23–39 ms sooner** in six paired runs. For the 20 largest purchases, each app finished first three times.",
      summary:
        "We timed each Mac app from Command-Return until the headings and all 20 rows matched the expected result. Both queried the same 100,000 synthetic orders locally. For the largest purchases, the widest lead was 9.61 ms for DBeaver and 16.18 ms for TablePlus. Both returned the same rows in the same order.",
      method:
        "December 20, 2026 · M5 Pro · TablePlus 27.5.0 (862), SQLite 3.54.1 · DBeaver Community 26.3.0, SQLite JDBC 3.55.0.0. Both used in-memory temporary storage. After warm-up we alternated the starting app after each valid pair. We excluded three pairs for uneven disk traffic. Times include drawing the grid and capturing the frame. The earlier CSV export test used a different clock and is reported separately in the methodology.",
      source: "sql/README.md",
      runs: [
        {
          app: "DBeaver",
          tasks: [
            {
              task: "Group orders by region",
              attempts: 7,
              ms: [
                114.899875, 126.048292, 119.154291, 124.677291, 119.002292,
                115.092958,
              ],
            },
            {
              task: "Show the 20 largest purchases",
              attempts: 8,
              ms: [
                82.565416, 103.289792, 102.976709, 102.179, 89.842959,
                83.825083,
              ],
            },
          ],
        },
        {
          app: "TablePlus",
          tasks: [
            {
              task: "Group orders by region",
              attempts: 7,
              ms: [
                91.5625, 93.687875, 79.94575, 93.393166, 94.087792, 90.846208,
              ],
            },
            {
              task: "Show the 20 largest purchases",
              attempts: 8,
              ms: [
                87.721042, 88.973042, 86.793417, 88.712208, 99.453209, 88.80275,
              ],
            },
          ],
        },
      ],
      images: [
        {
          app: "DBeaver",
          src: "/store-preview/workflows/sql-db-after.webp",
          caption:
            "DBeaver groups 100,000 orders by region. Each row shows the order count and sales in cents.",
        },
        {
          app: "TablePlus",
          src: "/store-preview/workflows/sql-tp-query.webp",
          caption:
            "TablePlus shows the same regional totals without thousands separators.",
        },
      ],
    },
    feedback: [
      {
        name: "TablePlus",
        period: "2019–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [26, 11, 4],
          },
        ],
        takeaway:
          "People liked **quick filters and edits in the grid**. Some switched tools to manage permissions or missed shortcuts for selecting columns.",
        href: "tableplus.md",
      },
      {
        name: "DBeaver",
        period: "2015–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [26, 9, 13],
          },
        ],
        takeaway:
          "People used **one free client across databases** to inspect tables, map relationships and query local files. Some SQLite users had to refresh connections to see changes.",
        href: "dbeaver.md",
      },
    ],
  },
  tinypng: {
    grid: {
      apps: ["TinyPNG", "Squoosh"],
      rows: [
        {
          name: "Local compression",
          id: "local-compression",
          values: ["missing", "verified"],
          note: "TinyPNG temporarily stores uploaded images. Squoosh processes the image on your device.",
          sources: [
            "https://tinypng.com/privacy",
            "https://github.com/GoogleChromeLabs/squoosh#privacy",
          ],
        },
        {
          name: "Batch compression",
          id: "batch-uploads",
          mod: "Compress multiple images",
          values: ["verified", "mod"],
          note: "TinyPNG accepts multiple uploads. Standard Squoosh opens one image at a time. In Agent-Native, the optional Compress multiple images mod accepts several photos and saves the JPEGs individually or together in a ZIP.",
          sources: [
            "https://tinypng.com/compress/png",
            // Single-image editor: https://github.com/GoogleChromeLabs/squoosh/blob/e8d35e0/src/client/initial-app/App/index.tsx
            "https://www.agent-native.com/apps/mods/squoosh-batch-compression/",
          ],
        },
        {
          name: "PNG compression",
          id: "png-compression",
          values: ["verified", "verified"],
          note: "TinyPNG can reduce the palette while keeping transparency. Squoosh offers the OxiPNG encoder.",
          sources: [
            "https://tinypng.com/compress/png",
            "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/oxiPNG/shared/meta.ts",
          ],
        },
        {
          name: "Resize during compression",
          id: "resize-during-compression",
          values: ["verified", "verified"],
          note: "TinyPNG documents resize settings in its developer API. Squoosh has a resize control in the editor.",
          sources: [
            "https://tinypng.com/developers/reference",
            "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/processors/resize/shared/meta.ts",
          ],
        },
        {
          name: "WebP conversion",
          id: "webp-conversion",
          values: ["verified", "verified"],
          note: "TinyPNG can convert uploads automatically. In Squoosh, choose WebP as the output encoder.",
          sources: [
            "https://tinypng.com/",
            "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/webP/shared/meta.ts",
          ],
        },
        {
          name: "AVIF conversion",
          id: "avif-conversion",
          values: ["verified", "verified"],
          note: "Both can produce AVIF files. Check fine text at its final display size before replacing the original.",
          sources: [
            "https://tinypng.com/",
            "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/avif/shared/meta.ts",
          ],
        },
        {
          name: "JPEG compression",
          id: "jpeg-compression",
          values: ["verified", "verified"],
          note: "TinyPNG optimizes uploaded JPEGs automatically. Squoosh exposes MozJPEG quality settings.",
          sources: [
            "https://tinypng.com/developers/reference",
            "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/client/index.tsx",
          ],
        },
      ],
    },
    trial: {
      summary:
        "Squoosh’s **lossless PNG was 31 KB smaller** than the 256-color version of our gradient. For the landscape JPEG, lowering quality from 75 to 55 cut another 33 KB.",
      method:
        "December 19–20, 2026 · Squoosh’s optional Limit size mod kept the red panda photo at 3,872 × 2,592 and reduced it from 862,478 to 198,558 bytes at JPEG quality 17. All five finished downloads met the 200,000-byte target. We used standard Squoosh for the two 1,280 × 800 images. TinyPNG rejected those two files. We used different originals for the paired downloads below.",
      source: "visual/README.md",
      runs: [
        {
          app: "Squoosh",
          tasks: [
            {
              task: "Download a lossless PNG",
              ms: [1866.52, 1841.36, 2346.41, 1824.55, 1830.47, 2330.99],
              attempts: 6,
            },
            {
              task: "Reduce to 256 colors and download",
              ms: [2347.68, 2359.87, 2346.03, 2337.68, 2342.14, 2359],
              attempts: 6,
            },
            {
              task: "Download a JPEG at quality 75",
              ms: [815.38, 341.09, 330.91, 328.8, 344.26, 331.5],
              attempts: 6,
            },
            {
              task: "Change to quality 55 and download",
              ms: [511.16, 502.79, 503.81, 507, 500.33, 505.03],
              attempts: 6,
            },
          ],
        },
        {
          app: "Squoosh with Limit size",
          tasks: [
            {
              task: "Fit a JPEG under 200 KB",
              ms: [3834.3, 3538.6, 3568.9, 3747.8, 3773.4],
            },
          ],
        },
      ],
      images: [
        {
          app: "Squoosh",
          src: "/store-preview/workflows/visual-sq-before.webp",
          caption:
            "The bundled red panda photo at quality 75 produced an 862,478-byte JPEG.",
        },
        {
          app: "Squoosh",
          src: "/store-preview/workflows/visual-sq-after.webp",
          caption:
            "At quality 17, the JPEG kept its original 3,872 × 2,592 dimensions. Look at the fur to judge the trade-off.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["TinyPNG", "Squoosh"] },
        metric: "Compressing and saving an image",
        scope:
          "We paused half a second before each action. Saving from Squoosh took three extra actions in Safari. Those pauses alone account for 1.5 seconds of the 1.51-second JPEG gap. These times include saving and transfer, so they can’t tell us which encoder is faster.",
        summary:
          "Squoosh made the smaller JPEG, saving 92% versus 86%. TinyPNG made the smaller transparent PNG, saving 72% versus 67%. Both preserved the original dimensions and the PNG’s soft edges.",
        method:
          "December 21, 2026 · Apple M2 Pro · Safari 26.5.2 on macOS 26.5.2. We timed TinyPNG Web Free and standard Squoosh from confirming the input file until the download finished. We kept three pairs per image after verifying dimensions, format, image quality and at least 20% savings. We also checked PNG transparency.",
        source: "visual/compression.md",
        runs: [
          {
            app: "TinyPNG",
            tasks: [
              {
                task: "Compress and save a JPEG",
                ms: [2407.553875, 2244.251417, 2248.575333],
                attempts: 5,
              },
              {
                task: "Compress and save a transparent PNG",
                ms: [1876.361375, 1997.386208, 1907.351583],
                attempts: 5,
              },
            ],
          },
          {
            app: "Squoosh",
            tasks: [
              {
                task: "Compress and save a JPEG",
                ms: [3759.272875, 3776.843584, 3735.805625],
                attempts: 5,
              },
              {
                task: "Compress and save a transparent PNG",
                ms: [5844.019042, 5876.4345, 6127.6985],
                attempts: 5,
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "TinyPNG",
        period: "2012–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [13, 5, 4],
          },
          {
            label: "Kanakugi",
            counts: [1, 0, 0],
          },
          {
            label: "Karada Cafe",
            counts: [1, 0, 0],
          },
          {
            label: "MSWhite Blog",
            counts: [1, 0, 0],
          },
          {
            label: "Negi-note",
            counts: [0, 1, 0],
          },
          {
            label: "Netexl Blog",
            counts: [1, 0, 0],
          },
        ],
        takeaway:
          "People liked **shrinking transparent graphics with little effort**. Some saw artifacts in gradients or avoided uploading sensitive images. The oldest reports date to 2012, when the service focused on PNG files.",
        href: "tinypng.md",
      },
      {
        name: "Squoosh",
        period: "2018–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [20, 3, 5],
          },
          {
            label: "GitHub",
            counts: [0, 1, 5],
          },
          {
            label: "Daifuku Diary",
            counts: [1, 0, 0],
          },
          {
            label: "DEV Community",
            counts: [0, 1, 0],
          },
          {
            label: "FC2 Blog",
            counts: [1, 0, 0],
          },
          {
            label: "note.com",
            counts: [0, 1, 0],
          },
        ],
        takeaway:
          "People liked **tuning compression for a single image** in the browser. Repeating the same steps across a folder was a frustration. Some of the reports describe specific encoder bugs.",
        href: "squoosh.md",
      },
    ],
  },
  tldraw: {
    grid: {
      apps: ["tldraw", "Excalidraw"],
      rows: [
        {
          name: "Live collaboration",
          id: "live-collaboration",
          values: ["verified", "verified"],
          note: "tldraw lets guests join as editors or viewers. Excalidraw’s hosted rooms encrypt the shared drawing end to end.",
          sources: [
            "https://tldraw.dev/blog/whats-new-2025",
            "https://github.com/excalidraw/excalidraw",
          ],
        },
        {
          name: "Multiple pages",
          id: "multiple-pages",
          values: ["verified", "partial"],
          note: "tldraw remembers a separate view for each page. Excalidraw frames divide up one shared scene.",
          sources: [
            "https://tldraw.dev/sdk-features/pages",
            "https://github.com/excalidraw/excalidraw",
          ],
        },
        {
          name: "Read-only sharing",
          id: "read-only-sharing",
          values: ["verified", "partial"],
          note: "tldraw lets guests view a board without editing it. Free Excalidraw shares a fixed snapshot. Readers can edit their own copies. Anyone who joins the live room can edit the shared drawing.",
          sources: [
            "https://tldraw.dev/blog/whats-new-2025",
            "https://github.com/excalidraw/excalidraw/blob/9743fa54f920249a594305c9306e8204b6dbeaf7/excalidraw-app/share/ShareDialog.tsx#L174-L225",
          ],
        },
        {
          name: "Connected arrows",
          id: "connected-arrows",
          values: ["verified", "verified"],
          note: "After we reloaded our Plan → Review → Ship board offline, both editors kept each end of both arrows attached to the correct box.",
          sources: [
            evidenceUrl.replace(
              "/README.md",
              "/fieldwork/boards/flow.md#board-reload",
            ),
            evidenceUrl.replace(
              "/README.md",
              "/fieldwork/boards/flow.md#board-reload",
            ),
          ],
        },
        {
          name: "Freehand drawing",
          id: "freehand-drawing",
          values: ["verified", "verified"],
          note: "Use the draw tool in tldraw or free-draw in Excalidraw to sketch over a diagram.",
          sources: [
            "https://tldraw.dev/sdk-features/draw-shape",
            "https://github.com/excalidraw/excalidraw",
          ],
        },
        {
          name: "Image export",
          id: "image-export",
          values: ["verified", "verified"],
          note: "Both PNGs looked unchanged offline. The tldraw SVG included its handwriting font. The Excalidraw SVG showed plain text until we supplied the font separately.",
          sources: [
            evidenceUrl.replace(
              "/README.md",
              "/fieldwork/boards/flow.md#standalone-images",
            ),
            evidenceUrl.replace(
              "/README.md",
              "/fieldwork/boards/flow.md#standalone-images",
            ),
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "web-first", apps: ["tldraw", "Excalidraw"] },
      scope:
        "On a board with 96 rectangles, **tldraw exported the PNG faster** and **Excalidraw reloaded faster** in all six pairs. After a warm offline reload, each editor restored its own 96 rectangle IDs and positions.",
      metric: "Export and reload speed",
      summary:
        "We timed export from opening the menu through decoding the saved PNG. Both images passed checks at all 96 positions. Padding and stroke styles differed. Excalidraw already showed a preview when its download button appeared. From that point on, it finished faster in every pair.",
      method:
        "December 20, 2026 · Apple M2 Pro · Chromium Headless 156 · tldraw 5.7.0 and Excalidraw 6917251. We alternated which editor went first in signed-out sessions with a warm cache and network access blocked. We excluded drawing from the grade because replaying the same inputs on a static image took about 99% as long. The screenshots show a separate five-object check from December 19 on an M4 Max in Chromium 159.",
      source: "boards/README.md",
      runs: [
        {
          app: "tldraw",
          tasks: [
            {
              task: "Export 96 rectangles as PNG",
              ms: [330.172, 350.735, 340.087, 354.022, 363.86, 356.265],
            },
            {
              task: "Reload 96 rectangles from a warm cache",
              ms: [255.452, 248.265, 265.985, 266.524, 268.152, 254.718],
            },
          ],
        },
        {
          app: "Excalidraw",
          tasks: [
            {
              task: "Export 96 rectangles as PNG",
              ms: [544.486, 540.361, 546.122, 549.116, 541.739, 546.366],
            },
            {
              task: "Reload 96 rectangles from a warm cache",
              ms: [146.722, 149.289, 148.717, 147.385, 149.186, 146.736],
            },
          ],
        },
      ],
      images: [
        {
          app: "tldraw",
          src: "/store-preview/workflows/db-tldraw.webp",
          caption:
            "tldraw reopened the order flow with all three labels and both arrows.",
        },
        {
          app: "Excalidraw",
          src: "/store-preview/workflows/db-excalidraw.webp",
          caption:
            "Excalidraw restored the same five objects in the original browser.",
        },
      ],
    },
    feedback: [
      {
        name: "tldraw",
        period: "2021–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 0, 5],
          },
          {
            label: "Hacker News",
            counts: [16, 11, 14],
          },
        ],
        takeaway:
          "People liked **sketching with a pen** and sharing a board without setup. Some struggled to recover work. Of 41 Hacker News reports, 23 date to the November 2021 launch.",
        href: "tldraw.md",
      },
      dedicatedFeedback("Excalidraw"),
    ],
  },
  todoist: {
    grid: {
      apps: ["Todoist", "Super Productivity"],
      rows: [
        {
          name: "Task timers",
          id: "task-timers",
          values: ["partial", "verified"],
          note: "Todoist documents a Clockify integration. Super Productivity tracks time directly on each task.",
          sources: [
            "https://www.todoist.com/help/todoist/integrations/use-clockify-with-todoist-QxQo2oJN",
            "https://www.agent-native.com/apps/store/super-productivity/",
          ],
        },
        {
          name: "Daily planning",
          id: "daily-planning",
          values: ["verified", "verified"],
          note: "Todoist groups upcoming work by date. Super Productivity lets you block time for tasks in a daily planner.",
          sources: [
            "https://www.todoist.com/features",
            "https://www.agent-native.com/apps/store/super-productivity/",
          ],
        },
        {
          name: "Recurring tasks",
          id: "recurring-tasks",
          values: ["verified", "verified"],
          note: "Super Productivity lets you skip a holiday without changing the rest of a repeating schedule.",
          sources: [
            "https://www.todoist.com/pricing",
            "https://super-productivity.com/docs/explanation/repeating-tasks/",
          ],
        },
        {
          name: "Reminders",
          id: "reminders",
          values: ["verified", "verified"],
          note: "Todoist includes automatic reminders and charges for custom ones. Super Productivity lets you set a reminder when scheduling a task.",
          sources: [
            "https://www.todoist.com/pricing",
            "https://super-productivity.com/docs/how-to/manage-scheduled-tasks/",
          ],
        },
        {
          name: "Project lists",
          id: "project-lists",
          values: ["verified", "verified"],
          note: "Both organize tasks by project. The Store version of Super Productivity saves tasks on this device and can’t connect to outside sync services.",
          sources: [
            "https://www.todoist.com/features",
            "https://www.agent-native.com/apps/store/super-productivity/",
          ],
        },
        {
          name: "Team assignments",
          id: "team-assignments",
          values: ["verified", "missing"],
          note: "Todoist lets you assign tasks to teammates. The local Store edition of Super Productivity 20.3.2 blocks the connection to Plainspace that assignments require.",
          sources: [
            "https://www.todoist.com/features",
            "https://github.com/super-productivity/super-productivity/blob/6b023e11b87c2e5087950ac203eea941e4d79ade/docs/wiki/2.07-Manage-Task-Integrations.md#L80-L101",
          ],
        },
      ],
    },
    trial: {
      summary:
        "Super Productivity’s **Quick Add creates a separate task for each entry**. You can enter several in succession and schedule them individually later.",
      method:
        "December 19, 2026 · In Super Productivity web 20.4.0 we added three tasks with Enter, pressed Escape and checked that the composer closed and all three labels appeared.",
      source: "notes/README.md",
      runs: [
        {
          app: "Super Productivity",
          tasks: [
            {
              task: "Add three tasks and close quick add",
              ms: [135.49, 106.98, 147.25, 172.77, 223.86],
            },
          ],
        },
      ],
      images: [
        {
          app: "Super Productivity",
          src: "/store-preview/workflows/notes-super.webp",
          caption:
            "Today shows the three survey tasks in a separate replay with the onboarding hint dismissed.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Todoist", "Super Productivity"] },
        metric: "Selecting text in a new task",
        scope:
          "The median gaps were under 5 ms. Neither app had a clear advantage. We tested selection feedback before saving a task.",
        summary:
          "In both Mac apps we selected the rest of the title, then tested leaving just the period outside the selection. Both drafts were discarded.",
        method:
          "December 21, 2026 · M4 Max · Todoist 9.37.0 (12392) and Super Productivity 20.3.2 for Mac. Each shortcut had six verified pairs in an open task form. This check excludes saving and syncing. We alternated which app went first after warmup and timed input through the second matching screen capture.",
        source: "notes/todoist-selection.md",
        runs: [
          {
            app: "Todoist",
            tasks: [
              {
                task: "Select to the end of the title",
                ms: [
                  27.266542, 27.848791, 23.777875, 28.741541, 27.427917,
                  26.19975,
                ],
              },
              {
                task: "Leave out the final period",
                ms: [
                  26.251292, 28.126125, 37.5715, 38.934541, 40.271541, 32.4565,
                ],
              },
            ],
          },
          {
            app: "Super Productivity",
            tasks: [
              {
                task: "Select to the end of the title",
                ms: [
                  29.418291, 31.215667, 31.446667, 29.119459, 30.766625,
                  40.398958,
                ],
              },
              {
                task: "Leave out the final period",
                ms: [
                  32.013458, 29.234417, 31.310958, 26.129625, 28.1355,
                  37.425208,
                ],
              },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Todoist",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [34, 10, 3],
          },
        ],
        takeaway:
          "People used **quick entry and recurring tasks** to keep track of everyday commitments for years. Some struggled to reschedule repeat tasks or manage several items at once.",
        href: "todoist.md",
      },
      {
        name: "Super Productivity",
        period: "2020–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 15],
          },
          {
            label: "Hacker News",
            counts: [2, 1, 0],
          },
          { label: "Mac App Store", counts: [16, 6, 0] },
          { label: "Lemmy", counts: [4, 2, 3] },
          { label: "AlternativeTo", counts: [1, 0, 0] },
        ],
        takeaway:
          "People used the **task timer** to see where their workday went. Some synced tasks across devices with Dropbox or WebDAV. One person could no longer edit tasks after syncing a local file through Nextcloud. The Store version keeps tasks on one device.",
        href: "super-productivity.md",
      },
    ],
  },
  typora: {
    grid: {
      apps: ["Typora", "StackEdit"],
      rows: [
        {
          name: "Live formatting",
          id: "live-formatting",
          values: ["verified", "verified"],
          note: "Typora renders formatting in place. StackEdit keeps source and preview side by side and scrolls them together.",
          sources: [
            "https://support.typora.io/Quick-Start/",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Markdown tables",
          id: "markdown-tables",
          values: ["verified", "verified"],
          note: "Typora lets you resize tables by dragging. StackEdit renders table syntax through GitHub Flavored Markdown.",
          sources: ["https://typora.io/", "https://stackedit.io/"],
        },
        {
          name: "Math equations",
          id: "math-equations",
          values: ["verified", "verified"],
          note: "Both render LaTeX expressions. Check one of your longer equations before moving a technical document.",
          sources: [
            "https://support.typora.io/Markdown-Reference/",
            "https://github.com/benweet/stackedit/blob/master/src/data/welcomeFile.md",
          ],
        },
        {
          name: "Flowcharts",
          id: "flowcharts",
          values: ["verified", "verified"],
          note: "Typora’s diagram extension may need enabling. StackEdit renders flowcharts beside the source.",
          sources: [
            "https://support.typora.io/Draw-Diagrams-With-Markdown/",
            "https://github.com/benweet/stackedit/blob/master/src/data/welcomeFile.md",
          ],
        },
        {
          name: "HTML output",
          id: "html-output",
          values: ["verified", "verified"],
          note: "Both editors export HTML files. In StackEdit, choose Import/export → Export as HTML to save a local copy.",
          sources: [
            "https://support.typora.io/Quick-Start/",
            "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/components/menus/ImportExportMenu.vue#L81-L113",
          ],
        },
        {
          name: "Shared drafts",
          id: "shared-drafts",
          values: ["unknown", "missing"],
          note: "Typora recommends syncing Markdown files through services such as iCloud Drive. We couldn’t verify live co-editing in stable Typora, so take turns editing the file. The Store edition of StackEdit can’t sync a shared draft. Export a Markdown copy for the next writer.",
          sources: ["https://support.typora.io/Sync/", "https://stackedit.io/"],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["Typora", "StackEdit"] },
      metric: "Navigating and copying a long report",
      scope:
        "StackEdit reached the last line sooner in all five accepted pairs. Both editors copied the complete text in three accepted pairs. We left speed ungraded because the disk activity limits were set after we saw spikes.",
      summary:
        "We opened the same 302-paragraph report in each editor. Command-Down took us to the last line. We timed the first frame showing its final position and confirmed it in a second frame. To copy the report we pressed Command-A, waited 80 ms, pressed Command-C and checked every character on the clipboard.",
      method:
        "December 21, 2026 · M2 Pro · macOS 26.5.2 · Typora 1.14.18 for Mac and StackEdit 5 in Safari 26.5.2. We alternated the starting app after warmup. Times include scrolling animation or the fixed selection delay. We rejected whole pairs for paging, high disk activity or incorrect text.",
      source: "notes/typora.md",
      runs: [
        {
          app: "Typora",
          tasks: [
            {
              task: "Jump to the last line",
              attempts: 8,
              ms: [425.358, 427.422, 448.117, 421.27, 425.243],
            },
            {
              task: "Copy the entire report",
              attempts: 12,
              ms: [202.374, 213.954, 204.518],
            },
          ],
        },
        {
          app: "StackEdit",
          tasks: [
            {
              task: "Jump to the last line",
              attempts: 8,
              ms: [19.981, 20.172, 22.133, 21.017, 42.148],
            },
            {
              task: "Copy the entire report",
              attempts: 12,
              ms: [123.854, 120.215, 121.298],
            },
          ],
        },
      ],
      images: [],
    },
    additionalTrials: [
      {
        summary:
          "StackEdit **shows Markdown beside the formatted note**, so you can see which characters turn a line into a heading or a bullet.",
        method:
          "December 19–20, 2026 · In StackEdit 5.15.4 we checked the heading, bold text and final bullet after replacing the welcome text. We also verified a 100-paragraph paste and five undos. The Notion guide shares these checks.",
        source: "notes/README.md",
        runs: [
          {
            app: "StackEdit",
            tasks: [
              {
                task: "Paste and verify 100 paragraphs",
                ms: [125.05, 128.59, 128.24, 128.3, 128.46, 127.94],
              },
              {
                task: "Undo five insertions and verify text",
                ms: [187.62, 183.46, 171.9, 176.33, 180.84, 179.84],
              },
              {
                task: "Replace welcome text and render Markdown",
                ms: [169.37, 119.8, 151.33, 140.33, 117.8],
              },
            ],
          },
        ],
        images: [
          {
            app: "StackEdit",
            src: "/store-preview/workflows/notes-stack.webp",
            caption:
              "StackEdit shows the Markdown on the left and the formatted checklist on the right while offline.",
          },
        ],
      },
    ],
    feedback: [
      {
        name: "Typora",
        period: "2019–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [34, 21, 2],
          },
        ],
        takeaway:
          "Users liked **in-place Markdown rendering** and editing ordinary files in synced folders. Criticism was scattered, with individual reports of **long-document glitches**, limited file organization and difficulty editing together.",
        href: "typora.md",
      },
      {
        name: "StackEdit",
        period: "2013–2026",
        sources: [
          {
            label: "GitHub",
            counts: [1, 0, 8],
          },
          {
            label: "Hacker News",
            counts: [20, 6, 4],
          },
        ],
        takeaway:
          "Readers liked **live Markdown previews**, math support and saving work to Drive or GitHub. In one early report, following a link to a heading scrolled both the editor and the preview to that section. **Mobile editing** and sync occasionally disrupted typing. GitHub issues overrepresent bugs in this mixed sample.",
        href: "stackedit.md",
      },
    ],
  },
  warp: {
    grid: {
      apps: ["Warp", "Ghostty"],
      rows: [
        {
          name: "Command blocks",
          id: "command-blocks",
          values: ["verified", "partial"],
          note: "Warp lets you copy a command with its output or filter the lines in that block. With shell integration, Ghostty can select one command’s output. Its search covers the terminal history.",
          sources: [
            "https://docs.warp.dev/terminal/blocks/",
            "https://ghostty.org/docs/features/shell-integration",
          ],
        },
        {
          name: "Shareable output links",
          id: "shareable-output-links",
          values: ["verified", "missing"],
          note: "Warp creates a link to a block. Ghostty can save output to a local file, which you can share separately.",
          sources: [
            "https://docs.warp.dev/terminal/blocks/block-sharing/",
            "https://github.com/ghostty-org/ghostty/blob/83fb95624b0439ee660c2679b43b38c8b63769cd/src/Surface.zig#L5944-L5975",
          ],
        },
        {
          name: "Output search",
          id: "output-search",
          values: ["verified", "verified"],
          note: "Warp can narrow a regex search to a block. Ghostty opens a search field for the terminal.",
          sources: [
            "https://docs.warp.dev/terminal/blocks/find/",
            "https://ghostty.org/docs/config/keybind/reference",
          ],
        },
        {
          name: "Split panes",
          id: "split-panes",
          values: ["verified", "verified"],
          note: "Both split a window into panes. Ghostty lets you bind a direction or let the pane dimensions decide.",
          sources: [
            "https://docs.warp.dev/terminal/windows/split-panes/",
            "https://ghostty.org/docs/config/keybind/reference",
          ],
        },
        {
          name: "Completion alerts",
          id: "completion-alerts",
          values: ["verified", "verified"],
          note: "Warp can notify you when a command needs input. Ghostty’s completion alerts are off by default and can be limited to unfocused terminals.",
          sources: [
            "https://docs.warp.dev/terminal/more-features/notifications/",
            "https://ghostty.org/docs/config/reference",
          ],
        },
        {
          name: "Command palette",
          id: "command-palette",
          values: ["verified", "verified"],
          note: "Both let you search for actions. Ghostty shows the assigned shortcuts alongside the results.",
          sources: [
            "https://docs.warp.dev/terminal/command-palette/",
            "https://ghostty.org/docs/config/keybind/reference",
          ],
        },
      ],
    },
    trial: {
      timing: { kind: "diagnostic", apps: ["Warp", "Ghostty"] },
      metric: "Find a line and copy earlier output",
      scope:
        "Both terminals found the line in about a third of a second. Copying took **123 ms in Warp and 169 ms in Ghostty**. The extra clicks in Ghostty account for the gap.",
      summary:
        "All eight copies contained exactly the three lines we wanted. Warp copied the selected block’s output. Ghostty used shell integration to select the output with a Command-triple-click.",
      method:
        "December 21, 2026 · M2 Pro, macOS 26.5.2 · Warp Stable 0.2026.12.16.08.18.00 and Ghostty 1.4.0. We alternated the order for four pairs per task. Find ended when the highlight appeared above 240 lines. Copy ended when the clipboard changed to the expected text. The script budgeted 48 ms for the four extra mouse events in Ghostty. We excluded both tasks from the speed grade.",
      source: "dev/terminal.md",
      runs: [
        {
          app: "Warp",
          tasks: [
            {
              task: "Find an offscreen line",
              ms: [326.873, 325.358, 314.895, 346.012],
            },
            {
              task: "Copy earlier output",
              ms: [122.637, 122.357, 128.824, 123.52],
            },
          ],
        },
        {
          app: "Ghostty",
          tasks: [
            {
              task: "Find an offscreen line",
              ms: [322.221, 321.277, 322.286, 318.256],
            },
            {
              task: "Copy earlier output",
              ms: [180.524, 166.05, 168.607, 169.62],
            },
          ],
        },
      ],
      images: [
        {
          app: "Ghostty",
          src: "/store-preview/workflows/dev-ghostty.webp",
          caption:
            "Ghostty shows all three orders and the $34.50 total for the two paid ones.",
        },
      ],
    },
    additionalTrials: [
      {
        timing: { kind: "diagnostic", apps: ["Ghostty"] },
        metric: "Launching Ghostty and running a script",
        summary:
          "The script returned the correct total on **all three launches**. We timed from launch until the result appeared on disk, including the time to run the script. We stopped at Warp’s welcome screen.",
        method:
          "December 19, 2026 · M4 Max, macOS 27.2 · Ghostty 1.4.0 ran with a clean configuration. We verified its output against the expected total. Warp 0.2026.12.16.08.18.00 was launched in an isolated profile. No AI tools were used. We retained all three times in field notes. The original event logs are unavailable. Background load was uncontrolled. From process launch we checked for the expected result on disk at roughly 100 ms intervals.",
        source: "dev/README.md#individual-local-timings-on-december-19",
        runs: [
          {
            app: "Ghostty",
            tasks: [
              { task: "Launch and run a local script", ms: [2354, 709, 1016] },
            ],
          },
        ],
        images: [],
      },
    ],
    feedback: [
      {
        name: "Warp",
        period: "July 2021–December 2026",
        sources: [
          { label: "Hacker News", counts: [58, 42, 50] },
          { label: "Lobsters", counts: [0, 2, 3] },
          { label: "Personal blog", counts: [2, 4, 0] },
          { label: "DEV Community", counts: [1, 1, 0] },
          { label: "Zenn", counts: [2, 1, 0] },
          { label: "Atomic Object", counts: [2, 2, 0] },
          { label: "Medium", counts: [1, 0, 0] },
          { label: "Substack", counts: [0, 1, 0] },
        ],
        takeaway:
          "Users liked **editing long commands** with familiar shortcuts, fast completions and output grouped by command. Some used AI to recall syntax. Others switched terminals after encountering sign-in prompts, high memory use or conflicts with their shell settings. Several disliked new tabs opening in agent mode.",
        href: "warp.md",
      },
      {
        name: "Ghostty",
        period: "May 2024–November 2026",
        sources: [
          { label: "Hacker News", counts: [84, 59, 72] },
          { label: "Lobsters", counts: [7, 5, 6] },
          { label: "Personal blog", counts: [6, 11, 0] },
        ],
        takeaway:
          "Users praised **fast rendering** on macOS and Linux and liked opening a terminal with one shortcut. Some Linux users reported slow starts or crashes. Others saw rendering glitches, high memory use or problems over SSH. Some who missed output search in earlier versions reported improvements.",
        href: "ghostty.md",
      },
    ],
  },
  word: {
    grid: {
      apps: ["Microsoft Word", "WordCraft"],
      rows: [
        {
          name: "Live coauthoring",
          id: "live-coauthoring",
          values: ["verified", "missing"],
          note: "Use a shared Word document when two editors need to work in the same paragraph at once.",
          sources: [
            "https://support.microsoft.com/en-us/word/word-features-comparison-word-for-the-web-vs-desktop",
            "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
          ],
        },
        {
          name: "Tracked changes",
          id: "tracked-changes",
          values: ["verified", "verified"],
          note: "Both editors let you accept or reject individual changes in a returned draft.",
          sources: [
            "https://support.microsoft.com/en-us/word/word-features-comparison-word-for-the-web-vs-desktop",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "Compare drafts",
          id: "compare-drafts",
          values: ["verified", "verified"],
          note: "If a reviewer forgot to track edits, compare the returned copy with the original.",
          sources: [
            "https://support.microsoft.com/en-gb/word/compare-document-differences-using-the-legal-blackline-option",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "VBA macros",
          id: "vba-macros",
          values: ["verified", "missing"],
          note: "WordCraft preserves macros in DOCM files but cannot run them to fill in a template.",
          sources: [
            "https://support.microsoft.com/en-us/word/word-features-comparison-word-for-the-web-vs-desktop",
            "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
          ],
        },
        {
          name: "Review comments",
          id: "review-comments",
          values: ["verified", "verified"],
          note: "WordCraft can show feedback in the margin or collect it in a separate pane.",
          sources: [
            "https://support.microsoft.com/en-us/word/word-features-comparison-word-for-the-web-vs-desktop",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "Offline writing",
          id: "offline-writing",
          values: ["verified", "verified"],
          note: "WordCraft keeps spelling and grammar checks available without a connection.",
          sources: [
            "https://support.microsoft.com/en-us/word/word-features-comparison-word-for-the-web-vs-desktop",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
        {
          name: "PDF export",
          id: "pdf-export",
          values: ["verified", "verified"],
          note: "Either editor can produce a fixed copy once the wording is final.",
          sources: [
            "https://support.microsoft.com/en-us/word/word-features-comparison-word-for-the-web-vs-desktop",
            "https://github.com/storytold/wordcraft#readme",
          ],
        },
      ],
    },
    additionalTrials: [docsNavigation],
    trial: {
      timing: { kind: "diagnostic", apps: ["Microsoft Word", "WordCraft"] },
      metric: "Editing a short report",
      scope:
        "Saving the revised report took a median of **239 ms in WordCraft** and **557 ms in Word for Mac**, including the file check. Both editors finished selecting the text by the first screenshot, so we couldn’t tell which responded first.",
      summary:
        "Both Mac editors **kept all seven paragraphs** with the revised heading. In a separate browser check, WordCraft flagged a missing font.",
      method:
        "December 20, 2026 · We opened local copies in Word for Mac 16.118.26121439 and WordCraft 0.21.0 for Mac. We checked the saved text twice and compared selection screenshots with reference images. Four of ten save pairs and four of twelve selection pairs passed the CPU and disk checks. Window sizes differed, which affects capture time. Only one task measured a verified save, so performance stays out of the grade.",
      source: "office/wordcraft.md#editing-a-short-report",
      runs: wordCraft.word,
      images: [
        {
          app: "Microsoft Word",
          src: "/store-preview/interfaces/local-word.webp",
          caption:
            "Word for Mac · The revised title begins with “Annual” and the saved text matches the original with that one addition.",
        },
        {
          app: "WordCraft",
          src: "/store-preview/interfaces/local-wordcraft.webp",
          caption:
            "WordCraft in Chrome · The revised title begins with “Annual” and the saved text matches the original with that one addition.",
        },
        {
          app: "Word for the web",
          src: "/store-preview/workflows/office-word.webp",
          caption:
            "Word for the web shows the revised heading and the survey’s two section headings.",
        },
        {
          app: "WordCraft",
          src: "/store-preview/workflows/office-wordcraft.webp",
          caption:
            "The saved DOCX reopened in WordCraft with “Annual” in the heading and a warning about a missing font.",
        },
      ],
    },
    feedback: [
      {
        name: "Microsoft Word",
        period: "2009–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [17, 3, 22],
          },
          {
            label: "Super User",
            counts: [1, 1, 45],
          },
          {
            label: "App Store",
            counts: [5, 2, 41],
          },
        ],
        takeaway:
          "Writers value **tracked edits** for exchanging contracts and mail merge for producing documents in batches. Mac reviewers report trouble opening paid accounts. **Super User** questions skew toward problems, including numbering and layout changes when moving text between files.",
        href: "microsoft-word.md",
      },
      {
        name: "WordCraft",
        period: "2026",
        sources: [
          { label: "GitHub", counts: [0, 1, 41] },
          { label: "Reddit", counts: [18, 13, 14] },
          { label: "Hacker News", counts: [5, 3, 1] },
        ],
        takeaway:
          "Writers like the quick startup and familiar controls. Some moved documents between Word and WordCraft with tables intact. Others found that comments disappeared, drawings shifted or a thesis gained a page.",
        href: "wordcraft.md",
      },
    ],
  },
};
export function storeFieldwork(locale: string, slug?: string) {
  const data = locale === "en-US" && slug ? reports[slug] : undefined;
  if (!data) return undefined;
  const base = evidenceUrl.replace("README.md", "fieldwork/");
  return {
    ...(data.grid && { grid: data.grid }),
    trial: publicTrial(data.trial, base),
    ...(data.additionalTrials && {
      additionalTrials: data.additionalTrials.map((trial) =>
        publicTrial(trial, base),
      ),
    }),
    ...(data.feedback
      ? {
          feedback: data.feedback.map((row) => ({
            ...row,
            href: new URL(row.href, base).href,
          })),
        }
      : {}),
  };
}
