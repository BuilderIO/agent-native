import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**dbdiagram.io was quickest to import and lay out a large database diagram. ChartDB responded fastest to smaller edits** like renaming a column or deleting a table.\n\ndrawDB showed the diagram quickly, then froze. The times include that wait. Smaller diagrams may behave differently.";
const method =
  "We gave all three the same made-up database with 1,600 tables and 1,599 links. We used the dbdiagram.io website without signing in, and the public versions of drawDB 1.9.0 and ChartDB 1.21.0 locally from source. Get installs a slightly different version of drawDB. We used Chrome 159 without a visible window on one Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.7.4) on December 27, 2026. We used the middle time for each job, from five rounds for dbdiagram.io and four for the others, and allowed a tenth of a second per job before deducting points.";
const limits =
  "Each time runs from just before the first click or key press until the page is ready to use again: the finished diagram is there, the page reacts, and no freeze of more than one second starts within the next two seconds. If one starts, its end counts. We don’t count highlights fading on content that’s already there. In dbdiagram.io you rename and delete in the text. We deleted the table and its links with one Replace All, while the other two have a delete button. Each app arranged the tables from its own starting layout. We didn’t time reopening a saved diagram, because dbdiagram.io needs an account for that. In our test of December 26, drawDB was ready sooner than ChartDB after reopening. After round 3 we stopped counting color changes nobody can see. That shortened three ChartDB times. It gets a D either way. We checked for the end of dbdiagram.io’s Arrange job twice a second, so that time may be up to half a second too long.";
const scope =
  "Middle time until the page was ready to use again, four or five rounds each · December 27, 2026";

export const dbdiagramTrial: Trial = {
  fullGroup: true,
  extendedTasks: [
    "Turn an SQL file with 1,600 tables into a diagram",
    "Rename a column",
    "Delete a table",
    "Arrange all tables automatically",
  ],
  gradeNotes: {
    "dbdiagram.io":
      "This C is a close call. dbdiagram.io got 73.0 points, and a B starts at 75. Leaving out any one round gives 72.8 to 73.4.",
  },
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/dbdiagram-drawdb-chartdb/README.md",
  images: [],
  runs: [
    {
      app: "dbdiagram.io",
      tasks: [
        {
          task: "Turn an SQL file with 1,600 tables into a diagram",
          ms: [5034, 5036, 5237.3, 4982.9, 4985.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Rename a column",
          ms: [4373.2, 4171.4, 4436.9, 4324.1, 4289.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Delete a table",
          ms: [8664.4, 8828.6, 9053.7, 8634, 9029.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Arrange all tables automatically",
          ms: [885.3, 1151.9, 883.7, 852.9, 829.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "drawDB",
      tasks: [
        {
          task: "Turn an SQL file with 1,600 tables into a diagram",
          ms: [18359.2, 18474.6, 18559.4, 18566.7],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Rename a column",
          ms: [12293.7, 12684.1, 12606.5, 12442.5],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Delete a table",
          ms: [12383.1, 12730.2, 12735.1, 12533],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Arrange all tables automatically",
          ms: [14470.5, 14717.3, 14675.8, 14588.3],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
    {
      app: "ChartDB",
      tasks: [
        {
          task: "Turn an SQL file with 1,600 tables into a diagram",
          ms: [7127.9, 7157.2, 7039.2, 7037.7],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Rename a column",
          ms: [3170, 3188, 3170, 3132],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Delete a table",
          ms: [3243.1, 3271.9, 3202.9, 3198.3],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Arrange all tables automatically",
          ms: [32845, 34188.1, 32561.1, 33120.8],
          rounds: [1, 2, 3, 4],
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
