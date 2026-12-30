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
const codexCodeReview = "https://learn.chatgpt.com/docs/code-review";
const codexCommands = "https://learn.chatgpt.com/docs/developer-commands";
const codexSubagents =
  "https://learn.chatgpt.com/docs/agent-configuration/subagents";
const codexMcp = "https://learn.chatgpt.com/docs/extend/mcp?surface=cli";
const codexPlugins = "https://learn.chatgpt.com/docs/plugins";

const speedMethod =
  "On December 25, 2026, we ran Codex CLI 0.180.0 and OpenCode 2.6.7 in a terminal on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2. Each app ran three rounds against a local server sending scripted replies so no AI model thinking time was included. Each app read and edited 40 VS Code TypeScript files, read 200 more files one at a time, and searched Git’s source code for 100 phrases in five batches of 20. Each round used a fresh profile and a fresh copy of the project. Because scripted replies exclude real model thinking time and cover the CLI rather than desktop UI rendering, we show these timings without grading Performance.";

const desktopClipMethod =
  "On December 29, 2026, we recorded OpenCode Desktop v2.7.0 (on a clean Apple M4 macOS 26.6.2 machine with local Ollama qwen3:4b-instruct-2507-q4_K_M and OpenCode Free models, zero sign-in) and Codex inside the ChatGPT desktop app (26.1218.102019, on a clean synthetic repository with the sidebar hidden and ChatGPT account models) performing the same retry.py fix, continuous 960x600 model-picker walkthroughs and inline diff review. Because the two desktop fix captures used different models (local 4B vs hosted cloud), turn duration is not compared directly across those clips; the Vals AI table compares both harnesses on the same cloud model.";

const cliClipMethod =
  "We also recorded paired terminal runs of OpenCode v2.7.0 and Codex CLI 0.180.0 on the same Apple M4 Mac using the exact same local Ollama model (qwen3:4b-instruct-2507-q4_K_M, 16,384-token context, no sign-in) against fresh copies of ~/retry-helper. Both agents fixed next_delay_seconds(), added test_caps_at_max_seconds and passed all four unit tests, and both ran read-only Plan mode via Shift+Tab.";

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

const ocDesktopModels = clip(
  "opencode-desktop-models",
  "OpenCode Desktop in a continuous walkthrough: moving the cursor to the model picker, showing local Ollama and OpenCode Free options, switching models in chat, then clicking the review toggle to open Files Changed.",
  600,
  960,
  "OpenCode Desktop: pick across local Ollama and cloud providers, then open the review diff.",
);

const cxDesktopModels = clip(
  "codex-desktop-models",
  "Codex inside the ChatGPT desktop app in a continuous walkthrough: moving the cursor to the model picker, opening the OpenAI model list, switching from GPT-6.3 Astra to GPT-6.2 Sol in chat, then opening the Changes diff pane.",
  600,
  960,
  "Codex in the ChatGPT desktop app: switch OpenAI models and reasoning levels, then open Changes.",
);

const ocDesktopReview = clip(
  "opencode-desktop-review",
  "OpenCode Desktop opening the Files Changed review pane beside the chat, showing Git diffs for retry.py and test_retry.py.",
  800,
  1280,
  "OpenCode Desktop: Files Changed review pane beside the chat.",
);

const cxDesktopReview = clip(
  "codex-desktop-review",
  "Codex inside the ChatGPT desktop app opening the Changes diff pane beside the chat, with Revert all, Stage all and Changed files controls.",
  800,
  1280,
  "Codex in the ChatGPT desktop app: Changes diff pane with Revert all and Stage all.",
);

const ocCliFix = clip(
  "opencode-fix",
  "OpenCode terminal UI editing retry.py, adding test_caps_at_max_seconds in test_retry.py and passing all four Python unit tests using a local Ollama model.",
  500,
  760,
  "OpenCode in the terminal running a local Ollama model to apply the fix and verify the tests.",
);

const cxCliFix = clip(
  "codex-fix",
  "Codex CLI editing retry.py, adding test_caps_at_max_seconds in test_retry.py and passing all four Python unit tests inside its workspace-write sandbox using the same local Ollama model.",
  500,
  760,
  "Codex in the terminal running the same local Ollama model inside its workspace sandbox.",
);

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
  lead: "You can sign in to both with **the same ChatGPT account**. So what do you get from OpenAI’s own app?",
  quickTake:
    "**OpenCode** for switching between local and hosted models.\n**Codex** for handing work off to the cloud and sandboxing local commands by default.",
  interfaceIntro:
    "Switch between Desktop and Terminal below to compare how each handles model selection and code review.",
  interfaceModes: [
    {
      id: "desktop",
      label: "Desktop",
      intro:
        "Both put a model picker and diff view beside the chat. OpenCode opens one menu across local and cloud providers, while Codex stays inside your ChatGPT account’s OpenAI lineup.",
      clips: [ocDesktopModels, cxDesktopModels],
    },
    {
      id: "terminal",
      label: "Terminal",
      intro:
        "Both finish the same local-model edit cleanly in the terminal. OpenCode leans into provider switching and Git-backed undo; Codex runs commands in a sandbox by default.",
      clips: [ocCliFix, cxCliFix],
    },
  ],
  apps: [
    {
      id: "opencode",
      name: "OpenCode",
      opening: clip(
        "opencode-desktop-fix",
        "OpenCode Desktop editing retry.py, adding test_caps_at_max_seconds in test_retry.py and running Python unit tests with a local Ollama model.",
        800,
        1280,
        "OpenCode Desktop applying a bug fix and running tests with a local Ollama model.",
      ),
      interfaceClip: ocDesktopModels,
      text: {
        intro:
          "OpenCode is an open-source coding agent built around model choice, combining a ChatGPT sign-in with other providers, API keys or local Ollama models in one workspace.",
        good: [
          "**Swap providers and local models freely.** Connect hosted APIs or let OpenCode auto-discover local Ollama, LM Studio and vLLM servers.",
          "**Open-source desktop app and terminal file undo.** Review diffs, preview in a browser tab or open a terminal beside chat on macOS, Windows and Linux, and revert turn edits with /undo in Git repos.",
        ],
        bad: [
          "**No OS command sandbox.** OpenCode allows most commands by default under permission rules (prompting on .env files, not external directories) rather than isolating shell runs.",
          "**No hosted cloud runner and beta editor panel.** Overnight background jobs require self-hosting OpenCode’s server, and its VS Code panel is still in beta.",
        ],
        clip: ocDesktopReview,
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "I use only OpenCode free models and occasional 20$ sub from OpenAi or Anthropic. And get complete/working products out of them.",
            emphasis: "get complete/working products out of them",
            source: "TiredOfLife on Hacker News",
            url: "https://news.ycombinator.com/item?id=50016853",
          },
          {
            kind: "bad",
            text: "I do not know why but opencode pushes CPU usage to very high",
            emphasis: "pushes CPU usage to very high",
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
          note: "Codex CLI is open source and free to install. OpenAI models use a ChatGPT Plus, Pro or Business plan (extendable with ChatGPT credits) or an API key; local Ollama and LM Studio models run free.",
          url: codexPricing,
        },
      },
      reports: {
        name: "Codex",
        period: "November 1 to December 29, 2026",
        sources: [{ label: "Hacker News", counts: [14, 4, 13] }],
        href: evidence + "#codex-user-feedback",
        love: "Developers praise Codex’s reliability on OpenAI models, lower cost than heavy alternatives and hosted Codex Cloud sessions.",
        miss: "Critics cite uneven desktop editor polish, Codex Cloud organization gaps and sudden policy or permission refusals.",
      },
      opening: clip(
        "codex-desktop-fix",
        "Codex inside the ChatGPT desktop app editing retry.py, adding test_caps_at_max_seconds in test_retry.py and passing all four Python unit tests.",
        540,
        864,
        "Codex in the ChatGPT desktop app applying the same bug fix and verifying the tests. Waiting time shortened.",
      ),
      interfaceClip: cxDesktopModels,
      text: {
        intro:
          "Codex connects an open-source terminal agent, the ChatGPT desktop app, OpenAI’s official editor extension and hosted cloud tasks under one ChatGPT account.",
        good: [
          "**Default workspace sandbox and desktop Git revert.** Shell commands start inside an OS sandbox on macOS, Linux and Windows, and the desktop Changes pane offers Revert all, file or hunk alongside Stage all.",
          "**Hosted cloud tasks under one plan.** Eligible ChatGPT plans cover the terminal, desktop app, official VS Code, Cursor and Windsurf extension and background cloud runs with PR review.",
        ],
        bad: [
          "**Terminal undo rewinds chat, not files.** Pressing Esc twice in the terminal edits and forks the conversation while leaving file rollbacks to Git.",
          "**Centered on OpenAI plans and a closed desktop app.** API keys exclude Codex Cloud, free-tier access is limited to GPT-6 Luna in the desktop app, and the ChatGPT desktop client is closed source.",
        ],
        clip: cxDesktopReview,
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "All the work was done inside a codex cloud session, which worked way better than I had expected.",
            emphasis: "worked way better than I had expected",
            source: "datadrivenangel on Hacker News",
            url: "https://news.ycombinator.com/item?id=50905925",
          },
          {
            kind: "bad",
            text: "the Codex desktop client’s rich text editor had a fun “bug of the week” for a bit... at one point the bottom of the control/view was occluded by blank space",
            emphasis: "bottom of the control/view was occluded",
            source: "nxobject on Hacker News",
            url: "https://news.ycombinator.com/item?id=50451241",
          },
        ],
      },
    },
  ],
  gridIntro:
    "Both cover desktop diff review, terminal chat, planning, subagents, MCP servers and ChatGPT sign-in.",
  grid: {
    apps: ["OpenCode", "Codex"],
    rows: [
      {
        id: "desktop",
        name: "Desktop app",
        values: ["verified", "verified"],
        note: `OpenCode ships an open-source desktop app for macOS, Windows and Linux with built-in Review, Browser and Terminal panes. OpenAI folded the standalone Codex client into the [ChatGPT desktop app](${codexApp}) (closed source, with Linux in preview).`,
        sources: ["https://opencode.ai/desktop", codexApp],
      },
      {
        id: "terminal",
        name: "Interactive terminal chat",
        values: ["verified", "verified"],
        sources: [oc + "cli/tui/", codexCli],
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
        note: `OpenCode reads the [models.dev catalog](https://models.dev/) and auto-discovers local Ollama, LM Studio and vLLM. Codex centers on OpenAI models and adds Amazon Bedrock, Google Cloud Vertex AI, OpenAI-compatible gateways and local Ollama or LM Studio via --oss.`,
        sources: [ocProviders, codexAuth],
      },
      {
        id: "chatgpt-signin",
        name: "Sign in with a ChatGPT plan",
        values: ["verified", "verified"],
        note: `Both agents accept a ChatGPT Plus or Pro login. In OpenCode, connect it via /connect -> OpenAI -> Sign in with ChatGPT (OpenCode’s docs list Plus and Pro, not Business). In Codex, Plus, Pro and Business (subject to workspace policy) unlock the CLI, ChatGPT desktop app, IDE extension and Codex Cloud.`,
        sources: [ocProviders, codexAuth],
      },
      {
        id: "plan",
        name: "Built-in planning mode",
        values: ["verified", "verified"],
        note: `Both toggle Plan mode in the terminal with Shift+Tab. OpenCode can assign a separate model to Plan and Build; Codex also accepts /plan and prompts before implementing.`,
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
        name: "Hosted background cloud tasks",
        values: ["missing", "verified"],
        note: `OpenCode is local or self-hosted (server and web UI). [Codex Cloud](${codexCloud}) runs isolated background tasks, PR reviews and Slack-triggered jobs on OpenAI infrastructure.`,
        sources: [oc + "cli/web/", codexCloud],
      },
      {
        id: "undo",
        name: "Undo edits in Git repos",
        values: ["verified", "partial"],
        note: `OpenCode’s CLI [/undo and /redo](${ocSnapshots}) revert message file edits via Git snapshots (Git required; skips ignored files and new files over 2 MB; does not reverse shell side effects). Codex’s [ChatGPT desktop review pane](${codexCodeReview}) supports Revert all, file or hunk for Git projects, while Codex CLI Esc-Esc only edits and forks chat.`,
        sources: [ocSnapshots, codexCodeReview],
      },
      {
        id: "extensibility",
        name: "MCP servers and plugins",
        values: ["verified", "verified"],
        note: `Both support local and remote MCP servers, reusable skills and plugins ([OpenCode plugins](${ocPlugins}); [Codex plugins](${codexPlugins})).`,
        sources: [ocMcp, codexMcp],
      },
    ],
  },
  performance: {
    ungraded: true,
    summary:
      "**Codex finished scripted file and search batches faster than OpenCode.** In real coding sessions, your model’s response speed will matter far more than client overhead.",
    text: {
      scope:
        "Shown ungraded: these local CLI batches exclude AI thinking time and do not measure desktop UI rendering.",
      method: speedMethod,
      limits:
        "In real coding sessions, model latency dominates, and the desktop hero clips above use different models (local Ollama in OpenCode vs hosted GPT-6.3 Astra Light in Codex). See the matched-model benchmark table below for an apples-to-apples cloud comparison.",
      evidence: speedEvidence,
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
      id: "desktop-apps",
      heading: "Desktop apps and inline review",
      blocks: [
        {
          text: [
            "**Both desktop apps put diff review beside the conversation, with different trade-offs.** ",
            { text: "OpenCode Desktop", href: "https://opencode.ai/desktop" },
            " is open source on macOS, Windows and Linux, pairing chat with Files Changed, an embedded Browser preview and a built-in Terminal tab.",
          ],
        },
        {
          text: [
            "OpenAI folded the standalone Codex client into the ",
            { text: "ChatGPT desktop app", href: codexApp },
            " (closed source, Linux in preview). Its Changes pane adds Git ",
            { text: "Revert all, file or hunk", href: codexCodeReview },
            " and Stage all controls alongside local worktrees and cloud threads.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "terminal-plan",
      heading: "Terminal Plan mode",
      clip: clip(
        "opencode-plan",
        "OpenCode terminal UI switching to Plan mode with Shift+Tab and outlining case-insensitive Retry-After header name matching in retry.py without editing files.",
        500,
        760,
        "OpenCode in read-only Plan mode (Shift+Tab) with a local model.",
      ),
      blocks: [
        {
          text: [
            "**Both terminal UIs toggle read-only Plan mode with Shift+Tab.** In ",
            { text: "OpenCode", href: ocAgents },
            ", Plan and Build are separate agents, so you can pair a stronger reasoning model for planning with a faster model for edits.",
          ],
        },
        {
          text: [
            "In ",
            { text: "Codex CLI", href: codexCommands },
            ", Shift+Tab or /plan enters Plan mode and finishes with an interactive menu asking whether to implement the plan before writing files.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "ide-extensions",
      heading: "IDE extensions",
      blocks: [
        {
          text: [
            "**Codex has the more mature official editor extension.** OpenAI ships one official ",
            { text: "Codex extension", href: codexIdeExt },
            " covering VS Code, Cursor and Windsurf under the same ChatGPT sign-in and workspace approvals.",
          ],
        },
        {
          text: [
            "OpenCode’s current VS Code chat panel (",
            { text: "OpenCode Beta", href: ocIdeBeta },
            ", alongside ",
            { text: "v1", href: ocIdeV1 },
            ") is still in beta, while its server mode lets editors and browsers attach to a running local session.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "cloud-sandbox-undo",
      heading: "Cloud tasks, sandboxing and undo",
      clip: clip(
        "codex-plan",
        "Codex CLI switching to Plan mode, outlining case-insensitive Retry-After header name matching in retry.py and prompting whether to implement the plan.",
        500,
        760,
        "Codex in read-only Plan mode (/plan or Shift+Tab) with the same local model.",
      ),
      blocks: [
        {
          text: [
            "**Codex leads on sandboxing and hosted background jobs.** ",
            { text: "Codex Cloud", href: codexCloud },
            " runs async tasks, PR reviews and Slack handoffs on OpenAI’s servers, and local commands start inside a workspace-write ",
            { text: "OS sandbox", href: codexSandbox },
            " with on-request CLI approvals.",
          ],
        },
        {
          text: [
            "**OpenCode leads on CLI-native undo.** OpenCode starts allow-by-default under ",
            { text: "permission rules", href: ocPermissions },
            " (prompting on .env files, not external folders) with no OS sandbox, while ",
            { text: "/undo and /redo", href: ocSnapshots },
            " revert message edits in Git repos (skipping ignored files and new files over 2 MB, without reversing shell side effects). Codex desktop adds Git ",
            { text: "Revert all, file or hunk", href: codexCodeReview },
            ", while Codex CLI Esc-Esc only forks chat.",
          ],
        },
      ],
    },
  ],
  prices:
    "Both apps are free to install and run local Ollama or LM Studio models free. ChatGPT Plus ($20/mo) and Pro sign-in works in both apps. Codex also includes ChatGPT Business (subject to workspace policy) and ChatGPT credits when you hit usage limits, while OpenCode adds free hosted models, optional OpenCode Go plans and bring-your-own API keys.",
  method: [
    [desktopClipMethod],
    [cliClipMethod],
    [
      "We checked OpenCode v2.7.0, Codex CLI 0.180.0 and the ChatGPT desktop app (26.1218.102019) against their official documentation, public repositories (anomalyco/opencode and openai/codex) and Visual Studio Marketplace listings on December 29, 2026. OpenCode Desktop is open source; the ChatGPT desktop app and Codex Cloud are closed source, so Codex’s GitHub activity chart reflects openai/codex. On that date, models.dev listed 330 providers and 10,882 models; ChatGPT Pro offered $100/$200/$500/mo tiers, ChatGPT Business started at $20/user/mo billed annually, ChatGPT Free and Go unlocked GPT-6 Luna in the desktop app (subject to rollout), and OpenCode offered Go ($10/mo) and Go Plus ($40/mo).",
    ],
    [
      "Codex user feedback comes from 31 distinct firsthand developer reports on Hacker News posted between November 1 and December 29, 2026 (14 positive, 4 mixed, 13 negative). ",
      { text: "See the sources, prompts and counts.", href: evidence },
    ],
    [
      "OpenCode’s user feedback and compatibility records carry over from its review. Scripted no-model CLI harness timings come from ",
      { text: "our coding-agents M4 measurements", href: speedEvidence },
      " and are shown ungraded. Matched-model coding scores come from the ",
      {
        text: "Vals AI Harness Benchmark",
        href: "https://www.vals.ai/benchmarks/harness-benchmark",
      },
      ", which evaluated 155 tasks at medium reasoning effort on older harness releases (OpenCode 1.18.29 and Codex 0.163.0).",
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
  recommendation:
    "If you already pay for ChatGPT and are happy with OpenAI’s models, we’d **start with Codex**. On our tested macOS default setup, it runs commands in a sandbox out of the box, so there’s less to configure.\n\nChoose OpenCode when you want models from another provider (using that provider’s plan or API key) or built-in terminal file undo.",
};
