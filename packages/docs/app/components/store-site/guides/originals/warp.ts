import { terminalPerformance } from "../terminal-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warp: OriginalGuide = {
  slug: "warp",
  name: "Warp",
  icon: "/store-preview/brands/warp.png",
  slides: [
    {
      src: "/store-preview/guides/warp/blocks-mac.png",
      alt: "Warp highlights the command cat bakery-notes.txt and its output beside the open block menu",
      width: 1392,
      height: 912,
    },
    {
      src: "/store-preview/guides/warp/editor-mac.png",
      alt: "A find command wraps onto a second line in Warp’s text box below the bakery notes",
      width: 1392,
      height: 912,
    },
  ],
  plans:
    "Warp’s terminal is free. The Build plan, with AI use included, costs $20 a month or $18 a month paid yearly. Checked December 2026.",
  choices: [
    {
      name: "kitty",
      href: "https://sw.kovidgoyal.net/kitty/",
      fit: "for people who live in the terminal on Mac or Linux",
    },
    {
      name: "WezTerm",
      href: "https://wezterm.org/",
      fit: "for one terminal across Mac, Linux and Windows",
    },
  ],
  guideLink: "See Warp alternatives",
  performance: terminalPerformance,
  studies: [
    {
      kind: "images",
      id: "ghostty-output",
      heading: "Can a teammate read the result without running the command?",
      body: "**Warp can put one command and its output on a page anyone with the link can read.** Check the output for private details first. In Ghostty, shell integration lets you select and copy a command’s output to send yourself.",
      images: [
        {
          label: "Ghostty",
          src: "/store-preview/guides/warp/ghostty-output.webp",
          width: 2236,
          height: 1584,
          alt: "The output of a Git log in Ghostty, with green and red marks beside each changed file and the prompt at the bottom",
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Selecting output in Ghostty",
          href: "https://ghostty.org/docs/features/shell-integration",
        },
        ", ",
        {
          text: "Copying with colors in Ghostty",
          href: "https://ghostty.org/docs/install/release-notes/1-3-0",
        },
        ", ",
        {
          text: "Sharing a block from Warp",
          href: "https://docs.warp.dev/terminal/blocks/block-sharing/",
        },
        ".",
      ],
    },
  ],
};
