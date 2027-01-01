import { illustratorPerformance } from "../illustrator-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustrator: OriginalGuide = {
  slug: "illustrator",
  name: "Adobe Illustrator",
  icon: "/store-preview/brands/illustrator.png",
  window: {
    src: "/store-preview/guides/illustrator/lake-poster-illustrator.webp",
    width: 1540,
    height: 950,
    alt: "Adobe Illustrator with a sailboat selected on a mountain lake poster and the Layers panel open",
  },
  slides: [],
  plans:
    "Illustrator costs $22.99 a month on a yearly plan in the US, with a 7-day free trial. Checked December 2026.",
  choices: [
    {
      name: "Affinity",
      href: "https://www.affinity.studio/",
      fit: "for free vector work that imports Illustrator files, if closed source is fine. It needs a free Canva account",
    },
  ],
  guideLink: "Compare all the free Illustrator alternatives",
  performance: illustratorPerformance,
  studies: [
    {
      kind: "images",
      id: "vectorcraft-trace-a-photo",
      heading: "Can you edit a single color after tracing a photo?",
      body: "Expand the trace to **recolor individual shapes**. Check the colors and fine details before using the result. Fine detail can look speckled, and orange patches on our butterfly’s wing turned brown. Our photo was wider than VectorCraft recommends.",
      images: [
        {
          label: "VectorCraft",
          detail: "After Image Trace",
          src: "/store-preview/guides/illustrator/butterfly-trace-vectorcraft.webp",
          alt: "VectorCraft 0.25.3 showing the traced butterfly with a brown patch on its upper wing",
          width: 1760,
          height: 1100,
        },
      ],
    },
  ],
};
