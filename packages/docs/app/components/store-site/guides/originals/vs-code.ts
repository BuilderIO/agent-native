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
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-main.webp",
      alt: "VS Code with a project open.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-git.webp",
      alt: "Reviewing changes in VS Code.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-debug.webp",
      alt: "Debugging in VS Code.",
    },
    {
      src: "/store-preview/guides/vs-code/d-vs-term.webp",
      alt: "Terminal in VS Code.",
    },
  ],
  plans:
    "VS Code is free for Windows, macOS and Linux. AI plans are optional. Checked December 2026.",
  choices: [
    {
      name: "VSCodium",
      href: "https://vscodium.com/",
      fit: "for a desktop app built from the same open core",
    },
  ],
  guideLink: "Compare VS Code alternatives",
  performance: vsCodePerformance,
  studies: [
    {
      kind: "images",
      id: "merge-conflicts",
      heading: "What happens when two people change the same line?",
      body: "**VS Code gives you more help with a messy conflict.** It puts the two versions side by side, with the result below, so you can take a piece from each. Zed marks the clash inside the file and offers three buttons: keep one, keep the other or keep both. That’s quicker when one side is plainly right.",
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
      heading: "Can you check your changes before you commit?",
      body: "Yes, in both. The difference shows when you’ve touched several files. VS Code can show several changed files together too, but here it has one file open, with the old lines on the left and the new ones on the right. **Zed puts every changed file on one page**, so you scroll from the README straight into the code.",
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
      heading: "Can you pause your code and look around?",
      body: "Yes. We stopped the same script on the same line in both editors. **Zed keeps the debugger in one panel under your code.** VS Code splits it, with the call stack and breakpoints down the left and the console below.",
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
      heading: "Can you run commands without leaving the editor?",
      body: "Yes. Both open a terminal under your code. We ran the same small script in each, and the answer appeared right below the file we were editing.",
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
      heading: "Can you find a file from a few letters of its name?",
      body: "Type a few letters of its name in either one. **Zed casts a wider net.** For “slot”, VS Code listed five files. Zed’s list was longer and included looser matches such as time.ts. The file we wanted, slots.ts, was first in VS Code and second in Zed, under the file we already had open.",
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
      heading: "Can you keep two files open next to each other?",
      body: "Yes. Split the window and each side gets its own tabs, so you can read the rules on one side while you change the code that uses them on the other.",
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
