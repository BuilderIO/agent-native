import {
  claudeWorkspaceEvidence,
  claudeWorkspaceMethod,
  claudeWorkspaceSummary,
} from "../claude-workspace-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCode: GuideData = {
  slug: "claude-code",
  links: [
    {
      label: "Claude Code in T3 Code and in a terminal",
      href: claudeWorkspaceEvidence,
    },
    {
      label: "OpenCode vs Claude Code",
      href: "/apps/guides/opencode-vs-claude-code/",
    },
    { label: "T3 Code review", href: "/apps/reviews/t3/" },
    {
      label: "Codex CLI sign-in and billing",
      href: "https://developers.openai.com/codex/auth/",
    },
    {
      label: "T3 Code’s MCP settings",
      href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/tools.md",
    },
    {
      label: "Claude Code setup",
      href: "https://code.claude.com/docs/en/setup",
    },
    { label: "Codex CLI", href: "https://learn.chatgpt.com/docs/codex/cli" },
    {
      label: "ChatGPT desktop app for Windows",
      href: "https://learn.chatgpt.com/docs/windows/windows-app",
    },
  ],
  grid: {
    apps: ["Claude Code", "OpenCode", "Codex CLI"],
    rows: [
      {
        id: "project-instructions",
        name: "Project instructions",
        values: ["verified", "verified", "verified"],
        note: "Claude Code reads CLAUDE.md, or AGENTS.md in a project without a CLAUDE.md. OpenCode reads both kinds, and uses AGENTS.md if a folder has both. Codex CLI reads AGENTS.md by default. Add CLAUDE.md to its fallback filenames setting if you want it read when AGENTS.md is missing.",
        sources: [
          "https://github.com/anthropics/claude-code/blob/ff48a07d3757af172f872b73df0d97143f0330d9/CHANGELOG.md",
          "https://opencode.ai/docs/instructions/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/core/src/agents_md.rs",
        ],
      },
      {
        id: "permissions",
        name: "Approve or block actions",
        values: ["verified", "verified", "verified"],
        note: "The rules work differently. In OpenCode, the last matching rule wins. Codex CLI combines an approval setting with a sandbox setting for commands, for example read-only, or limited to this project folder.",
        sources: [
          "https://code.claude.com/docs/en/permissions",
          "https://opencode.ai/docs/permissions/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/core/config.schema.json",
        ],
      },
      {
        id: "undo",
        name: "Undo edits",
        values: ["partial", "partial", "missing"],
        note: "Claude Code can’t undo a file that only a shell command changed, or most edits by helper agents. OpenCode needs a Git project, and skips ignored files and new files over 2 MB. Codex CLI has no command to undo file edits. Pressing Esc twice steps back in the chat, but it does not put files back, so Git is the way back for file edits.",
        sources: [
          "https://code.claude.com/docs/en/checkpointing",
          "https://opencode.ai/docs/snapshots/",
          "https://github.com/openai/codex/issues/11626",
        ],
      },
      {
        id: "model-choice",
        name: "Use other companies’ models",
        values: ["partial", "verified", "verified"],
        note: "Claude Code can reach other models through a gateway, but Anthropic doesn’t support it. OpenCode works with more than 200 providers and with models on your own computer. Codex CLI builds in OpenAI, Amazon Bedrock, Google Cloud Vertex AI, Ollama and LM Studio, and you can add your own provider if it connects in OpenAI’s own format.",
        sources: [
          "https://code.claude.com/docs/en/llm-gateway",
          "https://opencode.ai/docs/providers/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/model-provider-info/src/lib.rs",
        ],
      },
      {
        id: "skills",
        name: "Reusable skills",
        values: ["verified", "verified", "verified"],
        note: "OpenCode also finds the skills in your .claude folder. Codex CLI lists skills in its terminal.",
        sources: [
          "https://code.claude.com/docs/en/skills",
          "https://opencode.ai/docs/skills/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/tui/src/slash_command.rs",
        ],
      },
      {
        id: "helper-agents",
        name: "Helper agents",
        values: ["verified", "verified", "verified"],
        note: "OpenCode can give each helper its own model. Codex CLI has an agent command center and can switch between its helper agents in a session.",
        sources: [
          "https://code.claude.com/docs/en/sub-agents",
          "https://opencode.ai/docs/agents/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/tui/src/slash_command.rs",
        ],
      },
      {
        id: "mcp",
        name: "Connect outside tools with MCP",
        values: ["verified", "verified", "verified"],
        note: "All three connect to MCP servers, extra tools the agent can call. Codex CLI defines them in its settings and can list their tools in the terminal.",
        sources: [
          "https://code.claude.com/docs/en/mcp",
          "https://opencode.ai/docs/mcp-servers/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/core/config.schema.json",
        ],
      },
      {
        id: "scripts-plugins",
        name: "Your own scripts and plugins",
        values: ["verified", "verified", "verified"],
        note: "Claude Code runs your scripts through hooks. OpenCode uses plugins. Codex CLI has both lifecycle hooks in its settings and a plugins browser.",
        sources: [
          "https://code.claude.com/docs/en/hooks-guide",
          "https://opencode.ai/docs/plugins/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/core/config.schema.json",
        ],
      },
      {
        id: "scheduled-cloud",
        name: "Scheduled jobs with your computer off",
        values: ["verified", "partial", "partial"],
        note: "Cloud scheduled tasks run on Anthropic’s infrastructure while your computer is off. Desktop schedules and /loop require your machine. Anthropic calls the cloud tasks a research preview. In OpenCode, scheduled jobs can run while your computer is off if you set up and maintain a separate always-on OpenCode server. Codex CLI can open a session on Codex Cloud, which does not need your computer, but the CLI itself has no scheduled-job command. Set up the cloud environment first.",
        sources: [
          "https://code.claude.com/docs/en/routines",
          "https://opencode.ai/docs/cli/web/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/utils/cli/src/cloud_options.rs",
        ],
      },
      {
        id: "desktop-app",
        name: "Desktop app",
        values: ["verified", "verified", "verified"],
        note: "All three run outside the terminal too. Its makers say you can continue a session in the Codex desktop app.",
        sources: [
          "https://code.claude.com/docs/en/overview",
          "https://opencode.ai/docs/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/README.md",
        ],
      },
      {
        id: "phone",
        name: "Use it from your phone",
        values: ["verified", "verified", "partial"],
        note: "Claude Code works from the Claude phone app. OpenCode has its own iPhone and Android app. Codex CLI’s makers describe a background service for desktop and mobile apps, but they call that flow experimental and it needs setup.",
        sources: [
          "https://code.claude.com/docs/en/overview",
          "https://opencode.ai/",
          "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/app-server-daemon/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**Claude Code, OpenCode and Codex CLI support project instructions, permissions, skills and helper agents.** T3 Code lets you use all three in one window, so we compare it separately as a workspace. Claude Code and OpenCode describe limits on what each can undo, and Codex CLI has no undo for file edits.\n\nOpenCode supports more model providers. Anthropic can run Claude Code’s scheduled jobs while your computer is off, and Codex CLI can open a session on Codex Cloud.",
  trial: {
    fullGroup: true,
    summary:
      "**Claude Code and Codex CLI finished nearly tied on scripted file reads and edits, and both were faster than OpenCode there.** Searches were close across all three. Scripted replies leave out a real model’s thinking time.\n\n" +
      claudeWorkspaceSummary,
    method:
      "December 25, 2026 · We tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2. Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7 ran in a terminal, one after the other on the same Mac mini. Three rounds per app, no round thrown out. Each app read 40 TypeScript files from VS Code in full, added “and contributors” to one copyright line in each, and ran git diff --stat to sum up the changes. In two more jobs, each app read 200 other VS Code files in full, one at a time, and searched Git’s source code for the same 100 phrases in five batches of 20. We checked the searches against 1,066 expected matches. These batches are larger than most individual coding requests. Each round used a fresh profile and a fresh copy of the project. The clock ran from pressing Return to the end of the last reply. A server on that same Mac sent scripted replies. We subtracted the time each app spent waiting for those replies. We didn’t time starting the apps or typing the prompt. With a real AI model you also wait for its replies. We haven’t measured how much time you’d save on a real coding job. This test says nothing about how fast or how good a model’s answers are. We turned off Claude Code’s automatic download of its plugin list, because every round began with a fresh profile. We timed Codex CLI after the other two and worked out all three grades again. That moved Claude Code from 100 to 99.\n\n" +
      claudeWorkspaceMethod,
    source:
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/coding-agents/README.md",
    runs: [
      {
        app: "Codex CLI",
        tasks: [
          {
            task: "Read and edit 40 VS Code files",
            ms: [4124.753, 4167.491, 4184.685],
            rounds: [1, 2, 3],
          },
          {
            task: "Read 200 VS Code files",
            ms: [11070.621, 11084.044, 11015.815],
            rounds: [1, 2, 3],
          },
          {
            task: "Search Git’s source for 100 phrases",
            ms: [4467.619, 4563.11, 4487.123],
            rounds: [1, 2, 3],
          },
        ],
      },
      {
        app: "Claude Code",
        tasks: [
          {
            task: "Read and edit 40 VS Code files",
            ms: [4228.431, 4162.346, 4166.841],
            rounds: [1, 2, 3],
          },
          {
            task: "Read 200 VS Code files",
            ms: [11215.15, 11083.238, 11073.256],
            rounds: [1, 2, 3],
          },
          {
            task: "Search Git’s source for 100 phrases",
            ms: [4754.467, 4756.439, 4722.565],
            rounds: [1, 2, 3],
          },
        ],
      },
      {
        app: "OpenCode",
        tasks: [
          {
            task: "Read and edit 40 VS Code files",
            ms: [13116.645, 13239.285, 12992.855],
            rounds: [1, 2, 3],
          },
          {
            task: "Read 200 VS Code files",
            ms: [30028.053, 30056.885, 30104.719],
            rounds: [1, 2, 3],
          },
          {
            task: "Search Git’s source for 100 phrases",
            ms: [4923.542, 4852.734, 4833.383],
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
          emphasis: "catches more than human reviewers",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50130765",
        },
        {
          text: "adapts to my own quirks, habits, flaws, terminology",
          emphasis: "adapts to my own quirks, habits, flaws, terminology",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50787342",
        },
        {
          text: "starts breaking rules",
          emphasis: "starts breaking rules",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50890052",
        },
        {
          text: "cost me $150",
          emphasis: "cost me $150",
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
          emphasis: "I use only OpenCode free models",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50016853",
        },
        {
          text: "seems reliable",
          emphasis: "seems reliable",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48647680",
        },
        {
          text: "pushes CPU usage to very high",
          emphasis: "pushes CPU usage to very high",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49808112",
        },
      ],
    },
    { name: "Codex CLI" },
  ],
  questions: [
    [
      "Is OpenCode really free?",
      "**Yes, the app is.** You pay only for the models you choose, and some of those are free too.",
      "OpenCode’s models",
      "https://opencode.ai/docs/zen/",
    ],
    [
      "Can I use my Claude plan in OpenCode?",
      "**Yes.** OpenCode says to install Claude Code and sign in first. Its Claude Agent docs state that Claude Agent passes OpenCode’s AGENTS.md, skills, tools and permissions, while Claude Code’s own settings, CLAUDE.md, hooks, skills, MCP servers and memory are not loaded.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "Do I have to rewrite my CLAUDE.md?",
      "**Not in standard OpenCode sessions.** OpenCode’s instructions docs say it falls back to CLAUDE.md when no AGENTS.md is present. Its Claude Agent mode ignores CLAUDE.md, so keep an AGENTS.md file if you use Claude Agent.",
      "OpenCode’s project instructions",
      "https://opencode.ai/docs/instructions/",
    ],
    [
      "Does my code stay on my computer?",
      "**OpenCode lets you run a model locally.** If you use a hosted model, the provider receives the code you send it.",
      "OpenCode’s providers",
      "https://opencode.ai/docs/providers/",
    ],
    [
      "Does it work on Windows?",
      "**All three do**, in the terminal and as a desktop app.",
      "OpenCode downloads",
      "https://opencode.ai/download",
    ],
    [
      "Can I use Codex CLI without an OpenAI account?",
      "**Yes, with a model on your own computer.** Codex CLI’s makers say --oss uses a local Ollama or LM Studio server, which you start yourself. OpenAI’s models still need a ChatGPT sign-in or an API key.",
      "Codex CLI’s local provider options",
      "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/utils/cli/src/shared_options.rs",
    ],
    [
      "Will Codex CLI read my CLAUDE.md?",
      "**Not by default.** It reads AGENTS.md project instructions. Add CLAUDE.md to its fallback filenames setting if you want it read when AGENTS.md is missing.",
      "How Codex finds project instructions",
      "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/core/src/agents_md.rs",
    ],
    [
      "Can you keep your project setup?",
      "**OpenCode’s skills docs list global and project .claude/skills folders for discovery.** **Permissions are separate** (OpenCode says the last matching rule wins). In Claude Agent mode, OpenCode’s docs say Claude Code’s own settings, CLAUDE.md, hooks, skills, memory and MCP servers are not loaded.",
      "OpenCode’s permissions",
      "https://opencode.ai/docs/permissions/",
    ],
  ],
  takeaway:
    "**Switch to OpenCode** if you want to use different model providers or run a model locally, including a free model on a public project. \n\n**Switch to Codex CLI** if you want OpenAI’s models in the terminal, a model on your own computer through Ollama or LM Studio, or a session on Codex Cloud. The CLI is free. OpenAI models use your eligible ChatGPT allowance or a separately billed API key. A local model needs neither. **Codex CLI has no undo for file edits, so Git is your way back.**\n\n**Try T3 Code** if you want to review Claude Code and Codex changes together. You still use each agent’s own account.\n\n**Stay with Claude Code** if you rely on your Claude settings and hooks or want Anthropic to run scheduled jobs while your laptop is closed.",
  method:
    "We checked Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7 in December 2026. We used the makers’ documentation and public code for features, and the makers’ price lists for costs. The grades don’t measure which app writes better code.\n\nWe timed three scripted jobs in the terminal with no AI model running for all three apps. In the project-edit check across 10 projects, we edited package descriptions by hand in T3 Code, while OpenCode and Codex CLI added a blank line with scripted replies.\n\nEach feature earns one point for full support and half a point for partial support. OpenCode gets half credit for scheduled jobs while your computer is off because you have to keep another machine running. Codex CLI gets half credit for the same row because cloud sessions exist but the CLI has no scheduled-job command.\n\nUser feedback. Each app’s sources are listed with its reports. A positive report is worth one point and a mixed one half.\n\nThe screenshots of Claude Code and OpenCode come from their makers and show different projects. Some show earlier models. We took both of Codex CLI’s pictures on December 24, 2026, with version 0.180.0 and the qwen3:8b model on the same Mac, without signing in. A file in the project told the model how to do each job. Earlier tries at the test failed. In one, the model changed the shop’s code and still said that all tests passed.\n\nAnthropic makes Claude Code and the Claude model that drafted this guide. OpenAI’s GPT edited it. Google’s Gemini and Meta’s Muse helped sort user reports. OpenAI, Google and Meta also make coding tools.",
};
