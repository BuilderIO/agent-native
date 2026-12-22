import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opencode: AppGuide = {
  id: "opencode",
  name: "OpenCode",
  path: "/apps/reviews/opencode/",
  title: "OpenCode review 2027: Can it replace Claude Code?",
  description: "OpenCode suits people who want to choose the model, or run one on their own computer. Claude Code suits people who are happy with Claude or want scheduled jobs in the cloud. How the two compare.",
  intro: "OpenCode does the same job as Claude Code with almost any model, including free ones and ones on your own computer. Claude Code is built around Claude. Is a free choice of models worth leaving it for?",
  verdict: {
    intro: "OpenCode follows the same routine as Claude Code: you type a request, watch the steps and read the changes at the end. **The difference is that you pick the model**, and you can pick a different one tomorrow. That freedom has a cost: how good the work is depends on your choice.",
    good: [
      "**You can choose almost any model.** OpenCode connects to more than 200 providers, and each helper agent can use a different one. Claude Code is designed for Claude, and its maker doesn’t support using it with anything else.",
      "**You can start without paying.** Some models are free and don’t need an account. About half of those may use what you send to improve the model, so read the terms before you try one on private work. If you already pay for ChatGPT, that plan works too.",
      "**Your code can stay on your computer.** If Ollama or LM Studio is running, OpenCode finds its models by itself. Small local models can make mistakes or stop halfway. With any hosted model, the parts of your code it reads go to the company that runs it.",
    ],
    bad: [
      "**It edits files without asking until you change that.** Set your permissions before you point it at work you care about, or press Shift and Tab for Plan, which blocks file edits. Plan can still run commands, so set those permissions too. Claude Code doesn’t ask about every edit either, but it reviews risky actions first.",
      "**Version 2 put off some regular users.** They call it buggy or cluttered, and a few left. Separately, and in some cases before version 2, people reported heavy memory or processor use. One said a small server stopped responding when OpenCode started.",
      "**Scheduled jobs in the cloud aren’t confirmed.** OpenCode has its own timer, but we couldn’t confirm that it runs with your computer off. Its version 1 documentation describes a separate route through GitHub. Claude Code has cloud scheduling built in.",
    ],
  },
  edition: "Checked December 2026 · OpenCode 2.6.7 · Mac, Windows and Linux",
  choice: "A free, open-source Claude Code alternative that works with almost any model",
  reason: "OpenCode keeps the way you work and lets you change the model behind it. **Start on a free one, use the ChatGPT or Claude plan you already pay for, or run a model on your own computer.**",
  window: {
    src: "/store-preview/guides/claude-code/opencode-session.webp",
    width: 3200,
    height: 2000,
    alt: "OpenCode in a terminal, with added lines in green, five passing tests, and a side panel showing 3% of the conversation used",
  },
  slides: [
    {
      src: "/store-preview/guides/claude-code/opencode-desktop.webp",
      alt: "OpenCode’s desktop app, with passing tests and a summary on the left and two changed files on the right",
      caption: "OpenCode’s desktop app puts the changes beside the chat.",
      source: "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
      width: 1540,
      height: 950,
    },
  ],
  originalLead: "/store-preview/guides/claude-code/claude-code-editor.webp",
  headline: "How does OpenCode look next to Claude Code?",
  body: "**OpenCode looks more like an app than a terminal.** Tabs run along the top, and a side panel shows how full the conversation is. There’s also a desktop app, and a phone app for checking on a job.",
  result: "The model’s name sits at the bottom of the message box. That’s the whole idea of OpenCode: a model is something you pick for this job, not something you signed up for.",
  snag: "More choice means more to decide. Before your first real job you’ll want to pick a model, read its terms and set your permissions.",
  comparison: "Features: can OpenCode replace Claude Code?",
  tradeoff: "Yes, for most work on your own computer. OpenCode has the things people build habits around in Claude Code: project instructions, skills, helper agents and undo. **What you gain is a free choice of models. What you may give up is Claude Code’s built-in cloud scheduling.**",
  stories: [
    {
      kind: "story",
      id: "models",
      heading: "Can you choose the model in OpenCode?",
      blocks: [
        {
          text: [
            "Yes, and people who use OpenCode praise it. Several run one on their own computer, and one signs in with several plans and moves between them as limits run out. **Results swing with the model you choose.**",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/opencode/opencode-model.webp",
              alt: "OpenCode’s message box, showing Claude Opus 5.5 as the current model",
              width: 1064,
              height: 560,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** You can switch models without changing tools or projects, according to OpenCode’s documentation.",
          ],
        },
        {
          text: [
            "**The catch:** Some people report local models that make mistakes, stop halfway or run too slowly to bother with. Try yours on a small job first.",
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
          text: "One person’s several plans",
          href: "https://news.ycombinator.com/item?id=48563443",
        },
        ", ",
        {
          text: "Local models that stopped halfway",
          href: "https://news.ycombinator.com/item?id=50786377",
        },
        ", ",
        {
          text: "OpenCode’s own picture",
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
            "Yes. OpenCode lists them down the side, or gives each one a tab. Claude Code does it too, in one list sorted by what needs you. **Give each job its own copy of the project**, or two of them can edit the same file.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/opencode/opencode-agents.webp",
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
            "**On the plus side:** OpenCode’s maker says you can start a job on your computer and check on it from its phone app.",
          ],
        },
        {
          text: [
            "**The catch:** OpenCode doesn’t make those copies until you ask, or set it as the default. Claude Code’s desktop app is the same. Only Claude Code’s terminal list, still a preview, makes them for you.",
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
        ", ",
        {
          text: "Claude Code’s desktop app",
          href: "https://code.claude.com/docs/en/desktop",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "review",
      heading: "Can you check changes before you keep them?",
      blocks: [
        {
          text: [
            "Yes, and the two desktop apps are alike here. Both put changed files beside the chat, let you comment on a line for the agent to fix, and have a browser for looking at the result. **Undo has gaps in both apps**, so commit your work before a big job.",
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
            "**On the plus side:** OpenCode shows changes in color in the terminal too, so you don’t need its desktop app for this.",
          ],
        },
        {
          text: [
            "**The catch:** OpenCode’s undo needs a Git project and skips new files over 2 MB. Claude Code’s misses files that only a command changed, and most edits by its helper agents.",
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
          text: "Claude Code’s desktop app",
          href: "https://code.claude.com/docs/en/desktop",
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
          text: "OpenCode’s own picture",
          href: "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
        },
        ", ",
        {
          text: "Claude Code’s own picture",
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
  takeaway: "**Switch to OpenCode if you want to choose your model**, keep code on your own computer, or stop paying for a plan you barely use. If you’re unsure, try one of its free models on a public project for a week.\n\n**Stay with Claude Code if you’re happy with Claude**, or count on its built-in cloud jobs while your computer is off. One thing to know: a Claude model wrote this review, and the company behind Claude also makes Claude Code.",
  activity: "**OpenCode is changing very quickly.** Its public code went from about 1,100 changes in June 2026 to about 4,700 in November. The count includes automated changes. New features arrive fast, and version 2 shows the other side of that: some regular users didn’t like what changed.",
  method: [
    [
      "This review covers OpenCode 2.6.7 and Claude Code 2.1.355, in December 2026. It’s based on each maker’s documentation, their own pictures and people’s reports, not on our own use of the two apps. We haven’t given both the same coding job, so it doesn’t say which one writes better code.",
    ],
    [
      "Speed isn’t graded yet, so there’s no overall grade. Compatibility doesn’t apply, because both work on the same ordinary files. How good the code is depends on the model, so it isn’t part of any grade.",
    ],
    [
      "Development is the share of the last 12 full months with a public release. Both had one every month.",
    ],
    [
      "We couldn’t confirm that OpenCode’s own timer runs with your computer off. The other route, through GitHub, is in ",
      {
        text: "its version 1 documentation",
        href: "https://opencode.ai/docs/github/",
      },
      ".",
    ],
    [
      "All the pictures are the makers’ own. Some show earlier models.",
    ],
  ],
  original: "claude-code",
  studies: {
  },
  questions: [
    [
      "Is OpenCode really free?",
      "**Yes, the app is.** You pay only for the models you choose, and some of those are free too. OpenCode also sells its own plans, from $10 a month. Claude Code needs a paid Claude plan, from $20 a month, or you pay for what you use.",
      "OpenCode’s plans and prices",
      "https://opencode.ai/docs/go/",
    ],
    [
      "Can I use my Claude plan in OpenCode?",
      "**Yes.** Install Claude Code, sign in, then connect Claude Agent in OpenCode. It runs Claude Code underneath, but doesn’t load your Claude Code settings, CLAUDE.md, hooks, skills, memory or MCP servers.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "What’s the catch with OpenCode’s free models?",
      "**Sometimes, your data.** In December 2026, six of the twelve could use what you send to improve the model. The list changes often, and OpenCode’s site gives the terms for each one.",
      "Privacy for each OpenCode model",
      "https://opencode.ai/docs/zen/",
    ],
    [
      "Does OpenCode work inside VS Code?",
      "**Yes.** Its main extension opens OpenCode in a terminal beside your code. A version with a chat panel is still a beta.",
      "OpenCode’s chat panel for VS Code",
      "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2",
    ],
  ],
};
