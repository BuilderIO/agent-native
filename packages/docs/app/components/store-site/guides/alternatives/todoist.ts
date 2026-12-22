import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const todoistAlternatives: AlternativesGuide = {
  slug: "todoist",
  lead: "Todoist is very good at one small thing: you type “call the framer every other Tuesday” and it understands. That’s why people stay for a decade. They start looking around when the free plan runs out of projects, or when a to-do list starts to feel like one more subscription.",
  overview:
    "Super Productivity adds a timer and a plan for each day, and keeps your tasks on your own devices. Vikunja is the one to pick if you share projects with other people. **Both can bring your Todoist tasks across. Neither is as easy to live with on a phone.**",
  original: {
    intro:
      "Todoist is a to-do list that turns a typed sentence into a task with a date.",
    unique:
      "Todoist **understands how you talk**. Type “every third Friday” and the task repeats every third Friday.",
    good: "In Todoist, **your tasks follow you**. Sign in on a phone, a laptop or in a browser, and the same list is there. You can also share projects with other people on the free plan.",
    bad: "**The free plan is small.** Todoist gives you five projects of your own and five to share with a team. A separate reminder for one task, and seeing tasks on a calendar, both need Pro.",
    slides: [
      {
        src: "/store-preview/guides/todoist/official-todoist.webp",
        alt: "Todoist’s Today view with tasks from three projects in one list",
        caption: "Todoist, the Today view. This is the maker’s own picture.",
        source: "https://www.todoist.com/brand-assets/todoist-screenshots.zip",
      },
    ],
  },
  apps: {
    "super-productivity": {
      intro:
        "Super Productivity is a free task list with a timer on every task and a plan for each day.",
      unique:
        "Super Productivity **cares how long things take**. Give each task an estimate, press play when you start, and see whether your day will fit.",
      good: "With Super Productivity, **you get everything for free, with no account**. Projects, repeating tasks, reminders and focus sessions are all included. It can also pull in work from tools such as Jira and GitHub.",
      bad: "In Super Productivity, **you set up the syncing yourself**, through its own free test service or one such as Dropbox. It’s built for one person, and it takes longer to learn.",
      slides: [
        {
          src: "/store-preview/guides/todoist/project-super-productivity.webp",
          alt: "Super Productivity with the exhibition project and its tasks",
          caption: "Super Productivity, the exhibition project.",
        },
        {
          src: "/store-preview/guides/todoist/planner-super-productivity.webp",
          alt: "Super Productivity with four days side by side. Thursday’s bar is red, with 9 hours planned and 8 available",
          caption:
            "Super Productivity, planning the week, with Thursday over its limit.",
        },
        {
          src: "/store-preview/guides/todoist/today-super-productivity.webp",
          alt: "Super Productivity with today’s tasks and a timer running",
          caption: "Super Productivity, today’s tasks with the timer running.",
        },
        {
          src: "/store-preview/guides/todoist/import-super-productivity.webp",
          alt: "Super Productivity’s import window with Todoist, TickTick and Microsoft To Do",
          caption: "Super Productivity, bringing tasks from other apps.",
        },
      ],
    },
    vikunja: {
      intro:
        "Vikunja is a free task app for one person or a whole team, which you can run on your own server.",
      unique:
        "With Vikunja, **you own the whole thing, and you can still share it**. Invite people, assign tasks to them, or send a link to someone without an account.",
      good: "Vikunja **shows the same project four ways**: as a list, a board, a table or a timeline. There are no limits on projects or tasks when you run it yourself, and you can type dates straight into a new task.",
      bad: "**Someone has to look after Vikunja.** Run it yourself or pay to have it hosted. The Android app is a test version and the iPhone app isn’t out yet. Repeating tasks are simpler than Todoist’s, too: “every third Friday” isn’t possible.",
      slides: [
        {
          src: "/store-preview/guides/todoist/board-vikunja.webp",
          alt: "Vikunja with the exhibition tasks as cards on a board",
          caption: "Vikunja, the exhibition tasks on a board.",
        },
        {
          src: "/store-preview/guides/todoist/list-vikunja.webp",
          alt: "Vikunja with the exhibition tasks as a list",
          caption: "Vikunja, the same tasks as a list.",
        },
        {
          src: "/store-preview/guides/todoist/timeline-vikunja.webp",
          alt: "Vikunja with ten exhibition tasks as bars on a timeline from 21 to 30 December",
          caption: "Vikunja, the same tasks on a timeline.",
        },
        {
          src: "/store-preview/guides/todoist/table-vikunja.webp",
          alt: "Vikunja with the exhibition tasks in a table",
          caption: "Vikunja, the same tasks in a table.",
        },
      ],
    },
  },
  outside: [
    {
      id: "vikunja",
      name: "Vikunja",
      icon: "vikunja.png",
      href: "https://vikunja.io",
      action: "Visit Vikunja",
    },
  ],
};
