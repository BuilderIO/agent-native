// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { zedVsCodeGuide } from "../../task-pages";
import { cursorTrial } from "../cursor-performance";
import type { VersusGuide } from "./types";

const zedDocs = "https://zed.dev/docs/";
const zedPricing = "https://zed.dev/docs/account/plans-and-pricing";
const vscodeDocs = "https://code.visualstudio.com/docs/";
const copilotPricing = "https://github.com/features/copilot/plans";
const speedEvidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md";
const feedbackEvidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/community/december/feedback-counts.json";

function clip(name: string, alt: string, caption?: string) {
  const path = "/store-preview/guides/zed-vs-vs-code/" + name;
  return {
    src: path + ".mp4",
    poster: path + ".webp",
    width: 1280,
    height: 800,
    alt,
    ...(caption && { caption }),
  };
}

const zedRun = cursorTrial.runs.find((run) => run.app === "Zed");
const vsCodeRun = cursorTrial.runs.find((run) => run.app === "VS Code");
if (!zedRun || !vsCodeRun) {
  throw new Error("Missing Zed or VS Code run in cursorTrial");
}

export const zedVsVsCode: VersusGuide = {
  ...zedVsCodeGuide,
  slug: "zed-vs-vs-code",
  heading: "Zed vs VS Code",
  lead: "Both are free code editors with Git, debugging, remote SSH and AI agent support. **Pick Zed if you want a quieter native editor that is much faster on huge files and lets you edit search results in place. Stay on VS Code if you depend on custom-panel extensions, 3-way merge resolution, Dev Containers or Jupyter notebooks.**",
  quickTake:
    "**Choose Zed** for **faster large-file edits**, editable multi-file search and a lighter workspace that still connects to Claude Code, Codex, Copilot or OpenCode.\n**Choose VS Code** for **custom-panel extensions, 3-way merge resolution, Dev Containers, Test Explorer and Jupyter notebooks**.",
  interfaceIntro:
    "You can bring the same coding agent to either editor, or use each editor’s built-in AI (Zed’s Agent Panel and edit predictions vs GitHub Copilot in VS Code). Below, the same OpenCode agent edits the same two React components side by side: inside Zed’s built-in Agent Panel on the left, and in a docked VS Code terminal panel on the right.",
  compatibility: "none",
  apps: [
    {
      id: "zed",
      name: "Zed",
      opening: clip(
        "zed-daily-edit",
        "Zed searching planLimit across a React project, editing the matching line directly inside the multi-file search buffer and saving.",
        "Editing a match directly inside Zed’s multi-file search results without opening each file tab.",
      ),
      interfaceClip: clip(
        "zed-agent-edit",
        "Zed running OpenCode in its built-in Agent Panel on the right while editing UsageMeter.tsx and BillingSummaryCard.tsx on the left.",
        "Bringing OpenCode into Zed’s built-in Agent Panel while UsageMeter.tsx updates live on the left.",
      ),
      text: {
        intro:
          "Zed is an open-source native code editor written in Rust that opens cleanly to your code with no account required. Project search, Git diffs and diagnostics open as editable multi-file buffers (VS Code also groups changed files in a multi-file diff editor, though not project search), and one setting hides every AI control.",
        good: [
          "**Fastest on huge files and editable multi-file buffers.** Zed led every large-file edit in our speed check and lets you fix matches right inside project search results or a scrollable side-by-side Git diff.",
          "**Open source with built-in or external AI.** Use Zed’s own Agent Panel and edit predictions, connect Claude Code, Codex, Copilot, OpenCode or a local Ollama model with no editor fee, or switch off AI completely.",
        ],
        bad: [
          "**No custom-panel extensions and a smaller catalog.** Zed extensions add languages, themes and tools, but cannot render custom UI panels such as a database client or visual preview, and VS Code extensions do not run in Zed.",
          "**Thinner tools for complex merges and notebooks.** Zed resolves merge conflicts inline as ours, theirs or both without a 3-way Result pane, and has no sidebar Test Explorer or full Jupyter notebook editor.",
        ],
        clip: clip(
          "zed-split-diff",
          "Zed showing uncommitted changes across BillingSummaryCard.tsx and UsageMeter.tsx together in one scrollable side-by-side Git diff.",
          "Reviewing uncommitted changes across multiple React files in one scrollable side-by-side Zed Git diff.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
            emphasis: "It just works, it doesn’t lag",
            source: "Hacker News, April 2026",
            url: "https://news.ycombinator.com/item?id=47952818",
          },
          {
            kind: "good",
            text: "It is super fast, intuitive to use and open source.",
            emphasis: "super fast, intuitive to use and open source",
            source: "Hacker News, November 2026",
            url: "https://news.ycombinator.com/item?id=50381494",
          },
          {
            kind: "bad",
            text: "I would love to port it to Zed, but I can’t because it’s a visualization extension with a custom webview.",
            emphasis: "but I can’t because it’s a visualization extension",
            source: "Hacker News, January 2026",
            url: "https://news.ycombinator.com/item?id=46506897",
          },
          {
            kind: "bad",
            text: "I love Zed for quick edits, but for reviewing big AI diffs I still prefer VS Code.",
            emphasis: "still prefer VS Code",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49871211",
          },
        ],
      },
    },
    {
      id: "vscode",
      name: "VS Code",
      outside: {
        icon: "../brands/vs-code.png",
        href: "https://code.visualstudio.com/",
        action: "Visit VS Code",
        price: {
          label: "Free",
          note: "Free desktop editor with no account required. Optional GitHub Copilot plans start at Free or $10/mo for Pro.",
          url: copilotPricing,
        },
      },
      reports: {
        name: "VS Code",
        period: "December 2026",
        sources: [],
        href: feedbackEvidence,
        love: "Developers praise the extension marketplace, Remote SSH, Dev Containers and instant setup for almost any language.",
        miss: "Critics cite higher memory use, sluggishness on large projects and crowded panels as extensions pile up.",
      },
      opening: clip(
        "vscode-daily-edit",
        "VS Code searching planLimit across a React project in the sidebar, opening App.tsx from the matches, updating the seat limit and saving.",
        "Searching planLimit in VS Code’s sidebar, jumping to App.tsx and editing the file directly.",
      ),
      interfaceClip: clip(
        "vscode-agent-edit",
        "VS Code running OpenCode in a right-docked panel while editing UsageMeter.tsx and BillingSummaryCard.tsx on the left.",
        "Running the same OpenCode prompt beside UsageMeter.tsx in VS Code while the file updates live.",
      ),
      text: {
        intro:
          "VS Code is the default workbench for most languages and teams. Its extension API supports full custom panels, debuggers, notebooks, Dev Containers and a built-in 3-way merge editor, alongside built-in GitHub Copilot and third-party coding agents.",
        good: [
          "**Unmatched extension ecosystem and rich panels.** Add database explorers, visual previews, Jupyter notebooks, Test Explorer and niche language tooling from the Marketplace.",
          "**Stronger built-in tools for teams and tricky merges.** Both editors handle merge conflicts, while VS Code’s 3-way Merge Editor adds an editable Result pane below Incoming and Current alongside mature Remote SSH and Dev Containers.",
        ],
        bad: [
          "**Heavier feel and slower on huge files.** Built on Electron, VS Code took much longer than Zed on multi-million-line file transforms and can feel crowded once extensions accumulate.",
          "**Proprietary Microsoft distribution.** The open core is MIT licensed, while Microsoft’s official build adds proprietary features and Marketplace licensing limits.",
        ],
        clip: clip(
          "vscode-merge-editor",
          "VS Code opening its built-in 3-way Merge Editor on a Git conflict in BillingSummaryCard.tsx and accepting a combination of both branches into the Result pane.",
          "Resolving a real two-branch conflict in VS Code’s built-in 3-way Merge Editor by combining both changes.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "VSCode over SSH kinda rocks honestly. I use it with my server all the time.",
            emphasis: "VSCode over SSH kinda rocks honestly",
            source: "Hacker News, December 2025",
            url: "https://news.ycombinator.com/item?id=46431829",
          },
          {
            kind: "good",
            text: "I could instantly get set up with most languages by installing an extension",
            emphasis: "instantly get set up with most languages",
            source: "Hacker News, April 2024",
            url: "https://news.ycombinator.com/item?id=40034438",
          },
          {
            kind: "bad",
            text: "still vscode is very far from being as snappy as (n)vim.",
            emphasis: "very far from being as snappy as (n)vim",
            source: "Hacker News, January 2024",
            url: "https://news.ycombinator.com/item?id=39127285",
          },
          {
            kind: "bad",
            text: "… sometimes the way it bogs down my system drives me bananas.",
            emphasis: "the way it bogs down my system drives me bananas",
            source: "Hacker News, April 2024",
            url: "https://news.ycombinator.com/item?id=40106312",
          },
        ],
      },
    },
  ],
  gridIntro:
    "Both cover everyday editing, Git, debugging, Remote SSH and bring-your-own AI agents. Zed leads on editable multi-file search, built-in live collaboration and a fully open-source desktop build; VS Code leads on custom-panel extensions, 3-way merge conflicts, Dev Containers, notebooks, Test Explorer and browser access.",
  grid: {
    apps: ["Zed", "VS Code"],
    rows: [
      {
        id: "multi-file",
        name: "Edit search results across files in one view",
        values: ["verified", "partial"],
        note: "Zed opens search results in an editable multibuffer so you can inspect context and edit matches inline. VS Code groups changed files in a multi-file diff editor, while project search jumps into each file.",
        sources: [
          zedDocs + "multibuffers",
          "https://code.visualstudio.com/updates/v1_85",
        ],
      },
      {
        id: "panels",
        name: "Extensions with custom UI panels",
        values: ["missing", "verified"],
        note: "VS Code extensions can render full custom webview panels such as database browsers, API clients and live previews. Zed extensions add languages, themes and tools without custom UI panels.",
        sources: [
          zedDocs + "extensions/developing-extensions",
          "https://code.visualstudio.com/api/extension-guides/webview",
        ],
      },
      {
        id: "agents",
        name: "Bring your own coding agent",
        values: ["verified", "verified"],
        note: "Both run Claude Code, Codex, Copilot, OpenCode or local models through Ollama without an extra editor fee. Zed integrates external agents in its Agent Panel via ACP; VS Code runs them via extensions or integrated terminals.",
        sources: [
          zedDocs + "ai/external-agents",
          vscodeDocs + "agents/run/agent-harnesses",
        ],
      },
      {
        id: "ai-off",
        name: "Turn off all built-in AI",
        values: ["verified", "verified"],
        note: "One setting hides every built-in AI panel and suggestion in either editor without affecting editing, Git or debugging.",
        sources: [zedDocs + "ai/quick-start", vscodeDocs + "setup/copilot"],
      },
      {
        id: "merge",
        name: "3-way merge conflict editor",
        values: ["partial", "verified"],
        note: "VS Code’s built-in Merge Editor places Incoming and Current above an editable Result so you can combine parts of both branches. Zed resolves conflicts inline as ours, theirs or both.",
        sources: [
          zedDocs + "git",
          vscodeDocs + "sourcecontrol/merge-conflicts",
        ],
      },
      {
        id: "containers",
        name: "Dev Containers",
        values: ["partial", "verified"],
        note: "VS Code’s Dev Containers workflow is mature and automatic. Zed’s dev container support is still in development and asks you to restart the container manually after config changes.",
        sources: [
          zedDocs + "dev-containers",
          vscodeDocs + "devcontainers/containers",
        ],
      },
      {
        id: "tests",
        name: "Sidebar Test Explorer",
        values: ["partial", "verified"],
        note: "VS Code lists tests, pass/fail history and re-run controls in a dedicated Testing sidebar. Zed runs tests beside their code via tasks with no tree sidebar.",
        sources: [zedDocs + "tasks", vscodeDocs + "debugtest/testing"],
      },
      {
        id: "notebooks",
        name: "Jupyter notebooks",
        values: ["partial", "verified"],
        note: "VS Code edits and runs .ipynb notebooks cleanly with Microsoft’s free Jupyter extension. Zed runs code cells inline in normal scripts via its REPL without a full notebook editor.",
        sources: [
          zedDocs + "repl",
          vscodeDocs + "datascience/jupyter-notebooks",
        ],
      },
      {
        id: "remote",
        name: "Remote SSH development",
        values: ["verified", "verified"],
        note: "Both open and edit projects on remote Linux or macOS servers directly from the desktop app.",
        sources: [zedDocs + "remote-development", vscodeDocs + "remote/ssh"],
      },
      {
        id: "collab",
        name: "Live collaboration",
        values: ["verified", "verified"],
        note: "Zed includes real-time shared buffers, channels and voice built in. VS Code adds shared sessions via Microsoft’s free Live Share extension.",
        sources: [
          zedDocs + "collaboration/overview",
          "https://marketplace.visualstudio.com/items?itemName=MS-vsliveshare.vsliveshare",
        ],
      },
      {
        id: "vim",
        name: "Vim mode",
        values: ["verified", "verified"],
        note: "Zed ships Vim keybindings natively. VS Code adds Vim motions via its free Vim extension.",
        sources: [
          zedDocs + "vim",
          "https://marketplace.visualstudio.com/items?itemName=vscodevim.vim",
        ],
      },
      {
        id: "open-source",
        name: "Fully open-source desktop build",
        values: ["verified", "partial"],
        note: "Zed’s desktop app is open source (GPL/Apache). VS Code’s core is MIT open source, while Microsoft’s official download adds proprietary parts and Marketplace terms.",
        sources: [
          "https://github.com/zed-industries/zed",
          "https://github.com/microsoft/vscode",
        ],
      },
    ],
  },
  performance: {
    summary:
      "**Zed finished all three large-file edits far faster than VS Code.** Sorting and saving 800,000 lines took a fraction of a second in Zed compared with over two seconds in VS Code. These timings cover huge single-file transforms only, not cold startup, typing latency or AI speed.",
    text: {
      scope:
        "Large-file edits on signed-out desktop builds (three rounds per job, alternating order).",
      method: cursorTrial.method,
      limits:
        "This test covers sorting, uppercasing and deduplicating large single files (27 to 49 MB). It does not measure cold startup, multi-file workspace indexing, language-server speed, typing latency or AI response time.",
      evidence: speedEvidence,
      shortLabels: {
        "Sort 800,000 lines and save": "Sort 800k lines",
        "Change 49 MB of text to uppercase and save": "Uppercase 49 MB",
        "Remove duplicate lines from 5,440,000 lines and save":
          "Dedupe 5.44M lines",
      },
    },
    trial: {
      ...cursorTrial,
      summary:
        "Zed finished all three large-file jobs in 135 to 353 ms, while VS Code took 1.04 to 2.55 seconds on the same files.",
      runs: [zedRun, vsCodeRun],
    },
  },
  stories: [
    {
      kind: "story",
      id: "what-youd-miss-from-vs-code",
      heading: "What you’d miss from VS Code",
      blocks: [
        {
          text: [
            "**Custom-panel extensions are the clearest gap.** VS Code’s webview API hosts database browsers, API clients, visual previews and framework inspectors inside the editor. Zed’s extensions add languages, themes, slash commands and MCP servers, but cannot draw custom UI panels, so check the ",
            {
              text: "Zed extension catalog",
              href: "https://zed.dev/extensions",
            },
            " before switching a team.",
          ],
        },
        {
          text: [
            "**Workflows where VS Code still goes further:** combining overlapping branch changes in the ",
            {
              text: "3-way Merge Editor",
              href: vscodeDocs + "sourcecontrol/merge-conflicts",
            },
            ", automatic ",
            {
              text: "Dev Containers",
              href: vscodeDocs + "devcontainers/containers",
            },
            " reloads (Zed requires manual container restarts after config changes and pre-listed ports for remote forwarding), a sidebar Test Explorer, multi-root workspaces and full ",
            {
              text: "Jupyter notebook editing",
              href: vscodeDocs + "datascience/jupyter-notebooks",
            },
            ". Many developers daily-drive Zed and keep VS Code installed for those jobs.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "coming-from-cursor",
      heading: "Coming from Cursor?",
      blocks: [
        {
          text: [
            "If Cursor’s move to Grok Build left you wanting a classic code editor again, **pick VS Code** to keep your extensions and ",
            { text: "VS Code themes", href: "/apps/guides/vs-code-themes/" },
            " intact, or **pick Zed** for faster large-file editing, an Agent Panel for outside agents, and the Cursor Mode mod below. See our full ",
            { text: "Zed review", href: "/apps/reviews/zed/" },
            " for what carries over from VS Code settings.",
          ],
        },
      ],
    },
  ],
  prices:
    "Both editors are free to download and use with no account. Optional AI subscriptions start at $10/month in either app: Zed Pro ($10/month) adds unlimited edit predictions and $5 in monthly AI credits (with Zed Business at $30/seat/month), while GitHub Copilot offers a Free tier alongside Pro ($10/month), Pro+ ($39/month), Business ($19/user/month) and Enterprise ($39/user/month). Bringing your own API key, local Ollama model or external coding agent (such as Claude Code, Codex or OpenCode) incurs no editor fee in either app.",
  method: [
    [
      "Apps, recordings and AI setup. On December 29, 2026 we recorded Zed 1.33.0 and Microsoft Visual Studio Code 1.151.1 on an Apple M4 Mac (16 GB memory, macOS 26.6.2) in fresh isolated profiles with zero personal sign-ins at matching 1280x800 window sizes. Both editors worked on the same synthetic TypeScript and React repository (pulse-billing) for multi-file search-and-edit, Git diff and 3-way merge conflict clips, and ran the same coding agent and local model (OpenCode 2.6.7 with Ollama qwen3:4b-instruct-2507-q4_K_M) on the same two-file UI prompt. Because that clip uses a small local model without paid cloud accounts, we draw no conclusions about AI speed or output quality from it.",
    ],
    [
      "Grades, timings and community data. Compatibility is left Not tested for both editors here so Zed does not inherit a one-sided VS Code migration grade from its standalone review. Large-file performance timings reuse our verified December 28, 2026 three-round M4 Mac test of Zed 1.33.0 and VS Code 1.151.1 (",
      { text: "see the timing log and runs", href: speedEvidence },
      "). User feedback compares Zed’s review sample against 116 counted public VS Code reports (",
      { text: "see the community feedback counts", href: feedbackEvidence },
      "), and Active development charts compare 26 weeks of public commits in zed-industries/zed and microsoft/vscode. Primary pricing pages verified December 29, 2026: ",
      { text: "Zed plans and pricing", href: zedPricing },
      " and ",
      { text: "GitHub Copilot plans", href: copilotPricing },
      ".",
    ],
  ],
  related: [
    {
      name: "Zed review",
      path: "/apps/reviews/zed/",
      icon: "/store-preview/icons/zed.png",
    },
    {
      name: "The Best and Most Popular VS Code Themes",
      path: "/apps/guides/vs-code-themes/",
      icon: "/store-preview/brands/vs-code.png",
    },
    {
      name: "How to Create Custom Snippets in VS Code",
      path: "/apps/guides/vs-code-custom-snippets/",
      icon: "/store-preview/brands/vs-code.png",
    },
  ],
};
