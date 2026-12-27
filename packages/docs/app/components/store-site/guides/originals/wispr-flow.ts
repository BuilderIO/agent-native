import type { OriginalGuide } from "../types";

// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
export const wisprFlow: OriginalGuide = {
  slug: "wispr-flow",
  name: "Wispr Flow",
  icon: "/store-preview/brands/wispr-flow.png",
  plans:
    "Wispr Flow is free with a weekly dictation allowance. Pro costs $15 a month, or $12 a month billed yearly. Checked December 2026 on wisprflow.ai/pricing.",
  slides: [],
  interfaceLink: {
    text: "See Wispr Flow on its site",
    href: "https://wisprflow.ai/",
  },
  choices: [
    {
      name: "Hex",
      href: "https://github.com/anomalyco/hex",
      fit: "suits you if you want offline dictation that pastes at your cursor with filler words removed; check the names it writes, even ones you added to its vocabulary",
      free: "Free and open source (MIT). Hex downloads speech and text cleanup models automatically on first open.",
      source: ["Hex on GitHub", "https://github.com/anomalyco/hex"],
    },
    {
      name: "Handy",
      href: "https://github.com/cjpais/Handy",
      fit: "suits you if you want free, completely offline dictation on your own computer and do not need cleanup steps",
      free: "Free and open source (MIT). Transcription runs completely offline on your computer.",
      source: ["Handy on GitHub", "https://github.com/cjpais/Handy"],
    },
    {
      name: "OpenWhispr",
      href: "https://github.com/OpenWhispr/openwhispr",
      fit: "suits you if you want cleanup, translation and an assistant, locally or through a provider you connect",
      free: "Free and open source (MIT) for local models. Cloud providers charge for their own minutes.",
      source: [
        "OpenWhispr on GitHub",
        "https://github.com/OpenWhispr/openwhispr",
      ],
    },
  ],
  guideLink: "See Wispr Flow alternatives",
  studies: [],
};
