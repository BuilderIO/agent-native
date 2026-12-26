import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openWebui: AppGuide = {
  id: "open-webui",
  name: "Open WebUI",
  path: "/apps/reviews/open-webui/",
  title: "Open WebUI review 2027: Can it replace ChatGPT?",
  description:
    "Open WebUI runs local or hosted AI models in a free chat interface you control, trading ChatGPT’s built-in search, image tools and hosting for model choice and offline use.",
  intro:
    "Open WebUI lets you choose local or hosted models behind your chats instead of tying your history to one AI provider.",
  verdict: {
    intro:
      "Open WebUI’s guides show how to chat with local or hosted models, compare two answers side by side and work offline with a local model. **The app is free, but you supply the models and look after the setup** instead of relying on OpenAI to run everything.",
    good: [
      "**You can switch models mid-chat.** The /model command changes which model answers next without starting a new thread.",
      "**You can chat offline.** Running the app with a local model works without internet access; hosted models still send your messages to their provider.",
      "**One setup can serve a household.** A parent running Open WebUI at home gave their teenager a separate account. Note that Open WebUI warns administrators may be able to read other users’ chats.",
    ],
    bad: [
      "**You supply the model.** Local models use your hardware, and OpenAI bills API chats separately from ChatGPT Plus.",
      "**Web search and images need extra setup.** An administrator must enable web search, and image generation requires connecting an external image service.",
      "**Mobile access depends on your server.** Phone use runs in a browser, so using it away from home requires remote access to your host machine.",
    ],
  },
  edition: "Documentation reviewed December 2026",
  choice: "A chat app for people who want to choose their own models",
  reason:
    "**You choose which model answers your questions**, whether running locally on your computer or through a hosted provider.",
  slides: [],
  originalLead: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
  headline: "Does Open WebUI feel familiar if you use ChatGPT?",
  body: "**Yes. Its chat window will feel familiar, and its answers offer the same kind of second try.** Open an answer’s menu to try again, add detail or make it more concise, and step between versions with the arrows beside the count.",
  result:
    "You can also send one prompt to two models side by side and pick the reply you want to build on. The next message then continues from that answer, with both models given it as context.",
  snag: "An administrator can turn off multi-model chats.",
  comparison: "Features: can Open WebUI replace ChatGPT?",
  tradeoff:
    "ChatGPT includes web search and image generation out of the box, while Open WebUI requires configuring both yourself. **The feature table covers the full version of Open WebUI**; the Agent-Native version leaves out document search.",
  stories: [
    {
      kind: "story",
      id: "another-try",
      heading: "Can Open WebUI give me a better answer?",
      blocks: [
        {
          text: [
            "**Yes, you can compare a new reply with the first without losing it.** Regenerate any answer, then step between its versions with the arrows beside the count.",
          ],
        },
        {
          text: ["The Overview map shows where the conversation branched."],
        },
        {
          images: [
            {
              label: "Asking again",
              detail: "the Suggest a change menu",
              src: "/store-preview/guides/open-webui/open-webui-retry-menu.webp",
              alt: "Open WebUI’s ‘Suggest a change’ menu, listing Try Again, Add Details and More Concise",
              width: 465,
              height: 310,
            },
            {
              label: "Both versions kept",
              detail: "the 2/2 counter",
              src: "/store-preview/guides/open-webui/open-webui-versions-counter.webp",
              alt: "A 2/2 counter between two arrows under the second answer in Open WebUI; the first answer is not visible",
              width: 730,
              height: 100,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** You can try a different direction and come back to the exact earlier reply. One regular user says branching “has spoiled me from using most other interfaces”.",
          ],
        },
        {
          text: [
            "**The catch:** The same user notes the map’s jumps don’t always align cleanly. Retrying the same model can repeat the same error, and two models agreeing still does not verify the facts, so check important claims against a source.",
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
            "**Only the full version can search your files.** The Agent-Native version Get installs leaves out document search.",
          ],
        },
        {
          text: [
            "In the full version you can attach a file and ask questions about it, or keep documents you use often together in a reusable collection and search across them.",
          ],
        },
        {
          text: [
            "**On the plus side:** Inline citations link back to the source passage so you can verify answers.",
          ],
        },
        {
          text: [
            "**The catch:** Retrieval can miss passages in long files. Sending the entire document requires enabling Preload files, and the whole text still has to fit in the model’s memory.",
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
          app: "Personal ChatGPT history",
          cells: [
            { status: "verified", text: "10 of 10 sample chats" },
            "Unzip your export and choose conversations.json under Settings → Data Controls → Import Chats. Our test covered text only.",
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
    body: "Save pictures and attached files separately in either direction; another copy of Open WebUI can read an Open WebUI export.",
    evidence: {
      label: "Open WebUI’s guide to importing chats",
      href: "https://docs.openwebui.com/features/chat/files-import-export/",
    },
  },
  takeaway:
    "**Switch to Open WebUI if you want to run a model locally.** Try a question you know the answer to before you move your chats.\n\nOpen WebUI warns that a shared server’s administrator may be able to read them.\n\n**Stay with ChatGPT if you want someone else to run the model.** OpenAI’s guide lists web search and image generation among its built-in tools.",
  activity:
    "**Open WebUI gets steady work, and more of it lately.** Its public code changed at least 400 times in every month from June to November 2026, and more than 1,200 times in both October and November. The count includes automated changes.",
  method: [
    [
      "Open WebUI’s ",
      {
        text: "default setup screen",
        href: "https://github.com/open-webui/open-webui/blob/8f8ff29b4c6e869049ccc915b2d73ab5ff3f03d4/src/routes/auth/%2Bpage.svelte#L439-L444",
      },
      " asks the first person to create an administrator account. We created one on an offline Linux server. We made 10 two-message chats from recipe data in the OpenAI Cookbook and saved them in ChatGPT’s conversations.json format. Open WebUI 0.14.3 imported all 10 on Linux. We checked the saved titles, both messages in each chat, who said what and the order. We didn’t test direct ZIP import, attachments or moving chats back to ChatGPT.",
    ],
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
      "**The model determines how much memory you need.** The desktop app requires 5 GB of disk space and macOS 12 or later, Windows 10 or later, or Linux. Hosted models run on the provider’s servers instead.",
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
