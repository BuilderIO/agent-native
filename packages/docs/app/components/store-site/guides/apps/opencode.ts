import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opencode: AppGuide = {
  id: "opencode",
  name: "OpenCode",
  path: "/apps/reviews/opencode/",
  title: "OpenCode review 2027: Can it replace Claude Code?",
  description:
    "OpenCode suits people who want models beyond Claude, or want to run one on their own computer. Claude Code suits people who are happy with Claude or want scheduled jobs to run while their computer is off, without managing a server. How the two compare.",
  intro:
    "OpenCode does the same job as Claude Code with almost any model, including free ones and ones on your own computer. Claude Code is built around Claude. Is a free choice of models worth leaving it for?",
  verdict: {
    intro:
      "OpenCode is a free, open-source coding agent for people who want to pick their own AI model. You type a request, follow the steps and check the changes, much as you do in Claude Code. **Both let you switch models. OpenCode also lets you choose models from other companies, or run one on your own computer.** That freedom has a cost: how good the work is depends on your choice.",
    good: [
      "**You can choose almost any model.** OpenCode connects to more than 200 providers, and each helper agent can use a different one. Claude Code is designed for Claude, and its maker doesn’t support using it with anything else.",
      "**You can start without paying.** Some models are free and don’t need an account. About half of those may use what you send to improve the model, so read the terms before you try one on private work. OpenCode also accepts ChatGPT Plus and Pro subscriptions.",
      "**OpenCode says you can run a model on your own computer.** Then your code doesn’t go to a model company. If Ollama or LM Studio is running, OpenCode finds its models by itself. With any hosted model, the parts of your code it reads go to the company that runs it.",
    ],
    bad: [
      "**OpenCode can edit files without asking.** Set your permissions before you point it at work you care about. Or press Shift and Tab for Plan, which OpenCode says doesn’t edit normal project files. Plan can still run commands, so set those permissions too. Claude Code can also edit files without asking. Anthropic says its automatic mode checks some actions before allowing them.",
      "**Version 2 put off some regular users.** They call it buggy or cluttered, and a few left. Separately, and in some cases before version 2, people reported heavy memory or processor use. One said a small server stopped responding when OpenCode started.",
      "**Running jobs while your computer is off takes a server.** OpenCode’s documentation describes how to run it on a separate one that you look after. Its interface for creating scheduled jobs is experimental. Claude Code offers a cloud service for this, still a research preview.",
    ],
  },
  edition: "Checked December 2026 · OpenCode 2.6.7 · Mac, Windows and Linux",
  choice:
    "A free, open-source Claude Code alternative that works with almost any model",
  reason:
    "OpenCode’s documentation describes a familiar way of working, with a wider choice of models. **Start on a free one, use the ChatGPT or Claude plan you already pay for, or run a model on your own computer.**",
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
      source:
        "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
      width: 1540,
      height: 950,
    },
  ],
  originalLead: "/store-preview/guides/claude-code/claude-code-editor.webp",
  headline: "How does OpenCode look next to Claude Code?",
  body: "**OpenCode looks more like an app than a terminal.** Tabs run along the top, and a side panel shows how full the conversation is. There’s also a desktop app, and a phone app for checking on a job.",
  result:
    "The model’s name sits at the bottom of the message box, where you can see which one you’re using.",
  snag: "More choice means more to decide. Before your first real job you’ll want to pick a model, read its terms and set your permissions.",
  comparison: "Features: can OpenCode replace Claude Code?",
  tradeoff:
    "For most work on your own computer, OpenCode can take over. Both apps have project instructions, skills, helper agents and undo. **OpenCode gives you a wider choice of models. Claude Code offers cloud scheduling.** Scheduled jobs can run while your computer is off if you set up and maintain a separate always-on OpenCode server. The interface for creating them is experimental. Claude Code’s cloud scheduled tasks run on Anthropic’s computers while yours is off, unless your organization hosts them itself. Its desktop schedules and /loop need your computer on.",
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
              src: "/store-preview/guides/opencode-review/opencode-model.webp",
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
            "**The catch:** Some people say their local models made mistakes or stopped halfway. Try yours on a small job first.",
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
            "**On the plus side:** OpenCode’s maker says you can start a job on your computer and check on it from its phone app.",
          ],
        },
        {
          text: [
            "**The catch:** OpenCode doesn’t make those copies until you ask, or set it as the default. Claude Code’s desktop app is the same. Anthropic says Claude Code’s terminal list usually makes one for each new background job in a Git project. That list is still a preview.",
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
            "Yes, and the two desktop apps are alike here. Both makers say their apps show changed files beside the chat, let you comment on a line for the agent to fix, and include a browser. **Undo has gaps in both apps**, so commit your work before a big job.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/opencode-review/opencode-changes.webp",
              alt: "Changes to a file in OpenCode’s terminal app, with removed lines in red, added lines in green and five passing tests below",
              width: 2130,
              height: 1270,
            },
            {
              label: "Claude Code",
              src: "/store-preview/guides/opencode-review/claude-code-review.webp",
              alt: "Claude Code’s desktop app listing changes file by file, with removed lines in red and added lines in green",
              width: 1800,
              height: 1073,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** OpenCode shows changes in color in the terminal too, as in its picture above.",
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
          href: "https://claude.com/resources/articles/preview-review-and-merge-with-claude-code",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Does your Claude Code setup work in OpenCode?",
    body: "Mostly. OpenCode normally reads your CLAUDE.md file and finds skills in your .claude folder. If you connect your Claude subscription through Claude Agent, neither carries over. If a folder also has an AGENTS.md file, OpenCode follows that one instead. **Write your permission rules again**, because they work differently: in OpenCode, the last rule that matches wins. Plan to set up your hooks and connected tools (MCP servers) again, and keep Claude Code around if you need your old conversations. You can use both on one project while you decide.",
    evidence: {
      label: "How OpenCode reads project instructions",
      href: "https://opencode.ai/docs/instructions/",
    },
  },
  takeaway:
    "**Switch to OpenCode if you want models beyond Claude**, want to keep code on your own computer, or want to stop paying for a plan you barely use. If you’re unsure, try one of its free models on a public project for a week.\n\n**Stay with Claude Code if you’re happy with Claude**, or want scheduled jobs that run while your computer is off without looking after a server.",
  activity:
    "**OpenCode is changing very quickly.** Its public code went from about 1,100 changes in June 2026 to about 4,700 in November. The count includes automated changes. New features arrive fast, and version 2 shows the other side of that: some regular users didn’t like what changed.",
  method: [
    [
      "This review covers OpenCode 2.6.7 and Claude Code 2.1.355, in December 2026. It’s based on each maker’s documentation, their own pictures and people’s reports, not on our own use of the two apps. We haven’t given both the same coding job, so it doesn’t say which one writes better code.",
    ],
    [
      "Speed isn’t graded. Compatibility doesn’t apply, because both work on the same ordinary files. How good the code is depends on the model, so it isn’t part of any grade.",
    ],
    [
      "Development is the share of the last 12 full months with a public release. Both had one every month.",
    ],
    [
      "Scheduled jobs with your computer off count as half a point for OpenCode, because ",
      {
        text: "the always-on server",
        href: "https://opencode.ai/docs/cli/web/",
      },
      " is yours to run. OpenCode marks ",
      {
        text: "the interface for creating those jobs",
        href: "https://github.com/anomalyco/opencode/blob/v2.6.7/packages/protocol/src/groups/automation.ts",
      },
      " as experimental. Claude Code’s ",
      {
        text: "cloud scheduled tasks",
        href: "https://code.claude.com/docs/en/routines",
      },
      " are a research preview.",
    ],
    ["All the pictures are the makers’ own. Some show earlier models."],
    [
      "A Claude model wrote this review, and Gemini and Muse models helped sort the user reviews. Claude’s maker, Anthropic, also makes Claude Code, and Google and Meta make coding agents too.",
    ],
  ],
  original: "claude-code",
  studies: {},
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
