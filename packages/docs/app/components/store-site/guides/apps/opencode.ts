import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opencode: AppGuide = {
  id: "opencode",
  name: "OpenCode",
  path: "/apps/reviews/opencode/",
  title: "OpenCode review 2027: Is it good enough to leave Claude Code?",
  description:
    "OpenCode suits people who want to choose their AI model or keep code on their own computer. Keep Claude Code for jobs that run in the cloud.",
  edition: "December 2026 · OpenCode 2.6.7 · Mac, Windows and Linux",
  choice:
    "A free, open-source Claude Code alternative that works with any model",
  reason:
    "OpenCode keeps the way you work and lets you change the model behind it. Start on a free one, use the Claude or ChatGPT plan you already pay for, or run a model on your own computer so your code never leaves it.",
  verdict: {
    intro:
      "OpenCode is a free, open-source coding agent for your terminal and desktop, and it has phone apps too. You pick the model for each job, and if you know Claude Code, the rest will feel familiar.",
    good: [
      "**You can try it without paying or signing up.** It comes with free models that don’t need an account. When you want more, connect the ChatGPT or Claude plan you already have, or one of more than 200 model providers.",
      "**Private code can stay on your computer.** If Ollama or LM Studio is running, OpenCode finds its models by itself. Pick one of those and your code doesn’t have to go to an AI company.",
      "**Most of a Claude Code setup carries over.** OpenCode reads your CLAUDE.md file and finds the skills in your .claude folder, except when you connect a Claude plan. Helper agents and undo are here too. Hooks, permission rules and MCP servers need setting up again.",
    ],
    bad: [
      "**It’s only as good as the model you pick.** Some people say local models make mistakes or run too slowly. The free ones are offered for a limited time, and about half may use your data to improve the model.",
      "**It edits files before you’ve set any limits.** OpenCode doesn’t ask first unless you tell it to. Undo only works in a Git project and skips new files over 2 MB, so set your permissions early. Claude Code’s undo has gaps too, but it reviews risky actions first.",
      "**Version 2 lost some fans.** Some people who used OpenCode every day found the new version buggy or cluttered, and a few of them left.",
      "**We couldn’t confirm a way to run scheduled jobs with your computer off.** OpenCode’s own scheduler only works on a computer that’s switched on. Claude Code can also run scheduled jobs in the cloud while yours is off.",
    ],
  },
  window: {
    src: "/store-preview/guides/claude-code/opencode-session.webp",
    width: 3200,
    height: 2000,
    alt: "OpenCode in a terminal, with added lines in green, five passing tests, and a side panel showing 3% of the conversation used",
  },
  slides: [
    {
      src: "/store-preview/guides/claude-code/opencode-desktop.webp",
      alt: "OpenCode desktop app with a finished dark mode request on the left and the new code on the right",
      caption: "OpenCode’s desktop app puts the changes beside the chat.",
      source:
        "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
      width: 1540,
      height: 950,
    },
  ],
  originalLead: "/store-preview/guides/claude-code/claude-code-editor.webp",
  headline: "How does OpenCode feel next to Claude Code?",
  body: "If you know Claude Code, you can use OpenCode in minutes. You type a request, watch the steps and read the changes at the end. **OpenCode looks more like an app than a terminal**, with tabs along the top and a side panel that shows how full the conversation is. It also has a desktop app with the changes beside the chat.",
  result:
    "The model’s name sits right under the message box in OpenCode. That’s the whole idea of the product: it’s something you pick for this job, not something you signed up for.",
  snag: "OpenCode’s rough patch is version 2. Some people who used it every day found the new one buggy or cluttered, and a few left. It also edits files without asking when you first open it, so set your permissions before you point it at work you care about. Claude Code doesn’t ask about every edit either, but it reviews risky actions first.",
  comparison: "Features: can OpenCode replace Claude Code?",
  tradeoff:
    "Yes, for most work on your own computer. OpenCode has the things people build habits around in Claude Code: project instructions, skills, helper agents and undo. **What you gain is a free choice of models. What you give up is Claude Code’s cloud schedule.** OpenCode can run a job every morning, but only on a computer that’s switched on.",
  stories: [
    {
      kind: "story",
      id: "models",
      heading: "Can you choose the model in OpenCode?",
      blocks: [
        {
          text: [
            "Yes, and it’s what people praise most. OpenCode connects to more than 200 model providers, and each helper agent can use a different model. Claude Code is designed for Claude, and its maker doesn’t support using it with anything else.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/opencode-review/opencode-model.webp",
              alt: "OpenCode’s message box, showing Claude Opus 5.5 as the current model",
              width: 1064,
              height: 560,
            },
          ],
        },
        {
          text: [
            "**Works well:** Models on your own computer are simple to add. If Ollama or LM Studio is running, OpenCode finds its models by itself, and several people now work that way.",
          ],
        },
        {
          text: [
            "**Falls short:** Results swing with the model you choose. Some people report local models that make mistakes, stop halfway or run too slowly to bother with.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Models that work with OpenCode",
          href: "https://opencode.ai/docs/providers/",
        },
        ", ",
        {
          text: "Models that work with Claude Code",
          href: "https://code.claude.com/docs/en/llm-gateway",
        },
        ", ",
        {
          text: "One person’s local setup",
          href: "https://news.ycombinator.com/item?id=50434322",
        },
        ", ",
        {
          text: "Local models that stopped halfway",
          href: "https://news.ycombinator.com/item?id=50786377",
        },
        ", ",
        {
          text: "The picture, from OpenCode’s maker",
          href: "https://opencode.ai/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "several",
      heading: "Can OpenCode work on several jobs at once?",
      blocks: [
        {
          text: [
            "Yes. Start as many as you like and OpenCode lists them down the side, or gives each one a tab. Claude Code does it too, in one list sorted by what needs you.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/opencode-review/opencode-agents.webp",
              alt: "OpenCode’s desktop app with six jobs listed on the left, four of them running, and one open on the right",
              width: 1200,
              height: 750,
            },
            {
              label: "Claude Code",
              src: "/store-preview/guides/claude-code/claude-code-sessions.webp",
              alt: "Claude Code’s list of jobs in a terminal, grouped by needs input, working and completed",
              width: 1872,
              height: 680,
            },
          ],
        },
        {
          text: [
            "**Works well:** You can start a job on your computer and check on it from the OpenCode phone app.",
          ],
        },
        {
          text: [
            "**Falls short:** In OpenCode, two jobs can edit the same file until you give each one its own copy of the project, or make that the default. Claude Code’s desktop app works the same way. Only its terminal list, still a preview, makes the copies for you.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "OpenCode’s desktop app, and its picture",
          href: "https://opencode.ai/desktop",
        },
        ", ",
        {
          text: "Claude Code’s list of jobs, and its picture",
          href: "https://code.claude.com/docs/en/agent-view",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "review",
      heading: "Can you check changes in OpenCode before you keep them?",
      blocks: [
        {
          text: [
            "Yes. OpenCode’s desktop app puts every changed file beside the chat. You can comment on a line and send that back, or look at the result in its own browser.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/claude-code/opencode-desktop.webp",
              alt: "OpenCode’s desktop app, with passing tests and a summary on the left and two changed files on the right",
              width: 1540,
              height: 950,
            },
            {
              label: "Claude Code",
              src: "/store-preview/guides/claude-code/claude-code-editor.webp",
              alt: "Claude Code in a panel inside VS Code, adding a test for the file that’s open",
              width: 2440,
              height: 1236,
            },
          ],
        },
        {
          text: [
            "**Works well:** Changes and test results are easy to read in the terminal too, in color.",
          ],
        },
        {
          text: [
            "**Falls short:** Undo has gaps in both. OpenCode’s needs a Git project and skips new files over 2 MB. Claude Code’s misses files that only a command changed, and most edits by its helper agents. Both also work inside VS Code, but OpenCode’s chat panel there is still a beta.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "OpenCode’s desktop app",
          href: "https://opencode.ai/desktop",
        },
        ", ",
        {
          text: "How undo works in OpenCode",
          href: "https://opencode.ai/docs/snapshots/",
        },
        ", ",
        {
          text: "How undo works in Claude Code",
          href: "https://code.claude.com/docs/en/checkpointing",
        },
        ", ",
        {
          text: "OpenCode in VS Code",
          href: "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2",
        },
        ", ",
        {
          text: "OpenCode’s picture",
          href: "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
        },
        ", ",
        {
          text: "Claude Code’s picture",
          href: "https://code.claude.com/docs/en/vs-code",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Does your Claude Code setup work in OpenCode?",
    body: "Mostly. OpenCode reads your CLAUDE.md file and finds the skills in your .claude folder, so many projects need no changes. If a folder also has an AGENTS.md file, OpenCode follows that one instead. **Write your permission rules again**, because they work differently: in OpenCode, the last rule that matches wins. Hooks need rebuilding as plugins, MCP servers need adding again, and old Claude Code conversations stay where they are. You can use both on one project while you decide.",
    evidence: {
      label: "How OpenCode reads project instructions",
      href: "https://opencode.ai/docs/instructions/",
    },
  },
  takeaway:
    "**Switch to OpenCode if you want to choose your model**, keep code on your own computer, or stop paying for a plan you barely use. **Stay with Claude Code if you’re happy with Claude**, or count on jobs that run in the cloud while your computer is off. If you’re unsure, try one of OpenCode’s free models on a public project for a week. One thing to know: a Claude model wrote this review, and the company behind Claude also makes Claude Code.",
  feedback:
    "OpenCode’s grades cover development and user feedback. Features and speed aren’t graded yet, so there’s no overall grade. Development is the share of the last 12 full months that brought a finished release. Compatibility doesn’t apply, because both work on the same ordinary files. How good the code is depends on the model, so it isn’t part of any grade. Features come from each maker’s documentation.",
  original: "claude-code",
  studies: {},
  questions: [
    [
      "Is OpenCode really free?",
      "**Yes, the app is.** You pay only for the models you choose, and some of those are free too, without an account. OpenCode also sells its own plans, from $10 a month. Claude Code needs a paid Claude plan, from $20 a month, or you pay for what you use.",
      "OpenCode’s plans and prices",
      "https://opencode.ai/docs/go/",
    ],
    [
      "What’s the catch with OpenCode’s free models?",
      "**Sometimes, your data.** About half of them may use what you send to improve the model. The list changes often, so read the terms for the one you pick, and keep private work away from it until you have.",
      "Privacy for each OpenCode model",
      "https://opencode.ai/docs/zen/",
    ],
    [
      "Can I use my Claude plan in OpenCode?",
      "**Yes.** Install Claude Code, sign in, then connect Claude Agent in OpenCode. It runs Claude Code underneath, but doesn’t load your CLAUDE.md, hooks, memory or MCP servers. A ChatGPT plan works too. So does Google AI Ultra, as a trial in which Google may use what you send to improve its models.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "Will OpenCode ask before it changes a file?",
      "**Not at first.** You can make it ask in its settings, or press Shift and Tab to switch to Plan, which looks around without touching your project. Claude Code doesn’t ask about every edit by default either, but it reviews risky actions first.",
      "OpenCode’s permission settings",
      "https://opencode.ai/docs/permissions/",
    ],
    [
      "Does my code stay on my computer with OpenCode?",
      "**Only if the model runs there too.** With any other model, the parts of your code that OpenCode reads go to the company that runs it.",
      "OpenCode’s model providers",
      "https://opencode.ai/docs/providers/",
    ],
  ],
  reports: [
    {
      name: "OpenCode",
      love: "People love **the choice of models**. Many run one on their own computer. One person signs in with several plans and moves between them as limits run out.",
      miss: "**Version 2 upset some long-time users**, who call it buggy or too busy. Others report failed steps, or heavy use of memory and processor.",
      quotes: [
        {
          text: "I think it's an incredible tool and its wide support is a massive boon.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50377557",
        },
        {
          text: "I use only OpenCode free models and occasional 20$ sub from OpenAi or Anthropic. And get complete/working products out of them.",
          source: "Hacker News, October 2026",
          href: "https://news.ycombinator.com/item?id=50016853",
        },
        {
          text: "I found that the v2 TUI+migration was way too slop-ed together for my taste.",
          source: "Hacker News, December 2026",
          href: "https://news.ycombinator.com/item?id=50939106",
        },
        {
          text: "Having come from Claude code, I was a bit shocked that both seem to allow edits by default with no confirmation dialog.",
          source: "Hacker News, July 2026, on OpenCode and Pi",
          href: "https://news.ycombinator.com/item?id=48978778",
        },
      ],
    },
    {
      name: "Claude Code",
      love: "People trust it with **real work, from code review to projects that take months**. One person prefers Claude Code’s design to Codex’s.",
      miss: "**Limits and surprise charges** come up again and again. Some say it refuses legitimate work, and one says it ignores rules once a conversation gets long.",
      quotes: [
        {
          text: "I use Claude Code for code review, and honestly it catches more than human reviewers have in my experience.",
          source: "Hacker News, October 2026",
          href: "https://news.ycombinator.com/item?id=50130765",
        },
        {
          text: "Fable is pretty great and the UI / UX is much better than codex",
          source: "Hacker News, July 2026",
          href: "https://news.ycombinator.com/item?id=48876082",
        },
        {
          text: "A bug in the Claude Code UI where it would show the wrong Fast Mode state cost me $150.",
          source: "Hacker News, December 2026",
          href: "https://news.ycombinator.com/item?id=50793941",
        },
        {
          text: "Claude Code increasingly starts breaking rules after that point, regardless of the model selected.",
          source:
            "Hacker News, December 2026, on conversations more than about 55% full",
          href: "https://news.ycombinator.com/item?id=50890052",
        },
      ],
    },
  ],
};
