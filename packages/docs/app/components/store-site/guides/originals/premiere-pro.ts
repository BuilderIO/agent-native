import type { OriginalGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premierePro: OriginalGuide = {
  slug: "premiere-pro",
  name: "Premiere Pro",
  icon: "/store-preview/brands/premiere-pro.png",
  slides: [
    {
      src: "/store-preview/guides/premiere-pro/main-premiere-pro.webp",
      alt: "Premiere Pro open with the Arctic Norway travel film",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/color-premiere-pro.webp",
      alt: "Premiere Pro with its color tools beside a frozen waterfall",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/captions-premiere-pro.webp",
      alt: "Premiere Pro with captions on a scene from Tears of Steel",
      credit: works.tearsOfSteel,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/audio-premiere-pro.webp",
      alt: "Premiere Pro with its audio mixer open",
      credit: [works.fjords, works.macleod],
      width: 3200,
      height: 2000,
    },
  ],
  plans:
    "Premiere Pro costs $22.99 a month in the US on a yearly plan, billed monthly. Checked December 2026.",
  choices: [
    {
      name: "DaVinci Resolve",
      href: "https://www.blackmagicdesign.com/products/davinciresolve",
      fit: "for editing, color and sound in one free app; it isn’t open source",
    },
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
      body: "**Filling a vertical frame with a wide shot cuts away about two thirds of its width.** In FilmCraft, the Vertical workspace shows whether the title still fits. The makers call automatic reframing approximate.",
      images: [
        {
          label: "FilmCraft",
          src: "/store-preview/guides/filmcraft/vertical-filmcraft.webp",
          alt: "A vertical aurora video in FilmCraft with a three-line title",
        },
      ],
      credit: [...creditParts([works.earth])],
    },
  ],
};
