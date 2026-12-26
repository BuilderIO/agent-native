import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "DesignCraft was faster than InDesign at all three jobs we timed on a 112-page book. You’d feel it most when you make the finished PDF: about two and a half seconds instead of about fifteen. Opening the book took about four seconds instead of eleven. We used an IDML file, which both apps can open, and haven’t timed InDesign’s own INDD format.";
const method =
  "We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2) on December 25, 2026. The two Macs were within 5% of each other in our standard speed check. We used Adobe InDesign 2027 (22.0.1.10) and DesignCraft 0.22.0 in Google Chrome 159 with an empty profile. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Separate readers checked the pictures without seeing the times. The book is a 69.8 MB IDML file with its pictures inside, made from a 28-page booklet repeated four times. Opening runs from the first click on File > Open until the first page has finished appearing. Replacing runs from the first click on Edit > Find/Change until the app has reported 52 replacements, its window is closed and the page has stopped changing. Exporting runs from the first click on File > Export until the PDF of the book with the replaced word is completely written. Starting the apps wasn’t timed. We haven’t timed Scribus.";
const limits =
  "InDesign needs two extra clicks, and they count: OK after replacing (about 0.24 seconds) and Continue to Export in its Check Document window (about 0.9 seconds). Without them InDesign gets 38.1, still a D. The apps ran on two Macs, so we also tried both 5% faster and slower: InDesign gets 32.9 to 36.4, still a D, and DesignCraft stays an A. The letters also stay the same without any one round or any one job. Our clock ignores a picture change of up to 6 of 255 color levels. We set that before InDesign’s first round, when DesignCraft’s rounds were done but nobody had seen a time. With the older limit of 1 level InDesign gets 34.1, the same letters. We checked every PDF: 112 pages, all 52 replaced labels, texts, fonts and pictures. Pictures were compressed but not made smaller, and the PDF wasn’t tagged. Both apps had opened a 28-page file once before the clock started. We set aside two attempts per app, all through our own setup or clicks. InDesign: our setup failed twice before the first step of a round. DesignCraft: our operator stopped one, and in one our script’s click missed the “Case sensitive” box, so DesignCraft also replaced 12 lowercase words, as that setting tells it to. That attempt’s times weren’t opened or counted.";

export const indesignTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/indesign-designcraft/README.md",
  images: [],
  runs: [
    {
      app: "Adobe InDesign",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [11635.7, 11296.9, 11390.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 52 places",
          ms: [1161.8, 1194.0, 1178.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [14602.1, 14650.3, 14591.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DesignCraft",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [4239.3, 4142.6, 4209.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 52 places",
          ms: [605.9, 630.1, 624.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [2502.1, 2488.7, 2472.8],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const indesignPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with one 112-page book, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};
