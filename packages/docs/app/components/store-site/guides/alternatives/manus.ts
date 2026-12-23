import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manusAlternatives: AlternativesGuide = {
  slug: "manus",
  lead: "Manus takes a job, such as researching fifty suppliers, and comes back with a finished report while you do something else. OpenClaw can take on the same kind of job on your own computer, with the AI model you choose. The app is free, but you become the person who sets it up and keeps an eye on it.",
  overview:
    "**Manus shows you the finished work beside the files it made.** With the full version of OpenClaw, you can ask for something in a WhatsApp conversation and get the answer there. The version in the Agent-Native Store leaves chat apps out.",
  original: {
    intro:
      "Manus is a hosted assistant that plans a job, works through it on its own cloud computer, and hands back something finished.",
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
        "Ask Manus for a market report or a pitch deck and it goes off to its own computer in the cloud. You can watch it open websites and build the thing, or leave and come back to something finished. It feels closer to hiring help than to chatting.",
      good: [
        "**You get a file, not advice.** Choose PowerPoint mode for your slides and you get a real PowerPoint file, with charts you can click into and edit.",
        "**You can step in when it gets stuck.** If a website asks for a code or wants proof you’re human, Manus hands you its browser, then carries on.",
        "**You don’t need to know how to code.** One reviewer, aged 70, says they built the system their company runs on in a couple of months.",
      ],
      bad: [
        "**One request can eat a month’s credits.** Someone on a plan with 4,000 a month says a single change to their website used about 3,900.",
        "**It doesn’t always listen.** One person says it kept misreading clear instructions, so they had to repeat the same task over and over. Another spent £500 and still didn’t get a website.",
        "**It’s been a bumpy year.** Manus split from Meta in 2026, and some people had to back up their work and restore it to keep it.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I ask Manus to write a script to demo my CLI tool and use asciinema to record it. It's perfect",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45302092",
        },
        {
          kind: "good",
          text: "I did an entire comprehensive analysis, website analysis, growth strategy, and enhancement plan for a non-profit in minutes.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/yaro360.bsky.social/post/3lltzrwv7fs24",
        },
        {
          kind: "bad",
          text: "12,000 credits later, and 1.5 hours later, I had to stop it from spiraling into development madness.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/humanconsequences.com/post/3mnhzuf3bts2z",
        },
        {
          kind: "bad",
          text: "I didn't get any notification that I was about to run out of monthly credits--which I did in exactly 48 minutes.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/dirtydevotee.bsky.social/post/3lmb7mdo66s2w",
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
        "OpenClaw is an open-source assistant that runs on your own computer or server and answers you in the chat apps you already use.",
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
        {
          src: "/store-preview/guides/manus/openclaw-schedule.webp",
          alt: "OpenClaw Automations page with a request called Weekly telescope news set to run each Monday",
          caption: "OpenClaw keeps a weekly request ready to run.",
          width: 2880,
          height: 860,
        },
        {
          src: "/store-preview/guides/manus/openclaw-access.webp",
          alt: "OpenClaw permission menu with Read only, Ask me, Auto-review and Full access, which is marked as the default",
          caption:
            "OpenClaw starts on Full access. You can choose a stricter setting for each conversation.",
          width: 1584,
          height: 778,
        },
        {
          src: "/store-preview/guides/manus/openclaw-skills.webp",
          alt: "OpenClaw Skills page with search, categories and a list of installed add-ons on the left",
          caption: "OpenClaw lists its installed skills and more you can add.",
        },
      ],
      review: {
        intro:
          "OpenClaw is the assistant you text. Set it up on a spare computer, connect it to WhatsApp or Telegram, and ask it to remember a birthday or check a website every Monday. Getting there takes some setup and some care, because it runs on your machine, with your files.",
        good: [
          "**It lives where you already talk.** Send a message from your phone, and the computer at home does the work.",
          "**What it knows about you is yours.** Its memory is a set of files you can open and edit, and they come along if you change models.",
          "**Small chores can cost very little.** One person spent about $10 setting theirs up. It now runs their to-do lists and teaches them Chinese words for about 25 cents a week, on a low-cost model.",
        ],
        bad: [
          "**A careless first day can be expensive.** One person’s first try with a top model cost about $500. Set a spending limit first.",
          "**It begins with the run of your computer.** Until you choose “Ask me” or something stricter, it can use your files and run commands without checking.",
          "**Big jobs can fall apart.** One person gave up because it couldn’t handle real work. Another says it got muddled about its own scheduled tasks.",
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
          {
            kind: "bad",
            text: "Every update is a pain in the ass, and I was spending more time troubleshooting it than actually using or enjoying it.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/labb.run/post/3mua5bi5jss2z",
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
