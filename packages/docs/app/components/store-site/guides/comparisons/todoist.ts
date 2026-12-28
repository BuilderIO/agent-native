import { todoistTrial, localTasksTrial } from "../todoist-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const todoist: GuideData = {
  slug: "todoist",
  trial: todoistTrial,
  additionalTrials: [localTasksTrial],
  grid: {
    apps: ["Todoist", "Super Productivity", "Vikunja"],
    rows: [
      {
        id: "typed-dates",
        name: "Type a date in plain words",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://www.todoist.com/help/articles/set-a-recurring-due-date-in-todoist-YUYVJJAV",
          "https://super-productivity.com/docs/reference/short-syntax/",
          "https://vikunja.io/help/quick-add-magic/",
        ],
        note: "Super Productivity understands “every friday” or “next tuesday 10am” only with an @ in front.",
        tested: [2],
      },
      {
        id: "repeating",
        name: "Repeating tasks",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/explanation/repeating-tasks/",
          "https://vikunja.io/help/dates-and-reminders/",
        ],
        note: "Vikunja can repeat every two weeks or on the same day each month, but not on the third Friday. In Vikunja, typing “every 2 weeks” made the first task due today and set it to repeat.",
        tested: [2],
      },
      {
        id: "projects",
        name: "Sort tasks into projects",
        values: ["verified", "verified", "verified"],
        note: "Tasks live in separate projects. Todoist's free plan includes personal projects and team projects.",
        sources: [
          "https://www.todoist.com/help/todoist/features/introduction-to-projects-TLTjNftLM",
          "https://super-productivity.com/docs/explanation/project-view/",
          "https://vikunja.io/help/projects/",
        ],
      },
      {
        id: "subtasks",
        name: "Subtasks",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/explanation/subtasks/",
          "https://vikunja.io/features/",
        ],
      },
      {
        id: "custom-reminders",
        name: "Set your own reminder times",
        values: ["partial", "verified", "verified"],
        sources: [
          "https://www.todoist.com/help/articles/introduction-to-reminders-9PezfU",
          "https://super-productivity.com/docs/how-to/manage-scheduled-tasks/",
          "https://vikunja.io/help/dates-and-reminders/",
        ],
        note: "On Todoist’s free plan, every task with a time gets a reminder, and one setting decides how far ahead they all come. A separate reminder for one task needs Pro. Vikunja reminds you inside the app or by email.",
      },
      {
        id: "priorities",
        name: "Mark what matters most",
        values: ["verified", "verified", "verified"],
        note: "Each app gives a task a priority level. Todoist has four levels, Super Productivity has High, Medium and Low, and Vikunja runs from Unset to Do Now.",
        sources: [
          "https://www.todoist.com/help/todoist/features/set-a-priority-in-todoist-Wy82Jp",
          "https://super-productivity.com/docs/explanation/tags-ordinal-priorities/",
          "https://vikunja.io/help/tasks/",
        ],
      },
      {
        id: "calendar",
        name: "See tasks on a calendar inside the app",
        values: ["partial", "verified", "missing"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/explanation/schedule-view/",
          "https://github.com/go-vikunja/vikunja/issues/1364",
        ],
        note: "Todoist’s calendar needs Pro. In Super Productivity, turn on Schedule in the settings first. Vikunja has no built-in calendar. People have asked for one.",
      },
      {
        id: "share-project",
        name: "Share a project",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://www.todoist.com/help/articles/usage-limits-in-todoist-e5rcSY",
          "https://super-productivity.com/compare/vikunja-vs-super-productivity/",
          "https://vikunja.io/pricing/",
        ],
        note: "Todoist’s free plan takes five people in a personal project and up to 250 in each of five team projects. Super Productivity’s team feature is a test version that needs a separate service. Vikunja’s hosting needs the Family or Organization plan.",
      },
      {
        id: "board",
        name: "Show tasks on a board",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/explanation/board-view/",
          "https://vikunja.io/help/views",
        ],
        tested: [2],
      },
      {
        id: "search-tasks",
        name: "Search your tasks",
        values: ["verified", "verified", "verified"],
        note: "Search finds tasks by words in them across all projects, not only the project you have open.",
        sources: [
          "https://www.todoist.com/help/todoist/features/introduction-to-search-fAfiDSAp",
          "https://super-productivity.com/docs/reference/keyboard-shortcuts/",
          "https://vikunja.io/help/search-and-navigation/",
        ],
      },
      {
        id: "deadlines",
        name: "A deadline apart from the day you plan to do it",
        values: ["partial", "verified", "verified"],
        sources: [
          "https://www.todoist.com/help/todoist/features/introduction-to-deadlines-in-todoist-uMqbSLM6U",
          "https://super-productivity.com/docs/explanation/scheduled-tasks/",
          "https://vikunja.io/help/dates-and-reminders/",
        ],
        note: "In Todoist, deadlines need Pro.",
      },
      {
        id: "plan-day",
        name: "See if your day will fit",
        values: ["partial", "verified", "missing"],
        sources: [
          "https://www.todoist.com/help/articles/time-blocking-in-todoist-d6Pf1uTpc",
          "https://super-productivity.com/docs/explanation/planner-view/",
          "https://github.com/go-vikunja/vikunja/issues/46",
        ],
        note: "Super Productivity adds up the hours planned for each day. Todoist Pro lets you give tasks a length and place them on a calendar. Vikunja has no time estimates for tasks.",
      },
      {
        id: "saved-filters",
        name: "Save a filtered list",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/how-to/turn-off-features-you-do-not-need/",
          "https://vikunja.io/features/",
        ],
        note: "Todoist’s free plan saves three. In Super Productivity, turn on Views in the settings first.",
      },
      {
        id: "assign",
        name: "Give a task to someone else",
        values: ["verified", "missing", "verified"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/compare/todoist-vs-super-productivity/",
          "https://vikunja.io/features/",
        ],
        note: "Super Productivity is a planner for one person.",
      },
      {
        id: "attachments",
        name: "Attach files to a task",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/explanation/your-first-week/",
          "https://vikunja.io/features/",
        ],
        note: "Todoist’s free plan takes files up to 5 MB.",
      },
      {
        id: "import",
        name: "Bring tasks in from other apps",
        values: ["verified", "missing", "verified"],
        sources: [
          "https://www.todoist.com/importer/microsoft-todo",
          "https://super-productivity.com/docs/how-to/import-from-todoist/",
          "https://vikunja.io/docs/setup-todoist-migration/",
        ],
        tested: [1, 2],
        note: "Todoist accepts CSV files and lists from Microsoft To Do. Super Productivity’s official Mac app imported our Todoist tasks. The importer didn’t open in Agent-Native. Self-hosted Vikunja requires setup for direct import.",
      },
      {
        id: "widget",
        name: "A widget on your phone’s home screen",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.todoist.com/help/articles/use-a-todoist-widget-on-an-apple-device-ptRdme",
          "https://github.com/super-productivity/super-productivity/releases/tag/v20.3.2",
          "https://play.google.com/store/apps/details?id=io.vikunja.app",
        ],
        note: "Super Productivity’s iPhone widget arrived in December 2026. Vikunja’s is in its Android test version.",
      },
      {
        id: "focus-timer",
        name: "Focus sessions with breaks",
        values: ["partial", "verified", "missing"],
        sources: [
          "https://www.todoist.com/integrations/apps/2day",
          "https://super-productivity.com/docs/explanation/timers-and-focus-mode/",
          "https://vikunja.io/docs/integrations/",
        ],
        note: "Todoist’s 2day add-on starts 25-minute focus sessions from a task and reminds you to take breaks. In Super Productivity, turn on Focus mode in the settings first. A separate app for Vikunja on iPhone, iPad and Mac, called mDone, has a focus timer, but its page doesn’t mention breaks.",
      },
      {
        id: "time-tracking",
        name: "A timer for your work",
        values: ["partial", "verified", "missing"],
        sources: [
          "https://www.todoist.com/help/todoist/integrations/use-toggl-track-with-todoist-mgRQcf",
          "https://super-productivity.com/docs/explanation/how-time-is-logged/",
          "https://vikunja.io/pro/",
        ],
        note: "Todoist needs the Toggl Track browser extension and an account for this, and it works only in Todoist’s web app. Toggl says you don’t need one of its paid plans. Vikunja has a timer in Pro, a paid add-on for people who run their own server. It’s in private testing, with a waiting list.",
      },
      {
        id: "offline",
        name: "Work without the internet",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.todoist.com/help/articles/use-todoist-while-offline-4rbaZw",
          "https://super-productivity.com/download/",
          "https://play.google.com/store/apps/details?id=io.vikunja.app",
        ],
        note: "Vikunja’s Android test version keeps a copy of your tasks. In a browser, Vikunja needs its server.",
      },
      {
        id: "phone",
        name: "iPhone and Android apps",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.todoist.com/downloads",
          "https://super-productivity.com/download/",
          "https://vikunja.io/help/mobile",
        ],
        note: "Vikunja’s Android app is a test version. Its iPhone app isn’t out yet.",
      },
      {
        id: "same-everywhere",
        name: "Tasks on every device once you sign in",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://www.todoist.com/downloads",
          "https://super-productivity.com/docs/reference/sync-integration-comparison/",
          "https://vikunja.io/help/mobile",
        ],
        note: "In Super Productivity, you set up a sync service on each device.",
      },
      {
        id: "own-data",
        name: "Keep tasks on your own computer or server",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://www.todoist.com/security",
          "https://super-productivity.com/docs/reference/web-app-vs-desktop/",
          "https://vikunja.io/docs/installing/",
        ],
        note: "Todoist keeps your tasks in its own cloud.",
        tested: [2],
      },
    ],
  },
  gridIntro:
    "All three sort tasks into projects, subtasks and boards. Todoist leads on **plain-language repeating dates and phone apps**, while Super Productivity adds built-in time tracking and a daily planner.\n\nVikunja covers shared projects and self-hosting, but leaves out a built-in calendar and an iPhone app.",
  feedback: [
    {
      name: "Todoist",
      love: "**Todoist remembers what’s coming.** One person says recurring tasks and tasks far into the future have them “locked into Todoist”.",
      miss: "**Start dates.** One person spends a few hours a week working around not having them.",
      quotes: [
        {
          text: "Recurring tasks or tasks far into the future is what has me locked into Todoist.",
          emphasis: "what has me locked into Todoist",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44864719",
        },
        {
          text: "I spend a good few hours a week trying to work around the lack of start dates in Todoist haha.",
          emphasis: "work around the lack of start dates",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28035376",
        },
      ],
    },
    {
      name: "Super Productivity",
      love: "**Super Productivity helps with planning the day.** One person says that and tracking their time are both much easier with it.",
      miss: "**A steadier focus mode.** In 2026, one person said the app crashes when they minimize it in focus mode.",
      quotes: [
        {
          text: "It makes tracking my time and planning my day so much easier.",
          emphasis: "planning my day so much easier",
          source: "Linux app store, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/io.snapcraft.superproductivity-wZo5sef6NuUKCW6DP83fJ6zIZyd5R1sA#674171",
        },
        {
          text: "When on focus mode, minimizing the app causes it to crash and hide.",
          emphasis: "minimizing the app causes it to crash",
          source: "Linux app store, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/com.super_productivity.SuperProductivity#674539",
        },
        {
          text: 'Have been using the #opensource #productivity app "Super Productivity" for the past 2 months and can really recommend it.',
          emphasis: "can really recommend it",
          source: "Bluesky, February 2026",
          href: "https://bsky.app/profile/ctrlo.bsky.social/post/3mfngwpimn227",
        },
      ],
    },
    {
      name: "Vikunja",
      love: "**Running it at home for shared lists.** One person says moving to self-hosted Vikunja kept them from looking back.",
      miss: "**Keyboard controls.** One person running Vikunja locally wished the interface were more keyboard-driven.",
      quotes: [
        {
          text: "A few years ago I moved to “self hosting” Vikunja and haven’t really looked back.",
          emphasis: "haven’t really looked back",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50565108",
        },
        {
          text: "However the webinterface often requires many clicks for basic things. Typical keyboard shortcuts (ESC to close, CTRL+ENTER to save, ...) don't work everywhere.",
          emphasis: "requires many clicks for basic things",
          source: "Mastodon, 2026",
          href: "https://fosstodon.org/@nobodyinperson/116839614426302190",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Todoist free?",
      "**Yes, with limits.** The free plan has five personal projects and five team projects, each capped at 300 open tasks on every plan. Pro costs $5 a month when paid yearly.",
      "Todoist pricing",
      "https://www.todoist.com/pricing",
    ],
    [
      "What is the best free Todoist alternative?",
      "**Super Productivity for solo planning, or Vikunja for shared projects** if you can run a server.",
      "Vikunja features",
      "https://vikunja.io/features/",
    ],
    [
      "Can I move my tasks out of Todoist?",
      "**Download Super Productivity from its maker to import from Todoist.** The importer didn’t open in Agent-Native. It needs a key from Todoist’s settings and can’t read CSV files. Our tasks, dates and subtask came across.\n\nOn a self-hosted server, Vikunja’s Todoist importer is off by default. The server administrator needs to register it with Todoist and enable it. If you use a CSV instead, check every due date.",
      "How to switch from Todoist to Super Productivity",
      "https://super-productivity.com/compare/todoist-vs-super-productivity/",
    ],
    [
      "Does Super Productivity work on iPhone?",
      "**Yes, and on Android**, once you set up syncing on each device. The Agent-Native version keeps tasks on one computer and doesn’t sync.",
      "Super Productivity downloads",
      "https://super-productivity.com/download/",
    ],
    [
      "Is Todoist open source?",
      "**No.** Super Productivity and Vikunja are.",
      "Vikunja’s comparison with Todoist",
      "https://vikunja.io/compare/todoist",
    ],
  ],
  takeaway:
    "**Switch to Super Productivity** if you bill by the hour, lose track of your day or want more than a list.\n\n**Switch to Vikunja** if you share projects and want them on your own server.\n\n**Who should stay with Todoist?** Stay if you add most tasks from your phone, or if family and coworkers already share lists with you. Those are the hard parts to replace. If the free plan does the job, there’s nothing to gain by leaving.",
  method:
    "On a Mac, we imported a test project from Todoist into the official Super Productivity 20.3.2 app and its CSV export into self-hosted Vikunja 2.9.1. In that earlier CSV check, seven tasks became eleven rows, none of six due dates came through correctly and priorities were reversed. The grade comes from a separate CSV check of 16 tasks with dates entered in Todoist. In Pacific time, 14 dates were missing and two appeared a day early. We also tried a separate two-row sample with a repeating date in Vikunja. We didn’t test Vikunja’s direct Todoist importer. We checked the apps’ guides and pricing pages for plan limits and features we couldn’t try. The exhibition in our pictures is a sample plan.\n\nEach report is one person describing their own use. Each app’s sources are listed with its reports. The reports show patterns, not what everyone thinks. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 3 reports about it, and lists of bug reports never count, because people go there when something breaks.",
};
