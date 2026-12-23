import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCode: GuideData = {
  slug: "claude-code",
  grid: {
    apps: ["Claude Code", "OpenCode"],
    rows: [
      {
        id: "model-choice",
        name: "Use other companies’ models",
        values: ["partial", "verified"],
        note: "Claude Code can reach other models through a gateway, but Anthropic doesn’t support it. OpenCode works with more than 200 providers and with models on your own computer.",
        sources: [
          "https://code.claude.com/docs/en/llm-gateway",
          "https://opencode.ai/docs/providers/",
        ],
      },
      {
        id: "undo",
        name: "Undo edits",
        values: ["partial", "partial"],
        note: "Claude Code can’t undo a file that only a shell command changed, or most edits by helper agents. OpenCode needs a Git project, and skips ignored files and new files over 2 MB.",
        sources: [
          "https://code.claude.com/docs/en/checkpointing",
          "https://opencode.ai/docs/snapshots/",
        ],
      },
      {
        id: "scheduled-cloud",
        name: "Scheduled jobs with your computer off",
        values: ["verified", "partial"],
        note: "Cloud scheduled tasks run on Anthropic’s infrastructure while your computer is off. Desktop schedules and /loop require your machine. Anthropic calls the cloud tasks a research preview. In OpenCode, scheduled jobs can run while your computer is off if you set up and maintain a separate always-on OpenCode server.",
        sources: [
          "https://code.claude.com/docs/en/routines",
          "https://opencode.ai/docs/cli/web/",
        ],
      },
      {
        id: "project-instructions",
        name: "Project instructions",
        values: ["verified", "verified"],
        note: "Both read AGENTS.md and CLAUDE.md. If a folder has both, OpenCode uses AGENTS.md.",
        sources: [
          "https://code.claude.com/docs/en/memory",
          "https://opencode.ai/docs/instructions/",
        ],
      },
      {
        id: "permissions",
        name: "Approve or block actions",
        values: ["verified", "verified"],
        note: "The rules work differently. In OpenCode, the last matching rule wins.",
        sources: [
          "https://code.claude.com/docs/en/permissions",
          "https://opencode.ai/docs/permissions/",
        ],
      },
      {
        id: "skills",
        name: "Reusable skills",
        values: ["verified", "verified"],
        note: "OpenCode also finds the skills in your .claude folder.",
        sources: [
          "https://code.claude.com/docs/en/skills",
          "https://opencode.ai/docs/skills/",
        ],
      },
      {
        id: "helper-agents",
        name: "Helper agents",
        values: ["verified", "verified"],
        note: "OpenCode can give each helper its own model.",
        sources: [
          "https://code.claude.com/docs/en/sub-agents",
          "https://opencode.ai/docs/agents/",
        ],
      },
      {
        id: "mcp",
        name: "Connect outside tools with MCP",
        values: ["verified", "verified"],
        note: "Both connect to MCP servers.",
        sources: [
          "https://code.claude.com/docs/en/mcp",
          "https://opencode.ai/docs/mcp-servers/",
        ],
      },
      {
        id: "scripts-plugins",
        name: "Your own scripts and plugins",
        values: ["verified", "verified"],
        note: "Claude Code runs your scripts through hooks. OpenCode uses plugins.",
        sources: [
          "https://code.claude.com/docs/en/hooks-guide",
          "https://opencode.ai/docs/plugins/",
        ],
      },
      {
        id: "desktop-app",
        name: "Desktop app",
        values: ["verified", "verified"],
        note: "Both run outside the terminal too.",
        sources: [
          "https://code.claude.com/docs/en/overview",
          "https://opencode.ai/docs/",
        ],
      },
      {
        id: "phone",
        name: "Use it from your phone",
        values: ["verified", "verified"],
        note: "Claude Code works from the Claude phone app. OpenCode has its own iPhone and Android app.",
        sources: [
          "https://code.claude.com/docs/en/overview",
          "https://opencode.ai/",
        ],
      },
    ],
  },
  gridIntro:
    "**Both cover the parts people build habits around**: project instructions, permissions, undo, skills, helper agents and connections to other tools. Claude Code pulls ahead when work should carry on without your computer. OpenCode pulls ahead when you want a choice of models.",
  feedback: [
    {
      name: "Claude Code",
      love: "One person who uses it for code review says “it catches more than human reviewers have in my experience”. Another says its memory “adapts to my own quirks, habits, flaws, terminology”.",
      miss: "Predictable limits and obedience. One person finds it “starts breaking rules” once a conversation is more than about half full. Another says a display bug “cost me $150”.",
      quotes: [
        {
          text: "it catches more than human reviewers have in my experience",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50130765",
        },
        {
          text: "adapts to my own quirks, habits, flaws, terminology",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50787342",
        },
        {
          text: "starts breaking rules",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50890052",
        },
        {
          text: "cost me $150",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50793941",
        },
      ],
    },
    {
      name: "OpenCode",
      love: "One person builds “complete/working products” with “only OpenCode free models” and the occasional $20 plan. Another turned to it when Claude was down and found it “seems reliable”.",
      miss: "Polish and a light footprint. One person who moved to another tool says OpenCode “pushes CPU usage to very high”. Others report stalled jobs and failed steps with local models.",
      quotes: [
        {
          text: "only OpenCode free models",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50016853",
        },
        {
          text: "seems reliable",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48647680",
        },
        {
          text: "pushes CPU usage to very high",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49808112",
        },
      ],
    },
  ],
  questions: [
    [
      "Is OpenCode really free?",
      "Yes, the app is. You pay only for the models you choose, and some of those are free too.",
      "OpenCode’s models",
      "https://opencode.ai/docs/zen/",
    ],
    [
      "Can I use my Claude plan in OpenCode?",
      "Yes. Its Claude Agent option runs Claude Code on your computer, so install that and sign in first. Your Claude Code settings, CLAUDE.md, hooks, skills, MCP servers and memory aren’t loaded in that mode.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "Do I have to rewrite my CLAUDE.md?",
      "No. If a folder has both files, OpenCode uses AGENTS.md, so check that nothing important is only in the other one.",
      "OpenCode’s project instructions",
      "https://opencode.ai/docs/instructions/",
    ],
    [
      "Does my code stay on my computer?",
      "Only with a model that runs there. With any hosted model, the parts of your code it reads go to that provider.",
      "OpenCode’s providers",
      "https://opencode.ai/docs/providers/",
    ],
    [
      "Does it work on Windows?",
      "Both do, in the terminal and as a desktop app.",
      "OpenCode downloads",
      "https://opencode.ai/",
    ],
    [
      "Can you keep your project setup?",
      "Mostly, yes. OpenCode reads CLAUDE.md in any folder that has no AGENTS.md, and it finds skills in your .claude folder. **Rewrite your permission rules by hand**, because in OpenCode the last matching rule wins. Your past Claude Code sessions stay where they are. If you’re unsure, run both. They work on the same files, and your commits don’t care which one made them.",
      "OpenCode’s permissions",
      "https://opencode.ai/docs/permissions/",
    ],
  ],
  takeaway:
    "**Switch to OpenCode** if you want to try an agent without paying, if you move between models, or if your code has to stay on your own machine.\n\n**Stay with Claude Code** if Claude is the model you want anyway, or you rely on cloud jobs that finish after you close your laptop.\n\nIf you already pay for Claude, you can try OpenCode with the same plan before deciding.",
  method:
    "Versions. Claude Code 2.1.355 and OpenCode 2.6.7, December 2026. Features and prices come from each product’s own pages, read December 22, 2026. We haven’t yet given both the same coding job, so this page doesn’t say which writes better code.\n\nFeature score. One point for supported, half for partial, across the 11 rows. Both score 10. Scheduled jobs with your computer off count as half a point for OpenCode, because the always-on server is yours to run.\n\nCompatibility. Doesn’t apply. Both work on the same project files, so nothing has to be converted.\n\nUser feedback. The grades come from Hacker News and Bluesky. A positive report is worth one point and a mixed one half.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. Both had releases in 12 of 12 months.\n\nLeft out. Earlier timings covered finding a version number and a one-line fix. They are too small to count as performance.\n\nPictures. All the pictures are the makers’ own, from their documentation and press pages. Some show earlier models.\n\nA Claude model wrote this page, and Gemini and Muse models helped sort the user reviews. Claude’s maker, Anthropic, also makes Claude Code, and Google and Meta make rival coding agents.",
};
