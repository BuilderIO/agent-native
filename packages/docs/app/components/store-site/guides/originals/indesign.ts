import { indesignPerformance } from "../indesign-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesign: OriginalGuide = {
  slug: "indesign",
  name: "Adobe InDesign",
  icon: "/store-preview/brands/indesign.png",
  window: {
    src: "/store-preview/guides/indesign/magazine-spread.webp",
    width: 1276,
    height: 900,
    alt: "Adobe InDesign 2027 with a photo of São Paulo Cathedral on the left page and the headline frame selected above two columns of text on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/indesign/magazine-spread.webp",
      width: 1276,
      height: 900,
      alt: "Adobe InDesign 2027 with a photo of São Paulo Cathedral on the left page and the headline frame selected above two columns of text on the right",
    },
  ],
  plans:
    "**InDesign costs $22.99 a month** on a yearly plan in the US, with a 7-day free trial. Checked December 2026.",
  choices: [
    {
      name: "Affinity",
      href: "https://www.affinity.studio/",
      fit: "for free page layout that imports InDesign’s IDML files, if closed source is fine. It needs a free Canva account",
    },
  ],
  guideLink: "Compare the free InDesign alternative",
  performance: indesignPerformance,
  studies: [],
};
