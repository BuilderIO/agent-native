import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Excalidraw opened our large seating charts a little faster. tldraw was a little faster at moving all 3,240 seats and undoing the move. The biggest gap was in moving the seats, about 72 milliseconds per chart on average. You’d hardly notice it. Both earned full marks (A) because we agreed before testing to count up to 100 milliseconds per action as equal, or 800 milliseconds for the eight actions in each total.";
const method =
  "We built tldraw 5.7.0 and Excalidraw 0.18.1 into separate local test pages. We ran both offline in headless Chrome 159.0.8154.113 on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Each round covered eight different seating charts. For each job we added the eight waits and took the middle total from three rounds.";
const limits =
  "We started the clock when we opened the chart, began dragging the selected seats or pressed Undo. We stopped when the whole chart was in place and the page responded again. We included any freeze longer than a second that began in the next two seconds. A second AI reader checked all 144 final pictures without seeing the app names or times and found no errors. These results don’t tell you how fast the websites load or how drawing by hand or working together feels.";
const note =
  "These grades compare only the two editors running in our own test pages. AFFiNE wasn’t in this test.";
const scope =
  "Median total for eight charts over three rounds · December 26, 2026";

export const tldrawTrial: Trial = {
  fullGroup: true,
  gradeNotes: { tldraw: note, Excalidraw: note },
  translatedNotes: ["speed.whiteboardAppsTimed"],
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/tldraw-excalidraw/README.md",
  images: [],
  runs: [
    {
      app: "tldraw",
      tasks: [
        {
          task: "Open eight seating charts with 3,240 seats each",
          ms: [2465.734, 2407.679, 2469.062],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Move all 3,240 seats on each chart",
          ms: [1598.957, 1555.804, 1486.839],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Undo the move on each chart",
          ms: [952.191, 942.237, 938.112],
          rounds: [1, 2, 3],
          actions: 8,
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Open eight seating charts with 3,240 seats each",
          ms: [1988.433, 1975.576, 1988.321],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Move all 3,240 seats on each chart",
          ms: [2131.869, 2178.701, 2120.715],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Undo the move on each chart",
          ms: [1322.844, 1388.778, 1338.813],
          rounds: [1, 2, 3],
          actions: 8,
        },
      ],
    },
  ],
};

export const tldrawPerformance = {
  summary,
  method,
  limits,
  scope,
  shortLabels: {
    "Open eight seating charts with 3,240 seats each": "Open charts",
    "Move all 3,240 seats on each chart": "Move seats",
    "Undo the move on each chart": "Undo moves",
  },
  evidence: "How we timed it, and every run",
};
