import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manus: GuideData = {
  slug: "manus",
  grid: {
    apps: ["Manus", "OpenClaw"],
    rows: [
      {
        id: "laptop-closed",
        name: "Keep working with your laptop closed",
        values: ["verified", "partial"],
        note: "OpenClaw stops when its computer sleeps. Run it on another machine that stays on.",
        sources: [
          "https://manus.im/en/blog/manus-cloud-computer",
          "https://docs.openclaw.ai/gateway/remote",
        ],
      },
      {
        id: "slides-websites",
        name: "Make slides and websites you can edit",
        values: ["verified", "partial"],
        note: "OpenClaw can write the files, but has no visual editor for them.",
        sources: [
          "https://manus.im/docs/features/slides",
          "https://docs.openclaw.ai/",
        ],
      },
      {
        id: "local-model",
        name: "Run on a model on your own computer",
        values: ["missing", "verified"],
        note: "Manus works on its own cloud service.",
        sources: ["https://manus.im/models", "https://docs.openclaw.ai/"],
      },
      {
        id: "schedules",
        name: "Run work on a schedule",
        values: ["verified", "verified"],
        note: "The free Manus plan allows two schedules. The OpenClaw edition in the Agent-Native Store has schedules turned off.",
        sources: [
          "https://manus.im/docs/automations",
          "https://docs.openclaw.ai/automation/cron-jobs",
        ],
      },
      {
        id: "research-many",
        name: "Research many items at once",
        values: ["verified", "verified"],
        note: "Both split a big job between helpers.",
        sources: [
          "https://manus.im/docs/features/wide-research",
          "https://docs.openclaw.ai/tools/subagents/operations",
        ],
      },
      {
        id: "signed-in-sites",
        name: "Use sites you’re signed in to",
        values: ["verified", "verified"],
        note: "Manus uses a browser extension and asks you to approve each session. OpenClaw can use your own Chrome in two ways, and only one of them asks first.",
        sources: [
          "https://manus.im/docs/features/browser-operator",
          "https://docs.openclaw.ai/tools/browser/profiles",
        ],
      },
      {
        id: "separate-browser",
        name: "Browse separately from your own browser",
        values: ["verified", "verified"],
        note: "Manus browses on its cloud computer. OpenClaw uses its own browser profile.",
        sources: [
          "https://manus.im/docs/features/cloud-browser",
          "https://docs.openclaw.ai/tools/browser",
        ],
      },
      {
        id: "local-files",
        name: "Work with files on your computer",
        values: ["verified", "verified"],
        note: "Manus needs its desktop app for this.",
        sources: [
          "https://manus.im/docs/features/desktop",
          "https://docs.openclaw.ai/",
        ],
      },
      {
        id: "chat-apps",
        name: "Take requests from chat apps",
        values: ["verified", "verified"],
        note: "Manus takes requests from Telegram, Slack and email. OpenClaw also works with WhatsApp, Discord, iMessage and more. The edition in the Agent-Native Store has chat apps turned off.",
        sources: [
          "https://manus.im/blog/manus-agents-telegram",
          "https://docs.openclaw.ai/",
        ],
      },
      {
        id: "other-models",
        name: "Use another company’s model",
        values: ["verified", "verified"],
        note: "In Manus, you add your own developer key, which is in beta.",
        sources: [
          "https://manus.im/blog/introducing-manus-flex",
          "https://docs.openclaw.ai/",
        ],
      },
      {
        id: "mcp",
        name: "Connect outside tools with MCP",
        values: ["verified", "verified"],
        note: "Both connect to MCP servers.",
        sources: [
          "https://manus.im/docs/integrations/custom-mcp",
          "https://docs.openclaw.ai/tools/mcp",
        ],
      },
      {
        id: "skills",
        name: "Reusable skills",
        values: ["verified", "verified"],
        note: "Both use the SKILL.md format. A skill that relies on a Manus tool needs editing.",
        sources: [
          "https://manus.im/docs/features/skills",
          "https://docs.openclaw.ai/tools/skills",
        ],
      },
    ],
  },
  gridIntro:
    "**You lose the finished product more than the abilities.** Manus wraps research, slides, websites and hosting in one place. OpenClaw matches most of the underlying skills, and adds local models and a longer list of chat apps, but you put the pieces together.\n\n**The version of OpenClaw in the Agent-Native Store is simpler.** It runs when you ask, with schedules and chat apps turned off. For a report that arrives every morning, install OpenClaw from its own site on a computer that stays on.",
  feedback: [
    {
      name: "Manus",
      love: "Finished work from a short request. One person “used it for months for exploring ideas, making reports”. Another says it helped them make “an American football game” and a children’s book.",
      miss: "Predictable costs. One person ran out of credits “after 12 of the 18 pages. But for those 12 pages, it kinda nailed it”. Another likes the videos it makes, “but the cost is ridiculous”. Costly credits are the most common complaint by a wide margin.",
      quotes: [
        {
          text: "used it for months for exploring ideas, making reports",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48094286",
        },
        {
          text: "an American football game",
          source: "App Store",
          href: "https://apps.apple.com/us/app/id6740909540?see-all=reviews",
        },
        {
          text: "after 12 of the 18 pages. But for those 12 pages, it kinda nailed it",
          source: "Bluesky",
          href: "https://bsky.app/profile/michielberk.com/post/3lmab3rcae22x",
        },
        {
          text: "but the cost is ridiculous",
          source: "App Store",
          href: "https://apps.apple.com/us/app/id6740909540?see-all=reviews",
        },
      ],
    },
    {
      name: "OpenClaw",
      love: "Small daily chores and a memory they own. One person uses it for to-do lists and Chinese vocabulary, and “now it uses about 25¢ per week”. Another keeps it on an old MacBook for weekly summaries, and likes that you “send one message from my phone and it does something probably productive”.",
      miss: "Reliability and restraint. Bugs come up most. Running costs and never finding an everyday use follow. One person who gave up on it says “it seems to fall apart when you give it any real work”. Of a first day with an expensive model, another says “it costs me ~$500”. A third gave it $100 for marketing, and within minutes it had spent the lot on fake followers.",
      quotes: [
        {
          text: "now it uses about 25¢ per week",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50891691",
        },
        {
          text: "send one message from my phone and it does something probably productive",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49516474",
        },
        {
          text: "it seems to fall apart when you give it any real work",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50367571",
        },
        {
          text: "it costs me ~$500",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47606364",
        },
      ],
    },
  ],
  questions: [
    [
      "Is OpenClaw really free?",
      "The app is. A hosted model costs money by use, or you can run a model on your own computer for nothing.",
      "OpenClaw’s documentation",
      "https://docs.openclaw.ai/",
    ],
    [
      "Is it safe to give OpenClaw my email?",
      "Be careful. A web page or message can contain instructions meant to trick an AI. Start with a separate account that holds nothing important, and don’t give it a way to pay.",
      "OpenClaw security",
      "https://docs.openclaw.ai/gateway/security",
    ],
    [
      "Can OpenClaw work while my laptop is asleep?",
      "Not on that laptop. Run it on a computer or server that stays on.",
      "Running OpenClaw on another machine",
      "https://docs.openclaw.ai/gateway/remote",
    ],
    [
      "Does it use my own Chrome logins?",
      "Only if you choose that. By default it uses its own separate browser. If you connect your own Chrome through the extension, it won’t ask each time.",
      "OpenClaw browser profiles",
      "https://docs.openclaw.ai/tools/browser/profiles",
    ],
    [
      "Is Manus still owned by Meta?",
      "No. Manus confirmed on September 1, 2026 that it’s an independent company again.",
      "Manus’s announcement",
      "https://manus.im/blog/manus-resumes-independent-operations",
    ],
    [
      "Can you bring your work?",
      "Finished files, yes. Download your reports, slides and source notes from Manus and put them in the folder OpenClaw uses. **Skills are the easiest thing to move**, because both use the same SKILL.md format, though a skill that relies on a Manus tool will need editing. Schedules, connected accounts and past tasks have to be set up again.",
      "Skills in OpenClaw",
      "https://docs.openclaw.ai/tools/skills",
    ],
  ],
  takeaway:
    "**Switch to OpenClaw** if you’re comfortable setting up software, want small recurring chores done cheaply, or need the model and files to stay on your own machine.\n\n**Stay with Manus** if you want polished reports, slides or websites with no setup, or work that carries on after you close your laptop.\n\nIf your main problem is running out of credits, try the same job in OpenClaw with a low-cost model before you cancel.",
  method:
    "Versions. OpenClaw 2026.12.17 and Manus Studio 2.1.13, December 2026. Features and prices come from each product’s own pages, read December 22, 2026. The pictures of Manus are its maker’s own, and so are the OpenClaw chats about invoices and a family trip. The other OpenClaw pictures are ours. We didn’t use a Manus account, so nothing about Manus comes from our own testing.\n\nFeature score. One point for supported, half for partial, none for missing, across 12 rows. Each scores 11. The Agent-Native version of OpenClaw would score 9, because it has no schedules or chat apps.\n\nCompatibility. Doesn’t apply, because neither app has a file format of its own. What you can take with you is described above.\n\nUser feedback. OpenClaw’s grade comes from Hacker News, with each person counted once. A positive report is worth one point and a mixed one half. No single source had the 40 reports a grade needs for Manus. Its App Store reviews cover the phone and tablet app. An earlier version of this page also counted 17 Trustpilot reviews of Manus, all negative. We left them out because Trustpilot blocked us from checking them.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. OpenClaw had releases in 12 of 12 months. Manus did too, counting dated product launches on its blog and versions in the App Store.",
};
