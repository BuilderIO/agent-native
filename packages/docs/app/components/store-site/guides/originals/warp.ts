import { terminalPerformance } from "../terminal-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warp: OriginalGuide = {
  slug: "warp",
  name: "Warp",
  icon: "/store-preview/brands/warp.png",
  slides: [
    {
      src: "/store-preview/guides/warp/warp-blocks.webp",
      alt: "Warp with one command and its output outlined as a block, and a menu to copy or share it",
      caption:
        "Warp keeps a command and its output together, with a menu to copy or share either one.",
      source: "https://docs.warp.dev/terminal/blocks/",
    },
    {
      src: "/store-preview/guides/warp/warp-editor.webp",
      alt: "Warp with a long two-line command in the text box at the bottom of the window",
      caption:
        "Warp’s text box at the bottom wraps a long command so you can edit it.",
      source: "https://docs.warp.dev/terminal/editor/",
      width: 1282,
      height: 262,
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
