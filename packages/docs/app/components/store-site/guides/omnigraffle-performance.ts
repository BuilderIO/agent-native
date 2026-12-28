import type { Trial } from "../store-fieldwork";
const summary =
  "Excalidraw opened a drawing with 2,400 shapes in under a second. OmniGraffle needed nearly ten seconds just to show its window. Duplicating 10,000 shapes and deleting them each took over ten seconds in OmniGraffle and under a second in Excalidraw.";
export const omniMacTrial: Trial = {
  summary,
  fullGroup: true,
  platform: "mac",
  apart: true,
  graded: true,
  metric: "OmniGraffle and Excalidraw on a Mac",
  scope: "Three rounds per job · December 27, 2026",
  gradeNotes: {
    OmniGraffle:
      "The Mac comparison with Excalidraw gives OmniGraffle credit as soon as its window appeared. Graphviz Online’s results are from a separate Linux comparison.",
  },
  method:
    "December 27, 2026 · We ran OmniGraffle 7.26.1 and Excalidraw in Chrome 159 on one Mac with macOS 26.6.2. We loaded Excalidraw before going offline. We made the same drawings in each app’s own format. Both apps were already running. Opening ended when OmniGraffle’s window appeared because we couldn’t record its screen. For Excalidraw, we waited for the drawing to appear. That gives OmniGraffle a head start. We repeated opening after an earlier test included starting OmniGraffle.\n\nWe selected all 10,000 shapes before starting the clock. We timed from the key press until there were 20,000 shapes or the canvas was empty. We checked OmniGraffle’s selection status and Excalidraw’s canvas. The timing tools were already running, so the clocks exclude script startup and waits. We replaced Move with Delete before round one because moving the selection with one key press timed out in OmniGraffle practice. We dropped PNG export because the apps started writing at different stages of the save dialog. We alternated which app went first and kept all three rounds. Excalidraw’s Delete times ranged from 144 to 191 ms, a spread of 32.4% of the median. The 47 ms difference was within our 100 ms allowance.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/omnigraffle-excalidraw/README.md",
  images: [],
  runs: [
    {
      app: "OmniGraffle",
      tasks: [
        {
          task: "Open a drawing with 2,400 shapes",
          ms: [9812, 9802, 9792],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 10,000 shapes",
          ms: [10542, 10822, 10417],
          rounds: [1, 2, 3],
        },
        {
          task: "Delete 10,000 shapes",
          ms: [13865, 14259, 14325],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Open a drawing with 2,400 shapes",
          ms: [914, 917, 923],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate 10,000 shapes",
          ms: [1066, 983, 981],
          rounds: [1, 2, 3],
        },
        {
          task: "Delete 10,000 shapes",
          ms: [191, 144, 145],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
