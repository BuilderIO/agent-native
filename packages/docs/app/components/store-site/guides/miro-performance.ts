import type { Trial } from "../store-fieldwork";

const summary =
  "**Excalidraw reopened a board of 1,600 sticky notes in a quarter of a second. Miro took just over three seconds.** Duplicating every note took about a third of a second in Excalidraw and a second and a half in Miro. Adding ten photos took under two seconds in Excalidraw and over four in Miro. Deleting, exporting and zooming took well under a second in both. Smaller boards may feel much closer.";
const method =
  "On December 27, 2026, we used both web apps in Chrome 159.0.8154.113 on one Mac mini (M4, 10 cores, 16 GB of memory, macOS 27.2). Both boards held the same 1,600 sticky notes with the same text, sizes and positions. After practice we ran three rounds, alternating which app went first, and used the middle time. The first tenth of a second behind the faster app costs no points. We timed from the key press, click or drop to the last visible change on the board. A job counts toward the grade only if at least one app needs a second or more.";
const limits =
  "Miro keeps boards on its servers, so its times include our internet connection. We used its free plan. Excalidraw kept the drawing in the browser. Both had been open in this browser before, so a first visit may take longer. For Miro’s opening time we left out its AI assistant, which showed an old suggestion for a few more seconds. Counting it, Miro would take nearly six seconds and still get a D. The photos were computer-made JPEGs of about 1.5 MB each. We timed until all ten were on the board and didn’t check when Miro had finished uploading them. We didn’t time drawing by hand or working together.";
const scope =
  "Median times for three jobs on a board with 1,600 sticky notes, three rounds per app · December 27, 2026";

export const miroTrial: Trial = {
  graded: true,
  fullGroup: true,
  platform: "mac",
  summary,
  scope,
  method: method + " " + limits,
  gradeNotes: {
    Miro: "This grade compares Miro’s free plan with Excalidraw on one board with 1,600 notes.",
    Excalidraw:
      "This grade compares Excalidraw only with Miro on one board with 1,600 notes.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/miro-excalidraw/README.md",
  images: [],
  runs: [
    {
      app: "Miro",
      tasks: [
        {
          task: "Open a board with 1,600 notes",
          ms: [3188.8, 3380.2, 3242.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate all 1,600 notes",
          ms: [1656.1, 1556.2, 1543.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Add ten 12-megapixel photos",
          ms: [4439.1, 4401.6, 4419.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Open a board with 1,600 notes",
          ms: [241.9, 276.1, 246.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate all 1,600 notes",
          ms: [311.7, 269.4, 312.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Add ten 12-megapixel photos",
          ms: [1768.8, 1691.7, 1764.6],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
export const miroPerformance = {
  summary,
  method,
  limits,
  scope,
  evidence: "How we timed both apps and every round",
};
