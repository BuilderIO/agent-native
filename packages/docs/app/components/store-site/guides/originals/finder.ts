import { finderPerformance } from "../finder-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finder: OriginalGuide = {
  slug: "finder",
  name: "Finder",
  icon: "/store-preview/brands/finder.png",
  window: {
    src: "/store-preview/workflows/finder-finder.webp",
    alt: "Finder in list view with Sample1 and Sample1 copy in the Run1 folder",
    width: 1620,
    height: 800,
  },
  slides: [
    {
      src: "/store-preview/workflows/finder-finder.webp",
      alt: "Finder in list view with Sample1 and Sample1 copy in the Run1 folder",
      width: 1620,
      height: 800,
      credit: {
        text: "Our screenshot of Finder 26.4 on a Mac.",
      },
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
