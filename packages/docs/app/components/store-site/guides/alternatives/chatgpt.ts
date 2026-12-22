import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgptAlternatives: AlternativesGuide = {
  slug: "chatgpt",
  lead: "ChatGPT is ready the moment you open it, and every word you type goes to OpenAI. Open WebUI gives you much the same chat window, except you choose the model and can keep the whole conversation on your own computer. The question is how much setup that freedom is worth to you.",
  overview:
    "The chat window will feel familiar. **Open WebUI gets interesting when you ask two models the same question.** Their answers appear side by side, and you can carry on with the one you prefer.",
  original: {
    intro:
      "ChatGPT is OpenAI’s own assistant, and the only one here where a strong model, web search, voice and image making all work with no setup.",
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
    review: {
      intro:
        "ChatGPT is a text box that takes almost anything: a question, a photo, a spreadsheet, or just your voice. You don’t choose a server or install a model. That ease is why people stay, even as coding and agent tools crowd the same window.",
      good: [
        "**There’s nothing to set up.** Open it and ask. You can even search the web before you’ve signed in.",
        "**It can do the sums, not only talk about them.** Upload a spreadsheet and it writes and runs Python code, then gives you a chart you can point at to read each value.",
        "**It’s a patient teacher.** One person uploads research papers a little beyond them, asks questions until it makes sense, then has ChatGPT set a quiz.",
      ],
      bad: [
        "**Your chats teach it unless you object.** On personal plans that’s on from the start. Turn off “Improve the model for everyone” and you still keep your history.",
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
        "Open WebUI is a chat app you run yourself. It connects to almost any model, including ones that never leave your computer.",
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
      review: {
        intro:
          "Open WebUI looks so much like ChatGPT that you may forget which one you’re in. Then you open the model list and find whatever you put there: a small model on your laptop, Claude, Gemini, or several answering the same question. You’re also the one who keeps it running.",
        good: [
          "**You can ask two models at once.** Their answers appear side by side, and you carry on from the one you prefer.",
          "**The family can share it.** One parent runs it on a home server, and their teenager has a separate account that stays on the home network.",
          "**An old chat can feed a new one.** Attach last week’s conversation and the model reads all of it, so you don’t explain everything twice.",
        ],
        bad: [
          "**It can’t answer anything until you add a model.** Download one, or paste in a key from an AI company. The model in our pictures was a 7.6 GB download.",
          "**It’s a lot of software for a chat window.** One person installing it with Python’s pip gave up after 12 GB of downloads. Another found it using 960 MB of memory with no model on that computer.",
          "**You’re the help desk.** When something’s missing, you go looking through the settings. If the web search switch isn’t there, for example, it can have three different causes.",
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
            a: "Yes. An admin can open other people’s chats unless that’s switched off for everyone. Even then, someone who can get into the database can still read them. If you’re setting it up for family or colleagues, tell them first.",
            sources: [
              [
                "Open WebUI’s roles",
                "https://docs.openwebui.com/features/authentication-access/rbac/roles/",
              ],
            ],
          },
          {
            q: "Can you talk to Open WebUI from your phone?",
            a: "It depends on the address. Browsers only allow the microphone on an https address or on the computer running Open WebUI itself. Set up a secure address and it should ask for permission.",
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
  },
};
