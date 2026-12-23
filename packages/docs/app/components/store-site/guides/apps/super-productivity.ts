import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superProductivity: AppGuide = {
  id: "super-productivity",
  name: "Super Productivity",
  path: "/apps/reviews/super-productivity/",
  title: "Super Productivity review: does Todoist know how long your day is?",
  description:
    "Super Productivity suits people who overfill their days or track their time. Keep Todoist if you add most tasks from your phone or share lists.",
  edition:
    "Tested December 2026 · Super Productivity 20.4.0 in a browser (also runs on Mac, Windows, Linux, iPhone, iPad and Android)",
  choice: "A free, open-source to‑do list with a timer",
  reason:
    "Super Productivity suits people who overfill their days. **It asks how long each task takes, then shows you what that adds up to.**",
  window: {
    src: "/store-preview/guides/todoist/project-super-productivity.webp",
    width: 1920,
    height: 1200,
    alt: "Super Productivity with an exhibition project, its tasks, estimates and dates",
  },
  slides: [
    {
      src: "/store-preview/guides/todoist/import-super-productivity.webp",
      alt: "Super Productivity’s import buttons for Todoist, TickTick and Microsoft To Do",
      caption:
        "Super Productivity can bring in tasks from Todoist, TickTick and Microsoft To Do.",
    },
  ],
  originalLead: "/store-preview/guides/todoist/official-todoist.webp",
  verdict: {
    intro:
      "Super Productivity plans your day in hours as well as tasks. You guess how long each job will take, time it as you work and see whether the plan fits. It’s free, but it asks more of you than Todoist does.",
    good: [
      "**You find out where your time goes.** Press play on a task, and the time you’ve spent sits next to the time you guessed. That helps if you bill by the hour. Use the desktop app for this, because the browser version only counts while it’s open.",
      "**It shows when you’ve promised too much.** The planner puts your days side by side, each with the hours you’ve planned and the hours you have. A day that’s over its limit turns red. Only tasks with an estimate count, so the plan is as good as your guesses.",
      "**One line can set up a whole task.** Type “Dust the frames @every friday 20m” and you get a weekly task with a 20-minute estimate. You do need the @ in front of the date. Todoist understands “every friday” without it.",
      "**Nothing costs extra.** There’s no paid version, no ads and no account. You can also choose the reminder time for each task. On Todoist’s free plan, one setting decides how far ahead timed tasks remind you, and a separate reminder for one task takes Pro.",
      "**There’s an importer made for Todoist.** It brings projects, tasks, labels and due dates, and most repeating tasks written in English keep repeating. Sections, reminders and finished tasks stay behind. We haven’t moved a real account, so check a project or two before you cancel Todoist.",
    ],
    bad: [
      "**Your phone won’t match until you set it up.** You pick a sync service and connect it on each device. Its own service is free and encrypted, but still a test version, so its guide suggests Dropbox or Nextcloud if you’d rather wait. Some people praise the syncing, but failures come up often in the bug reports we read.",
      "**The iPhone app needs care.** A reminder you set on another device arrives only after you open the app. One person says updates cost them notes, so save a backup file now and then.",
      "**It isn’t for shared projects.** The team feature is a test version that relies on a separate service. If you plan work with other people, stay with Todoist.",
      "**There’s more to learn.** Estimates, timers and totals put more on screen than a plain list does, and some of it needs explaining. Give it a week before you decide.",
    ],
  },
  headline: "How does Super Productivity feel next to Todoist?",
  body: "Both keep today, an inbox and your projects down the side. **The difference in Super Productivity is the numbers.** Every task can carry an estimate, there’s a play button at the top, and the day has a running total.",
  result:
    "With Super Productivity, you see the time you spent next to the time you guessed.",
  snag: "Super Productivity puts more on screen, and some of it needs explaining.",
  comparison: "Features",
  tradeoff:
    "Super Productivity adds a timer, a daily plan and free reminders. You give up Todoist’s effortless syncing and shared projects.",
  compatibility: {
    heading: "Can you bring your Todoist tasks into Super Productivity?",
    body: "Yes. The importer connects to your account with a key you copy from Todoist’s settings. Treat that key like a password. The importer can’t read CSV files. **Projects, tasks, labels and due dates come across, and most repeating tasks written in English keep repeating.** Sections, reminders, attached files, finished tasks and labels on subtasks stay behind. Priorities come across only if you choose how. Super Productivity shows you what it found before adding anything. We haven’t moved a real account, so check a project or two before you cancel Todoist.",
    evidence: {
      label: "What Super Productivity imports from Todoist",
      href: "https://super-productivity.com/docs/how-to/import-from-todoist/",
    },
  },
  takeaway:
    "**Switch to Super Productivity if you bill by the hour, overfill your days or work mostly at one computer.** Stay with Todoist if you add tasks from your phone all day, or share projects with other people.",
  original: "todoist",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "timing-work-in-super-productivity",
      heading: "Can Super Productivity time your work?",
      body: "Yes, and it’s the best reason to switch. Press play on a task and the clock runs until you pause it. In a browser, it only counts while Super Productivity is open. **Super Productivity shows the time you’ve spent next to the time you guessed**, which is useful for billing and for learning how wrong your estimates are. The catch is remembering to press play.",
      images: [
        {
          label: "Super Productivity timer",
          src: "/store-preview/guides/todoist/today-super-productivity.webp",
          alt: "Super Productivity with today’s tasks, and a timer running on the first one",
        },
      ],
      credit: ["A sample exhibition plan with made-up tasks"],
    },
    {
      kind: "images",
      id: "planning-a-week-in-super-productivity",
      heading: "Will Super Productivity tell you when a day is full?",
      body: "Yes. The planner lines up your days side by side, **each with the hours you’ve planned and the hours you have**. Put nine hours into an eight-hour day and its bar turns red. Todoist’s Today view tells you what’s due and leaves you to judge whether it fits, though Todoist Pro can place tasks on a calendar. Super Productivity can only add up tasks that have an estimate, so the plan is as good as your guesses.",
      images: [
        {
          label: "Super Productivity planner",
          src: "/store-preview/guides/todoist/planner-super-productivity.webp",
          alt: "Super Productivity with four days side by side. Thursday’s bar is red, with 9 hours planned and 8 available",
        },
        {
          label: "Todoist Today view",
          src: "/store-preview/guides/todoist/official-todoist.webp",
          alt: "Todoist’s Today view with tasks from three projects in one list",
        },
      ],
      credit: [
        "The Todoist picture is the maker’s own and shows different tasks · ",
        {
          text: "Todoist’s press images",
          href: "https://www.todoist.com/brand-assets/todoist-screenshots.zip",
        },
      ],
    },
    {
      kind: "images",
      id: "typing-tasks-in-super-productivity",
      heading: "Can you add tasks as fast as in Todoist?",
      body: "Nearly, once you learn one habit. **Put an @ in front of the date.** In Super Productivity, “@every friday 20m” makes a weekly task with a 20-minute estimate. Leave out the @ and the date is just part of the name. Todoist needs no symbol at all.",
      images: [
        {
          label: "Super Productivity, typing a task",
          src: "/store-preview/guides/todoist/repeat-super-productivity.webp",
          alt: "Super Productivity’s add box with “@every friday 20m” highlighted",
        },
        {
          label: "Super Productivity, a weekly task",
          src: "/store-preview/guides/todoist/repeating-task-super-productivity.webp",
          alt: "Super Productivity with “Dust the frames” at the top of the list, set to repeat weekly on Fridays",
        },
      ],
      credit: [
        {
          text: "Everything Super Productivity understands in one line",
          href: "https://super-productivity.com/docs/reference/short-syntax/",
        },
      ],
    },
    {
      kind: "images",
      id: "syncing-super-productivity",
      heading: "Will your Super Productivity tasks be on your phone?",
      body: "This is where Super Productivity struggles. It has phone apps, but **you choose a sync service and set it up on each device**. Super Productivity suggests its own free one, which is still a test version. Dropbox and Nextcloud are the steadier choices. Todoist does all this when you sign in. Some people praise the syncing. Others report problems on the project’s bug tracker. On an iPhone, a reminder set on your computer arrives only after you open the app. Two people using it on iOS report worse: one lost notes after updates, and one, on an older iOS, never got past the opening screen. It now needs iOS 16 or later. Keep a backup.",
      images: [
        {
          label: "Super Productivity sync choices",
          src: "/store-preview/guides/todoist/sync-super-productivity.webp",
          alt: "Super Productivity’s list of sync services: SuperSync in beta, Dropbox, Nextcloud, and WebDAV marked not recommended",
        },
      ],
      credit: [
        {
          text: "Choosing a sync service for Super Productivity",
          href: "https://super-productivity.com/docs/how-to/choose-sync-backend/",
        },
        " · ",
        {
          text: "Another person’s report about phone and computer drifting apart",
          href: "https://github.com/super-productivity/super-productivity/issues/4795",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Super Productivity really free?",
      "Yes. There’s no paid version, no ads and no account. People can donate if they like it.",
      "Super Productivity pricing",
      "https://super-productivity.com/pricing/",
    ],
    [
      "Does Super Productivity work without the internet?",
      "Yes. The desktop app keeps your tasks on your computer. You only need a connection to sync, or to pull in work from services such as GitHub.",
      "Super Productivity on the desktop and in a browser",
      "https://super-productivity.com/docs/reference/web-app-vs-desktop/",
    ],
    [
      "Does Super Productivity work with Jira and GitHub?",
      "Yes. It can bring in issues from both, and from several similar tools.",
      "Services Super Productivity connects to",
      "https://super-productivity.com/docs/reference/issue-integration-comparison/",
    ],
    [
      "Can Super Productivity remind me about a task?",
      "Yes, for free, and you choose when. On an iPhone, reminders you set on another device arrive only after you open the app. In Todoist, one setting covers every task for free, and a separate reminder for one task needs Pro.",
      "Reminders in Super Productivity",
      "https://super-productivity.com/docs/how-to/manage-scheduled-tasks/",
    ],
    [
      "What’s different about Super Productivity in the Agent-Native Store?",
      "The Store edition keeps tasks on the computer you install it on and can’t connect to a sync service. Use the full version if you want your phone to match.",
      "Super Productivity in our Store",
      "https://www.agent-native.com/apps/store/super-productivity/",
    ],
  ],
  notes: {
    "time-tracking":
      "Todoist needs the Toggl Track browser extension and an account for this, and it works only in Todoist’s web app. Toggl says you don’t need one of its paid plans.",
    "focus-timer":
      "Todoist’s 2day add-on starts 25-minute focus sessions from a task and reminds you to take breaks. In Super Productivity, turn on Focus mode in the settings first.",
    calendar:
      "Todoist’s calendar needs Pro. In Super Productivity, turn on Schedule in the settings first.",
    "custom-reminders":
      "On Todoist’s free plan, every task with a time gets a reminder, and one setting decides how far ahead they all come. A separate reminder for one task needs Pro.",
    "share-project":
      "Todoist’s free plan takes five people in a personal project and up to 250 in each of five team projects. Super Productivity’s team feature is a test version that needs a separate service.",
    phone: "",
    widget: "Super Productivity’s iPhone widget arrived in December 2026.",
    offline: "",
    repeating: "",
    import:
      "Todoist opens CSV files and Microsoft To Do lists. Super Productivity has importers for Todoist, TickTick and Microsoft To Do.",
  },
  method: [
    [
      "We used Super Productivity 20.4.0 in a browser in December 2026. We planned a week of exhibition work, ran the timer, typed dates in several forms, pasted in 300 tasks, then saved a backup and opened it in an empty copy. We didn’t connect a sync service or a Todoist account. What we say about those comes from the app, its guides and the people who use it.",
    ],
    ["The exhibition is a sample plan with made-up tasks."],
  ],
};
