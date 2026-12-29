import { t3OpenCodeGuide } from "../../task-pages";
import type { StudyClip } from "../types";
import type { VersusGuide } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const media = "/store-preview/guides/t3-code-vs-opencode/";
const evidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/t3-code-vs-opencode";
const t3Docs = "https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/";
const t3Issue = "https://github.com/pingdotgg/t3code/issues/";
const ocDocs = "https://opencode.ai/docs/";
const ocChanges = "https://opencode.ai/changelog";
const hn = "https://news.ycombinator.com/item?id=";
const clip = (name: string, alt: string): StudyClip => ({
  src: media + name + ".mp4",
  poster: media + name + ".webp",
  width: 1280,
  height: 800,
  alt,
});

/** Milliseconds for each round, in order. */
const timed = (task: string, ms: number[]) => ({
  task,
  ms,
  attempts: ms.length,
  rounds: ms.map((_, i) => i + 1),
});

export const t3CodeVsOpenCode: VersusGuide = {
  slug: "t3-code-vs-opencode",
  path: t3OpenCodeGuide.path,
  title: t3OpenCodeGuide.title,
  description: t3OpenCodeGuide.description,
  heading: "T3 Code vs OpenCode",
  lead: "**OpenCode is a coding agent. T3 Code runs coding agents, and OpenCode is one of them.** So you can use OpenCode inside T3 Code, but not the other way round.\n\nBoth can bring in Claude Code. T3 Code runs each agent with its own tools and setup. OpenCode keeps its own tools whichever model you pick.\n\nAgent-Native publishes this page, and our desktop app is a fork of T3 Code.",
  quickTake:
    "**Choose OpenCode** if you want one agent whose tools stay the same when you change models.\n**Choose T3 Code** if you use several agents and want each to keep its own setup.\n**Use both** by adding OpenCode to T3 Code. OpenCode is the agent, and T3 Code is where you run it beside others.",
  interfaceIntro:
    "T3 Code lists every chat down the side, with an icon for the agent running it. OpenCode gives each chat a tab with its changes open beside it, and you can carry on with the same chat in a terminal window.",
  apps: [
    {
      id: "t3",
      name: "T3 Code",
      opening: clip(
        "t3-open",
        "In T3 Code, the model menu opens and picks a local Ollama model, then a short JavaScript prompt is typed, sent and streams a working formatBytes helper",
      ),
      interfaceClip: clip(
        "t3-interface",
        "T3 Code’s sidebar lists chats run by OpenCode and Pi. Clicking each one switches the conversation on the right",
      ),
      text: {
        intro:
          "**T3 Code puts all your coding agents in one window.** You install the agents, and it gives them one list of chats, one place to read changes and a phone app.",
        good: [
          "**Every agent keeps its own setup.** T3 Code runs the Claude Code already on your computer and signs in with the plan you already pay for.",
          "**You can give each job its own copy of the project.** Pick New worktree under the message box and two agents can’t overwrite each other’s files.",
          "**It works well from a phone.** You can start a job, read the changes and approve the next step while your computer does the work.",
        ],
        bad: [
          "**You need an agent first.** T3 Code doesn’t include one, so install OpenCode, Claude Code or another before you start.",
          "**File undo only works in a separate worktree.** In the project folder itself, you can rewind the chat but not the edit.",
          "**It shares usage data unless you turn that off.** The docs say prompts and file contents aren’t included. Choose Off for telemetry in Settings.",
        ],
        quotes: [
          {
            kind: "good",
            text: "T3 Code has the best implementation of remote control I’ve seen in the entire AI landscape for one simple reason: it lets you do whatever you want.",
            emphasis: "the best implementation of remote control",
            source: "MacStories, December 2026",
            url: "https://www.macstories.net/stories/macstories-selects-2026-recognizing-the-best-apps-of-the-year",
          },
          {
            kind: "good",
            text: "T3 Code lets me switch between harnesses and models. So I just switched to Codex. Same interface, same workflow, just a different value in a dropdown.",
            emphasis: "just a different value in a dropdown",
            source: "Hacker News, December 2026",
            url: hn + "51004004",
          },
          {
            kind: "bad",
            text: "Shame, I really enjoyed T3Code, but this sneaky behaviour changes make it hard to justify. Had they been upfront about it, and have the option with a button to disable, wouldn't have been a problem.",
            emphasis: "Had they been upfront about it",
            source: "GitHub, on usage data, November 2026",
            url: t3Issue + "4123#issuecomment-7135146435",
          },
          {
            kind: "bad",
            text: "If their terminal was a bit better I might even forgo a terminal emulator altogether.",
            emphasis: "If their terminal was a bit better",
            source: "Hacker News, December 2026",
            url: hn + "51024322",
          },
        ],
        clip: clip(
          "t3-worktree",
          "In T3 Code, the menu below the message box switches from Current checkout to New worktree, then the chat starts in its own copy",
        ),
        questions: [],
      },
    },
    {
      id: "opencode",
      name: "OpenCode",
      opening: clip(
        "oc-open",
        "In OpenCode, the model menu opens and picks a local Ollama model, then the same JavaScript prompt is typed, sent and streams a working formatBytes helper",
      ),
      interfaceClip: clip(
        "oc-interface",
        "One OpenCode chat, first in the desktop app beside its code changes, then in a terminal window",
      ),
      text: {
        intro:
          "**OpenCode edits your project with the model you choose.** You can use it from the terminal, a desktop app or your phone.",
        good: [
          "**Your tools don’t change when the model does.** The same permissions and undo carry on with the next model.",
          "**You can start without an account.** OpenCode includes free models. They have a usage limit, so don’t plan a day’s work around them.",
          "**You decide which commands need asking.** You can let it run git status, make it ask before other commands and block git push.",
        ],
        bad: [
          "**Some of your Claude Code setup stays behind.** OpenCode finds your skills and can read CLAUDE.md. Hooks, plugins and MCP servers need setting up again.",
          "**You can’t hand a chat from one agent to another.** You can only change the model partway through.",
          "**Part of it keeps running after you quit.** That helps it reopen quickly, but the background process stays in memory.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The GUI of OpenCode 2 is really nice! I prefer it to the TUI, especially on my phone and tablet. Also I love that we can pair multiple OpenCode servers together natively.",
            emphasis: "The GUI of OpenCode 2 is really nice!",
            source: "Hacker News, December 2026",
            url: hn + "50937195",
          },
          {
            kind: "good",
            text: "Surprised that I can just use my Claude subscription (instead of API key) to easily use my account.",
            emphasis: "I can just use my Claude subscription",
            source: "Hacker News, December 2026",
            url: hn + "51080369",
          },
          {
            kind: "bad",
            text: "just yesterday i said from main session to trigger a subagent of x type. but it overrode my provider of said model and used api key instead subscription causing me to spend a lot more then i wanted.",
            emphasis: "causing me to spend a lot more then i wanted",
            source: "Hacker News, November 2026",
            url: hn + "50528171",
          },
          {
            kind: "bad",
            text: "I often found myself struggling to distinguish between the model's thinking blocks, intermediate messages, and the model's final response.",
            emphasis: "struggling to distinguish",
            source: "Hacker News, December 2026",
            url: hn + "50938253",
          },
        ],
        clip: clip(
          "oc-models",
          "OpenCode’s model menu opens over a finished chat, listing free models, a local model and other providers",
        ),
        questions: [],
      },
    },
  ],
  stories: [
    {
      kind: "story",
      id: "inside",
      heading:
        "Why does OpenCode run inside T3 Code, but not the other way round?",
      blocks: [
        {
          text: [
            "**OpenCode is a harness, and T3 Code isn’t.** A harness gives a model hands: it reads your files, runs commands and passes the results back. OpenCode does that on its own. T3 Code’s docs say it “does not work without at least one installed agent”.",
          ],
        },
        {
          text: [
            "**So adding OpenCode to T3 Code gets you both.** Its models join the same menu as every other agent’s. That includes a model running on your own computer, which T3 Code doesn’t support by itself.",
          ],
        },
        {
          text: [
            "**T3 Code can override your OpenCode permission rules.** New chats start with ",
            { text: "Full access", href: t3Docs + "permission-modes.md" },
            " unless you change it. In our test, that ran a command our OpenCode rules block. Pick Supervised to approve commands first. ",
            {
              text: "Auto does the same with OpenCode",
              href:
                t3Docs +
                "providers-opencode.md#compaction-approvals-and-catalog-refresh",
            },
            ".",
          ],
        },
      ],
      clip: clip(
        "t3-agents",
        "T3 Code’s agent menu switches between Pi and OpenCode, and each shows its own models",
      ),
      credit: [
        "Sources: ",
        { text: "What T3 Code is", href: t3Docs + "faq.md" },
        ", ",
        {
          text: "OpenCode in T3 Code",
          href: t3Docs + "providers-opencode.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "handoff",
      heading: "Can you change agents in the middle of a job?",
      blocks: [
        {
          text: [
            "**T3 Code can hand a chat from one agent to another.** Here, Pi takes over from OpenCode and explains what it changed. That helps when one agent gets stuck or you reach a limit.",
          ],
        },
        {
          text: [
            "**Repeat anything that must not get lost.** T3 Code’s docs say long chats are shortened. Attachments, the first agent’s reasoning and raw tool results stay behind.",
          ],
        },
        {
          text: [
            "**In OpenCode, you change the model instead.** Its docs say you can move between Claude Agent and other models in one session. The tools and permissions stay OpenCode’s.",
          ],
        },
      ],
      clip: clip(
        "t3-pi",
        "In T3 Code, the menu switches from OpenCode to Pi. A Context handoff line appears, then Pi explains the earlier edit",
      ),
      credit: [
        "Sources: ",
        {
          text: "Handoffs in T3 Code",
          href: t3Docs + "portable-handoffs.md",
        },
        ", ",
        { text: "Claude Agent in OpenCode", href: ocDocs + "claude-agent/" },
        ".",
      ],
    },
    {
      kind: "story",
      id: "claude",
      heading: "Do your skills and plugins come with you?",
      blocks: [
        {
          text: [
            "**Your skills work in both. Your Claude Code plugins only work in T3 Code.** You can use a Claude plan in either one, and both need Claude Code installed.",
          ],
        },
        {
          text: [
            "**T3 Code runs Claude Code as you set it up.** ",
            {
              text: "Your Claude Code skills and plugins",
              href: t3Docs + "providers-claude.md#skills-and-mcp-sign-in",
            },
            " come along, and so do ",
            {
              text: "Pi’s extensions",
              href: t3Docs + "providers-pi.md#features-and-extensions",
            },
            ". Developers who prefer this say each company’s models work best in the harness built for them. ",
            { text: "One put it this way", href: hn + "50938253" },
            ": “Claude is more tuned to be used in CC”.",
          ],
        },
        {
          text: [
            "**OpenCode finds your Claude Code skills by itself.** It looks in ",
            {
              text: "the same .claude/skills folders",
              href: ocDocs + "skills/#discovery",
            },
            ", and ",
            {
              text: "reads CLAUDE.md",
              href: ocDocs + "instructions/#claudemd-fallback",
            },
            " where there’s no AGENTS.md. For the rest, OpenCode has ",
            { text: "plugins of its own", href: ocDocs + "plugins/" },
            ".",
          ],
        },
        {
          text: [
            "**With a Claude plan, OpenCode runs Claude Code locally for model calls.** It keeps OpenCode’s tools and permissions, and ",
            {
              text: "Claude Code’s settings, hooks, MCP servers and memory",
              href: ocDocs + "claude-agent/#how-it-works",
            },
            " aren’t loaded.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Claude Code in T3 Code",
          href: t3Docs + "providers-claude.md",
        },
        ", ",
        { text: "Claude Agent in OpenCode", href: ocDocs + "claude-agent/" },
        ".",
      ],
    },
    {
      kind: "story",
      id: "terminal",
      heading: "Do you want to work in the terminal?",
      blocks: [
        {
          text: [
            "**Then choose OpenCode.** Type opencode in a project and you can ask for a change, read it and undo it without leaving the terminal. The same chat is there when you open the desktop app.",
          ],
        },
        {
          text: [
            "**T3 Code has a command too, but you can’t chat in it.** t3 starts the server and lets scripts start a chat or send a message. You read the reply in the app or a browser.",
          ],
        },
        {
          text: [
            "**The phone is no longer a tiebreaker.** Both now have iPhone and Android apps.",
          ],
        },
      ],
      clip: clip(
        "oc-terminal",
        "OpenCode in a terminal window. Typing a slash opens its list of commands over the chat",
      ),
      credit: [
        "Sources: ",
        { text: "OpenCode in the terminal", href: ocDocs + "cli/tui/" },
        ", ",
        { text: "The t3 command", href: t3Docs + "cli.md" },
        ", ",
        {
          text: "OpenCode’s phone apps",
          href: "https://opencode.ai/download",
        },
        ".",
      ],
    },
  ],
  gridIntro:
    "**Most of what people ask for is now in both.** The rows that decide between them come first.",
  grid: {
    apps: ["T3 Code", "OpenCode"],
    rows: [
      {
        id: "other-agents",
        name: "Run other agents with their own tools",
        values: ["verified", "missing"],
        note: "T3 Code runs Claude Code, Codex, OpenCode, Pi and others this way. OpenCode can run Claude Code, but with OpenCode’s tools.",
        sources: [t3Docs + "faq.md", ocDocs + "claude-agent/"],
        tested: [0],
      },
      {
        id: "handoff",
        name: "Hand a chat from one agent to another",
        values: ["verified", "missing"],
        note: "OpenCode can change the model partway through instead.",
        sources: [t3Docs + "portable-handoffs.md", ocDocs + "claude-agent/"],
        tested: [0],
      },
      {
        id: "terminal",
        name: "Chat in the terminal",
        values: ["missing", "verified"],
        note: "T3 Code’s t3 command starts its server and sends messages from scripts.",
        sources: [t3Docs + "cli.md", ocDocs + "cli/tui/"],
        tested: [0, 1],
      },
      {
        id: "undo",
        name: "Review changes and undo them",
        values: ["partial", "verified"],
        note: "T3 Code shows the changes in any chat, but only restores files when the chat has its own worktree.",
        sources: [
          t3Docs + "composer.md#edit-an-earlier-prompt",
          ocDocs + "snapshots/",
        ],
        tested: [0, 1],
      },
      {
        id: "claude-plan",
        name: "Use a Claude plan",
        values: ["verified", "verified"],
        note: "T3 Code keeps your whole Claude Code setup. OpenCode picks up your skills and CLAUDE.md, but not hooks or plugins.",
        sources: [t3Docs + "providers-claude.md", ocDocs + "claude-agent/"],
      },
      {
        id: "chatgpt-plan",
        name: "Use a ChatGPT plan",
        values: ["verified", "verified"],
        sources: [t3Docs + "providers-codex.md", ocDocs + "providers/"],
      },
      {
        id: "local-model",
        name: "Use a model on your own computer",
        values: ["partial", "verified"],
        note: "T3 Code doesn’t support them itself. A model you add to OpenCode also works in T3 Code.",
        sources: [
          t3Docs + "faq.md#does-t3-code-support-local-models",
          ocDocs + "providers/",
        ],
        tested: [0, 1],
      },
      {
        id: "permission-rules",
        name: "Permission rules for each command",
        values: ["partial", "verified"],
        note: "T3 Code gives each chat one of four permission levels. OpenCode can allow, block or ask about each command, but Full access in T3 Code overrides those rules.",
        sources: [t3Docs + "permission-modes.md", ocDocs + "permissions/"],
        tested: [0, 1],
      },
      {
        id: "usage-data",
        name: "No usage data unless you opt in",
        values: ["missing", "partial"],
        note: "T3 Code sends usage events until you choose Off. OpenCode’s privacy policy says its desktop app may send crash reports.",
        sources: [
          t3Docs + "telemetry.md",
          "https://opencode.ai/legal/privacy-policy",
        ],
      },
      {
        id: "worktrees",
        name: "A separate copy of the project for each chat",
        values: ["verified", "verified"],
        sources: [
          t3Docs + "project-settings.md#worktree-settings",
          ocDocs + "config/",
        ],
        tested: [0, 1],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "verified"],
        note: "Both have iPhone and Android apps. The work still happens on your computer.",
        sources: ["https://t3.codes/download", "https://opencode.ai/download"],
      },
      {
        id: "remote",
        name: "Work on another computer",
        values: ["verified", "verified"],
        sources: [t3Docs + "remote-access.md", ocDocs + "cli/web/"],
      },
      {
        id: "editor",
        name: "VS Code extension",
        values: ["missing", "verified"],
        sources: [
          "https://t3.codes/download",
          "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode",
        ],
      },
      {
        id: "windows-linux",
        name: "Windows and Linux apps",
        values: ["verified", "verified"],
        sources: ["https://t3.codes/download", "https://opencode.ai/download"],
      },
      {
        id: "helpers",
        name: "Helper agents",
        values: ["verified", "verified"],
        note: "A helper in T3 Code can be a different agent. In OpenCode, it can use a different model.",
        sources: [t3Docs + "subagents.md", ocDocs + "agents/"],
      },
      {
        id: "queue",
        name: "Queue or redirect while it works",
        values: ["verified", "verified"],
        sources: [
          t3Docs + "composer.md#send-while-the-agent-is-working",
          ocDocs + "cli/tui/",
        ],
      },
      {
        id: "plan",
        name: "Plan first and ask you questions",
        values: ["verified", "verified"],
        sources: [t3Docs + "permission-modes.md", ocDocs + "tools/"],
      },
      {
        id: "goal",
        name: "Keep working toward a goal",
        values: ["verified", "verified"],
        note: "In T3 Code, this works with Codex, Claude and OpenCode.",
        sources: [t3Docs + "composer.md#goals", ocChanges],
      },
      {
        id: "side-question",
        name: "Ask a side question mid-task",
        values: ["verified", "verified"],
        note: "Both use /btw.",
        sources: [t3Docs + "thread-sidebar.md#side-chats", ocDocs + "cli/tui/"],
      },
      {
        id: "skills",
        name: "Skills",
        values: ["verified", "verified"],
        sources: [t3Docs + "tools.md#skills", ocDocs + "skills/"],
      },
      {
        id: "mcp",
        name: "MCP servers with sign-in",
        values: ["verified", "verified"],
        sources: [t3Docs + "tools.md#mcp-servers", ocDocs + "mcp-servers/"],
      },
      {
        id: "context",
        name: "See how full the chat is",
        values: ["verified", "verified"],
        sources: [t3Docs + "providers-pi.md", ocDocs + "compaction/"],
        tested: [1],
      },
      {
        id: "limits",
        name: "See what’s left of your plan",
        values: ["verified", "verified"],
        sources: [t3Docs + "usage.md", ocChanges],
      },
      {
        id: "fallback",
        name: "Switch models when you hit a limit",
        values: ["partial", "partial"],
        note: "T3 Code can use a backup model for new chats. OpenCode can move between several Claude accounts.",
        sources: [t3Issue + "63980", ocDocs + "claude-agent/"],
      },
      {
        id: "voice",
        name: "Voice input",
        values: ["verified", "partial"],
        note: "OpenCode needs a separate dictation app called Hex.",
        sources: [t3Docs + "voice-input.md", ocChanges],
      },
      {
        id: "alerts",
        name: "Alerts when a chat needs you",
        values: ["verified", "verified"],
        sources: [t3Docs + "mobile-notifications.md", ocChanges],
      },
      {
        id: "several-folders",
        name: "Several folders in one project",
        values: ["verified", "partial"],
        note: "OpenCode can look things up in other folders through References.",
        sources: [t3Docs + "multi-repo-projects.md", ocDocs + "references/"],
      },
      {
        id: "system-prompt",
        name: "Replace the system prompt",
        values: ["partial", "verified"],
        note: "In T3 Code, it depends on what each agent allows.",
        sources: [t3Docs + "providers-claude.md", ocDocs + "agents/"],
      },
      {
        id: "vim",
        name: "Vim keys in the message box",
        values: ["missing", "missing"],
        sources: [
          t3Docs + "keybindings.md",
          "https://github.com/anomalyco/opencode/issues/1764",
        ],
      },
    ],
  },
  performance: {
    ungraded: true,
    summary:
      "**OpenCode launches faster.** Both took under a second to send a message, open a large diff and reopen a long chat. Starting a chat in a new copy of a large project was too close to call.",
    text: {
      scope: "Both apps on the same M4 Mac, opened after a full quit.",
      method:
        "Both apps ran OpenCode 2.7.0 with a test model that answers at once, so these times don’t include waiting for a model. Five rounds per app on one M4 Mac, taking turns to go first. The clock stopped when the window stopped changing.\n\nWhat finished in under a second, T3 Code then OpenCode: a short message in a new chat, 0.53 and 0.82 seconds. A change across 400 files, 0.29 and 0.28 seconds. A chat with 60 long replies, 0.59 and 0.09 seconds.\n\nIn an earlier trial of eight rounds, T3 Code opened a small code change in 0.27 seconds and OpenCode in 0.55. It isn’t one of the five jobs.\n\nWhen you quit OpenCode, a background process stays behind and makes the next start faster. In that warm reopen, OpenCode took 0.52 seconds and T3 Code 1.57. T3 Code leaves nothing running.",
      limits:
        "T3 Code opens to a new chat and OpenCode to your last one. T3 Code’s new copy starts from GitHub, so its time includes a network check.",
      evidence,
    },
    trial: {
      summary: "OpenCode launches faster.",
      method: "Five rounds per app on one M4 Mac.",
      source: evidence,
      images: [],
      runs: [
        {
          app: "T3 Code",
          tasks: [
            timed(
              "Open the app from a full stop",
              [1432, 1408, 1457, 1400, 1408],
            ),
            timed(
              "Start a chat in a new copy of a large project",
              [1467, 1341, 1109, 1307, 1942],
            ),
            timed(
              "Send a short message in a new chat",
              [584, 534, 500, 534, 492],
            ),
            timed("Open a change across 400 files", [292, 300, 285, 300, 292]),
            timed(
              "Open a chat with 60 long replies",
              [566, 587, 591, 583, 600],
            ),
          ],
        },
        {
          app: "OpenCode",
          tasks: [
            timed("Open the app from a full stop", [799, 791, 816, 808, 842]),
            timed(
              "Start a chat in a new copy of a large project",
              [1142, 1534, 1634, 1600, 1373],
            ),
            timed(
              "Send a short message in a new chat",
              [809, 884, 817, 809, 838],
            ),
            timed("Open a change across 400 files", [300, 275, 273, 292, 284]),
            timed("Open a chat with 60 long replies", [91, 91, 100, 101, 91]),
          ],
        },
      ],
    },
  },
  method: [
    [
      "We tested T3 Code 0.1.18 and OpenCode 2.7.0 on an M4 Mac in December 2026. Both ran the same edit request on the same small JavaScript project with MiMo V2.6 9B, and the opening clips show both apps picking a local Qwen2.5-Coder model in Ollama and streaming the same short JavaScript helper prompt. That shows how each app feels to use, not which one writes better code.",
    ],
    [
      "An earlier OpenCode take put EB after PB and didn’t finish. We then clarified the prompt, turned thinking off and fixed the model’s settings for both apps. T3 Code never ran the first prompt.",
    ],
    [
      "**We chose the feature rows before checking either app.** They’re the most-wanted requests in each project, plus what people who compare the two keep bringing up. “Hands-on” means we did it ourselves. The rest comes from each maker’s own pages. We didn’t have a Claude plan to test with, so what we say about Claude Code comes from both makers’ docs.",
    ],
    [
      "**We chose the timed jobs before timing them too.** Only two took either app longer than a second, and we need three to grade speed. So the page shows the times without a grade.",
    ],
    [
      "Compatibility, Development and User feedback come from our reviews of each app. ",
      { text: "See every run, prompt and timing", href: evidence },
      ".",
    ],
  ],
  prices:
    "**Both apps are free and open source.** You pay for the models. A Claude or ChatGPT plan you already have works in either one.",
  related: [
    {
      name: "OpenCode vs Pi",
      path: "/apps/guides/opencode-vs-pi/",
      icon: "/store-preview/icons/opencode.png",
    },
  ],
};
