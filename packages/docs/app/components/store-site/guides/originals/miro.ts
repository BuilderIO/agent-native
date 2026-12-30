import { miroPerformance } from "../miro-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const miro: OriginalGuide = {
  slug: "miro",
  performance: miroPerformance,
  name: "Miro",
  icon: "/store-preview/brands/miro.png",
  window: {
    src: "/store-preview/guides/miro/miro-original-2026-12-28-nobar.png",
    width: 1598,
    height: 860,
    alt: "Nine yellow sticky notes on a Miro board for planning a seed swap",
  },
  slides: [],
  plans:
    "Miro’s free plan lets you **edit three boards**. The paid Starter plan adds voting and a timer.",
  choices: [
    {
      name: "draw.io",
      href: "https://www.drawio.com/",
      fit: "for formal diagrams that go to customers",
    },
    {
      name: "tldraw",
      href: "https://www.tldraw.com/",
      fit: "for another quick whiteboard that opens without an account",
    },
    {
      name: "FigJam",
      href: "https://www.figma.com/figjam/",
      fit: "for teams that already work in Figma",
    },
  ],
  guideLink: "See Miro alternatives",
  studies: [],
};
