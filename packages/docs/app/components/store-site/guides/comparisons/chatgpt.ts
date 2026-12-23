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
        tested: [1],
      },
      {
        id: "ask-about-picture",
        name: "Ask about a picture",
        values: ["verified", "verified"],
        note: "Open WebUI needs a model that can see pictures. The small one on our Mac wrote a museum label and table about a photo of space, and got some of the science wrong.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/chat/",
        ],
        tested: [1],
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
      "Yes, for unlimited people on your own computer or server. Hosted models and rented servers cost extra. A group of more than 50 people in any 30-day period has to keep Open WebUI’s name and logo unless it gets written permission or buys a license.",
      "Open WebUI license",
      "https://docs.openwebui.com/license/",
    ],
    [
      "Is it private?",
      "It is when the model runs on your computer and web search is off. If you connect a hosted model, your messages go to that company.",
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
      "The desktop app runs on macOS 12 or later, Windows 10 or later, and Linux. Local models are the demanding part: the one in our pictures is a 7.6 GB download.",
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
      "Yes. ChatGPT lets personal accounts export their history as a ZIP file. It can take up to 7 days to arrive, and the link lasts 24 hours. Unzip it, then import conversations.json in Open WebUI under Settings, Data Controls. **Chats keep their titles, dates and any earlier versions of a reply.** We haven’t confirmed that pictures and attachments come across, so keep the original export. ChatGPT Business and Enterprise accounts have no export button.",
      "Exporting your ChatGPT history",
      "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
    ],
  ],
  takeaway:
    "**Switch to Open WebUI** if some of your chats shouldn’t leave your computer, if you want to use several companies’ models in one place, or if you’re setting up chat for a family or team. Its code is public and it’s free to run, but a group of more than 50 people in any 30-day period has to keep its name and logo unless it gets written permission or buys a license.\n\n**Stay with ChatGPT** if you want the strongest answers with no setup, or you rely on image making, live video or a phone app.\n\nYou can also keep both: ChatGPT for hard questions, Open WebUI for private ones.",
  method:
    "Versions. Open WebUI 0.14.3 on an M2 Pro Mac, December 22, 2026, with Qwen 3.5 9B running locally. ChatGPT features and limits come from OpenAI’s own help pages, read the same day. We didn’t use a ChatGPT account for this page, so what we say about it comes from OpenAI and from people who use it.\n\nModels. ChatGPT only runs OpenAI’s models and we ran Open WebUI with a small local one, so the answers in the pictures don’t compare the two apps’ quality.\n\nFeature score. One point for each supported feature, half for partial, none for missing, across the 12 rows both could be checked on. Each app scores 10.5 of 12; Open WebUI’s score is for the full app, not the Agent-Native Store edition. In Open WebUI we used pictures and chat import ourselves. The rest comes from its documentation.\n\nChat import. We imported a file we built in ChatGPT’s export format. All three chats arrived, including one regenerated reply and one edited question. It wasn’t a real account’s export.\n\nCompatibility. Doesn’t apply, because these are chat apps with no shared file type to pass back and forth. What happens to your old chats is described above.\n\nUser feedback. The user reports come from Hacker News. A positive report is worth one point and a mixed one half.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. Both had releases in 12 of 12 months.\n\nLeft out. An earlier test timed typing two words and undoing them. It is too small to count as performance.\n\nPictures. The pictures of ChatGPT are OpenAI’s own, from its App Store page.\n\nA Claude model wrote this page, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all compete with OpenAI, which makes ChatGPT.",
};
