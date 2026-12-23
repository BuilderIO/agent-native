import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vikunja: AppGuide = {
  id: "vikunja",
  name: "Vikunja",
  path: "/apps/reviews/vikunja/",
  title:
    "Vikunja review: is it a good Todoist alternative for sharing tasks in 2027?",
  description:
    "Vikunja is an open-source to-do app you can run yourself or pay to have hosted. It suits households and teams who share projects and can run a server. Stay with Todoist for finished phone apps and flexible repeating dates.",
  intro:
    "Vikunja is an open-source to-do app that you run on your own server or pay to have hosted. You can share projects with other people and see them as a list, a board, a table or a timeline.",
  verdict: {
    intro:
      "Vikunja covers lists, reminders, boards and shared projects, without limits on projects or tasks, and it’s free on your own server. **It suits a household or team with someone who can look after that server.** Its phone apps aren’t finished yet.",
    good: [
      "**You can share with as many people as you like.** Vikunja’s guide says a project can go to a person, a team or anyone with the link, free on your own server. Todoist’s free plan stops at five personal projects, with five people in each, and five team projects.",
      "**You can see a project four ways.** Switch between a list, a board, a table and a timeline with one click, all of them free.",
      "**One typed line can set up a whole task.** We typed one task with a label, a priority and “every 2 weeks”, and another with a label and “next monday at 10:00”. Vikunja filled in every detail. Its guide says you can name a person on the same line too.",
    ],
    bad: [
      "**Someone has to run it.** Your own server means a computer that’s always on, regular updates and backups. If you’d rather not, Vikunja hosts it for €4 a month for one person, or €10 for a household of up to five.",
      "**The phone apps aren’t ready.** Android has a test version, and the iPhone app isn’t out yet. If your to-do list lives on your phone, stay with Todoist.",
      "**Check your dates.** Vikunja’s guide says it can’t repeat a task on, say, the first Tuesday of the month. In a small file we made and imported, a task due “every Friday” arrived with no date at all.",
    ],
  },
  edition: "Tested December 2026 · Vikunja 2.9.1 · In a browser on a Mac",
  choice: "The one for sharing projects on your own terms",
  reason:
    "Vikunja suits households and small teams who want shared projects without Todoist’s limits. **It’s free if someone in the group can run a server.**",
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
      caption:
        "The same Vikunja project as a list, with finished tasks hidden.",
    },
    {
      src: "/store-preview/guides/todoist/table-vikunja.webp",
      alt: "Vikunja with the exhibition tasks in a table, with columns for labels, people and due dates. No one has been given a task",
      caption: "The same project as a table.",
    },
  ],
  originalLead: "/store-preview/guides/todoist/official-todoist.webp",
  headline: "How does Vikunja compare with Todoist?",
  body: "For everyday lists, they’re close. **You type a task with its date in plain words, give it a label, and tick it off.** Vikunja’s guide says it can even use Todoist’s typing shortcuts, once you choose them in the settings. The difference is where your tasks live. Todoist keeps them in its own cloud. Vikunja keeps them on a server you or someone you trust runs, or on its paid hosting in Europe. Vikunja has desktop apps for Mac, Windows and Linux that connect to that server.",
  result:
    "Vikunja shows a project as a board, with labels, due dates and priorities.",
  snag: "Vikunja’s phone apps aren’t finished. The Android app is a test version, and the iPhone app isn’t out yet.",
  comparison: "Features",
  tradeoff:
    "Vikunja gives you unlimited projects, a timeline and tasks on your own server. You give up Todoist’s finished phone apps and its smarter repeating dates, and someone has to run the server or pay for hosting.",
  compatibility: {
    heading: "Can I move my Todoist tasks to Vikunja?",
    body: "It depends on how you move them. **On Vikunja’s paid hosting, you connect your Todoist account, and Vikunja says it brings over your projects, tasks, labels and due dates.** On your own server, that only works if the server can be reached from the internet and someone registers it with Todoist. The other way is to save each Todoist project as a CSV file, a simple spreadsheet, and import that. Tasks you’ve already finished aren’t in it. Check the preview before you accept it. We tried it with a file of two tasks we typed in Todoist’s layout. Vikunja took the task names for descriptions and left out the dates, so we set those columns by hand. The preview also showed both ordinary tasks as urgent, so we left the priority column out. In the end both names and one date arrived. The label stayed in the task’s name, and the task due “every Friday” had no date or repeat. Check all of that before you delete anything in Todoist.",
    evidence: {
      label: "Vikunja on switching from Todoist",
      href: "https://vikunja.io/compare/todoist",
    },
  },
  takeaway:
    "**Choose Vikunja if you share projects and someone can run a server, or you’ll pay €10 a month to share with your household on its hosting.** Stay with Todoist if you live on your phone, rely on dates like “every third Friday”, or want to start free with nothing to set up.",
  feedback:
    "We used Vikunja in a browser on a Mac, with one account and a small project that a program we wrote had filled in. We haven’t shared a project with anyone in it, and we didn’t use the desktop or phone apps, the paid hosting, reminders or a real Todoist account or export.",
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
      body: "Yes, with simpler rules than Todoist’s. **Type “every 2 weeks” or “next monday at 10:00” into a new task, and Vikunja sets the repeat or the date.** Its guide says it can also repeat on the same day each month, but rules like the third Friday of each month aren’t supported yet. The guide says a task can have several reminders, for free. They appear in the app. To get them by email too, you switch that on in your settings, and the server has to be set up to send email. Vikunja says its Android test version reminds you on your phone too. In Todoist, a separate reminder for one task needs a paid plan.",
      images: [
        {
          label:
            "Vikunja, two tasks we typed. It set their dates, and a repeat on one",
          src: "/store-preview/guides/vikunja/typed-vikunja.webp",
          alt: "Vikunja with two typed tasks. One has a repeat sign and a High priority, and both have a label and a date",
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
      body: "It takes some know-how, and it doesn’t end after setup. This is where Vikunja asks the most. **You need a computer that’s always on, and someone to update it and keep backups.** Updates matter: version 2.9.0 in December 2026 fixed 26 security problems, one of which let anyone signed in open other people’s share links. If people you don’t fully trust use your server, its maker says to delete those links and make new ones after updating, because any that leaked still work. Backups have two parts, the database and the attached files, and Vikunja’s guide explains both. If you’d rather not run it, Vikunja will host it from €4 a month, after a 14-day trial that asks for a payment method.",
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
          text: "What version 2.9.0 fixed",
          href: "https://vikunja.io/changelog/vikunja-2.9.0-was-released/",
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
      "Yes. Version 2.9.1 came out on December 18, 2026, and there were new versions in nine months of that year. If you run it yourself, install each one, because they often fix security problems.",
      "Vikunja’s releases",
      "https://github.com/go-vikunja/vikunja/releases",
    ],
    [
      "Does Vikunja have an iPhone app?",
      "Its maker’s own app isn’t out yet, but they say it’s coming soon. For now, open Vikunja in your phone’s browser, or show its tasks in Apple’s Reminders app, though that link is at an early stage.",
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
      love: "**People like that Vikunja is theirs to run.** One moved to it to get away from apps that hold features back for subscribers. Others share it with a partner or a team.",
      miss: "**Some find Vikunja rough around the edges.** One person who tried it in place of Microsoft To Do missed its subtasks. Vikunja handles them by linking separate tasks. Another, in a 2025 post, wished it worked better from the keyboard and had trouble with the mobile version. That was before the new Android app, which is out for testing.",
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
          text: "Vikunja is still pretty rough around the edges, and it gets confusing with complex setup.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/mozg-studio.org/post/3n3evacxpvs2t",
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
      "Todoist’s calendar needs Pro. Vikunja can send tasks to some other apps, such as Apple Reminders, but that part is at an early stage.",
    "custom-reminders":
      "On Todoist’s free plan, one setting decides how far ahead every reminder comes. A separate reminder for one task needs Pro. Vikunja reminds you inside the app, by email if you switch that on and the server can send it, and on your phone in the Android test version.",
    "share-project":
      "Todoist’s free plan takes five people in a personal project and up to 250 in each of five team projects. On Vikunja’s hosting, sharing with other accounts needs the Family or Organization plan.",
    assign: "",
    "same-everywhere": "On an iPhone, you open Vikunja in the browser for now.",
    widget: "Vikunja’s is in its Android test version.",
    repeating:
      "We typed “every 2 weeks” and Vikunja set the repeat. Its guide says monthly tasks repeat on the same date, and rules like the first Tuesday of the month aren’t supported yet.",
    subtasks:
      "In Vikunja, a subtask is a separate task linked to its parent. People have asked for a simpler way to add them.",
    "saved-filters": "Todoist’s free plan saves three.",
    import:
      "Todoist opens CSV files and Microsoft To Do lists. Vikunja’s guide says it also imports from Todoist, Trello, TickTick and others. In a two-task CSV file we typed, Vikunja took the task names for descriptions and left out the dates until we set those columns, and a repeat was lost.",
  },
};
