import { todoistPerformance } from "../todoist-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vikunja: AppGuide = {
  id: "vikunja",
  performance: todoistPerformance.summary,
  name: "Vikunja",
  path: "/apps/reviews/vikunja/",
  title: "Vikunja review: Is it a good Todoist alternative in 2027?",
  description:
    "Vikunja is an open-source to-do app you run on your own server or pay to have hosted, with shared projects as a list, board, table or timeline. Its phone apps aren’t finished, and repeating dates are simpler than Todoist’s.",
  intro:
    "Vikunja is an open-source to-do app for people who share projects and want no per-person bill. **You run it on your own server or pay to have it hosted**, and the same tasks show as a list, board, table or timeline.",
  verdict: {
    intro:
      "**Before you move your deadlines there, decide who on your team looks after that server.** Vikunja lets a team share unlimited projects and tasks on its own server.",
    good: [
      "**You can share with as many people as you like.** A project can go to a person, a team or anyone with the link, free on your own server; Todoist’s free plan stops at five personal projects with five people each, plus five team projects.",
      "**You can see a project four ways.** The same tasks can be a list, a board, a table or a timeline.",
      "**One typed line can set up a whole task.** Type “every 2 weeks” or “next monday at 10:00” and Vikunja sets the repeat or date, labels and priority from the same line.",
    ],
    bad: [
      "**Someone has to run it.** Host it yourself and you handle updates, backups and keeping it online; or pay Vikunja to host it, €4 a month for one person or €10 for a household of up to five.",
      "**The phone apps aren’t ready.** Android has a test version and the iPhone app isn’t out yet, so if your to-do list lives on your phone, stay with Todoist.",
      "**Repeating dates have limits and can vanish on CSV import.** Vikunja can’t repeat on a rule like the first Tuesday of the month, and our CSV import dropped “every Friday” with no date, no repeat and no warning.",
    ],
  },
  edition:
    "Tested December 2026 in a browser on a Mac. The sharing panel was looked at on a self-hosted Vikunja 2.9.1 instance on Linux with invented local accounts; no project was shared.",
  choice: "A free, open-source Todoist alternative for sharing projects",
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
  body: "For everyday lists, they’re close. **Vikunja handles them about as simply as Todoist.**\n\nIt can even use Todoist’s typing shortcuts, once you choose them in the settings. The difference is where your tasks live.\n\nTodoist keeps them in its own cloud. Vikunja keeps them on a server you or someone you trust runs, or on its paid hosting in Europe.\n\nVikunja’s desktop apps connect to that server.",
  result:
    "You can switch between a list, a board, a table and a timeline without entering the tasks again.",
  snag: "Vikunja’s phone apps aren’t finished. The Android app is a test version, and the iPhone app isn’t out yet.",
  comparison: "Features",
  tradeoff:
    "Vikunja gives you **unlimited projects, a timeline and tasks on your own server**. You give up Todoist’s finished phone apps and its smarter repeating dates, and someone has to run the server or pay for hosting.",
  compatibility: {
    heading: "Can I move my Todoist tasks to Vikunja?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Neither direct Todoist import nor a real Todoist CSV export was tested here, and our two-row CSV dropped a repeating date without warning.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Todoist account (direct import)",
          cells: [
            { status: "unknown", text: "Not connected here" },
            "Todoist is listed among Vikunja’s import options in its guide. No Todoist account was connected here.",
          ],
        },
        {
          app: "CSV in Todoist’s layout",
          cells: [
            { status: "partial", text: "Works after column mapping" },
            "Set the title and due-date columns yourself (in our two-row CSV, leaving priority unmapped brought across both names and the plain date, while a label like @Rooms stayed in the title). **Repeating dates like “every Friday” can arrive with no date, no repeat and no warning**.",
          ],
        },
      ],
    },
    body: "**Set the columns yourself when importing a Todoist-style CSV.** Vikunja’s default mapping can turn rows into untitled, urgent tasks without dates, and we haven’t tested a file exported directly from Todoist.",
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
      body: "**Yes, but Todoist’s free sharing may already be enough.** Todoist lets up to five people into each of five personal projects, with five team projects on top.\n\nVikunja makes sense when you outgrow that, or want the tasks on your own server, where sharing is free for any number of people. We haven’t shared a project ourselves.\n\nYou can share with a person, with a team, or by a link that works without an account. You decide whether each one can only look or can add tasks too, and you can put a password on a link or delete it to end access. On our self-hosted Linux instance, the panel showed empty user and team lists and one link-share button; we created no link and shared nothing.\n\n**Paid hosting splits sharing by plan.** The €4 plan shares only by link, while sharing between accounts starts at €10 a month for up to five people.",
      images: [
        {
          label: "Vikunja",
          src: "/store-preview/guides/vikunja/sharing-project-vikunja.webp",
          alt: "Vikunja's Share this project panel for our fictional Seed swap project, with empty user and team lists and a Create a link share button",
          width: 1392,
          height: 1244,
        },
        {
          label: "Vikunja",
          src: "/store-preview/guides/vikunja/sharing-permissions-vikunja.webp",
          alt: "Vikunja's link-share form with the Permission menu open on Read only, with Read & write and Admin also offered, and an empty optional password field",
          width: 692,
          height: 883,
        },
      ],
      credit: [
        "Self-hosted Vikunja 2.9.1 on Linux, panel only. Our fictional Seed swap project; no project was shared.",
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
      body: "**Yes, and you don’t have to pay for it.** Every project can be a list, a board, a table or a timeline, and you switch with one click.\n\nOn the timeline, called Gantt in Vikunja, each task is a bar from its start to its end. You can drag a bar to change its dates.\n\nIf you think in weeks and months, note that there’s no calendar inside Vikunja. Todoist has one, but only on its paid plans.",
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
      id: "running-vikunja",
      heading: "How hard is it to run Vikunja yourself?",
      body: "**If your household relies on Vikunja, someone needs to keep the server online and up to date.** Back up both the database and the attached files.\n\nIf you’d rather leave that work to its maker, the hosted Family plan costs €10 a month for up to five people.",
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
    {
      kind: "images",
      id: "repeating-in-vikunja",
      heading: "Can Vikunja repeat tasks and remind me?",
      body: "**Fine for “every 2 weeks”, but not for “every third Friday”.** Typing “every 2 weeks” also sets the due date to today.\n\nA task can repeat on the same day each month, but more complicated rules aren’t supported yet. Stay with Todoist if you rely on those.\n\n**Reminders are free, but email takes setup.** You can add several to a task, and they appear in the app.\n\nFor email, the server has to be set up to send it. Its Android test version reminds you on your phone too.\n\nIn Todoist, a separate reminder for one task needs a paid plan.",
      images: [
        {
          label: "Vikunja, a repeating task",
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
  ],
  questions: [
    [
      "Is Vikunja free?",
      "Yes, on your own server, for any number of people. Hosting is €4 a month for one person or €10 for a household of up to five (€40 or €99 a year); teams pay €5 per person monthly (€50 a year), VAT included.",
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
      "**Only for its private testers.** The timer sits in Pro, a paid add-on for self-hosters that isn’t on sale yet; you can join the waiting list instead.",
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
      miss: "**Keyboard controls.** One person trying Vikunja found that common keyboard shortcuts don’t work everywhere.",
      quotes: [
        {
          text: "Finally I found vikunja, put it on my home cluster, and it's been a game changer. We never run out of milk due to a lack of communication",
          emphasis: "it's been a game changer",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44867593",
        },
        {
          text: "I tried just about every task management app out there, and Vikunja was the only one that ticked all the boxes for me.",
          emphasis: "ticked all the boxes for me",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45801077",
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
  notes: {
    priorities:
      "Each app gives a task a priority level. Todoist has four levels, and Vikunja runs from Unset to Do Now.",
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
      "Monthly tasks repeat on the same date, and rules like the first Tuesday of the month aren’t supported yet. When we typed “every 2 weeks”, Vikunja set the repeat and also set today as the due date.",
    subtasks: "In Vikunja, a subtask is a separate task linked to its parent.",
    "saved-filters": "Todoist’s free plan saves three.",
    import:
      "Todoist opens CSV files and Microsoft To Do lists. It also imports from Todoist, Trello, TickTick and others. In a two-row CSV made in Todoist’s layout, Vikunja’s own column choices would have given two untitled tasks without dates. After we set the title and due date columns in the app and left priority out, both names and the plain date arrived, a label written as @Rooms stayed in the title, and “every Friday” arrived with no date, no repeat and no warning.",
  },
};
