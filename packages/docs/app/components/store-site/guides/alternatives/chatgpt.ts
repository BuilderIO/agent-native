import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgptAlternatives: AlternativesGuide = {
  slug: "chatgpt",
  credits: [
    {
      text: "Open WebUI chat picture: a sample chat we wrote in Open WebUI 0.14.0. It isn’t an answer from a model.",
    },
    {
      text: "Jan pictures: Jan’s own model writes a packing list on a Mac mini, with its thinking step turned off. “Fits” is Jan’s own mark for our Mac with 16 GB of memory.",
    },
  ],
  lead: "ChatGPT comes with a model ready to answer your first question. **Open WebUI** covers nearly everything in our table, with a server to set up and a model to connect. **Jan** is a normal desktop app you download and open, with a model that runs on your own computer.",
  overview:
    "OpenAI lists **web search and image generation** among ChatGPT’s built-in tools. Open WebUI’s guide walks you through setting up both and shows how to **compare two models’ answers** side by side. Jan’s guide covers web search, projects and a default model that downloads on first launch.",
  original: {
    intro:
      "ChatGPT is OpenAI’s hosted assistant. You can start with a question, a photo or a voice message.",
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
    review: {
      intro:
        "OpenAI supplies the model and runs it for you. Its examples show how a photo of a menu can turn into a translation, or a few words into a picture.",
      good: [
        "**You can search before you sign in.** OpenAI says you can ask ChatGPT to look something up on the web without an account.",
        "**You can explore a spreadsheet.** OpenAI’s guide shows how ChatGPT runs Python on your data. On the web, you can point to a spot on an interactive chart to see the value.",
        "**It’s a patient teacher.** One person uploads research papers a little beyond them, asks questions until it makes sense, then has ChatGPT set a quiz.",
      ],
      bad: [
        "**OpenAI can use your chats for training.** OpenAI says this setting starts out on for personal plans. Turn off “Improve the model for everyone” to opt out and keep your history.",
        "**Finding an old chat can be work.** One person calls the sidebar a jungle, with ordinary chats, work and code all kept in different places.",
        "**The web version can be glitchy.** One person describes the page jumping to the top when they tap the message box, and letters that appear a second or more after they’re typed.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I use ChatGPT cranked to Pro with “extended” thinking to one-shot whatever I would’ve spent time looking into with Google.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49251561",
        },
        {
          kind: "good",
          text: "I use ChatGPT extensively and I don't often get obvious nonsense any more.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49396092",
        },
        {
          kind: "bad",
          text: "The sidebar is jungle, and trying to find chats is tough…",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49948888",
        },
        {
          kind: "bad",
          text: "Ever since they combined all ChatGPT into one app though it has become a mess.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49286311",
        },
      ],
      link: ["Visit ChatGPT", "https://chatgpt.com/"],
      questions: [
        {
          q: "Does turning off memory make ChatGPT forget you?",
          a: "Not completely. Your old chats stay, and it can learn from them again if you turn memory back on. “Delete and turn off memory” clears what it had remembered, but you delete the chats themselves separately.",
          sources: [
            [
              "ChatGPT’s memory",
              "https://help.openai.com/en/articles/8590148-memory-faq",
            ],
          ],
        },
        {
          q: "Can you keep going when ChatGPT says your chat is full?",
          a: "Not in that chat, unless you’re offered an upgrade. ChatGPT can only keep so much of one conversation in mind, and long messages fill it sooner. Start a new chat and paste in the part you’re working on. Deleting memories or other chats won’t help.",
          sources: [
            [
              "ChatGPT’s free plan",
              "https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq",
            ],
          ],
        },
        {
          q: "Does free ChatGPT run out?",
          a: "It depends on what you’re doing. Everyday text messages have no set limit, though OpenAI can step in against abuse. Uploads, images and data analysis each have their own limit, and ChatGPT tells you when you can try again.",
          sources: [
            [
              "ChatGPT’s free plan",
              "https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    "open-webui": {
      intro:
        "Open WebUI is a chat app you run yourself, with a model on your computer or one you pay a provider to run.",
      slides: [
        {
          src: "/store-preview/apps/open-webui.webp",
          alt: "A chat in Open WebUI with a question about Python and an answer with two blocks of code, and earlier chats listed on the left",
          caption:
            "We wrote this sample chat in Open WebUI 0.14.0. It isn’t an answer from a model.",
          width: 2176,
          height: 1360,
        },
      ],
      review: {
        intro:
          "Open WebUI’s guide shows how to change models halfway through a chat. If you switch to a hosted model, the messages you send it go to its provider.",
        good: [
          "**You can get a second opinion.** Open WebUI’s guide shows two models answering the same question side by side.",
          "**The family can share it.** One parent runs it on a home server, and their teenager has a separate account that stays on the home network.",
          "**You can pick up an old conversation.** The chat guide shows how to attach last week’s chat to a new one so you don’t have to explain everything twice.",
        ],
        bad: [
          "**You need a model before you can chat.** Open WebUI’s guide explains how to connect a local model or pay a provider to run one. If you use a hosted model, the messages you send it go to its provider.",
          "**It’s a lot of software for a chat window.** One person installing it with Python’s pip gave up after 12 GB of downloads. Another found it using 960 MB of memory with no model on that computer.",
          "**Some features need extra setup.** Open WebUI says an administrator has to enable web search. The full app supports document search, but the Agent-Native version leaves that out.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using Open WebUI and have been blown away, it's a better ChatGPT interface than ChatGPT!",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44740421",
          },
          {
            kind: "good",
            text: "It has a great feature set, good support for MCPs, and is easy to stand up and maintain.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44741098",
          },
          {
            kind: "good",
            text: "My teen isn't super interested in AI, but whenever they do feel curious they have their own account they can use on our home network.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48650822",
          },
          {
            kind: "bad",
            text: "I use Open WebUI a lot, but it's lacking in a few aspects (UI, huge Docker images)…",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43903154",
          },
        ],
        questions: [
          {
            q: "Can whoever runs Open WebUI read your chats?",
            a: "Yes. Open WebUI’s documentation says an admin can open other people’s chats unless that option is turned off for everyone. Someone with database access can still read them. Tell people before they start using a shared copy.",
            sources: [
              [
                "Open WebUI’s roles",
                "https://docs.openwebui.com/features/authentication-access/rbac/roles/",
              ],
            ],
          },
          {
            q: "Can you talk to Open WebUI from your phone?",
            a: "Yes, if your phone can reach the computer running Open WebUI. Use an HTTPS address so the browser can ask for microphone access.",
            sources: [
              [
                "Open WebUI’s voice help",
                "https://docs.openwebui.com/features/voice/",
              ],
            ],
          },
        ],
      },
    },
    jan: {
      intro:
        "Jan is a desktop app you download and open, with a model that runs on your own computer.",
      slides: [
        {
          src: "/store-preview/guides/chatgpt/chat-jan.webp",
          width: 1440,
          height: 832,
          alt: "A Jan chat that asks what to pack for a three-day spring walk, with a list of ten items below it",
          caption:
            "Jan’s own model writes a packing list on a Mac mini, with its thinking step turned off.",
        },
        {
          src: "/store-preview/guides/chatgpt/models-jan.webp?v=73ffce97ed",
          width: 1552,
          height: 1012,
          alt: "Jan’s Hub with three of its own models to download, their sizes, and one of them opened out to more versions",
          caption: "“Fits” is Jan’s own mark for our Mac with 16 GB of memory.",
        },
      ],
      review: {
        intro:
          "Jan’s guide says it downloads a default model on first launch, so you can chat without connecting anything first. Local models stay on your computer. If you switch to a cloud model, the messages you send it go to that provider.",
        good: [
          "**It opens and works.** Its own 2.8 GB model downloads, and answers come without a server, an account or a key.",
          "**Web search needs no key.** Jan’s guide says built-in web search is on by default and works with no API key, with a model that can use tools.",
          "**Projects keep files together.** Jan lets you upload documents to a project once, so every chat in it can ask about the same files.",
        ],
        bad: [
          "**Web search can run the starter model out of room.** With search on, Jan’s own model ran out of room both times we asked on a 16 GB Mac and never answered. With search off, the same question worked.",
          "**The starter model gets facts wrong.** With search off, our three-day plan for Lisbon included São Bento station, which is in Porto.",
          "**It leaves out some of ChatGPT’s tools.** The stable desktop app doesn’t make pictures, talk out loud or remember you between chats.",
        ],
        questions: [
          {
            q: "Can you start chatting without an account or a server?",
            a: "Yes. Download the desktop app, open it, and wait for the default model to download on first launch. Jan’s guide then walks you through typing your first message. No account is needed for local models.",
            sources: [
              [
                "Jan’s quickstart guide",
                "https://jan.ai/docs/desktop/quickstart",
              ],
            ],
          },
          {
            q: "Does web search in Jan need a key?",
            a: "Not by default. Jan’s guide says built-in web search is on by default and uses a free search service that needs no key. It works with a model that supports tool use, and you turn it on or off from the chat toolbar. On our 16 GB Mac it stopped with an error, so turn it off if that happens to you.",
            sources: [
              [
                "Jan’s web search guide",
                "https://jan.ai/docs/desktop/web-search",
              ],
            ],
          },
          {
            q: "Can a model run on your own computer?",
            a: "Yes. Jan’s default model downloads on first launch, and you can download more local models in the app. Local models run entirely on your machine, with no API key. Cloud models need a provider’s API key, and your messages go to that provider.",
            sources: [
              [
                "Jan’s quickstart guide",
                "https://jan.ai/docs/desktop/quickstart",
              ],
            ],
          },
          {
            q: "Can Jan make images or talk out loud?",
            a: "No, not in the stable desktop app. Its makers still have open requests for built-in image generation and for voice input with a chat button. A vision model can look at a picture you add, but Jan cannot make one for you.",
            sources: [
              [
                "Jan image generation request",
                "https://github.com/janhq/jan/issues/8419",
              ],
              [
                "Jan voice input request",
                "https://github.com/janhq/jan/issues/6166",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your ChatGPT chats with you?",
    table: {
      takeaway:
        "Export your ChatGPT history before you leave, and upload your documents again.",
      columns: ["Documents and files", "Chat history", "What to expect"],
      rows: [
        {
          app: "Open WebUI",
          cells: [
            { status: "partial", text: "Knowledge base in the full version" },
            { status: "verified", text: "Import conversations.json" },
            "Unzip your ChatGPT export and import conversations.json from it. Save pictures and attachments separately. The Agent-Native version leaves document search out.",
          ],
        },
        {
          app: "Jan",
          cells: [
            { status: "verified", text: "Upload once per project" },
            { status: "unknown", text: "Not confirmed" },
            "Every chat in a Jan project can ask about the same files. We haven’t confirmed a way to bring in your ChatGPT chats.",
          ],
        },
      ],
      caption:
        "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
    },
    body: "**Ask for your export early.** It can take up to 7 days to arrive, and the link lasts 24 hours. ChatGPT Business and Enterprise accounts have no export button.",
    evidence: {
      label: "Jan’s quickstart guide",
      href: "https://jan.ai/docs/desktop/quickstart",
    },
  },
  outside: [
    {
      id: "jan",
      name: "Jan",
      icon: "jan.png",
      href: "https://jan.ai/",
      action: "Visit Jan",
    },
  ],
};
