import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursor: OriginalGuide = {
  slug: "cursor",
  name: "Cursor",
  icon: "/store-preview/brands/cursor.png",
  window: {
    src: "/store-preview/guides/cursor/cursor-page-picture.png",
    width: 1920,
    height: 1045,
    alt: "Cursor showing Git changes to cart.js and index.js and a passing test in the terminal.",
  },
  slides: [
    {
      src: "/store-preview/guides/cursor/c-cur-main.webp",
      alt: "Cursor with a list of agents, a chat and the changed files.",
      source: "https://cursor.com/changelog/3-0",
    },
    {
      src: "/store-preview/guides/cursor/c-cur-editor.webp",
      alt: "A code file open in Cursor.",
      source: "https://cursor.com/changelog/2-3",
    },
    {
      src: "/store-preview/guides/cursor/c-cur-changes.webp",
      alt: "Reviewing an agent’s changes in Cursor.",
      source: "https://cursor.com/blog/cursor-3",
    },
  ],
  plans:
    "Cursor has a free plan with limits. On new individual plans, cloud agents start at $30 a month with Premium. Third-party models in Cursor’s agent cost extra. Checked December 2026.",
  choices: [
    {
      name: "VS Code",
      href: "https://code.visualstudio.com/",
      fit: "if you want the editor Cursor grew from, free with a limited free Copilot plan",
      source: ["Copilot plans", "https://github.com/features/copilot/plans"],
      checked: "December 2026",
    },
    {
      name: "OpenCode",
      href: "https://opencode.ai/",
      fit: "if you mostly want the agent, in a desktop app or your terminal",
    },
  ],
  guideLink: "Compare Cursor alternatives",
  studies: [
    {
      kind: "images",
      id: "agents",
      heading: "Agents",
      body: "Cursor puts your agents, the chat and the changes in one window. Zed keeps its agents and your code open together.",
      images: [
        {
          label: "Cursor",
          src: "/store-preview/guides/cursor/c-cur-main.webp",
          alt: "Agents in Cursor.",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/cursor/c-zed-agent.webp",
          alt: "Agents in Zed.",
        },
      ],
      credit: [
        {
          text: "Cursor",
          href: "https://cursor.com/changelog/3-0",
        },
        {
          text: "Zed",
          href: "https://zed.dev/blog/parallel-agents",
        },
      ],
    },
    {
      kind: "images",
      id: "reviewing-changes",
      heading: "Reviewing changes",
      body: "Cursor lists changes below the commit button. Zed stacks changes to the README and the TypeScript file in one scrolling view.",
      images: [
        {
          label: "Cursor",
          src: "/store-preview/guides/cursor/c-cur-changes.webp",
          alt: "Reviewing changes in Cursor.",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/cursor/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
        },
      ],
      credit: [
        {
          text: "Cursor",
          href: "https://cursor.com/blog/cursor-3",
        },
      ],
    },
    {
      kind: "images",
      id: "writing-code",
      heading: "Writing code",
      body: "Cursor’s editor looks a lot like VS Code, with less around it.",
      images: [
        {
          label: "Cursor",
          src: "/store-preview/guides/cursor/c-cur-editor.webp",
          alt: "A code file in Cursor.",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/cursor/d-zed-main.webp",
          width: 1280,
          height: 800,
          alt: "Zed with the trail-log project on the left and TypeScript code for hikes in index.ts",
        },
      ],
      credit: [
        {
          text: "Cursor",
          href: "https://cursor.com/changelog/2-3",
        },
      ],
    },
  ],
};
