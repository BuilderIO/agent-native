// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { piGuide } from "../../task-pages";
import type { VersusGuide } from "./types";

const evidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/opencode-pi";
const pi = "https://pi.dev/";
const piDocs = "https://docs.earendil.com/pi/latest/";
const piExamples =
  "https://github.com/earendil-works/pi/tree/main/packages/coding-agent/examples/extensions/";
const piExamplesBlob =
  "https://github.com/earendil-works/pi/blob/main/packages/coding-agent/examples/extensions/";
const piReviewLoop = "https://github.com/earendil-works/pi-review-loop";
const piRoam = "https://pi.dev/roam";
const oc = "https://opencode.ai/docs/";
const agent = oc + "agents/";
const plugins = oc + "plugins/";
const method =
  "We gave each terminal agent the same request on a clean copy of each project. We ran each pair three times with GPT-6.3 Astra at medium effort and checked the files independently.";
function clip(
  name: string,
  alt: string,
  height: number,
  width = 688,
  caption?: string,
) {
  const path = "/store-preview/guides/opencode-vs-pi/" + name;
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
export const openCodeVsPi: VersusGuide = {
  ...piGuide,
  slug: "opencode-vs-pi",
  heading: "OpenCode vs Pi",
  lead: "Pi does less than OpenCode on day one. For some developers, that’s the point. How much of your agent do you want to **build yourself**?",
  quickTake:
    "**OpenCode** for a ready-made workflow with planning and diff review built in.\n**Pi** for building your own tools from a minimal core.",
  apps: [
    {
      id: "opencode",
      interfaceClip: clip(
        "opencode-search-single",
        "OpenCode summarizes the files it reads and edits in the terminal.",
        480,
      ),
      name: "OpenCode",
      opening: clip(
        "opencode-fix-single",
        "OpenCode groups the checkout changes under a summary and reports six passing tests.",
        468,
      ),
      text: {
        intro:
          "OpenCode ships a complete workspace out of the box, with separate Plan and Build modes, built-in subagents and a desktop diff viewer.",
        good: [
          "**Built-in delegation.** A helper agent can trace a call through the codebase and return the answer without filling your chat with every file it read.",
          "**Review beside the chat.** The desktop app puts diffs next to the conversation so you can ask for revisions without switching windows.",
        ],
        bad: [
          "**Less inline detail in the terminal.** Collapsing edits into a summary keeps chat clean, though inspecting exact lines takes an extra step.",
        ],
        clip: clip(
          "opencode-gui-review-desktop",
          "OpenCode shows two diffs, then filters eight records down to two, zero and back to eight.",
          710,
          1280,
          "OpenCode Desktop 2.7.0 from the publisher. The Agent-Native download currently has Review but lacks the Browser panel.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "OpenCode is pretty good out of the box. I use it for general work I haven’t setup Pi for.",
            emphasis: "pretty good out of the box",
            source: "klaxce on Hacker News",
            url: "https://news.ycombinator.com/item?id=48848076",
          },
          {
            kind: "bad",
            text: "i said from main session to trigger a subagent of x type. but it overrode my provider",
            emphasis: "overrode my provider",
            source: "disiplus on Hacker News",
            url: "https://news.ycombinator.com/item?id=50528171",
          },
        ],
      },
    },
    {
      id: "pi",
      interfaceClip: clip(
        "pi-search-single",
        "Pi shows a change line by line in the terminal.",
        480,
      ),
      name: "Pi",
      reports: {
        name: "Pi",
        period: "November 8 to December 26, 2026",
        sources: [{ label: "Hacker News", counts: [19, 1, 2] }],
        href: evidence + "#pi-user-feedback",
        love: "Users describe building commands and changing how the agent works.",
        miss: "Some users wanted more control over default tools or hit stalls in long sessions.",
      },
      outside: {
        icon: "pi.svg",
        href: pi,
        action: "Visit Pi",
        price: {
          label: "Free",
          note: "Bring a supported subscription or pay your model provider for usage.",
          url: pi,
        },
      },
      opening: clip(
        "pi-fix-single",
        "Pi shows individual checkout edits and finishes with six passing tests.",
        468,
      ),
      text: {
        intro:
          "Pi keeps its core tiny on purpose and hands workflow features like planning, checkpoints and diff review to TypeScript extensions you control.",
        good: [
          "**Build your own tools.** A TypeScript extension can add commands, keyboard shortcuts and panels, and share the whole setup through Git or npm.",
          "**Branch without losing history.** Use /tree to revisit an earlier step and try a second approach without erasing the conversation that followed.",
        ],
        bad: [
          "**You maintain the setup.** Planning mode, subagents, git checkpoints and a native diff viewer all come from extensions you install and keep updated.",
        ],
        clip: clip(
          "pi-plan-mode-extension",
          "Pi loads the plan-mode extension and confirms that /plan disables the built-in write tools.",
          600,
          960,
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "I have a plan mode that works exactly the way I want",
            emphasis: "works exactly the way I want",
            source: "eloisant on Hacker News",
            url: "https://news.ycombinator.com/item?id=49931158",
          },
          {
            kind: "bad",
            text: "after spending too much time and tokens configuring Pi and adding extensions to match other harnesses, I switched to OpenCode",
            emphasis: "too much time and tokens configuring Pi",
            source: "easymuffin on Hacker News",
            url: "https://news.ycombinator.com/item?id=48931700",
          },
        ],
      },
    },
  ],
  stories: [
    {
      kind: "story",
      id: "extensions",
      heading: "How much setup does a custom workflow take?",
      blocks: [
        {
          text: [
            "Say you want a second opinion on a patch. In OpenCode you can give a ",
            { text: "review agent", href: agent },
            " its own instructions, model and read-only permissions in a Markdown file, or extend the workflow with ",
            { text: "OpenCode plugins", href: plugins },
            ". OpenCode handles the handoff.",
          ],
        },
        {
          text: [
            "In Pi, delegation is itself a ",
            { text: "TypeScript extension", href: piDocs + "extensions" },
            ". The ",
            {
              text: "subagent example",
              href: piExamples + "subagent",
            },
            " lets agents work in parallel or pass a result from one to the next. You choose the extension and maintain it along with the rest of your setup.",
          ],
        },
      ],
    },
  ],
  interfaceIntro:
    "OpenCode collapses tool work into a short file list so your conversation stays in view. Pi prints every changed line right in the chat, making questionable edits easier to spot early while pushing older messages off screen.",
  gridIntro:
    "Both can run the same models. OpenCode builds planning, delegation, undo and a desktop diff viewer in. Pi keeps its core small and supports those workflows through first-party extensions, marked as partial support below.",
  grid: {
    apps: ["OpenCode", "Pi"],
    rows: [
      {
        id: "terminal",
        name: "Interactive terminal chat",
        values: ["verified", "verified"],
        sources: [oc + "cli/tui/", piDocs + "usage"],
      },
      {
        id: "desktop",
        name: "Desktop app with a diff viewer",
        values: ["verified", "partial"],
        note: `OpenCode ships a cross-platform desktop app with a built-in Review panel. Pi CLI stays in the terminal, and Earendil’s first-party [pi-review-loop extension](${piReviewLoop}) opens a native diff review window via /diff-review; [Pi Roam](${piRoam}) is also an alpha macOS desktop and browser app with a diff pane.`,
        sources: ["https://opencode.ai/product", piReviewLoop],
      },
      {
        id: "plan",
        name: "Planning mode",
        values: ["verified", "partial"],
        note: `OpenCode includes built-in Plan and Build modes. Pi leaves planning out of core, and its official [plan-mode extension](${piExamples}plan-mode) adds /plan to disable edit and write tools, restrict bash to read-only commands and track plan steps.`,
        sources: [agent, piExamples + "plan-mode"],
      },
      {
        id: "subagents",
        name: "Subagents",
        values: ["verified", "partial"],
        note: `OpenCode includes built-in subagents and Markdown-defined custom agents. Pi handles delegation through its official [subagent extension](${piExamples}subagent), which runs isolated Pi subprocesses in single, parallel or chained workflows.`,
        sources: [agent, piExamples + "subagent"],
      },
      {
        id: "mcp",
        name: "Connect to MCP servers",
        values: ["verified", "verified"],
        note: "Pi added built-in MCP support in version 1.0.",
        sources: [oc + "mcp-servers/", piDocs + "mcp"],
      },
      {
        id: "extensions",
        name: "Add your own tools",
        note: `Both support custom tools and terminal UI extensions. OpenCode separates server and terminal [plugins](${plugins}). Pi lets a single [TypeScript extension](${piDocs}extensions) register tools, commands and custom terminal UI.`,
        values: ["verified", "verified"],
        sources: [plugins, piDocs + "extensions"],
      },
      {
        id: "embed",
        name: "Build the agent into your own app",
        values: ["verified", "verified"],
        note: "OpenCode’s SDK connects to an OpenCode server. Pi’s SDK can run a session directly in your Node.js process.",
        sources: [oc + "build/sdk/", piDocs + "sdk"],
      },
      {
        id: "branch",
        name: "Branch a conversation",
        values: ["verified", "verified"],
        note: "OpenCode lets you fork sessions from the CLI. Pi builds /tree and /fork session branching into the terminal.",
        sources: [oc + "cli/", piDocs + "sessions"],
      },
      {
        id: "undo",
        name: "Undo a turn’s file changes",
        values: ["verified", "partial"],
        note: `OpenCode’s /undo snapshots revert files automatically in Git repos. Pi has no built-in file undo, and its official [git-checkpoint extension](${piExamplesBlob}git-checkpoint.ts) saves git stash checkpoints each turn so /fork can restore code state during a run.`,
        sources: [oc + "snapshots/", piExamplesBlob + "git-checkpoint.ts"],
      },
    ],
  },
  performance: {
    summary:
      "**Neither agent showed a consistent speed edge.** Both finished all three coding jobs within a few seconds of each other and passed every check.",
    text: {
      scope: "OpenCode 2.7.0 and Pi 1.12.0 in the terminal.",
      method,
      limits:
        "Three runs per task on small projects give us too little evidence to call either agent faster.",
      evidence,
    },
    trial: {
      summary: "Time from one request to the agent’s final reply.",
      method,
      source: evidence,
      images: [],
      runs: [
        {
          app: "OpenCode",
          tasks: [
            time("Add live search", [24500, 23000, 24800]),
            time("Fix checkout and add tests", [32300, 30200, 31600]),
            time("Add reading status across the app", [60700, 56300, 56300]),
          ],
        },
        {
          app: "Pi",
          tasks: [
            time("Add live search", [24900, 24200, 25000]),
            time("Fix checkout and add tests", [37700, 32400, 32900]),
            time("Add reading status across the app", [60400, 62000, 61300]),
          ],
        },
      ],
    },
  },
  prices:
    "Both agents are free to install. Bring a supported subscription or pay your model provider through an API key.",
  method: [
    [method],
    [
      "Pi’s user feedback comes from 22 firsthand reports on Hacker News. We counted changes to Pi’s coding agent package separately from the rest of its repository. ",
      { text: "See the sources and counts.", href: evidence },
    ],
    [
      "The recordings show the interfaces in separate runs. Both checkout videos speed up the same stretch of work by 4×. We excluded early timing runs where one agent lacked Node or loaded extra skills from a parent folder.",
    ],
  ],
  related: [
    {
      name: "OpenCode review",
      path: "/apps/reviews/opencode/",
      icon: "/store-preview/icons/opencode.png",
    },
  ],
  recommendation:
    "Most people should **start with OpenCode**, because it’s useful before you’ve customized anything. Speed won’t settle it: neither was consistently faster across the three jobs we timed.\n\nChoose Pi when writing and maintaining your own TypeScript extensions is part of the appeal.",
};
