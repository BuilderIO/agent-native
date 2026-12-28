import type { Trial } from "../store-fieldwork";

const summary =
  "**WordCraft and LibreOffice Writer replaced a word 3,599 times, undid it and saved a Word file sooner than Google Docs on a Mac.** LibreOffice Writer was quickest at replacing and saving, and WordCraft at undoing. We left out pasting because the text didn’t appear in the WordCraft web edition its makers publish. In the version Get installs, plain and formatted text pasted with Command-V as they should.";

export const googleDocsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  ownSession: ["LibreOffice Writer"],
  metric: "Editing and saving a 116,000-word Word file",
  scope:
    "Five rounds per job, three for LibreOffice Writer · Mac · December 27 and 28, 2026",
  gradeNotes: {
    "Google Docs":
      "This grade covers replacing a word 3,599 times, undoing it and saving a Word file. Google Docs worked online in Chrome, and WordCraft and LibreOffice Writer ran on the Mac.",
  },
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
  graded: true,
  linkThrough: "Google Docs",
  fullGroup: true,
  platform: "mac",
  metric: "Replacing, undoing and saving in Google Docs and three desktop apps",
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  summary: // i18n-ignore: Translated under cmp:google-docs:add[0].summary.
    "**LibreOffice Writer replaced a word 3,599 times in under a fifth of a second.** GenOffice Docs took about 3 seconds, ONLYOFFICE 12 and Google Docs 14. Undo took 2 to 3 seconds in the three desktop apps and about 7 in Google Docs.",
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
