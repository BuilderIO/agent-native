import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const todoist: GuideData = {
  slug: "todoist",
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
          "https://vikunja.io/features/",
        ],
        note: "Super Productivity understands “every friday” or “next tuesday 10am” only with an @ in front.",
        tested: [1, 2],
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
        tested: [1],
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
        tested: [1],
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
        tested: [1],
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
        tested: [1],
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
        id: "own-data",
        name: "Keep tasks on your own computer or server",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://www.todoist.com/security",
          "https://super-productivity.com/download/",
          "https://vikunja.io/features/",
        ],
        note: "Todoist keeps your tasks in its own cloud.",
        tested: [1, 2],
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
        note: "Vikunja can repeat every two weeks or on the same day each month, but not on the third Friday.",
        tested: [1, 2],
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
        id: "board",
        name: "Show tasks on a board",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.todoist.com/pricing",
          "https://super-productivity.com/docs/explanation/board-view/",
          "https://vikunja.io/features/",
        ],
        tested: [1, 2],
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
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.todoist.com/importer/microsoft-todo",
          "https://super-productivity.com/docs/how-to/import-from-todoist/",
          "https://vikunja.io/help/import-and-export/",
        ],
        note: "Todoist opens CSV files and Microsoft To Do lists. The other two also have a Todoist importer.",
      },
    ],
  },
  feedback: [
    {
      name: "Todoist",
      love: "**Todoist is quick to add to and easy to trust.** People who like it say it stays out of the way, and that they’ve stopped worrying about forgetting things.",
      miss: "**What Todoist keeps for paying customers.** Some find Todoist slow. One person wants start dates that hide a task until it matters.",
      quotes: [
        {
          text: "My favorite thing about Todoist is that it works and gets out of the way.",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/us/app/id572688855?see-all=reviews",
        },
        {
          text: "Recurring tasks or tasks far into the future is what has me locked into Todoist.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44864719",
        },
        {
          text: "I spend a good few hours a week trying to work around the lack of start dates in Todoist haha.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28035376",
        },
      ],
    },
    {
      name: "Super Productivity",
      love: "**Super Productivity helps people keep to their day**, and they like that it’s free and private. One uses the timer for their work hours.",
      miss: "**Syncing stopped working for one person** who used Super Productivity on a computer. Another lost notes on iOS after updates. Users also asked for a home screen widget, which the iPhone app added in December 2026.",
      quotes: [
        {
          text: "I’ve paid for Todoist for 10+ years and this app replaces it for me and adds so much more like detailed project notes and time tracking.",
          source: "App Store, 2026",
          href: "https://apps.apple.com/us/app/id1482572463?see-all=reviews",
        },
        {
          text: "sync is always on point, I haven’t had any support issues even after months of using it, & the reminders work better than even some paid apps I’ve used.",
          source: "App Store, 2026",
          href: "https://apps.apple.com/us/app/id1482572463?see-all=reviews",
        },
        {
          text: "I really like it, but in that time syncing (to my desktop) has stopped working and importing (from Trello) doesn't work either, so I worry it's a bit fragile.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/dramatispaws.toot.wales.ap.brid.gy/post/3mdf5wuchvzm2",
        },
        {
          text: "It’s very effective, though like with most of the more capable managers, there is a little bit of a learning curve.",
          source: "App Store, 2026",
          href: "https://apps.apple.com/us/app/id1482572463?see-all=reviews",
        },
      ],
    },
    {
      name: "Vikunja",
      love: "**People like running Vikunja on their own servers.** One couple uses a shared list for shopping and chores. Another user likes being able to back up tasks wherever they want.",
      miss: "**The controls take some getting used to.** One person wanted to do more from the keyboard. Another found it hard to manage a complicated setup.",
      quotes: [
        {
          text: "Finally I found vikunja, put it on my home cluster, and it's been a game changer.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44867593",
        },
        {
          text: "I tried just about every task management app out there, and Vikunja was the only one that ticked all the boxes for me.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45801077",
        },
        {
          text: "Vikunja is still pretty rough around the edges, and it gets confusing with complex setup.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/mozg-studio.org/post/3n3evacxpvs2t",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Todoist free?",
      "Yes, with limits. The free plan has five personal projects and five team projects. Each can hold 300 open tasks, which is the same on every Todoist plan. Pro costs $5 a month when paid yearly.",
      "Todoist pricing",
      "https://www.todoist.com/pricing",
    ],
    [
      "What is the best free Todoist alternative?",
      "Super Productivity for yourself. Vikunja if you share projects and can run a server.",
      "Vikunja features",
      "https://vikunja.io/features/",
    ],
    [
      "Can I move my tasks out of Todoist?",
      "Yes. Super Productivity and Vikunja both import them directly. Super Productivity needs a key from Todoist’s settings. Its importer can’t read CSV files, but you can save each project as a CSV file for your records.",
      "How to switch from Todoist to Super Productivity",
      "https://super-productivity.com/compare/todoist-vs-super-productivity/",
    ],
    [
      "Does Super Productivity work on iPhone?",
      "Yes, and on Android. To see the same tasks everywhere, set up syncing on each device. The edition in our Store keeps tasks on the computer you install it on and doesn’t sync.",
      "Super Productivity downloads",
      "https://super-productivity.com/download/",
    ],
    [
      "Is Todoist open source?",
      "No. Super Productivity and Vikunja are.",
      "Vikunja’s comparison with Todoist",
      "https://vikunja.io/compare/todoist",
    ],
  ],
  takeaway:
    "**Switch to Super Productivity** if you bill by the hour, lose track of your day or want more than a list.\n\n**Switch to Vikunja** if you share projects and want them on your own server.\n\n**Who should stay with Todoist?** Stay if you add most tasks from your phone, or if family and coworkers already share lists with you. Those are the hard parts to replace. If the free plan does the job, there’s nothing to gain by leaving.",
  method:
    "We used Super Productivity in a browser and ran Vikunja on our own computer. We haven’t signed in to Todoist, so what we say about it comes from its help pages, its price page and the people who use it. The Todoist picture is its maker’s own. We haven’t moved a real Todoist account either. What we say about the Todoist importers comes from the apps and their guides. The warnings about Vikunja and CSV files come from a small file we made ourselves in Todoist’s layout. Prices come from each maker’s own pages.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky, Lemmy, Apple’s App Store and Linux app store reviews, so they show patterns, not what everyone thinks. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 40 reports about it, and lists of bug reports never count, because people go there when something breaks. For Todoist we count Apple reviews of both the Mac app and the iPhone and iPad app. Super Productivity has one App Store page for iPhone, iPad and Mac, so its reviews there cover all three.\n\nThe exhibition in our pictures is a sample plan with made-up tasks and dates.",
};
