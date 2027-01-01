import { opencodeModelPicker } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opencode: AppGuide = {
  id: "opencode",
  name: "OpenCode",
  path: "/apps/reviews/opencode/",
  title: "OpenCode review 2027: Can it replace Claude Code?",
  description:
    "OpenCode lets you switch between local and hosted AI models in the terminal or desktop app.",
  intro:
    "OpenCode is a free coding agent that lets you bring your own AI provider, local or hosted. **What do you gain by choosing the model yourself, and what setup lands on you?**",
  verdict: {
    intro:
      "**OpenCode** lets you pick a different model for each coding job. If you want to keep your code on your computer, you’ll need to set up a local model.",
    good: [
      "**You can assign different models to different jobs.** Each helper can run its own model, whereas Claude Code centers on Claude models unless routed through a gateway.",
      "**You can start without paying.** Free models are included, and you can also connect an existing ChatGPT Plus or Pro plan.",
      "**You can run a model on your computer.** Developers describe using OpenCode with Ollama. One said a local model stalled halfway through a job, so try a small change first.",
    ],
    bad: [
      "**Permission rules work differently.** In OpenCode, the last matching rule wins, so set separate rules for file edits and shell commands if you want to approve both.",
      "**Small servers can struggle.** Users report high CPU use and a tiny server locking up on launch.",
      "**Overnight jobs take more setup.** Scheduled runs require leaving OpenCode’s server running on a machine you manage, whereas Anthropic hosts Claude Code’s cloud jobs.",
    ],
  },
  edition:
    "December 2026 · OpenCode 2.6.7 and Claude Code 2.1.355 · Terminal and desktop",
  choice:
    "A free, open-source Claude Code alternative with a choice of model providers",
  reason:
    "OpenCode works with hosted and local models, and **you can test free models on a public project before paying**.",
  window: {
    src: "/store-preview/guides/claude-code/opencode-session.webp",
    width: 3200,
    height: 2000,
    alt: "OpenCode in a terminal, with added lines in green, five passing tests, and a side panel showing 3% of the conversation used",
  },
  slides: [
    {
      src: "/store-preview/guides/claude-code/opencode-desktop.webp",
      alt: "OpenCode reports four passing tests on the left and shows the change from kilometers to miles on the right",
      width: 1280,
      height: 800,
    },
  ],
  originalLead: "/store-preview/guides/claude-code/claude-code-editor.webp",
  hideOriginalGallery: true,
  headline: "How does OpenCode look next to Claude Code?",
  body: "**OpenCode’s desktop app puts the files it changed beside the test results.** Claude Code can work inside VS Code, where a new test appears beside the original function.",
  result:
    "In OpenCode, the model’s name sits at the bottom of the message box, so you can see which model will answer.",
  snag: "More choice means more to decide. Before your first real job you’ll want to pick a model, read its terms and set your permissions.",
  comparison: "Features: can OpenCode replace Claude Code?",
  tradeoff:
    "Both makers document project instructions, permissions, skills and helper agents. **The biggest difference for overnight work is who keeps a computer running.** Anthropic hosts Claude Code’s cloud schedules.\n\nIts desktop schedules and /loop need your computer on. OpenCode’s server can run elsewhere if you give it access to the project. With OpenCode, your project instructions, permissions and the computer it runs on are yours to look after.",
  notes: {
    "project-instructions":
      "Claude Code reads CLAUDE.md, or AGENTS.md in a project without a CLAUDE.md. OpenCode reads both kinds, and uses AGENTS.md if a folder has both.",
    permissions:
      "The rules work differently. In OpenCode, the last matching rule wins.",
    undo: "Claude Code can’t undo a file that only a shell command changed, or most edits by helper agents. OpenCode needs a Git project, and skips ignored files and new files over 2 MB.",
    "model-choice":
      "Claude Code can reach other models through a gateway, but Anthropic doesn’t support it. OpenCode works with more than 200 providers and with models on your own computer.",
    skills: "OpenCode finds the skills in your .claude folder too.",
    "helper-agents": "OpenCode can give each helper its own model.",
    "scripts-plugins":
      "Claude Code runs your scripts through hooks. OpenCode uses plugins.",
    "scheduled-cloud":
      "Cloud scheduled tasks run on Anthropic’s infrastructure while your computer is off. Desktop schedules and /loop require your machine. Anthropic calls the cloud tasks a research preview. In OpenCode, scheduled jobs can run while your computer is off if you set up and maintain a separate always-on OpenCode server.",
    phone:
      "Claude Code works from the Claude phone app. OpenCode has its own iPhone and Android app.",
    mcp: "Both connect to MCP servers, extra tools the agent can call.",
    "desktop-app":
      "Both have desktop apps, so you can work outside the terminal too.",
  },
  stories: [
    {
      kind: "story",
      id: "models",
      taskGuide: {
        path: "/apps/guides/opencode-vs-claude-code/",
        task: "comparing OpenCode and Claude Code",
      },
      heading: "Can you choose the model in OpenCode?",
      blocks: [
        {
          text: [
            "**You can switch models when you hit a plan limit.** One developer does that to keep working, or picks a model to suit the job.",
          ],
        },
        {
          images: [
            {
              label: "OpenCode",
              src: "/store-preview/guides/claude-code/opencode-model-picker-crop2.webp",
              alt: "OpenCode’s model picker open, listing local Ollama models beside hosted OpenCode Free models",
              width: 488,
              height: 370,
            },
          ],
        },
        {
          text: [
            "**You can mix local and hosted models across jobs**, depending on privacy and budget. See how to ",
            {
              text: "run OpenCode with a local Ollama model",
              href: "/apps/guides/opencode-ollama/",
            },
            ".",
          ],
        },
        {
          text: [
            "**The catch** is that each provider sets its own terms for what you send it, free model or not.",
          ],
        },
      ],
      clip: opencodeModelPicker,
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
        ".",
      ],
    },
    {
      kind: "story",
      id: "several",
      taskGuide: {
        path: "/apps/guides/opencode-plugins/",
        task: "the best OpenCode plugins",
      },
      heading: "How do I keep track of several coding jobs at once?",
      blocks: [
        {
          text: [
            "**OpenCode’s desktop app gives each job a sidebar entry or its own tab.** Claude Code’s terminal view groups them by which ones need an answer, which helps when several finish at once.",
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
            "**Give each job its own copy of the project** so two of them don’t change the same file. Both desktop apps support that, and Claude Code’s terminal view typically makes the copy for you when a new background job starts in a Git repository.",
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
      taskGuide: {
        path: "/apps/guides/opencode-vs-pi/",
        task: "comparing OpenCode and Pi",
      },
      heading: "How do you check and undo edits?",
      blocks: [
        {
          text: [
            "**You can comment on the exact line you want the agent to fix.** Both makers say their desktop apps show changed files beside the chat and include a browser.",
          ],
        },
        {
          text: [
            "**Commit your work before a big change.** OpenCode writes edits to disk right away, before you open Review. After /undo, the Review panel can still show the old diff even after the file has reverted, so check git diff if something looks wrong.",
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
            "**You can read the changes line by line.** OpenCode puts test results below the edit in the terminal. Claude Code groups the edits by file in its desktop app.",
          ],
        },
        {
          text: [
            "**Undo has limits.** OpenCode says it needs Git and skips ignored files and new files over 2 MB. Anthropic says Claude Code misses files changed only by shell commands and most edits by helper agents.",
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
    "**OpenCode took longer than Claude Code and Codex CLI on scripted file reads and edits, while searches were close.** Those timings run without an AI model, so real tasks are still mostly waiting on the model.",
  compatibility: {
    heading: "Does your Claude Code setup work in OpenCode?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Standard OpenCode reads CLAUDE.md when AGENTS.md is absent and finds your .claude/skills.** In Claude Agent mode, OpenCode uses AGENTS.md and its own setup instead of loading Claude Code’s.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Project files, CLAUDE.md & .claude skills",
          cells: [
            {
              status: "partial",
              text: "Read when there’s no AGENTS.md",
              source: "https://opencode.ai/docs/rules/",
            },
            "**OpenCode says it reads CLAUDE.md** unless AGENTS.md is in the same folder, and can find skills in your .claude folder.",
          ],
        },
        {
          app: "Claude plan via Claude Agent mode",
          cells: [
            { status: "partial", text: "Skips Claude Code setup" },
            "**Claude Agent signs in with your Claude plan, then runs with OpenCode’s AGENTS.md, skills, tools and permissions.** Claude Code’s own settings, CLAUDE.md, hooks, memory and MCP servers aren’t loaded.",
          ],
        },
        {
          app: "Overnight scheduled jobs",
          cells: [
            { status: "partial", text: "Needs a computer left on" },
            "**OpenCode says to run its server on a computer that stays on** for overnight jobs. Anthropic runs Claude Code’s cloud jobs for you.",
          ],
        },
      ],
    },
    body: "Before you let OpenCode change a real project, **set separate permission rules for file edits and commands**. The last matching rule wins.",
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
      "We checked features against both makers’ documentation and OpenCode’s public code. The grades don’t measure which app writes better code. In our OpenCode undo check, the file was already written to disk when Review opened, and after /undo Review still displayed the old diff while git diff confirmed the original file was restored.",
    ],
    [
      "We timed three scripted jobs in the terminal with no AI model running, including reading and editing 40 files. The speed grade leaves out the waits we added to each reply.",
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
      "Anthropic makes Claude Code and the Claude model that drafted this review. OpenAI’s GPT edited it.\n\nGoogle’s Gemini and Meta’s Muse helped sort user reports. OpenAI, Google and Meta also make coding tools.",
    ],
  ],
  credits: [
    { text: "The pictures show different projects, some with earlier models." },
  ],
  original: "claude-code",
  studies: {},
  questions: [
    [
      "Is OpenCode really free?",
      "**The app is free and open source.** Some models are free too. OpenCode lists its Go plan at $10 a month before tax.\n\nClaude Pro includes Claude Code for $20 a month, and API usage is billed separately.",
      "OpenCode’s plans and prices",
      "https://opencode.ai/console/go",
    ],
    [
      "Can I use my Claude plan in OpenCode?",
      "**Yes, through Claude Agent mode** after signing in to Claude Code. OpenCode’s docs say it brings over your Claude plan using OpenCode’s AGENTS.md and permissions, while leaving Claude Code’s own settings, CLAUDE.md, hooks, memory and MCP servers behind.",
      "Claude Agent in OpenCode",
      "https://opencode.ai/docs/claude-agent/",
    ],
    [
      "What’s the catch with OpenCode’s free models?",
      "**Providers decide how your code is used.** OpenCode lists which models may use what you send to improve them.",
      "Privacy for each OpenCode model",
      "https://opencode.ai/docs/zen/",
    ],
    [
      "Does OpenCode work inside VS Code?",
      "**OpenCode lists a chat panel for VS Code, and it’s in beta.**",
      "OpenCode’s chat panel for VS Code",
      "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2",
    ],
    [
      "Can I run a job overnight with my laptop closed?",
      "**Yes, if another computer stays on.** Run OpenCode’s standalone server there with access to your project, and manage recurring tasks with /automation.",
      "OpenCode’s standalone server",
      "https://opencode.ai/docs/cli/web/",
    ],
  ],
};
