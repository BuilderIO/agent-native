import { chatPerformance } from "../chatgpt-chat";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgpt: OriginalGuide = {
  performance: chatPerformance,
  slug: "chatgpt",
  name: "ChatGPT",
  icon: "/store-preview/brands/chatgpt.png",
  slides: [
    {
      src: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
      alt: "A ChatGPT conversation with a photo of a Spanish menu, a request to translate it, and the first dishes in English",
      source: "https://apps.apple.com/us/app/chatgpt/id6448311069",
      width: 1498,
      height: 1125,
    },
    {
      src: "/store-preview/guides/chatgpt/chatgpt-images.webp",
      alt: "A ChatGPT conversation with a generated alien landscape and, below it, a tropical beach made from a second request",
      source: "https://apps.apple.com/us/app/chatgpt/id6448311069",
      width: 1498,
      height: 1463,
    },
  ],
  plans:
    "ChatGPT is free with limits. In the US, Go costs $8 a month and may show ads. Plus costs $20 and Pro starts at $100 a month. Checked December 2026.",
  choices: [
    {
      name: "LibreChat",
      href: "https://librechat.ai/",
      fit: "for hosting a chat app for a group, with many model companies in one place",
    },
    {
      name: "Claude",
      href: "https://claude.ai/",
      fit: "for creating files or running code in a free hosted chat. It isn’t open source",
      source: ["Claude pricing", "https://claude.com/pricing"],
      checked: "December 2026",
    },
    {
      name: "Microsoft Copilot",
      href: "https://copilot.com/",
      fit: "for free chat with a Microsoft account, within limits; it isn’t open source",
    },
    {
      name: "LM Studio",
      href: "https://lmstudio.ai/",
      fit: "for running models on your own computer, free at home and work; the app isn’t open source",
      source: [
        "LM Studio’s free-use notice",
        "https://lmstudio.ai/blog/free-for-work",
      ],
      checked: "December 2026",
    },
    {
      name: "AnythingLLM",
      href: "https://anythingllm.com/",
      fit: "for a free, open-source desktop app that runs on your device without an account",
    },
  ],
  guideLink: "See ChatGPT alternatives",
  studies: [],
};
