import {
  hermesDesktopTrial,
  hermesTrial,
  manusTrial,
} from "../manus-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manus: GuideData = {
  slug: "manus",
  trial: manusTrial,
  additionalTrials: [hermesDesktopTrial, hermesTrial],
  grid: {
    apps: ["Manus", "OpenClaw", "Hermes Agent"],
    rows: [
      {
        id: "research-many",
        name: "Research many items at once",
        values: ["verified", "verified", "verified"],
        note: "All three split a big job between helpers.",
        sources: [
          "https://manus.im/docs/features/wide-research",
          "https://docs.openclaw.ai/tools/subagents/operations",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/delegation.md",
        ],
      },
      {
        id: "local-files",
        name: "Work with files on your computer",
        values: ["verified", "verified", "verified"],
        note: "Manus needs its desktop app for this. Hermes Agent can act on the computer where its desktop app is open.",
        sources: [
          "https://manus.im/docs/features/desktop",
          "https://docs.openclaw.ai/",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/execution-on-this-computer.md",
        ],
      },
      {
        id: "signed-in-sites",
        name: "Use sites you’re signed in to",
        values: ["verified", "verified", "verified"],
        note: "Manus uses a browser extension and asks you to approve each session. OpenClaw can use your own Chrome in two ways, and only one of them asks first. Hermes Agent can use a managed copy of your real profile, logins included, only if you opt in.",
        sources: [
          "https://manus.im/docs/features/browser-operator",
          "https://docs.openclaw.ai/tools/browser/profiles",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/browser.md",
        ],
      },
      {
        id: "slides-websites",
        name: "Make slides and websites you can edit",
        values: ["verified", "partial", "partial"],
        note: "OpenClaw and Hermes Agent can write the files, but neither has a visual editor for them.",
        sources: [
          "https://manus.im/docs/features/slides",
          "https://docs.openclaw.ai/",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/skills/bundled/productivity/productivity-microsoft-office.md",
        ],
      },
      {
        id: "schedules",
        name: "Run work on a schedule",
        values: ["verified", "partial", "verified"],
        note: "The free Manus plan allows two schedules. OpenClaw from its own site can run scheduled tasks. The Agent-Native version has schedules turned off. Hermes Agent schedules work automatically, at times you set.",
        sources: [
          "https://manus.im/docs/automations",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/openclaw.ts#L93-L95",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/cron.md",
        ],
      },
      {
        id: "chat-apps",
        name: "Take requests from chat apps",
        values: ["verified", "partial", "verified"],
        note: "Manus takes requests from Telegram, Slack and email. OpenClaw from its own site can take requests from chat apps. The Agent-Native version of OpenClaw has chat apps turned off. Hermes Agent takes requests from Telegram, Discord, Slack, WhatsApp, Signal and email.",
        sources: [
          "https://manus.im/blog/manus-agents-telegram",
          "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/openclaw.ts#L93-L95",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/messaging/index.md",
        ],
      },
      {
        id: "laptop-closed",
        name: "Keep working with your laptop closed",
        values: ["verified", "partial", "partial"],
        note: "OpenClaw and Hermes Agent need a machine that stays on. Run either on a server or another computer.",
        sources: [
          "https://manus.im/en/blog/manus-cloud-computer",
          "https://docs.openclaw.ai/gateway/remote",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/README.md",
        ],
      },
      {
        id: "separate-browser",
        name: "Browse separately from your own browser",
        values: ["verified", "verified", "verified"],
        note: "Manus browses on its cloud computer. OpenClaw uses its own browser profile. Hermes Agent launches its own Chromium by default.",
        sources: [
          "https://manus.im/docs/features/cloud-browser",
          "https://docs.openclaw.ai/tools/browser",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/browser.md",
        ],
      },
      {
        id: "skills",
        name: "Reusable skills",
        values: ["verified", "verified", "verified"],
        note: "Manus and OpenClaw save skills in the same open format, and Hermes Agent follows the same open skills standard. A skill that relies on a Manus tool needs editing.",
        sources: [
          "https://manus.im/docs/features/skills",
          "https://docs.openclaw.ai/tools/skills",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/skills.md",
        ],
      },
      {
        id: "mcp",
        name: "Connect outside tools",
        values: ["verified", "verified", "verified"],
        note: "All three can connect to outside tools through MCP, a shared standard for doing so.",
        sources: [
          "https://manus.im/docs/integrations/custom-mcp",
          "https://docs.openclaw.ai/tools/mcp",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/features/mcp.md",
        ],
      },
      {
        id: "other-models",
        name: "Use another company’s model",
        values: ["verified", "verified", "verified"],
        note: "In Manus, you add your own developer key, which is in beta. In Hermes Agent, you switch models and providers with one command.",
        sources: [
          "https://manus.im/blog/introducing-manus-flex",
          "https://docs.openclaw.ai/",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/README.md",
        ],
      },
      {
        id: "local-model",
        name: "Run on a model on your own computer",
        values: ["missing", "verified", "verified"],
        note: "Manus can work on local files, but it plans tasks in the cloud. Manus Flex lets you choose a supported provider, not a model running on your computer.",
        sources: [
          "https://manus.im/docs/models/manus-flex",
          "https://docs.openclaw.ai/",
          "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/local-models.md",
        ],
      },
    ],
  },
  gridIntro:
    "Manus can research a topic, turn the results into slides or a website and host the finished work. OpenClaw and Hermes Agent can write the files, but you finish the layout in another editor. Both can use a model on your own computer.\n\n**For a report in your chat every morning**, you need a computer that stays on and either Hermes Agent from its makers or the full version of OpenClaw. The OpenClaw edition installed by Agent-Native runs on request and leaves out schedules and chat apps.",
  feedback: [
    {
      name: "Manus",
      love: "**Exploring ideas and making reports.** One person used it for that “for months”.",
      miss: "**A lower price.** One person says it “ends up being expensive”.",
      quotes: [
        {
          text: "used it for months for exploring ideas, making reports",
          emphasis: "used it for months for exploring ideas",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48094286",
        },
        {
          text: "Of course Manus has a wrapper around this w some token system, but it ends up being expensive",
          emphasis: "but it ends up being expensive",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49260781",
        },
      ],
    },
    {
      name: "OpenClaw",
      love: "**Small daily chores and a memory they own.** One person uses it for to-do lists and Chinese vocabulary, and “now it uses about 25¢ per week”.\n\nAnother keeps it on an old MacBook for weekly summaries, and likes that you “send one message from my phone and it does something probably productive”.",
      miss: "**Reliability and restraint.** One person who gave up on it and on Hermes, a similar agent, says “it seems to fall apart when you give it any real work”.\n\nOf a first day with an expensive model, another says “it costs me ~$500”.",
      quotes: [
        {
          text: "now it uses about 25¢ per week",
          emphasis: "now it uses about 25¢ per week",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50891691",
        },
        {
          text: "send one message from my phone and it does something probably productive",
          emphasis: "it does something probably productive",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49516474",
        },
        {
          text: "it seems to fall apart when you give it any real work",
          emphasis: "it seems to fall apart",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50367571",
        },
        {
          text: "it costs me ~$500",
          emphasis: "it costs me ~$500",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47606364",
        },
        {
          text: "Sometimes the fight against the model is exhausting in openclaw. The main model you choose is a balance of intelligence and cost. Which is a good balance most of the time, till it is not.",
          emphasis: "the fight against the model is exhausting",
          source: "Bluesky, March 2026",
          href: "https://bsky.app/profile/sandipb.net/post/3mgoizo6nrm2z",
        },
      ],
    },
  ],
  questions: [
    [
      "Is OpenClaw really free?",
      "**The app is free.** A hosted model can charge by usage, while running a model on your own computer avoids that bill.",
      "OpenClaw’s documentation",
      "https://docs.openclaw.ai/",
    ],
    [
      "Is it safe to give OpenClaw my email?",
      "**It carries real risk.** A web page or email can contain hidden instructions meant to trick an AI into acting on your inbox or connected accounts, and OpenClaw’s security docs warn against giving it access to sensitive accounts or payment methods.",
      "OpenClaw security",
      "https://docs.openclaw.ai/gateway/security",
    ],
    [
      "Is it safe to give Hermes Agent access to my computer?",
      "**Only with command approvals on and limited folder access.** Hermes Agent can run commands and edit files, and a web page or message could trick it into unintended actions.",
      "Hermes Agent on security",
      "https://github.com/NousResearch/hermes-agent/blob/ce69b19d5a112c46094d329e214268646cb4cf3d/apps/docs/content/en/user-guide/security.md",
    ],
    [
      "Can OpenClaw work while my laptop is asleep?",
      "**Not on that laptop.** Run it on a computer or server that stays on.",
      "Running OpenClaw on another machine",
      "https://docs.openclaw.ai/gateway/remote",
    ],
    [
      "Does OpenClaw use my own Chrome logins?",
      "**Only if you choose that.** By default it uses its own separate browser. If you connect your own Chrome through the extension, it won’t ask each time.",
      "OpenClaw browser profiles",
      "https://docs.openclaw.ai/tools/browser/profiles",
    ],
    [
      "Is Manus still owned by Meta?",
      "**No.** Manus confirmed on September 1, 2026 that it’s an independent company again.",
      "Manus’s announcement",
      "https://manus.im/blog/manus-resumes-independent-operations",
    ],
    [
      "Can you bring your work?",
      "Finished files, yes. Download your reports, slides and source notes from Manus and put them in the folder the new assistant uses. **Skills are the easiest thing to move**, because Manus, OpenClaw and Hermes Agent all follow the same open skills format, though a skill that relies on a Manus tool will need editing. Schedules, connected accounts and past tasks have to be set up again.",
      "Skills in OpenClaw",
      "https://docs.openclaw.ai/tools/skills",
    ],
  ],
  takeaway:
    "**Switch to Hermes Agent first** if you want to install it yourself and have schedules and chat apps included from the start, a model on your own computer, or a way to import an existing OpenClaw setup.\n\n**Switch to OpenClaw** if you’re comfortable setting up software, want small recurring chores done cheaply, or need the model and files to stay on your own machine. The Agent-Native version we offer is simpler, with schedules and chat apps turned off.\n\n**Stay with Manus** if you want polished reports, slides or websites with no setup, or work that carries on after you close your laptop.\n\n**Both self-run options avoid Manus’s credit system**, letting you pay a model provider directly or run an open model locally with no per-request fee.",
  method:
    "Manus’s blog and Homebrew show updates in at least 11 of the 12 months. We couldn’t confirm that January’s update reached everyone.\n\nWe checked features and prices on each maker’s own pages and checked the Agent-Native version’s settings in its public code. Hermes Agent’s rows come from its makers’ published documentation and code, which we read. We ran one job in the app, but didn’t test the features in the table. The pictures of Manus and OpenClaw come from their makers. We took both Hermes Agent pictures on December 24, 2026, with version 1.1.0 on two Macs. For the summary, we used its makers’ free hosted model without an account. It took three requests, because we forgot to attach the folder of files to the first two. A file in that folder described the summary we wanted, so the example doesn’t show how well Hermes Agent works without that help.\n\nFeature score. Manus earned 11 of 12 points, losing one point because it can’t use a local model. Hermes Agent earned 11, and OpenClaw earned 10. OpenClaw gets half credit for schedules and chat apps because the edition we offer turns both off. Hermes Agent gets half credit for keeping work going with the laptop closed and for editable slides and websites, because it needs a machine that stays on and has no visual slide editor.\n\nCompatibility. We sorted Anthropic’s published skills by folder name and opened the first 10 SKILL.md files with the local skill readers in OpenClaw and Hermes Agent on a Mac. Each app had to list the skill by name and match its description and complete file exactly in all three runs. We didn’t run the skills or test a transfer from Manus.\n\nUser feedback. We counted 74 reports for Manus, 50 for OpenClaw and 138 for Hermes Agent. We show selected comments for Manus and OpenClaw.\n\nOpenClaw published a release in each of the last 12 full months. Hermes Agent published stable releases in every month from March to November 2026.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse helped sort user reports. Their makers, Anthropic, OpenAI, Google and Meta, all offer AI assistants that compete with Manus, OpenClaw and Hermes Agent.",
};
