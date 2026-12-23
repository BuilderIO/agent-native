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
    slides: [
      {
        src: "/store-preview/guides/todoist/official-todoist.webp",
        alt: "Todoist’s Today view with tasks from three projects in one list",
        caption: "Todoist, the Today view. This is the maker’s own picture.",
        source: "https://www.todoist.com/brand-assets/todoist-screenshots.zip",
      },
    ],
    review: {
      intro:
        "Todoist is a plain list that you type sentences into. Write “water the plants every Friday” and you get a repeating task with the date already set. Its Today view then gathers what’s due from all your projects, so you can ignore everything else until tomorrow.",
      good: [
        "**Adding a task takes one sentence.** The date, the time and the repeat can all go in the same line, down to “every third Friday”. People name this quick capture as a reason they stay.",
        "**People trust it to remember.** Some have used Todoist for close to a decade, and several say they’ve stopped worrying that something will slip.",
        "**You can say your list out loud.** Todoist’s Ramble mode listens while you talk and splits what you say into separate tasks. The free plan includes ten sessions a month, shared with Todoist’s other capture tool.",
      ],
      bad: [
        "**You can run out of projects quickly.** The free plan stops at five of your own, and a project inside another project counts too.",
        "**You can’t hide a task until it’s time to start.** Todoist has no start dates. Its own advice is to add a second “start” task with an earlier date, which gets old if you plan months ahead.",
        "**Big projects hit a ceiling that paying won’t lift.** On every plan, a project holds 300 open tasks and 20 sections. After that you have to split it up.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Recurring tasks or tasks far into the future is what has me locked into Todoist.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44864719",
        },
        {
          kind: "good",
          text: "My favorite thing about Todoist is that it works and gets out of the way.",
          source: "App Store (iPhone and iPad), 2026",
          url: "https://apps.apple.com/us/app/id572688855?see-all=reviews",
        },
        {
          kind: "bad",
          text: "I spend a good few hours a week trying to work around the lack of start dates in Todoist haha.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=28035376",
        },
        {
          kind: "bad",
          text: "The subscription basis makes this app very expensive and they do withhold important tools in order to encourage you to pay up.",
          source: "App Store (Mac), 2021",
          url: "https://apps.apple.com/us/app/id585829637?see-all=reviews",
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
        "Super Productivity is a free task list with a timer on every task and a plan for each day.",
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
      review: {
        intro:
          "Super Productivity is a to-do list with a stopwatch in it. You guess how long each task will take, press play when you begin, and it keeps count while you work. By the end of the day you have a record of where your hours went as well as a list of what’s done.",
        good: [
          "**It warns you when a day is too full.** The planner adds up your estimates for each day and turns red once they go past your working hours, so you can move something before the day starts.",
          "**You get all of it for free, with no account.** Repeating tasks, reminders, the timer and focus sessions aren’t held back for a paid plan. There isn’t one.",
          "**Your Todoist projects can come with you.** Its importer brings in open tasks, subtasks, labels and due dates. You choose which projects to take, and it never changes what’s already in Super Productivity. The importer needs a key from Todoist’s settings and can’t read CSV files.",
        ],
        bad: [
          "**Syncing is your job.** You connect each device yourself, through Dropbox, Nextcloud or its own service, which is still a test version. Sync trouble is among the most common complaints, mostly in its bug reports.",
          "**Moving in flattens some of your order.** Projects that sat inside other projects end up side by side, and subtasks lose their labels.",
          "**The iPhone app needs you to open it.** A reminder you set on your computer only reaches the iPhone once you’ve opened the app there. One person also says updates cost them notes, so keep a backup.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I’ve paid for Todoist for 10+ years and this app replaces it for me and adds so much more like detailed project notes and time tracking.",
            source: "App Store, 2026",
            url: "https://apps.apple.com/us/app/id1482572463?see-all=reviews",
          },
          {
            kind: "bad",
            text: "I really like it, but in that time syncing (to my desktop) has stopped working and importing (from Trello) doesn't work either, so I worry it's a bit fragile.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/dramatispaws.toot.wales.ap.brid.gy/post/3mdf5wuchvzm2",
          },
          {
            kind: "good",
            text: "I've started using @superproductivity to track my work time, and I absolutely love the confetti celebration at the end of each day.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/avtpiavva.mastodon.social.ap.brid.gy/post/3mz45q2uunhy2",
          },
          {
            kind: "bad",
            text: "Every update breaks basic functions to the point where you're losing notes, losing data, and the app just does not work.",
            source: "App Store (iPhone and iPad), 2026",
            url: "https://apps.apple.com/us/app/id1482572463?see-all=reviews",
          },
        ],
        questions: [
          {
            q: "Will my repeating Todoist tasks still repeat in Super Productivity?",
            a: "Mostly. Rules written in English, such as “every 3 days” or “every Monday and Friday”, become repeating tasks. Hourly repeats, rules in other languages and repeats on subtasks keep only their next date, with the old rule saved in the task’s notes.",
            sources: [
              [
                "Super Productivity’s guide",
                "https://super-productivity.com/docs/how-to/import-from-todoist/",
              ],
            ],
          },
          {
            q: "Can I use Super Productivity on my phone and computer together?",
            a: "Yes, once you’ve set up syncing on both. Its makers describe the Dropbox route as stable. Their own service encrypts everything with a password only you hold, but it’s still in testing. The edition in our Store keeps your tasks on one computer, so for this you’d get the apps from Super Productivity’s own site.",
            sources: [
              [
                "Super Productivity’s guide",
                "https://super-productivity.com/docs/how-to/choose-sync-backend/",
              ],
              [
                "The app’s Store page",
                "https://www.agent-native.com/apps/store/super-productivity/",
              ],
            ],
          },
          {
            q: "What gets left behind when I import from Todoist?",
            a: "Sections, reminders, finished tasks and attached files don’t come across, and neither do the people tasks were assigned to. Priorities come only if you ask for them in the preview. Comments arrive as notes on the task.",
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
        "Vikunja is a free task app for one person or a whole team, which you can run on your own server.",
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
      review: {
        intro:
          "Vikunja is closer to a small project board than a pocket to-do list. You open a project in your browser and look at the same tasks as a list, cards, a table or bars on a timeline. It runs on a server, either yours or one its makers look after for a monthly fee.",
        good: [
          "**You can share a project with someone who has no account.** Send them a link, or invite people properly and hand tasks to them.",
          "**You can still type tasks the way you talk.** Vikunja reads “every 2 weeks” and “next Monday at 10:00” from the task’s name and fills in the details.",
          "**The free version has no caps.** On your own server, projects, tasks and people are unlimited. A few extras, such as a built-in timer, need a paid add-on that’s still in private testing.",
        ],
        bad: [
          "**Someone has to keep the server going.** Updates and backups are yours to handle. If you’d rather not, hosting starts at €4 a month for one person and €10 for a household of up to five.",
          "**It isn’t ready for your phone yet.** The Android app is a test version and the iPhone one is still to come. Until then you’d use it in the phone’s browser.",
          "**Repeating tasks are simpler than Todoist’s.** It can repeat every two weeks or on the 15th of each month. “Every two weeks on Tuesday” and “the first Tuesday of the month” don’t work yet.",
        ],
        quotes: [
          {
            kind: "good",
            text: "A few years ago I moved to “self hosting” Vikunja and haven’t really looked back.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50565108",
          },
          {
            kind: "bad",
            text: "I've also been using Vikunja locally for myself, but the UX really isn't the best and it isn't keyboard-driven which is a bit of a shame.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44158301",
          },
          {
            kind: "bad",
            text: "Vikunja is still pretty rough around the edges, and it gets confusing with complex setup.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/mozg-studio.org/post/3n3evacxpvs2t",
          },
        ],
        questions: [
          {
            q: "Can Vikunja import my Todoist account?",
            a: "Yes, but on your own server the Todoist option starts switched off. Whoever runs the server has to turn it on using a key from Todoist’s developer site. You can also bring in a CSV file, though check it before you confirm. In a two-task file we typed in Todoist’s layout, it picked the wrong column for the names, and “every Friday” arrived with no date.",
            sources: [
              ["Vikunja’s guide", "https://vikunja.io/docs/config-options/"],
              ["Vikunja’s guide", "https://vikunja.io/help/import-and-export/"],
            ],
          },
          {
            q: "Do I need to be technical to use Vikunja?",
            a: "Not to use it, but someone has to set it up. If nobody in your home or team runs a server, pay for the hosted version, which comes with a 14-day trial. That asks for a payment method up front.",
            sources: [["Vikunja’s pricing", "https://vikunja.io/pricing/"]],
          },
          {
            q: "Will Vikunja remind me when something is due?",
            a: "Yes, inside Vikunja and by email if you turn that on. You can set as many reminders as you like on a task, such as two days before and again an hour before.",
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
