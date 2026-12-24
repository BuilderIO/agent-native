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
      caption:
        "Warp keeps the command and its output in one block. The menu offers to copy either part or share the block.",
      width: 1392,
      height: 912,
    },
    {
      src: "/store-preview/guides/warp/editor-mac.png",
      alt: "A find command wraps onto a second line in Warp’s text box below the bakery notes",
      caption:
        "Warp wraps a long command onto a second line so you can edit it before you run it.",
      width: 1392,
      height: 912,
    },
  ],
  plans:
    "Warp’s terminal is free. The Build plan, with AI use included, costs $20 a month or $18 a month paid yearly. Checked December 2026.",
  choices: [
    [
      "iTerm2",
      "https://iterm2.com/",
      "for a long-established Mac terminal with settings you can click through",
    ],
    [
      "kitty",
      "https://sw.kovidgoyal.net/kitty/",
      "for people who live in the terminal on Mac or Linux",
    ],
    [
      "WezTerm",
      "https://wezterm.org/",
      "for one terminal across Mac, Linux and Windows",
    ],
  ],
  guideLink: "See Warp alternatives",
  performance: terminalPerformance,
  studies: [],
};
