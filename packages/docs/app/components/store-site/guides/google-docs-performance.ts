import type { Trial } from "../store-fieldwork";

const summary =
  "**WordCraft and LibreOffice Writer replaced a word throughout a long document, undid it and saved a Word file sooner than Google Docs on a Mac.** LibreOffice Writer was quickest at replacing and saving, and WordCraft at undoing. We left out pasting because the text didn’t appear in the WordCraft web edition its makers publish. In the version Get installs, plain and formatted text pasted with Command-V as they should.";

const reportSummary =
  "**LibreOffice Writer was quickest at replacing a word and at saving PDF and Word files on a Mac.** Google Docs took longest to replace a word throughout a long document and to save a Word file.";
const reportMethod =
  "December 31, 2026 · All five ran in one sitting on one Mac with an M4 chip, 16 GB of memory and macOS 27.2.1: Google Docs in Chrome 159.0.8154.113, signed out, on a fresh link-shared copy each time; the WordCraft 0.21.0 web edition as our Store installs it, in Chrome, served from the Mac; LibreOffice Writer 26.8.4.1; ONLYOFFICE 10.0.0; and GenOffice 0.15.1296. The order changed between rounds and we used the middle time for each job.\n\nOpening, typing a letter and both exports used a 10-page report with 3,029 words, 3 tables and 4 pictures. The first job adds the wait for the report to be drawn to the wait for a typed letter to show. Saving a PDF or a Word file runs from the command to the finished file, leaving out the time we took in any save window. For GenOffice’s Word file we also left out the pause before a second box asking whether to replace a file, which our script caused. For replacing, we used a 116,000-word file and changed “glacier” to “icefield” 3,599 times. We timed Replace All from the click until the replacement text and any visible spelling underlines finished appearing. Google Docs worked online, so its times include Google’s servers and our connection.";
const reportLimits =
  "Google Docs’ exports were uneven: across five rounds its PDF took from about 1.4 to 1.7 seconds and its Word file from about 1.7 to 2.3. Replacing has three rounds, the other jobs five. We tested Google Docs signed out, so a signed-in account may behave differently. We settled how to treat spelling underlines after seeing the times. Without them, WordCraft’s speed grade would be C instead of B, because LibreOffice Writer’s replace time would drop from 347 to 147 milliseconds.";

export const googleDocsReportTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "Opening, replacing a word and saving as PDF and Word",
  scope:
    "Median times · five rounds per job, three for replacing · Mac · December 31, 2026",
  summary: reportSummary,
  method: reportMethod + " " + reportLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-docs-five/README.md",
  images: [],
  runs: [
    {
      app: "Google Docs",
      tasks: [
        {
          task: "Open a 10-page report and type a letter",
          ms: [1182, 788, 814, 868, 873],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
        {
          task: "Replace 3,599 matches",
          ms: [13920, 14006, 14000],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the report as a PDF",
          ms: [1370, 1563, 1614, 1665, 1585],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save the report as a Word file",
          ms: [2107, 2327, 1958, 2007, 1713],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "WordCraft",
      tasks: [
        {
          task: "Open a 10-page report and type a letter",
          ms: [864, 883, 854, 888, 866],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
        {
          task: "Replace 3,599 matches",
          ms: [509, 499, 500],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the report as a PDF",
          ms: [945, 952, 934, 941, 945],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save the report as a Word file",
          ms: [1057, 1078, 1094, 1081, 1090],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Open a 10-page report and type a letter",
          ms: [472, 413, 411, 433, 430],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
        {
          task: "Replace 3,599 matches",
          ms: [326, 347, 354],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the report as a PDF",
          ms: [696, 720, 703, 696, 704],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save the report as a Word file",
          ms: [646, 647, 634, 645, 645],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open a 10-page report and type a letter",
          ms: [1406, 1382, 1401, 1383, 1379],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
        {
          task: "Replace 3,599 matches",
          ms: [12575, 12646, 12676],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the report as a PDF",
          ms: [1044, 1050, 1051, 1061, 1060],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save the report as a Word file",
          ms: [977, 974, 975, 973, 960],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "GenOffice Docs",
      tasks: [
        {
          task: "Open a 10-page report and type a letter",
          ms: [1025, 1033, 1039, 1009, 1012],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
        {
          task: "Replace 3,599 matches",
          ms: [978, 979, 971],
          rounds: [1, 2, 3],
        },
        {
          task: "Save the report as a PDF",
          ms: [2624, 2613, 2606, 2614, 2650],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save the report as a Word file",
          ms: [1774, 1749, 1752, 1770, 1760],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

// The two older tests. The five-app test sets the grades, so these are times only.
export const googleDocsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  ownSession: ["LibreOffice Writer"],
  metric: "Editing and saving a 116,000-word Word file",
  scope:
    "Five rounds per job, three for LibreOffice Writer · Mac · December 27 and 28, 2026",
  summary,
  method:
    "December 27, 2026 · We used the same Word file in both apps, with 3,600 short paragraphs, about 116,000 words and no pictures. Google Docs opened it as a Word file, without converting it to its own format. We didn’t test a document in Google’s format. Both apps ran in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 27.2. Google Docs worked online. WordCraft web 0.21.0 ran from a copy on that Mac. A script dropped the file into each app.\n\nWe replaced “glacier” with “icefield”, undid it and saved a Word file. Replacing started with the click on Replace All and undo with the keyboard shortcut. Both ended at the last large change on screen, followed by ten quiet seconds that aren’t in the time. Saving started with the click and ended when the whole file was on disk. For WordCraft that click was Save in Chrome’s save window. We checked the words in all 20 saved files.\n\nWe used the middle time of five rounds for each job. Google Docs went first in rounds 1 and 3, and WordCraft in rounds 2, 4 and 5. We threw out two tries of Google Docs’ fourth round, one because the file’s copy was in the trash and one stopped while it was loading, and ran the round again. Google’s times include its servers and our connection, which measured about 800 Mbps.\n\nWe left out jumping to the end and enlarging all the text because both apps finished in under a second. We tried a file twice as long, but Google Docs didn’t open it.\n\nLibreOffice Writer 26.8.4.1 ran the same jobs on the same file and Mac after the other two, early on December 28, without taking turns with them. It did three rounds, each with a fresh profile, and we checked the words in its saved files.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-docs-wordcraft/README.md",
  images: [],
  runs: [
    {
      app: "Google Docs",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [14223, 14405, 14250, 14337, 14232],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [5941, 6599, 6657, 5881, 6528],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a Word file",
          ms: [1925, 2092, 1284, 1567, 1798],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "WordCraft",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [523, 530, 554, 517, 508],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [373, 366, 374, 361, 395],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a Word file",
          ms: [538, 538, 541, 535, 530],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [186, 175, 184],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [1865, 1866, 1858],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a Word file",
          ms: [469, 467, 472],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const googleDocsDesktopTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "Replacing, undoing and saving in Google Docs and three desktop apps",
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  summary: // i18n-ignore: Translated under cmp:google-docs:add[0].summary.
    "**LibreOffice Writer replaced a word throughout a long document far sooner than GenOffice Docs, ONLYOFFICE and Google Docs.** All three desktop apps also undid it sooner than Google Docs.",
  method:
    "On December 27, 2026, we timed Google Docs in Chrome, LibreOffice Writer 26.8.4.1, ONLYOFFICE 10.0.0 and GenOffice Docs 0.14.1121 on one Mac with an M4 chip and 16 GB of memory. All four opened the same Word file, with 3,600 short paragraphs and about 116,000 words. Google Docs worked online. We replaced “glacier” with “icefield”, undid it and saved a Word file of the replaced text. Replacing started with the click on Replace All and undo with the keyboard shortcut. Both ended at the last large change on screen, followed by ten quiet seconds that aren’t in the time. Saving started with the click and ended when the whole file was on disk. We checked the words in all 24 saved files. The apps went in that order in rounds 1 and 3, and in reverse in round 2. Each job uses the middle time.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-docs-desktop/README.md",
  images: [],
  runs: [
    {
      app: "Google Docs",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [14340, 14286, 14437],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [6515, 6619, 6658],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a Word file",
          ms: [1644, 1737, 3721],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LibreOffice Writer",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [190, 180, 187],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [1871, 1874, 1869],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a Word file",
          ms: [472, 491, 472],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [12197, 11526, 11623],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [3409, 3315, 3406],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a Word file",
          ms: [941, 948, 953],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "GenOffice Docs",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [2546, 2556, 2551],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [2173, 2189, 2188],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a Word file",
          ms: [373, 365, 368],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
