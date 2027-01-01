import { openclawSkills } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manusAlternatives: AlternativesGuide = {
  slug: "manus",
  lead: "Manus can hand you a finished slide deck. What changes when **you run the agent yourself**?",
  quickTake:
    "**Manus** for hosted, presentable slides with no setup.\n**Hermes Agent** if you will run schedules and chat apps yourself.\n**OpenClaw** for local files and memory you can edit yourself.",
  overview:
    "Manus is the hosted option: it works in a cloud browser, you can watch or take over, and you can edit its slides before you download them. Hermes Agent and OpenClaw run on a computer you choose. Scheduled tasks and chat app connections aren’t available in the OpenClaw version you get in Agent-Native.\n\nWhat differs day to day is who keeps the machine running, who pays for the model, and how much setup you take on yourself.",
  original: {
    intro:
      "Manus runs research jobs on a cloud computer, so **tasks keep going after you close your laptop**.",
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
        "**Manus is the easiest of the three for research that ends in slides or a website**, but its credits can run out faster than you expect.",
      good: [
        "**You can edit the numbers behind a chart.** Manus says the PowerPoint mode it introduced in beta keeps chart data in the slide deck.",
        "**You can step in when it gets stuck.** Manus says you can take over its browser if a site asks for a code or a human check.",
        "**A small charity built its own website.** Someone who helps the charity says the site it made with Manus saves time on day-to-day work.",
      ],
      bad: [
        "**Even small jobs can burn credits slowly.** One person found that simple tasks took too long and used too many credits.",
        "**Some cited sources can look made up.** One person said Manus got some references right, while others appeared invented.",
        "**Hosted work isn’t permanent.** When Manus split from Meta in 2026, it told some users to back up their work and restore it to keep it.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "use asciinema to record it. It's perfect",
          text: "I ask Manus to write a script to demo my CLI tool and use asciinema to record it. It's perfect",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45302092",
        },
        {
          kind: "bad",
          emphasis: "but it ends up being expensive",
          text: "Of course Manus has a wrapper around this w some token system, but it ends up being expensive",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49260781",
        },
      ],
      link: ["Visit Manus", "https://manus.im/"],
      questions: [
        {
          q: "How fair is Manus’s credit system?",
          a: "**Fair for outages, not for disappointing results.** If a task fails because of a technical fault at Manus, it returns all the credits. A result you simply don’t like isn’t covered by that promise.",
          sources: [
            ["Manus on credits", "https://help.manus.im/en/articles/11711097"],
          ],
        },
        {
          q: "Can you edit slides made by Manus in PowerPoint?",
          a: "**Manus says yes, in its PowerPoint mode.** Decks made that way keep the data behind charts so edits update the chart, though Manus introduced this mode in beta.",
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
        "Hermes Agent is an open-source assistant you run yourself, and its makers say it **runs local models with no account or paid key**.",
      slides: [
        {
          src: "/store-preview/guides/manus/hermes-agent-suppliers.webp",
          alt: "Hermes Agent with a request to compare three bakery suppliers on the left and the finished summary with a table on the right",
          width: 1920,
          height: 959,
        },
        {
          src: "/store-preview/guides/manus/hermes-agent-routine.webp",
          alt: "A Hermes Agent routine called Monday supplier check, set for every Monday at 8:00 AM and not run yet",
          caption:
            "Hermes Agent is set to check suppliers every Monday at 8 a.m.",
          width: 1920,
          height: 1012,
        },
      ],
      review: {
        intro:
          "**Hermes Agent covers more of Manus’s jobs than OpenClaw does, with schedules and chat apps included**, but you supply the machine and the model.",
        good: [
          "**You can run a model on your own computer.** Its makers say Hermes Agent can run open models entirely on your machine, with no account to open and no key to pay for. You can also switch to a hosted provider whenever you want.",
          "**You can ask from chat apps, on a schedule.** Its makers say you can chat with Hermes Agent from Telegram, Discord, Slack, WhatsApp, Signal or email, and schedule tasks to run automatically and deliver results back to those chats.",
          "**You can hand a big job to helpers.** Its makers say Hermes Agent can start separate helper agents for parallel work, each working on its own, and bring back one summary.",
        ],
        bad: [
          "**There is no visual slide editor like Manus’s.** Its makers’ slides skill produces a PowerPoint file on disk for you to deliver, rather than editing slides on screen in the app. You finish the deck in PowerPoint.",
          "**Helpers can add to your bill.** On a pay-as-you-go model, scheduled runs and each helper’s work count toward your usage. A model running on your computer has no per-request fee.",
          "**A sleeping laptop stops it, schedules included.** A job set for 8:00 only runs if the computer is awake at 8:00. Put Hermes Agent on a machine that stays on if timed work matters.",
        ],
        questions: [
          {
            q: "Can you bring an OpenClaw setup to Hermes Agent?",
            a: "**Yes, its makers say.** Hermes Agent can import an OpenClaw setup with a preview first, covering instructions, rules, connections to outside tools, skills and memories. Keys and bot tokens only come over if you choose that option.",
            sources: [
              [
                "Hermes Agent on importing other agents",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/import-from-other-agents.md",
              ],
            ],
          },
          {
            q: "What does Hermes Agent really cost?",
            a: "**The app is free, so the bill comes from the model.** You can run a model on your own computer for nothing after the download, with no account. Hosted models usually charge by use, and long jobs, scheduled runs and helper agents all add to that. Its makers also offer an optional subscription that bundles several providers, or you can bring your own keys.",
            sources: [
              [
                "Hermes Agent on models and providers",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/README.md",
              ],
            ],
          },
          {
            q: "Can it use sites you are signed in to?",
            a: "**Yes, if you opt in.** Its makers say it can use a managed copy of your everyday browser profile, logins included, or attach to your own running browser. By default it launches its own separate Chromium instead.",
            sources: [
              [
                "Hermes Agent on browser automation",
                "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/browser.md",
              ],
            ],
          },
        ],
      },
    },
    openclaw: {
      intro:
        "OpenClaw is an open-source assistant you run yourself. **You can read and edit its memory files.** Its own download also supports scheduled tasks.",
      slides: [
        {
          src: "/store-preview/guides/manus/openclaw-schedule.webp",
          alt: "OpenClaw automation for weekly telescope news, active on a Monday morning schedule to a chat, with no activity yet",
          width: 2880,
          height: 860,
        },
        {
          src: "/store-preview/guides/manus/openclaw-chat.webp",
          alt: "OpenClaw with a chat about overdue invoices on the left and a dashboard with a chart and customer list on the right",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
        {
          src: "/store-preview/guides/manus/openclaw-trip.webp",
          alt: "OpenClaw chat with a table comparing the cost of Victoria and Vancouver and a later alert that fares dropped",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
      ],
      review: {
        clip: openclawSkills,
        intro:
          "OpenClaw can handle small recurring chores cheaply if you’re willing to tinker, though **the version you install here leaves out its chat apps and schedules**.",
        good: [
          "**You can ask from your phone.** One person used OpenClaw to post a daily itinerary in a WhatsApp group on a trip.",
          "**You can edit its memory.** One user keeps OpenClaw’s notes in files they can read, change and track over time.",
          "**Small chores can cost very little.** One person spent about $10 setting theirs up. It now runs their to-do lists and teaches them Chinese words for about 25 cents a week, on a low-cost model.",
        ],
        bad: [
          "**Model bills can add up quickly.** One person’s first day with a top hosted model cost about $500.",
          "**“Ask me” still allows working-folder edits.** OpenClaw documents that even in “Ask me” mode, it can modify files inside its working folder.",
          "**Big jobs can fall apart.** One person who gave up says it struggled with real work and needed too much tinkering; another says it got muddled about its own scheduled tasks.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "posted a daily itinerary for everyone",
            text: 'It posted a daily itinerary for everyone in our WhatsApp group and handled all of the "busy work" I hate doing as the person who books the "friend group" trip.',
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47481432",
          },
          {
            kind: "good",
            emphasis: "it worked flawlessly",
            text: "I used OpenClaw for a bespoke market research task once, it worked flawlessly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50376410",
          },
          {
            kind: "good",
            emphasis: "I have been pretty happy about it",
            text: "I have been using OpenClaw bot for about a month now, and I have been pretty happy about it.",
            source: "Bluesky, March 2026",
            url: "https://bsky.app/profile/shayonpal.com/post/3mgnnyfl24s2z",
          },
          {
            kind: "bad",
            emphasis: "the fight against the model is exhausting",
            text: "Sometimes the fight against the model is exhausting in openclaw. The main model you choose is a balance of intelligence and cost. Which is a good balance most of the time, till it is not.",
            source: "Bluesky, March 2026",
            url: "https://bsky.app/profile/sandipb.net/post/3mgoizo6nrm2z",
          },
          {
            kind: "bad",
            emphasis: "it costs me ~$500",
            text: "well, I still want to use it but the first day i tried openclaw + opus, it costs me ~$500...",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47606364",
          },
        ],
        questions: [
          {
            q: "Can you keep track of what OpenClaw costs?",
            a: "**Roughly.** It can show an estimated cost under each reply when it knows the model’s price, a guide rather than your bill; on a plan you already pay for, you’ll usually see only tokens used.",
            sources: [
              [
                "OpenClaw on costs",
                "https://docs.openclaw.ai/reference/api-usage-costs",
              ],
            ],
          },
          {
            q: "Will OpenClaw run on a model on your own computer?",
            a: "**Yes, though small models can fail real tasks.** OpenClaw says the smallest model it suggests needs 8 GB of memory, and stronger ones need more.",
            sources: [
              [
                "OpenClaw on local models",
                "https://docs.openclaw.ai/gateway/local-models",
              ],
            ],
          },
          {
            q: "Can an update break your setup?",
            a: "**Yes, and automatic rollback doesn’t undo data changes.** OpenClaw includes a backup command and restores the old version if a new one won’t start, but data changes stay.",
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
        "Files don’t sync between cloud and local assistants, and **self-run assistants only work on a schedule while their machine stays on**.",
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
            "Keys and bot tokens only come over if you choose. **Schedules and chat jobs stop when the host sleeps**.",
          ],
        },
        {
          app: "OpenClaw",
          cells: [
            "Its own setup",
            { status: "partial", text: "Only on a machine that stays on" },
            "The full version connects to chat apps and schedules; **the Agent-Native version leaves those out**.",
          ],
        },
      ],
      caption:
        "These assistants work on tasks, so there’s no shared project file to edit and send back.",
    },
    body: "**Only files and open-format skills carry over; schedules and connected accounts have to be rebuilt.** On hosted models, recurring runs add to your provider bill, while a local model avoids per-request fees.",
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
