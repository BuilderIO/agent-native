import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCode: OriginalGuide = {
  slug: "vs-code",
  name: "Visual Studio Code",
  icon: "/store-preview/brands/vs-code.png",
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
  plans:
    "Free for Windows, macOS and Linux. AI plans are optional. Checked December 2026.",
  choices: [
    [
      "VSCodium",
      "https://vscodium.com/",
      "for a desktop app built from the same open core",
    ],
  ],
  guideLink: "Compare VS Code alternatives",
  studies: [
    {
      kind: "images",
      id: "merge-conflicts",
      heading: "Merge conflicts",
      body: "Visual Studio Code: Both versions on top, the result underneath. VS Code (OSS): The same merge editor as VS Code. Zed: Pick a side right in the file.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-merge.webp",
          alt: "Merge editor in VS Code.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/vs-code/d-oss-three.webp",
          alt: "Merge editor in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/vs-code/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "git",
      heading: "Git",
      body: "Visual Studio Code: Old and new code, side by side. VS Code (OSS): The same view as VS Code. Zed: Changed files and the commit box sit beside your code.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-git.webp",
          alt: "Reviewing changes in VS Code.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/vs-code/d-oss-git.webp",
          alt: "Reviewing changes in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/vs-code/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "debugging",
      heading: "Debugging",
      body: "Visual Studio Code: The paused line is highlighted, with the call stack on the left. VS Code (OSS): The same debugger, in a browser. Zed: The paused line is highlighted, with the call stack underneath.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-debug.webp",
          alt: "Debugging in VS Code.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/vs-code/d-oss-debug.webp",
          alt: "Debugging in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/vs-code/d-zed-debug.webp",
          alt: "Debugging in Zed.",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "terminal",
      heading: "Terminal",
      body: "Visual Studio Code: Along the bottom, under your code. VS Code (OSS): Runs on the machine that hosts it. Zed: Docked under the file you’re working on.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-term.webp",
          alt: "Terminal in VS Code.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/vs-code/d-oss-term.webp",
          alt: "Terminal in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/vs-code/d-zed-term.webp",
          alt: "Terminal in Zed.",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "finding-files",
      heading: "Finding files",
      body: "Visual Studio Code: Type part of a name and jump straight there. VS Code (OSS): The same shortcut and the same list. Zed: Type part of a name here too.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-find.webp",
          alt: "Finding a file in VS Code.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/vs-code/d-oss-find.webp",
          alt: "Finding a file in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/vs-code/d-zed-find.webp",
          alt: "Finding a file in Zed.",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "side-by-side-files",
      heading: "Side-by-side files",
      body: "Visual Studio Code: Split as often as you like. VS Code (OSS): Works the same way here. Zed: Each side keeps its own tabs.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-side.webp",
          alt: "Split panes in VS Code.",
        },
        {
          label: "VS Code (OSS)",
          src: "/store-preview/guides/vs-code/d-oss-side.webp",
          alt: "Split panes in VS Code (OSS).",
        },
        {
          label: "Zed",
          src: "/store-preview/guides/vs-code/d-zed-side.webp",
          alt: "Split panes in Zed.",
        },
      ],
      credit: [],
    },
  ],
};
