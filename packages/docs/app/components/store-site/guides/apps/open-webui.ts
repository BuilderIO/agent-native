import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openWebui: AppGuide = {
  id: "open-webui",
  name: "Open WebUI",
  path: "/apps/reviews/open-webui/",
  title: "Open WebUI review: Can it replace ChatGPT?",
  description:
    "Open WebUI gives you a familiar chat window and lets you choose the AI behind it, even one that runs on your own computer. Here’s what that feels like day to day, and what you give up when you leave ChatGPT.",
  edition:
    "Reviewed December 2026 · Open WebUI 0.14.3 · With Qwen 3.5 9B on a Mac with 16 GB of memory",
  choice: "A private ChatGPT alternative for people who don’t mind some setup",
  reason:
    "Open WebUI feels like ChatGPT from the first message, puts answers from different companies’ models side by side and can run without sending your words to anyone. The answers are only as good as the model you connect.",
  verdict: {
    intro:
      "Open WebUI is a chat window much like ChatGPT’s, with the choice of AI left to you. Connect a paid model from OpenAI, Anthropic or Google, or run one on your own computer and keep the conversation there. The app is free, but someone has to set it up and look after it.",
    good: [
      "**You decide who answers.** Pick a model for each chat, change it halfway through, or ask two at once and compare what they say. ChatGPT only offers OpenAI’s models.",
      "**A private question can stay private.** With a model on your own computer and web search off, what you type never leaves it. That suits a health worry or a contract you’ve promised not to share. ChatGPT has no way to work like that.",
      "**One setup can serve a whole home or team for free.** Everyone gets their own account and chats, with no fee for each person. Whoever runs it may be able to read those chats, so tell people first.",
    ],
    bad: [
      "**You have to bring the AI yourself.** Either download a model, or open a developer account with a company such as OpenAI and pay for what you use. Paying for ChatGPT Plus doesn’t help, because ordinary chats here are billed separately. Web search and making pictures need their own setup after that.",
      "**A small model gets more wrong.** If yours has to fit on a laptop, expect it to know less than ChatGPT. Ours wrote a confident museum label for a photo of space, with some of the science wrong. When the facts matter, check them or ask a stronger model.",
      "**There’s no deep research and no phone app of its own.** ChatGPT can take a big question away and come back with a report drawn from many sources. Open WebUI has nothing like that built in. On a phone, you use the browser or an independent app such as Conduit, and the phone has to be able to reach the computer Open WebUI runs on.",
    ],
  },
  window: {
    src: "/store-preview/guides/open-webui/open-webui-picture.webp",
    width: 2880,
    height: 1800,
    alt: "An Open WebUI chat with a museum label and a table written by a model on the same Mac.",
  },
  slides: [
    {
      src: "/store-preview/guides/open-webui/open-webui-import.webp",
      alt: "The Data Controls page in Open WebUI’s settings after importing three chats.",
      caption: "Open WebUI imports and exports your chats from one page.",
    },
  ],
  originalLead: "/store-preview/guides/open-webui/chatgpt-photo.webp",
  headline: "Does Open WebUI feel like ChatGPT?",
  body: "Yes, right away. Your chats are on the left, the conversation is in the middle and the message box is at the bottom. Open WebUI suggests what to ask next, reads answers aloud and names your chats for you. The difference is a small menu inside the message box. **You choose which AI answers**, and you can change your mind in the middle of a chat.",
  result:
    "Open WebUI is at its best when you want a second opinion. Send one question to two models and read the answers side by side, even when the models come from different companies. ChatGPT only offers OpenAI’s own. Both apps can redo an answer and keep the earlier one.",
  snag: "Someone has to look after it. Open WebUI’s settings run to more than twenty pages, and you can’t chat until a model is connected. If nobody in the house or office wants that job, ChatGPT is the kinder choice.",
  comparison: "Features",
  tradeoff:
    "Open WebUI covers most of what people do in ChatGPT every day, but more of it needs turning on. **Web search and image making are the two you’ll miss first**, because someone has to set each one up. Open WebUI has no built-in match for ChatGPT’s deep research, which reads many sources and writes a report. It has no phone app of its own either. You add it to the home screen from the browser, or connect an independent app such as Conduit. Both work as long as the phone can reach the computer Open WebUI runs on. Away from home, that usually takes a private connection such as Tailscale. In return you get the one thing ChatGPT doesn’t offer: a model on your own computer. The version in our Store leaves out searching your own documents, so get the original if you need that.",
  compatibility: {
    heading: "Can you bring your ChatGPT history to Open WebUI?",
    body: "Yes, from a personal plan. Ask ChatGPT for your data in its settings, then import the file of conversations in Open WebUI. **Titles, dates and earlier versions of an answer come with it**, and your existing chats stay put. ChatGPT can take up to seven days to send the file, and its link lasts 24 hours, so download it promptly and don’t delete your account first. ChatGPT Business and Enterprise accounts can’t export for themselves. Pictures and attached files don’t come with the conversations, so keep the whole download from ChatGPT.",
    evidence: {
      label: "Open WebUI’s guide to importing chats",
      href: "https://docs.openwebui.com/features/chat/files-import-export/",
    },
  },
  takeaway:
    "**Switch to Open WebUI if you want private chats**, one shared assistant for a home or office, or the freedom to change models without changing apps. **Stay with ChatGPT if you want OpenAI’s best models with no setup**, or if you mostly use it on your phone. You don’t have to pick one. Open WebUI can hold the private conversations while ChatGPT takes the rest. OpenAI’s stronger models start at $20 a month there, and its most capable one needs the Pro plan, from $100.",
  feedback:
    "User feedback for Open WebUI and ChatGPT comes from Hacker News, where most people are technical, so setup may feel harder to you than it did to them. Speed, compatibility and the overall grade aren’t in yet. The quality of the answers depends on the model you connect, so it isn’t part of any grade.",
  original: "chatgpt",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "another-try",
      heading: "Can Open WebUI give me a better answer?",
      blocks: [
        {
          text: [
            "The first answer is often close but not right. In Open WebUI, one button offers another try, more detail or something shorter. Small arrows take you back to the earlier versions, and ChatGPT keeps those too. What Open WebUI adds is **a map of the whole chat**, with every branch on it, so you can follow two ideas and find your way back. One regular user says branching this way “has spoiled me from using most other interfaces”. What doesn’t work so well: the same person finds the map’s jumps never quite line up. And another try from the same model can repeat the same mistake, so ask a second model when the facts matter.",
          ],
        },
        {
          images: [
            {
              label: "Asking again",
              src: "/store-preview/guides/open-webui/open-webui-retry.webp",
              alt: "Open WebUI’s menu for another try, more detail or a shorter answer.",
              width: 1860,
              height: 830,
            },
            {
              label: "Both versions kept",
              src: "/store-preview/guides/open-webui/open-webui-versions.webp",
              alt: "The second of two versions of an answer in Open WebUI, with arrows to go back.",
              width: 1860,
              height: 830,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=46394690",
        },
        ", ",
        {
          text: "Open WebUI’s chat guide",
          href: "https://docs.openwebui.com/features/chat/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "pictures",
      heading: "Can Open WebUI describe a photo?",
      blocks: [
        {
          text: [
            "Open WebUI can describe or caption your photos if the model you choose can see. Here, a small one looked at a space telescope photo and wrote a museum label and a table to go with it. What works well: **with a model on your computer, the photo never leaves it**, which matters for a medical letter or a child’s picture. What doesn’t: a small model can be sure of itself and wrong. It told visitors the blue area behind the cliffs is cooler, denser gas. NASA describes a vast hollow, carved out by the radiation of massive young stars. Check anything you plan to rely on.",
          ],
        },
        {
          images: [
            {
              label: "Open WebUI",
              src: "/store-preview/guides/open-webui/open-webui-picture.webp",
              alt: "A museum label and a table in Open WebUI, written from a telescope photo further up the chat.",
              width: 2880,
              height: 1800,
            },
            {
              label: "ChatGPT",
              src: "/store-preview/guides/open-webui/chatgpt-photo.webp",
              alt: "ChatGPT translating a photo of a Spanish menu into English.",
              width: 1498,
              height: 1125,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "the App Store",
          href: "https://apps.apple.com/us/app/chatgpt/id6448311069",
        },
        ", ",
        {
          text: "NASA, ESA, CSA and STScI",
          href: "https://webbtelescope.org/contents/media/images/2022/031/01G77PKB8NKR7S8Z6HBXMYATGJ",
        },
        ".",
      ],
    },
  ],
  questions: [
    [
      "Is Open WebUI really free?",
      "**Yes, for any number of people.** You only pay for a hosted model or a rented server, if you use one. A group of more than 50 has to keep Open WebUI’s name and logo on it, or buy a license. ChatGPT is free with limits, then $8 a month for Go, $20 for Plus and from $100 for Pro.",
      "Open WebUI’s license, explained",
      "https://docs.openwebui.com/license/",
    ],
    [
      "Is Open WebUI private?",
      "**Yes, when the model runs on your computer and online extras such as web search are off.** With a hosted model, your messages go to that company. On a shared copy, treat every administrator as able to read every chat. ChatGPT uses personal chats to improve OpenAI’s models unless you turn that off in its settings.",
      "Open WebUI on chat privacy",
      "https://docs.openwebui.com/security/chat-data-privacy-and-encryption",
    ],
    [
      "Can Open WebUI read my documents?",
      "**Yes, in the original version.** Drag a file onto the message box and ask about it, and the answer points back to the file. Documents you use again and again can be kept together as a collection. With a long file, the model looks things up and can miss parts. If you need a contract read from start to finish, have whoever runs Open WebUI turn on Preload files for that model, then switch the file to full text. A model on your own computer may not have room for a long one.",
      "Open WebUI’s guide to documents",
      "https://docs.openwebui.com/features/knowledge/",
    ],
    [
      "What kind of computer do I need for Open WebUI?",
      "**The model decides that, not the app.** Open WebUI’s desktop app needs 5 GB of space and macOS 12 or later, Windows 10 or later, or Linux. The small model in our pictures is a 7.6 GB download and ran on a Mac with 16 GB of memory. People who say they rarely need a paid AI now often have graphics cards with 24 GB or more, or a Mac with 128 GB. With a hosted model, an older computer is fine.",
      "Open WebUI’s desktop app",
      "https://github.com/open-webui/desktop",
    ],
    [
      "Can I use my ChatGPT plan inside Open WebUI?",
      "**Not for ordinary chats.** OpenAI’s models work in Open WebUI through a developer account, which is billed separately from ChatGPT Plus. Your plan does work for coding, once you’ve set up OpenAI’s Codex agent inside it.",
      "Using Codex in Open WebUI",
      "https://docs.openwebui.com/getting-started/quick-start/connect-an-agent/codex-cli",
    ],
    [
      "Can I go back to ChatGPT later?",
      "**Your chats can leave Open WebUI, but ChatGPT has no documented way to import them.** You get a file with every message. Pictures and attached files aren’t in it, so save those separately. Another copy of Open WebUI can read it.",
      "Exporting chats from Open WebUI",
      "https://docs.openwebui.com/features/chat/files-import-export/",
    ],
    [
      "What’s different about Open WebUI in this Store?",
      "**It leaves out searching your own documents**, so use the original version if you need that. You can add mods, such as Compare answers, which shows what changed between two replies to the same question.",
      "Open WebUI in the Store",
      "https://www.agent-native.com/apps/store/open-webui/",
    ],
  ],
  reports: [
    {
      name: "ChatGPT",
      love: "People like **how much ChatGPT does in one place**. They mention search, voice, memory and images, and some say they keep coming back after trying others.",
      miss: "They miss **a tidy, quick app**. They complain about a crowded sidebar, too many modes and a web page that lags.",
      quotes: [
        {
          text: "I've been using ChatGPT since GPT 3 and even after trying different AI models, I always end up drifting back to ChatGPT.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50085253",
        },
        {
          text: "What used to take me a week of googling and squinting at wikipedia or digging for slightly less theoretical blog posts, I get to just upload a paper or transcript of a talk and just keep asking it questions",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=42939406",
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
      love: "People like **having one private assistant that a whole home or team can share**. Several say they rarely open a paid service now, though most of them run powerful desktop computers.",
      miss: "They miss **a lighter app**. They complain about a fiddly first setup and big downloads, and one saw the app alone use 960 MB of memory.",
      quotes: [
        {
          text: "Our team has been using openwebui as the interface for our stack of open source models we run internally at work and it’s been fantastic!",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44741098",
        },
        {
          text: "My teen isn't super interested in AI, but whenever they do feel curious they have their own account they can use on our home network.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48650822",
        },
        {
          text: "I tried installing openwebui once. I gave up after the first 12 gigabytes of pip packages.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48347736",
        },
        {
          text: "i recently tried openwebui but it was so painful to get it to run with local model.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44381909",
        },
      ],
    },
  ],
};
