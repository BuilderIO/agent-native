import type { Trial } from "../store-fieldwork";

const summary =
  "**tldraw and Excalidraw both felt quick.** Neither took more than a third of a second for any job. Restoring 560 deleted pictures took 0.31 seconds in tldraw and 0.08 in Excalidraw. That difference alone put tldraw a grade behind. AFFiNE took 3.5 seconds to restore the pictures, 7 seconds to move them and 12.1 seconds to group them.";
const method =
  "We opened the public web apps in Chrome 159.0.8154.113 on one Mac (Apple M4, 16 GB, macOS 27.2.1). We stayed signed out and took each tab offline after loading. We arranged the same 560 small pictures on one board in each editor, using Edgeless in AFFiNE. We took the middle time from three rounds, rotating which app went first.";
const limits =
  "We timed each shortcut or drag until the whole board showed the result and responded again. We checked every picture by its color pattern. We gave full credit for finishing within 0.10 seconds of the fastest app on each job. Smaller boards may feel the same in all three. We didn’t time loading the sites, drawing by hand or working together.";
const note =
  "This grade comes from one board with 560 pictures in the web apps, offline after loading.";
const scope = "Median of three rounds · December 26, 2026";

export const tldrawTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    tldraw: note,
    Excalidraw: note + " The ranking uses our seating-chart test.",
    AFFiNE: note,
  },
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/whiteboard-pictures/README.md",
  images: [],
  runs: [
    {
      app: "tldraw",
      tasks: [
        {
          task: "Undo deleting 560 pictures",
          ms: [306.980469, 309.82666, 313.65918],
          rounds: [1, 2, 3],
        },
        {
          task: "Move all 560 pictures",
          ms: [113.773193, 119.957275, 95.629395],
          rounds: [1, 2, 3],
        },
        {
          task: "Group all 560 pictures",
          ms: [70.875, 63.311768, 45.655762],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Excalidraw",
      tasks: [
        {
          task: "Undo deleting 560 pictures",
          ms: [94.834961, 82.119629, 67.984375],
          rounds: [1, 2, 3],
        },
        {
          task: "Move all 560 pictures",
          ms: [88.74585, 90.896973, 79.878906],
          rounds: [1, 2, 3],
        },
        {
          task: "Group all 560 pictures",
          ms: [62.837891, 56.705566, 62.543701],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Undo deleting 560 pictures",
          ms: [3560.884033, 3537.846436, 3539.562256],
          rounds: [1, 2, 3],
        },
        {
          task: "Move all 560 pictures",
          ms: [6982.416504, 6940.270264, 7006.468994],
          rounds: [1, 2, 3],
        },
        {
          task: "Group all 560 pictures",
          ms: [12086.053223, 12116.775146, 12186.146484],
          rounds: [1, 2, 3],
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
    "Undo deleting 560 pictures": "Restore pictures",
    "Move all 560 pictures": "Move pictures",
    "Group all 560 pictures": "Group pictures",
  },
  evidence: "How we timed it, and every run",
};
