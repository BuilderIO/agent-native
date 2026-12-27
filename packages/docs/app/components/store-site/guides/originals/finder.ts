import { finderPerformance } from "../finder-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finder: OriginalGuide = {
  slug: "finder",
  name: "Finder",
  icon: "/store-preview/brands/finder.png",
  slides: [],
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
