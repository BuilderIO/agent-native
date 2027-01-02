import {
  clipSlide,
  superProductivityPriority,
  superProductivityTasks,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const todoistAlternatives: AlternativesGuide = {
  slug: "todoist",
  lead: "A task can survive the move from Todoist and **lose its next deadline**. Can you trust your Friday reminders to keep repeating?",
  quickTake:
    "Choose **Super Productivity** to bill by the hour and plan around estimates.\nUse **Vikunja** for shared projects on your own server.\nKeep **Todoist** for phone-first lists already shared.",
  overview:
    "Super Productivity adds a timer and a plan for each day, and keeps your tasks on your own devices. Vikunja supports shared projects with other people.\n\nSuper Productivity’s official Mac app kept our due dates. The Todoist importer didn’t open in Agent-Native. If you move to Vikunja by CSV, check your due dates after importing.",
  original: {
    intro:
      "Todoist turns a plain typed sentence into **a repeating task with the date already set**.",
    slides: [],
    review: {
      intro:
        "Todoist is a plain list that you type sentences into. Write “water the plants every Friday” and you get **a repeating task with the date already set**.\n\nIts Today view then gathers what’s due from all your projects, so you can ignore everything else until tomorrow.",
      good: [
        "**Adding a task takes one sentence.** The date, the time and the repeat can all go in the same line, down to “every third Friday”.",
        "**It remembers for you.** One person says recurring tasks and tasks far in the future are what keep them on Todoist.",
        "**You can say your list out loud.** Todoist’s Ramble mode listens while you talk and splits what you say into separate tasks. The free plan includes ten sessions a month, shared with Todoist’s other capture tool.",
      ],
      bad: [
        "**You can run out of projects quickly.** The free plan stops at five personal projects and five team projects, and a project inside another project counts too.",
        "**You can’t hide a task until it’s time to start.** Todoist has no start dates. Its own advice is to add a second “start” task with an earlier date, which gets old if you plan months ahead.",
        "**Big projects hit a ceiling that paying won’t lift.** On every plan, a project holds 300 open tasks and 20 sections. After that you have to split it up.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "what has me locked into Todoist",
          text: "Recurring tasks or tasks far into the future is what has me locked into Todoist.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44864719",
        },
        {
          kind: "bad",
          emphasis: "work around the lack of start dates",
          text: "I spend a good few hours a week trying to work around the lack of start dates in Todoist haha.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=28035376",
        },
      ],
      questions: [
        {
          q: "What happens to my projects if I stop paying for Todoist Pro?",
          a: "It depends on how many you have. Five personal projects stay as they are. Any beyond that become view-only, so you can read them but not change them.",
          sources: [
            [
              "Todoist’s help page",
              "https://www.todoist.com/help/articles/usage-limits-in-todoist-e5rcSY",
            ],
          ],
        },
        {
          q: "Can Todoist remind me before a task is due?",
          a: "Yes. Any task with a date and a time gets an automatic reminder, and in Settings you choose how far ahead it comes. Setting a different reminder on one task needs Pro or Business.",
          sources: [
            [
              "Todoist’s help page",
              "https://www.todoist.com/help/articles/introduction-to-reminders-9PezfU",
            ],
            [
              "Todoist’s help page",
              "https://www.todoist.com/help/articles/usage-limits-in-todoist-e5rcSY",
            ],
          ],
        },
        {
          q: "Does Todoist work with Google Calendar and Outlook?",
          a: "Yes, even on the free plan, which connects one calendar account. Your events show up beside your tasks in Today and Upcoming. Dragging tasks around a weekly calendar inside Todoist is a paid feature.",
          sources: [
            [
              "Todoist’s help page",
              "https://www.todoist.com/help/articles/use-the-calendar-integration-rCqwLCt3G",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    "super-productivity": {
      intro:
        "Super Productivity is a free task list with **a timer on every task and a plan for each day**.",
      slides: [
        {
          lead: true,
          src: "/store-preview/guides/super-productivity/super-productivity-timer-close.png",
          alt: "Super Productivity web app showing the running Sketch the garden layout timer pill with pause button, Without break 1m, estimates of 10m and 15m, and the highlighted task row showing 1m spent against its 30m estimate",
          width: 325,
          height: 302,
        },
        clipSlide(superProductivityTasks),
        clipSlide(superProductivityPriority),
        {
          src: "/store-preview/apps/super-productivity-2.webp",
          alt: "Super Productivity’s planner with three days side by side and the planned and available hours for each day",
          width: 2880,
          height: 1800,
        },
        {
          src: "/store-preview/guides/super-productivity/bakery.webp",
          alt: "Super Productivity estimates 3 hours and 45 minutes for six tasks to open a bakery, including baking cardamom buns and setting up the coffee station",
          width: 1920,
          height: 1550,
        },
      ],
      review: {
        intro:
          "Super Productivity is a to-do list with a stopwatch in it. You guess how long each task will take, start the timer when you begin, and it keeps count while you work.\n\nBy the end of the day you have **a record of where your hours went** as well as a list of what’s done.",
        good: [
          "**You can see if the day’s work will fit.** Super Productivity says the planner adds up your estimates for each day.",
          "**You get all of it for free, with no account.** Repeating tasks, reminders, the timer and focus sessions aren’t held back for a paid plan. There isn’t one.",
          "**Use the official Mac app for Todoist imports.** Its guide says the importer brings in open tasks, subtasks, labels and due dates without changing your list. It needs a Todoist settings key and can’t read CSV files.",
        ],
        bad: [
          "**The version you install here doesn’t sync.** For the same list on phone and computer, get the apps from its maker’s site and connect each device to a sync service.",
          "**Moving in flattens some of your order.** Projects that sat inside other projects end up side by side, and subtasks lose their labels.",
          "**The iPhone app needs you to open it.** A reminder you set on your computer only reaches the iPhone once you’ve opened the app there.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "planning my day so much easier",
            text: "It makes tracking my time and planning my day so much easier.",
            source: "Linux app store, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/io.snapcraft.superproductivity-wZo5sef6NuUKCW6DP83fJ6zIZyd5R1sA#674171",
          },
          {
            kind: "good",
            emphasis: "can really recommend it",
            text: 'Have been using the #opensource #productivity app "Super Productivity" for the past 2 months and can really recommend it.',
            source: "Bluesky, February 2026",
            url: "https://bsky.app/profile/ctrlo.bsky.social/post/3mfngwpimn227",
          },
          {
            kind: "bad",
            emphasis: "minimizing the app causes it to crash",
            text: "When on focus mode, minimizing the app causes it to crash and hide.",
            source: "Linux app store, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/com.super_productivity.SuperProductivity#674539",
          },
        ],
        questions: [
          {
            q: "Will my repeating Todoist tasks still repeat in Super Productivity?",
            a: "In the official Mac app, most do. Rules written in English, such as “every 3 days” or “every Monday and Friday”, become repeating tasks. Hourly repeats, rules in other languages and repeats on subtasks keep only their next date, with the old rule saved in the task’s notes.",
            sources: [
              [
                "Super Productivity’s guide",
                "https://super-productivity.com/docs/how-to/import-from-todoist/",
              ],
            ],
          },
          {
            q: "Can I use Super Productivity on my phone and computer together?",
            a: "Yes, once you’ve set up syncing on both. Its makers describe the Dropbox route as stable, and their own service (still in testing) encrypts everything with a password only you hold. Get the apps from the maker’s site for this, because the version you install here keeps tasks on one computer.",
            sources: [
              [
                "Super Productivity’s guide",
                "https://super-productivity.com/docs/how-to/choose-sync-backend/",
              ],
              [
                "The app’s page",
                "https://www.agent-native.com/apps/store/super-productivity/",
              ],
            ],
          },
          {
            q: "What gets left behind when I import from Todoist?",
            a: "In the official Mac app, sections, reminders, finished tasks and attached files don’t come across, and neither do the people tasks were assigned to. Priorities come only if you ask for them in the preview. Comments arrive as notes on the task.",
            sources: [
              [
                "Super Productivity’s guide",
                "https://super-productivity.com/docs/how-to/import-from-todoist/",
              ],
            ],
          },
        ],
      },
    },
    vikunja: {
      intro:
        "Vikunja is a free task app for **shared projects you can run on your own server**.",
      slides: [
        {
          src: "/store-preview/guides/todoist/timeline-vikunja.webp",
          alt: "Vikunja with ten exhibition tasks as bars on a timeline from December 21 to 30",
        },
        {
          src: "/store-preview/guides/vikunja/sharing-permissions-vikunja.webp",
          alt: "Vikunja's link-share form with the Permission menu open on Read only, with Read & write and Admin also offered, and an empty optional password field",
        },
        {
          src: "/store-preview/guides/todoist/list-vikunja.webp",
          alt: "Vikunja with the exhibition tasks as a list",
        },
        {
          src: "/store-preview/guides/todoist/table-vikunja.webp",
          alt: "Vikunja with the exhibition tasks in a table",
        },
      ],
      review: {
        intro:
          "**Vikunja is closer to a small project board than a pocket to-do list.** You open a project in your browser.\n\nIt runs on a server, either yours or one its makers look after for a monthly fee.",
        good: [
          "**You can share a project by link.** Guests don’t need an account. To assign tasks to teammates on Vikunja’s hosted service, choose a Family or Organization plan.",
          "**You can still type tasks the way you talk.** Type “every 2 weeks” or “next monday at 10:00” and Vikunja sets the repeat, date, and time, and picks up labels and one priority.",
          "**You can run it on your own server for free.** Projects, tasks and people are unlimited there. A few extras, such as a built-in timer, need a paid add-on still in private testing.",
        ],
        bad: [
          "**Someone has to keep the server going.** Updates and backups are yours to handle. If you’d rather not, hosting starts at €4 a month for one person and €10 for a household of up to five.",
          "**It isn’t ready for your phone yet.** The Android app is a test version and the iPhone one is still to come. Until then you’d use it in the phone’s browser.",
          "**Repeating tasks are simpler than Todoist’s.** It can repeat every two weeks or on the 15th, but not “every two weeks on Tuesday” or “the first Tuesday of the month”, and typing “every 2 weeks” also sets today’s date.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "haven’t really looked back",
            text: "A few years ago I moved to “self hosting” Vikunja and haven’t really looked back.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50565108",
          },
          {
            kind: "bad",
            emphasis: "requires many clicks for basic things",
            text: "However the webinterface often requires many clicks for basic things. Typical keyboard shortcuts (ESC to close, CTRL+ENTER to save, ...) don't work everywhere.",
            source: "Mastodon, 2026",
            url: "https://fosstodon.org/@nobodyinperson/116839614426302190",
          },
        ],
        questions: [
          {
            q: "Can Vikunja import my Todoist account?",
            a: "On a self-hosted server, Vikunja’s Todoist importer is off by default. The server administrator needs to register it with Todoist and enable it. We tried CSV instead. Even after we matched the columns, no due date arrived right and priorities were reversed. Todoist’s export causes part of that loss.",
            sources: [
              ["Vikunja’s guide", "https://vikunja.io/docs/config-options/"],
              ["Vikunja’s guide", "https://vikunja.io/help/import-and-export/"],
              [
                "Todoist setup",
                "https://vikunja.io/docs/setup-todoist-migration/",
              ],
            ],
          },
          {
            q: "Do I need to be technical to use Vikunja?",
            a: "Not to use it, but someone has to set it up. If nobody in your home or team runs a server, pay for the hosted version, which offers a 14-day trial but asks for a payment method up front.",
            sources: [["Vikunja’s pricing", "https://vikunja.io/pricing/"]],
          },
          {
            q: "Will Vikunja remind me when something is due?",
            a: "Yes, inside Vikunja and by email if you turn that on and your server can send mail. You can set as many reminders as you like on a task, such as two days before and again an hour before.",
            sources: [
              [
                "Vikunja’s guide",
                "https://vikunja.io/help/dates-and-reminders/",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I bring my Todoist projects and tasks?",
    table: {
      takeaway:
        "**Try a small project before moving everything.** Super Productivity’s official Mac app kept our subtask under its parent. Vikunja’s CSV import broke that link.",
      columns: ["Todoist import", "CSV import", "What to expect"],
      rows: [
        {
          app: "Super Productivity",
          cells: [
            { status: "missing", text: "Unavailable in Agent-Native" },
            { status: "missing", text: "Can’t read CSV files" },
            "The official Mac app kept our tasks and dates. **Sections, reminders and attachments stay behind**, according to the import guide.",
          ],
        },
        {
          app: "Vikunja",
          cells: [
            { status: "partial", text: "Setup required" },
            { status: "partial", text: "Due dates lost or wrong" },
            "The server administrator must set up direct import. With CSV, **check dates and priorities** even if you mapped the columns yourself.",
          ],
        },
      ],
    },
    body: "**Check your due dates after importing a CSV into Vikunja.** Every date we imported came out wrong. Most disappeared, and the rest landed a day early. Priorities came through reversed. We didn’t try the direct Todoist importer.",
    evidence: {
      label: "Vikunja’s guide to import and export",
      href: "https://vikunja.io/help/import-and-export/",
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
