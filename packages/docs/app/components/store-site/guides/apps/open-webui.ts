import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openWebui: AppGuide = {
  id: "open-webui",
  name: "Open WebUI",
  path: "/apps/reviews/open-webui/",
  title: "Open WebUI review 2027: Can it replace ChatGPT?",
  description:
    "Open WebUI lets you chat with a model on your own computer. Keep ChatGPT if you’d prefer OpenAI to run the model for you.",
  intro:
    "Open WebUI lets you choose the model behind your chats. Its guide shows how to connect a model on your computer or use one hosted by a provider.",
  verdict: {
    intro:
      "Open WebUI’s guides show how to chat with local or hosted models, compare two answers side by side and work offline with a local model. **The app is free, but you supply the models and look after the setup** instead of relying on OpenAI to run everything.",
    good: [
      "**You can switch models mid-chat.** Open WebUI’s guide shows how to use the /model command to change which model answers next.",
      "**You can chat offline.** Open WebUI’s guide explains how to run the app and model without an internet connection. With a hosted model, your messages go to its provider.",
      "**One setup can serve a household.** A parent who runs Open WebUI at home gave their teenager a separate account. Open WebUI warns that administrators may be able to read other people’s chats.",
    ],
    bad: [
      "**You supply the model.** Open WebUI’s guide covers both local and hosted models. OpenAI bills ordinary chats through its developer service separately from ChatGPT Plus.",
      "**Web search needs extra setup.** Open WebUI says an administrator has to turn it on. To make images, you also need to connect an image service.",
      "**Your phone needs a connection to your server.** Open WebUI’s phone guide shows how to open it in a browser. Away from home, you’ll need a way to reach that computer.",
    ],
  },
  edition: "Documentation reviewed December 2026",
  choice: "A chat app for people who want to choose their own models",
  reason:
    "**You choose which model answers your questions.** Open WebUI’s guide covers both local and hosted models.",
  slides: [],
  originalLead: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
  headline: "What happens when you ask two models at once?",
  body: "Open WebUI’s guide shows how to send one question to two models side by side, then **pick the reply you want to build on** before asking a follow-up.",
  result:
    "The next message continues from the selected reply. Both models get that answer as context.",
  snag: "An administrator can turn off the option to use several models in a chat.",
  comparison: "Features: can Open WebUI replace ChatGPT?",
  tradeoff:
    "OpenAI includes web search and image generation in ChatGPT. Open WebUI’s guides describe how to set up both. **The feature table covers the full version of Open WebUI.** The Agent-Native version leaves out document search.",
  stories: [
    {
      kind: "story",
      id: "another-try",
      heading: "Can Open WebUI give me a better answer?",
      blocks: [
        {
          text: [
            "Open WebUI’s chat guide shows how to regenerate a reply and step between versions, while **the Overview map shows where the conversation branched.**",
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
      id: "documents",
      heading: "Can Open WebUI read my documents?",
      blocks: [
        {
          text: [
            "Open WebUI’s guide shows how to attach a file and ask questions about it. The full version can also keep frequently used documents in a collection. **The Agent-Native version leaves out document search.**",
          ],
        },
        {
          text: [
            "**On the plus side:** The guide shows how to follow a reference back to your document and check the answer.",
          ],
        },
        {
          text: [
            "**The catch:** A model can miss parts of a long file when it looks up passages. Open WebUI’s guide says the full text option requires Preload files to be on. Even then, the whole document has to fit in the model’s memory.",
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
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Save pictures and attachments separately before you move your personal ChatGPT chats.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Personal ChatGPT export (ZIP)",
          cells: [
            { status: "unknown", text: "Documented, untested" },
            "Open WebUI’s guide explains how to import conversations.json from the ZIP file. Edited messages and regenerated replies become branches.",
          ],
        },
        {
          app: "ChatGPT Business & Enterprise history",
          cells: [
            { status: "missing", text: "Can’t export" },
            "ChatGPT Business and Enterprise accounts can’t export their own chats.",
          ],
        },
        {
          app: "Moving chats back to ChatGPT",
          cells: [
            { status: "unknown", text: "No documented import" },
            "Open WebUI exports every message to a file, but ChatGPT has no documented way to import it.",
          ],
        },
      ],
    },
    body: "Request a data export from ChatGPT and keep the whole download. In Open WebUI, the import is under Settings, then Data Controls. Another copy of Open WebUI can read an Open WebUI export.",
    evidence: {
      label: "Open WebUI’s guide to importing chats",
      href: "https://docs.openwebui.com/features/chat/files-import-export/",
    },
  },
  takeaway:
    "**Switch to Open WebUI if you want to run a model locally.** Try a question you know the answer to before you move your chats. Open WebUI warns that a shared server’s administrator may be able to read them.\n\n**Stay with ChatGPT if you want someone else to run the model.** OpenAI’s guide lists web search and image generation among its built-in tools.",
  activity:
    "**Open WebUI gets steady work, and more of it lately.** Its public code changed at least 400 times in every month from June to November 2026, and more than 1,200 times in both October and November. The count includes automated changes.",
  method: [
    [
      "The features and limits here come from Open WebUI’s and OpenAI’s documentation. The examples of how people use the apps come from Hacker News.",
    ],
    [
      "We checked which features the apps offer. The quality of a reply depends on the model you choose.",
    ],
    [
      "The activity chart counts code changes. The Development grade counts months with a dated release of the app.",
    ],
    [
      "Claude drafted this review, GPT edited it, and Gemini and Muse helped sort user reports. OpenAI makes GPT and ChatGPT, while Anthropic, Google and Meta make competing assistants.",
    ],
  ],
  credits: [
    {
      text: "The ChatGPT pictures are OpenAI’s own, from its App Store page. We cropped both.",
    },
  ],
  original: "chatgpt",
  studies: {},
  questions: [
    [
      "Is Open WebUI really free?",
      "**Yes, you can host it for free.** Hosted models and rented servers can cost extra. If more than 50 people use it in a rolling 30-day period, keep the Open WebUI name and logo unless you have written permission or an enterprise license.",
      "Open WebUI’s license, explained",
      "https://docs.openwebui.com/license/",
    ],
    [
      "Is Open WebUI private?",
      "**It depends on where you run it.** With the app and model on your own computer, you can keep a chat offline. A hosted model receives what you send it, and a shared server’s administrator may be able to read your chats.",
      "Open WebUI on chat privacy",
      "https://docs.openwebui.com/security/chat-data-privacy-and-encryption",
    ],
    [
      "What kind of computer do I need for Open WebUI?",
      "**The model determines how much memory you need.** Open WebUI’s desktop guide lists 5 GB of disk space and macOS 12 or later, Windows 10 or later, or Linux. With a hosted model, the provider runs it for you.",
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
