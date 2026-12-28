import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const times =
  "**TablePlus ran a join and loaded a large result much sooner than DBeaver.** DbGate was quickest to list a large number of tables.\n\nFor a large CSV export, DBeaver finished first, then DbGate. TablePlus took far longer.";
// These go right at the result.
const tested =
  "We used TablePlus 27.6.2 in its free version, DBeaver 26.3.1 and DbGate Community 7.4.0 on one Mac mini with an M1, 16 GB of memory and macOS 26.6.2, with the same local PostgreSQL 16.16 database. It held made-up shop data with 10,000 customers, 5,000 products, 400,000 orders and 2,000,000 order items, and a second database with 5,000 empty tables.";
const jobs =
  "We timed four jobs: listing the 5,000 tables, running a join that returns 2,880 rows, loading 50,000 rows and exporting 2,000,000 rows to CSV. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete. The apps took turns going first, and we used the middle time of three rounds.";
const limits =
  "DBeaver needed three steps to show the list of tables, and we added up its waits. We repeated the first export and load rounds in all three apps, so those first rounds aren’t counted. TablePlus showed its free trial notice and we met none of its limits. We ran DBeaver in UTC, because at Pacific time its export changed 233 timestamps that fall in the hour skipped for daylight saving. TablePlus and DbGate kept them. All three apps’ exported files had the right rows.";

export const tableplusTrial: Trial = {
  graded: true,
  fullGroup: true,
  platform: "mac",
  summary: times,
  method: "December 28, 2026 · " + tested + " " + jobs + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/tableplus-dbeaver/README.md",
  runs: [
    {
      app: "TablePlus",
      tasks: [
        { task: "List 5,000 tables", ms: [798, 765, 783], rounds: [1, 2, 3] },
        { task: "Run a join", ms: [690, 689, 690], rounds: [1, 2, 3] },
        { task: "Load 50,000 rows", ms: [256, 246, 242], rounds: [1, 2, 3] },
        { task: "Export to CSV", ms: [20546, 20603, 20608], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "DBeaver",
      tasks: [
        {
          task: "List 5,000 tables",
          ms: [1296, 1291, 1293],
          rounds: [1, 2, 3],
        },
        { task: "Run a join", ms: [3265, 3234, 3285], rounds: [1, 2, 3] },
        {
          task: "Load 50,000 rows",
          ms: [11726, 11493, 11591],
          rounds: [1, 2, 3],
        },
        { task: "Export to CSV", ms: [4847, 4720, 4795], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "DbGate",
      tasks: [
        { task: "List 5,000 tables", ms: [633, 627, 617], rounds: [1, 2, 3] },
        { task: "Run a join", ms: [1003, 1026, 986], rounds: [1, 2, 3] },
        { task: "Load 50,000 rows", ms: [653, 654, 658], rounds: [1, 2, 3] },
        { task: "Export to CSV", ms: [6873, 6875, 6866], rounds: [1, 2, 3] },
      ],
    },
  ],
  images: [],
};

export const tableplusPerformance = {
  summary: times,
  scope: "Four jobs, three rounds each on one Mac.",
  method: "December 28, 2026 · " + tested + " " + jobs,
  limits,
  evidence: "See all timings",
  shortLabels: {
    "Run a join": "Run a join",
    "Load 50,000 rows": "Load 50,000 rows",
    "Export to CSV": "Export to CSV",
    "List 5,000 tables": "List 5,000 tables",
  },
};
