import { sibeliusPerformance } from "../sibelius-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibelius: OriginalGuide = {
  slug: "sibelius",
  name: "Sibelius",
  icon: "/store-preview/brands/sibelius.png",
  window: {
    src: "/store-preview/guides/sibelius/sibelius-first-cropped.png",
    width: 1920,
    height: 937,
    alt: "Sibelius First with two pages of a score for voice, flute and cello",
  },
  plans:
    "Sibelius First is free for scores with up to eight staves. Sibelius Artist is $99 a year and Ultimate is $199. Checked December 2026.",
  guideLink: "See the free Sibelius alternative",
  performance: sibeliusPerformance,
  slides: [
    {
      src: "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
      alt: "Sibelius Ultimate with a score for two guitars open, showing notes and tablature under the Notations tools",
      caption:
        "The paid Ultimate edition. Sibelius is a trademark of Avid, which has no connection to this guide.",
      source:
        "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
    },
  ],
  choices: [
    {
      name: "Dorico SE",
      href: "https://www.steinberg.net/dorico/se/",
      fit: "for scores with up to eight players, free but not open source",
    },
  ],
  studies: [
    {
      kind: "images",
      id: "musescore-opening-an-imported-score",
      heading: "What needs checking before printing a part?",
      body: "**Imported words and dynamics can overlap.** In this MusicXML import into MuseScore Studio, slurs and dynamics carried over, but “sempre” landed on top of “pp” (the file came from an earlier MuseScore version; we haven’t tried a Sibelius export here).",
      images: [
        {
          label: "MuseScore Studio, page one",
          src: "/store-preview/guides/musescore/score-musescore.webp",
          alt: "Page one of the Grosse Fuge in MuseScore Studio",
        },
        {
          label: "MuseScore Studio, close up",
          src: "/store-preview/guides/musescore/overlap-musescore.webp",
          alt: "Overlapping sempre and pp markings in MuseScore Studio",
        },
      ],
    },
  ],
};
