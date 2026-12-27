import { finderPerformance } from "../finder-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finder: OriginalGuide = {
  slug: "finder",
  name: "Finder",
  icon: "/store-preview/brands/finder.png",
  window: {
    src: "/store-preview/guides/finder/finder-gallery.webp",
    width: 1010,
    height: 700,
    alt: "Finder in gallery view opened on the Pine ridge picture from Print selections, with its information pane and a filmstrip of three selections below",
  },
  slides: [
    {
      src: "/store-preview/guides/finder/finder-gallery.webp",
      width: 1010,
      height: 700,
      alt: "Finder in gallery view opened on the Pine ridge picture from Print selections, with its information pane and a filmstrip of three selections below",
    },
    {
      src: "/store-preview/guides/finder/finder-sorting.webp",
      width: 1458,
      height: 608,
      alt: "Two Finder windows side by side: Coast Field Guide folders and pictures on the left, and the Print selections gallery view on the right",
    },
  ],
  plans: "Finder comes with every Mac. There’s nothing to buy.",
  choices: [
    {
      name: "ForkLift",
      href: "https://binarynights.com/",
      fit: "for a paid Mac file manager with two panes",
    },
  ],
  guideLink: "Best Finder alternatives",
  performance: finderPerformance,
  studies: [],
};
