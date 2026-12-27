import type { Trial } from "../store-fieldwork";

const summary =
  "**Replacing a word 3,599 times took WordCraft half a second and Google Docs 15 seconds.** Undoing it took 0.36 seconds in WordCraft and 21 in Google Docs. Downloading a Word file was closer, at 0.69 and 1.13 seconds. We also planned to time pasting, but in WordCraft 0.21.0 on the web, pasting with Command-V left the page blank in both of our tries.";

export const googleDocsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "Editing and downloading a 116,000-word Word file",
  scope:
    "Three rounds for replacing and downloading and five for undoing · Mac · December 27, 2026",
  gradeNotes: {
    "Google Docs":
      "We timed Google Docs against WordCraft in Chrome on replacing a word 3,599 times, undoing it and downloading a Word file. Google Docs worked online and WordCraft ran on the Mac. The other grades here come from our Word tests, so they can’t be compared directly with this one.",
    WordCraft:
      "WordCraft earned an A in this test against Google Docs. The table shows its grade from our test with Microsoft Word.",
  },
  summary,
  method:
    "December 27, 2026 · We used the same Word file in both apps, with 3,600 short paragraphs, about 116,000 words and no pictures. Google Docs opened it as a Word file, without converting it to its own format. We didn’t test a document in Google’s format. Both apps ran in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 27.2. Google Docs worked online. WordCraft web 0.21.0 ran from a copy on that Mac.\n\nWe replaced “glacier” with “icefield” and timed from the click on Replace All to the last change in the document. For undo we timed from the keyboard shortcut. We then counted the words in an exported file after every run.\n\nThe download jobs weren’t the same work. Google returned the original Word file unchanged. WordCraft had to write a new file after an edit we’d undone, and its time includes that. We started WordCraft’s save with a command instead of a click. We first timed WordCraft’s download after an untimed save, at 0.09 seconds or less, and didn’t use those times. We timed it again about 20 minutes after Google’s last download.\n\nWe used the middle time for each job. Google Docs went first in rounds 1, 3 and 4, and WordCraft in rounds 2 and 5. We added two rounds for undo because Google’s first three times ranged from 20.7 to 29.9 seconds. All five ranged from 14.4 to 29.9. Google’s times include its servers and our connection, which measured about 750 Mbps before the test.\n\nWe left out jumping to the end and enlarging all the text because both apps finished in under a second. We tried a file twice as long, but Google Docs didn’t open it.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-docs-wordcraft/README.md",
  images: [],
  runs: [
    {
      app: "Google Docs",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [14698, 14892, 14973],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [29486, 20718, 29887, 14405, 20403],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Download a Word file",
          ms: [1199, 1084, 1130],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "WordCraft",
      tasks: [
        {
          task: "Replace 3,599 matches",
          ms: [522, 499, 540],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo 3,599 replacements",
          ms: [352, 357, 378, 362, 344],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Download a Word file",
          ms: [680, 694, 718],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
