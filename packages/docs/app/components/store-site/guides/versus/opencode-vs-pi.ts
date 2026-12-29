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
  lead: "A customer spends exactly $50 and still pays for shipping. We gave both agents the same three jobs, starting with that bug. OpenCode folds the work into a short summary. Pi shows you the edits as they happen.",
  quickTake:
    "**Choose OpenCode** if you want to plan a change, review the diff and run the app in one window.\n**Choose Pi** if you work in a terminal and want to decide which tools the agent gets. It used fewer tokens on all three jobs.",
  apps: [
    {
      id: "opencode",
      name: "OpenCode",
      opening: clip(
        "opencode-fix-single",
        "OpenCode groups the checkout changes under a summary and reports six passing tests.",
        468,
      ),
      text: {
        intro:
          "OpenCode makes the most sense when you switch between writing code and checking someone else’s work. Ask Plan to trace the shipping calculation before you let Build touch it.",
        good: [
          "**A second pair of eyes.** Ask a subagent to look for other places that calculate shipping while you stay in the main chat.",
          "**A way back.** In a Git project, /undo can roll back the files changed by a message.",
        ],
        bad: [
          "**Less detail at a glance.** A compact list of reads and edits tells you which files were touched. Open the diff to see whether the discount comes before the shipping check.",
        ],
        clip: clip(
          "opencode-search-single",
          "OpenCode reads the record collection and adds live search by title or artist.",
          480,
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "OpenCode is pretty good out of the box. I use it for general work I haven’t setup Pi for.",
            source: "klaxce on Hacker News",
            url: "https://news.ycombinator.com/item?id=48847407",
          },
        ],
      },
    },
    {
      id: "pi",
      name: "Pi",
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
          "Pi is a good fit if you already have a way you like to work. You can turn your team’s release checklist into a command or add a tool that reads a ticket from your tracker.",
        good: [
          "**Follow the edit in place.** The old and new lines appear in the terminal while Pi works.",
          "**Try another approach.** Use /tree to revisit an earlier question without losing the conversation that followed it.",
        ],
        bad: [
          "**You own the setup.** For a dedicated planning mode or a second agent to review a patch, you’ll need to choose an extension or write one.",
        ],
        clip: clip(
          "pi-search-single",
          "Pi shows the individual edits that filter the record collection as you type.",
          480,
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "What's great with Pi is that it's very easy to extend, because it knows its own doc.",
            source: "eloisant on Hacker News",
            url: "https://news.ycombinator.com/item?id=49931158",
          },
          {
            kind: "bad",
            text: "Switched from opencode to pi and I do kinda miss planning mode.",
            source: "Havoc on Hacker News",
            url: "https://news.ycombinator.com/item?id=49853697",
          },
        ],
      },
    },
  ],
  stories: [
    {
      kind: "story",
      id: "review",
      heading: "How do you know the change works?",
      blocks: [
        {
          text: [
            "A search box can look finished and still miss half the results. Search for an artist, try a term that matches nothing, then clear the box. Does the full list come back?",
          ],
        },
        {
          text: [
            "OpenCode Desktop lets you read both changed files in Review, then try those searches in its Browser panel. In Pi, you can watch the filter take shape line by line and open the site in your usual browser.",
          ],
        },
      ],
      clip: clip(
        "opencode-gui-review-desktop",
        "OpenCode shows two diffs, then filters eight records down to two, zero and back to eight.",
        710,
        1280,
        "OpenCode Desktop 2.7.0 from the publisher. The Agent-Native download currently has Review but lacks the Browser panel.",
      ),
    },
    {
      kind: "story",
      id: "undo",
      heading: "What does undo do to your files?",
      blocks: [
        {
          text: [
            "Suppose the shipping fix works but you want to try a different approach to discounts. In OpenCode, /undo takes the last message and its file changes back together in a Git project. Use /redo to restore them.",
          ],
        },
        {
          text: [
            "Pi’s /tree lets you branch from the point before the discount change. The files on disk still include that change. Commit the shipping fix first if you want a clean starting point for both attempts.",
          ],
        },
      ],
    },
  ],
  gridIntro:
    "Both agents can use the same model and connect to MCP servers. We scored the tools each includes before you add extensions. Pi’s overall score covers only features and performance.",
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
        values: ["verified", "verified"],
        sources: [oc + "plugins/", piDocs],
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
      "All 18 runs passed. Median times were within two seconds on search and checkout, and five seconds on the reading list.",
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
      "The recordings show the interfaces in separate runs. Both checkout videos speed up the same stretch of work by 4×. We excluded early timing runs where one agent lacked Node or loaded extra skills from a parent folder.",
    ],
  ],
  related: [
    {
      name: "OpenCode review",
      path: "/apps/reviews/opencode/",
      icon: "opencode.png",
    },
  ],
};
