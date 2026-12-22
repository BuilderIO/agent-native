import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursorAlternatives: AlternativesGuide = {
  slug: "cursor",
  lead: "Cursor made a lot of people comfortable letting AI edit their code. Now it has a new owner, a new name and prices that can climb, so it’s fair to ask what else is out there. We compared it with two free, open-source editors, **VS Code (OSS)** and **Zed**, to see what you’d gain and what you’d miss.",
  overview:
    "**Cursor puts the agent first** and lets you drop into the code. **VS Code (OSS) feels closest to it**, because both grew out of VS Code. **Zed puts the code first** and lets you bring in an agent when you want one.",
  original: {
    intro:
      "**A code editor built around AI**, now officially called Grok Build. It started from VS Code, so the layout and most of your extensions will feel familiar.",
    good: "**Its Tab suggestions are the feature people praise most.** Its documentation also covers planning a change before making it, going back to an earlier point, and agents that keep working in the cloud after you close your laptop.",
    bad: "**Heavy use can get expensive**, and people are split on how well its agent handles bigger projects. On today’s plans, cloud agents, models from other companies and using your own API key in its chat start at $30 a month. Cursor’s code is closed, too.",
    slides: [
      {
        src: "/store-preview/guides/cursor/c-cur-main.webp",
        alt: "Cursor with a list of agents, a chat and the changed files.",
        caption:
          "Your agents on the left, the chat in the middle, and what changed on the right.",
        source: "https://cursor.com/changelog/3-0",
      },
      {
        src: "/store-preview/guides/cursor/c-cur-editor.webp",
        alt: "A code file open in Cursor.",
        caption:
          "It’s still a full editor when you want to type the code yourself.",
        source: "https://cursor.com/changelog/2-3",
      },
      {
        src: "/store-preview/guides/cursor/c-cur-changes.webp",
        alt: "Reviewing an agent’s changes in Cursor.",
        caption: "Check each file an agent touched, then keep or undo it.",
        source: "https://cursor.com/blog/cursor-3",
      },
    ],
  },
  apps: {
    "code-server": {
      intro:
        "**VS Code, completely open source, and yours to change.** Cursor started from the same code, so you’ll know your way around. This version, a project called code-server, runs in a browser.",
      good: "**It gets extensions from the same catalog as Cursor**, so most of yours will be there. Copilot comes built in. Its documentation covers planning, agents and suggestions, and says you can use your own API key for chat and agents without paying for a plan.",
      bad: "**You need a computer or server to host it.** Copilot’s suggestions need a GitHub account, and you can’t click on a page to change it like you can in Cursor. A normal browser tab also takes over many shortcuts, unless you install it as an app from Chrome.",
      slides: [
        {
          src: "/store-preview/guides/cursor/d-oss-main.webp",
          alt: "VS Code (OSS) with a project open.",
          caption:
            "The layout Cursor grew out of, with the file tree on the left.",
        },
        {
          src: "/store-preview/guides/cursor/d-oss-git.webp",
          alt: "Reviewing changes in VS Code (OSS).",
          caption: "Old and new code side by side, before you commit.",
        },
        {
          src: "/store-preview/guides/cursor/d-oss-three.webp",
          alt: "Resolving a merge conflict in VS Code (OSS).",
          caption: "Both versions on top, the result underneath.",
        },
        {
          src: "/store-preview/guides/cursor/d-oss-term.webp",
          alt: "Terminal in VS Code (OSS).",
          caption: "The terminal runs on the machine that hosts it.",
        },
      ],
    },
    zed: {
      intro:
        "**Written from scratch in Rust to feel instant**, with coding agents and live collaboration built in.",
      good: "**You bring whichever AI you like, for free.** Its documentation says Zed works with your own API keys, models on your own computer, and agents such as Claude Code and Codex. If you’d rather code without AI, one setting hides all of it.",
      bad: "**Several people who’ve used both prefer Cursor’s suggestions.** Zed has no cloud agents and can’t run VS Code extensions. Some people find its Python and TypeScript support falls short.",
      slides: [
        {
          src: "/store-preview/guides/cursor/d-zed-main.webp",
          alt: "Zed with a project open.",
          caption: "Mostly just your code, with the file tree on the right.",
        },
        {
          src: "/store-preview/guides/cursor/c-zed-agent.webp",
          alt: "Zed with several agents, a chat and a code file.",
          caption: "Zed can run several agents too, each in its own thread.",
          source: "https://zed.dev/blog/parallel-agents",
        },
        {
          src: "/store-preview/guides/cursor/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
          caption: "Review and commit without leaving the editor.",
        },
        {
          src: "/store-preview/guides/cursor/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
          caption: "Pick a side, or keep both, right in the file.",
        },
      ],
    },
  },
};
