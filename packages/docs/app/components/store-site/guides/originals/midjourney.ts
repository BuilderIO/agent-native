import { midjourneyPerformance } from "../midjourney-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const midjourney: OriginalGuide = {
  slug: "midjourney",
  name: "Midjourney",
  icon: "/store-preview/brands/midjourney.png",
  slides: [
    {
      src: "/store-preview/guides/midjourney/garden-town-midjourney.webp",
      alt: "Finished Midjourney image of a riverside town with glass domes and hanging gardens",
      caption: "Dennis Sylvester Hurd shared this finished Midjourney image.",
      credit: {
        text: "Dennis Sylvester Hurd, CC0",
        href: "https://commons.wikimedia.org/wiki/File:%27The_Neighbourhood%27_scifi_burough_by_AI.jpg",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
      width: 2048,
      height: 1024,
    },
    {
      src: "/store-preview/guides/midjourney/castle-midjourney.webp",
      alt: "Finished Midjourney image of a castle on a wooded hill at sunset",
      caption:
        "Chikorita made this panorama with an older version, Midjourney 4. The prompt was “castle on a hill, forest, england, evening, sunset, ultrarealistic 8k --ar 2:1”.",
      credit: {
        text: "Chikorita, CC BY-SA 4.0, resized",
        href: "https://commons.wikimedia.org/wiki/File:Midjourney_-_Old_Castle_Panorama.png",
        license: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      width: 1728,
      height: 864,
    },
    {
      src: "/store-preview/guides/midjourney/bear-midjourney.webp",
      alt: "Finished Midjourney image of a fluffy white bear cub in snow",
      caption:
        "Chikorita made this cub with an older version, Midjourney 4. The German prompt translates to “Gismo the fluffy potato.”",
      credit: {
        text: "Chikorita, CC BY-SA 4.0, resized",
        href: "https://commons.wikimedia.org/wiki/File:Midjourney_-_Little_Icebear.png",
        license: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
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
