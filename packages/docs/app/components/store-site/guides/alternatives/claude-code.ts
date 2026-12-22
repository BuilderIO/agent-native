import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCodeAlternatives: AlternativesGuide = {
  slug: "claude-code",
  lead: "Claude Code reads your project, edits the files and runs the commands, and you need a paid Claude plan or an API account to use it. OpenCode does the same job with almost any model, including free ones and the ones on your own machine. Switching is easier than you might expect. Whether you should depends on the models you like.",
  overview:
    "Day to day, very little. **Both cover the parts people build habits around**: project instructions, permissions, undo, skills, helper agents and connections to other tools. Claude Code pulls ahead when work should carry on without your computer. OpenCode pulls ahead when you want a choice of models.",
  original: {
    intro:
      "Claude Code is Anthropic’s own coding agent, built around Claude models and included in every paid Claude plan.",
    unique:
      "Claude Code shows your message, each file it reads and each edit one after another, so **you can scroll back and see what happened**. For newer users it fills the terminal window, and a panel can show your changes beside the chat. It also runs in a desktop app, a browser, VS Code and JetBrains editors.",
    good: "**There is little to set up and a lot to grow into.** It remembers your project’s habits between sessions, runs your own scripts at set points, and hands parts of a job to helper agents. Scheduled tasks can run in the cloud with your computer off, and you can check on a session from your phone.",
    bad: "**You pay before you can try it**, and heavy use runs into limits. It is built for Claude models. Undo doesn’t cover a file that only a shell command changed, so commit before you let it run scripts.",
    slides: [
      {
        src: "/store-preview/guides/claude-code/claude-code-editor.webp",
        alt: "VS Code with a TypeScript file in the middle and a Claude Code conversation on the right that has written a test file",
        caption: "Claude Code in VS Code, writing a test for the open file.",
        source: "https://code.claude.com/docs/en/vs-code",
        width: 2440,
        height: 1236,
      },
      {
        src: "/store-preview/guides/claude-code/claude-code-sessions.webp",
        alt: "Claude Code in a terminal with one session needing input, one working and two completed",
        caption:
          "Claude Code lists your background sessions, with the ones waiting for you first.",
        source: "https://code.claude.com/docs/en/agent-view",
        width: 1872,
        height: 680,
      },
    ],
  },
  apps: {
    opencode: {
      intro:
        "OpenCode is an open-source coding agent that works with more than 200 model providers, so the tool stays the same when you change models.",
      unique:
        "OpenCode also fills the terminal window. Each edit appears as colored before and after lines, and **a side panel shows how full the conversation is**. It also comes as a desktop app and a phone app.",
      good: "**You can start today without an account or a card**, using its free models. You can also sign in with ChatGPT Plus or Pro, add an API key, or run a model on your own machine. Google AI Ultra works too, but Google may review and learn from code sent that way. It reads your existing CLAUDE.md and Claude skills. It can even use your Claude plan by running Claude Code underneath.",
      bad: "**Quality depends on the model you choose.** Free models come and go, and small local ones can stall partway through a job. Undo only works on files in a Git project. Version 2 changed how the terminal app works, and some long-time users haven’t warmed to it.",
      slides: [
        {
          src: "/store-preview/guides/claude-code/opencode-session.webp",
          alt: "OpenCode in a terminal with added lines in green, a removed line in red and passing tests below",
          caption:
            "OpenCode shows each edit in color, with the conversation’s size on the right.",
          source:
            "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
        },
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
    },
  },
};
