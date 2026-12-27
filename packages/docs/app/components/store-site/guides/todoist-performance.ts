import type { Trial } from "../store-fieldwork";

const summary =
  "**Super Productivity opened the project in 1.2 seconds, compared with 2.8 for Vikunja.** Reloading took about 2 seconds in Super Productivity and 2.8 in Vikunja. Once the project was open, the eight searches took about 1.8 seconds in total in either app. Todoist limits each project to 300 open tasks, so we couldn’t include it.";
const note =
  "We opened and reloaded a project with 3,000 made-up tasks and searched for eight of them in headless Chrome on the same Mac, with Vikunja’s server running on that Mac.";
const scope = "Median of three rounds · December 26, 2026";
const method =
  note +
  " We used Super Productivity 20.3.2 and Vikunja 2.9.1. We ran three rounds, switching which app went first. We timed each search from the last keystroke until the right task appeared and the page responded. We added the eight waits, allowing a tenth of a second per search before deducting points.";
const limits =
  "Vikunja displayed 50 tasks at a time. Super Productivity drew all 3,000 rows. We used the first picture that stayed unchanged. Counting from when the titles were readable gave Vikunja 59 points instead of 70, still a C. These times exclude starting the apps and don’t tell you how long a remote server would take to respond.";

export const todoistTrial: Trial = {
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

export const todoistPerformance = {
  summary,
  scope,
  method,
  limits,
  evidence: "How we timed the tasks and every run",
};
