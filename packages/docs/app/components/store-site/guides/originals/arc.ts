import { browserPerformance } from "../browser-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const arc: OriginalGuide = {
  performance: browserPerformance,
  slug: "arc",
  name: "Arc",
  icon: "/store-preview/brands/arc.png",
  window: {
    src: "/store-preview/guides/arc/arc-library.webp",
    width: 2568,
    height: 1824,
    alt: "Arc’s Library with Downloads selected and Easels, Spaces and Boosts in the sidebar",
  },
  slides: [
    {
      src: "/store-preview/guides/arc/arc-library.webp",
      alt: "Arc’s Library with Downloads selected and Easels, Spaces and Boosts in the sidebar",
      caption: "Arc’s Library with Downloads selected.",
      source: "https://arc.net/",
      width: 2568,
      height: 1824,
    },
  ],
  plans:
    "Arc was free. The Browser Company says it stopped working on Mac and Windows on December 22, 2026.",
  choices: [
    [
      "Dia",
      "https://www.diabrowser.com/",
      "from Arc’s maker, for importing spaces and passwords",
    ],
  ],
  guideLink: "Best Arc alternatives",
  studies: [],
  discontinued: true,
};
