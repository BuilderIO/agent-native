import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premierePro: OriginalGuide = {
  slug: "premiere-pro",
  name: "Premiere Pro",
  icon: "/store-preview/brands/premiere-pro.png",
  slides: [
    {
      src: "/store-preview/guides/premiere-pro/main-premiere-pro.webp",
      alt: "Premiere Pro open with the Arctic Norway travel film",
      credit: {
        text: "Footage by anotherview, CC BY 3.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/color-premiere-pro.webp",
      alt: "Premiere Pro with its color tools beside a frozen waterfall",
      credit: {
        text: "Footage by anotherview, CC BY 3.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/captions-premiere-pro.webp",
      alt: "Premiere Pro with captions on a scene from Tears of Steel",
      credit: {
        text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
        href: "https://mango.blender.org/",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/audio-premiere-pro.webp",
      alt: "Premiere Pro with its audio mixer open",
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
  ],
  plans:
    "Premiere Pro costs $22.99 a month in the US on a yearly plan, billed monthly. Checked December 2026.",
  choices: [
    {
      name: "Flowblade",
      href: "https://github.com/jliljebl/flowblade",
      fit: "for a full editor on Linux",
    },
    {
      name: "LosslessCut",
      href: "https://github.com/mifi/lossless-cut",
      fit: "for trimming long recordings without losing quality",
    },
  ],
  guideLink: "Best free Premiere Pro alternatives in 2027",
  studies: [
    {
      kind: "images",
      id: "filmcraft-vertical",
      heading: "Will the title and subject both fit a phone screen?",
      body: "**Filling a vertical frame with a wide shot cuts away about two thirds of its width.** In FilmCraft for Mac, the Vertical workspace shows whether the title still fits. The makers call automatic reframing approximate, so check that the subject stays in view throughout.",
      images: [
        {
          label: "FilmCraft for Mac",
          src: "/store-preview/guides/filmcraft/vertical-filmcraft.webp",
          alt: "A vertical aurora video in FilmCraft with a three-line title",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Alexander Gerst's Earth timelapses",
          href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
        },
        ", European Space Agency, CC BY-SA 3.0 IGO.",
      ],
    },
  ],
};
