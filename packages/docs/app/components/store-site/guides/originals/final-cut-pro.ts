import { finalCutProPerformance } from "../final-cut-pro-performance";
import type { OriginalGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutPro: OriginalGuide = {
  slug: "final-cut-pro",
  name: "Final Cut Pro",
  icon: "/store-preview/brands/final-cut-pro.png",
  slides: [
    {
      src: "/store-preview/guides/final-cut-pro/main-final-cut-pro.webp",
      alt: "Final Cut Pro open with the Arctic Norway travel film",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/color-final-cut-pro.webp",
      alt: "Final Cut Pro with its color tools beside a frozen waterfall",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/captions-final-cut-pro.webp",
      alt: "Final Cut Pro with captions on a scene from Tears of Steel",
      credit: works.tearsOfSteel,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/audio-final-cut-pro.webp",
      alt: "Final Cut Pro with the music track selected and its volume controls open",
      credit: [works.fjords, works.macleod],
      width: 3200,
      height: 2000,
    },
  ],
  plans:
    "Apple lists Final Cut Pro for Mac at $299.99 in the U.S. Apple Creator Studio includes it for $12.99 a month or $129 a year after a 30-day free trial. Checked December 2026.",
  choices: [
    {
      name: "DaVinci Resolve",
      href: "https://www.blackmagicdesign.com/products/davinciresolve",
      fit: "for editing, color and sound in one free app; it isn’t open source",
    },
    {
      name: "iMovie",
      href: "https://apps.apple.com/us/app/imovie/id408981434?mt=12",
      fit: "for simple cuts on a Mac, free but not open source",
    },
    {
      name: "Concat",
      href: "https://github.com/jub0t/Concat",
      fit: "for a magnetic timeline you can switch on, according to Concat’s makers",
    },
    {
      name: "Flowblade",
      href: "https://github.com/jliljebl/flowblade",
      fit: "for a full editor on Linux",
    },
    {
      name: "LosslessCut",
      href: "https://github.com/mifi/lossless-cut",
      fit: "for trimming recordings without re-encoding the video",
    },
  ],
  guideLink: "Best free Final Cut Pro alternatives in 2027",
  performance: finalCutProPerformance,
  studies: [],
};
