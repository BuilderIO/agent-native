import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**DesignCraft saves time if you export PDF proofs often.** Its web edition opened the book and exported the PDF fastest. InDesign was quickest to save an editable copy, though all three apps saved quickly. The PDF quality settings differed across apps.\n\nInDesign and DesignCraft opened the same IDML file. Scribus cut off text on import, so it opened a Scribus copy we corrected by hand. The copy still lacked page and list numbers and some bold text, and line spacing differed.";
const method =
  "Adobe InDesign 2027, DesignCraft 0.22.0 in Chrome and Scribus 1.6.1 ran on the same Mac. We rotated the order over five rounds and used the median for each job. Opening ran from confirming the file choice until the window stopped changing. For PDF export and saving a local copy in each app’s own format, we counted the wait for each dialog and the time from confirmation until the file was complete. We excluded typing names, choosing settings and moving through menus.";
const limits =
  "InDesign and Scribus used maximum image quality. DesignCraft had no image quality setting. The PDFs were about 11 MB from InDesign, 21 MB from DesignCraft and 69 MB from Scribus. Each app’s five PDFs matched its own practice export on all 112 pages. All 15 editable copies reopened. An independent reading of the screen recordings gave the same grades. File completion times came from the files themselves.";
const scope = "Five rounds per job on one Mac · December 28, 2026";
export const indesignTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/indesign-trio/README.md",
  images: [],
  runs: [
    {
      app: "Adobe InDesign",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [11916.2, 11741.9, 11778.1, 11864.4, 11747.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [12999.6, 12848.5, 13020.7, 12864.8, 12722.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a native copy",
          ms: [1136, 1030.9, 1111.8, 1127.2, 1158.2],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DesignCraft",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [4279.4, 4266.1, 4130.1, 4161.1, 4265.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [2741.8, 2744.2, 2767.3, 2723.3, 2683.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a native copy",
          ms: [1557.7, 1506.7, 1523.6, 1591, 1577.4],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Scribus",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [5648.8, 5672.1, 5697.1, 5646.1, 5631.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [18825.9, 18698.7, 18950.7, 18670.4, 18464.1],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a native copy",
          ms: [2409.1, 2422.8, 2487, 2388.5, 2477.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
export const indesignPerformance = {
  summary,
  method,
  limits,
  scope,
  evidence: "How we timed it, and every run",
};
