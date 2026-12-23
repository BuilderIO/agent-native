import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openWebui: AppGuide = {
  id: "open-webui",
  name: "Open WebUI",
  path: "/apps/reviews/open-webui/",
  title: "Open WebUI review 2027: Can it replace ChatGPT?",
  description:
    "Open WebUI suits people who want private chats or one assistant for a home or office. Keep ChatGPT for OpenAI’s best models with no setup.",
  intro:
    "Open WebUI gives you a chat window much like ChatGPT’s and lets you choose the AI behind it, even one that runs on your own computer. How much setup is that freedom worth to you?",
  verdict: {
    intro:
      "Open WebUI feels like ChatGPT from the first message. The choice of AI is yours: connect a paid model from OpenAI, Anthropic or Google, or run one on your own computer and keep the conversation there. **The app is free, but someone has to set it up and look after it.**",
    good: [
      "**You decide who answers.** Pick a model for each chat, change it halfway through, or ask two at once and compare what they say. ChatGPT only offers OpenAI’s models.",
      "**A private question can stay private.** With a model on your own computer and web search off, what you type never leaves it. That suits a health worry or a contract you’ve promised not to share. ChatGPT has no way to work like that.",
      "**One setup can serve a whole home or team for free.** Everyone gets their own account and chats, with no fee for each person. Whoever runs it may be able to read those chats, so tell people first.",
    ],
    bad: [
      "**You have to bring the AI yourself.** Either download a model, or open a developer account with a company such as OpenAI and pay for what you use. Paying for ChatGPT Plus doesn’t help, because ordinary chats here are billed separately. Web search and making pictures need their own setup after that.",
      "**A small model gets more wrong.** If yours has to fit on a laptop, expect it to know less than ChatGPT. Ours wrote a confident museum label and table for a photo of space, with some of the science wrong. When the facts matter, check them or ask a stronger model.",
      "**We found no deep research mode, and there’s no phone app of its own.** ChatGPT can take a big question away and come back with a report drawn from many sources. We found nothing like it in Open WebUI’s documentation. On a phone, you use the browser or an independent app such as Conduit, and the phone has to be able to reach the computer Open WebUI runs on.",
    ],
  },
  edition:
    "Checked December 2026 · Open WebUI 0.14.3 · With Qwen 3.5 9B on a Mac with 16 GB of memory",
  choice: "A private ChatGPT alternative for people who don’t mind some setup",
  reason:
    "Open WebUI feels like ChatGPT from the first message and can run without sending your words to anyone. **The answers are only as good as the model you connect.**",
  window: {
    src: "/store-preview/guides/open-webui/open-webui-photo.webp",
    width: 2880,
    height: 1800,
    alt: "A telescope photo in an Open WebUI chat, with a request for a museum label and the start of the answer",
  },
  slides: [
    {
      src: "/store-preview/guides/chatgpt/open-webui-import.webp",
      alt: "The Data Controls page in Open WebUI’s settings after importing three chats",
      caption: "Open WebUI imports and exports your chats from one page.",
      width: 2880,
      height: 1800,
    },
  ],
  originalLead: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
  headline: "Does Open WebUI feel like ChatGPT?",
  body: "Yes, right away. Your chats are on the left, the conversation is in the middle and the message box is at the bottom. Open WebUI suggests what to ask next, reads answers aloud and names your chats for you. **The difference is a small menu in the message box**, where you choose which AI answers.",
  result:
    "Open WebUI can also get you a second opinion. Its documentation shows one question going to two models, with the answers side by side, even when the models come from different companies.",
  snag: "Someone has to look after it. Open WebUI’s settings run to more than twenty pages, and you can’t chat until a model is connected. If nobody in the house or office wants that job, ChatGPT is the kinder choice.",
  comparison: "Features: can Open WebUI replace ChatGPT?",
  tradeoff:
    "Open WebUI covers most of what people do in ChatGPT every day, but more of it needs turning on. **Web search and image making are the two you’ll miss first**, because someone has to set each one up. In return you get something ChatGPT doesn’t offer: a model on your own computer. Away from home, your phone usually needs a private connection such as Tailscale to reach it.",
  stories: [
    {
      kind: "story",
      id: "another-try",
      heading: "Can Open WebUI give me a better answer?",
      blocks: [
        {
          text: [
            "The first answer is often close but not right. In Open WebUI, one button offers another try, more detail or something shorter. Small arrows take you back to the earlier versions, and ChatGPT keeps those too. **Open WebUI’s guide also describes a map of the whole chat**, with every branch on it.",
          ],
        },
        {
          images: [
            {
              label: "Open WebUI",
              detail: "asking again",
              src: "/store-preview/guides/open-webui/open-webui-retry.webp",
              alt: "Open WebUI’s menu for another try, more detail or a shorter answer",
              width: 1860,
              height: 830,
            },
            {
              label: "Open WebUI",
              detail: "both versions kept",
              src: "/store-preview/guides/open-webui/open-webui-versions.webp",
              alt: "The second of two versions of an answer in Open WebUI, with arrows to go back",
              width: 1860,
              height: 830,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** The map is there so you can follow two ideas and find your way back. One regular user says branching this way “has spoiled me from using most other interfaces”.",
          ],
        },
        {
          text: [
            "**The catch:** The same person finds the map’s jumps never quite line up. Another try from the same model can also repeat the same mistake, so ask a second model when the facts matter.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "One regular user on branching",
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
            "Yes, if the model you choose can see. Here, we told a small one what this space telescope photo showed, and it wrote a museum label and a table to go with it. **With a model on your computer and web search off, the photo never leaves it**, which matters for a medical letter or a child’s picture.",
          ],
        },
        {
          images: [
            {
              label: "Open WebUI",
              src: "/store-preview/guides/chatgpt/open-webui-picture.webp",
              alt: "A museum label and a table in Open WebUI, written from a telescope photo further up the chat",
              width: 2880,
              height: 1800,
            },
            {
              label: "ChatGPT",
              src: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
              alt: "ChatGPT translating a photo of a Spanish menu into English",
              width: 1498,
              height: 1125,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** You can ask for the answer in the shape you need, such as a label or a table.",
          ],
        },
        {
          text: [
            "**The catch:** A small model can be sure of itself and wrong. It told visitors the blue area behind the cliffs is cooler, denser gas. NASA describes a vast hollow, carved out by the radiation of massive young stars.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "The telescope photo and its facts, from NASA, ESA, CSA and STScI",
          href: "https://webbtelescope.org/contents/media/images/2022/031/01G77PKB8NKR7S8Z6HBXMYATGJ",
        },
        ", ",
        {
          text: "ChatGPT’s picture, by OpenAI, showing a different question",
          href: "https://apps.apple.com/us/app/chatgpt/id6448311069",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "documents",
      heading: "Can Open WebUI read my documents?",
      blocks: [
        {
          text: [
            "Its documentation says yes, in the original version. You drag a file onto the message box and ask about it, and the answer points back to the file. You can keep documents you use often together as a collection. We haven’t tried this part. **The edition in the Agent-Native Store leaves out searching your own documents**, so get Open WebUI from its own site if you need that.",
          ],
        },
        {
          text: [
            "**On the plus side:** With a model on your own computer, private documents can stay there too.",
          ],
        },
        {
          text: [
            "**The catch:** Its guide says that with a long file, the model looks things up and can miss parts. If you need a contract read from start to finish, ask whoever runs Open WebUI to turn on full text for it. A model on your own computer may not have room for a long one.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Open WebUI’s guide to documents",
          href: "https://docs.openwebui.com/features/knowledge/",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Can you bring your ChatGPT history to Open WebUI?",
    body: "Yes, from a personal plan. Ask ChatGPT for your data in its settings, then import the file of conversations in Open WebUI. **Titles, dates and earlier versions of an answer come with it**, and your existing chats stay put. ChatGPT can take up to seven days to send the file, and its link lasts 24 hours, so download it promptly and don’t delete your account first. We haven’t confirmed that pictures and attached files come across, so keep the whole download. ChatGPT Business and Enterprise accounts can’t export for themselves.",
    evidence: {
      label: "Open WebUI’s guide to importing chats",
      href: "https://docs.openwebui.com/features/chat/files-import-export/",
    },
  },
  takeaway:
    "**Switch to Open WebUI if you want private chats**, one shared assistant for a home or office, or the freedom to change models without changing apps.\n\n**Stay with ChatGPT if you want OpenAI’s best models with no setup**, or if you mostly use it on your phone. You don’t have to pick one. Open WebUI can hold the private conversations while ChatGPT takes the rest.",
  activity:
    "**Open WebUI gets steady work, and more of it lately.** Its public code changed at least 400 times in every month from June to November 2026, and more than 1,200 times in both October and November. The count includes automated changes.",
  method: [
    [
      "We used Open WebUI 0.14.3 with Qwen 3.5 9B, a small model running on an M2 Pro Mac with 16 GB of memory, in December 2026. We asked about a picture, asked for other versions of an answer and imported chats ourselves. Everything else about how the apps work comes from each maker’s documentation or from people who use them. That includes asking two models at once, the map of a chat and questions about documents, which we didn’t try. We didn’t use a ChatGPT account.",
    ],
    [
      "For the import, we built a file of three chats in ChatGPT’s format. It wasn’t a real account’s export.",
    ],
    [
      "Speed isn’t graded. Compatibility doesn’t apply, because chat apps have no shared file type to pass back and forth. The quality of the answers depends on the model you connect, so it isn’t part of any grade.",
    ],
    [
      "Development is the share of the last 12 full months with a public release. Both had one every month.",
    ],
    [
      "The pictures of Open WebUI are ours. The picture of ChatGPT is OpenAI’s own, and shows a different question.",
    ],
    [
      "A Claude model wrote this review, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all offer AI assistants that compete with ChatGPT and Open WebUI.",
    ],
  ],
  original: "chatgpt",
  studies: {},
  questions: [
    [
      "Is Open WebUI really free?",
      "**Yes, for any number of people.** You only pay for a hosted model or a rented server, if you use one. The code is public, but a group of more than 50 people in any 30-day period has to keep Open WebUI’s name and logo unless it gets written permission or buys a license. ChatGPT is free with limits, then $8 a month for Go, $20 for Plus and from $100 for Pro.",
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
      "What kind of computer do I need for Open WebUI?",
      "**The model decides that, not the app.** Open WebUI’s desktop app needs 5 GB of space and macOS 12 or later, Windows 10 or later, or Linux. The small model in our pictures is a 7.6 GB download and ran on a Mac with 16 GB of memory. People who say they rarely need a paid AI now often have graphics cards with 24 GB or more, or a Mac with 128 GB. With a hosted model, an older computer is fine.",
      "Open WebUI’s desktop app",
      "https://github.com/open-webui/desktop",
    ],
    [
      "Can I use my ChatGPT plan inside Open WebUI?",
      "**Not for ordinary chats.** OpenAI’s models work in Open WebUI through a developer account, which is billed separately from ChatGPT Plus. Your plan does work for coding, once you’ve set up OpenAI’s Codex agent and Open WebUI’s Open Terminal add-on.",
      "Using Codex in Open WebUI",
      "https://docs.openwebui.com/getting-started/quick-start/connect-an-agent/codex-cli",
    ],
    [
      "Can I go back to ChatGPT later?",
      "**Your chats can leave Open WebUI, but ChatGPT has no documented way to import them.** You get a file with every message. Pictures and attached files aren’t in it, so save those separately. Another copy of Open WebUI can read it.",
      "Exporting chats from Open WebUI",
      "https://docs.openwebui.com/features/chat/files-import-export/",
    ],
  ],
};
