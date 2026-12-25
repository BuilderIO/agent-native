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
  studies: [],
};
