import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manusAlternatives: AlternativesGuide = {
  slug: "manus",
  credits: [
    {
      text: "Hermes Agent pictures: The suppliers are made up, and a file in the folder described the summary we wanted. We made up this routine and never ran it.",
    },
    {
      text: "OpenClaw pictures: This is OpenClaw’s own example.",
    },
  ],
  lead: "Manus says it can keep working on a research job in the cloud while your laptop is closed. **Hermes Agent** and **OpenClaw** run on a computer you choose, so you decide which machine stays on.",
  overview:
    "Manus is the hosted option: it works in a cloud browser, you can watch or take over, and you can edit its slides before you download them. Hermes Agent and OpenClaw run on a computer you choose, so anything they do on a schedule only happens while that machine is on. What differs day to day is who keeps the machine running, who pays for the model, and how much setup you take on yourself.",
  original: {
    intro:
      "Manus is a hosted assistant. Its guide shows it planning a job and working through it on a cloud computer.",
    slides: [
      {
        src: "/store-preview/guides/manus/manus-result.webp",
        alt: "Manus with a list of finished files on the left and a video of two people in a garden on the right",
        source: "https://manus.im/docs/features/video-editor",
        width: 2048,
        height: 1555,
      },
      {
        src: "/store-preview/guides/manus/manus-models.webp",
        alt: "The Manus model menu with four choices, beside a list of outside model providers you can connect",
        source: "https://manus.im/blog/introducing-manus-flex",
        width: 2060,
        height: 1240,
      },
      {
        src: "/store-preview/guides/manus/manus-schedule.webp",
        alt: "Manus automation screen with choices for a schedule, a triggered task and an advanced automation",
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
    "hermes-agent": {
      intro:
        "Hermes Agent is an open-source assistant you run yourself. Its makers say it can run a model on your own computer, with no account and no paid key to arrange first.",
      slides: [
        {
          src: "/store-preview/guides/manus/hermes-agent-suppliers.webp",
          alt: "Hermes Agent with a request to compare three bakery suppliers on the left and the finished summary with a table on the right",
          caption:
            "The suppliers are made up, and a file in the folder described the summary we wanted.",
          width: 1920,
          height: 959,
        },
        {
          src: "/store-preview/guides/manus/hermes-agent-routine.webp",
          alt: "A Hermes Agent routine called Monday supplier check, set for every Monday at 8:00 AM and not run yet",
          caption: "We made up this routine and never ran it.",
          width: 1920,
          height: 1012,
        },
      ],
      review: {
        intro:
          "Hermes Agent’s guide shows how to connect it to chat apps and put work on a schedule. It can also use a managed copy of your real browser profile, logins included, if you opt in. On the computer where it runs, it can run commands and edit files.",
        good: [
          "**You can run a model on your own computer.** Its makers say Hermes Agent can run open models entirely on your machine, with no account to open and no key to pay for. You can also switch to a hosted provider whenever you want.",
          "**You can ask from chat apps, on a schedule.** Its makers say you can chat with Hermes Agent from Telegram, Discord, Slack, WhatsApp, Signal or email, and schedule tasks to run automatically and deliver results back to those chats.",
          "**You can hand a big job to helpers.** Its makers say Hermes Agent can start separate helper agents for parallel work, each working on its own, and bring back one summary.",
        ],
        bad: [
          "**There is no visual slide editor like Manus’s.** Its makers’ slides skill produces a PowerPoint file on disk for you to deliver, rather than editing slides on screen in the app. You finish the deck in PowerPoint.",
          "**Paid models charge by use.** Its makers say you need at least one model provider configured. A paid one charges for each job, including scheduled runs and helper agents, so a long job can cost a lot. A model on your own computer costs nothing after the download.",
          "**A sleeping laptop stops it, schedules included.** A job set for 8:00 only runs if the computer is awake at 8:00. Put Hermes Agent on a machine that stays on if timed work matters.",
        ],
        questions: [
          {
            q: "Can you bring an OpenClaw setup to Hermes Agent?",
            a: "Yes, if you already use OpenClaw. Its makers say Hermes Agent can import an OpenClaw setup with a preview first, covering instructions, rules, connections to outside tools, skills and memories. Keys and bot tokens only come over if you choose that option.",
            sources: [
              [
                "Hermes Agent on importing other agents",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/import-from-other-agents.md",
              ],
            ],
          },
          {
            q: "Does Hermes Agent cost money?",
            a: "The app is open source and free, and you can run a model on your own computer for nothing after the download, with no account. Hosted models usually cost money by use. Long jobs, scheduled runs and helper agents all use the model too, so start with a small job on a cheap or local model and check the provider’s bill before you schedule anything. Its makers also offer one subscription that bundles several providers; it is optional, and you can bring your own keys instead.",
            sources: [
              [
                "Hermes Agent on models and providers",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/README.md",
              ],
            ],
          },
          {
            q: "Can it use sites you are signed in to?",
            a: "Yes, if you opt in. Its makers say it can use a managed copy of your everyday browser profile, logins included, or attach to your own running browser. By default it launches its own separate Chromium instead.",
            sources: [
              [
                "Hermes Agent on browser automation",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/browser.md",
              ],
            ],
          },
          {
            q: "Will work carry on while your laptop is closed?",
            a: "Not on that laptop. Its makers say it runs on a laptop or a server, and you can pick the conversation up from your phone. For work to carry on, run it on a computer or server that stays on.",
            sources: [
              [
                "Hermes Agent on where it runs",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/README.md",
              ],
            ],
          },
        ],
      },
    },
    openclaw: {
      intro:
        "OpenClaw is an open-source assistant you run yourself. Its documentation lists WhatsApp among the chat apps supported by the full version.",
      slides: [
        {
          src: "/store-preview/guides/manus/openclaw-chat.webp",
          alt: "OpenClaw with a chat about overdue invoices on the left and a dashboard with a chart and customer list on the right",
          caption: "This is OpenClaw’s own example.",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
        {
          src: "/store-preview/guides/manus/openclaw-trip.webp",
          alt: "OpenClaw chat with a table comparing the cost of Victoria and Vancouver and a later alert that fares dropped",
          caption: "This is OpenClaw’s own example.",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
      ],
      review: {
        intro:
          "OpenClaw’s guide shows how to connect the full version to WhatsApp or Telegram and set permissions for each conversation. The Agent-Native version of OpenClaw leaves out schedules and chat apps, so the phone and recurring-work points below describe the full version you would run yourself.",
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
  compatibility: {
    heading: "Can you bring your setup and slides with you?",
    table: {
      takeaway:
        "Keep your own copies, and put self-run assistants on a machine that stays on.",
      columns: [
        "OpenClaw setup",
        "Runs while your laptop is closed",
        "What to expect",
      ],
      rows: [
        {
          app: "Hermes Agent",
          cells: [
            { status: "partial", text: "Imports with a preview (makers say)" },
            { status: "partial", text: "Only on a machine that stays on" },
            "Keys and bot tokens only come over if you choose. Schedules and chat jobs stop when the host sleeps.",
          ],
        },
        {
          app: "OpenClaw",
          cells: [
            "Its own setup",
            { status: "partial", text: "Only on a machine that stays on" },
            "The full version connects to chat apps and schedules; the Agent-Native version leaves those out.",
          ],
        },
      ],
      caption:
        "These assistants work on tasks, so there’s no shared project file to edit and send back. Manus says slides made in PowerPoint mode keep their chart data. It called that mode a beta, so check the file before you present.",
    },
    body: "**Start with a small job on a cheap or local model** and check the provider’s bill before you schedule anything.",
    evidence: {
      label: "Hermes Agent on importing other agents",
      href: "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/import-from-other-agents.md",
    },
  },
  outside: [
    {
      id: "hermes-agent",
      name: "Hermes Agent",
      icon: "hermes-agent.png",
      href: "https://hermesagent.com/",
      action: "Visit Hermes Agent",
    },
  ],
};
