import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opencode: AppGuide = {
  id: "opencode",
  name: "OpenCode",
  path: "/apps/reviews/opencode/",
  title: "OpenCode review 2027: Can it replace Claude Code?",
  description:
    "Choose OpenCode to switch between providers or run a model locally. Keep Claude Code if you want Anthropic to run scheduled jobs while your computer is off.",
  intro:
    "OpenCode lets you change model providers without changing coding tools. How much of your Claude Code setup can you keep?",
  verdict: {
    intro:
      "You can try OpenCode on the same project you use in Claude Code. **You can switch model providers without switching tools**, but you’ll need to check which instructions and permissions carry over.",
    good: [
      "**You can use different models for different jobs.** OpenCode’s docs say each helper can use its own model. Anthropic supports Claude models in Claude Code, even though a gateway can connect it to others.",
      "**You can start without paying.** OpenCode offers free models. Its provider guide also explains how to sign in with a ChatGPT Plus or Pro plan you already have.",
      "**You can run a model on your own computer.** One developer reports using OpenCode with Ollama. Another says a local model stopped halfway through jobs, so try yours on a change you can check by hand.",
    ],
    bad: [
      "**Your permission rules need another look.** OpenCode’s guide says the last matching rule wins. Set separate rules for file edits and commands if you want to approve both.",
      "**A small server can struggle.** One user says their server stopped responding when OpenCode started. Another switched tools after seeing high processor use.",
      "**Overnight jobs take more setup.** OpenCode’s server can run them on another computer you keep on. Anthropic offers to run Claude Code’s cloud jobs for you.",
    ],
  },
  edition:
    "December 2026 · OpenCode 2.6.7 and Claude Code 2.1.355 · Terminal and desktop",
  choice:
    "A free, open-source Claude Code alternative with a choice of model providers",
  reason:
    "OpenCode’s provider guide covers both hosted and local models. **You can try a free model on a public project before paying for one.**",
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
      source:
        "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
      width: 1540,
      height: 950,
    },
  ],
  originalLead: "/store-preview/guides/claude-code/claude-code-editor.webp",
  headline: "How does OpenCode look next to Claude Code?",
  body: "In the makers’ screenshots, **OpenCode shows the files it changed beside the test results** in its desktop app. **Claude Code shows the test it wrote beside the original function** in VS Code.",
  result:
    "In OpenCode, the model’s name sits at the bottom of the message box. Check it before you send a request.",
  snag: "More choice means more to decide. Before your first real job you’ll want to pick a model, read its terms and set your permissions.",
  comparison: "Features: can OpenCode replace Claude Code?",
  tradeoff:
    "Both makers document project instructions, permissions, skills and helper agents. **The biggest difference for overnight work is who keeps a computer running.** Anthropic hosts Claude Code’s cloud schedules. Its desktop schedules and /loop need your computer on. OpenCode’s server can run elsewhere if you give it access to the project.",
  stories: [
    {
      kind: "story",
      id: "models",
      heading: "Can you choose the model in OpenCode?",
      blocks: [
        {
          text: [
            "Yes. One developer switches models to fit the task or when a plan runs low. **Check which model is selected before you send any code.** In OpenCode’s example below, it’s Claude.",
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
            "**You can use a local model for one job and a hosted model for the next.** OpenCode’s provider guide covers both options.",
          ],
        },
        {
          text: [
            "**The catch** is that each provider sets its own terms. Check what happens to your code before using a free model on a private project.",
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
          text: "One developer’s experience with a local model",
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
            "Yes. OpenCode’s desktop app lists jobs down the side or gives each one a tab. Claude Code’s terminal view groups them by which ones need an answer. **Give each job its own copy of the project** so two jobs don’t change the same file.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/opencode-review/opencode-agents.webp",
              alt: "OpenCode’s desktop app lists six jobs on the left and shows a request for press kit copy on the right",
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
            "**You can check on jobs from your phone.** Both makers offer phone apps for this.",
          ],
        },
        {
          text: [
            "**Check where each job will edit files.** Both desktop guides describe how to give a job its own copy. Anthropic says its terminal view usually makes a separate copy for each new background job in a Git project.",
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
        ", ",
        { text: "OpenCode on mobile", href: "https://opencode.ai/" },
        ", ",
        {
          text: "Claude Code on mobile",
          href: "https://code.claude.com/docs/en/overview",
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
            "**You can read the changes line by line.** In the makers’ examples, OpenCode puts test results below the edit in the terminal. Claude Code groups the edits by file in its desktop app.",
          ],
        },
        {
          text: [
            "**Check what undo covers.** OpenCode says it needs Git and skips ignored files and new files over 2 MB. Anthropic says Claude Code misses files changed only by shell commands and most edits by helper agents.",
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
  performance:
    "**In our scripted terminal test, OpenCode took much longer than Claude Code and Codex CLI to read and change files. Searching was close across all three.** Reading and editing 40 files took OpenCode 13.1 seconds and the other two 4.2 each, counting only the apps’ own time. Reading 200 files took 30.1 seconds against 11.1 for each of the others. Finding 100 phrases took OpenCode 4.9 seconds, Claude Code 4.8 and Codex CLI 4.5. No AI model ran, and a model’s thinking time would come on top.",
  compatibility: {
    heading: "Does your Claude Code setup work in OpenCode?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Your project files stay where they are, but not all of your Claude Code setup carries over.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Project files, CLAUDE.md & .claude skills",
          cells: [
            { status: "unknown", text: "Documented, untested" },
            "OpenCode’s guide says it reads CLAUDE.md (unless AGENTS.md is in the same folder) and can find skills in your .claude folder.",
          ],
        },
        {
          app: "Claude plan via Claude Agent mode",
          cells: [
            { status: "partial", text: "Skips Claude Code setup" },
            "OpenCode’s guide says Claude Agent runs Claude Code after sign-in, but skips your Claude Code settings, CLAUDE.md, hooks, skills, memory and MCP servers.",
          ],
        },
        {
          app: "Overnight scheduled jobs",
          cells: [
            { status: "partial", text: "Needs a computer left on" },
            "OpenCode’s guide explains how to run its server on a computer that stays on. Anthropic runs Claude Code’s cloud jobs for you.",
          ],
        },
      ],
    },
    body: "Before you let OpenCode change a real project, set separate permission rules for file edits and commands. The last matching rule wins.",
    evidence: {
      label: "How OpenCode reads project instructions",
      href: "https://opencode.ai/docs/instructions/",
    },
  },
  takeaway:
    "**Switch to OpenCode** if you want to choose a different model for each job or run one locally. Try it on a small change in a public project, then check the edits and run your tests.\n\n**Keep Claude Code** if you rely on your existing Claude setup or want Anthropic to run jobs while your computer is off.",
  activity:
    "**Both apps shipped a numbered release every month** from December 2025 through November 2026.",
  method: [
    [
      "We checked features against both makers’ documentation and OpenCode’s public code. The grades don’t measure which app writes better code.",
    ],
    [
      "We timed three scripted jobs in the terminal with no AI model running. The speed grade leaves out the waits we added to each reply and doesn’t count toward Overall.",
    ],
    [
      "Development counts the months with a dated public release over the last 12 full months (December 2025 through November 2026).",
    ],
    [
      "Scheduled jobs with your computer off count as half a point for OpenCode, because ",
      {
        text: "the always-on server",
        href: "https://opencode.ai/docs/cli/web/",
      },
      " is yours to run. OpenCode’s ",
      {
        text: "scheduler",
        href: "https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/automation.ts#L881-L923",
      },
      " checks for jobs on that machine. Anthropic hosts Claude Code’s ",
      {
        text: "cloud scheduled tasks",
        href: "https://code.claude.com/docs/en/routines",
      },
      ".",
    ],
    [
      "Anthropic makes Claude Code and the Claude model that drafted this review. OpenAI’s GPT edited it. Google’s Gemini and Meta’s Muse helped sort user reports. OpenAI, Google and Meta also make coding tools.",
    ],
  ],
  credits: [
    {
      text: "The screenshots come from the makers and show different projects. Some show earlier models.",
    },
  ],
  original: "claude-code",
  studies: {},
  questions: [
    [
      "Is OpenCode really free?",
      "**The app is free and open source.** Some models are free too. OpenCode lists its Go plan at $10 a month before tax. Claude Pro includes Claude Code for $20 a month, and API usage is billed separately.",
      "OpenCode’s plans and prices",
      "https://opencode.ai/console/go",
    ],
    [
      "Can I use my Claude plan in OpenCode?",
      "**Yes.** OpenCode’s guide says to install Claude Code and sign in first, then connect Claude Agent in OpenCode. It runs Claude Code but skips your Claude Code settings, CLAUDE.md, hooks, skills, memory and MCP servers.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "What’s the catch with OpenCode’s free models?",
      "**Check how the provider uses your code.** OpenCode lists which models may use what you send to improve them. Read the terms for the model you choose before sharing private work.",
      "Privacy for each OpenCode model",
      "https://opencode.ai/docs/zen/",
    ],
    [
      "Does OpenCode work inside VS Code?",
      "OpenCode’s extension listing describes a chat panel for VS Code. It’s in beta, so check that it supports the way you work before switching.",
      "OpenCode’s chat panel for VS Code",
      "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2",
    ],
    [
      "Can I run a job overnight with my laptop closed?",
      "**Yes, if another computer stays on.** OpenCode’s guide explains how to run its server there. Give it access to your project, then ask the agent to schedule the job. You can manage it with /automation.",
      "OpenCode’s standalone server",
      "https://opencode.ai/docs/cli/web/",
    ],
  ],
};
