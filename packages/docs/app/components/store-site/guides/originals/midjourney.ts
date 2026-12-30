import { midjourneyPerformance } from "../midjourney-performance";
import type { OriginalGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourney: OriginalGuide = {
  slug: "midjourney",
  name: "Midjourney",
  icon: "/store-preview/brands/midjourney.png",
  slides: [
    {
      src: "/store-preview/guides/midjourney/garden-town-midjourney.webp",
      alt: "Finished Midjourney image of a riverside town with glass domes and hanging gardens",
      width: 2048,
      height: 1024,
    },
    {
      src: "/store-preview/guides/midjourney/castle-midjourney.webp",
      alt: "Finished Midjourney image of a castle on a wooded hill at sunset",
      caption: "Made with an older version.",
      credit: works.castle,
      width: 1728,
      height: 864,
    },
    {
      src: "/store-preview/guides/midjourney/bear-midjourney.webp",
      alt: "Finished Midjourney image of a fluffy white bear cub in snow",
      caption: "Made with an older version.",
      credit: works.icebear,
      width: 2048,
      height: 2048,
    },
  ],
  plans:
    "Midjourney’s Basic plan costs $10 a month, or $96 if you pay for a year.",
  choices: [],
  guideLink: "Compare the free Midjourney alternative",
  performance: midjourneyPerformance,
  studies: [],
  window: {
    src: "/store-preview/guides/midjourney/garden-town-midjourney.webp",
    width: 2048,
    height: 1024,
    alt: "Finished Midjourney image of a riverside town with glass domes and hanging gardens",
  },
};
