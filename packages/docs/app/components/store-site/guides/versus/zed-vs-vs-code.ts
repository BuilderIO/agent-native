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
  lead: "Switching to Zed looks easy until you need **that one VS Code extension**. Is a lighter editor worth going without it?",
  quickTake:
    "**Zed** for a fast, uncluttered editor.\n**VS Code** for the extensions and team tools you already rely on.",
  interfaceIntro:
    "Both editors let you use their built-in AI or bring the same outside coding agent. Below, OpenCode runs the same UI edit in Zed’s Agent Panel and in a docked VS Code terminal.",
  compatibility: "none",
  apps: [
    {
      id: "zed",
      name: "Zed",
      opening: clip(
        "zed-daily-edit",
        "Zed searching a project, editing a matching line directly inside the multi-file search buffer and saving.",
        "Fix every matching line right inside search results without opening each file.",
      ),
      interfaceClip: clip(
        "zed-agent-edit",
        "Zed running OpenCode in its built-in Agent Panel beside a React component as a new badge is added to the file.",
        "Run OpenCode inside Zed’s Agent Panel while the open file updates live.",
      ),
      text: {
        intro:
          "Zed opens straight to your code with minimal chrome and no sign-in required. Search results and Git diffs behave like normal editable buffers, so quick cross-file fixes stay in one place.",
        good: [
          "**Editable multi-file search and fast huge-file edits.** Fix matches in place inside search results, and handle multi-million-line transforms without the wait.",
          "**Open source with your choice of AI, or none.** Use Zed’s Agent Panel, plug in Claude Code, Codex, Copilot, OpenCode or Ollama with no editor fee, or hide every AI panel in one setting.",
        ],
        bad: [
          "**Smaller extension ecosystem.** VS Code extensions do not run in Zed, and Zed extensions cannot add custom UI panels.",
          "**Less depth for complex merges and test suites.** Conflicts resolve inline without a combined preview pane, and tests launch beside code rather than from a sidebar tree.",
        ],
        clip: clip(
          "zed-split-diff",
          "Zed showing uncommitted changes across multiple files together in a side-by-side Git diff tab.",
          "Review changes across multiple files together in one side-by-side Git diff.",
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
            text: "I love Zed editor but its AI review features are lacking compared to VSCode. I go back to it frequently and am ready to switch over when the team resolves the usability issues.",
            emphasis: "its AI review features are lacking compared to VSCode",
            source: "Hacker News, September 2026",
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
        "VS Code searching a project in the sidebar, opening a matching file, editing the line and saving.",
        "Search the project in the sidebar, jump to a match and edit the file directly.",
      ),
      interfaceClip: clip(
        "vscode-agent-edit",
        "VS Code running OpenCode in a docked terminal panel beside a React component as a new badge is added to the file.",
        "Run the same OpenCode prompt beside your code in a docked VS Code panel.",
      ),
      text: {
        intro:
          "VS Code feels like a full workbench built to grow around any stack. Most teams start here because almost every language, debugger and internal tool ships an extension for it first.",
        good: [
          "**Unmatched extension catalog.** Add specialized language support, visual panels and workflow tools straight from the Marketplace.",
          "**Stronger built-in tools for team workflows.** Its 3-way Merge Editor previews combined branch changes before saving, and Remote SSH plus Dev Containers are battle-tested.",
        ],
        bad: [
          "**Heavier under load.** Built on Electron, VS Code falls far behind Zed on huge single-file edits and can feel crowded as extensions pile up.",
          "**Proprietary Microsoft distribution.** The open core is MIT licensed, while Microsoft’s official build adds proprietary features and Marketplace terms.",
        ],
        clip: clip(
          "vscode-merge-editor",
          "VS Code opening its built-in 3-way Merge Editor on a Git conflict and combining both branches into the Result pane.",
          "Combine both sides of a merge conflict in VS Code’s 3-way Merge Editor.",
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
    "Both cover daily editing, Git, debugging, Remote SSH, Vim mode and external AI agents. Here is where they diverge.",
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
      "**Zed finished all three large-file edits far faster than VS Code.** Sorting and saving 800,000 lines took about 0.16 seconds in Zed compared with about 2.35 seconds in VS Code. These timings cover large single-file transforms only, not startup, typing or AI speed.",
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
            "**Check your must-have extensions first.** VS Code’s webview API lets extensions host database browsers, API clients, visual previews and framework inspectors right inside the editor. Zed’s extensions stay lightweight (languages, themes, slash commands and MCP servers) without custom UI panels, so check the ",
            {
              text: "Zed extension catalog",
              href: "https://zed.dev/extensions",
            },
            " before moving a team over. You can also keep VS Code installed for the one or two tools that need it.",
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
            "If Cursor’s move to Grok Build left you wanting a classic editor, keep your extensions and ",
            { text: "VS Code themes", href: "/apps/guides/vs-code-themes/" },
            " in VS Code, or try Zed with the Cursor Mode mod below. See our ",
            { text: "Zed review", href: "/apps/reviews/zed/" },
            " for what carries over from VS Code settings.",
          ],
        },
      ],
    },
  ],
  prices:
    "Both editors are free, and using your own AI key or agent adds no editor fee. Paid AI plans start at $10 a month in either one.",
  method: [
    [
      "Apps, recordings and AI setup. On December 29, 2026 we recorded Zed 1.33.0 and Microsoft Visual Studio Code 1.151.1 on an Apple M4 Mac (16 GB memory, macOS 26.6.2) in fresh isolated profiles with zero personal sign-ins at matching 1280x800 window sizes. Both editors worked on the same synthetic TypeScript and React repository (pulse-billing, editing UsageMeter.tsx, BillingSummaryCard.tsx and App.tsx around planLimit) for multi-file search-and-edit, Git diff and 3-way merge conflict clips, and ran the same coding agent and local model (OpenCode 2.6.7 with Ollama qwen3:4b-instruct-2507-q4_K_M) on the same React component prompt. Because that clip uses a small local model without paid cloud accounts, we draw no conclusions about AI speed or output quality from it.",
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
  recommendation:
    "We’d **switch to Zed** for its lighter workspace and much faster large-file edits, keeping VS Code installed for the odd tool that needs it.\n\nIf you’d be opening VS Code every day anyway, stay there. Running two editors isn’t simpler than one.",
};
