import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCode: GuideData = {
  slug: "claude-code",
  grid: {
    apps: ["Claude Code", "OpenCode"],
    rows: [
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
    "**Both apps support project instructions, permissions, skills and helper agents.** Their guides describe limits on what each can undo. OpenCode supports more model providers. Anthropic can run Claude Code’s scheduled jobs while your computer is off.",
  trial: {
    summary:
      "In our scripted terminal test, Claude Code read and changed files faster. OpenCode searched a large project faster. Counting the half-second wait we added to each reply would raise OpenCode’s speed grade from D to B.",
    method:
      "December 23, 2026 · M2 Pro, 16 GB, macOS 26.5.2 · Claude Code 2.1.355 and OpenCode 2.6.7 in a terminal. Three rounds, taking turns to go first. A stand-in for the AI model on the same Mac gave both the same scripted replies, and its half-second waits are taken out.",
    source:
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/coding-agents/README.md",
    runs: [
      {
        app: "Claude Code",
        tasks: [
          {
            task: "Read 40 files and change them",
            ms: [4147.5, 3813.7, 3969],
            rounds: [1, 2, 3],
          },
          {
            task: "Read 200 files",
            ms: [10050.8, 10607.9, 10191.1],
            rounds: [1, 2, 3],
          },
          {
            task: "Search a large project for 100 phrases",
            ms: [7448.8, 7488.8, 7422.7],
            rounds: [1, 2, 3],
          },
        ],
      },
      {
        app: "OpenCode",
        tasks: [
          {
            task: "Read 40 files and change them",
            ms: [17857.7, 18016, 17994.5],
            rounds: [1, 2, 3],
          },
          {
            task: "Read 200 files",
            ms: [39687.7, 39746.3, 39776],
            rounds: [1, 2, 3],
          },
          {
            task: "Search a large project for 100 phrases",
            ms: [5743.4, 6017, 5713.1],
            rounds: [1, 2, 3],
          },
        ],
      },
    ],
    images: [],
  },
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
          text: "I use only OpenCode free models and occasional 20$ sub from OpenAi or Anthropic.",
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
      "Yes. OpenCode’s guide says to install Claude Code and sign in first. Its Claude Agent mode runs Claude Code on your computer but skips your Claude Code settings, CLAUDE.md, hooks, skills, MCP servers and memory.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "Do I have to rewrite my CLAUDE.md?",
      "Normally you can keep it. OpenCode’s guide says AGENTS.md takes priority when both files are in the same folder. If you use Claude Agent, it skips your Claude Code instructions.",
      "OpenCode’s project instructions",
      "https://opencode.ai/docs/instructions/",
    ],
    [
      "Does my code stay on my computer?",
      "OpenCode lets you run a model locally. If you use a hosted model, the provider receives the code you send it. Check any connected tools separately before you use private code.",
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
      "OpenCode normally finds skills in your .claude folder. **Check permissions separately.** OpenCode’s guide says the last matching rule wins. If you connect through Claude Agent, you’ll also need to account for the settings and skills that mode skips.",
      "OpenCode’s permissions",
      "https://opencode.ai/docs/permissions/",
    ],
  ],
  takeaway:
    "**Switch to OpenCode** if you want to use different model providers or run a model locally. Try a free model on a public project and check its edits before you move over.\n\n**Stay with Claude Code** if you rely on your Claude settings and hooks or want Anthropic to run scheduled jobs while your laptop is closed.",
  method:
    "We checked Claude Code 2.1.355 and OpenCode 2.6.7 in December 2026. We used the makers’ documentation and OpenCode’s public code for features, and the makers’ price lists for costs. The grades don’t measure which app writes better code.\n\nWe timed three scripted jobs in the terminal with no AI model running. The speed grade leaves out the waits we added to each reply and doesn’t count toward Overall.\n\nEach feature earns one point for full support and half a point for partial support. OpenCode gets half credit for scheduled jobs while your computer is off because you have to keep another machine running.\n\nUser feedback. Each app’s sources are listed with its reports. A positive report is worth one point and a mixed one half.\n\nBoth apps had a dated, numbered release in each month from December 2025 through November 2026.\n\nThe screenshots come from the makers and show different projects. Some show earlier models.\n\nAnthropic makes Claude Code and the Claude model that drafted this guide. OpenAI’s GPT edited it. Google’s Gemini and Meta’s Muse helped sort user reports. OpenAI, Google and Meta also make coding tools.",
};
