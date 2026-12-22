import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffects: OriginalGuide = {
  slug: "after-effects",
  name: "Adobe After Effects",
  icon: "/store-preview/brands/after-effects.png",
  plans:
    "After Effects comes with an Adobe subscription, on its own or with the rest of Adobe’s apps. You can’t buy it outright. Adobe’s own plans page has the current price.",
  guideLink: "See every After Effects alternative",
  studies: [
    {
      kind: "images",
      id: "arctic-norway-film",
      heading: "The same film in EffectCraft and HyperFrames",
      body: "This one-minute film has drone footage, animated titles and a chart of how much daylight Tromsø gets each month. **EffectCraft shows it as a stack of layers, HyperFrames shows it as clips over a web page.** The finished films look much alike. What you touch to change it doesn’t.",
      images: [
        {
          label: "EffectCraft",
          src: "/store-preview/guides/after-effects/effectcraft-main.webp",
          alt: "The Arctic Norway film open in EffectCraft",
        },
        {
          label: "HyperFrames",
          src: "/store-preview/guides/after-effects/hyperframes-main.webp",
          alt: "The Arctic Norway film open in HyperFrames’ browser editor",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0. Daylight hours are rounded from a calculation for Tromsø’s latitude.",
      ],
    },
  ],
  slides: [
    {
      src: "/store-preview/guides/after-effects/after-effects-main.webp",
      alt: "A film about Arctic Norway open in After Effects, with effect controls on the left, the title over a snowy river and the layers along the bottom",
      caption:
        "The Arctic Norway film in After Effects, opened from the copy EffectCraft saved. This frame was black until we switched off Glow on the opening title. We tried that change only on this title. Footage by anotherview, CC BY 3.0, through Wikimedia Commons.",
    },
    {
      src: "/store-preview/guides/after-effects/after-effects-graph.webp",
      alt: "A chart of daylight hours in After Effects with the Graph Editor open below it",
      caption:
        "The film’s daylight chart in After Effects. The curve in the Graph Editor makes the May bar rise slowly, then settle.",
    },
  ],
  choices: [],
};
