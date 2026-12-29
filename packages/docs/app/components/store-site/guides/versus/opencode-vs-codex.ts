// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { codexGuide } from "../../task-pages";
import type { VersusGuide } from "./types";

const evidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/opencode-codex";
const speedEvidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/coding-agents";

const oc = "https://opencode.ai/docs/";
const ocProviders = oc + "providers/";
const ocPermissions = oc + "permissions/";
const ocAgents = oc + "agents/";
const ocPlugins = oc + "plugins/";
const ocSnapshots = oc + "snapshots/";
const ocWeb = oc + "cli/web/";
const ocMcp = oc + "mcp-servers/";
const ocIdeBeta =
  "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2";
const ocIdeV1 =
  "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode";

const codexHome = "https://openai.com/codex/";
const codexApp = "https://learn.chatgpt.com/docs/app";
const codexCli = "https://learn.chatgpt.com/docs/codex/cli";
const codexIde = "https://learn.chatgpt.com/docs/codex/ide";
const codexIdeExt =
  "https://marketplace.visualstudio.com/items?itemName=openai.chatgpt";
const codexAuth = "https://learn.chatgpt.com/docs/auth";
const codexPricing = "https://learn.chatgpt.com/docs/pricing";
const codexSandbox = "https://learn.chatgpt.com/docs/sandboxing";
const codexCloud = "https://learn.chatgpt.com/docs/cloud";
const codexCommands = "https://learn.chatgpt.com/docs/developer-commands";
const codexSubagents =
  "https://learn.chatgpt.com/docs/agent-configuration/subagents";
const codexMcp = "https://learn.chatgpt.com/docs/extend/mcp?surface=cli";
const codexPlugins = "https://learn.chatgpt.com/docs/plugins";

const speedMethod =
  "On December 25, 2026, we ran Codex CLI 0.180.0 and OpenCode 2.6.7 in a terminal on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2. Each app ran three rounds against a local server sending scripted replies so no AI model thinking time was included. Each app read and edited 40 VS Code TypeScript files, read 200 more files one at a time, and searched Git’s source code for 100 phrases in five batches of 20. Each round used a fresh profile and a fresh copy of the project.";

const clipMethod =
  "On December 29, 2026, we recorded paired terminal runs of OpenCode v2.7.0 and Codex CLI 0.180.0 on the same Apple M4 Mac using the same local model (qwen3:4b-instruct-2507-q4_K_M on Ollama v0.40.26, 16,384-token context, no account sign-in) against clean copies of a small Python retry repository. A shared one-line AGENTS.md file in the sample repo told the local model to edit files with its edit tool or a shell heredoc rather than apply_patch. Each clip speeds up the middle model-working stretch so the full turn fits in 12 to 15 seconds.";

function clip(
  name: string,
  alt: string,
  height = 500,
  width = 760,
  caption?: string,
) {
  const path = "/store-preview/guides/opencode-vs-codex/" + name;
  return {
    src: path + ".mp4",
    poster: path + ".webp",
    width,
    height,
    alt,
    ...(caption && { caption }),
  };
}

const time = (task: string, ms: number[]) => ({
  task,
  ms,
  attempts: 3,
  rounds: [1, 2, 3],
});

export const openCodeVsCodex: VersusGuide = {
  ...codexGuide,
  slug: "opencode-vs-codex",
  heading: "OpenCode vs Codex",
  lead: "Both OpenCode and Codex run in the terminal, ship a desktop app and accept a ChatGPT Plus or Pro sign-in. **OpenCode gives you broad model choice** across providers and local runtimes, plus built-in file undo. **Codex gives you first-party OpenAI integration**, a default OS sandbox and hosted cloud tasks.",
  quickTake:
    "**Choose OpenCode** if you switch between Claude, Gemini, GPT and local models, want Git-backed file undo or want an open-source desktop app.\n**Choose Codex** if you build mainly on OpenAI models and want a default OS sandbox, Codex inside the ChatGPT desktop app and hosted cloud tasks.",
  interfaceIntro:
    "Both agents include a read-only planning mode in the terminal. OpenCode switches between Build and Plan with Shift+Tab and can assign a separate model to each. Codex enters Plan mode with /plan and keeps file writes off until you approve or switch back.",
  apps: [
    {
      id: "opencode",
      name: "OpenCode",
      opening: clip(
        "opencode-fix",
        "OpenCode edits retry.py and runs Python unit tests in the terminal using a local Ollama model.",
        500,
        760,
        "OpenCode v2.7.0 in the terminal with local qwen3:4b-instruct (sped up during model work).",
      ),
      interfaceClip: clip(
        "opencode-plan",
        "OpenCode outlines a read-only plan for case-insensitive Retry-After matching in retry.py without editing files.",
        500,
        760,
        "OpenCode v2.7.0 answering the read-only planning prompt with local qwen3:4b-instruct.",
      ),
      text: {
        intro:
          "OpenCode is a free, MIT-licensed coding agent built around model choice. You can pair a ChatGPT Plus or Pro sign-in with OpenCode Go, Anthropic, Google, API keys or local Ollama models in one workspace.",
        good: [
          "**Broad provider and local model support.** OpenCode reads the models.dev catalog (330 providers and 10,882 models) and discovers local Ollama, LM Studio and vLLM servers without extra config.",
          "**Git-backed file undo and open-source desktop app.** /undo and /redo revert file edits in Git repos, and OpenCode Desktop puts a diff review panel beside the chat on macOS, Windows and Linux.",
        ],
        bad: [
          "**Allow-by-default permissions and no OS sandbox.** OpenCode permits most commands by default (prompting on .env files, not on directories outside the repo) and relies on rules rather than an OS sandbox.",
          "**No hosted cloud runner and a heavier harness.** Overnight jobs require self-hosting OpenCode’s server, and its VS Code panel is still in beta.",
        ],
        clip: {
          src: "/store-preview/guides/opencode-vs-pi/opencode-gui-review-desktop.mp4",
          poster:
            "/store-preview/guides/opencode-vs-pi/opencode-gui-review-desktop.webp",
          width: 1280,
          height: 710,
          alt: "OpenCode Desktop showing diffs beside the conversation and filtering records in its preview.",
          caption:
            "OpenCode Desktop v2.7.0 from the publisher. Review sits beside the chat.",
        },
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "I use only OpenCode free models and occasional 20$ sub from OpenAi or Anthropic. And get complete/working products out of them.",
            source: "TiredOfLife on Hacker News",
            url: "https://news.ycombinator.com/item?id=50016853",
          },
          {
            kind: "bad",
            text: "I do not know why but opencode pushes CPU usage to very high",
            source: "wg0 on Hacker News",
            url: "https://news.ycombinator.com/item?id=49808112",
          },
        ],
      },
    },
    {
      id: "codex",
      name: "Codex",
      outside: {
        icon: "codex-cli.png",
        href: codexHome,
        action: "Visit Codex",
        price: {
          label: "Free app, AI may cost extra",
          note: "Codex CLI is open source and free to install. OpenAI models use a ChatGPT Plus, Pro or Business plan or a separately billed API key; local Ollama and LM Studio models need neither.",
          url: codexPricing,
        },
      },
      reports: {
        name: "Codex",
        period: "November 1 to December 29, 2026",
        sources: [{ label: "Hacker News", counts: [14, 4, 13] }],
        href: evidence + "#codex-user-feedback",
        love: "Developers praise Codex’s reliability on OpenAI models, lower cost than heavy alternatives and hosted Codex Cloud sessions.",
        miss: "Critics cite missing cloud data deletion controls, uneven desktop editor polish and sudden permission or policy refusals.",
      },
      opening: clip(
        "codex-fix",
        "Codex CLI edits retry.py and runs Python unit tests inside its workspace-write sandbox using the same local Ollama model.",
        500,
        760,
        "Codex CLI 0.180.0 with local qwen3:4b-instruct (--oss, sped up during model work).",
      ),
      interfaceClip: clip(
        "codex-plan",
        "Codex CLI switches into /plan mode and outlines a read-only plan for retry.py without editing files.",
        500,
        760,
        "Codex CLI 0.180.0 /plan mode with the same local model.",
      ),
      text: {
        intro:
          "Codex pairs an open-source Rust terminal CLI with OpenAI’s ChatGPT desktop app, official IDE extension and hosted Codex Cloud under one ChatGPT account.",
        good: [
          "**Default OS sandbox and faster harness.** Commands run inside a workspace-write OS sandbox (Seatbelt on macOS, bubblewrap on Linux, native sandboxing on Windows) with on-request CLI approvals, and Codex CLI finished scripted file batches much faster than OpenCode.",
          "**Hosted Codex Cloud and one-account desktop plus IDE suite.** Eligible ChatGPT plans cover CLI, Codex in the ChatGPT desktop app, the official VS Code/Cursor/Windsurf extension and background cloud tasks with PR review.",
        ],
        bad: [
          "**No built-in file undo.** Pressing Esc twice rewinds the conversation only; reverting modified files requires Git.",
          "**OpenAI-centered plans and closed desktop app.** ChatGPT Free and Go only unlock GPT-6 Luna in the desktop app, API keys exclude Codex Cloud, and the ChatGPT desktop client is closed source.",
        ],
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "All the work was done inside a codex cloud session, which worked way better than I had expected.",
            source: "datadrivenangel on Hacker News",
            url: "https://news.ycombinator.com/item?id=50905925",
          },
          {
            kind: "bad",
            text: "The problem I have with OpenAI is that I once tried their Codex Cloud tool and now my data sits on their server and they offer no way to delete it.",
            source: "UpToTheSky on Hacker News",
            url: "https://news.ycombinator.com/item?id=51100865",
          },
        ],
      },
    },
  ],
  gridIntro:
    "Both agents cover interactive terminal coding, desktop review, Plan mode, subagents, MCP servers and ChatGPT Plus or Pro sign-in. The sharpest gaps are OS sandboxing and hosted cloud tasks for Codex versus multi-provider model freedom and built-in file undo for OpenCode.",
  grid: {
    apps: ["OpenCode", "Codex"],
    rows: [
      {
        id: "terminal",
        name: "Interactive terminal chat",
        values: ["verified", "verified"],
        sources: [oc + "cli/tui/", codexCli],
      },
      {
        id: "desktop",
        name: "Desktop app",
        values: ["verified", "verified"],
        note: `OpenCode ships an open-source desktop app for macOS, Windows and Linux with built-in Review and Browser panels. OpenAI folded the standalone Codex desktop client into the [ChatGPT desktop app](${codexApp}) (select Codex in the sidebar; closed source, with Linux in preview).`,
        sources: ["https://opencode.ai/desktop", codexApp],
      },
      {
        id: "ide",
        name: "Official IDE extension",
        values: ["partial", "verified"],
        note: `OpenCode’s current VS Code chat panel ([OpenCode Beta](${ocIdeBeta}), alongside [v1](${ocIdeV1})) is still in beta. Codex ships OpenAI’s official [VS Code, Cursor and Windsurf extension](${codexIdeExt}).`,
        sources: [ocIdeBeta, codexIde],
      },
      {
        id: "providers",
        name: "Switch across AI providers",
        values: ["verified", "partial"],
        note: `OpenCode ships the [models.dev catalog](https://models.dev/) (330 providers and 10,882 models) and auto-discovers local Ollama, LM Studio and vLLM. Codex centers on OpenAI models and adds built-in Amazon Bedrock, Google Cloud Vertex AI, OpenAI-compatible gateways and local Ollama or LM Studio via --oss.`,
        sources: [ocProviders, codexAuth],
      },
      {
        id: "chatgpt-signin",
        name: "Sign in with a ChatGPT plan",
        values: ["verified", "verified"],
        note: `Both agents accept a ChatGPT Plus or Pro login. In OpenCode, connect it via /connect -> OpenAI -> Sign in with ChatGPT. In Codex, the same login also unlocks the ChatGPT desktop app, IDE extension and Codex Cloud.`,
        sources: [ocProviders, codexAuth],
      },
      {
        id: "plan",
        name: "Built-in planning mode",
        values: ["verified", "verified"],
        note: `OpenCode switches between Plan and Build with Shift+Tab and lets each mode use a different model. Codex switches into read-only planning with /plan.`,
        sources: [ocAgents, codexCommands],
      },
      {
        id: "subagents",
        name: "Subagents",
        values: ["verified", "verified"],
        note: `OpenCode supports built-in and Markdown-defined subagents with per-agent model choices. Codex supports multi-agent workflows and subagents in the CLI and desktop app.`,
        sources: [ocAgents, codexSubagents],
      },
      {
        id: "sandbox",
        name: "Built-in OS command sandbox",
        values: ["missing", "verified"],
        note: `OpenCode relies on allow, ask and deny permission rules without an OS sandbox. Codex runs shell commands in an OS-level workspace-write sandbox by default (Seatbelt on macOS, bubblewrap on Linux, native sandboxing on Windows).`,
        sources: [ocPermissions, codexSandbox],
      },
      {
        id: "cloud",
        name: "Hosted cloud tasks",
        values: ["partial", "verified"],
        note: `OpenCode supports remote sessions and /automation only if you self-host its server on a computer that stays on. Codex includes OpenAI-hosted [Codex Cloud](${codexCloud}) tasks, automatic PR reviews and Slack integration on eligible ChatGPT plans.`,
        sources: [ocWeb, codexCloud],
      },
      {
        id: "undo",
        name: "Undo a turn’s file changes",
        values: ["verified", "missing"],
        note: `OpenCode’s /undo and /redo revert file changes using Git snapshots (skipping ignored files and new files over 2 MB). Codex has no file undo command; pressing Esc twice rewinds the chat only, so Git is the way back for edited files.`,
        sources: [ocSnapshots, "https://github.com/openai/codex/issues/11626"],
      },
      {
        id: "mcp",
        name: "MCP servers, skills and plugins",
        values: ["verified", "verified"],
        note: `Both connect to MCP servers and support reusable skills, [OpenCode plugins](${ocPlugins}) and [Codex plugins](${codexPlugins}).`,
        sources: [ocMcp, codexMcp],
      },
    ],
  },
  performance: {
    summary:
      "Codex CLI finished large scripted file reads and edits much faster than OpenCode, while search times were close. Because scripted replies leave out model thinking time, real coding turns depend mostly on the model and prompt caching.",
    text: {
      scope: "Codex CLI 0.180.0 and OpenCode 2.6.7 on three scripted jobs without an AI model.",
      method: speedMethod,
      limits:
        "This test isolates each terminal harness and excludes model inference, startup and typing. See the matched-model Vals AI benchmark below for full coding tasks with a real model.",
      evidence: speedEvidence,
      shortLabels: {
        "Read and edit 40 VS Code files": "Read & edit 40 files",
        "Read 200 VS Code files": "Read 200 files",
        "Search Git’s source for 100 phrases": "Search 100 phrases",
      },
    },
    trial: {
      summary: "Harness time with scripted local replies (no AI model).",
      method: speedMethod,
      source: speedEvidence,
      images: [],
      runs: [
        {
          app: "OpenCode",
          tasks: [
            time("Read and edit 40 VS Code files", [13117, 13239, 12993]),
            time("Read 200 VS Code files", [30028, 30057, 30105]),
            time("Search Git’s source for 100 phrases", [4924, 4853, 4833]),
          ],
        },
        {
          app: "Codex",
          tasks: [
            time("Read and edit 40 VS Code files", [4125, 4167, 4185]),
            time("Read 200 VS Code files", [11071, 11084, 11016]),
            time("Search Git’s source for 100 phrases", [4468, 4563, 4487]),
          ],
        },
      ],
    },
  },
  stories: [
    {
      kind: "story",
      id: "desktop-cloud",
      heading: "CLI, desktop apps, IDE extensions and cloud tasks",
      blocks: [
        {
          text: [
            "**Both agents reach beyond the terminal, but they split on hosting and source access.** OpenCode ships an open-source desktop app for macOS, Windows and Linux with Review and Browser panels, plus a beta ",
            { text: "VS Code chat panel", href: ocIdeBeta },
            ". If you want remote or overnight tasks with your laptop closed, you run ",
            { text: "OpenCode’s standalone server", href: ocWeb },
            " on your own always-on machine.",
          ],
        },
        {
          text: [
            "OpenAI merged the standalone Codex app into the ",
            { text: "ChatGPT desktop app", href: codexApp },
            ", where Codex lives in the sidebar alongside local and cloud threads. Pair it with OpenAI’s official ",
            { text: "IDE extension", href: codexIdeExt },
            " for VS Code, Cursor and Windsurf, or delegate async work to ",
            { text: "Codex Cloud", href: codexCloud },
            " for background tasks, pull-request reviews and Slack handoffs.",
          ],
        },
        {
          images: [
            {
              label: "Codex in the ChatGPT desktop app (official OpenAI view)",
              src: "/store-preview/guides/opencode-vs-codex/codex-chatgpt-desktop.webp",
              alt: "Official OpenAI preview of the ChatGPT desktop app sidebar with Codex selected, pinned project tasks and recent background runs.",
              width: 1280,
              height: 1045,
            },
          ],
        },
      ],
      credit: [
        "Official OpenAI preview from ",
        { text: "openai.com/codex", href: codexHome },
        ".",
      ],
    },
    {
      kind: "story",
      id: "permissions-sandbox",
      heading: "Permissions, sandboxing and undoing edits",
      blocks: [
        {
          text: [
            "**Codex locks down shell commands first; OpenCode prioritizes easy recovery inside Git.** Codex CLI starts inside an OS-level workspace-write ",
            { text: "sandbox", href: codexSandbox },
            " with on-request approvals in the terminal and Approve for me in the ChatGPT desktop app. It does not include file-level undo, so committing before a broad change matters.",
          ],
        },
        {
          text: [
            "OpenCode starts allow-by-default under its ",
            { text: "permission rules", href: ocPermissions },
            ", prompting on .env files (while allowing .env.example) and applying the last matching rule in config, with no default prompt on external directories and no OS sandbox. In Git repositories, ",
            { text: "/undo and /redo", href: ocSnapshots },
            " step backward and forward through file snapshots automatically.",
          ],
        },
      ],
    },
  ],
  prices:
    "Both agents are free to install. ChatGPT Plus ($20/mo) and Pro ($100/$200/$500/mo) work in both, while OpenCode also supports OpenCode Go ($10/mo), Go Plus ($40/mo), free models, other subscriptions and BYOK across 330 providers. Local Ollama and LM Studio models run free in both.",
  method: [
    [clipMethod],
    [
      "We checked OpenCode v2.7.0 and Codex CLI 0.180.0 against their official documentation, public repositories (anomalyco/opencode and openai/codex) and Visual Studio Marketplace listings on December 29, 2026. OpenCode Desktop is open source; the ChatGPT desktop app and Codex Cloud are closed source, so their GitHub activity chart reflects openai/codex.",
    ],
    [
      "Codex user feedback comes from 31 distinct firsthand developer reports on Hacker News posted between November 1 and December 29, 2026 (14 positive, 4 mixed, 13 negative). ",
      { text: "See the sources, prompts and counts.", href: evidence },
    ],
    [
      "OpenCode’s user feedback and compatibility records carry over from its review. Harness overhead timings come from ",
      { text: "our coding-agents M4 measurements", href: speedEvidence },
      ". Matched-model coding scores come from the ",
      {
        text: "Vals AI Harness Benchmark",
        href: "https://www.vals.ai/benchmarks/harness-benchmark",
      },
      ".",
    ],
  ],
  related: [
    {
      name: "OpenCode review",
      path: "/apps/reviews/opencode/",
      icon: "/store-preview/icons/opencode.png",
    },
    {
      name: "OpenCode vs Pi",
      path: "/apps/guides/opencode-vs-pi/",
      icon: "/store-preview/icons/pi.svg",
    },
    {
      name: "Claude Code alternatives",
      path: "/apps/alternatives/claude-code/",
      icon: "/store-preview/icons/opencode.png",
    },
    {
      name: "T3 Code review",
      path: "/apps/reviews/t3/",
      icon: "/store-preview/icons/t3.png",
    },
  ],
};
