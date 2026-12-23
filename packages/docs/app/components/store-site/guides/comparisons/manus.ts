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
        note: "Manus’s own assistant runs in the cloud.",
        sources: ["https://manus.im/models", "https://docs.openclaw.ai/"],
      },
      {
        id: "schedules",
        name: "Run work on a schedule",
        values: ["verified", "partial"],
        note: "The free Manus plan allows two schedules. OpenClaw from its own site can run scheduled tasks. The Agent-Native version has schedules turned off.",
        sources: [
          "https://manus.im/docs/automations",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/openclaw.ts#L93-L95",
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
        values: ["verified", "partial"],
        note: "Manus takes requests from Telegram, Slack and email. OpenClaw from its own site can take requests from chat apps. The Agent-Native version of OpenClaw has chat apps turned off.",
        sources: [
          "https://manus.im/blog/manus-agents-telegram",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/openclaw.ts#L93-L95",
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
    "OpenClaw’s Features and Overall grades went from an A to a B because the edition Get installs has schedules and chat apps turned off. OpenClaw from its own site has both.\n\n**You lose the finished product more than the abilities.** Manus wraps research, slides, websites and hosting in one place. OpenClaw matches most of the underlying skills, and adds local models and a longer list of chat apps, but you put the pieces together.\n\n**The Agent-Native version of OpenClaw is simpler.** It runs when you ask, with schedules and chat apps turned off. For a report that arrives every morning, install OpenClaw from its own site on a computer that stays on.",
  feedback: [
    {
      name: "Manus",
      love: "Exploring ideas and making reports. One person used it for that “for months”.",
      miss: "A lower price. One person says it “ends up being expensive”.",
      quotes: [
        {
          text: "used it for months for exploring ideas, making reports",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48094286",
        },
        {
          text: "Of course Manus has a wrapper around this w some token system, but it ends up being expensive",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49260781",
        },
      ],
    },
    {
      name: "OpenClaw",
      love: "Small daily chores and a memory they own. One person uses it for to-do lists and Chinese vocabulary, and “now it uses about 25¢ per week”. Another keeps it on an old MacBook for weekly summaries, and likes that you “send one message from my phone and it does something probably productive”.",
      miss: "Reliability and restraint. One person who gave up on it and on Hermes, a similar agent, says “it seems to fall apart when you give it any real work”. Of a first day with an expensive model, another says “it costs me ~$500”.",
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
    "We removed the Development grade for Manus because its update list leaves out the years, so we couldn’t tell which releases counted.\n\nWe checked features and prices on each maker’s own pages and checked the Agent-Native version’s settings in its public code. The pictures of Manus and OpenClaw come from their makers.\n\nFeature score. Manus earned 11 of 12 points and OpenClaw earned 10. OpenClaw gets half credit for schedules and chat apps because the edition we offer turns both off.\n\nUser feedback. We used Hacker News reports for both assistants. Neither had the 40 reports needed for a grade.\n\nOpenClaw published a release in each of the last 12 full months.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse helped sort user reports. Their makers, Anthropic, OpenAI, Google and Meta, all offer AI assistants that compete with Manus and OpenClaw.",
};
