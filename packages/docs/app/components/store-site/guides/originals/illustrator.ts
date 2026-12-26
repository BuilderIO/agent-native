import { illustratorPerformance } from "../illustrator-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustrator: OriginalGuide = {
  slug: "illustrator",
  name: "Adobe Illustrator",
  icon: "/store-preview/brands/illustrator.png",
  slides: [],
  plans:
    "Illustrator costs $22.99 a month on a yearly plan in the US, with a 7-day free trial. Checked December 2026.",
  choices: [
    {
      name: "Inkscape",
      href: "https://inkscape.org/",
      fit: "for a long-established free drawing program with its own way of working",
    },
  ],
  guideLink: "Compare all the free Illustrator alternatives",
  performance: illustratorPerformance,
  studies: [
    {
      kind: "images",
      id: "vectorcraft-trace-a-photo",
      heading: "Can you edit a single color after tracing a photo?",
      body: "**Expanding the trace made individual patches editable.** We changed one patch on the butterfly’s wing in VectorCraft. The 16-color trace turned orange to brown and speckled the fine detail. Our photo was 2,000 pixels wide, above the app’s recommended 1,500.",
      images: [
        {
          label: "After Image Trace",
          src: "/store-preview/guides/illustrator/butterfly-trace-vectorcraft.webp",
          alt: "VectorCraft 0.25.3 showing the traced butterfly with a brown patch on its upper wing",
          width: 1760,
          height: 1100,
        },
      ],
      credit: [
        {
          text: "Chlosyne lacinia",
          href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
        },
        " by Wilfredo Rodríguez (Wilfredor), ",
        {
          text: "CC0 1.0",
          href: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
        ". We traced the photograph in VectorCraft.",
      ],
    },
  ],
};
