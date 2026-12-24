import type { OriginalGuide } from "../types";
import { vsCodePerformance } from "../vs-code-performance";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCode: OriginalGuide = {
  slug: "vs-code",
  name: "VS Code",
  icon: "/store-preview/brands/vs-code.png",
  window: {
    src: "/store-preview/guides/zed-review/c-vs-main.webp",
    width: 1760,
    height: 1100,
    alt: "VS Code with the scheduling project on the left and round-robin.ts open on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/zed-review/c-vs-main.webp",
      width: 1760,
      height: 1100,
      alt: "The scheduling project and round-robin.ts in VS Code",
      caption:
        "VS Code marks changed lines beside the code and modified files in the file tree.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-main.webp",
      alt: "VS Code with a project open.",
      caption:
        "VS Code puts the file tree on the left and open files in tabs above the code.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-git.webp",
      alt: "Reviewing changes in VS Code.",
      caption: "Old and new code side by side, before you commit.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-debug.webp",
      alt: "Debugging in VS Code.",
      caption:
        "The yellow line shows where the program paused. The call stack is on the left.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-term.webp",
      alt: "Terminal in VS Code.",
      caption: "The terminal sits right under your code.",
    },
  ],
  plans:
    "VS Code is free for Windows, macOS and Linux. AI plans are optional. Checked December 2026.",
  choices: [
    [
      "VSCodium",
      "https://vscodium.com/",
      "for a desktop app built from the same open core",
    ],
  ],
  guideLink: "Compare VS Code alternatives",
  performance: vsCodePerformance,
  studies: [
    {
      kind: "images",
      id: "merge-conflicts",
      heading: "Merge conflicts",
      body: "VS Code shows both versions above the result. Zed lets you pick a side in the file.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-merge.webp",
          alt: "Merge editor in VS Code.",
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
      body: "VS Code shows one file’s changes. Zed stacks the README above the TypeScript file, with old and new lines side by side in each.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-git.webp",
          alt: "Reviewing changes in VS Code.",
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
      body: "VS Code puts the call stack on the left. Zed puts it below the paused line.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-debug.webp",
          alt: "Debugging in VS Code.",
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
      body: "VS Code and Zed both show a terminal below the code.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-term.webp",
          alt: "Terminal in VS Code.",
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
      body: "Type part of a filename in VS Code or Zed to see matching files.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-find.webp",
          alt: "Finding a file in VS Code.",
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
      body: "VS Code and Zed both keep separate tabs on each side of a split window.",
      images: [
        {
          label: "VS Code",
          src: "/store-preview/guides/vs-code/d-vs-side.webp",
          alt: "Split panes in VS Code.",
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
