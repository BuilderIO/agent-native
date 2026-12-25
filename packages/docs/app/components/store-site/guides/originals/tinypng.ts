import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypng: OriginalGuide = {
  slug: "tinypng",
  name: "TinyPNG",
  icon: "/store-preview/brands/tinypng.png",
  slides: [],
  plans:
    "TinyPNG’s free website takes up to 20 pictures per session, up to 5 MB each, and includes three format conversions. Web Pro costs $3.25 a month and Web Ultra $12.42 a month, both paid yearly. Checked December 2026.",
  choices: [],
  guideLink: "Compare the free TinyPNG alternative",
  studies: [
    {
      kind: "images",
      id: "squoosh-many-images",
      heading: "Can you shrink a whole folder in one go?",
      body: "TinyPNG accepts up to 20 pictures per free session. **Squoosh needs the Compress multiple images mod to work in batches** in Agent-Native. You can check the new sizes before saving together, but the mod only writes JPEGs.",
      images: [
        {
          label: "Squoosh, with the mod",
          src: "/store-preview/mods/squoosh-batch-compression-wide.webp",
          alt: "Two mountain photos in Squoosh with the Compress multiple images mod, each with its new size, and a button that saves all the JPEGs",
          width: 2484,
          height: 1035,
        },
      ],
      credit: [
        "Mod: ",
        {
          text: "Compress multiple images",
          href: "https://www.agent-native.com/apps/mods/squoosh-batch-compression/",
        },
        ". Photos: ",
        {
          text: "James Wheeler",
          href: "https://www.pexels.com/photo/lake-and-mountain-417074/",
        },
        " and ",
        {
          text: "Eberhard Grossgasteiger",
          href: "https://www.pexels.com/photo/landscape-photography-of-snowy-mountain-1366919/",
        },
        ", via Pexels.",
      ],
    },
  ],
};
