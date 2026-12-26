import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibelius: OriginalGuide = {
  slug: "sibelius",
  name: "Sibelius",
  icon: "/store-preview/brands/sibelius.png",
  plans:
    "Sibelius First is free for scores with up to eight staves. Editing larger scores takes a paid edition, and Avid’s own page has the current prices. Checked December 2026.",
  guideLink: "See the free Sibelius alternative",
  slides: [
    {
      src: "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
      alt: "Sibelius Ultimate with a score for two guitars open, showing notes and tablature under the Notations tools",
      caption:
        "This is Sibelius Ultimate, the paid edition with the most features. Sibelius is a trademark of Avid, which has no connection to this guide.",
      source:
        "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
    },
  ],
  choices: [],
  studies: [
    {
      kind: "images",
      id: "musescore-opening-an-imported-score",
      heading: "What needs checking before printing a part?",
      body: "MusicXML brought the slurs and dynamics into MuseScore Studio. **Zoom in on the violin part.** The word “sempre” overlaps “pp”. This score came from an earlier version of MuseScore, so it shows a layout risk without establishing how a Sibelius file will look.",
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
      credit: [
        "Beethoven, Grosse Fuge, Op. 133, from ",
        {
          text: "OpenScore String Quartets",
          href: "https://musescore.com/user/37221589/scores/10502527",
        },
        ", CC0.",
      ],
    },
  ],
};
