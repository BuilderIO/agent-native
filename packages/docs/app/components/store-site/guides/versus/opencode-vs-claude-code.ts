// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { openCodeClaudeGuide } from "../../task-pages";
import type { VersusGuide } from "./types";

const oc = "https://opencode.ai/docs/";
const cc = "https://code.claude.com/docs/en/";
const speedEvidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/coding-agents/README.md";
const ocAutomationSource =
  "https://github.com/anomalyco/opencode/blob/v2.7.0/packages/core/src/automation.ts";
const overheadMethod =
  "December 25, 2026 · M4 Mac mini (16 GB). Claude Code 2.1.355 and OpenCode 2.6.7 ran three rounds per scripted job against a local server with no AI model running, measuring local tool-loop overhead only.";

function clip(
  name: string,
  alt: string,
  width = 960,
  height = 600,
  caption?: string,
) {
  const path = "/store-preview/guides/opencode-vs-claude-code/" + name;
  return {
    src: path + ".mp4",
    poster: path + ".webp",
    width,
    height,
    alt,
    ...(caption && { caption }),
  };
}

export const openCodeVsClaudeCode: VersusGuide = {
  ...openCodeClaudeGuide,
  slug: "opencode-vs-claude-code",
  heading: "OpenCode vs Claude Code: Which Fits Your Workflow?",
  lead: "OpenCode and Claude Code are coding agents for the terminal and desktop. **OpenCode lets you switch between hosted providers and local models in an open-source client. Claude Code stays focused on Anthropic’s models, with deterministic hooks and hosted cloud schedules.**",
  quickTake:
    "**Choose OpenCode** if you want to switch between model providers, use free or local models, or customize an open-source client.\n**Choose Claude Code** if you work in Claude models and rely on CLAUDE.md, lifecycle hooks, or cloud jobs while your laptop is closed.",
  interfaceIntro:
    "Both run interactive terminal interfaces with keyboard controls. Below, OpenCode lists project files with @ mentions and opens its Ctrl+P command palette, while Claude Code inspects a PostToolUse hook from .claude/settings.json with /hooks.",
  apps: [
    {
      id: "opencode",
      name: "OpenCode",
      opening: clip(
        "opencode-cli-models",
        "OpenCode typing /models to open its built-in Free models picker with the Connect a provider shortcut (ctrl+a) in the terminal.",
      ),
      interfaceClip: clip(
        "opencode-cli-workflow",
        "OpenCode listing project files (src/totals.ts, CLAUDE.md, .claude/settings.json) with @src and opening the Ctrl+P command palette.",
      ),
      text: {
        intro:
          "OpenCode separates planning from editing with built-in Plan and Build agents and lets you pick a different model per job. You can run hosted providers, free models, local servers such as Ollama, or connect Claude Code through OpenCode’s Claude Agent mode.",
        good: [
          "**Bring any model or run locally.** Switch providers when you hit a plan limit, mix local and hosted models across jobs, or assign a dedicated model to each helper agent.",
          "**Open-source client and desktop diff view.** Inspect or modify the client directly, or review diffs beside the conversation in OpenCode Desktop.",
        ],
        bad: [
          "**Claude Agent mode skips Claude Code’s own loader.** OpenCode’s Claude Agent docs state that Claude receives OpenCode’s agent prompt, AGENTS.md, skills, tools, permissions and MCP instructions, while Claude Code’s own settings, CLAUDE.md, hooks, MCP servers, skills and memory are not loaded.",
          "**More setup lands on you.** You choose providers, review their privacy terms, maintain ordered permission rules where the last matching rule wins, and keep your own always-on server for overnight schedules.",
        ],
        clip: {
          src: "/store-preview/guides/opencode-vs-pi/opencode-gui-review-desktop.mp4",
          poster:
            "/store-preview/guides/opencode-vs-pi/opencode-gui-review-desktop.webp",
          width: 1280,
          height: 710,
          alt: "OpenCode Desktop showing diffs beside the conversation and filtering records.",
          caption:
            "OpenCode Desktop 2.7.0 from the publisher. The Agent-Native download currently has Review but lacks the Browser panel.",
        },
        questions: [],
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
      },
    },
    {
      id: "claude-code",
      name: "Claude Code",
      outside: {
        icon: "../brands/claude-code.png",
        href: "https://claude.com/product/claude-code",
        action: "Visit Claude Code",
        price: {
          label: "$20/mo",
          note: "Claude Pro includes Claude Code at $20 monthly or $200 prepaid annually. API usage is billed separately.",
          url: "https://claude.com/pricing",
        },
      },
      reports: {
        name: "Claude Code",
        period: "December 2026",
        // Populated from scripts/store-evidence/community/december/feedback-counts.json (29 forums, 125 reports) via feedbackFor.
        sources: [],
        love: "Developers praise its code review catch rate and project memory across sessions.",
        miss: "Users report rule drift in long sessions, unexpected billing states and clunky rewind controls.",
      },
      opening: clip(
        "claude-code-cli-modes",
        "Claude Code cycling auto, manual and accept-edits modes with Shift+Tab, then opening the /model selector for Opus, Fable, Sonnet and Haiku.",
      ),
      interfaceClip: clip(
        "claude-code-cli-hooks",
        "Claude Code opening /hooks to inspect a PostToolUse Edit|Write hook running npm test from .claude/settings.json.",
      ),
      text: {
        intro:
          "Claude Code is Anthropic’s coding agent for Claude models across the terminal, desktop app, VS Code, JetBrains IDEs and the web. It pairs CLAUDE.md memory with deterministic lifecycle hooks and Anthropic-hosted cloud routines.",
        good: [
          "**Deterministic guardrails via hooks.** Shell and HTTP hooks run automatically at lifecycle events such as PreToolUse and PostToolUse outside the model context, so formatting or tests run without spending prompt tokens.",
          "**Cloud jobs without running a server.** Anthropic hosts cloud routines while your laptop is closed, and Remote Control lets you pick up a live local session from the Claude mobile app or browser.",
        ],
        bad: [
          "**Tied to Claude plans or API billing.** Reaching third-party models through an LLM gateway is unsupported, and web chat shares the same subscription allowance as Claude Code.",
          "**Rewind has gaps.** Checkpoints skip files modified only by shell commands and most edits by helper agents, so Git commits remain the reliable fallback.",
        ],
        clip: {
          src: "/store-preview/guides/claude-md/context.mp4",
          poster: "/store-preview/guides/claude-md/context.webp",
          width: 1280,
          height: 652,
          alt: "Claude Code running /context in a terminal and listing loaded CLAUDE.md instructions and skills.",
        },
        questions: [],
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
      },
    },
  ],
  gridIntro:
    "Both agents run in the terminal and on desktop with project instructions, permissions, skills, subagents and MCP servers. **OpenCode also connects to Claude plans through its Claude Agent mode, while Claude Code reaches third-party models only through an unsupported gateway.**",
  grid: {
    apps: ["OpenCode", "Claude Code"],
    rows: [
      {
        id: "model-choice",
        name: "Hosted and local model choice",
        values: ["verified", "partial"],
        note: "OpenCode supports multiple hosted providers, free hosted models, local servers such as Ollama, and Claude Agent mode. Claude Code centers on Anthropic’s models; routing other models through an LLM gateway is unsupported.",
        sources: [oc + "providers/", cc + "llm-gateway"],
      },
      {
        id: "project-instructions",
        name: "Project instructions (CLAUDE.md and AGENTS.md)",
        values: ["verified", "verified"],
        note: "OpenCode documents loading AGENTS.md with fallback to CLAUDE.md (and ~/.claude/CLAUDE.md) where AGENTS.md is absent, whereas its Claude Agent docs state that Claude Agent passes AGENTS.md and does not load Claude Code’s CLAUDE.md files. Claude Code reads CLAUDE.md, or AGENTS.md when CLAUDE.md is absent.",
        sources: [
          oc + "instructions/",
          "https://github.com/anthropics/claude-code/blob/ff48a07d3757af172f872b73df0d97143f0330d9/CHANGELOG.md",
        ],
      },
      {
        id: "permissions",
        name: "Permission modes and rules",
        values: ["verified", "verified"],
        note: "OpenCode evaluates ordered allow, deny and ask rules where the last matching rule wins. Claude Code cycles built-in permission and planning modes with Shift+Tab and enforces settings rules.",
        sources: [oc + "permissions/", cc + "permissions"],
      },
      {
        id: "extensions",
        name: "Plugins and deterministic hooks",
        values: ["verified", "verified"],
        note: "OpenCode exposes a TypeScript plugin API for server and terminal extensions. Claude Code runs deterministic shell or HTTP lifecycle hooks outside the model context and packages workflows with /plugin.",
        sources: [oc + "plugins/", cc + "hooks-guide"],
      },
      {
        id: "skills-subagents",
        name: "Reusable skills and subagents",
        values: ["verified", "verified"],
        note: "Both support Markdown skills and isolated subagents. OpenCode automatically discovers .claude/skills globally (~/.claude/skills) and per project alongside .opencode/skills, and can assign each agent its own model.",
        sources: [oc + "skills/", cc + "skills"],
      },
      {
        id: "mcp",
        name: "Connect outside tools with MCP",
        values: ["verified", "verified"],
        note: "Both connect to local and remote MCP servers in configuration or from the CLI.",
        sources: [oc + "mcp-servers/", cc + "mcp"],
      },
      {
        id: "undo",
        name: "Undo file edits",
        values: ["partial", "partial"],
        note: "OpenCode snapshots require a Git repository and skip ignored files and new files over 2 MB. Claude Code checkpoints skip files changed only by shell commands and most edits by helper agents.",
        sources: [oc + "snapshots/", cc + "checkpointing"],
      },
      {
        id: "scheduled-cloud",
        name: "Scheduled jobs with your computer off",
        values: ["partial", "verified"],
        note: "OpenCode’s /automation scheduler runs inside the OpenCode server process (packages/core/src/automation.ts), so unattended jobs while your laptop is closed require hosting and keeping an always-on OpenCode server running. Anthropic hosts Claude Code’s cloud routines directly; desktop schedules and /loop still need your machine on.",
        sources: [ocAutomationSource, cc + "routines"],
      },
      {
        id: "desktop-ide",
        name: "Desktop app and IDE integrations",
        values: ["verified", "verified"],
        note: "Both offer native desktop apps and VS Code extensions. Claude Code also ships official JetBrains IDE support.",
        sources: ["https://opencode.ai/download", cc + "overview"],
      },
      {
        id: "mobile-remote",
        name: "Official mobile apps and remote access",
        values: ["verified", "verified"],
        note: "OpenCode ships official iOS and Android apps plus a web UI that pair with an OpenCode server you run locally or on your own host. Claude Code works in the Claude iOS and Android app and claude.ai/code through Anthropic-hosted cloud sessions or Remote Control to a live local session.",
        sources: ["https://opencode.ai/download", cc + "remote-control"],
      },
    ],
  },
  stories: [
    {
      kind: "story",
      id: "extensions",
      heading: "How do plugins, hooks and skills compare?",
      blocks: [
        {
          text: [
            "**Claude Code separates deterministic automation from model-driven workflows.** Configure ",
            { text: "Claude Code hooks", href: cc + "hooks-guide" },
            " in settings to run shell commands or HTTP calls at lifecycle points such as PreToolUse and PostToolUse with no model tokens spent, and bundle hooks, ",
            { text: "skills", href: cc + "skills" },
            ", ",
            { text: "subagents", href: cc + "sub-agents" },
            " and MCP servers as shareable ",
            { text: "Claude Code plugins", href: cc + "plugins/overview" },
            ".",
          ],
        },
        {
          text: [
            "**OpenCode lets you extend the harness in TypeScript or edit its open-source code.** ",
            { text: "OpenCode plugins", href: oc + "plugins/" },
            " define custom tools and event hooks for the server and terminal UI, ",
            { text: "OpenCode skills", href: oc + "skills/" },
            " also discover existing .claude/skills/ folders, and ",
            { text: "OpenCode agents", href: oc + "agents/" },
            " let you assign a separate model and permission set to each workflow.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "migration",
      heading: "Can you keep your CLAUDE.md and Claude plan in OpenCode?",
      blocks: [
        {
          text: [
            "**Standard OpenCode sessions document CLAUDE.md and .claude/skills compatibility.** ",
            {
              text: "OpenCode’s instructions docs",
              href: oc + "instructions/",
            },
            " state that OpenCode reads CLAUDE.md (and ~/.claude/CLAUDE.md) when no AGENTS.md is present, and ",
            { text: "OpenCode’s skills docs", href: oc + "skills/" },
            " list ~/.claude/skills and .claude/skills as compatibility discovery paths. Our ",
            { text: "CLAUDE.md guide", href: "/apps/guides/claude-md/" },
            " covers structuring instructions for both agents.",
          ],
        },
        {
          text: [
            "**Watch permissions and Claude Agent mode.** ",
            { text: "OpenCode permissions", href: oc + "permissions/" },
            " evaluate rules in order so the last match wins. ",
            {
              text: "OpenCode’s Claude Agent docs",
              href: oc + "claude-agent/",
            },
            " state that Claude Agent passes OpenCode’s agent prompt, AGENTS.md, skills, tools, permissions and MCP instructions, and does not load Claude Code’s own settings, CLAUDE.md files, hooks, MCP servers, skills or memory (we did not test a signed-in Claude Agent session, so keep AGENTS.md if you rely on Claude Agent).",
          ],
        },
      ],
    },
  ],
  performance: {
    ungraded: true,
    summary:
      "**Local tool-loop overhead only (no AI model running):** Claude Code was faster on large scripted file batches; code search was nearly tied. Live-model thinking time dominates real tasks (see the Vals AI benchmark above).",
    text: {
      scope:
        "Scripted local file/search loop overhead only (Claude Code 2.1.355 vs OpenCode 2.6.7, no AI model).",
      method: overheadMethod,
      limits:
        "Ungraded reference only; does not measure live-model coding speed or answer quality.",
      evidence: speedEvidence,
    },
    trial: {
      summary:
        "Local interface and tool-loop overhead on scripted batches with no AI model running.",
      method: overheadMethod,
      source: speedEvidence,
      images: [],
      runs: [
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
      ],
    },
  },
  prices:
    "OpenCode is free and open source; you pay only for the model provider or plan you connect, and free hosted models are available. Claude Code requires a paid Claude plan starting at $20 a month (Pro) or separate Anthropic API billing, and chat and coding share a subscription allowance.",
  related: [
    {
      name: "OpenCode review",
      path: "/apps/reviews/opencode/",
      icon: "/store-preview/icons/opencode.png",
    },
    {
      name: "Claude Code alternatives",
      path: "/apps/alternatives/claude-code/",
      icon: "/store-preview/brands/claude-code.png",
    },
    {
      name: "OpenCode vs Pi",
      path: "/apps/guides/opencode-vs-pi/",
      icon: "/store-preview/icons/pi.svg",
    },
    {
      name: "CLAUDE.md examples and best practices",
      path: "/apps/guides/claude-md/",
      icon: "/store-preview/brands/claude-code.png",
    },
  ],
  method: [
    [
      "We checked features against both makers’ official documentation and OpenCode’s public repository in December 2026. The four paired terminal recordings capture real OpenCode 2.7.0 and Claude Code 2.1.358 running in Ghostty 1.4.0 at an identical 960×600 interior scale inside a clean sample repository, using local interactive controls without faked model replies.",
    ],
    [
      "Independent benchmark scores come from the ",
      {
        text: "Vals AI harness benchmark",
        href: "https://www.vals.ai/benchmarks/harness-benchmark",
      },
      " (155 coding tasks at medium reasoning effort, stock harnesses without extensions: OpenCode 1.18.29 and Claude Code 2.1.332 running Claude Opus 5.5). Both scores have overlapping standard errors (±3.26% and ±3.37%), and costs are reported as average API cost in USD per test.",
    ],
    [
      "Interface overhead timings come from our December 25, 2026 scripted terminal runs on an M4 Mac mini with no AI model running (",
      { text: "see full runs and method", href: speedEvidence },
      ") and are shown ungraded so client loop overhead is not confused with live model turnaround.",
    ],
    [
      "User feedback counts come from verified firsthand community reports across 8 forums for OpenCode and 29 forums for Claude Code. Active development counts merged code changes over 26 weeks for OpenCode and announced monthly improvements over 12 months for Claude Code.",
    ],
  ],
};
