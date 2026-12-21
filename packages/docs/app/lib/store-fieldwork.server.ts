import localOffice from "../../scripts/store-evidence/fieldwork/office/local.json";
import sharedOffice from "../../scripts/store-evidence/fieldwork/office/shared.json";
import {
  communitySample,
  pilotIds,
} from "../components/store-site/store-community-data";
import type {
  Fieldwork,
  Feedback,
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

// Send only the requested comparison to the browser.
const reports: Partial<Record<string, Fieldwork>> = {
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
          values: ["verified", "verified", "missing"],
          note: "Helio records MIDI from a keyboard. To record a vocal through a microphone, use Live or openDAW.",
          sources: [
            "https://www.ableton.com/en/live/compare-editions/",
            "https://opendaw.org/",
            "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
          ],
        },
        {
          name: "MIDI performance capture",
          id: "midi-performance-capture",
          values: ["verified", "verified", "verified"],
          note: "Helio can record a keyboard performance with F12. In openDAW you can capture MIDI alongside live audio.",
          sources: [
            "https://www.ableton.com/en/live/compare-editions/",
            "https://opendaw.org/",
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
        "openDAW preserved the clip’s two-second offset and all eight seconds of audio. Trim **245 ms of trailing silence** from the WAV before looping it.",
      method:
        "December 19, 2026 · M2 Pro · openDAW 0.5.2. We imported an eight-second mono WAV, moved it one bar and checked the stereo export from the download fallback. We couldn’t verify Helio 3.18’s MIDI workflow and didn’t run Ableton Live. Three runs per tested workflow on a shared Mac with uncontrolled background load. The separate December 20 trials timed a centered four-second clip from Export through the saved WAV in offline Chromium on the same M2 Pro. Both start positions preserved the audio. openDAW added 151 ms of silence at the end of these shorter exports.",
      source: "media/README.md",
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
        period: "2013–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [13, 2, 4],
          },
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
          note: "PdfCraft can recognize a page range or turn a folder of scans into searchable copies.",
          sources: [
            "https://www.adobe.com/acrobat/online/ocr-pdf.html",
            "https://github.com/storytold/pdfcraft#readme",
          ],
        },
        {
          name: "OCR corrections",
          id: "ocr-corrections",
          values: ["verified", "verified"],
          note: "Both flag uncertain words for review. PdfCraft can run recognition again on just the selected region.",
          sources: [
            "https://helpx.adobe.com/nz/acrobat/desktop/create-documents/scan-documents-to-pdfs/fix-scanned-text.html",
            "https://github.com/storytold/pdfcraft#readme",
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
          note: "PdfCraft supports basic digital signatures but cannot request a timestamp from a server.",
          sources: [
            "https://helpx.adobe.com/acrobat/desktop/e-sign-documents/fill-sign-documents/add-time-stamps.html",
            "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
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
        "**Acrobat web reached the requested page sooner** in all 11 retained pairs. In a separate test, PdfCraft rotated one page and kept all six lines of text in order.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153. We clicked the page arrows in Acrobat web and PdfCraft 0.23.2. The timer stopped at the first frame matching the page number and three regions of the document. We omitted four warmups, 63 pairs that failed checks and one pair missing key images. These results cover two pages of one file. The editing and file-opening tests below covered PdfCraft alone. December 19, 2026 · Apple M5 Pro · Chrome 159. In PdfCraft 0.23.2 we timed opening Organize pages through finishing the PDF download. We checked rotation and extracted text separately. Four runs included scripted pauses. On December 20, six runs per size on a shared M4 Max timed opening until a page marker appeared, then Organize pages through saving. The 60-page file required an extra screenshot check during rotation. All 12 PDFs kept every page and its text. Acrobat editing required sign-in.",
      source: "office/README.md#acrobat-web-and-pdfcraft",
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
    feedback: [
      {
        name: "Adobe Acrobat",
        period: "2015–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [7, 3, 9],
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
          values: ["verified", "missing", "missing"],
          note: "HyperFrames opens a project folder containing index.html. EffectCraft opens its own .ecproj files. Render the AEP composition in After Effects before reusing it in either editor.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/work-with-projects/after-effects-projects/projects.html",
            "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/utils/project.ts#L46-L72",
            "https://github.com/storytold/effectcraft",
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
          values: ["verified", "verified", "verified"],
          note: "HyperFrames renders an HTML composition to MP4. EffectCraft also offers ProRes 4444 with alpha for an overlay.",
          sources: [
            "https://helpx.adobe.com/after-effects/desktop/render-and-export/export-h-264-from-the-after-effects/exporting-h264-from-the-after-effects-render-queue.html",
            "https://github.com/heygen-com/hyperframes",
            "https://github.com/storytold/effectcraft",
          ],
        },
      ],
    },
    trial: {
      summary:
        "HyperFrames rendered an animated HTML title as a **four-second MP4**. EffectCraft’s PNG shows the title over video at one second, leaving full animation export unconfirmed.",
      method:
        "December 19, 2026 · M2 Pro · HyperFrames CLI 0.10.42 used one worker at 24 fps. We decoded the movie and checked its frame count, color patches and title pixels. In EffectCraft 0.26.0 we exported a frame at one second. We didn’t run After Effects. Three runs per tested workflow on a shared Mac with uncontrolled background load. We didn’t compare speeds.",
      source: "media/README.md",
      runs: [
        {
          app: "HyperFrames",
          tasks: [
            {
              task: "Render a four-second MP4",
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
    feedback: [
      {
        name: "Adobe After Effects",
        period: "2010–2026",
        sources: [
          {
            label: "Creative COW",
            counts: [0, 2, 17],
          },
          {
            label: "Hacker News",
            counts: [1, 1, 1],
          },
        ],
        takeaway:
          "Artists value the **effects library** for rotation, particle animation and product shots. Troubleshooting posts describe **plugin errors** after upgrades, maps that ignore motion or transforms and difficulty getting precise control over complex movement.",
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
      scope:
        "We moved between two values on each public chart, then moved away. These six pairs cover tooltip response on different datasets. Dashboard loading is timed separately.",
      summary:
        "Once both charts were visible, **PostHog changed the tooltip in 46 ms** at the median. Amplitude took 107 ms. Moving away hid the tooltip in 49 and 66 ms respectively.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. Six alternating pairs on two public dashboards. We moved between categories in Amplitude and dates in PostHog, then moved outside the plot. Each timer included two frames after the new value appeared or the tooltip disappeared. The separate M5 Pro chart load and next-day check cover only PostHog.",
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
          values: ["verified", "verified"],
          note: "Apple exports individual notes as PDF or Markdown. Memos bundles notes and attachments in a ZIP.",
          sources: [
            "https://support.apple.com/guide/notes/not201900c07/mac",
            "https://usememos.com/docs/usage/export-import",
          ],
        },
      ],
    },
    trial: {
      summary:
        "Anyone with the link can **read a public Memos checklist without signing in**. Check visibility before sharing a private note.",
      method:
        "Dec 19, 2026 (Pacific), Mac M4, macOS 27.2. Memos 26.11.3 arm64 ran outside Agent-Native in headless Chromium 159.0.8154.6. Five fresh browser contexts under uncontrolled shared system load. Timing began at navigation to the local /explore page and ended when both the heading and final list item were visible. Page load was included. Database setup and writing were excluded. Times include automation overhead. Only Memos was timed for this guide.",
      source: "notes/README.md",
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
          note: "Arc exports a list of links. Zen can read the original profile directly to rebuild Spaces, folders and pins.",
          sources: [
            "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
            "https://github.com/zen-browser/desktop/blob/1.26b/src/zen/migration/ZenProfileMigrators.sys.mjs#L89-L96",
          ],
        },
        {
          name: "Separate sign-ins",
          id: "separate-sign-ins",
          values: ["verified", "verified"],
          note: "Arc associates Spaces with profiles. In Zen, choose a default container for each workspace to separate accounts.",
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
      summary:
        "Zen **restored a manually pinned tab after all three restarts**. Automatic import of Arc Spaces remains unverified.",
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
          note: "SoundCraft has gates and a de-esser, but no built-in cleanup that learns a steady fan or hum from a noise-only selection and removes it. Clean the track in Audacity first, or use a plug-in.",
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
          values: ["verified", "verified", "verified"],
          note: "All three record audio. SoundCraft can keep each pass through a loop on its own playlist.",
          sources: [
            "https://helpx.adobe.com/audition/desktop/importing-recording-and-playing/recording-audio.html",
            "https://manual.audacityteam.org/man/recording.html",
            "https://github.com/storytold/soundcraft",
          ],
        },
        {
          name: "Volume automation",
          id: "volume-automation",
          values: ["verified", "verified", "verified"],
          note: "Draw an envelope to lower the music under a voice in Audacity. SoundCraft can also record your fader moves during playback.",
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
          note: "All three can deliver a WAV mix. SoundCraft can also bounce separate stems for another mixer.",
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
        "SoundCraft kept the full recording. Each channel in the stereo WAV was **3 dB below the mono source**.",
      method:
        "December 19, 2026 · M2 Pro · SoundCraft 0.21.0. We matched the entire source waveform against the exported WAV at 48 kHz. Audacity 4.0.2 stalled while checking plug-ins in this setup. We didn’t run Audition. Three runs per tested workflow on a shared Mac with uncontrolled background load. The separate December 20 trials timed a centered four-second clip from Export through the saved WAV in offline Chromium on the same M2 Pro. Both start positions preserved the audio. The centered 24-bit files kept the same 3 dB reduction.",
      source: "media/README.md",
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
    feedback: [
      {
        name: "Adobe Audition",
        period: "2008–2025",
        sources: [
          {
            label: "Creative COW",
            counts: [0, 1, 13],
          },
          {
            label: "Hacker News",
            counts: [12, 4, 3],
          },
        ],
        takeaway:
          "Editors used **multitrack controls** to clean up speech and keep music on the beat. Some had trouble separating voices or getting exported audio to play correctly.",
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
          values: ["verified", "partial"],
          note: "CADCraft reads and writes DWG, but its 2018 reader has only been tested on synthetic files.",
          sources: [
            "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5692ECA7-091D-446B-B946-BC8FF893E296.htm",
            "https://github.com/storytold/cadcraft#readme",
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
          note: "CADCraft reads DXF back to R12 and writes versions from 2000 through 2018.",
          sources: [
            "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5692ECA7-091D-446B-B946-BC8FF893E296.htm",
            "https://github.com/storytold/cadcraft#readme",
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
        "CADCraft’s DXF export **reflects Undo and Redo**. Restoring a deleted circle brought the file back to an exact match with the original.",
      method:
        "19 December 2026 · Shared Apple silicon Mac, macOS 27.2, uncontrolled load. CADCraft 0.21.0 standalone web build. Headless Chromium 156 timed the first pointer move through the DXF download event, including scripted pauses and screenshots. Desktop and the commercial alternative were untested.",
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
          values: ["verified", "partial"],
          note: "CapCut exports H.264 MP4. FilmCraft 0.21.1 for the web failed all three attempts. MOV worked, and a modified build exported MP4.",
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
          values: ["verified", "partial"],
          note: "CapCut recognizes speech on phones, desktop and web. FilmCraft needs a compatible desktop build and a downloaded speech model.",
          sources: [
            "https://www.capcut.com/help/how-to-recognise-subtitles",
            "https://github.com/storytold/filmcraft/blob/main/docs/transcripts.md",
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
        "FilmCraft **restored the title sooner** in all six pairs. The redo medians were about four milliseconds apart, too close to distinguish from capture overhead. In a separate export test, FilmCraft’s MOV kept the corrected caption and zooms. All three standard H.264 MP4 exports failed to start.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153. We timed the shortcut until the title clip appeared or disappeared in a timeline screenshot. We checked browser disk activity and system swap activity. Five retained pairs would have failed a stricter whole-disk check. CapCut showed an offline error and made blocked requests. We checked the timeline only. The following export test covered FilmCraft alone. December 19, 2026 · M2 Pro · FilmCraft 0.21.1 web editor. We changed a caption in a four-second video and checked the exported movie. The separate patched build disabled video encoder threads. Three runs per tested workflow on a shared Mac with uncontrolled background load.",
      source: "media/README.md#undo-and-redo-on-a-title-clip",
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
          note: "ChatGPT keeps reference files in a project. Open WebUI lets you attach a knowledge base to a chat or model.",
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
      summary:
        "Open WebUI **restored all three exchanges** in the same chat after a browser refresh. The replies came from a script, so model speed remains unmeasured.",
      method:
        "December 19, 2026 · M4 Max, macOS 27.2 · Open WebUI 0.14.3 ran locally with a scripted endpoint. We checked the saved turns after refreshing the browser. We didn’t run ChatGPT. Background load was uncontrolled. We timed Enter to the full reply appearing, including browser automation, in three consecutive turns.",
      source: "dev/README.md",
      runs: [
        {
          app: "Open WebUI",
          tasks: [{ task: "Show a scripted reply", ms: [223, 105, 85] }],
        },
      ],
      images: [
        {
          app: "Open WebUI",
          src: "/store-preview/workflows/dev-18785.webp",
          caption:
            "The three order summaries after reloading Open WebUI. The replies came from a test script.",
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
      scope:
        "We measured command-line tasks from launch to exit. Both clients received the same scripted instructions. No AI model ran. We haven’t measured typing latency in either desktop app.",
      metric: "Scripted CLI speed",
      summary:
        "Both clients **returned the right release tag and applied the same one-line fix** in every measured round. OpenCode also requested a title on each run.",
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
      summary:
        "T3 Code’s terminal **runs scripts before you connect an agent**. Conductor couldn’t open its database in a profile without a default keychain.",
      method:
        "December 19, 2026 · M4 Max, macOS 27.2 · T3 Code Beta 0.1.15 and Conductor 0.107.0. We checked the terminal output in three runs without a project or model. The isolated setup can affect startup. Background load was uncontrolled. The timer ran from Enter to detecting the correct result on disk, with checks every 20 ms. This includes starting Node.",
      source: "dev/README.md",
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
        sources: [{ label: "Hacker News", counts: [21, 6, 11] }],
        takeaway:
          "Developers used Conductor to give each agent its own worktree and copy local settings into each workspace. Some had trouble with Docker ports or with changes that spanned several repositories.",
        href: "conductor.md",
      },
      {
        name: "T3 Code",
        period: "2026",
        sources: [{ label: "Hacker News", counts: [20, 2, 3] }],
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
      summary:
        "DataGrip and DBeaver exported **all 20 regional totals correctly** from 100,000 orders. DBeaver quoted the CSV headers, which matters for scripts that compare raw files.",
      method:
        "December 19, 2026 · M5 · macOS 27.2 · DataGrip 2026.3.2 and DBeaver Community 26.3.0. The export study also includes TablePlus. Its separate query test measures time to a visible result grid. Three saves per app after a warm-up, from the final click to the file’s modification time. This excludes query and setup time. Background load varied.",
      source: "sql/README.md",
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
          values: ["partial", "partial"],
          note: "dbdiagram.io requires a paid host for coediting. drawDB offers live cursors on its hosted Team plan.",
          sources: [
            "https://docs.dbdiagram.io/collaborations/",
            "https://www.drawdb.app/pricing",
          ],
        },
        {
          name: "Version history",
          id: "version-history",
          values: ["partial", "partial"],
          note: "dbdiagram.io includes history on Pro. drawDB’s restore feature requires a hosted paid plan.",
          sources: [
            "https://docs.dbdiagram.io/version-history/",
            "https://www.drawdb.app/pricing",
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
      summary:
        "drawDB **imported the PostgreSQL file sooner in all six pairs**. Both editors took about 0.56 seconds to expand the diagram from two tables to five.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. We alternated which editor went first across six pairs. Import included file selection and each editor’s confirmation step. We then pasted the same expanded DBML. Timers ended after the expected diagram appeared plus two animation frames. The earlier December 19 tasks used different inputs and are shown separately.",
      scope:
        "Six runs per editor on the same Mac. Import includes each app’s validation and confirmation steps. Both editors drew the expanded schema in about 0.56 seconds.",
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
      summary:
        "Syncthing copied most changes between two folders on one Mac in **about 2.3 seconds**. One deletion took 6.5 seconds to appear in the other folder.",
      method:
        "December 19, 2026 · M2 Pro · Syncthing 2.2.0. We timed each file change until the second local peer reflected it, including automation and validation. We ran three rounds with each of two fresh pairs, checked every 25 ms and left background load uncontrolled. We didn’t time Dropbox.",
      source: "files/README.md",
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
          {
            label: "Hacker News",
            counts: [26, 9, 24],
          },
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
          note: "GridCraft preserves VBA in XLSM files but cannot run the macros. Univer does not run VBA macros or VBA user functions either, so rebuild the logic with its JavaScript API or keep the XLSM file in Excel.",
          sources: [
            "https://support.microsoft.com/en-us/excel/run-a-macro-in-excel",
            "https://github.com/storytold/gridcraft/blob/894b418bf24f4366c83e35a964567c876cfe6df1/docs/file-format-parity.md#L86",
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
    trial: {
      local: localOffice.excel,
      scope:
        "The web test timed two keyboard selections in an open sheet. Four rounds per task passed. Capturing the selection took two screenshots in GridCraft and one in the other viewers.",
      summary:
        "Excel and GridCraft **kept all eight formulas** in the saved workbook. Changing one seasonal count by ten raised the annual total from 478 to 488.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153. We timed Right Arrow and Shift+Down until a screenshot showed the expected selection. We used Excel’s web viewer, GridCraft 0.20.0 and the Univer Sheets demo with the same values. We excluded interrupted rounds and rounds with uneven disk activity, network traffic during timing or memory paging. The remaining app orders were uneven. Loading and recalculation were outside the timers. December 19, 2026 · We verified four of seven workbook downloads and four of six paste attempts in Excel for the web on an M4. We excluded missed inputs and interrupted automation. GridCraft 0.20.0 and Univer Sheets Core 1.6.3 ran on a shared M5 Pro. We paced the XLSX edits to avoid dropped digits. The paste check compared 54 copied cells in Excel and eight totals in Univer. It didn’t test file export. On December 20, six additional pairs in Univer Sheets 1.6.3 on an M2 Pro timed a scripted paste and a formula update until the canvas received the expected values. Totals rose by 80 on all 12 sheets. On December 20, WordCraft and GridCraft ran together on an M5 Pro. We kept seven of 13 completed pairs after excluding memory paging. Opening and editing ended at the first verified screenshot. Saving ended at local download completion. In a separate test on the shared M5 Pro, Univer ran alongside an audio editor. We verified pasted cells, formula results and undo at both table sizes.",
      source: "office/README.md#keyboard-selection",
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
  "final-cut-pro": {
    grid: {
      apps: ["Final Cut Pro", "FilmCraft"],
      rows: [
        {
          name: "FCPXML exchange",
          id: "fcpxml-exchange",
          values: ["verified", "partial"],
          note: "FilmCraft lists FCPXML 1.9 through 1.11. Check the XML version and keep the original Final Cut library for revisions.",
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
          values: ["verified", "partial"],
          note: "Final Cut can caption spoken dialogue. FilmCraft requires a speech model and a compatible desktop build.",
          sources: [
            "https://www.apple.com/final-cut-pro/",
            "https://github.com/storytold/filmcraft/blob/main/docs/transcripts.md",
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
        "FilmCraft’s **MOV preserved the zooms after a caption edit**. The standard web release couldn’t start an H.264 MP4 export, and transfer to Final Cut Pro remains unverified.",
      method:
        "December 19, 2026 · M2 Pro · FilmCraft 0.21.1 web editor. We changed a caption in a four-second video and checked the exported movie. The separate patched build disabled video encoder threads. Three runs per tested workflow on a shared Mac with uncontrolled background load. We didn’t compare speeds.",
      source: "media/README.md",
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
            counts: [11, 6, 5],
          },
          {
            label: "Hacker News",
            counts: [21, 10, 12],
          },
        ],
        takeaway:
          "Reviewers say **straightforward controls** help them learn quickly and speed up everyday video and audio edits. Several report **multicam syncing** failures or crashes in version 13, alongside occasional freezes that require restarting.",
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
          note: "Create the Smart Folder in Finder. RustyFiles can open the saved search and rerun it locally.",
          sources: [
            "https://support.apple.com/guide/mac-help/mchlp2804/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/e8df0b4388445d16aad6bc0143b88ce3465b6105/macos/Sources/RustyFiles/Finderlike.swift#L39-L72",
          ],
        },
        {
          name: "AirDrop sharing",
          id: "airdrop-sharing",
          values: ["verified", "missing"],
          note: "The Agent-Native edition of RustyFiles disables Ferry, its nearby sharing feature, and can’t use AirDrop. Use Finder to send or receive files over AirDrop.",
          sources: [
            "https://support.apple.com/guide/mac-help/mh35868/mac",
            "https://github.com/gelenmedya/rustyfiles/blob/v1.3.1/README.md",
          ],
        },
        {
          name: "ZIP archives",
          id: "zip-archives",
          values: ["verified", "verified"],
          note: "Finder expands a ZIP into a folder. RustyFiles lets you browse inside the archive first.",
          sources: [
            "https://support.apple.com/guide/mac-help/zip-and-unzip-files-and-folders-on-mac-mchlp2528/mac",
            "https://github.com/gelenmedya/rustyfiles/tree/v1.3.0#readme",
          ],
        },
        {
          name: "Quick Look",
          id: "quick-look",
          values: ["verified", "verified"],
          note: "Press Space in either Mac app to check a file without opening its editor.",
          sources: [
            "https://support.apple.com/guide/mac-help/mh14119/mac",
            "https://github.com/gelenmedya/rustyfiles/tree/v1.3.0#readme",
          ],
        },
        {
          name: "Batch rename",
          id: "batch-rename",
          values: ["verified", "verified"],
          note: "Both rename groups of files. Finder can replace matching text across the selection.",
          sources: [
            "https://support.apple.com/guide/mac-help/rename-files-folders-and-disks-on-mac-mchlp1144/27/mac/27",
            "https://github.com/gelenmedya/rustyfiles/tree/v1.3.0#readme",
          ],
        },
        {
          name: "Color tags",
          id: "color-tags",
          values: ["verified", "verified"],
          note: "Both offer color tags. Check whether existing Finder tags carry over before reorganizing a library.",
          sources: [
            "https://support.apple.com/guide/mac-help/organize-your-files-in-the-finder-mchle9f0a1b2/mac",
            "https://github.com/gelenmedya/rustyfiles/tree/v1.3.0#readme",
          ],
        },
      ],
    },
    trial: {
      summary:
        "Finder and RustyFiles made **byte-for-byte copies**. Scripts that look for Finder’s “Sample1 copy” will need to recognize RustyFiles’ “Sample1 - Copy” too.",
      method:
        "December 19, 2026 · M2 Pro · macOS 26.5.2. We created, renamed and duplicated a folder of 16 files in RustyFiles 1.3.1 and Finder 26.4, then found the same filename in both folders. Keyboard events and AppleScript measure different things, so we left out speed comparisons. Background load was uncontrolled.",
      source: "finder/README.md",
      runs: [],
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
        period: "2014–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [9, 3, 23],
          },
        ],
        takeaway:
          "People liked how **column view** kept the path through nested folders visible. **Return to rename** split opinion. Some used it constantly, while others pressed Return expecting a file to open. Several people found unrelated results when Finder searched beyond the current folder.",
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
          note: "Gmail documents search operators within a mailbox. Agent-Native Mail searches every connected inbox in one query.",
          sources: [
            "https://support.google.com/mail/answer/7190?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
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
        "When an invitation shows only a first name, **expand the header in Agent-Native Mail** to check the sender and recipient addresses.",
      method:
        "December 19, 2026 · Apple M4 Max · Chromium 159.0.8154.6. In the isolated Mail reader, we timed the click through the appearance of the address details plus two animation frames. Five trials used a synthetic invitation. We repeated the test six times on December 20 with a disk scan in the background.",
      source: "comms/README.md",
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
        period: "2008–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [25, 10, 26],
          },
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
          note: "Agent-Native Calendar supports required co-hosts. In Google, include co-host calendars in availability checks to avoid conflicts.",
          sources: [
            "https://support.google.com/calendar/answer/10729749?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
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
          note: "Agent-Native Calendar treats subscribed ICS feeds as read-only. Make changes in the source calendar.",
          sources: [
            "https://support.google.com/calendar/answer/37100?hl=en",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/calendar#features",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We compared Google’s public calendar embed with an Agent-Native Calendar month view seeded with the same nine U.S. holidays. Six pairs passed for each task.",
      metric: "Calendar navigation speed",
      summary:
        "**Google’s embed switched months sooner.** It also opened the holiday details sooner, but closing the popover took about a second. Agent-Native Calendar finished the full open-and-close task sooner.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. We timed the trip from November to December and back, then opening and closing Thanksgiving Day. Each step included checking the visible result and waiting two frames. Closing included waiting for the button to respond and the dialog to disappear. Google could sync online. Agent-Native Calendar used local data. We kept six of 11 month pairs and six of nine event pairs. The search and week tests below used separate views. December 19, 2026 · Apple M4 Max · Chromium 159.0.8154.6. Five searches ran in an isolated Calendar view with sample events. Timing began on clicking Search and ended two animation frames after the matching result appeared. We verified the query and filtered results. A separate attempt to open event details timed out in this setup, which lacked a live event stream. On December 20 we repeated search and opened event details in a separate sample week view, six times each during a disk scan. Booking links and calendar conflicts remain untested.",
      source: "comms/README.md#holiday-calendar-navigation",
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
      summary:
        "Chrome **found the target in a 4,000-row page sooner** in all eight pairs and opened a local HTML file sooner in seven. Both browsers restored every draft and form. Median download and return times differed by less than 1.5 ms.",
      method:
        "December 20, 2026 · M2 Pro · Chrome 159.0.8154.108 and Brave 1.101.67 (Chromium 159.0.8154.113). The record, download and draft tests used four profile pairs with two rounds each. A separate headless test used eight fresh profile pairs and alternated browser order. It checked the selection and scroll position after window.find, then verified all four form values after navigating back. All 80 checks passed. Times include automation and validation on local pages. They exclude internet latency and opening the Find bar.",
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
    trial: {
      metric: "Document navigation speed",
      scope:
        "Google Docs reached the last page sooner. WordCraft showed the first search result sooner **in a sidebar**. Google Docs highlighted it in the document. These times include screenshot checks.",
      summary:
        "Google Docs and WordCraft both **saved the revised heading in DOCX**. Docs started from pasted text. WordCraft opened the original file and flagged a missing font.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153.0.8010.12 · We alternated six pairs using a five-page public document in Google Docs and its DOCX export in WordCraft 0.21.0. We timed typing a query into an open search box until the matching sentence appeared, and a wheel scroll from the title until the final entry appeared. The export trials below used a different document. December 19, 2026 · Google Docs in Chrome on an M4 exported the expected text twice through the File menu and twice through menu search. Eight other attempts failed validation or automation. WordCraft 0.21.0 on an M5 Pro completed four edits and downloads. The machines, controls and pauses differed, and background load varied. These times cannot establish which editor saves faster. On December 20, WordCraft and GridCraft ran together on an M5 Pro. We kept seven of 13 completed pairs after excluding memory paging. Opening and editing ended at the first verified screenshot. Saving ended at local download completion.",
      source: "office/README.md",
      runs: [
        {
          app: "Google Docs",
          tasks: [
            {
              task: "Show the first readable match",
              ms: [231.48, 241.23, 225.12, 223.62, 238.75, 228.01],
            },
            {
              task: "Scroll to the last entry",
              ms: [36.5, 42.32, 39.82, 44.47, 34.9, 39.41],
            },
            {
              task: "Edit the heading and export via File menu",
              attempts: 7,
              ms: [2013, 2074],
            },
            {
              task: "Edit the heading and export via menu search",
              attempts: 5,
              ms: [2338, 2501],
            },
          ],
        },
        {
          app: "WordCraft",
          tasks: [
            {
              task: "Show the first readable match",
              ms: [205.46, 168.32, 174.1, 221.45, 159.77, 173.46],
            },
            {
              task: "Scroll to the last entry",
              ms: [327.35, 303.43, 318.58, 339.03, 304.96, 331.96],
            },
            {
              task: "Edit the heading and save a DOCX",
              attempts: 4,
              ms: [682, 693, 700, 717],
            },
            ...sharedOffice.word,
          ],
        },
      ],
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
    },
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
          values: ["verified", "verified"],
          note: "Google saves photos to your account. Immich uploads selected phone albums to your server.",
          sources: [
            "https://support.google.com/photos/answer/6193313?hl=en",
            "https://docs.immich.app/features/mobile-backup",
          ],
        },
        {
          name: "Partner sharing",
          id: "partner-sharing",
          values: ["verified", "verified"],
          note: "Google can filter by date or person. Immich shares the library in one direction with another server user.",
          sources: [
            "https://support.google.com/photos/answer/7378858?hl=en",
            "https://docs.immich.app/features/partner-sharing",
          ],
        },
        {
          name: "Face grouping",
          id: "face-grouping",
          values: ["verified", "verified"],
          note: "Google limits face grouping in some regions. Immich runs recognition on your own hardware.",
          sources: [
            "https://support.google.com/photos/answer/6128838?hl=en",
            "https://docs.immich.app/features/facial-recognition",
          ],
        },
        {
          name: "Search by description",
          id: "search-by-description",
          values: ["verified", "verified"],
          note: "Immich needs a machine learning model and time to index the library before descriptive searches work.",
          sources: [
            "https://support.google.com/photos/answer/15235862?hl=en",
            "https://docs.immich.app/features/searching",
          ],
        },
        {
          name: "Share by link",
          id: "share-by-link",
          values: ["verified", "verified"],
          note: "Immich lets you set a password and expiration date for a public link.",
          sources: [
            "https://support.google.com/photos/answer/6131416?hl=en",
            "https://docs.immich.app/features/sharing",
          ],
        },
        {
          name: "Locked folder",
          id: "locked-folder",
          values: ["verified", "verified"],
          note: "Google uses your device lock or account password. Immich uses a PIN for temporary access.",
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
        "Immich **settled sooner in all six pairs** in both directions. Separately, the Rank sharpness mod put the sharper photo first in a simulated row.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 156. We timed each pointer move until the picture held its expected position for three consecutive frames. We kept six of eight rounds, alternating the first viewer. We excluded two for background requests. Google Photos used 1.33× zoom and Immich used 2× on a public share. Zooming, loading and the checks after release were outside the timer. December 19, 2026 · M4 Max · Chrome 159. Isolated mod test at revision 9f5baf3. We timed the menu click to the first rank badge in a simulated row with two photos and one unreadable image. Five runs excluded startup and the Immich server. Separately, on December 20 we opened two wallpapers in a public Google Photos album six times on a shared M5 Pro. We verified the decoded viewer images against the warmup. The earlier Immich demo required sign-in.",
      source: "visual/README.md#panning-a-photo",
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
    feedback: [
      {
        name: "Google Photos",
        period: "2015–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [16, 12, 19],
          },
        ],
        takeaway:
          "People liked **finding old photos quickly** and sharing albums across devices. Moving a large library elsewhere was harder. Some had trouble getting original files back in the form they wanted.",
        href: "google-photos.md",
      },
      {
        name: "Immich",
        period: "2023–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [34, 13, 5],
          },
        ],
        takeaway:
          "People liked **keeping family photos on their own hardware** while still searching and browsing from a phone. Several reported problems with large iPhone uploads or syncing from outside their home network.",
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
      metric: "Spreadsheet navigation speed",
      scope:
        "Both took **about 30 ms** to jump to a cell or select 30 rows. We used Google Sheets and the official Univer Sheets demo with the same class list. These tasks exclude calculation and saving.",
      summary:
        "Google Sheets and Univer Sheets Core **produced the same eight totals** after filling one SUM formula down the column.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153.0.8010.12. We alternated six pairs after warmup. From the first click in the name box or the range selection shortcut, we checked the new selection for two frames and verified its contents. Separate formula tests follow. December 19, 2026 · Google Sheets in Chrome on an M4 and Univer Sheets Core 1.6.3 on an M5 Pro. Both tests started with a paste. Sheets copied 54 cells for verification, while Univer read the totals directly. Different machines, scripted delays and background load rule out comparing these formula times. We didn’t test workbook import or export. On December 20, six additional pairs in Univer Sheets 1.6.3 on an M2 Pro timed a scripted paste and a formula update until the canvas received the expected values. Totals rose by 80 on all 12 sheets. In a separate test on the shared M5 Pro, Univer ran alongside an audio editor. We verified pasted cells, formula results and undo at both table sizes.",
      source: "office/README.md",
      runs: [
        {
          app: "Google Sheets",
          tasks: [
            {
              task: "Go to cell E28",
              ms: [25.7, 37.7, 33.4, 27.1, 32.6, 27.7],
            },
            {
              task: "Select A2 through A31",
              ms: [30.4, 28.2, 22.2, 29.3, 34.5, 34.3],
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
            { task: "Go to cell E28", ms: [32.7, 37, 26.6, 35.2, 29.4, 28] },
            {
              task: "Select A2 through A31",
              ms: [17.7, 30.1, 31.5, 32.3, 25.7, 27.4],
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
          note: "SVG-Edit opens SVG files, not Illustrator .ai files. Export the artwork as SVG before editing it there.",
          sources: [
            "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/save-artwork-in-illustrator-ai-format.html",
            "https://github.com/storytold/vectorcraft#readme",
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
          note: "SVG-Edit can export a PDF, but it embeds a flattened PNG picture of the artwork, not a print-ready PDF/X file. Use Illustrator or VectorCraft PDF/X export for the printer.",
          sources: [
            "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/pdf-x-standards-compatibility-general-options.html",
            "https://github.com/storytold/vectorcraft#readme",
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
        "VectorCraft’s SVG looked nearly identical, but **rounded rectangles became paths**. Keep the original if you’ll need to adjust the corner radius later.",
      method:
        "19 December 2026 · M4 Max · Chrome 159. VectorCraft 0.25.3 ran from export confirmation to a saved file. SVG-Edit 7.5.0 ran from confirming the merge after preview to reading the new fills. These are different tasks. These five-run tests excluded startup. On December 20 we also ran six pairs with a four-shape SVG. We checked rendering after import and movement, then timed final confirmation through file save. Both exports preserved all four shapes’ bounds. We didn’t time Illustrator.",
      source: "visual/README.md",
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
          note: "Both read and write IDML. Check line breaks after the receiving designer opens the file.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
            "https://github.com/storytold/designcraft#readme",
          ],
        },
        {
          name: "Open INDD files",
          id: "open-indd-files",
          values: ["verified", "verified"],
          note: "DesignCraft imports through indd-utils. Keep the original INDD for future revisions.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
            "https://github.com/storytold/designcraft#readme",
          ],
        },
        {
          name: "Print PDF export",
          id: "print-pdf-export",
          values: ["verified", "verified"],
          note: "DesignCraft offers PDF/X-4 for printers that accept it.",
          sources: [
            "https://helpx.adobe.com/indesign/desktop/print/print-production-and-file-creation/produce-print-ready-pdf-files.html",
            "https://github.com/storytold/designcraft#readme",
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
        "19 December 2026 · M4 Max · Chrome 159. DesignCraft 0.22.0 web build, from confirming export to saving the PDF. We checked the page count and extracted each page’s text separately. We didn’t time InDesign. Five runs per task on a shared Mac with uncontrolled background load. Timings include automation overhead and exclude startup.",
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
          values: ["verified", "partial"],
          note: "LightCraft reads the original catalog without changing it. Camera profiles and some masks can render differently.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/migrate-photos/migrate-to-lightroom-cc.html",
            "https://github.com/storytold/lightcraft/blob/main/docs/lightroom-catalog-import.md",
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
          note: "LightCraft reads XMP presets, but its own color profiles can change the finished look.",
          sources: [
            "https://helpx.adobe.com/lightroom/desktop/edit-photos/presets.html",
            "https://github.com/storytold/lightcraft#readme",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We adjusted the same open JPEG in Lightroom web and LightCraft. A single click raised exposure by 1.00 EV in Lightroom and 0.99 EV in LightCraft. A double-click reset both to zero.",
      metric: "Exposure adjustment speed",
      summary:
        "**Lightroom web updated the preview sooner** for both adjustments. In a separate export test, LightCraft kept the five-star rating in resized JPEGs. We couldn’t recover the Pick flag, so use stars to pass selections to another editor.",
      method:
        "December 20, 2026 · Shared M4 Max · Chrome 159. We timed each slider action through the first captured frame that matched the expected change in three areas of the photo. We then checked the entire preview and the exposure value. LightCraft 0.22.0 showed a 5.6% larger preview with its filmstrip hidden. After warming up both editors, we kept six of ten paired rounds and excluded four for competing background work. These timings cover one JPEG, with loading and export excluded. On December 19, we separately timed five LightCraft exports from confirmation to saved file on the same Mac and browser. We used a 3,900 × 3,900 photo, sRGB and quality 90. We didn’t time Lightroom exports.",
      source: "visual/README.md#exposure-adjustments",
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
    feedback: [
      {
        name: "Adobe Lightroom",
        period: "2013–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [22, 9, 11],
          },
          {
            label: "Reddit",
            counts: [2, 0, 0],
          },
        ],
        takeaway:
          "Photographers liked **finding and editing RAW files** in one place. Large catalogs divided opinion, particularly over search and speed. The reports cover several versions, including Lightroom Classic.",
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
          note: "Set access for each recording in Clips. Check the audience on any Loom link you replace.",
          sources: [
            "https://support.atlassian.com/loom/docs/manage-the-permissions-and-privacy-of-your-videos/",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/clips#features",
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
        "We tested the public Loom embed and the Agent-Native Clips player. Recording, sharing and page load were outside the timers. In a separate caption test, Clips preserved five cues and their exact times in the SRT download.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. Six alternating pairs at 1.2× speed after warmup. Two pairs were excluded for memory paging. We timed Play until two frames advanced and a click on the timeline until the target frame appeared. Neither player had buffered the target. Network latency affects these results.",
      source: "comms/README.md#streaming-the-same-video",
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
        period: "2017–2024",
        sources: [
          {
            label: "Hacker News",
            counts: [8, 6, 7],
          },
        ],
        takeaway:
          "Teams liked sharing **instant links** to narrated demos and code walkthroughs across time zones. Some found video updates **harder to skim and search** than documents. Others switched when Slack added recording.",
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
          values: ["verified", "missing", "partial", "missing"],
          note: "Lucidchart supports simultaneous editing. Hosted drawDB requires Team. Mermaid links and Graphviz gists let people pass copies back and forth.",
          sources: [
            "https://help.lucid.co/hc/en-us/articles/13893815605268-Collaborate-in-Lucid",
            "https://github.com/mermaid-js/mermaid-live-editor",
            "https://www.drawdb.app/pricing",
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
      scope:
        "We dragged the pointer 120 pixels and restored the fitted view in four web apps. Five of 12 rounds passed. Momentum and menus affected the timings.",
      metric: "Canvas navigation speed",
      summary:
        "All four tools **restored the original view**. The same drag moved the diagram 108 pixels in drawDB, 120 in Mermaid and Graphviz, and 148 to 152 in Lucidchart.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. We recreated the three entities and two relationships from a public Lucidchart example. We timed a ten-step drag and each app’s fit command until movement settled. Lucidchart and drawDB required a menu. Paging and disk reads ruled out seven whole rounds, leaving uneven app order. The separate flowchart tests below measured editing. December 19, 2026 · Apple M4 Max · Chromium 159 · Three runs per web editor under heavy, uncontrolled background load. We timed source entry until the SVG contained four nodes and both branch labels. This includes editor delays and ends before we check the final picture. We used Mermaid Live Editor 13.0.0 and Graphviz Online (script fingerprint 632895d71a98). Editing in Lucidchart required sign-in. The task covered flowcharts, so we left out drawDB, a database editor.",
      source: "db/README.md#canvas-navigation",
      runs: [
        {
          app: "Lucidchart",
          tasks: [
            {
              task: "Drag the canvas 120 pixels left",
              ms: [338.23, 320.89, 334.96, 337.07, 322.25],
              attempts: 12,
            },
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
              task: "Drag the canvas 120 pixels left",
              ms: [239.74, 239.4, 238.75, 239.86, 251.94],
              attempts: 12,
            },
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
              task: "Drag the canvas 120 pixels left",
              ms: [221.01, 221.33, 221.23, 222.9, 233.21],
              attempts: 12,
            },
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
              task: "Drag the canvas 120 pixels left",
              ms: [235.25, 223.75, 222.67, 223.86, 221.75],
              attempts: 12,
            },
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
      {
        name: "Graphviz Online",
        period: "2016–2025",
        sources: [
          {
            label: "GitHub",
            counts: [3, 5, 8],
          },
          {
            label: "Hacker News",
            counts: [4, 0, 0],
          },
        ],
        takeaway:
          "Users liked **trying DOT changes and sharing a graph by URL**. Most accounts came from the issue tracker, including older reports of large graphs failing to render or looking different from local output.",
        href: "graphviz-online.md",
      },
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
        "December 20, 2026 · Shared M5 Pro · Chromium 156.0.8078.4 · Manus web and OpenClaw Control UI 2026.12.13. Six alternating pairs after warmup. From paste or Backspace we waited for two frames with the expected text or placeholder. Clipboard preparation and selecting the prompt were outside the timer. We checked the result again after 250 ms.",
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
        "ComfyUI **repeated the same inversion and resize** across three images with pixel-accurate results. This workflow used fixed edits without a generative model.",
      method:
        "December 19, 2026 · M4 Max, macOS 27.2 · ComfyUI 0.49.0 on CPU, using four built-in nodes and no model weights. We checked each saved PNG for the expected color and dimensions. We didn’t run Midjourney. Background load was uncontrolled.",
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
          values: ["verified", "missing", "verified"],
          note: "Notion lets you grant page access, and StackEdit merges simultaneous edits in a synced workspace. This AppFlowy edition works locally without an account or server, so teammates cannot edit together.",
          sources: [
            "https://www.notion.com/help/sharing-and-permissions",
            "https://www.agent-native.com/apps/store/appflowy/",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Markdown export",
          id: "markdown-export",
          mod: "Export Markdown",
          values: ["verified", "partial", "verified"],
          note: "Notion exports documents as Markdown and databases as CSV. StackEdit edits Markdown directly. AppFlowy’s Export Markdown mod handles documents only.",
          sources: [
            "https://www.notion.com/help/export-your-content",
            "https://www.agent-native.com/apps/mods/appflowy-export-markdown/",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Comments",
          id: "comments",
          values: ["verified", "verified", "verified"],
          note: "Notion supports comments on selected text. AppFlowy shows comments on database pages, and StackEdit embeds discussions in files.",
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
        "AppFlowy and StackEdit both **showed the final instruction** after four scrolls and returned to the title. We could not verify this task in Notion.",
      method:
        "December 20, 2026 · Shared M4 Max · Chromium 159. We read the same event plan in AppFlowy’s public web viewer and StackEdit Reader mode. Each timer included four scrolls, frame waits and a check that the target text was visible. Six of nine rounds passed. We excluded three for uneven disk reads or paging. The public Notion page blocked automated access. Dec 19, 2026 (Pacific), Mac M4, macOS 27.2. StackEdit web 5.15.4 ran outside Agent-Native in headless Chromium 159.0.8154.6. Five fresh browser contexts under uncontrolled shared system load. After load, the timer ran from clicking the editor through selecting and clearing the welcome text, a synthetic paste and visibility of the preview heading, bold time and last bullet. The Notion and Typora guides share this series. Times include automation overhead. On December 20 we timed a 100-paragraph paste and five undos in six fresh sessions each. Copying the result for verification took a substantial part of the time. Background disk scans overlapped these tests.",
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
    feedback: [
      {
        name: "Notion",
        period: "2016–2026",
        sources: [
          {
            label: "Hacker News",
            counts: [15, 21, 13],
          },
        ],
        takeaway:
          "Users valued **flexible blocks** for collecting notes, links and project documents in one place. **Slow loading**, especially on phones, pushed some toward other apps for quick notes. Search also frustrated regular users.",
        href: "notion.md",
      },
      {
        name: "AppFlowy",
        period: "2024–2026",
        sources: [
          {
            label: "GitHub",
            counts: [1, 1, 17],
          },
          {
            label: "Hacker News",
            counts: [0, 1, 1],
          },
        ],
        takeaway:
          "Reports include years of successful **self-hosting** and remote access from a phone. GitHub issues overrepresent bugs here, including repeated reports of **desktop launch failures**, inaccessible documents and edits that failed to save.",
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
            counts: [19, 6, 4],
          },
        ],
        takeaway:
          "Readers liked **live Markdown previews**, math support and saving work to Drive or GitHub. **Mobile editing** and sync occasionally disrupted typing. GitHub issues overrepresent bugs in this mixed sample.",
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
        "Graphviz **positions boxes and routes arrows automatically**. Specify the reading direction and which steps connect to build a branching flowchart.",
      method:
        "December 19, 2026 · Apple M4 Max · Chromium 159 · Three runs per web editor under heavy, uncontrolled background load. We timed source entry until the SVG contained four nodes and both branch labels. This includes editor delays and ends before we check the final picture. Graphviz Online served the script with fingerprint 632895d71a98. We didn’t time OmniGraffle.",
      source: "db/README.md",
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
    feedback: [
      {
        name: "OmniGraffle",
        period: "2009–2025",
        sources: [
          {
            label: "Hacker News",
            counts: [13, 6, 2],
          },
        ],
        takeaway:
          "People liked **placing objects precisely** and using stencils to make polished diagrams quickly. Occasional users questioned the price, and one found the precision tools slowed down early sketches.",
        href: "omnigraffle.md",
      },
      {
        name: "Graphviz Online",
        period: "2016–2025",
        sources: [
          {
            label: "GitHub",
            counts: [3, 5, 8],
          },
          {
            label: "Hacker News",
            counts: [4, 0, 0],
          },
        ],
        takeaway:
          "Users liked **trying DOT changes and sharing a graph by URL**. Most accounts came from the issue tracker, including older reports of large graphs failing to render or looking different from local output.",
        href: "graphviz-online.md",
      },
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
          note: "OneNote saves as you work. Closing the NoteCraft tab discards the edits.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Notebook sync",
          id: "notebook-sync",
          values: ["verified", "missing"],
          note: "OneNote syncs notebooks across devices. The NoteCraft demo clears edits on refresh and offers no notebook sync.",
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
          note: "OneNote can move a notebook to OneDrive for collaborators. NoteCraft’s temporary pages disappear on refresh and can’t be shared as a notebook.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/share-a-local-onenote-notebook-on-onedrive",
            "https://www.agent-native.com/apps/store/notecraft/",
          ],
        },
        {
          name: "Section structure",
          id: "section-structure",
          values: ["verified", "partial"],
          note: "NoteCraft reads OneNote sections and pages but skips password-protected sections and page dates.",
          sources: [
            "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/basic-tasks-in-onenote-on-windows",
            "https://github.com/AlienTechSoftware/notecraft",
          ],
        },
      ],
    },
    trial: {
      scope:
        "We scrolled the same 22 lines in OneNote and NoteCraft. Six of 12 rounds passed browser checks. None passed the original whole-disk check. Timings include screenshot capture.",
      summary:
        "OneNote reached **both ends of the note sooner** in all six rounds. The two pages used different spacing. In a separate test, refreshing the NoteCraft demo erased a newly titled page.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153. We compared OneNote web in viewing mode with NoteCraft web 0.0.34 in edit mode. We timed a wheel gesture until a screenshot showed the last bullet or the title. After rejecting an initial 24 rounds for system disk activity, we started a new series tracking browser disk activity and system swap activity. All six retained rounds would have failed the earlier disk check. The separate NoteCraft editing tests used another build. Dec 19, 2026 (Pacific), Mac M4, macOS 27.2. NoteCraft demo 0.0.39 ran outside Agent-Native in headless Chromium 159.0.8154.6. Five fresh browser contexts under uncontrolled shared system load. After load, timing ran from clicking Add page through detecting a blank title, typing at 35 ms per key, detecting title pixels and pressing Enter. Software WebGL and screenshot polling contributed to elapsed time. All five titles were visually checked. Times include automation overhead. On December 20 we timed a 100-paragraph paste and five undos in six fresh sessions each. Copying the result for verification took a substantial part of the time. Background disk scans overlapped these tests.",
      source: "notes/README.md#scrolling-through-a-session-note",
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
        ],
        takeaway:
          "Long-running desktop users praise the **freeform page, handwriting and ink** and notebook search across growing notebooks. They fault **edition churn that drops local notebooks**, blocked or cloud-only sync, and one-way export.",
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
        "December 20, 2026 · Shared M5 Pro · Chromium 159.0.8154.6 · MailCraft 0.17.1 with 13 offline sample messages. We timed a click until the full message appeared and typing from the first key until one matching subject remained. Both include reading the rendered pixels. The screenshots below come from a separate M4 Max test of the roadmap message. Its two batches disagreed, so we excluded their timings.",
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
        ],
        takeaway:
          "Some users valued **mail rules and calendar integration**. Others ran into repeated sign-in prompts or had trouble with sync and search. Experiences varied by version and workplace setup.",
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
          note: "Pitch exports text and shapes but drops animations. Open Slide flattens each slide into an image.",
          sources: [
            "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
            "https://open-slide.dev/docs/core-feature/export",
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
        "Open Slide **restored the title and subtitle** after a refresh in the same browser. Pitch and Open Slide both displayed the next slide and returned to the first in all six viewer trials.",
      method:
        "December 19, 2026 · Apple M5 Pro · Chrome 159. In Open Slide 2.6.0 we timed New deck through the return of the edited title and subtitle after a reload in the same browser. Four runs included scripted pauses. On December 20 we timed arrow keys through two frames showing the destination on a shared M5 Pro. We recreated the 24-slide Team Bulletin in Open Slide and verified every slide’s text after reload. We alternated which viewer went first. The first two slides used similar layouts but different fonts, artwork and delivery.",
      scope:
        "We timed navigation between the first two slides in six pairs. The local Open Slide recreation matched the public Pitch deck’s text, with different fonts and illustrations. Times include viewer transitions until the new content appeared.",
      source: "office/README.md#presentation-viewing",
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
  pixelmator: {
    grid: {
      apps: ["Pixelmator Pro", "Compositor", "PhotoCraft", "LightCraft"],
      rows: [
        {
          name: "PSD import",
          id: "psd-import",
          values: ["verified", "partial", "verified", "partial"],
          note: "Compositor accepts 8-bit RGB and rasterizes some objects. LightCraft opens the merged image. PhotoCraft also reads CMYK and high-bit-depth files.",
          sources: [
            "https://support.apple.com/guide/pixelmator-pro/supported-media-formats-a7veyq8q24zq/mac",
            "https://github.com/robbietilton/Compositor#readme",
            "https://github.com/storytold/photocraft#readme",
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
        "December 19–20, 2026 · M4 Max · Chromium 159. We timed export confirmation through file save. LightCraft 0.22.0 resized a 3,900 × 3,900 photo at JPEG quality 90 in five runs. Two PhotoCraft 0.24.6 sessions ran concurrently, each exporting a different PSD six times after a flip. The edits and pixel checks fell outside the timers. Separately, on a shared M5 Pro, we timed the demo editor opening a five-layer poster and saving a title inversion. The PSD kept all five layers. File sizes, formats and background load differed.",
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
          {
            label: "Hacker News",
            counts: [28, 11, 4],
          },
        ],
        takeaway:
          "Mac users praise **responsive editing at a one-time price** for thumbnails and touch-ups without a subscription. Drawbacks include **missing destructive crop and AVIF export**, a thin vector toolset, and unlabelled tool icons.",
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
          values: ["verified", "verified", "missing"],
          note: "We edited 40 slide titles and replaced four chart series in DeckCraft’s PPTX exports using another tool. Open Slide exports each slide as an image, so the text isn’t editable.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
            "https://github.com/storytold/deckcraft#readme",
            "https://open-slide.dev/docs/core-feature/export",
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
          note: "DeckCraft has a presenter view but cannot automatically put it on the second display.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/training/use-presenter-view-in-powerpoint",
            "https://github.com/storytold/deckcraft/blob/main/docs/gaps.md",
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
          note: "All three support transitions. DeckCraft and Open Slide can also animate matching objects between slides.",
          sources: [
            "https://support.microsoft.com/en-us/powerpoint/training/add-change-or-remove-transitions-between-slides",
            "https://github.com/storytold/deckcraft#readme",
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
    trial: {
      local: localOffice.powerpoint,
      scope:
        "Slide navigation used the web viewers on a shared M5 Pro. Open Slide used a recreation with the same titles and diagram. We timed six rounds through the first matching screenshot.",
      summary:
        "The diagram appeared in **about 40 ms** in PowerPoint’s web viewer and Open Slide, and 77 ms in DeckCraft. Open Slide used a recreation with the same text and image.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153. We timed each navigation click to the first matching screenshot. Six rounds covered every viewer order. Memory paging ruled out seven more. Fonts, margins and screenshot overhead limit close comparisons. The separate PDF, slide creation and export tests used different controls or machines.",
      source: "office/README.md#slide-navigation",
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
          note: "FilmCraft cannot open .prproj files. Export a sequence as FCP 7 XML or AAF while you still have access to Premiere.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/organize-media/create-projects/open-projects.html",
            "https://github.com/storytold/filmcraft",
          ],
        },
        {
          name: "Speech transcription",
          id: "speech-transcription",
          values: ["verified", "partial"],
          note: "FilmCraft can transcribe locally after a model download on supported desktop builds. Its web build cannot run the recognizer.",
          sources: [
            "https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/auto-transcribe-video-using-speech-to-text.html",
            "https://github.com/storytold/filmcraft/blob/main/docs/transcripts.md",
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
        "FilmCraft produced a **playable MOV for review** after a caption edit. Its standard web release couldn’t start an H.264 MP4 export. Editable Premiere Pro transfer remains unverified.",
      method:
        "December 19, 2026 · M2 Pro · FilmCraft 0.21.1 web editor. We changed a caption in a four-second video and checked the exported movie. The separate patched build disabled video encoder threads. Three runs per tested workflow on a shared Mac with uncontrolled background load. We didn’t compare speeds.",
      source: "media/README.md",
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
      summary:
        "MuseScore **kept every transposed pitch** after reopening the short score from MusicXML. Check page turns separately for longer parts.",
      method:
        "December 19, 2026 · M2 Pro · MuseScore Studio 4.7.8. We checked 32 quarter notes across eight measures after transposing, exporting and reopening the file. We also rendered the score as a PNG. We didn’t open it in Sibelius. Three runs per tested workflow on a shared Mac with uncontrolled background load. We didn’t compare speeds.",
      source: "media/README.md",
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
    feedback: [
      {
        name: "Sibelius",
        period: "2013–2024",
        sources: [
          {
            label: "Hacker News",
            counts: [3, 7, 12],
          },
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
          note: "Both exchange STEP geometry. Check separately whether the receiving team needs editable feature history.",
          sources: [
            "https://help.solidworks.com/2024/english/SolidWorks/Sldworks/c_Step_Files.htm",
            "https://github.com/tangency-labs/solidcraft#readme",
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
        "SolidCraft saved **all nine features in the editable project**. To send the plate to a slicer, confirm the STL settings in a separate export.",
      method:
        "19 December 2026 · Shared Apple silicon Mac, macOS 27.2, uncontrolled load. SolidCraft 0.62.0 standalone web build. Headless Chromium 156 timed the first pointer move through the STL download event, including scripted pauses and screenshots. Only runs 2–4 included the final Save click. Desktop and the commercial alternative were untested.",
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
          note: "Designer publishes SBSAR packages. MaterialCraft offers MCMAT for TextureCraft. Our browser trial produced no download.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
            "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/crates/ui-egui/src/export/mod.rs#L260-L273",
          ],
        },
        {
          name: "Edit SBS projects",
          id: "edit-sbs-projects",
          values: ["verified", "partial"],
          note: "MaterialCraft opens and saves SBS files, but the team has yet to establish compatibility across arbitrary graphs.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
            "https://github.com/storytold/materialcraft#readme",
          ],
        },
        {
          name: "Exposed controls",
          id: "exposed-controls",
          values: ["verified", "verified"],
          note: "Designer exposes controls to Substance apps. MaterialCraft keeps sliders and colors editable in TextureCraft.",
          sources: [
            "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/exposing-a-parameter",
            "https://github.com/storytold/materialcraft#readme",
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
      summary:
        "MaterialCraft’s **three browser export attempts showed no download** during observation. Its command-line tool produced a 16-bit height map from a different template.",
      method:
        "19 December 2026 · Shared Apple silicon Mac, macOS 27.2, uncontrolled load. MaterialCraft 0.5.0 standalone web build and CLI 0.5.0 (c913d46). Headless Chromium 156 recorded two SBS attempts and one MCRAFT attempt. Only the CLI export is timed, from process launch through exit, excluding graph creation and rendering. Desktop and the commercial alternative were untested.",
      source: "cad/README.md",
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
        "TextureCraft packed **five maps into one ZIP**. The brush stroke appeared in base color while metallic and height stayed uniform. Check those channels before rendering.",
      method:
        "19 December 2026 · Shared Apple silicon Mac, macOS 27.2, uncontrolled load. TextureCraft 0.7.3 standalone web build with WebGL2. Headless Chromium 156 timed the first pointer move through the ZIP download event, including scripted pauses and screenshots. Desktop and the commercial alternative were untested.",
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
          note: "Superhuman turns a search into a separate inbox. Turn on Split inbox into tabs in Mail and your views, labels and saved filters become separate inbox tabs.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005636204941-Custom-Split-Inbox",
            "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/i18n/en-US.ts",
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
          note: "Superhuman shows recent opens in a feed. Agent-Native Mail tracks opens and link clicks on sent messages.",
          sources: [
            "https://help.superhuman.com/hc/en-us/articles/46005603745293-Read-Statuses-and-Recent-Opens-Feed",
            "https://github.com/BuilderIO/agent-native/tree/main/templates/mail#features",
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
        "Agent-Native Mail **reveals the recipient address in the message header**, so you can check which inbox received an invitation before replying.",
      method:
        "December 19, 2026 · Apple M4 Max · Chromium 159.0.8154.6. In the isolated Mail reader, we timed the click through the appearance of the address details plus two animation frames. Five trials used a synthetic invitation. We repeated the test six times on December 20 with a disk scan in the background.",
      source: "comms/README.md",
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
            counts: [13, 12, 13],
          },
        ],
        takeaway:
          "Users said **keyboard shortcuts** helped them clear busy inboxes quickly. Some canceled over the price or missed being able to see multiple accounts in one inbox.",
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
      scope:
        "TablePlus showed all 20 regional totals first in **six of six runs**. When we filtered the same 100,000 orders for the 20 largest purchases, each app finished first three times.",
      summary:
        "We timed the Mac apps from Command-Return until the headings and all 20 rows matched the expected result. The regional query took a median **92 ms in TablePlus and 119 ms in DBeaver**. For the largest purchases the medians were 89 and 96 ms. Both apps returned the same rows in the same order.",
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
        "19 December 2026 · M4 Max · Chrome 159. Squoosh build e8d35e0 with Limit size, from clicking Fit until the 198,558-byte result was ready. We checked every 50 ms and downloaded the file afterward. On December 20 we also timed stock Squoosh on a shared M5 Pro, from selecting a synthetic 1,280 × 800 image through local download. Changing settings included waiting for the default encode. TinyPNG rejected both synthetic files.",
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
    feedback: [
      {
        name: "TinyPNG",
        period: "2012–2023",
        sources: [
          {
            label: "Hacker News",
            counts: [10, 4, 3],
          },
        ],
        takeaway:
          "Users liked **shrinking transparent graphics with little effort**. A few spotted compression artifacts or avoided uploading sensitive files. These accounts date from 2012 to 2023, so they describe earlier versions.",
        href: "tinypng.md",
      },
      {
        name: "Squoosh",
        period: "2018–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 5],
          },
          {
            label: "Hacker News",
            counts: [14, 3, 4],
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
          values: ["verified", "verified"],
          note: "Both share a view-only link. tldraw also lets you publish a revised snapshot at the same address.",
          sources: [
            "https://tldraw.dev/blog/whats-new-2025",
            "https://github.com/excalidraw/excalidraw",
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
      scope:
        "On a board with 96 rectangles, **tldraw exported the PNG faster** and **Excalidraw reloaded faster** in all six pairs. Both restored every rectangle offline with its original ID and position.",
      metric: "Export and reload speed",
      summary:
        "We timed the full export from opening the menu through decoding the saved PNG. Excalidraw already showed a preview when its download button appeared. From that point on, it finished faster in every pair.",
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
          note: "Both organize tasks by project. Super Productivity keeps the local task list in browser storage.",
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
        "Dec 19, 2026 (Pacific), Mac M4, macOS 27.2. Super Productivity web 20.4.0 ran outside Agent-Native in headless Chromium 159.0.8154.6. Five fresh browser contexts under uncontrolled shared system load. After load, timing ran from the first Shift+A through filling and submitting three tasks with Enter, pressing Escape and verifying the composer was hidden and all three labels visible. Times include automation overhead. Only Super Productivity was timed for this guide.",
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
        period: "2021–2026",
        sources: [
          {
            label: "GitHub",
            counts: [0, 1, 15],
          },
          {
            label: "Hacker News",
            counts: [2, 1, 0],
          },
        ],
        takeaway:
          "Users liked the **focus timer** for staying on task. Others reported missing sync emails and tasks disappearing from the Today view or landing on the wrong date.",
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
          note: "Typora exports a document to HTML. StackEdit also offers HTML when publishing a file.",
          sources: [
            "https://support.typora.io/Quick-Start/",
            "https://stackedit.io/",
          ],
        },
        {
          name: "Shared drafts",
          id: "shared-drafts",
          values: ["unknown", "verified"],
          note: "StackEdit can merge simultaneous edits in a synced workspace. Check your collaboration workflow before moving to local Typora files.",
          sources: ["https://typora.io/", "https://stackedit.io/"],
        },
      ],
    },
    trial: {
      summary:
        "StackEdit **shows Markdown beside the formatted note**, so you can see which characters turn a line into a heading or a bullet.",
      method:
        "Dec 19, 2026 (Pacific), Mac M4, macOS 27.2. StackEdit web 5.15.4 ran outside Agent-Native in headless Chromium 159.0.8154.6. Five fresh browser contexts under uncontrolled shared system load. After load, the timer ran from clicking the editor through selecting and clearing the welcome text, a synthetic paste and visibility of the preview heading, bold time and last bullet. The Notion and Typora guides share this series. Times include automation overhead. On December 20 we timed a 100-paragraph paste and five undos in six fresh sessions each. Copying the result for verification took a substantial part of the time. Background disk scans overlapped these tests.",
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
            counts: [19, 6, 4],
          },
        ],
        takeaway:
          "Readers liked **live Markdown previews**, math support and saving work to Drive or GitHub. **Mobile editing** and sync occasionally disrupted typing. GitHub issues overrepresent bugs in this mixed sample.",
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
          note: "Warp groups each command with its output for copying and filtering. Ghostty marks prompts and jumps between them through shell integration, but commands are not grouped into blocks you can copy or filter one by one.",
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
      summary:
        "Ghostty **ran the local script on all three attempts**. The Warp trial ended at the welcome screen, leaving no comparable script time.",
      method:
        "December 19, 2026 · M4 Max, macOS 27.2 · Ghostty 1.4.0 ran with a clean configuration. We verified its output against the expected total. Warp 0.2026.12.16.08.18.00 was launched in an isolated profile. No AI tools were used. Background load was uncontrolled. From process launch we checked for the expected result on disk at roughly 100 ms intervals.",
      source: "dev/README.md",
      runs: [
        {
          app: "Ghostty",
          tasks: [
            { task: "Launch and run a local script", ms: [2354, 709, 1016] },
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
    feedback: [
      {
        name: "Warp",
        period: "April 2022–October 2026",
        sources: [
          {
            label: "Hacker News",
            counts: [23, 12, 19],
          },
        ],
        takeaway:
          "Users liked **editing long commands** with familiar shortcuts, fast completions and output grouped by command. Some used AI to recall syntax. Others objected to new tabs opening in agent mode or switched terminals over sign-in prompts, high memory use or conflicts with their shell settings.",
        href: "warp.md",
      },
      {
        name: "Ghostty",
        period: "August 2024–November 2026",
        sources: [
          {
            label: "Hacker News",
            counts: [23, 19, 17],
          },
        ],
        takeaway:
          "Users praised **fast rendering** on macOS and Linux and liked opening a terminal with one shortcut. Some Linux users reported slow starts or crashes. Others saw rendering glitches or high memory use. Several missed output search in earlier versions, though some saw it improve.",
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
    trial: {
      local: localOffice.word,
      scope:
        "For navigation, we opened the same eight-page document in both web viewers on a shared M5 Pro. We timed six jumps in each direction until the expected text appeared.",
      summary:
        "WordCraft reached either end of the eight-page document in **about 100 ms**. Word’s web viewer took about 275 ms. Both kept all seven paragraphs in a separate save test.",
      method:
        "December 20, 2026 · Shared M5 Pro · Chromium 153. We timed Ctrl+End and Ctrl+Home until a screenshot showed the expected text in Microsoft’s web viewer and WordCraft 0.21.0. Six alternating pairs per shortcut passed. Disk activity ruled out five end jumps and one return. The separate heading edits used different computers and save controls.",
      source: "office/README.md#first-and-last-pages",
      runs: [
        {
          app: "Microsoft Word",
          tasks: [
            {
              task: "Jump to the last page of the DOCX",
              ms: [271.77, 270.596, 290.809, 289.578, 272.19, 275.934],
              attempts: 11,
            },
            {
              task: "Return to the first page of the DOCX",
              ms: [304.029, 274.777, 274.933, 273.672, 263.905, 308.459],
              attempts: 7,
            },
            {
              task: "Edit the heading and download a Word copy",
              attempts: 6,
              ms: [3316, 3358, 3044, 3154],
            },
          ],
        },
        {
          app: "WordCraft",
          tasks: [
            {
              task: "Jump to the last page of the DOCX",
              ms: [96.122, 227.735, 215.028, 94.691, 102.386, 92.33],
              attempts: 11,
            },
            {
              task: "Return to the first page of the DOCX",
              ms: [101.664, 95.525, 99.332, 102.762, 108.276, 91.325],
              attempts: 7,
            },
            {
              task: "Edit the heading and save a DOCX",
              attempts: 4,
              ms: [682, 693, 700, 717],
            },
            ...sharedOffice.word,
          ],
        },
      ],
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
    ...data,
    ...(data.trial
      ? { trial: { ...data.trial, source: base + data.trial.source } }
      : {}),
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
