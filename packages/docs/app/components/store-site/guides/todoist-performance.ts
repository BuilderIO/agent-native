import type { Trial } from "../store-fieldwork";

const summary =
  "**Super Productivity opens and reloads a large project noticeably faster than Vikunja.** Once the project is open, searching feels equally quick in both; Todoist caps projects at 300 open tasks, so it isn’t in these timings.";
const note =
  "This grade covers opening, reloading and searching a project with 3,000 tasks. Vikunja’s server ran locally.";
const scope = "Median of three rounds · December 26, 2026";
const method =
  "We opened and reloaded a project with 3,000 made-up tasks and searched for eight of them in headless Chrome on the same Mac, with Vikunja’s server running on that Mac. We used Super Productivity 20.3.2 and Vikunja 2.9.1. We ran three rounds, switching which app went first. We timed each search from the last keystroke until the right task appeared and the page responded. We added the eight waits, allowing a tenth of a second per search before deducting points.";
const limits =
  "Vikunja displayed 50 tasks at a time. Super Productivity drew all 3,000 rows. We used the first picture that stayed unchanged. Counting from when the titles were readable gave Vikunja 59 points instead of 70, still a C. These times exclude starting the apps and don’t tell you how long a remote server would take to respond.";

export const localTasksTrial: Trial = {
  graded: true,
  apart: true,
  metric: "Opening, reloading and searching 3,000 tasks",
  fullGroup: true,
  platform: "mac",
  gradeNotes: { "Super Productivity": note, Vikunja: note },
  translatedNotes: ["speed.taskAppsTimed"],
  summary,
  scope,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/speed-tasks/README.md",
  images: [],
  runs: [
    {
      app: "Super Productivity",
      tasks: [
        {
          task: "Open the project",
          ms: [1232.6, 1218.5, 1215.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Reload the project",
          ms: [1968.5, 2017.8, 1828.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Find eight tasks by number",
          ms: [1829.483, 1861.184, 1842.354],
          rounds: [1, 2, 3],
          actions: 8,
        },
      ],
    },
    {
      app: "Vikunja",
      tasks: [
        {
          task: "Open the project",
          ms: [2798.4, 2698.8, 2828],
          rounds: [1, 2, 3],
        },
        {
          task: "Reload the project",
          ms: [2870.7, 2829, 2817.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Find eight tasks by number",
          ms: [1802.317, 1781.708, 1866.938],
          rounds: [1, 2, 3],
          actions: 8,
        },
      ],
    },
  ],
};

export const localTasksPerformance = {
  summary,
  scope,
  method,
  limits,
  evidence: "How we timed the tasks and every run",
};

const remoteSummary =
  "**Vikunja imported 300 tasks in 3 seconds. Todoist took 8.5.** Starting the browser and opening a task took 1.6 seconds in Todoist and 4.8 in Vikunja. Completing 250 tasks at once took under two seconds in both.";
const remoteScope = "Five rounds per job · Mac and web · December 27, 2026";
const remoteMethod =
  "We used Chrome 159 on a Mac with an M5 Pro chip and imported the same 300 made-up tasks from a CSV file into a fresh project in each app. Todoist ran on its own servers. We ran Vikunja 2.9.1 on a separate M4 Mac mini and reached it over a private internet connection, with 300 tasks per page instead of the usual 50. The times include the connection. A small request took about 0.2 seconds to either one. The apps took turns going first. We stopped timing the import when the new project showed all 300 tasks. For the second job we quit Chrome, emptied its disk cache, started it with the project’s address and stopped when the first task’s details were open. For the last job we stopped when only the 50 remaining tasks were listed. After each job we reloaded and checked every task, its date and whether it was complete.";
const remoteLimits =
  "We added two rounds because some times varied by more than 15%. The first three alone gave Todoist a B and Vikunja a C. A background job ran during round three, but processor use stayed within the limits we set beforehand. Without that round, Todoist scores 70.16 and Vikunja 70.69. Both still get a C. We stayed signed in and kept the data each site stores in the browser. Todoist keeps part of its app there, which may have helped it start faster, so a first visit could take longer. Another Vikunja server or connection could change the results.";

export const todoistTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "Importing, opening and completing tasks online",
  scope: remoteScope,
  summary: remoteSummary,
  method: remoteMethod + "\n\n" + remoteLimits,
  gradeNotes: {
    Todoist:
      "Todoist took almost three times as long as Vikunja to import 300 tasks. It needed about a third of the time to go from starting the browser to an open task.",
    Vikunja:
      "Vikunja imported 300 tasks in 3 seconds, against Todoist’s 8.5. Going from starting the browser to an open task took it about three times as long as Todoist.",
    "Super Productivity":
      "Super Productivity has its speed grade from our December 26 test with 3,000 tasks. It wasn’t in the test with Todoist.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/todoist-vikunja/README.md",
  images: [],
  runs: [
    {
      app: "Todoist",
      tasks: [
        {
          task: "Import 300 tasks",
          ms: [6700.6, 8983.3, 7109.5, 10424.4, 8474],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Start the browser and open a task in the project",
          ms: [1721.766, 2151.968, 1553.08, 1498.386, 1433.643],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Complete 250 tasks at once",
          ms: [1697.3, 1626.1, 1995.5, 1740.2, 1764.6],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Vikunja",
      tasks: [
        {
          task: "Import 300 tasks",
          ms: [2957.1, 3480.4, 5903.8, 2970.9, 3012.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Start the browser and open a task in the project",
          ms: [4868.21, 5104.866, 4842.302, 4548.055, 4814.267],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Complete 250 tasks at once",
          ms: [1543.3, 1574.8, 1743.5, 1618, 1576.6],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
export const todoistPerformance = {
  summary: remoteSummary,
  scope: remoteScope,
  method: remoteMethod,
  limits: remoteLimits,
  evidence: "How we timed the tasks and every run",
};
