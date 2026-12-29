// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { piGuide } from "../../task-pages";
import type { VersusGuide } from "./types";

const evidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/opencode-pi";
const pi = "https://pi.dev/";
const piDocs =
  "https://github.com/earendil-works/pi/tree/main/packages/coding-agent";
const oc = "https://opencode.ai/v2/docs/";
const agent = oc + "agents/";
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
  lead: "OpenCode and Pi are open-source coding agents for the terminal. OpenCode gives you a ready-made workflow for planning, editing and reviewing code. Pi starts small and lets you build your own workflow with TypeScript extensions.",
  quickTake:
    "**Choose OpenCode** if you want to plan a change, delegate part of it and review the diff without installing plugins.\n**Choose Pi** if you want control over which tools the model sees and how they work together.",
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
          "OpenCode gives planning and editing separate modes. Stay in Plan while you weigh two approaches, then switch to Build in the same conversation.",
        good: [
          "**Built-in delegation.** A subagent can trace a call through the codebase and bring back the answer without filling your chat with every file it read.",
          "**Review in a window.** The desktop app puts the diff beside the conversation, so you can read the patch and ask for a revision without switching apps.",
        ],
        bad: [
          "**More to unpack in the terminal.** The summary tells you which files changed. Seeing the exact lines takes another step.",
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
            source: "klaxce on Hacker News",
            url: "https://news.ycombinator.com/item?id=48848076",
          },
          {
            kind: "bad",
            text: "i said from main session to trigger a subagent of x type. but it overrode my provider",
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
          "Pi ships a planning extension as an example. Once you enable it, /plan disables the built-in editing tools. You can change which commands it allows or how it shows progress.",
        good: [
          "**Build your own tools.** A TypeScript extension can add commands, keyboard shortcuts and panels. Share a whole setup with your team through Git or npm.",
          "**Try another approach.** Use /tree to revisit an earlier question without losing the conversation that followed it.",
        ],
        bad: [
          "**You own the setup.** For a dedicated planning mode or a second agent to review a patch, you’ll need to choose an extension or write one.",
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
            source: "eloisant on Hacker News",
            url: "https://news.ycombinator.com/item?id=49931158",
          },
          {
            kind: "bad",
            text: "after spending too much time and tokens configuring Pi and adding extensions to match other harnesses, I switched to OpenCode",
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
            " its own instructions, model and read-only permissions in a Markdown file. OpenCode handles the handoff.",
          ],
        },
        {
          text: [
            "In Pi, delegation is itself an extension. The ",
            {
              text: "subagent example",
              href: piDocs + "/examples/extensions/subagent",
            },
            " lets agents work in parallel or pass a result from one to the next. You choose the extension and maintain it along with the rest of your setup.",
          ],
        },
      ],
    },
  ],
  interfaceIntro:
    "OpenCode keeps the conversation in view by collapsing most of the work into a short list of files. Pi puts the old and new lines right in the conversation. You can spot a questionable edit sooner, but a long diff pushes your last question off screen.",
  gridIntro:
    "Both can run the same models. The table compares what comes with each agent. Pi extensions can fill several of the gaps, including planning and subagents.",
  grid: {
    apps: ["OpenCode", "Pi"],
    rows: [
      {
        id: "terminal",
        name: "Interactive terminal chat",
        values: ["verified", "verified"],
        sources: [oc, pi],
      },
      {
        id: "desktop",
        name: "Desktop app with a diff viewer",
        values: ["verified", "missing"],
        sources: [oc, piDocs],
      },
      {
        id: "plan",
        name: "Built-in planning mode",
        values: ["verified", "missing"],
        sources: [agent, piDocs],
      },
      {
        id: "subagents",
        name: "Built-in subagents",
        values: ["verified", "missing"],
        sources: [agent, piDocs],
      },
      {
        id: "mcp",
        name: "Connect to MCP servers",
        values: ["verified", "verified"],
        note: "Pi added MCP in version 1.0.",
        sources: [oc + "mcp-servers/", "https://earendil.com/posts/pi-1-0/"],
      },
      {
        id: "extensions",
        name: "Add your own tools",
        note: "Both support custom tools and terminal UI extensions. OpenCode separates server and terminal plugins. Pi lets a single extension register tools and change the interface.",
        values: ["verified", "verified"],
        sources: [oc + "plugins/", piDocs],
      },
      {
        id: "embed",
        name: "Build the agent into your own app",
        values: ["verified", "verified"],
        note: "OpenCode’s SDK connects to an OpenCode server. Pi’s SDK can run a session directly in your Node.js process.",
        sources: [oc + "sdk/", piDocs + "/docs/sdk.md"],
      },
      {
        id: "branch",
        name: "Branch a conversation",
        values: ["verified", "verified"],
        sources: [oc + "cli/", piDocs],
      },
      {
        id: "undo",
        name: "Undo a turn’s file changes",
        values: ["verified", "missing"],
        note: "OpenCode needs Git. Pi offers checkpointing through extensions.",
        sources: [oc + "snapshots/", piDocs],
      },
    ],
  },
  performance: {
    summary:
      "Neither agent had a consistent speed advantage. Their median times were within five seconds on all three jobs, and both passed every check.",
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
    "Both agents are free to install. Check whether your preferred model runs on your subscription or bills through an API key. We used the same subscription for both.",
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
};
