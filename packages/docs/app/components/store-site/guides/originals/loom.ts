import { videoPerformance } from "../loom-video";
import type { OriginalGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loom: OriginalGuide = {
  performance: videoPerformance,
  slug: "loom",
  name: "Loom",
  icon: "/store-preview/brands/loom.png",
  window: {
    src: "/store-preview/guides/originals/loom.jpg",
    alt: "Loom paused seven seconds into a recording of the Juniper Pass elevation chart",
    width: 1112,
    height: 695,
  },
  slides: [],
  interfaceLink: {
    text: "See Loom on its site",
    href: "https://www.loom.com/",
  },
  plans:
    "Loom Starter is free for 25 videos per person, with screen recordings of up to five minutes each. Business costs $18 per person a month and adds unlimited videos, trimming, passwords and downloads. Business + AI costs $24 and adds summaries, chapters and automatic cleanup. Paying yearly saves up to 17%. US prices, checked December 2026.",
  choices: [
    {
      name: "OBS Studio",
      href: "https://obsproject.com/",
      fit: "for long recordings and live streams saved to your own computer",
    },
    {
      name: "ScreenPal",
      href: "https://screenpal.com/",
      fit: "for making lessons and tutorials",
    },
  ],
  guideLink: "See free Loom alternatives",
  studies: [],
};
