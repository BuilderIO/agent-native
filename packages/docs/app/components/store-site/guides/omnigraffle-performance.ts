import type { Trial } from "../store-fieldwork";
const summary =
  "**Excalidraw opened a complex drawing in under a second. OmniGraffle took nearly ten seconds just to show its window.** On the same Mac, duplicating a large group of shapes and deleting it each took over ten seconds in OmniGraffle and under a second in Excalidraw.";
export const omniMacTrial: Trial = {
  summary,
  fullGroup: true,
  platform: "mac",
  unranked: true,
  metric: "OmniGraffle and Excalidraw on a Mac",
  scope: "Three rounds per job · December 27, 2026",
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

export const omniTrioPerformance = {
  summary: // i18n-ignore: Translated under cmp:omnigraffle:trial.summary and orig:omnigraffle:perf.summary.
    "**Excalidraw was quickest overall at our three flowchart jobs.** Graphviz Online opened the graph soonest but took over four times as long as the other two to change a label or swap the graph. OmniGraffle was slowest to open it.",
  method:
    "On December 28, 2026 we ran OmniGraffle 7.26.1, Excalidraw on excalidraw.com and Graphviz Online on one Mac mini with an M1 chip, 16 GB of memory and macOS 26.6.2, with the two websites in Chrome 159. All three used a grid of 300 nodes and 450 connections. We opened it, changed one node’s label and replaced it with a second 300-node graph. Each time ran until the last change on screen, read from one screen recorder. We changed which app went first over three rounds and used the middle time for each job.",
  limits:
    "Graphviz Online has no file to open, so we opened a web address that carries the graph. To change the label, we typed a new one in OmniGraffle and Excalidraw with the node already selected, and changed a word of the text in Graphviz Online. Typing is part of each time. Excalidraw’s lines weren’t attached to its boxes. OmniGraffle ran on an existing free trial, and the websites were cached after one practice turn.",
  scope: "Three rounds per job · Mac · December 28, 2026",
  evidence: "How we timed it, and every run",
};

export const omniTrioTrial: Trial = {
  summary: omniTrioPerformance.summary,
  graded: true,
  fullGroup: true,
  noSeparateNote: true,
  platform: "mac",
  scope: omniTrioPerformance.scope,
  method: omniTrioPerformance.method + " " + omniTrioPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/omnigraffle-three-apps/README.md",
  images: [],
  runs: [
    {
      app: "OmniGraffle",
      tasks: [
        {
          task: "Open a flowchart with 300 nodes and 450 connections",
          ms: [1426, 1434, 1412],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one label in a 300-node flowchart",
          ms: [159, 162, 158],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace the flowchart with a second 300-node graph",
          ms: [426, 425, 434],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Open a flowchart with 300 nodes and 450 connections",
          ms: [604, 602, 600],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one label in a 300-node flowchart",
          ms: [161, 169, 161],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace the flowchart with a second 300-node graph",
          ms: [395, 403, 392],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Graphviz Online",
      tasks: [
        {
          task: "Open a flowchart with 300 nodes and 450 connections",
          ms: [280, 293, 277],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one label in a 300-node flowchart",
          ms: [1694, 1703, 1677],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace the flowchart with a second 300-node graph",
          ms: [1705, 1693, 1687],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
