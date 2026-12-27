import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const openTask = "Open a flowchart with 300 nodes and 450 connections";
const editTask = "Change one label in a 300-node flowchart";
const replaceTask = "Replace the flowchart text with a second 300-node graph";
const exportTask = "Export the flowchart as a PNG";

const summary =
  "Mermaid Live Editor was quicker at opening, editing and replacing a large flowchart. Opening the 300-node graph took about 0.68 seconds in Mermaid Live Editor and 1.93 seconds in Graphviz Online. Changing one label took about 0.47 seconds against 3.21 seconds, and replacing the whole text took about 0.18 seconds against 4.47 seconds. Exporting a PNG 1,216 pixels wide took about 0.31 seconds in both.";

const method =
  "On December 27, 2026, we timed Graphviz Online and Mermaid Live Editor from local copies on one Linux computer (8 cores, 30 GB of memory), offline in Chromium 156, without signing in, with a new empty profile for each app turn. We made one flowchart with 300 nodes and 450 connections and wrote it in both DOT and Mermaid text. Opening timed the navigation until the whole drawing was on screen. Changing a label timed keyboard editing of one node name until the new drawing appeared. Replacing timed pasting a second graph of the same size until it was drawn. Exporting timed the download click until the PNG file was complete, at 1,216 pixels wide in both editors. We checked all 300 nodes, 450 connections and labels after every job. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Exporting took under a second in both, so it does not count toward the grade. We alternated which editor went first over three rounds. The layouts look different in each editor. Graphviz Online drew the graph as one tall column, so the full picture is hard to read at a glance. These grades compare only these two editors on Linux. They do not cover the hosted pages, Excalidraw, draw.io or tldraw, and they are not pooled with those tests.";

const separateNote =
  "This grade comes from a separate Linux test against the other editor only. It is not pooled with draw.io, Excalidraw or tldraw.";

export const graphvizMermaidTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "linux",
  gradeNotes: {
    "Graphviz Online": separateNote,
    "Mermaid Live Editor": separateNote,
  },
  scope:
    "Median times for four jobs, three rounds each in Graphviz Online and Mermaid Live Editor · Linux · December 27, 2026",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/graphviz-mermaid-linux/README.md",
  images: [],
  runs: [
    {
      app: "Graphviz Online",
      tasks: [
        { task: openTask, ms: [1919, 1933, 1974], rounds: [1, 2, 3] },
        { task: editTask, ms: [3248, 3208, 3182], rounds: [1, 2, 3] },
        { task: replaceTask, ms: [4418, 4467, 4530], rounds: [1, 2, 3] },
        { task: exportTask, ms: [304, 304, 304], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "Mermaid Live Editor",
      tasks: [
        { task: openTask, ms: [682, 681, 680], rounds: [1, 2, 3] },
        { task: editTask, ms: [466, 470, 466], rounds: [1, 2, 3] },
        { task: replaceTask, ms: [177, 170, 176], rounds: [1, 2, 3] },
        { task: exportTask, ms: [311, 311, 311], rounds: [1, 2, 3] },
      ],
    },
  ],
};
