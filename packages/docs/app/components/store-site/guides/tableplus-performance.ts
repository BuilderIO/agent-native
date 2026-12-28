import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const times =
  "**TablePlus made browsing a large MySQL result much quicker.** The rows appeared in under a second, while DBeaver took far longer.\n\nFor large CSV exports the advantage switched to DBeaver, which finished sooner.";
// These go right at the result.
const tested =
  "We timed four jobs on the same MySQL 8.4.9 database: running a join, loading 50,000 rows, exporting 2,000,000 rows to CSV and listing 5,000 tables. We didn’t time starting the apps, typing queries, editing data or other databases.";
const method =
  "TablePlus 27.6.0, in its free version, and DBeaver 26.3.1 ran on a MacBook Pro with M2 Pro, 16 GB, macOS 26.5.2. Three rounds, taking turns to go first. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete.";
const limits =
  "TablePlus ran in its free version, which allows two tabs. We turned off its automatic updates before the test. TablePlus had no row limit and DBeaver was set to load up to 50,000 rows. Both apps were already connected to the database before the job that lists 5,000 tables. Choosing export options and typing the file name aren’t in the times. That left out about 9 seconds per export in TablePlus and about 14 in DBeaver, including our own checks. The export ends when the file is complete, not when the app shows its message. The two files differ by about 2% in size, because DBeaver puts quotes around dates and column names. Both had the right 2,000,000 rows. In rounds 2 and 3, a cover in our check pictures hid a small part of DBeaver’s results, and the first picture reader couldn’t decide on two pictures. A second reader accepted them, as our rules allow. In practice, the pictures around the end of one TablePlus job were too far apart. We repeated the practice for that job, not the counted rounds. We checked only once during a step.";

export const tableplusTrial: Trial = {
  summary: times,
  method: "December 24, 2026 · " + tested + " " + method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/tableplus-dbeaver/README.md",
  runs: [
    {
      app: "TablePlus",
      tasks: [
        {
          task: "Run a join",
          ms: [3303.7, 3294.7, 3295.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Load 50,000 rows",
          ms: [609.1, 591.1, 600.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Export to CSV",
          ms: [29136.2, 29020.6, 29104.8],
          rounds: [1, 2, 3],
        },
        {
          task: "List 5,000 tables",
          ms: [1113.8, 1128.3, 1097.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DBeaver",
      tasks: [
        {
          task: "Run a join",
          ms: [3598.8, 3568.7, 3623.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Load 50,000 rows",
          ms: [20942.2, 20924, 21039.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Export to CSV",
          ms: [6881.5, 7514.7, 7193.5],
          rounds: [1, 2, 3],
        },
        {
          task: "List 5,000 tables",
          ms: [1195.7, 1203.4, 1190.4],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
  images: [],
};

export const tableplusPerformance = {
  summary: times,
  scope: "Four jobs, three rounds each on one Mac.",
  method: "December 24, 2026 · " + tested + " " + method,
  limits,
  evidence: "See all timings",
  shortLabels: {
    "Run a join": "Run a join",
    "Load 50,000 rows": "Load 50,000 rows",
    "Export to CSV": "Export to CSV",
    "List 5,000 tables": "List 5,000 tables",
  },
};

const exportSummary =
  "**DbGate exported two million rows in under eight seconds. TablePlus took about 23 seconds.** Running a join and browsing 50,000 rows took about as long in both apps. Our screen checks were too far apart to call a winner on those two jobs.";
export const tableplusDbgateTrial: Trial = {
  linkThrough: "TablePlus",
  graded: true,
  fullGroup: true,
  platform: "mac",
  summary: exportSummary,
  method:
    "On December 27, 2026, we used DbGate Community 7.4.0 and TablePlus 27.6.0 (build 868) with the same local MySQL 8.4.9 shop database on one Mac running macOS 26.6.2. We used the middle time of three runs, or five for the TablePlus join. For the queries we waited for a stable result on screen, which can add a few seconds. For the grid we also jumped to the last row and clicked a cell. We timed each export from opening the export menu to the last write of the complete CSV file. TablePlus keeps its grade from the separate DBeaver test.",
  extendedTasks: ["Run a join"],
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/tableplus-dbgate/README.md",
  images: [],
  runs: [
    {
      app: "TablePlus",
      tasks: [
        {
          task: "Run a join",
          ms: [4799, 5096, 4981, 6347, 5014],
          rounds: [1, 2, 3, 4, 5],
        },
        { task: "Load 50,000 rows", ms: [3804, 3875, 3832], rounds: [1, 2, 3] },
        { task: "Export to CSV", ms: [23214, 23137, 23210], rounds: [1, 2, 3] },
      ],
    },
    {
      app: "DbGate",
      tasks: [
        { task: "Run a join", ms: [6017, 4917, 4826], rounds: [1, 2, 3] },
        { task: "Load 50,000 rows", ms: [4268, 4266, 4319], rounds: [1, 2, 3] },
        { task: "Export to CSV", ms: [7780, 7698, 7738], rounds: [1, 2, 3] },
      ],
    },
  ],
};
