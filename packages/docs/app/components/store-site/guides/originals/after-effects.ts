import { afterEffectsPerformance } from "../after-effects-performance";
import type { OriginalGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffects: OriginalGuide = {
  slug: "after-effects",
  name: "Adobe After Effects",
  icon: "/store-preview/brands/after-effects.png",
  plans:
    "After Effects comes with an Adobe subscription, on its own or with the rest of Adobe’s apps. You can’t buy it outright. Adobe’s own plans page has the current price.",
  guideLink: "See every After Effects alternative",
  performance: afterEffectsPerformance,
  studies: [],
  slides: [
    {
      src: "/store-preview/guides/after-effects/after-effects-main.webp",
      alt: "A film about Arctic Norway open in After Effects, with effect controls on the left, the title over a snowy river and the layers along the bottom",
      credit: works.fjords,
    },
    {
      src: "/store-preview/guides/after-effects/after-effects-graph.webp",
      alt: "A chart of daylight hours in After Effects with the Graph Editor open below it",
    },
  ],
  choices: [
    {
      name: "Cavalry",
      href: "https://cavalry.studio/",
      fit: "for motion graphics on Mac and Windows, free for individuals but not open source",
    },
    {
      name: "Blender",
      href: "https://www.blender.org/",
      fit: "for 3D titles and compositing, free and open source",
    },
    {
      name: "Natron",
      href: "https://natrongithub.github.io/",
      fit: "for node-based compositing, free and open source",
    },
    {
      name: "Autograph",
      href: "https://www.maxon.net/en/autograph",
      fit: "for motion graphics and compositing, free but not open source",
    },
  ],
};
