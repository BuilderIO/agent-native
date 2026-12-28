import { onenotePerformance } from "../onenote-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onenote: OriginalGuide = {
  slug: "onenote",
  name: "Microsoft OneNote",
  icon: "/store-preview/brands/onenote.png",
  performance: onenotePerformance,
  plans:
    "**OneNote for the web is free with a Microsoft account.** Checked December 2026.",
  slides: [
    {
      src: "/store-preview/guides/onenote/official-onenote.webp",
      alt: "OneNote for Mac with handwritten notes around a hummingbird diagram",
      source:
        "https://support.microsoft.com/en-us/onenote/media/on16-onenote2016-mac-screenshot.png",
    },
  ],
  guideLink: "See Microsoft OneNote alternatives",
  studies: [],
  choices: [],
};
