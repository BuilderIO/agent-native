import type { Trial } from "../store-fieldwork";

const note =
  "One made-up note of about 176,000 words; shorter notes may feel much closer. NoteCraft saved the whole note, but its plain-text copy left out all 1,332 words in the tables, so we timed HTML export instead.";

const summary =
  "**NoteCraft opened the note in about a quarter of a second. AFFiNE took 17.5 seconds.** " +
  note;

export const onenoteTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  gradeNotes: {
    "Microsoft OneNote":
      "We timed OneNote against NoteCraft on one very long note of about 176,000 words. Shorter notes may feel much closer. We didn’t time syncing, handwriting or searching.",
    NoteCraft: note,
    AFFiNE: note,
  },
  summary,
  method:
    "We timed the standalone Mac apps, NoteCraft 0.0.42 and AFFiNE 0.27.4, on December 26, 2026. We used the same Mac mini (M4, 16 GB, macOS 26.6.2) offline. We imported the note before timing. We alternated which app went first and took the middle time of three rounds for each job. We repeated one round because background activity differed too much.\n\nWe clicked the saved note and waited for the first screen of text. Then we entered “marigold” in the note’s Find box and waited for the only match to appear in the last sentence. We counted the first correct picture that stayed still for 0.2 seconds, excluding that wait. Our timer can miss a slight fade. Allowing another 57 milliseconds for it didn’t change either grade. For HTML export we included the time to prepare the file and write it to disk. We excluded the time we spent choosing a folder and confirming.\n\nAFFiNE 0.27.4 crashed when we quit it after timing. We checked the last HTML file again after the crash. All 176,271 words and all 32 tables were there.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/notes/README.md",
  images: [],
  runs: [
    {
      app: "NoteCraft",
      tasks: [
        {
          task: "Open the saved note",
          ms: [268.76, 263.64, 259.17],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [561.58, 588.33, 574.83],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the note to HTML",
          ms: [195.69, 190.69, 191.89],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Open the saved note",
          ms: [17330.22, 17533.97, 17608.19],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [1908.98, 1890.19, 1905.27],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the note to HTML",
          ms: [1825.15, 1750.65, 1560.96],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const onenoteTimes =
  "**OneNote took 3.2 seconds to paste a 176,000-word note, and NoteCraft took 0.2.** Cutting the whole note took 1.6 seconds and 0.1. Undoing that took 1.5 seconds and 0.2.";

export const onenoteNotecraftTrial: Trial = {
  graded: true,
  fullGroup: true,
  platform: "mac",
  metric: "Pasting and cutting a 176,000-word note",
  gradeNotes: {
    NoteCraft:
      "We timed NoteCraft against OneNote on one very long note of about 176,000 words. Shorter notes may feel much closer.",
  },
  scope: "Three rounds of three jobs · Mac · December 27, 2026",
  summary: onenoteTimes,
  method:
    "December 27, 2026 · We used the Mac apps, OneNote 16.118 and NoteCraft 0.0.42, on a Mac with an M4 Max chip, 48 GB of memory and macOS 27.2. OneNote’s notebook was on OneDrive and NoteCraft’s was on the Mac. The note was the one from our AFFiNE test, with 176,271 words and 32 tables.\n\nEach time runs from the key press until the last large change on the page. A blinking cursor and spelling marks didn’t count. OneNote got formatted text and NoteCraft got Markdown, so both could build the tables. We selected the whole note before we timed cutting it.\n\nWe used the middle of three times for each job and switched which app went first. OneNote’s times for cutting varied by 15.5%, but no extra round could have changed either letter.\n\nWe also timed opening the saved note, but left it out of the grade. OneNote kept redrawing the page for over two seconds after we could read it. We dropped finding a word because both apps took under a second. We also dropped exporting, which OneNote for Mac couldn’t match, and bold, which our timer didn’t pick up in NoteCraft.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/onenote-notecraft/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft OneNote",
      tasks: [
        {
          task: "Paste a 176,000-word note",
          ms: [2929, 3177, 3357],
          rounds: [1, 2, 3],
        },
        {
          task: "Cut the whole note",
          ms: [1559, 1361, 1603],
          rounds: [1, 2, 3],
        },
        { task: "Undo the cut", ms: [1538, 1467, 1466], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "NoteCraft",
      tasks: [
        {
          task: "Paste a 176,000-word note",
          ms: [231, 213, 204],
          rounds: [1, 2, 3],
        },
        { task: "Cut the whole note", ms: [78, 72, 72], rounds: [1, 2, 3] },
        { task: "Undo the cut", ms: [196, 195, 208], rounds: [1, 2, 3] },
      ],
    },
  ],
};

export const onenotePerformance = {
  summary: onenoteTimes + "\n\n" + onenoteTrial.summary,
  method: onenoteTrial.method,
  limits:
    "We timed OneNote only against NoteCraft, not AFFiNE. We timed NoteCraft’s standalone Mac app. The version in Agent-Native Desktop was 0.0.34.",
  scope:
    "Median times for one note of about 176,000 words, three rounds per app in each test · December 26 and 27, 2026",
  evidence: "How we timed it, and every run",
};
