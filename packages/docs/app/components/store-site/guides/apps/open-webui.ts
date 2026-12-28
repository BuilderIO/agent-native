import { chatPerformance } from "../chatgpt-chat";
import {
  openWebuiAnotherTry,
  openWebuiBringChats,
  openWebuiDocuments,
  openWebuiExtraSetup,
  openWebuiSwitchModel,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openWebui: AppGuide = {
  performance: chatPerformance.summary,
  id: "open-webui",
  name: "Open WebUI",
  path: "/apps/reviews/open-webui/",
  quickTake:
    "Choose **Open WebUI** for local chat. The full edition offers document search that the installed edition leaves out.",
  title: "Open WebUI review 2027: Can it replace ChatGPT?",
  description:
    "Open WebUI runs local or hosted AI models in a free chat interface you control, trading ChatGPT’s built-in search, image tools and hosting for model choice and offline use.",
  intro:
    "Leaving OpenAI’s hosted chat puts you in charge of **the computer it runs on, the model you pick and any bill that comes with it**. Web search, image generation and mobile access also depend on how you set it up.",
  verdict: {
    intro:
      "You can switch models mid-chat in **Open WebUI**. Choosing a hosted model sends your messages to that provider.",
    good: [
      "**You can switch models mid-chat.** The /model command changes which model answers next without starting a new thread.",
      "**You can chat offline.** With a local model your chats stay on your computer; a hosted model still receives what you send it.",
      "**One setup can serve a household.** Each person gets a separate account, though an administrator may be able to read other users’ chats.",
    ],
    bad: [
      "**You supply the model.** A local model uses your hardware, and hosted models bill separately from any ChatGPT plan.",
      "**Web search and images need extra setup.** An administrator must enable web search, and image generation requires connecting an external image service.",
      "**Mobile access depends on your server.** Phone use runs in a browser, so using it away from home requires remote access to your host machine.",
    ],
  },
  edition: "Documentation reviewed December 2026",
  choice: "A free ChatGPT alternative where you choose the model",
  reason:
    "**You choose which model answers your questions**, whether running locally on your computer or through a hosted provider.",
  window: {
    src: "/store-preview/guides/open-webui/open-webui-photo.webp",
    alt: "Open WebUI with a telescope image attached to a chat and the model’s suggested gallery label",
    width: 2880,
    height: 1800,
  },
  slides: [],
  originalLead: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
  hideOriginalGallery: true,
  headline: "Does Open WebUI feel familiar if you use ChatGPT?",
  body: "**Yes. Its chat window will feel familiar, and its answers offer the same kind of second try.** Open an answer’s menu to try again, add detail or make it more concise, and step between versions with the arrows beside the count.",
  result:
    "You can also send one prompt to two models side by side and pick the reply you want to build on. The next message then continues from that answer, with both models given it as context.",
  snag: "An administrator can turn off multi-model chats.",
  comparison: "Features: can Open WebUI replace ChatGPT?",
  tradeoff:
    "ChatGPT includes web search and image generation out of the box, while Open WebUI needs configuring both yourself. **The feature table covers the full version of Open WebUI**; the version Get installs leaves out document search.",
  notes: {
    "web-search":
      "An Open WebUI administrator has to turn web search on; one search option needs no key. ChatGPT searches the web by default.",
    "ask-about-picture": "Open WebUI needs a model that can see pictures.",
    "ask-documents":
      "ChatGPT keeps reference files in a project, while full Open WebUI keeps them in a knowledge base. The Agent-Native edition leaves document search out.",
    "make-images":
      "ChatGPT limits images on its free plan. Open WebUI makes images only after you connect an external image service.",
    voice:
      "In ChatGPT, live video while you talk needs Plus. Open WebUI can share your camera as still pictures with a vision model.",
    phone:
      "ChatGPT has iPhone and Android apps. Open WebUI opens in a phone browser if the phone can reach your server.",
    "group-chats":
      "ChatGPT calls them projects. Open WebUI calls them folders.",
    memory: "Both let you review and delete what they remember across chats.",
    "run-python":
      "Open WebUI runs Python in the browser with a fixed set of packages.",
    "reusable-assistant":
      "OpenAI retired custom GPTs on standard plans on December 11, 2026, and points users to plugins. Open WebUI lets you save a model with its own prompt, files and tools.",
    "scheduled-prompts":
      "ChatGPT’s free plan allows three active tasks. Open WebUI includes scheduled automations.",
    "local-model":
      "ChatGPT runs only OpenAI’s hosted models. Open WebUI connects to local models or hosted providers.",
  },
  stories: [
    {
      kind: "story",
      id: "models-and-tools",
      heading: "Can I switch models in the middle of a chat?",
      blocks: [
        {
          text: [
            "**Type /model to choose which model answers next.** You can keep the conversation in the same thread.",
          ],
        },
        {
          images: [
            {
              label: "The /model command",
              src: "/store-preview/guides/open-webui/model-command.webp",
              alt: "Typing /model in the chat shows the Model command",
              width: 342,
              height: 156,
            },
            {
              label: "The model picker",
              src: "/store-preview/guides/open-webui/model-picker.webp",
              alt: "Open WebUI’s model picker with Qwen 2.5 7B selected",
              width: 320,
              height: 146,
            },
          ],
        },
        {
          text: [
            "You can ",
            {
              text: "save a model with its own prompt, files and tools",
              href: "https://docs.openwebui.com/features/models/",
            },
            ", run ",
            {
              text: "Python in the browser",
              href: "https://docs.openwebui.com/features/chat/code-execution/",
            },
            " with a fixed set of packages, and set up ",
            {
              text: "scheduled automations",
              href: "https://docs.openwebui.com/features/automations/",
            },
            ". Some people share a server with family or connect MCP tools for their team.",
          ],
        },
        {
          text: [
            "**A shared server’s administrator may be able to read other users’ chats.** Hosting it also takes resources. Users reported abandoning large Docker downloads and seeing nearly a gigabyte of memory use even with all models hosted elsewhere.",
          ],
        },
        {
          text: [
            "The Agent-Native edition starts offline with update checks and telemetry off, so nothing contacts a model provider until you add a connection in settings.",
          ],
        },
      ],
      clip: openWebuiSwitchModel,
      credit: [
        "Sources: ",
        {
          text: "Open WebUI reusable models",
          href: "https://docs.openwebui.com/features/models/",
        },
        ", ",
        {
          text: "browser code execution",
          href: "https://docs.openwebui.com/features/chat/code-execution/",
        },
        ", ",
        {
          text: "scheduled automations",
          href: "https://docs.openwebui.com/features/automations/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "bring-chats",
      heading: "What comes across from ChatGPT?",
      blocks: [
        {
          text: [
            "**All ten sample chats kept their titles, both messages and who said what.** The messages stayed in order. We made the examples in ChatGPT’s file format and imported them on Linux.",
          ],
        },
        {
          text: [
            "Unzip the ChatGPT export and choose conversations.json under Settings → Data Controls → Import Chats. On Linux, the file picker showed the JSON file and hid the ZIP. Both chats in our separate two-chat test opened again after we reloaded the page. We didn’t test attachments.",
          ],
        },
        {
          images: [
            {
              label: "Open WebUI",
              detail: "a separate import of three chats",
              src: "/store-preview/guides/open-webui/import-three.webp",
              alt: "Open WebUI shows “Successfully imported 3 chats.” above the Import button",
              width: 800,
              height: 270,
            },
          ],
        },
      ],
      clip: openWebuiBringChats,
    },
    {
      kind: "story",
      id: "another-try",
      heading: "Can I try a different reply without losing the first one?",
      blocks: [
        {
          text: [
            "**Open WebUI keeps both replies.** Choose Try Again for a fresh answer or More Concise for a shorter one. The arrows beside the 2/2 counter take you back to the first version and forward to the rewrite.",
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
              src: "/store-preview/guides/open-webui/open-webui-retry.webp",
              alt: "An Open WebUI answer with the Suggest a change menu open showing Try Again, Add Details and More Concise",
              width: 1860,
              height: 830,
            },
            {
              label: "Both versions kept",
              detail: "rewritten reply with the 2/2 counter",
              src: "/store-preview/guides/open-webui/open-webui-versions.webp",
              alt: "The rewritten second answer to the same prompt in Open WebUI with a 2/2 counter between two arrows below it",
              width: 1860,
              height: 830,
            },
          ],
        },
        {
          text: [
            "One regular user says branching “has spoiled me from using most other interfaces”.",
          ],
        },
        {
          text: [
            "The same user found that the map sometimes landed in the wrong spot. **A second reply can repeat the same error**, even when it comes from a different model.",
          ],
        },
      ],
      clip: openWebuiAnotherTry,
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
            "**The version you get through Agent-Native leaves out document search.** The full version supports it.",
          ],
        },
        {
          text: [
            "In the full version, attach a file to ask about it once, or group documents you use often into a collection you can search across chats.",
          ],
        },
        {
          text: [
            "Opening a citation shows the source beside the answer. In our gallery brief, the answer and line 13 both put the bench two metres from the south wall. We haven’t measured how reliably it finds passages across documents.",
          ],
        },
        {
          images: [
            {
              label: "Full version of Open WebUI",
              src: "/store-preview/guides/open-webui/gallery-citation.webp",
              alt: "The answer places the bench two metres from the south wall. The highlighted gallery brief beside it gives the same distance on line 13.",
              width: 1554,
              height: 709,
            },
          ],
        },
        {
          text: [
            "**Search can miss passages in long files.** Sending the entire document requires enabling Preload files, and the whole text still has to fit in the model’s memory.",
          ],
        },
      ],
      clip: openWebuiDocuments,
      credit: [
        "Sources: ",
        {
          text: "Open WebUI’s guide to documents",
          href: "https://docs.openwebui.com/features/knowledge/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "extra-setup",
      heading: "What ChatGPT features take extra setup in Open WebUI?",
      blocks: [
        {
          text: [
            "**Web search, image generation and mobile access all take extra setup.** In ChatGPT they work as soon as you sign in.",
          ],
        },
        {
          text: [
            "An administrator has to turn on ",
            {
              text: "web search",
              href: "https://docs.openwebui.com/features/web-search/",
            },
            ", though one option needs no key, and ",
            {
              text: "image generation",
              href: "https://docs.openwebui.com/features/images/",
            },
            " requires connecting an external image service. Several users reported disappointing search results or trouble getting image tools working alongside local models.",
          ],
        },
        {
          text: [
            "Open WebUI includes ",
            {
              text: "voice mode",
              href: "https://docs.openwebui.com/features/voice/voice-mode/",
            },
            " and can share your camera as still pictures with a vision model, while ChatGPT puts live video on Plus. On a phone, Open WebUI runs in a browser only when the phone can reach your server, which some users do over Tailscale while others find awkward on iOS.",
          ],
        },
      ],
      clip: openWebuiExtraSetup,
      credit: [
        "Sources: ",
        {
          text: "Open WebUI web search",
          href: "https://docs.openwebui.com/features/web-search/",
        },
        ", ",
        {
          text: "image generation",
          href: "https://docs.openwebui.com/features/images/",
        },
        ", ",
        {
          text: "voice mode",
          href: "https://docs.openwebui.com/features/voice/voice-mode/",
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
            "ChatGPT Business and Enterprise accounts **can’t export their own chats**.",
          ],
        },
        {
          app: "Moving chats back to ChatGPT",
          cells: [
            {
              status: "missing",
              text: "No ChatGPT import listed",
              source: "https://help.openai.com/en/articles/7260999",
            },
            "Open WebUI exports every message to a file, but ChatGPT has no documented way to import it.",
          ],
        },
      ],
    },
    body: "**Save pictures and attached files separately** in either direction; another copy of Open WebUI can read an Open WebUI export.",
    evidence: {
      label: "Open WebUI’s guide to importing chats",
      href: "https://docs.openwebui.com/features/chat/files-import-export/",
    },
  },
  takeaway:
    "**Switch to Open WebUI if you want to run a model locally.** Try a question you know the answer to before you move your chats.\n\nOpen WebUI warns that a shared server’s administrator may be able to read them.\n\n**Stay with ChatGPT if you want someone else to run the model.** OpenAI’s guide lists web search and image generation among its built-in tools.",
  activity:
    "**Open WebUI gets steady work, and more of it lately.** Its public code changed at least 400 times in every month from June to November 2026, and more than 1,200 times in both October and November, counting automated changes.",
  method: [
    [
      "Open WebUI’s ",
      {
        text: "default setup screen",
        href: "https://github.com/open-webui/open-webui/blob/8f8ff29b4c6e869049ccc915b2d73ab5ff3f03d4/src/routes/auth/%2Bpage.svelte#L439-L444",
      },
      " asks the first person to create an administrator account. We created one on an offline Linux server. We made 10 two-message chats from recipe data in the OpenAI Cookbook and saved them in ChatGPT’s conversations.json format. Open WebUI 0.14.3 imported all 10 on Linux. We checked the saved titles, both messages in each chat, who said what and the order. In a separate test in Chromium on Linux, the file picker hid a ZIP containing two made-up chats. We extracted conversations.json, imported it and opened both chats after reloading. We didn’t test attachments or moving chats back to ChatGPT.",
    ],
    [
      "The features and limits here come from Open WebUI’s and OpenAI’s documentation, plus the Agent-Native edition’s public launch configuration. The examples of how people use the apps come from Hacker News and Bluesky.",
    ],
    [
      "We checked which features the apps offer. The quality of a reply depends on the model you choose.",
    ],
    [
      "The activity chart counts code changes. The Development grade counts months with a dated release of the app.",
    ],
    [
      "The desktop app needs 5 GB of disk space and macOS 12 or later, Windows 10 or later, or Linux.",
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
      "**Yes, you can host it for free.** Hosted models and rented servers can cost extra. Above 50 people in 30 days, keep the Open WebUI name and logo unless you have permission or an enterprise license.",
      "Open WebUI’s license, explained",
      "https://docs.openwebui.com/license/",
    ],
    [
      "Is Open WebUI private?",
      "**It depends on where you run it.** With the app and a local model on your computer, chats can stay offline; a hosted model receives what you send it, and a shared server’s administrator may be able to read them.",
      "Open WebUI on chat privacy",
      "https://docs.openwebui.com/security/chat-data-privacy-and-encryption",
    ],
    [
      "What kind of computer do I need for Open WebUI?",
      "**The model decides how much memory you need.** Hosted models run on the provider’s servers instead.",
      "Open WebUI’s desktop app",
      "https://github.com/open-webui/desktop",
    ],
    [
      "Can I use my ChatGPT plan inside Open WebUI?",
      "**Not for ordinary chats.** OpenAI’s models work through a developer account, billed separately from ChatGPT Plus; your plan does work for coding, once OpenAI’s Codex agent and Open WebUI’s Open Terminal add-on are set up.",
      "Using Codex in Open WebUI",
      "https://docs.openwebui.com/getting-started/quick-start/connect-an-agent/codex-cli",
    ],
    [
      "Can I go back to ChatGPT later?",
      "**Your chats can leave, but ChatGPT cannot import them.** You get a file with every message, without pictures or attachments, so save those separately; another copy of Open WebUI can read the file.",
      "Exporting chats from Open WebUI",
      "https://docs.openwebui.com/features/chat/files-import-export/",
    ],
    [
      "Can I add a missing tool to Open WebUI?",
      "**Compare answers and Collect code are ready to use as mods.** Compare answers highlights word or line differences between two replies, and Collect code saves every code block from one reply into a single Markdown file.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "ChatGPT",
      love: "Having a lot in one place. One person called it “just so far ahead” as an app for its code, search, voice, images and memory. Another got a Django question answered “perfectly”.",
      miss: "Speed and order. One person describes a “1+ second delay from keypress to input” in the browser. Another says “The sidebar is jungle, and trying to find chats is tough”.",
      quotes: [
        {
          text: "just so far ahead",
          emphasis: "just so far ahead",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41987016",
        },
        {
          text: "I haven't generally been doing the kind of Python programming lately that would lend itself to asking ChatGPT for help but I was just trying to do something in Django I haven't done for ages and asked ChatGPT and it answered perfectly.",
          emphasis: "asked ChatGPT and it answered perfectly",
          source: "Bluesky, March 2023",
          href: "https://bsky.app/profile/jtauber-twtarch.bsky.social/post/3l6xfe6mfzs2o",
        },
        {
          text: "1+ second delay from keypress to input",
          emphasis: "1+ second delay from keypress to input",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50310485",
        },
        {
          text: "The sidebar is jungle, and trying to find chats is tough",
          emphasis: "trying to find chats is tough",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49948888",
        },
      ],
    },
    {
      name: "Open WebUI",
      love: "One person calls it “a better ChatGPT interface than ChatGPT”, and another praises an offline Ollama setup as “hard to beat” for privacy-sensitive work.\n\nA team that uses it with its own models says it “is easy to stand up and maintain”.",
      miss: "It is heavy for a chat window. One person gave up after downloading many gigabytes of dependencies, and another noted “huge Docker images” and UI gaps.\n\nAnother saw it use “a whopping 960 MB” of memory with every model hosted elsewhere.",
      quotes: [
        {
          text: "I've been using Open WebUI and have been blown away, it's a better ChatGPT interface than ChatGPT!",
          emphasis: "it's a better ChatGPT interface than ChatGPT",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44740421",
        },
        {
          text: "Ollama + Open WebUI gives you a ChatGPT-like experience completely offline, running on consumer hardware. For privacy-sensitive work or just tinkering without API costs, it is hard to beat.",
          emphasis: "ChatGPT-like experience completely offline",
          source: "Bluesky, March 2026",
          href: "https://bsky.app/profile/clientstacklab.bsky.social/post/3mgxhmcotcp2j",
        },
        {
          text: "It has a great feature set, good support for MCPs, and is easy to stand up and maintain.",
          emphasis: "good support for MCPs",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44741098",
        },
        {
          text: "I use Open WebUI a lot, but it's lacking in a few aspects (UI, huge Docker images), and its focus on commercialization does not motivate me to contribute.",
          emphasis: "but it's lacking in a few aspects",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43903154",
        },
      ],
    },
  ],
};
