import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgpt: GuideData = {
  slug: "chatgpt",
  grid: {
    apps: ["ChatGPT", "Open WebUI"],
    rows: [
      {
        id: "web-search",
        name: "Search the web",
        values: ["verified", "partial"],
        note: "An Open WebUI administrator has to turn web search on. One of its search options needs no key.",
        sources: [
          "https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt",
          "https://docs.openwebui.com/features/web-search/",
        ],
      },
      {
        id: "make-images",
        name: "Make images",
        values: ["verified", "partial"],
        note: "ChatGPT limits images on the free plan. Open WebUI makes images after you connect an image service.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/images/",
        ],
      },
      {
        id: "reusable-assistant",
        name: "Build a reusable assistant",
        values: ["partial", "verified"],
        note: "OpenAI retired custom GPTs on standard plans on December 11, 2026, and points people to plugins. Open WebUI lets you save a model with its own prompt, files and tools.",
        sources: [
          "https://help.openai.com/en/articles/8554397-creating-a-gpt",
          "https://docs.openwebui.com/features/models/",
        ],
      },
      {
        id: "phone",
        name: "Use it on your phone",
        values: ["verified", "partial"],
        note: "Open WebUI opens in the phone’s browser, if the phone can reach your server.",
        sources: [
          "https://chatgpt.com/pricing/",
          "https://docs.openwebui.com/features/chat/",
        ],
      },
      {
        id: "local-model",
        name: "Run a model on your own computer",
        values: ["missing", "verified"],
        note: "ChatGPT only runs OpenAI’s hosted models.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/getting-started/quick-start/",
        ],
      },
      {
        id: "ask-about-picture",
        name: "Ask about a picture",
        values: ["verified", "verified"],
        note: "Open WebUI’s guide says you need a model that can see pictures.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/voice/voice-mode/",
        ],
      },
      {
        id: "ask-documents",
        name: "Ask about your documents",
        values: ["verified", "verified"],
        note: "ChatGPT keeps reference files in a project. Open WebUI keeps them in a knowledge base. The score is for the full Open WebUI; the Agent-Native Store edition leaves document search out.",
        sources: [
          "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
          "https://docs.openwebui.com/features/knowledge/knowledge-bases/",
        ],
      },
      {
        id: "run-python",
        name: "Run Python on your data",
        values: ["verified", "verified"],
        note: "Open WebUI runs Python in the browser, with a fixed set of packages.",
        sources: [
          "https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt",
          "https://docs.openwebui.com/features/chat/code-execution/",
        ],
      },
      {
        id: "voice",
        name: "Talk out loud",
        values: ["verified", "verified"],
        note: "In ChatGPT, live video while you talk needs Plus. Open WebUI can share your camera as still pictures, with a model that can see.",
        sources: [
          "https://help.openai.com/en/articles/20001274-chatgpt-voice",
          "https://docs.openwebui.com/features/voice/voice-mode/",
        ],
      },
      {
        id: "group-chats",
        name: "Keep related chats together",
        values: ["verified", "verified"],
        note: "ChatGPT calls these projects. Open WebUI calls them folders.",
        sources: [
          "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
          "https://docs.openwebui.com/features/folders/",
        ],
      },
      {
        id: "memory",
        name: "Remember you between chats",
        values: ["verified", "verified"],
        note: "Both let you review and delete what they remember.",
        sources: [
          "https://help.openai.com/en/articles/8590148-memory-faq",
          "https://docs.openwebui.com/features/memory/",
        ],
      },
      {
        id: "scheduled-prompts",
        name: "Run a prompt on a schedule",
        values: ["verified", "verified"],
        note: "The free ChatGPT plan allows three active tasks.",
        sources: [
          "https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt",
          "https://docs.openwebui.com/features/automations/",
        ],
      },
    ],
  },
  gridIntro:
    "They tie on score but not on kind. ChatGPT has **more that simply works**. Open WebUI has **more that you control**. The gap most likely to decide it is that only Open WebUI can run a model on your own machine.\n\nNot compared: ChatGPT also has a deep research mode, and Open WebUI can send one question to several models at once. We couldn’t confirm a match for either in the other app.",
  feedback: [
    {
      name: "ChatGPT",
      love: "People praise how much is in one place. One called it “just so far ahead” as an app for its code, search, voice, images and memory. Another built a working room booking system in four hours: “it felt like a breeze”. A third uploads research papers and asks for a quiz at the end.",
      miss: "Speed and order. One person describes a “1+ second delay from keypress to input” in the web version. Another says “The sidebar is jungle, and trying to find chats is tough”.",
      quotes: [
        {
          text: "just so far ahead",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41987016",
        },
        {
          text: "it felt like a breeze",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41757440",
        },
        {
          text: "1+ second delay from keypress to input",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50310485",
        },
        {
          text: "The sidebar is jungle, and trying to find chats is tough",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49948888",
        },
      ],
    },
    {
      name: "Open WebUI",
      love: "One person calls it “a better ChatGPT interface than ChatGPT”. A parent who runs it at home says their teenager has “their own account they can use on our home network”. A team that uses it with its own models says it “is easy to stand up and maintain”.",
      miss: "It is heavy for a chat window. One person gave up “after the first 12 gigabytes” of downloads. Another saw it use “a whopping 960 MB” of memory with every model hosted elsewhere.",
      quotes: [
        {
          text: "a better ChatGPT interface than ChatGPT",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44740421",
        },
        {
          text: "their own account they can use on our home network",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48650822",
        },
        {
          text: "is easy to stand up and maintain",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44741098",
        },
        {
          text: "after the first 12 gigabytes",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48347736",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Open WebUI really free?",
      "Yes. You can run Open WebUI for free on your computer or server. If more than 50 distinct people use it directly in any rolling 30 days, removing its branding requires written permission or an enterprise license. Hosted models and rented servers cost extra.",
      "Open WebUI license",
      "https://docs.openwebui.com/license/",
    ],
    [
      "Is it private?",
      "You can keep a chat offline when you run both the app and the model on your computer. A hosted model receives your messages, and administrators of a shared server may be able to read them.",
      "Connecting models to Open WebUI",
      "https://docs.openwebui.com/getting-started/quick-start/",
    ],
    [
      "Does ChatGPT Plus work inside Open WebUI?",
      "Only for coding. Open WebUI can run OpenAI’s Codex agent with your ChatGPT sign-in, once you’ve set up its Open Terminal add-on. Your ChatGPT plan doesn’t cover ordinary chats there. The usual way to use OpenAI’s hosted models is an OpenAI developer account, which is billed separately.",
      "Using Codex in Open WebUI",
      "https://docs.openwebui.com/getting-started/quick-start/connect-an-agent/codex-cli",
    ],
    [
      "What kind of computer do I need?",
      "The desktop app runs on macOS 12 or later, Windows 10 or later, and Linux.",
      "Open WebUI desktop app",
      "https://github.com/open-webui/desktop",
    ],
    [
      "What happened to my custom GPTs?",
      "OpenAI retired them on December 11, 2026 on standard plans, and some Enterprise and FedRAMP workspaces have until February 28, 2027. Your old chats are still there.",
      "OpenAI on custom GPTs",
      "https://help.openai.com/en/articles/8554397-creating-a-gpt",
    ],
    [
      "Can you bring your old chats?",
      "Yes. ChatGPT lets personal accounts export their history as a ZIP file. It can take up to 7 days to arrive, and the link lasts 24 hours. Open WebUI’s guide explains how to import conversations.json from the unzipped export. Save pictures and attachments separately. ChatGPT Business and Enterprise accounts have no export button.",
      "Exporting your ChatGPT history",
      "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
    ],
  ],
  takeaway:
    "**Switch to Open WebUI** if some of your chats shouldn’t leave your computer, if you want to use several companies’ models in one place, or if you’re setting up chat for a family or team. If more than 50 distinct people use it directly in any rolling 30 days, removing its branding requires written permission or an enterprise license.\n\n**Stay with ChatGPT** if you want a model ready to use, or you rely on image making, live video or a phone app.\n\nYou can also use ChatGPT for built-in tools and Open WebUI for offline chats.",
  method:
    "We checked features and limits in OpenAI’s and Open WebUI’s documentation. The feature table covers the full version of Open WebUI.\n\nUser feedback. The user reports come from Hacker News. A positive report is worth one point and a mixed one half.\n\nDevelopment counts months with a dated release of the app.\n\nPictures. The pictures of ChatGPT are OpenAI’s own, from its App Store page.\n\nOpenAI makes ChatGPT and the GPT model that edited this guide. Anthropic’s Claude drafted it, and two other competing assistants, Google’s Gemini and Meta’s Muse, helped sort user reports.",
};
