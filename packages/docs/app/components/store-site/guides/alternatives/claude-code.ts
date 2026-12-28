import { opencodeMention } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCodeAlternatives: AlternativesGuide = {
  slug: "claude-code",
  lead: "**Would you rather keep your Claude Code automations or choose a different model for each project?**",
  quickTake:
    "Keep **Claude Code** for CLAUDE.md, hooks and cloud schedules.\n**OpenCode** supports local and free public models.\nChoose **Codex CLI** for Codex Cloud, Ollama or LM Studio.",
  overview:
    "**Want to keep Claude Code and work with Codex or OpenCode too?** T3 Code puts their conversations and changes in one sidebar. If you want a different agent, the table compares Claude Code, OpenCode and Codex CLI.",
  original: {
    intro:
      "**Claude Code is Anthropic’s coding agent for Claude models.** You can use it with a paid Claude plan starting with Pro, or pay for API usage.",
    slides: [
      {
        src: "/store-preview/guides/claude-code/claude-code-editor.webp",
        alt: "VS Code with a TypeScript file in the middle and a Claude Code conversation on the right that has written a test file",
        source: "https://code.claude.com/docs/en/vs-code",
        width: 2440,
        height: 1236,
      },
      {
        src: "/store-preview/guides/claude-code/claude-code-sessions.webp",
        alt: "Claude Code in a terminal with one session needing input, one working and two completed",
        source: "https://code.claude.com/docs/en/agent-view",
        width: 1872,
        height: 680,
      },
    ],
    review: {
      intro:
        "**When several jobs are running, the questions that need an answer are grouped together.** Claude Code’s terminal view puts them in one place.",
      good: [
        "**It can remember the little things.** One developer says Claude Code remembers the terms they use and tracks details they’d otherwise overlook.",
        "**You can close your laptop.** Anthropic says its cloud service runs scheduled jobs for you. Local desktop schedules still need your computer on.",
        "**You can review code inside your editor.** Anthropic’s VS Code example shows the conversation, the original function and the new test together.",
        "**You can see what’s waiting.** When several jobs need your input, Claude Code groups their questions in the terminal.",
      ],
      bad: [
        "**Chat and coding share an allowance.** Anthropic says using Claude on the web can leave you with less of your plan for Claude Code.",
        "**Instructions can get overlooked.** One developer says Claude Code started missing rules as the conversation filled up. Put limits on commands in your permissions too.",
        "**Undo can miss a change.** Anthropic says its checkpoints skip files changed only by shell commands and most edits by helper agents, so a Git commit is the way back.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I use Claude Code for code review, and honestly it catches more than human reviewers have in my experience.",
          emphasis: "catches more than human reviewers",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50130765",
        },
        {
          kind: "good",
          text: "Claude Code's memory is how the tool adapts to my own quirks, habits, flaws, terminology, and tracks minor but important details that otherwise I would be too lazy to focus on.",
          emphasis: "how the tool adapts to my own quirks",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50787342",
        },
        {
          kind: "bad",
          text: "A bug in the Claude Code UI where it would show the wrong Fast Mode state cost me $150.",
          emphasis: "cost me $150",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50793941",
        },
        {
          kind: "bad",
          text: "I'm often doing this with /fork and /rewind in Claude Code but the usability is terrible.",
          emphasis: "the usability is terrible",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50976029",
        },
      ],
      link: ["Visit Claude Code", "https://claude.com/product/claude-code"],
      questions: [
        {
          q: "Can Claude Code ask before it edits a file?",
          a: "**Yes.** Anthropic says press Shift+Tab until you see Manual. Claude Code will ask before most edits, commands and web requests.",
          sources: [
            [
              "Claude Code’s permission modes",
              "https://code.claude.com/docs/en/permission-modes",
            ],
          ],
        },
        {
          q: "Why are you being charged when you already pay for a plan?",
          a: "**The sign-in decides the bill.** Anthropic says a saved API key can put usage on a separate bill, and paid usage credits add work beyond your plan’s limit.",
          sources: [
            [
              "Claude Code with a paid plan",
              "https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan",
            ],
            [
              "Claude’s usage limits",
              "https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work",
            ],
          ],
        },
        {
          q: "Do you have to stop when you reach a limit?",
          a: "**You can wait for your allowance to reset.** Anthropic also lets you buy extra usage or move to a larger plan.",
          sources: [
            [
              "Claude’s usage limits",
              "https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    opencode: {
      keepsWindow: true,
      intro:
        "**OpenCode lets you switch models without leaving the project.** To add the project files that matter, type @ in the message box and pick from the list that opens. Typing @src lists the src folder and its TypeScript files, so you can bring the right code into the request instead of describing it.",
      slides: [
        {
          src: "/store-preview/guides/claude-code/opencode-session.webp",
          alt: "OpenCode in a terminal with added lines in green, a removed line in red and passing tests below",
          source:
            "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
        },
        {
          src: "/store-preview/guides/claude-code/opencode-desktop.webp",
          alt: "OpenCode desktop app with a finished dark mode request on the left and the new code on the right",
          source:
            "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
          width: 1540,
          height: 950,
        },
      ],
      review: {
        clip: opencodeMention,
        intro:
          "**You can keep working in the same project when you change models.** One developer switches models depending on the task and the limits of each plan.",
        good: [
          "**You can start for free.** OpenCode offers free models, and its maker lists more than 200 model providers. One developer says they’ve built working products with those and an occasional paid subscription.",
          "**You can use a model on your own computer.** One developer reports using OpenCode with Ollama for this.",
          "**You can keep project instructions.** OpenCode says it normally reads CLAUDE.md if the folder has no AGENTS.md. Its Claude Agent mode skips those Claude Code instructions.",
        ],
        bad: [
          "**A local model can struggle.** One developer says their model stopped in the middle of jobs.",
          "**Free models have different terms.** OpenCode lists how each provider can use what you send.",
          "**Overnight jobs need a computer that stays on.** OpenCode shows how to run its server on another machine. You have to look after that machine yourself.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I use opencode with local Qwen 3.6 or GLM 4.7 models, running in llama.cpp, and am very happy with it for a lot of coding and code analysis work.",
            emphasis: "am very happy with it",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48223128",
          },
          {
            kind: "good",
            text: "I use only OpenCode free models and occasional 20$ sub from OpenAi or Anthropic. And get complete/working products out of them.",
            emphasis: "get complete/working products out of them",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50016853",
          },
          {
            kind: "bad",
            text: "I used to use OpenCode for my API usage, but there are too many issues which have gone unfixed and too many weird issues that I became tired of working around, so I switched to Oh my Pi.",
            emphasis: "too many issues which have gone unfixed",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50375312",
          },
          {
            kind: "bad",
            text: "Last time I tried OpenCode was on a tiny VPS which stopped responding when OpenCode tried to eat over 2GB of RAM in launch.",
            emphasis: "tried to eat over 2GB of RAM in launch",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50098853",
          },
        ],
        questions: [
          {
            q: "Can you use your ChatGPT plan in OpenCode?",
            a: "**OpenCode lists ChatGPT Plus and Pro as sign-in options.** You can use the models your plan includes without setting up separate API billing.",
            sources: [
              ["OpenCode’s providers", "https://opencode.ai/docs/providers/"],
            ],
          },
          {
            q: "Can you make OpenCode ask before it edits files?",
            a: "**Yes.** OpenCode says you can require approval for edits and commands separately. The last matching rule wins.",
            sources: [
              [
                "OpenCode’s permissions",
                "https://opencode.ai/docs/permissions/",
              ],
            ],
          },
          {
            q: "Can OpenCode run a scheduled job while my laptop is closed?",
            a: "**Yes.** OpenCode shows how to run its server on another computer with access to your project. Ask the agent there to schedule the job and use /automation to manage it.",
            sources: [
              [
                "OpenCode’s standalone server",
                "https://opencode.ai/docs/cli/web/",
              ],
              [
                "How OpenCode schedules jobs",
                "https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/automation.ts#L881-L923",
              ],
            ],
          },
        ],
      },
    },
    "codex-cli": {
      intro:
        "Codex CLI is OpenAI’s open-source terminal coding agent, set apart by a local-model mode that needs no account and cloud sessions that run while your computer is off.",
      slides: [
        {
          src: "/store-preview/guides/claude-code/codex-session.webp",
          alt: "Codex CLI in a terminal with a request to test a currency function, eight passing tests and a short answer",
          caption: "Codex CLI ran eight passing tests on a currency function.",
          width: 1920,
          height: 948,
        },
        {
          src: "/store-preview/guides/claude-code/codex-change.webp",
          alt: "Codex CLI in a terminal with one removed and one added line in a price function, and a question with three answers about making the edit",
          caption: "The change isn’t applied yet.",
          width: 1617,
          height: 797,
        },
      ],
      review: {
        intro:
          "**Codex CLI is free to install.** For OpenAI models, sign in with a ChatGPT account that includes CLI access or use an API key billed separately. We also ran a local model without signing in.",
        good: [
          "**You can use a model on your own computer, with no account.** Its makers say a local option uses a model server on your own computer, such as Ollama or LM Studio. Codex then downloads the default local model if it is missing, so a downloaded copy can work offline.",
          "**You can open a session on Codex Cloud.** Its makers say a cloud option opens the session on Codex Cloud with a saved cloud environment, so that session does not need your computer to stay on.",
          "**Familiar controls carry over in part.** It reads AGENTS.md project instructions, lets you choose approval and sandbox settings, and lists skills, helper agents, connected tools, hooks and plugins in its terminal.",
        ],
        bad: [
          "**There is no undo for file edits.** Pressing Esc twice steps back in the chat, but it does not put files back. Keep your work in Git and review each change.",
          "**Providers you add must connect in OpenAI’s own format.** Codex builds in OpenAI, Amazon Bedrock, Google Cloud Vertex AI and local Ollama or LM Studio. A provider you add yourself has to connect that way; the older chat format no longer works.",
          "**CLAUDE.md is not read by default.** Codex reads AGENTS.md. You can add CLAUDE.md as a fallback filename in its settings, but its makers do not do that for you.",
        ],
        questions: [
          {
            q: "Can Codex CLI undo a file edit?",
            a: "No. Pressing Esc twice steps back in the chat, but it does not put files back. Keep your work in Git so you can go back.",
            sources: [
              [
                "Codex CLI issue on rewinding edits",
                "https://github.com/openai/codex/issues/11626",
              ],
            ],
          },
          {
            q: "Can Codex CLI run a job while my computer is off?",
            a: "**A cloud session can.** Its makers say a cloud option opens the session on Codex Cloud. A session on your own computer still needs that computer on.",
            sources: [
              [
                "Codex CLI’s cloud option",
                "https://github.com/openai/codex/blob/1c48bf80c58773e3fd012667fa450b66cd5092c0/codex-rs/utils/cli/src/cloud_options.rs",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your project instructions and settings?",
    table: {
      takeaway:
        "**Carry instructions as AGENTS.md where you can,** and let Git be the undo.",
      columns: [
        "Project instructions (CLAUDE.md)",
        "Git project and undo",
        "What to expect",
      ],
      rows: [
        {
          app: "OpenCode",
          cells: [
            { status: "partial", text: "Reads CLAUDE.md when no AGENTS.md" },
            { status: "partial", text: "Undo needs a Git project" },
            "OpenCode uses AGENTS.md if a folder has both, and its Claude Agent mode skips Claude Code instructions. Undo skips ignored files and **new files over 2 MB**.",
          ],
        },
        {
          app: "T3 Code with Claude Code",
          cells: [
            "Claude Code still reads CLAUDE.md",
            "Choose New worktree to undo file changes from chat",
            "New Claude Code threads used our Claude skills and MCP tools without an import. To share a tool with Codex too, add it under Settings → Tools.",
          ],
        },
        {
          app: "Codex CLI",
          cells: [
            { status: "partial", text: "Only if you add it in settings" },
            { status: "missing", text: "No undo for file edits" },
            "Codex CLI reads AGENTS.md. CLAUDE.md can be added as a fallback filename in settings and is then read when AGENTS.md is missing. Pressing Esc twice steps back only in the chat, so Git is the way back for file edits.",
          ],
        },
      ],
      caption:
        "We edited package descriptions by hand in T3 Code. OpenCode and Codex CLI added a blank line with scripted replies. All ten projects kept each edit, but only the agents did the same job.",
    },
    body: "**In OpenCode the last matching permission rule wins.** **Overnight jobs differ:** Claude cloud tasks and Codex Cloud sessions run while your computer is off, and OpenCode needs a machine you keep on.",
    evidence: {
      label: "Claude Code’s permission modes",
      href: "https://code.claude.com/docs/en/permission-modes",
    },
  },
  outside: [
    {
      id: "codex-cli",
      name: "Codex CLI",
      icon: "codex-cli.png",
      href: "https://github.com/openai/codex",
      action: "Visit Codex CLI",
    },
  ],
};
