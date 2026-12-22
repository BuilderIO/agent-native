import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCodeAlternatives: AlternativesGuide = {
  slug: "vs-code",
  lead: "VS Code is already free, so people leave because it feels heavy, because the AI keeps growing, or because they want an editor that’s open source all the way through. We compared it with **VS Code (OSS)** and **Zed** to see which one you could actually work in.",
  overview:
    "**VS Code (OSS) is the easy one**: it’s VS Code, open all the way through, so there’s very little to relearn. **Zed is where you start to notice a different idea** of what an editor should be: less around the edges, more room for code.",
  original: {
    intro:
      "The original, from Microsoft: **the editor most people already know**, with more extensions than anything else.",
    good: "**Almost anything you need is one extension away.** A debugger and a three-way merge editor are built in, and people praise it for working on other computers over SSH and for Jupyter notebooks.",
    bad: "**It can feel slow and heavy**, and its AI features get mixed reviews. Microsoft’s download also adds proprietary parts to the open-source core.",
    slides: [
      {
        src: "/store-preview/guides/vs-code/d-vs-main.webp",
        alt: "VS Code with a project open.",
        caption:
          "The layout everyone else gets compared with. Icons down the left, tabs on top.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-git.webp",
        alt: "Reviewing changes in VS Code.",
        caption: "Old and new code side by side, before you commit.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-debug.webp",
        alt: "Debugging in VS Code.",
        caption: "Pause on any line and step through the program from there.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-term.webp",
        alt: "Terminal in VS Code.",
        caption: "The terminal sits right under your code.",
      },
    ],
  },
  apps: {
    "code-server": {
      intro:
        "**VS Code, completely open source, and yours to change.** This version, a project called code-server, is built on VS Code’s own code, runs in a browser, and takes mods that reshape the app itself.",
      good: "**Almost everything you know carries over**: layout, settings, debugging, the merge editor and Copilot. Because the whole app is open, you can change the parts VS Code keeps fixed, and it opens on any device with a browser.",
      bad: "**You need a computer or server to host it.** Live Share, Pylance and some other Microsoft extensions aren’t in its catalog. A normal browser tab also takes over many shortcuts, unless you install it as an app from Chrome.",
      slides: [
        {
          src: "/store-preview/guides/vs-code/d-oss-main.webp",
          alt: "VS Code (OSS) with the same project open.",
          caption:
            "You’ll know your way around. Same layout, same menus, same settings.",
        },
        {
          src: "/store-preview/guides/vs-code/d-oss-three.webp",
          alt: "Resolving a merge conflict in VS Code (OSS).",
          caption: "The same three-way merge editor as VS Code.",
        },
        {
          src: "/store-preview/guides/vs-code/d-oss-debug.webp",
          alt: "Debugging in VS Code (OSS).",
          caption: "Breakpoints and stepping work the way you’re used to.",
        },
        {
          src: "/store-preview/guides/vs-code/d-oss-side.webp",
          alt: "Two files side by side in VS Code (OSS).",
          caption: "Split the window as often as you like.",
        },
      ],
    },
    zed: {
      intro:
        "**Written from scratch in Rust to feel instant**, with coding agents and live collaboration built in.",
      good: "**It has the big features without borrowing VS Code’s code**: debugging, Git, AI and remote work are all built in. Live sharing is too, so a teammate can join without an extension.",
      bad: "**It doesn’t run VS Code extensions**, and its own catalog is smaller. Some people find its Python and TypeScript support falls short, notebooks are limited, and it won’t run in a browser.",
      slides: [
        {
          src: "/store-preview/guides/vs-code/d-zed-main.webp",
          alt: "Zed with the same project open.",
          caption:
            "The icon rail is gone, and the file tree sits on the right.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
          caption: "Review and commit without leaving the editor.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-term.webp",
          alt: "Terminal in Zed.",
          caption: "Docked under the file you’re working on.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
          caption: "Pick a side, or keep both, right in the file.",
        },
      ],
    },
  },
};
