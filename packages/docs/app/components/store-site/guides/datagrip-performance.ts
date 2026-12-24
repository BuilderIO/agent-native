import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const times =
  "DBeaver took 5.7 seconds to export 2,000,000 rows and DataGrip took 21.7. Loading 50,000 rows took DataGrip 3.2 seconds and DBeaver 22.6. The join took DataGrip 4.6 seconds and DBeaver 3.9, and listing 5,000 tables 4.1 and 1.5.";
// These go right at the result.
const tested =
  "We timed four jobs on the same PostgreSQL 16.4 database: running a join, loading 50,000 rows, exporting 2,000,000 rows to CSV and listing 5,000 tables. We didn’t time starting the apps, typing queries, editing data or other databases.";
const method =
  "DataGrip 2026.3.2 and DBeaver 26.3.1 ran on a MacBook Pro with M2 Pro, 16 GB, macOS 26.5.2. Five rounds, taking turns to go first. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete.";
const limits =
  "DataGrip loaded 500 rows at first in the join and DBeaver up to 50,000. For the 50,000-row job both were set to 50,000. Listing 5,000 tables includes connecting to the database, in both apps. Choosing export options and typing the file name aren’t in the times. That left out about 8 seconds per export in DataGrip and about 14 in DBeaver, including our own checks. The export ends when the file is complete, not when the app shows its message. The two files differ by about 3% in size, because DataGrip writes times with six decimal places and DBeaver with three. Both had the right 2,000,000 rows. DataGrip’s bundled AI plugin was turned off. After three rounds, DBeaver’s slowest export was 17% (1.0 seconds) above its fastest. Over 15% and over 0.25 seconds, our rule asks for two more rounds. All five count. We ordered the two extra rounds after seeing the first three rounds’ times. The rule itself was written before round 1. Between rounds 3 and 4, we ran another database test on the same Mac. Two earlier rounds stopped because of a fault in our own test kit. We dropped both for both apps without looking at their times. A cover in our check pictures hid a small part of DBeaver’s results. The picture readers still accepted all 40 pictures.";

export const datagripTrial: Trial = {
  summary: times,
  method: "December 24, 2026 · " + tested + " " + method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/datagrip-dbeaver/README.md",
  runs: [
    {
      app: "DataGrip",
      tasks: [
        {
          task: "Run a join",
          ms: [4513.3, 4568.5, 4578.4, 4746.8, 4587.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Load 50,000 rows",
          ms: [3181.9, 3233.3, 3142.3, 3221, 3228.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export to CSV",
          ms: [21427.8, 22442.5, 21656.5, 22492.3, 20880.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "List 5,000 tables",
          ms: [4092.3, 4129.5, 4063.1, 4235, 4067.4],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DBeaver",
      tasks: [
        {
          task: "Run a join",
          ms: [3895.3, 3973.4, 3890, 3955.9, 3864.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Load 50,000 rows",
          ms: [22584.8, 22703.8, 22671.8, 22483, 22637.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export to CSV",
          ms: [5733.9, 5717.4, 6708.5, 5734.2, 5942.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "List 5,000 tables",
          ms: [1457.9, 1466.9, 1471.5, 1486.8, 1491.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  images: [],
};

export const datagripPerformance = {
  summary: times + " " + tested,
  scope: "Four jobs, five rounds each on one Mac.",
  method: "December 24, 2026 · " + method,
  limits,
  evidence: "See all timings",
  shortLabels: {
    "Run a join": "Run a join",
    "Load 50,000 rows": "Load 50,000 rows",
    "Export to CSV": "Export to CSV",
    "List 5,000 tables": "List 5,000 tables",
  },
};

const dbgateTimes =
  "Loading 50,000 rows took DataGrip 3.2 seconds and DbGate 1.4. Exporting 2,000,000 rows took DataGrip 22.2 seconds and DbGate 9.0. The join took DataGrip 4.5 seconds and DbGate 3.6, and listing 5,000 tables 4.2 and 2.6.";
// These go right at the result.
const dbgateTested =
  "We timed four jobs on the same PostgreSQL 16.4 database: running a join, loading 50,000 rows, exporting 2,000,000 rows to CSV and listing 5,000 tables. We didn’t time starting the apps, typing queries, editing data or other databases.";
const dbgateMethod =
  "DataGrip 2026.3.2 and DbGate Community 7.4.0 ran on a MacBook Pro with M2 Pro, 16 GB, macOS 26.5.2. Three rounds, taking turns to go first. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete.";
const dbgateLimits =
  'DataGrip’s grade comes from our test with DBeaver. We ran DataGrip again here only to compare it with DbGate. DataGrip loaded 500 rows at first in the join. DbGate’s status bar showed 2,880. Listing the tables includes connecting to the database, in both apps. DataGrip listed the 5,000 tables of one schema and DbGate all 5,006 tables of the database. DbGate shows the first names while it’s still loading. We timed both until the list was complete. Choosing export options and typing the file name aren’t in the times. That left out about 8 seconds per export in DataGrip and about 4 in DbGate, including our own checks. The export ends when the file is complete, not when the app shows its message. DataGrip’s file was about 7% larger. Both had the right 2,000,000 rows. DbGate asks before it loads all rows. We ticked "Don’t ask again" once before the test, just as we set DataGrip to 50,000 rows. DataGrip’s bundled AI plugin, and DbGate’s updates and usage statistics, were turned off. Our timer ignores color differences of one level out of 255. About a second after its last visible change, DbGate’s picture shifts by one level at the end of two jobs, the 50,000 rows and the table list. Counting that last shift would add about a second to each. DbGate would keep its A, and it would still have the shorter time in all four jobs. Before the counted rounds, we threw out a first practice, because our picture reader took DbGate’s first table names for the finished list. We made the question clearer for both apps and repeated the practice.';

export const dbgateTrial: Trial = {
  graded: true,
  summary: dbgateTimes,
  method:
    "December 24, 2026 · " +
    dbgateTested +
    " " +
    dbgateMethod +
    " " +
    dbgateLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/datagrip-dbgate/README.md",
  runs: [
    {
      app: "DataGrip",
      tasks: [
        { task: "Run a join", ms: [4513.1, 4504.7, 4505.4], rounds: [1, 2, 3] },
        {
          task: "Load 50,000 rows",
          ms: [3189.6, 3275.0, 3231.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Export to CSV",
          ms: [22187.7, 22681.5, 21270.1],
          rounds: [1, 2, 3],
        },
        {
          task: "List 5,000 tables",
          ms: [4362.3, 4233.6, 4174.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DbGate",
      tasks: [
        { task: "Run a join", ms: [3553.0, 3564.3, 3566.9], rounds: [1, 2, 3] },
        {
          task: "Load 50,000 rows",
          ms: [1419.8, 1419.3, 1445.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export to CSV",
          ms: [8958.2, 8919.4, 9005.4],
          rounds: [1, 2, 3],
        },
        {
          task: "List 5,000 tables",
          ms: [2595.2, 2594.4, 2585.1],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
  images: [],
};
