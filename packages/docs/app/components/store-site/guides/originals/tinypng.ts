import { compressionPerformance } from "../tinypng-compression";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypng: OriginalGuide = {
  slug: "tinypng",
  name: "TinyPNG",
  icon: "/store-preview/brands/tinypng.png",
  window: {
    src: "/store-preview/guides/originals/tinypng.jpg",
    alt: "TinyPNG shows a 77% reduction for a mountain photo, from 2 MB to 519 kB",
    width: 1320,
    height: 945,
  },
  slides: [],
  plans:
    "TinyPNG’s free website takes **up to 20 pictures per session, up to 5 MB each**, and includes three format conversions.\n\nWeb Pro costs $3.25 a month and Web Ultra $12.42 a month, both paid yearly. Checked December 2026.",
  choices: [],
  guideLink: "Compare the free TinyPNG alternative",
  performance: compressionPerformance,
  studies: [],
};
