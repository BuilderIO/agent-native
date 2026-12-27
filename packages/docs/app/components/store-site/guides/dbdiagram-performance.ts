import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "For a large diagram you revisit often, **drawDB got us back to work sooner after reopening it or rearranging tables.** ChartDB was quicker only after importing the SQL file.\n\nIn drawDB the diagram shows up fast, then the page freezes for a while. Our times include that wait.\n\nSmaller diagrams may behave differently. We tested dbdiagram.io separately against drawDB with 1,600 tables.";
const method =
  "We ran the public versions of drawDB 1.9.0 and ChartDB 1.21.0 locally from source. Get installs a slightly different version of drawDB. ChartDB’s website asks you to sign in during longer sessions. We disconnected the Mac from the internet and gave both apps the same made-up database of 2,000 tables, 7,999 columns and 1,999 links. We used Chrome 159 without a visible window on one Mac mini (M4, 10 cores, 16 GB of memory, macOS 27.0.1) on December 26, 2026. We used the middle of three times for each job and allowed a tenth of a second per job before deducting points.";
const limits =
  "Each time runs from the click on Import, from the reload or from the first click for arranging until the page is ready to use again: the finished diagram is there, the page reacts, and no freeze of more than one second starts within the next two seconds. If one starts, its end counts. The finished diagram appeared sooner in drawDB, after 1.5 seconds for the import, 1.7 for the reload and 1.3 for arranging. In ChartDB it appeared after 10.1, 34.4 and 29.7 seconds. Those times don’t count toward the grades. drawDB’s page stops reacting after the diagram is there: for about 6 and then 22 seconds after an import, about 24 after a reload, about 5 after arranging. ChartDB’s page also stops reacting for more than 20 seconds, on a reload and when arranging, before its diagram is finished. After a reload, ChartDB shows the table boxes after about 12 seconds, still without their columns. Arranging didn’t start from the same picture. drawDB started from the 2,000 tables in disorder, ChartDB from its own long strip after the SQL import, because it can’t load a saved layout. drawDB needs one click, ChartDB two. We measured the diagram area and whether the page reacts. Selection outlines, tooltips and status texts don’t count. Without internet, a few of drawDB’s icons and ChartDB’s web font were missing. Tables and links were complete. Separate AI readers compared the pictures without knowing apps or times.";
const scope =
  "Median time until the page was ready to use again, three rounds each · December 26, 2026";
const closeCall =
  "Both speed grades are close calls, and we changed a rule after the test. At first we stopped the clock when the diagram was there and the page reacted for the first time. Then we saw that drawDB’s page stops reacting again after an import, for about 22 seconds. We checked that this also happens without our recording. Now the clock stops only when no long freeze follows within two seconds, for both apps and all three jobs. An AI model that knew neither the apps nor the times recommended that rule. By the first rule drawDB would get an A and ChartDB a D. If we waited only one second for another freeze, drawDB would get an A and ChartDB a C.";

export const dbdiagramTrial: Trial = {
  fullGroup: true,
  gradeNotes: { drawDB: closeCall, ChartDB: closeCall },
  translatedNotes: ["speed.databaseAppsTimed"],
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawdb-chartdb/README.md",
  images: [],
  runs: [
    {
      app: "drawDB",
      tasks: [
        {
          task: "Turn an SQL file with 2,000 tables into a diagram",
          ms: [31518.3, 32583, 32169.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Reload the page with the saved diagram",
          ms: [24680.8, 25528.8, 25674.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Arrange all 2,000 tables automatically",
          ms: [6865.1, 6862.3, 6857.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ChartDB",
      tasks: [
        {
          task: "Turn an SQL file with 2,000 tables into a diagram",
          ms: [10175.2, 10146.4, 10077.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Reload the page with the saved diagram",
          ms: [34291.8, 35346.8, 34440.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Arrange all 2,000 tables automatically",
          ms: [32335.3, 30051.2, 27986.2],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const dbdiagramPerformance = {
  summary,
  method,
  limits,
  scope,
  evidence: "How we timed it, and every run",
};

export const savedDiagramTrial: Trial = {
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "1,600 tables · Three rounds on one Mac · December 27, 2026",
  summary:
    "dbdiagram.io imported the SQL file in 1.5 seconds, compared with 4.7 seconds for drawDB. drawDB was quicker to delete a table and reopen the diagram.",
  method:
    "We alternated which app went first on an M4 Mac and took the middle of three times. We timed import until all 1,600 tables appeared and deletion until 1,599 remained. In dbdiagram.io we waited for the sidebar to update. To reopen the project, we started each editor in a fresh browser. We used dbdiagram.io online and signed out, so we pasted the saved diagram back in. The local copy of drawDB restored its saved diagram automatically. Renaming took well under a second in both apps, so it didn’t count.",
  gradeNotes: {
    "dbdiagram.io":
      "We tested dbdiagram.io online and signed out. We pasted the saved diagram back in, while drawDB ran locally and restored it automatically.",
    drawDB:
      "This grade compares drawDB with dbdiagram.io on 1,600 tables. dbdiagram.io ran online, so its saved diagram had to be pasted back in, while drawDB ran locally and restored it automatically.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawdb-chartdb/saved-diagram.md",
  images: [],
  runs: [
    {
      app: "dbdiagram.io",
      tasks: [
        {
          task: "Import 1,600 tables from SQL",
          ms: [1499, 1504, 1533],
          rounds: [1, 2, 3],
        },
        { task: "Delete one table", ms: [3660, 3791, 3777], rounds: [1, 2, 3] },
        {
          task: "Open a saved diagram",
          ms: [2811, 2830, 3176],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "drawDB",
      tasks: [
        {
          task: "Import 1,600 tables from SQL",
          ms: [4592, 4652, 4655],
          rounds: [1, 2, 3],
        },
        { task: "Delete one table", ms: [325, 317, 327], rounds: [1, 2, 3] },
        {
          task: "Open a saved diagram",
          ms: [1535, 1529, 1537],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
