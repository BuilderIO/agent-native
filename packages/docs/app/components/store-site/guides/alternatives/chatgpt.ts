import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgptAlternatives: AlternativesGuide = {
  slug: "chatgpt",
  lead: "ChatGPT is ready the moment you open it, and every word you type goes to OpenAI. Open WebUI gives you much the same chat window, except you choose the model and can keep the whole conversation on your own computer. The question is how much setup that freedom is worth to you.",
  overview:
    "They tie on score but not on kind. ChatGPT has **more that simply works**. Open WebUI has **more that you control**. The gap most likely to decide it is that only Open WebUI can run a model on your own machine.",
  original: {
    intro:
      "ChatGPT is OpenAI’s own assistant, and the only one here where a strong model, web search, voice and image making all work with no setup.",
    unique:
      "ChatGPT puts chats on the left, the conversation in the middle and the message box at the bottom. The desktop app now also holds coding and agent work, and **some people find the extra modes make ordinary chats harder to find**.",
    good: "**You open it and start.** The free plan includes unlimited text chats within fair-use limits, plus limited uploads, images, voice and deep research. It searches the web with sources, runs code on your spreadsheets, and carries on across Mac, Windows, web and phone. Its desktop app loses support on Intel Macs on January 15, 2027.",
    bad: "**You can only use OpenAI’s models, on OpenAI’s servers.** On personal plans your chats help train those models unless you turn that off. Longer memory starts at $8 a month, stronger reasoning at $20, and its most capable model at $100. Custom GPTs were retired on December 11, 2026, so a workflow you built as one has to be rebuilt as a plugin.",
    slides: [
      {
        src: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
        alt: "A ChatGPT conversation with a photo of a Spanish menu, a request to translate it, and the first dishes in English",
        caption: "ChatGPT reads a photo of a menu and translates it.",
        source: "https://apps.apple.com/us/app/chatgpt/id6448311069",
        width: 1498,
        height: 1125,
      },
      {
        src: "/store-preview/guides/chatgpt/chatgpt-images.webp",
        alt: "A ChatGPT conversation with a generated alien landscape and, below it, a tropical beach made from a second request",
        caption: "ChatGPT makes a picture from a short request, then another.",
        source: "https://apps.apple.com/us/app/chatgpt/id6448311069",
        width: 1498,
        height: 1463,
      },
    ],
  },
  apps: {
    "open-webui": {
      intro:
        "Open WebUI is a chat app you run yourself. It connects to almost any model, including ones that never leave your computer.",
      unique:
        "Open WebUI follows the same plan, so **your habits carry over on the first day**. The model picker sits beside the message box, and every reply has buttons to edit it, copy it, hear it or branch into a new line of thought. The difference is everything behind the window: settings for models, users, search and documents that ChatGPT handles for you.",
      good: "**You pick the model for every chat**, from a small one on your laptop to a paid one from OpenAI, Anthropic or Google. You can ask two models the same thing and read the answers side by side. It also covers documents, folders, memory, schedules and voice, and one installation can serve a whole family or team for free.",
      bad: "**Nothing works until you connect a model**: you download one to your computer or paste in a key from a model company. The desktop app installs Open WebUI itself for you. Web search and image making each need switching on. A model small enough for a laptop knows less than ChatGPT and makes more mistakes. The desktop app asks for at least 5 GB of disk space, and local models can be large: the one in our pictures is a 7.6 GB download.",
      slides: [
        {
          src: "/store-preview/guides/chatgpt/open-webui-picture.webp",
          alt: "Open WebUI with a written label about the Carina Nebula and a table of three things to look for",
          caption:
            "Open WebUI writes a label and a table about a photo. The small local model gets some of the science wrong.",
        },
        {
          src: "/store-preview/guides/chatgpt/open-webui-rewrite.webp",
          alt: "Open WebUI with a short museum label about the Webb telescope and an open menu offering Try Again, Add Details and More Concise",
          caption:
            "Open WebUI can redo a reply with more detail, fewer words or your own instruction.",
        },
        {
          src: "/store-preview/guides/chatgpt/open-webui-versions.webp",
          alt: "Open WebUI showing the second of two versions of a museum label, with arrows beside the count",
          caption:
            "Open WebUI keeps every version of a reply, and the arrows move between them.",
        },
        {
          src: "/store-preview/guides/chatgpt/open-webui-import.webp",
          alt: "Open WebUI’s Data Controls page with the message Successfully imported 3 chats",
          caption:
            "Open WebUI imports three sample chats in ChatGPT’s export format.",
        },
      ],
    },
  },
};
