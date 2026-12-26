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
  headline: "What happens when you ask two models at once?",
  body: "You can send one prompt to two models side by side, then **pick the reply you want to build on** before asking a follow-up.",
  result:
    "The next message continues from the selected reply, giving both models that answer as context.",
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
            "You can regenerate any reply and step between versions, while **the Overview map shows where the conversation branched.**",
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
            "**On the plus side:** Branching lets you pursue two directions and return without losing context. One regular user says it “has spoiled me from using most other interfaces”.",
          ],
        },
        {
          text: [
            "**The catch:** The same user notes the map’s jumps don’t always align cleanly. Retrying the same model can also repeat the same error, so query a second model when facts matter.",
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
            "Yes, if the model you choose can see images. **A small model on your computer wrote a museum label and a table about a telescope photo, and got the science wrong.** With a local model, the photo stays on your computer instead of going to a hosted service.",
          ],
        },
        {
          images: [
            {
              label: "Open WebUI",
              detail: "the photo and the request",
              src: "/store-preview/guides/open-webui/open-webui-photo.webp",
              alt: "A telescope photo in an Open WebUI chat, with a request for a museum label and the start of the answer",
              width: 2880,
              height: 1800,
            },
            {
              label: "Open WebUI",
              detail: "the label and table it wrote",
              src: "/store-preview/guides/open-webui/open-webui-picture.webp",
              alt: "A museum label and a table in Open WebUI, written from a telescope photo further up the chat",
              width: 2880,
              height: 1800,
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
            "**The catch:** The model sounded sure of itself and was wrong. It called the blue regions cooler, denser gas where stars are forming. NASA describes a vast hollow carved out by the radiation of massive young stars, so check facts that matter or use a stronger model.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "The telescope photo and its facts, from NASA, ESA, CSA and STScI",
          href: "https://webbtelescope.org/contents/media/images/2022/031/01G77PKB8NKR7S8Z6HBXMYATGJ",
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
            "You can attach files to ask questions about them, and the full version supports reusable document collections. **The Agent-Native version leaves out document search.**",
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
          app: "Personal ChatGPT export (ZIP)",
          cells: [
            { status: "unknown", text: "Documented, untested" },
            "Documented ZIP import turns edited messages and regenerated replies into branches; pictures and attachments don’t transfer.",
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
    "**Switch to Open WebUI if you want to run a model locally.** Try a question you know the answer to before you move your chats. Open WebUI warns that a shared server’s administrator may be able to read them.\n\n**Stay with ChatGPT if you want someone else to run the model.** OpenAI’s guide lists web search and image generation among its built-in tools.",
  activity:
    "**Open WebUI gets steady work, and more of it lately.** Its public code changed at least 400 times in every month from June to November 2026, and more than 1,200 times in both October and November. The count includes automated changes.",
  method: [
    [
      "Open WebUI’s ",
      {
        text: "default setup screen",
        href: "https://github.com/open-webui/open-webui/blob/8f8ff29b4c6e869049ccc915b2d73ab5ff3f03d4/src/routes/auth/%2Bpage.svelte#L439-L444",
      },
      " asks the first person to create an administrator account. We didn’t create one, so the chat import details come from the documentation.",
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
