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
  "**Vikunja imported 300 tasks in about 1 second. Todoist took about 8.** Todoist was faster at opening a project and scrolling to the end, and at completing 250 tasks at once.";
const remoteScope = "Five rounds per job · Mac and web · December 27, 2026";
const remoteMethod =
  "We used Chrome 159 on a Mac and imported the same 300 tasks from a CSV file into a fresh project in each app. Todoist ran on its own servers. We ran Vikunja 2.9.1 on a separate M4 Mac mini over a private internet connection, with 300 tasks per page instead of the usual 50. We included connection time. A small request took about 0.19 seconds for Todoist and 0.21 for Vikunja. Another server or connection could change the results. The apps took turns going first. After each round we reloaded and checked all 300 tasks, their dates and which 250 were complete.";
const remoteLimits =
  "We added two rounds because some times varied by more than 15%. The first three alone gave Todoist a D and Vikunja a B. With all five, both earned a C. Leaving out one round at a time gave Todoist 49.28 to 50.38 (D to C) and Vikunja 73.30 to 74.82 (always C). We left at least 15 minutes between Todoist rounds after it rejected an earlier request for sending too many.\n\nIn a separate three-round check with Vikunja on the same Mac as Chrome, importing took 3.0 seconds, opening and scrolling 0.6, and completing 250 tasks 1.2. Vikunja checks immediately whether the import is done, then every three seconds. On the same Mac, that first check seems to have come too early, so the import waited for the second one. On the remote server the first check already found it finished. These local times don’t count toward the grades.";

export const todoistTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "Importing, opening and completing tasks online",
  scope: remoteScope,
  summary: remoteSummary,
  method: remoteMethod + "\n\n" + remoteLimits,
  gradeNotes: {
    Todoist:
      "Todoist was quicker at opening the project and marking 250 tasks complete. Importing 300 tasks took about eight times as long as in Vikunja. Todoist barely earned a C.",
    Vikunja:
      "Vikunja came close to a B. It imported 300 tasks in about an eighth of the time Todoist needed, but took more than twice as long to open the project and scroll to the end.",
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
          ms: [8226.3, 8143.9, 8280.4, 9215, 11896],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a project with 300 tasks and scroll to the end",
          ms: [1349.9, 1474, 1446, 1429.4, 1352.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Complete 250 tasks at once",
          ms: [1410.4, 1303.3, 1590.9, 1346.6, 1370.8],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Vikunja",
      tasks: [
        {
          task: "Import 300 tasks",
          ms: [1061.1, 895.5, 923.2, 970, 987.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a project with 300 tasks and scroll to the end",
          ms: [3142.3, 3087.8, 3051.1, 3016.7, 3283],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Complete 250 tasks at once",
          ms: [1776.5, 1785.3, 1759.9, 1525.2, 1768.3],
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
