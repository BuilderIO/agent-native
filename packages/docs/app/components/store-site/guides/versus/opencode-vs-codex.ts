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
);

const cxDesktopModels = clip(
  "codex-desktop-models",
  "Codex inside the ChatGPT desktop app in a continuous walkthrough: moving the cursor to the model picker, opening the OpenAI model list, switching from GPT-6.3 Astra to GPT-6.2 Sol in chat, then opening the Changes diff pane.",
  600,
  960,
);

const ocDesktopReview = clip(
  "opencode-desktop-review",
  "OpenCode Desktop opening the Files Changed review pane beside the chat, showing Git diffs for retry.py and test_retry.py.",
  800,
  1280,
);

const cxDesktopReview = clip(
  "codex-desktop-review",
  "Codex inside the ChatGPT desktop app opening the Changes diff pane beside the chat, with Revert all, Stage all and Changed files controls.",
  800,
  1280,
);

const ocCliFix = clip(
  "opencode-fix",
  "OpenCode terminal UI editing retry.py, adding test_caps_at_max_seconds in test_retry.py and passing all four Python unit tests using a local Ollama model.",
  500,
  760,
);

const cxCliFix = clip(
  "codex-fix",
  "Codex CLI editing retry.py, adding test_caps_at_max_seconds in test_retry.py and passing all four Python unit tests inside its workspace-write sandbox using the same local Ollama model.",
  500,
  760,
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
    "**OpenCode** for moving between OpenAI, Claude, Gemini and local models.\n**Codex** for OpenAI models, with a built-in sandbox and jobs that run in the cloud.",
  interfaceIntro:
    "In the desktop apps, you pick a model beside the chat, then review the changes before you keep them.",
  interfaceModes: [
    {
      id: "desktop",
      label: "Desktop",
      intro:
        "Both let you pick a model and review changes beside the chat. OpenCode’s menu mixes local models with other companies’. Codex shows OpenAI’s.",
      clips: [ocDesktopModels, cxDesktopModels],
    },
    {
      id: "terminal",
      label: "Terminal",
      intro:
        "In a Git project, OpenCode can undo file edits along with the chat. Codex runs its commands in a sandbox from the start.",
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
        "Running a small local model.",
      ),
      interfaceClip: ocDesktopModels,
      text: {
        intro:
          "OpenCode lets you use your ChatGPT plan for one job, then Claude, Gemini or a local model for the next.",
        good: [
          "**You’re not tied to one AI company.** Add API keys for hosted models, or use the ones you already run in Ollama, LM Studio or vLLM.",
          "**Undo can bring your files back too.** In the terminal, /undo rewinds the chat and its edits in a Git project.",
        ],
        bad: [
          "**There’s no sandbox.** By default, OpenCode runs most commands without asking, and they can change files outside your project.",
          "**There’s no cloud to hand work to.** Overnight jobs need a computer that stays on.",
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
        "Running GPT-6.3 Astra, a much larger hosted model. Waiting time shortened.",
      ),
      interfaceClip: cxDesktopModels,
      text: {
        intro:
          "Codex is OpenAI’s own coding agent. With an eligible ChatGPT plan, you can use it in the terminal, the desktop app, your editor and the cloud.",
        good: [
          "**It starts in a sandbox.** Codex can edit your project. By default, its commands need approval to go online or change files outside the folders you allow.",
          "**It can work while your laptop sleeps.** Hand a job to Codex Cloud and review it later.",
        ],
        bad: [
          "**Undo in the terminal only rewinds the chat.** Press Esc twice and your files stay changed.",
          "**It’s built around OpenAI’s models.** Using another company’s takes more setup than it does in OpenCode.",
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
  gridIntro: "The first four rows are the ones most likely to decide it.",
  grid: {
    apps: ["OpenCode", "Codex"],
    rows: [
      {
        id: "providers",
        name: "Switch across AI providers",
        values: ["verified", "partial"],
        note: `OpenCode reads the [models.dev catalog](https://models.dev/) and auto-discovers local Ollama, LM Studio and vLLM. Codex centers on OpenAI models and adds Amazon Bedrock, Google Cloud Vertex AI, OpenAI-compatible gateways and local Ollama or LM Studio via --oss.`,
        sources: [ocProviders, codexAuth],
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
        note: `OpenCode’s CLI [/undo and /redo](${ocSnapshots}) revert message file edits via Git snapshots (Git required; skips ignored files and untracked files over 2 MiB; does not reverse shell side effects). Codex’s [ChatGPT desktop review pane](${codexCodeReview}) supports Revert all, file or hunk for Git projects, while Codex CLI Esc-Esc only edits and forks chat.`,
        sources: [ocSnapshots, codexCodeReview],
      },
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
      "**Codex reads and edits files faster.** You probably won’t notice, because you’ll spend most of the time waiting for the model.",
    text: {
      scope: "We don’t grade these times. They leave out the wait for the AI.",
      method: speedMethod,
      limits:
        "The clips at the top use different models, so don’t compare their speed. The benchmark below uses the same model in both.",
      evidence: speedEvidence,
    },
    trial: {
      summary: "Time each app adds, without an AI model.",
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
      id: "sandbox",
      heading: "What can it touch on your computer?",
      blocks: [
        {
          text: [
            "**Codex starts in a sandbox.** It can edit files in your project. By default, its commands ",
            { text: "need approval", href: codexSandbox },
            " to go online or change files outside the folders you allow.",
          ],
        },
        {
          text: [
            "OpenCode starts open. It runs most commands without asking and can change files outside your project. It asks before it opens a .env file, where passwords often live, but a command it runs can still read one. You can ",
            { text: "add rules", href: ocPermissions },
            " to make it ask more often.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "undo",
      heading: "Can you undo a bad edit?",
      blocks: [
        {
          text: [
            "**In the terminal, only OpenCode puts your files back.** In a Git project, ",
            { text: "/undo", href: ocSnapshots },
            " rewinds its edits along with the chat. In Codex, you’d restore them yourself with Git.",
          ],
        },
        {
          text: [
            "The Codex desktop app does better. In a Git project, it can ",
            {
              text: "revert everything, one file or a single change",
              href: codexCodeReview,
            },
            ".",
          ],
        },
        {
          text: [
            "Commit anything you can’t lose, even in OpenCode. Undo only covers the folder you opened, and it can’t take back everything a command did.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "cloud",
      heading: "Can it keep working with your laptop closed?",
      blocks: [
        {
          text: [
            "**Codex can, with an eligible ChatGPT plan.** ",
            { text: "Codex Cloud", href: codexCloud },
            " runs the job on OpenAI’s servers. Check on it from your phone, ask for changes, then open a pull request. An API key won’t get you in.",
          ],
        },
        {
          text: [
            "With OpenCode, you supply the computer. ",
            { text: "Run its server", href: oc + "cli/web/" },
            " on a machine that stays on, then open it in a browser.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "where",
      heading: "Where will you use it?",
      clip: clip(
        "codex-plan",
        "Codex CLI switching to Plan mode, outlining case-insensitive Retry-After header name matching in retry.py and prompting whether to implement the plan.",
      ),
      blocks: [
        {
          text: [
            "**In a code editor, Codex is further along.** OpenAI has ",
            { text: "one extension", href: codexIdeExt },
            " for VS Code, Cursor and Windsurf. OpenCode’s ",
            { text: "VS Code panel", href: ocIdeBeta },
            " is still in beta.",
          ],
        },
        {
          text: [
            "Both have a terminal app and a desktop app where you review changes beside the chat. ",
            {
              text: "OpenCode’s desktop app",
              href: "https://opencode.ai/desktop",
            },
            " is open source. Codex lives inside the ",
            { text: "ChatGPT app", href: codexApp },
            ", which isn’t, and its Linux version is still a preview.",
          ],
        },
        {
          text: [
            "Press Shift+Tab in either terminal to ",
            { text: "plan", href: codexCommands },
            " before you let it edit your project. OpenCode also lets you ",
            {
              text: "plan with one model and build with another",
              href: ocAgents,
            },
            ".",
          ],
        },
      ],
    },
  ],
  prices:
    "**Both apps are free, and so are local models.** ChatGPT Plus ($20 a month) and Pro work in either one.\n\nCodex also takes ChatGPT Business, and you can buy credits when you hit a limit. The free ChatGPT plan only gets GPT-6 Luna in the desktop app, and that’s still rolling out. You can also pay as you go with an API key.\n\nOpenCode has some free hosted models, Go plans from $10 a month, and takes other companies’ API keys.",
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
    "If you’re happy with OpenAI’s models, **start with Codex**. It finished sooner when both used the same model, it starts in a sandbox, and it can keep working after you close your laptop.\n\n**Choose OpenCode** if you don’t want to depend on one AI company. When a better model comes out somewhere else, you can switch to it and keep the same app.\n\nYou don’t have to choose one. Your ChatGPT Plus or Pro plan works in both.",
};
