import type { Trial } from "../store-fieldwork";

const note =
  "The gap may be smaller with everyday notes than with this 176,000-word example. Choose HTML to keep table text in NoteCraft. The saved note was complete, but the plain-text export lost all 1,332 words in its tables. The export time here is for HTML.";

const summary =
  "**NoteCraft opened the whole note far sooner than AFFiNE.** " + note;

const onenoteSummary =
  "**NoteCraft pasted a very long note, cut it and undid the cut far sooner than OneNote or AFFiNE.** AFFiNE took over half a minute to paste it and more than a minute to cut it. With everyday notes the gaps may be smaller. To export tables from NoteCraft, choose HTML: in an earlier test, its plain-text export lost all the text in them.";
const onenoteMethod =
  "December 28, 2026 · We used the middle time of five rounds for each job. Every app got the same made-up note, with 55,785 words and 32 tables. NoteCraft and AFFiNE got it as Markdown text and OneNote as formatted text, so each could build the tables. We pasted it into an empty page, selected everything and cut it, then undid the cut. Each time runs from the command key until the last large change on screen. AFFiNE keeps building parts of a paste that are off screen, so for that job we stopped when its processor use dropped, which is accurate to about 0.6 seconds. All ran on one Mac with an M4 Max chip, 48 GB of memory and macOS 27.2, with the network on: OneNote 16.118 with a test notebook that syncs to OneDrive, AFFiNE 0.27.4 with a local workspace, and the NoteCraft web edition that Get installs (Desktop 0.2.2490, where the app shows 0.0.42) in Chrome 159. The apps took turns going first. We repeated readings taken while other programs were busy, or that our own script spoiled.";

export const onenoteTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary: onenoteSummary,
  method: onenoteMethod,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/onenote-notecraft/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft OneNote",
      tasks: [
        {
          task: "Paste a 56,000-word note",
          ms: [1271, 781, 880, 802, 1121],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [291, 291, 298, 291, 288],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Undo the cut",
          ms: [488, 577, 746, 579, 490],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "NoteCraft",
      tasks: [
        {
          task: "Paste a 56,000-word note",
          ms: [166, 163, 147, 161, 132],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [35, 64, 35, 48, 38],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Undo the cut",
          ms: [154, 128, 134, 136, 130],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Paste a 56,000-word note",
          ms: [35676, 34998, 35868, 35431, 36838],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [88792, 85127, 87539, 80342, 92977],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Undo the cut",
          ms: [10774, 10026, 10850, 10960, 10620],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

// The older two-app test. The five-round test above sets the grades, so these are times only.
export const onenoteOpenTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "Opening and exporting a 176,000-word note",
  scope: "Three rounds on one Mac, December 26, 2026",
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

export const onenotePerformance = {
  summary: onenoteTrial.summary,
  method: onenoteTrial.method,
  limits:
    "This test doesn’t cover opening, searching, syncing or handwriting. OneNote’s paste and undo times varied by about half from round to round.",
  scope:
    "Median times for three jobs on one long note, five rounds each · December 28, 2026",
  evidence: "How we timed it, and every run",
};
