import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgpt: GuideData = {
  slug: "chatgpt",
  grid: {
    apps: ["ChatGPT", "Open WebUI", "Jan"],
    rows: [
      {
        id: "web-search",
        name: "Search the web",
        values: ["verified", "partial", "partial"],
        note: "An Open WebUI administrator has to turn web search on. One of its search options needs no key. Jan’s web search is on from the start and needs no key, but it stopped with an error both times we tried it with Jan’s own model on a 16 GB Mac.",
        sources: [
          "https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt",
          "https://docs.openwebui.com/features/web-search/",
          "https://jan.ai/docs/desktop/web-search",
        ],
      },
      {
        id: "ask-about-picture",
        name: "Ask about a picture",
        values: ["verified", "verified", "verified"],
        note: "Open WebUI’s guide says you need a model that can see pictures. Jan adds an image button only for a model that can see pictures.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/voice/voice-mode/",
          "https://jan.ai/docs/desktop/file-upload",
        ],
      },
      {
        id: "ask-documents",
        name: "Ask about your documents",
        values: ["verified", "verified", "verified"],
        note: "ChatGPT keeps reference files in a project. Open WebUI keeps them in a knowledge base. The score is for the full Open WebUI; the Agent-Native version leaves document search out. Jan uploads documents to a project, splits them into pieces, and lets every chat in that project ask about them.",
        sources: [
          "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
          "https://docs.openwebui.com/features/knowledge/knowledge-bases/",
          "https://jan.ai/docs/desktop/projects",
        ],
      },
      {
        id: "make-images",
        name: "Make images",
        values: ["verified", "partial", "missing"],
        note: "ChatGPT limits images on the free plan. Open WebUI makes images after you connect an image service. Jan has no built-in image-making tool. An open request asks its makers for it.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/images/",
          "https://github.com/janhq/jan/issues/8419",
        ],
      },
      {
        id: "voice",
        name: "Talk out loud",
        values: ["verified", "verified", "missing"],
        note: "In ChatGPT, live video while you talk needs Plus. Open WebUI can share your camera as still pictures, with a model that can see. Jan has no voice input or read-aloud chat in the stable desktop app. An open request asks its makers for voice input.",
        sources: [
          "https://help.openai.com/en/articles/20001274-chatgpt-voice",
          "https://docs.openwebui.com/features/voice/voice-mode/",
          "https://github.com/janhq/jan/issues/6166",
        ],
      },
      {
        id: "phone",
        name: "Use it on your phone",
        values: ["verified", "partial", "partial"],
        note: "Open WebUI opens in the phone’s browser, if the phone can reach your server. Jan’s downloads are desktop apps for Mac, Windows and Linux. Its maker also offers a browser version, with no phone app.",
        sources: [
          "https://chatgpt.com/pricing/",
          "https://docs.openwebui.com/features/chat/",
          "https://jan.ai/docs/desktop",
        ],
      },
      {
        id: "group-chats",
        name: "Keep related chats together",
        values: ["verified", "verified", "verified"],
        note: "ChatGPT calls these projects. Open WebUI calls them folders. Jan also calls them projects. Chats in a project share its assistant and files.",
        sources: [
          "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
          "https://docs.openwebui.com/features/folders/",
          "https://jan.ai/docs/desktop/projects",
        ],
      },
      {
        id: "memory",
        name: "Remember you between chats",
        values: ["verified", "verified", "missing"],
        note: "ChatGPT and Open WebUI let you review and delete what they remember. Jan’s stable desktop chats stay separate, with no memory carried between them.",
        sources: [
          "https://help.openai.com/en/articles/8590148-memory-faq",
          "https://docs.openwebui.com/features/memory/",
          "https://github.com/janhq/jan/issues/8372",
        ],
      },
      {
        id: "run-python",
        name: "Run Python on your data",
        values: ["verified", "verified", "partial"],
        note: "Open WebUI runs Python in the browser, with a fixed set of packages. Jan runs code only after you add a tool that runs code.",
        sources: [
          "https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt",
          "https://docs.openwebui.com/features/chat/code-execution/",
          "https://github.com/janhq/jan/blob/a7752d5be16fc5d92df7809def274ffd2b27db07/docs/src/pages/docs/desktop/integrations/mcp-servers.mdx",
        ],
      },
      {
        id: "reusable-assistant",
        name: "Build a reusable assistant",
        values: ["partial", "verified", "verified"],
        note: "OpenAI retired custom GPTs on standard plans on December 11, 2026, and points people to plugins. Open WebUI lets you save a model with its own prompt, files and tools. Jan saves an assistant with its own instructions and settings, and you can switch to it in any chat or assign it to a project.",
        sources: [
          "https://help.openai.com/en/articles/8554397-creating-a-gpt",
          "https://docs.openwebui.com/features/models/",
          "https://jan.ai/docs/desktop/assistants",
        ],
      },
      {
        id: "scheduled-prompts",
        name: "Run a prompt on a schedule",
        values: ["verified", "verified", "missing"],
        note: "The free ChatGPT plan allows three active tasks. Jan has no scheduled prompts in the stable desktop app. Its makers list them as a goal.",
        sources: [
          "https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt",
          "https://docs.openwebui.com/features/automations/",
          "https://github.com/janhq/jan/issues/8754",
        ],
      },
      {
        id: "local-model",
        name: "Run a model on your own computer",
        values: ["missing", "verified", "verified"],
        note: "ChatGPT only runs OpenAI’s hosted models. Jan downloads a default model on first launch, so a model can run on your own computer right after installing.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/getting-started/quick-start/",
          "https://jan.ai/docs/desktop/quickstart",
        ],
      },
    ],
  },
  gridIntro:
    "ChatGPT has **more that simply works**. Open WebUI has **more that you control** on a server you run. Jan has **the simplest start**: download the app, and a default model arrives with it.\n\nNot compared: ChatGPT also has a deep research mode, and Open WebUI can send one question to several models at once. We couldn’t confirm a match for either in the other apps.",
  feedback: [
    {
      name: "ChatGPT",
      love: "Having a lot in one place. One person called it “just so far ahead” as an app for its code, search, voice, images and memory. Another built a working room booking system in four hours: “it felt like a breeze”. A third uploads research papers and asks for a quiz at the end.",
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
    "**Switch to Open WebUI** if you want most of ChatGPT’s everyday tools on a server you run, including voice, memory across chats and prompts on a schedule, or chat for a family or team. If more than 50 distinct people use it directly in any rolling 30 days, removing its branding requires written permission or an enterprise license.\n\n**Switch to Jan** if you want to download an app and chat with a model on your own computer, with no server to run. It downloads its own model on first launch and keeps those chats on your computer. That model is small, so check the facts it gives you.\n\n**Stay with ChatGPT** if you want a model ready to use, or you rely on image making, live video or a phone app. Jan also has no built-in image making, voice chat, or memory between chats in its stable desktop app, and running Python needs a tool you add.\n\nYou can also use ChatGPT for built-in tools and either of the other two for chats that stay on computers you control.",
  method:
    "We checked features and limits in OpenAI’s, Open WebUI’s and Jan’s documentation. The feature table covers the full version of Open WebUI and the stable Jan desktop app. We also tried Jan 0.8.8 with its own model on a Mac mini with 16 GB of memory.\n\nUser feedback. Each app’s sources are listed with its reports. A positive report is worth one point and a mixed one half.\n\nDevelopment counts months with a dated release of the app.\n\nPictures. The pictures of ChatGPT are OpenAI’s own, from its App Store page. Both pictures of Jan are ours.\n\nOpenAI makes ChatGPT and the GPT model that edited this guide. Anthropic’s Claude drafted it, and two other competing assistants, Google’s Gemini and Meta’s Muse, helped sort user reports.",
};
