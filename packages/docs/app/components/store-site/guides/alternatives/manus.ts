import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manusAlternatives: AlternativesGuide = {
  slug: "manus",
  lead: "Manus says it can keep working on a research job in the cloud while your laptop is closed. **OpenClaw** runs on a computer you choose, so you decide which machine stays on.",
  overview:
    "**Manus shows how to edit slides** before downloading a presentation. **OpenClaw’s guide explains how to schedule recurring work** on a computer you manage. The Agent-Native Store edition leaves out schedules and chat apps.",
  original: {
    intro:
      "Manus is a hosted assistant. Its guide shows it planning a job and working through it on a cloud computer.",
    slides: [
      {
        src: "/store-preview/guides/manus/manus-result.webp",
        alt: "Manus with a list of finished files on the left and a video of two people in a garden on the right",
        caption: "Manus shows the finished video beside the files it made.",
        source: "https://manus.im/docs/features/video-editor",
        width: 2048,
        height: 1555,
      },
      {
        src: "/store-preview/guides/manus/manus-models.webp",
        alt: "The Manus model menu with four choices, beside a list of outside model providers you can connect",
        caption:
          "Manus lets you pick one of its own models or add a key from another model company.",
        source: "https://manus.im/blog/introducing-manus-flex",
        width: 2060,
        height: 1240,
      },
      {
        src: "/store-preview/guides/manus/manus-schedule.webp",
        alt: "Manus automation screen with choices for a schedule, a triggered task and an advanced automation",
        caption: "Manus offers three ways to start a job by itself.",
        source: "https://manus.im/docs/automations",
        width: 2978,
        height: 1638,
      },
    ],
    review: {
      intro:
        "Manus’s guide shows how to watch its browser as it gathers material for a report. You can also leave and come back for the result.",
      good: [
        "**You can edit the numbers behind a chart.** Manus says the PowerPoint mode it introduced in beta keeps chart data in the slide deck.",
        "**You can step in when it gets stuck.** Manus says you can take over its browser if a site asks for a code or a human check.",
        "**A small charity built its own website.** Someone who helps the charity says the site it made with Manus saves time on day-to-day work.",
      ],
      bad: [
        "**Try a small job first.** One person found that even simple tasks took too long and used too many credits.",
        "**Check the references.** One person said Manus got some sources right, but others looked made up.",
        "**Keep your own copies.** When Manus split from Meta in 2026, it told some users to back up their work and restore it to keep it.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I ask Manus to write a script to demo my CLI tool and use asciinema to record it. It's perfect",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45302092",
        },
      ],
      link: ["Visit Manus", "https://manus.im/"],
      questions: [
        {
          q: "Do you get your credits back when Manus gets it wrong?",
          a: "It depends on why. If a task fails because of a technical fault at Manus, it returns all the credits. A result you simply don’t like isn’t covered by that promise.",
          sources: [
            ["Manus on credits", "https://help.manus.im/en/articles/11711097"],
          ],
        },
        {
          q: "Can you edit slides made by Manus in PowerPoint?",
          a: "Yes. Pick PowerPoint when you start the slides, and the charts keep their data, so you can change a number and the chart follows. Manus called this mode a beta when it announced it, so check the file before you present.",
          sources: [
            [
              "Manus on PowerPoint files",
              "https://manus.im/blog/manus-ppt-slides",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    openclaw: {
      intro:
        "OpenClaw is an open-source assistant you run yourself. Its documentation lists WhatsApp among the chat apps supported by the full version.",
      slides: [
        {
          src: "/store-preview/guides/manus/openclaw-chat.webp",
          alt: "OpenClaw with a chat about overdue invoices on the left and a dashboard with a chart and customer list on the right",
          caption:
            "OpenClaw’s own example, sending reminders about late invoices and building a page to track them.",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
        {
          src: "/store-preview/guides/manus/openclaw-trip.webp",
          alt: "OpenClaw chat with a table comparing the cost of Victoria and Vancouver and a later alert that fares dropped",
          caption:
            "OpenClaw’s own example, comparing two trips and then watching the fares.",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
      ],
      review: {
        intro:
          "OpenClaw’s guide shows how to connect the full version to WhatsApp or Telegram and set permissions for each conversation.",
        good: [
          "**You can ask from your phone.** One person used OpenClaw to post a daily itinerary in a WhatsApp group on a trip.",
          "**You can edit its memory.** One user keeps OpenClaw’s notes in files they can read, change and track over time.",
          "**Small chores can cost very little.** One person spent about $10 setting theirs up. It now runs their to-do lists and teaches them Chinese words for about 25 cents a week, on a low-cost model.",
        ],
        bad: [
          "**Model bills can add up quickly.** One person’s first try with a top model cost about $500. Set a spending limit first.",
          "**Check its permissions before you start.** OpenClaw’s guide says even “Ask me” lets it change files in its working folder.",
          "**Big jobs can fall apart.** One person who gave up says it struggled with real work and needed too much tinkering. Another says it got muddled about its own scheduled tasks.",
        ],
        quotes: [
          {
            kind: "good",
            text: 'It posted a daily itinerary for everyone in our WhatsApp group and handled all of the "busy work" I hate doing as the person who books the "friend group" trip.',
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47481432",
          },
          {
            kind: "good",
            text: "I used OpenClaw for a bespoke market research task once, it worked flawlessly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50376410",
          },
          {
            kind: "bad",
            text: "well, I still want to use it but the first day i tried openclaw + opus, it costs me ~$500...",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47606364",
          },
        ],
        questions: [
          {
            q: "Can you see what OpenClaw is costing you?",
            a: "Yes, roughly. It can show an estimated cost under each reply when it knows the model’s price. That’s a guide, not your bill. If you sign in with a plan you already pay for, you’ll usually see only how much text was used, counted in tokens.",
            sources: [
              [
                "OpenClaw on costs",
                "https://docs.openclaw.ai/reference/api-usage-costs",
              ],
            ],
          },
          {
            q: "Will OpenClaw run on a model on your own computer?",
            a: "Yes, with 8 GB of memory for the smallest one it suggests, and more for better ones. A model that answers a quick question can still fail a real task, so try one of your own chores before you rely on it.",
            sources: [
              [
                "OpenClaw on local models",
                "https://docs.openclaw.ai/gateway/local-models",
              ],
            ],
          },
          {
            q: "Can an update break your setup?",
            a: "It can, so make a backup first. OpenClaw has a command for that. If the new version won’t start, it puts the old one back by itself, but that doesn’t undo changes the update already made to your data.",
            sources: [
              [
                "OpenClaw on updating",
                "https://docs.openclaw.ai/install/updating",
              ],
            ],
          },
        ],
      },
    },
  },
};
