import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// Draft: not registered yet, so the page isn't published.
export const openaiSkydive: OriginalGuide = {
  slug: "openai-skydive",
  name: "Skydive",
  icon: "/store-preview/brands/openai-skydive.png",
  slides: [],
  plans:
    "Skydive comes with ChatGPT Pro, from $100 a month in three tiers, and Business Premium. It draws on your ChatGPT and Codex usage limits: about 5 hours a week on Pro 100, 10 hours on Pro 200, and 25 hours on Pro 500 at Default speed, or 2.7 hours at Fastest. Checked Dec 26, 2026.",
  choices: [
    {
      name: "Freefall",
      href: "https://github.com/walidboulanouar/freefall",
      fit: "suits you if you want a free screen agent that works with a model you choose, including a local one",
      free: "Free apart from your model usage. The maker’s Demo mode is scripted and never acts.",
      source: ["Freefall README", "https://github.com/walidboulanouar/freefall"],
    },
    {
      name: "Opensky",
      href: "https://github.com/saadkamal/opensky",
      fit: "suits you if you want voice commands on Mac or Windows that can run fully on your own computer",
      free: "Free. The built-in local model is Mac and Windows only; Linux uses a local server you set up.",
      source: ["Opensky README", "https://github.com/saadkamal/opensky"],
    },
    {
      name: "DeskDive",
      href: "https://github.com/lymvista/DeskDive",
      fit: "suits you if you already use a coding agent and want to give it desktop eyes and hands with local confirm gates",
      free: "Free and open source. Cloud model calls are yours to configure and can be blocked entirely.",
      source: ["DeskDive README", "https://github.com/lymvista/DeskDive"],
    },
    {
      name: "LocalDive",
      href: "https://github.com/EschatiaLabs/localdive",
      fit: "suits you if you want a voice assistant that keeps listening and runs its models on your own machine through Ollama",
      free: "Free and open source. Setup downloads a model profile sized to your computer.",
      source: ["LocalDive README", "https://github.com/EschatiaLabs/localdive"],
    },
  ],
  guideLink: "See Skydive alternatives",
  studies: [],
};
