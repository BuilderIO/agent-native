import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vikunja: AppGuide = {
  id: "vikunja",
  name: "Vikunja",
  path: "/apps/reviews/vikunja/",
  title:
    "Vikunja review: is it a good Todoist alternative for sharing tasks in 2027?",
  description:
    "Vikunja is an open-source to-do app you run on your own server or pay to have hosted, with shared projects as a list, board, table or timeline. Its phone apps aren’t finished, and repeating dates are simpler than Todoist’s.",
  intro:
    "Vikunja is an open-source to-do app that you run on your own server or pay to have hosted. You can share projects with other people and see them as a list, a board, a table or a timeline.",
  verdict: {
    intro:
      "Vikunja covers lists, reminders, boards and shared projects, without limits on projects or tasks, and it’s free on your own server. **Someone has to run, update and back up that server, or you can pay €10 a month to have it hosted for a household.** Its phone apps aren’t finished yet.",
    good: [
      "**You can share with as many people as you like.** Vikunja’s guide says a project can go to a person, a team or anyone with the link, free on your own server. Todoist’s free plan stops at five personal projects, with five people in each, and five team projects.",
      "**You can see a project four ways.** We saw the same ten tasks as a list, a board, a table and a timeline.",
      "**One typed line can set up a whole task.** We typed “every 2 weeks” in one task and “next monday at 10:00” in another. Vikunja set the repeat on the first and the date and time on the second, and picked up the labels and the one priority we typed.",
    ],
    bad: [
      "**Someone has to run it.** If you host Vikunja yourself, you handle updates and backups and keep the server online when people need it. If you’d rather not, Vikunja hosts it for €4 a month for one person, or €10 for a household of up to five.",
      "**The phone apps aren’t ready.** Android has a test version, and the iPhone app isn’t out yet. If your to-do list lives on your phone, stay with Todoist.",
      "**Check your dates.** Vikunja’s guide says it can’t repeat a task on, say, the first Tuesday of the month. In a two-row CSV we made in Todoist’s layout, “every Friday” arrived with no date and no repeat, and the import showed no warning.",
    ],
  },
  edition: "Tested December 2026 · Vikunja 2.9.1 · In a browser on a Mac",
  choice: "The one for sharing projects on your own terms",
  reason:
    "Vikunja keeps shared projects on a server you run yourself, or on paid hosting, without Todoist’s project limits. **Sharing is free on your own server for any number of people.**",
  window: {
    src: "/store-preview/guides/todoist/board-vikunja.webp",
    width: 1920,
    height: 1200,
    alt: "Vikunja with ten exhibition tasks on a board, in columns named To-Do, Doing and Done",
  },
  slides: [
    {
      src: "/store-preview/guides/todoist/list-vikunja.webp",
      alt: "Vikunja with exhibition tasks in a list, each with a colored label and a due date",
    },
    {
      src: "/store-preview/guides/todoist/table-vikunja.webp",
      alt: "Vikunja with the exhibition tasks in a table, with columns for labels, people and due dates. No one has been given a task",
    },
  ],
  headline: "How does Vikunja compare with Todoist?",
  body: "For everyday lists, they’re close. **You type a task with its date in plain words, give it a label, and tick it off.** Vikunja’s guide says it can even use Todoist’s typing shortcuts, once you choose them in the settings. The difference is where your tasks live. Todoist keeps them in its own cloud. Vikunja keeps them on a server you or someone you trust runs, or on its paid hosting in Europe. Vikunja has desktop apps for Mac, Windows and Linux that connect to that server.",
  result:
    "We saw the same ten tasks as a list, a board, a table and a timeline.",
  snag: "Vikunja’s phone apps aren’t finished. The Android app is a test version, and the iPhone app isn’t out yet.",
  comparison: "Features",
  tradeoff:
    "Vikunja gives you unlimited projects, a timeline and tasks on your own server. You give up Todoist’s finished phone apps and its smarter repeating dates, and someone has to run the server or pay for hosting.",
  compatibility: {
    heading: "Can I move my Todoist tasks to Vikunja?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Check every imported task before you delete anything in Todoist.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Todoist account (direct import)",
          cells: [
            { status: "unknown", text: "Not connected here" },
            "Vikunja’s guide lists Todoist among its import options, though we haven’t connected a Todoist account.",
          ],
        },
        {
          app: "CSV in Todoist’s layout (our two-row test file)",
          cells: [
            { status: "partial", text: "Works after column mapping" },
            "After setting the title and due date columns and leaving priority out, both names and the plain date arrived. A label written as @Rooms stayed in the task’s title, and a task due “every Friday” arrived with no date, no repeat and no warning.",
          ],
        },
      ],
    },
    body: "**Vikunja’s own column choices would have given two untitled, urgent tasks without dates** in our test CSV, so set the columns yourself. We made that file in Todoist’s layout. It wasn’t saved by Todoist.",
    evidence: {
      label: "Vikunja’s import and export guide",
      href: "https://vikunja.io/help/import-and-export/",
    },
  },
  takeaway:
    "**Choose Vikunja if you share projects and someone can run a server, or you’ll pay €10 a month to share with your household on its hosting.** Stay with Todoist if you live on your phone, rely on dates like “every third Friday”, or want to start free with nothing to set up.",
  feedback:
    "We used Vikunja 2.9.1 in a browser on a Mac, on our own local copy with a throwaway account and made-up tasks. We haven’t tried sharing, the paid hosting, a real Todoist account, email reminders or the phone apps. What we say about those comes from Vikunja’s own pages. The CSV file was two rows we made in Todoist’s layout, not a file saved by Todoist.",
  original: "todoist",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "sharing-in-vikunja",
      heading: "Can I share a project in Vikunja?",
      body: "Yes. **You can share with a person, with a team, or by a link that works without an account.** You decide whether each one can only look or can add tasks too. This comes from Vikunja’s guide, because we haven’t shared a project ourselves. You can put a password on a link, and deleting the link ends access for everyone who has it. You can also give a task to someone by name. Todoist shares for free too, with up to five people in each of five personal projects, and five team projects on top. Vikunja makes sense when you outgrow that, or want the tasks on your own server, where sharing is free for any number of people. On its paid hosting, the €4 plan shares only by link. Sharing between accounts starts at €10 a month for up to five people.",
      images: [],
      credit: [
        {
          text: "How sharing works",
          href: "https://vikunja.io/help/sharing-and-teams",
        },
        {
          text: "Todoist’s limits",
          href: "https://www.todoist.com/help/articles/usage-limits-in-todoist-e5rcSY",
        },
        {
          text: "Vikunja’s prices",
          href: "https://vikunja.io/pricing/",
        },
      ],
    },
    {
      kind: "images",
      id: "timeline-in-vikunja",
      heading: "Can Vikunja show my tasks on a timeline?",
      body: "Yes. **Every project can be a list, a board, a table or a timeline, and you switch with one click.** On the timeline, called Gantt in Vikunja, each task is a bar from its start to its end. Vikunja’s guide says you can drag a bar to change its dates. There’s no calendar inside Vikunja, though people have asked for one. Todoist has a calendar, but only on its paid plans.",
      images: [
        {
          label: "Vikunja, an exhibition on a timeline",
          src: "/store-preview/guides/todoist/timeline-vikunja.webp",
          alt: "Vikunja with exhibition tasks as bars on a timeline across ten days in December",
        },
      ],
      credit: [
        {
          text: "The four views",
          href: "https://vikunja.io/help/views",
        },
        {
          text: "The request for a calendar",
          href: "https://github.com/go-vikunja/vikunja/issues/1364",
        },
        {
          text: "Todoist’s plans",
          href: "https://www.todoist.com/pricing",
        },
      ],
    },
    {
      kind: "images",
      id: "repeating-in-vikunja",
      heading: "Can Vikunja repeat tasks and remind me?",
      body: "Yes, with simpler rules than Todoist’s. **Type “every 2 weeks” or “next monday at 10:00” into a new task, and Vikunja sets the repeat or the date.** It also picked up the label we typed on each task and the priority we typed on one. The “every 2 weeks” task got a due date for today too, which we didn’t type. Vikunja’s guide says it can also repeat on the same day each month, but rules like the third Friday of each month aren’t supported yet. The guide says a task can have several reminders, for free. They appear in the app. To get them by email too, you switch that on in your settings, and the server has to be set up to send email. Vikunja says its Android test version reminds you on your phone too. In Todoist, a separate reminder for one task needs a paid plan.",
      images: [
        {
          label: "Vikunja, a task we typed with “every 2 weeks”",
          src: "/store-preview/guides/vikunja/typed-vikunja.webp",
          alt: "Vikunja task “Call the framer” with a Prints label, High priority, a repeat every two weeks and a due date today",
        },
      ],
      credit: [
        {
          text: "Dates and reminders",
          href: "https://vikunja.io/help/dates-and-reminders",
        },
        {
          text: "Typing dates",
          href: "https://vikunja.io/help/quick-add-magic",
        },
        {
          text: "Todoist’s reminders",
          href: "https://www.todoist.com/help/articles/introduction-to-reminders-9PezfU",
        },
      ],
    },
    {
      kind: "images",
      id: "running-vikunja",
      heading: "How hard is it to run Vikunja yourself?",
      body: "**If your household relies on Vikunja, someone needs to keep the server online and up to date.** Vikunja’s guide says to back up both the database and the attached files. If you’d rather leave that work to its maker, the hosted Family plan costs €10 a month for up to five people.",
      images: [],
      credit: [
        {
          text: "Installing Vikunja",
          href: "https://vikunja.io/docs/installing/",
        },
        {
          text: "What to back up",
          href: "https://vikunja.io/docs/what-to-backup/",
        },
        {
          text: "Vikunja’s prices",
          href: "https://vikunja.io/pricing/",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Vikunja free?",
      "Yes, if you run it on your own server, for any number of people. Hosting costs €4 a month for one person, €10 for a household of up to five, or €5 a person each month for a team, with VAT included. By the year it’s €40, €99 or €50 a person.",
      "Vikunja’s prices",
      "https://vikunja.io/pricing/",
    ],
    [
      "Is Vikunja still being updated?",
      "Yes. Vikunja published releases in eight of the 12 months from December 2025 through November 2026.",
      "Vikunja’s releases",
      "https://github.com/go-vikunja/vikunja/releases",
    ],
    [
      "Does Vikunja have an iPhone app?",
      "Vikunja’s own iPhone app isn’t out yet. Its mobile guide suggests opening Vikunja in your phone’s browser.",
      "Vikunja on phones",
      "https://vikunja.io/help/mobile",
    ],
    [
      "Does Vikunja have a time tracker?",
      "Only for its private testers. The timer is part of Pro, a paid add-on for people who run their own server. It isn’t on sale yet, but you can join the waiting list.",
      "Vikunja Pro",
      "https://vikunja.io/pro/",
    ],
    [
      "Can I try Vikunja without setting anything up?",
      "Yes. There’s a public demo in your browser, with no sign-up. Everyone shares it and it’s wiped regularly, so don’t type anything private.",
      "Vikunja’s demo",
      "https://try.vikunja.io",
    ],
  ],
  reports: [
    {
      name: "Vikunja",
      love: "**Sharing a shopping list.** One person who runs Vikunja at home says their household no longer runs out of milk because of poor communication.",
      miss: "**Keyboard controls.** One person running Vikunja locally wished they could do more from the keyboard.",
      quotes: [
        {
          text: "Finally I found vikunja, put it on my home cluster, and it's been a game changer. We never run out of milk due to a lack of communication",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44867593",
        },
        {
          text: "I tried just about every task management app out there, and Vikunja was the only one that ticked all the boxes for me.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45801077",
        },
        {
          text: "I've also been using Vikunja locally for myself, but the UX really isn't the best and it isn't keyboard-driven which is a bit of a shame.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44158301",
        },
      ],
    },
  ],
  notes: {
    "typed-dates": "",
    "plan-day":
      "Todoist Pro lets you give tasks a length and place them on a calendar. Vikunja has no time estimates for tasks.",
    "focus-timer":
      "Todoist’s 2day add-on starts 25-minute focus sessions from a task and reminds you to take breaks. A separate app for Vikunja on iPhone, iPad and Mac, called mDone, has a focus timer, but its page doesn’t mention breaks.",
    calendar:
      "Todoist’s calendar needs Pro. Vikunja has no built-in calendar. People have asked for one.",
    "custom-reminders":
      "On Todoist’s free plan, one setting decides how far ahead every reminder comes. A separate reminder for one task needs Pro. Vikunja reminds you inside the app, by email if you switch that on and the server can send it, and on your phone in the Android test version.",
    "share-project":
      "Todoist’s free plan takes five people in a personal project and up to 250 in each of five team projects. On Vikunja’s hosting, sharing with other accounts needs the Family or Organization plan.",
    assign: "",
    "same-everywhere": "On an iPhone, you open Vikunja in the browser for now.",
    widget: "Vikunja’s Android test version includes a home screen widget.",
    repeating:
      "Vikunja’s guide says monthly tasks repeat on the same date, and rules like the first Tuesday of the month aren’t supported yet. When we typed “every 2 weeks”, Vikunja set the repeat and also set today as the due date.",
    subtasks: "In Vikunja, a subtask is a separate task linked to its parent.",
    "saved-filters": "Todoist’s free plan saves three.",
    import:
      "Todoist opens CSV files and Microsoft To Do lists. Vikunja’s guide says it also imports from Todoist, Trello, TickTick and others. In a two-row CSV we made in Todoist’s layout, Vikunja’s own column choices would have given two untitled tasks without dates. After we set the title and due date columns in the app and left priority out, both names and the plain date arrived, a label written as @Rooms stayed in the title, and “every Friday” arrived with no date, no repeat and no warning.",
  },
};
