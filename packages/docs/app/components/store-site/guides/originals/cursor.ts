import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursor: OriginalGuide = {
  slug: "cursor",
  name: "Cursor",
  icon: "/store-preview/brands/cursor.png",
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
  plans:
    "Cursor is free with limits. Plus costs $8, Premium $30, Super $100 and Ultra $200 a month. Cloud agents start at Premium. Models from other companies are billed separately. Checked December 2026.",
  choices: [
    [
      "OpenCode",
      "https://opencode.ai/",
      "if you mostly want the agent, in a desktop app or your terminal",
    ],
  ],
  guideLink: "Compare Cursor alternatives",
  studies: [
    {
      kind: "images",
      id: "agents",
      heading: "Agents",
      body: "Cursor puts your agents, the chat and the changes in one window. Zed lists its agents on the left and keeps your code open beside the chat.",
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
      body: "Cursor lists every changed file in one place, with a commit button at the top. VS Code (OSS) and Zed show the old and new code side by side.",
      images: [
        {
          label: "Cursor",
          src: "/store-preview/guides/cursor/c-cur-changes.webp",
          alt: "Reviewing changes in Cursor.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/cursor/d-oss-git.webp",
          alt: "Reviewing changes in VS Code (OSS).",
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
      body: "Cursor’s editor looks a lot like VS Code, with less around it. VS Code (OSS) has a column of icons down the left and tabs along the top. Zed leaves out that column and puts the file tree on the right.",
      images: [
        {
          label: "Cursor",
          src: "/store-preview/guides/cursor/c-cur-editor.webp",
          alt: "A code file in Cursor.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/cursor/d-oss-main.webp",
          alt: "A code file in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/cursor/d-zed-main.webp",
          alt: "A code file in Zed.",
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
