import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const note =
  "We compared only NoteCraft and AFFiNE on one made-up note of about 176,000 words. Shorter notes may feel much closer. NoteCraft saved the whole note, but its plain-text copy left out all 1,332 words in the tables. We timed HTML export instead.";

export const onenoteTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  gradeNotes: {
    NoteCraft: note,
    AFFiNE: note,
  },
  summary:
    "**NoteCraft opened the note in about a quarter of a second. AFFiNE took 17.5 seconds.** Both apps found the word in the last line and exported every word, including the tables. " +
    note,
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

export const onenotePerformance = {
  summary: onenoteTrial.summary,
  method: onenoteTrial.method,
  limits:
    "We didn’t sign in to OneNote, so we couldn’t time it. We timed NoteCraft’s standalone Mac app. The version in Agent-Native Desktop was 0.0.34.",
  scope:
    "Median times for one note of about 176,000 words, three rounds per app · December 26, 2026",
  evidence: "How we timed it, and every run",
};
