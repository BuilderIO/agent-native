import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "With a database of 2,000 tables, both apps make you wait. drawDB was ready to use again after about 26 seconds when we reopened the diagram and 7 after arranging it; ChartDB needed about 34 and 30. ChartDB was quicker after importing the SQL file, at about 10 seconds against 32. drawDB shows the finished diagram within 2 seconds each time, but then its page stops reacting for a while. Small diagrams may feel very different. dbdiagram.io wasn’t in this test. The times show when each app was ready to use again.";
const method =
  "We timed the open-source versions of both, running locally on a rented Mac. ChartDB’s website asks you to sign in partway through longer work. We used drawDB 1.9.0 and ChartDB 1.21.0, both built from their public source code, on Dec 26, 2026, in Chrome 159 without a visible window, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 27.0.1), without an internet connection. Both got the same made-up database with 2,000 tables, 7,999 columns and 1,999 links. Each app did every job three times; the middle time counts. Each app gets a tenth of a second per job without a deduction. We timed drawDB’s own public version 1.9.0, not the slightly changed copy that Get installs.";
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
