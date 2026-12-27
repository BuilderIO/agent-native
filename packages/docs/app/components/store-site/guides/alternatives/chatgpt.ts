import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgptAlternatives: AlternativesGuide = {
  slug: "chatgpt",
  credits: [
    {
      text: "Open WebUI picture: our offline test of version 0.14.3; the attached picture is NASA’s Cosmic Cliffs (NASA, ESA, CSA and STScI).",
    },
  ],
  lead: "**Thinking of leaving ChatGPT, would you rather run a model on your own computer, or use one that is ready when you open the app?** Jan is a desktop app you download and open, with a model that runs locally. Open WebUI lets you choose the model too, once you set up a server and connect one.",
  overview:
    "OpenAI lists web search and image generation among ChatGPT’s built-in tools. Open WebUI can do both once you set them up, and it can compare two models’ answers side by side. It needs a server to run on and a model connected first.\n\nJan’s projects let every chat in them ask about the same files.",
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
        "With ChatGPT, you can translate a photo or make an image **without setting up a model or server**.",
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
          emphasis: "one-shot whatever I would’ve spent time looking into",
          text: "I use ChatGPT cranked to Pro with “extended” thinking to one-shot whatever I would’ve spent time looking into with Google.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49251561",
        },
        {
          kind: "good",
          emphasis: "don't often get obvious nonsense any more",
          text: "I use ChatGPT extensively and I don't often get obvious nonsense any more.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49396092",
        },
        {
          kind: "bad",
          emphasis: "trying to find chats is tough",
          text: "The sidebar is jungle, and trying to find chats is tough…",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49948888",
        },
        {
          kind: "bad",
          emphasis: "it has become a mess",
          text: "Ever since they combined all ChatGPT into one app though it has become a mess.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49286311",
        },
      ],
      link: ["Visit ChatGPT", "https://chatgpt.com/"],
      questions: [
        {
          q: "How much control do you have over what ChatGPT remembers?",
          a: "**Less than the off switch suggests.** Turning memory off keeps your old chats, and ChatGPT can learn from them again if you turn it back on. “Delete and turn off memory” clears what it had remembered, but the chats themselves have to be deleted separately. If privacy is why you’re looking elsewhere, delete those too.",
          sources: [
            [
              "ChatGPT’s memory",
              "https://help.openai.com/en/articles/8590148-memory-faq",
            ],
          ],
        },
        {
          q: "How well does ChatGPT handle long conversations?",
          a: "**Only up to a point.** ChatGPT can keep just so much of one conversation in mind, and long messages fill it sooner. Once a chat is full, you can’t continue it unless you’re offered an upgrade, and deleting memories or other chats won’t help. Start a new chat and paste in the part you’re working on.",
          sources: [
            [
              "ChatGPT’s free plan",
              "https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq",
            ],
          ],
        },
        {
          q: "How far does the free plan go?",
          a: "**Far enough for everyday questions.** Ordinary text messages have no set limit, though OpenAI can step in against abuse. Uploads, images and data analysis each have their own limit, so if you mostly make pictures or analyze files, expect to wait at times. ChatGPT tells you when you can try again.",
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
          src: "/store-preview/guides/open-webui/open-webui-photo.webp",
          alt: "An Open WebUI chat in our offline test with a James Webb telescope picture attached above the prompt and the model’s gallery label answer below",
          caption:
            "Our test (Open WebUI 0.14.3, offline): a telescope picture attached above the prompt, answered with a gallery label.",
          width: 2880,
          height: 1800,
        },
      ],
      review: {
        intro:
          "**Open WebUI suits a household or a small team that wants one shared chat app**, and has someone willing to look after it.",
        good: [
          "**You can get a second opinion.** Its guide shows two models answering the same question side by side, so you can pick the reply to build on.",
          "**The family can share it.** One parent runs it on a home server, and their teenager has a separate account that stays on the home network.",
          "**You can pick up an old conversation.** Its guide shows how to attach last week’s chat to a new one, so you don’t have to explain everything twice.",
        ],
        bad: [
          "**You need a model before you can chat.** Open WebUI explains how to connect a local or hosted model, and a hosted model receives what you send it.",
          "**It’s a lot of software for a chat window.** One person gave up installing it after 12 GB of downloads; another saw it use 960 MB of memory with no model on that computer.",
          "**Some features need extra setup.** An administrator has to enable web search; document search works only in the full app, not in the version Get installs.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "it's a better ChatGPT interface than ChatGPT",
            text: "I've been using Open WebUI and have been blown away, it's a better ChatGPT interface than ChatGPT!",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44740421",
          },
          {
            kind: "good",
            emphasis: "good support for MCPs",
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
            emphasis: "but it's lacking in a few aspects",
            text: "I use Open WebUI a lot, but it's lacking in a few aspects (UI, huge Docker images)…",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43903154",
          },
        ],
        questions: [
          {
            q: "How private is a shared Open WebUI?",
            a: "**Only as private as the person who runs it.** An admin can open other people’s chats unless that option is off for everyone, and anyone with database access can still read them, so tell people on a shared work copy before they start.",
            sources: [
              [
                "Open WebUI’s roles",
                "https://docs.openwebui.com/features/authentication-access/rbac/roles/",
              ],
            ],
          },
          {
            q: "How well does Open WebUI work on a phone?",
            a: "**It works in the phone’s browser, as long as the phone can reach the computer running Open WebUI.** That is a step down from ChatGPT’s app if you chat on the go; for voice you also need an HTTPS address so the browser can ask for microphone access.",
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
        "Jan is a desktop app for Mac, Windows and Linux. It can also connect to cloud models with a provider’s key.",
      slides: [
        {
          src: "/store-preview/guides/chatgpt/chat-jan.webp",
          width: 1440,
          height: 832,
          alt: "A Jan chat that asks what to pack for a three-day spring walk, with a list of ten items below it",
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
          "Jan is **the easiest way to keep your chats on your own computer**, as long as you can live with a small model that sometimes gets facts wrong.",
        good: [
          "**It opens and works.** Its own 2.8 GB model downloads, and answers come without a server, an account or a key.",
          "**Web search needs no key.** Jan’s guide says built-in web search is on by default and works with no API key, with a model that can use tools.",
          "**Projects keep files together.** Jan lets you upload documents to a project once, so every chat in it can ask about the same files.",
        ],
        bad: [
          "**Web search can run the starter model out of room.** With search on, Jan’s own model ran out of room both times on a 16 GB Mac and never answered; with search off, the same question worked.",
          "**The starter model gets facts wrong.** With search off, a three-day plan for Lisbon included São Bento station, which is in Porto.",
          "**It leaves out some of ChatGPT’s tools.** The stable desktop app doesn’t make pictures, talk out loud or remember you between chats.",
        ],
        questions: [
          {
            q: "How good are Jan’s answers?",
            a: "**Fine for a quick list, but don’t lean on it for facts you can’t check.** If the starter model isn’t enough, Jan’s Hub marks which of its models fit your computer’s memory. You can also connect a cloud model with a provider’s API key, though your messages then go to that provider.",
            sources: [
              [
                "Jan’s quickstart guide",
                "https://jan.ai/docs/desktop/quickstart",
              ],
            ],
          },
          {
            q: "Can Jan search the web for you?",
            a: "**Not reliably with the starter model.** Jan’s guide says built-in web search is on by default and uses a free service that needs no key, with a model that can use tools. On a 16 GB Mac, the starter model ran out of room instead of answering. If that happens, turn search off from the chat toolbar and check facts yourself.",
            sources: [
              [
                "Jan’s web search guide",
                "https://jan.ai/docs/desktop/web-search",
              ],
            ],
          },
          {
            q: "What will you miss from ChatGPT?",
            a: "**Pictures, voice and memory.** The stable desktop app can’t make an image, talk out loud or remember you between chats, though a vision model can look at a picture you add. Its makers have open requests for image making and voice input. There’s no phone app either.",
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
    gemini: {
      intro:
        "Gemini is Google’s assistant in a browser or app, with Google’s models behind it. We haven’t tried Gemini yet.",
      review: {
        intro:
          "Gemini suits you if you already use Google’s apps and want **an assistant with nothing to set up**.",
        good: [
          "**You can try Gemini on the web without signing in.** You can ask basic text questions. Sign in with a Google Account to attach files or save your history.",
          "**It can read files you attach.** Signed in, you can attach documents, spreadsheets, notebooks, photos, videos and more, up to 10 supported files in the same prompt, subject to availability. Files from Drive need History on and Google Workspace connected in Gemini.",
          "**Many extras are included without a paid plan.** Without a Google AI plan, Google lists Deep Research, image generation, music generation, Canvas and Connected Apps such as Gmail and Calendar as available. Video generation and scheduled actions are not.",
        ],
        bad: [
          "**Free limits can change without notice.** Your allowance refreshes every 5 hours until you reach your weekly limit, and long chats and bigger requests use it up faster. Checked December 26, 2026.",
          "**Google may train on your chats depending on your settings.** People may review some of them to help protect users and improve Gemini. Reviewed chats are kept for up to three years, even if you delete your history.",
        ],
        questions: [
          {
            q: "How much control do I have over what Google keeps?",
            a: "**You can delete history and change how training uses it.** You can change automatic deletion from the default 18 months to 3 months, 36 months or indefinite, or delete chats manually at any time. Temporary chats are not used to train Google’s models, and neither are future chats with History off when you do not submit feedback.",
            sources: [
              [
                "Gemini Apps Privacy Hub",
                "https://support.google.com/gemini/answer/13594961",
              ],
              [
                "Use Gemini Apps",
                "https://support.google.com/gemini/answer/13275745",
              ],
            ],
          },
          {
            q: "Can I bring my ChatGPT chats and files with me?",
            a: "You can import chats, but you’ll need to attach files again. Gemini can import memory and full chat history from other AI platforms if you are signed in with a personal Google Account and 18 or older. It is currently not available in the EEA, Switzerland or the United Kingdom. Files for new chats are attached separately, up to 10 supported files in the same prompt subject to availability.",
            sources: [
              [
                "Import from other AI platforms to Gemini Apps",
                "https://support.google.com/gemini/answer/16868299",
              ],
              [
                "Attach & analyze files in Gemini Apps",
                "https://support.google.com/gemini/answer/14903178",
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
        "**Export your ChatGPT history before you leave**, and upload your documents again.",
      columns: ["Documents and files", "Chat history", "What to expect"],
      rows: [
        {
          app: "Open WebUI",
          cells: [
            { status: "partial", text: "Knowledge base in the full version" },
            { status: "verified", text: "Import conversations.json" },
            "Unzip your ChatGPT export and import conversations.json from it. **Save pictures and attachments separately**. The Agent-Native version leaves document search out.",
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
        {
          app: "Gemini",
          cells: [
            { status: "verified", text: "Attach up to 10 files per prompt" },
            { status: "verified", text: "Import chats from other platforms" },
            "To import ChatGPT conversations into Gemini, you need a personal Google Account and must be at least 18. **Import is currently not available in the EEA, Switzerland or the United Kingdom**. Attach files separately for new chats.",
          ],
        },
      ],
      caption:
        "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
    },
    body: "**Ask for your export early.** It can take up to 7 days to arrive, and the link lasts 24 hours.\n\nChatGPT Business and Enterprise accounts have no export button.",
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
    {
      id: "gemini",
      name: "Gemini",
      icon: "chat.svg",
      href: "https://gemini.google.com/",
      action: "Visit Gemini",
    },
  ],
};
