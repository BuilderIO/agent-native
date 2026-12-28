import { chatTrial } from "../chatgpt-chat";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const chatgpt: GuideData = {
  slug: "chatgpt",
  trial: chatTrial,
  additionalTrials: [
    {
      graded: true,
      apart: true,
      fullGroup: true,
      platform: "mac",
      scope: "Three rounds per job · Mac · December 27, 2026",
      summary:
        "The signed-out ChatGPT website was ready for typing sooner, though opening times varied by about a third. Open WebUI on the same Mac pasted a 10,000-row report more than five times as fast and replaced it more than three times as fast. These results cover drafting only. Neither app sent the report to an AI.",
      method:
        "We started a fresh Chrome 161 process on an M4 Mac running macOS 26.6.2 and waited until we could type. ChatGPT loaded over the internet. Open WebUI 0.14.3 had sign-in disabled and its local server was already running. We pasted a 10,000-row report, then selected the whole draft and replaced it with a revised report. We waited for the last line and checked the full text each time. Both editors held the 1 MB draft. We never sent it or tested message limits. We alternated which app went first and took the middle of three times.",
      gradeNotes: {
        ChatGPT:
          "This grade covers editing a draft against Open WebUI. The saved-chat test with Jan used a different Mac and different tasks.",
        "Open WebUI":
          "This grade covers editing a draft against ChatGPT. The saved-chat test with Jan used a different Mac and different tasks.",
      },
      images: [],
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/chatgpt-chat/composer.md",
      runs: [
        {
          app: "ChatGPT",
          tasks: [
            {
              task: "Open the message box and type",
              ms: [876.181, 653.348, 710.76],
              rounds: [1, 2, 3],
            },
            {
              task: "Paste a 10,000-row report",
              ms: [3395.778, 3392.46, 3393.605],
              rounds: [1, 2, 3],
            },
            {
              task: "Replace the entire draft",
              ms: [1642.747, 1641.579, 1640.578],
              rounds: [1, 2, 3],
            },
          ],
        },
        {
          app: "Open WebUI",
          tasks: [
            {
              task: "Open the message box and type",
              ms: [1466.456, 1449.602, 984.364],
              rounds: [1, 2, 3],
            },
            {
              task: "Paste a 10,000-row report",
              ms: [630.004, 630.045, 630.372],
              rounds: [1, 2, 3],
            },
            {
              task: "Replace the entire draft",
              ms: [454.866, 467.251, 459.144],
              rounds: [1, 2, 3],
            },
          ],
        },
      ],
    },
    {
      graded: true,
      apart: true,
      fullGroup: true,
      platform: "mac",
      plannedRounds: 7,
      scope: "Draft editing · Seven rounds on one Mac · December 27, 2026",
      summary:
        "Gemini opened slightly sooner and cleared the draft faster. Replacing the draft was a different story. Open WebUI usually finished in under half a second, while Gemini needed about seven seconds in six of the seven attempts. These are editing times, not AI response times.",
      method:
        "We used signed-out Gemini over the internet and Open WebUI 0.14.3 on the same M4 Mac with its server already running. We used Chrome 159. Signed-out Gemini cut off drafts at 32,000 characters, so we used the same 28,900-character log in both apps. We sent nothing. Pasting took less than a second in both apps by the middle time, so we replaced it with clearing the draft. Gemini’s paste times varied from 0.30 to 1.41 seconds. Because the times varied, we decided before round four to run seven rounds and kept them all. Gemini’s opening times varied by 59.7%, replacement by 105.7% and clearing by 23.6%. One replacement took 0.35 seconds and the other six took 6.9 to 7.8 seconds. Google showed three layouts. We don’t know why the times differed.",
      gradeNotes: {
        Gemini:
          "This grade covers draft editing on Gemini’s signed-out site compared with Open WebUI running on the same Mac. It says nothing about how fast answers arrive.",
        "Open WebUI":
          "The main table uses Open WebUI’s separate test against ChatGPT.",
      },
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/chatgpt-chat/gemini.md",
      images: [],
      runs: [
        {
          app: "Gemini",
          tasks: [
            {
              task: "Open the editor ready to type",
              ms: [
                1302.584, 2088.629, 1366.605, 1855.36, 1316.818, 1304.948,
                1305.604,
              ],
              rounds: [1, 2, 3, 4, 5, 6, 7],
            },
            {
              task: "Replace the whole draft",
              ms: [
                7055.121, 7795.408, 345.616, 7072.009, 7018.237, 6902.809,
                7046.784,
              ],
              rounds: [1, 2, 3, 4, 5, 6, 7],
            },
            {
              task: "Clear the whole draft",
              ms: [
                151.447, 146.931, 130.151, 152.503, 150.889, 165.873, 158.874,
              ],
              rounds: [1, 2, 3, 4, 5, 6, 7],
            },
          ],
        },
        {
          app: "Open WebUI",
          tasks: [
            {
              task: "Open the editor ready to type",
              ms: [
                1519.282, 1487.225, 1461.686, 1535.543, 1490.6, 1506.148,
                1454.054,
              ],
              rounds: [1, 2, 3, 4, 5, 6, 7],
            },
            {
              task: "Replace the whole draft",
              ms: [
                467.633, 461.348, 460.727, 439.365, 448.34, 447.637, 455.242,
              ],
              rounds: [1, 2, 3, 4, 5, 6, 7],
            },
            {
              task: "Clear the whole draft",
              ms: [
                1554.101, 1518.289, 1534.556, 1510.512, 1518.526, 1535.874,
                1547.973,
              ],
              rounds: [1, 2, 3, 4, 5, 6, 7],
            },
          ],
        },
      ],
    },
  ],
  grid: {
    apps: ["ChatGPT", "Open WebUI", "Jan", "Gemini"],
    rows: [
      {
        id: "web-search",
        name: "Search the web",
        values: ["verified", "partial", "partial", "verified"],
        note: "An Open WebUI administrator has to turn web search on. One of its search options needs no key. Jan’s web search is on from the start and needs no key, but it stopped with an error both times we tried it with Jan’s own model on a 16 GB Mac. Gemini’s Deep Research uses Google Search by default.",
        sources: [
          "https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt",
          "https://docs.openwebui.com/features/web-search/",
          "https://jan.ai/docs/desktop/web-search",
          "https://support.google.com/gemini/answer/15719111",
        ],
      },
      {
        id: "ask-about-picture",
        name: "Ask about a picture",
        values: ["verified", "verified", "verified", "verified"],
        note: "Open WebUI’s guide says you need a model that can see pictures. Jan adds an image button only for a model that can see pictures. Sign in to ask Gemini about a photo.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/voice/voice-mode/",
          "https://jan.ai/docs/desktop/file-upload",
          "https://support.google.com/gemini/answer/14903178",
        ],
      },
      {
        id: "ask-documents",
        name: "Ask about your documents",
        values: ["verified", "verified", "verified", "verified"],
        note: "ChatGPT keeps reference files in a project. Open WebUI keeps them in a knowledge base. The score is for the full Open WebUI; the Agent-Native version leaves document search out. Jan uploads documents to a project, splits them into pieces, and lets every chat in that project ask about them. Gemini can answer questions about documents and spreadsheets you attach.",
        sources: [
          "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
          "https://docs.openwebui.com/features/knowledge/knowledge-bases/",
          "https://jan.ai/docs/desktop/projects",
          "https://support.google.com/gemini/answer/14903178",
        ],
      },
      {
        id: "make-images",
        name: "Make images",
        values: ["verified", "partial", "missing", "verified"],
        note: "ChatGPT limits images on the free plan. Open WebUI makes images after you connect an image service. Jan has no built-in image-making tool. An open request asks its makers for it. Gemini can create and edit images in chat.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/features/images/",
          "https://github.com/janhq/jan/issues/8419",
          "https://support.google.com/gemini/answer/14286560",
        ],
      },
      {
        id: "voice",
        name: "Talk out loud",
        values: ["verified", "verified", "missing", "verified"],
        note: "In ChatGPT, live video while you talk needs Plus. Open WebUI can share your camera as still pictures, with a model that can see. Jan has no voice input or read-aloud chat in the stable desktop app. An open request asks its makers for voice input. Gemini Live lets you talk back and forth on your phone.",
        sources: [
          "https://help.openai.com/en/articles/20001274-chatgpt-voice",
          "https://docs.openwebui.com/features/voice/voice-mode/",
          "https://github.com/janhq/jan/issues/6166",
          "https://support.google.com/gemini/answer/15274899",
        ],
      },
      {
        id: "phone",
        name: "Use it on your phone",
        values: ["verified", "partial", "partial", "verified"],
        note: "Open WebUI opens in the phone’s browser, if the phone can reach your server. Jan’s downloads are desktop apps for Mac, Windows and Linux. Its maker also offers a browser version, with no phone app. Google offers a Gemini mobile app.",
        sources: [
          "https://chatgpt.com/pricing/",
          "https://docs.openwebui.com/features/chat/",
          "https://jan.ai/docs/desktop",
          "https://support.google.com/gemini/answer/14579631",
        ],
      },
      {
        id: "group-chats",
        name: "Keep related chats together",
        values: ["verified", "verified", "verified", "verified"],
        note: "ChatGPT calls these projects. Open WebUI calls them folders. Jan also calls them projects. Chats in a project share its assistant and files. Gemini notebooks group chats, files and instructions.",
        sources: [
          "https://help.openai.com/en/articles/10169521-projects-in-chatgpt",
          "https://docs.openwebui.com/features/folders/",
          "https://jan.ai/docs/desktop/projects",
          "https://support.google.com/gemini/answer/16972047",
        ],
      },
      {
        id: "memory",
        name: "Remember you between chats",
        values: ["verified", "verified", "missing", "verified"],
        note: "ChatGPT and Open WebUI let you review and delete what they remember. Jan’s stable desktop chats stay separate, with no memory carried between them. For adults with personal accounts, Gemini can use past chats when Keep Activity is on.",
        sources: [
          "https://help.openai.com/en/articles/8590148-memory-faq",
          "https://docs.openwebui.com/features/memory/",
          "https://github.com/janhq/jan/issues/8372",
          "https://support.google.com/gemini/answer/16598469",
        ],
      },
      {
        id: "run-python",
        name: "Run Python on your data",
        values: ["verified", "verified", "partial", "partial"],
        note: "Open WebUI runs Python in the browser, with a fixed set of packages. Jan runs code only after you add a tool that runs code. Gemini Canvas can send Python code to Google Colab, where you can run it.",
        sources: [
          "https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt",
          "https://docs.openwebui.com/features/chat/code-execution/",
          "https://github.com/janhq/jan/blob/a7752d5be16fc5d92df7809def274ffd2b27db07/docs/src/pages/docs/desktop/integrations/mcp-servers.mdx",
          "https://support.google.com/gemini/answer/16047321",
        ],
      },
      {
        id: "reusable-assistant",
        name: "Build a reusable assistant",
        values: ["partial", "verified", "verified", "partial"],
        note: "OpenAI retired custom GPTs on standard plans on December 11, 2026, and points people to plugins. Open WebUI lets you save a model with its own prompt, files and tools. Jan saves an assistant with its own instructions and settings, and you can switch to it in any chat or assign it to a project. In Gemini, adults with personal accounts can save instructions as reusable skills.",
        sources: [
          "https://help.openai.com/en/articles/8554397-creating-a-gpt",
          "https://docs.openwebui.com/features/models/",
          "https://jan.ai/docs/desktop/assistants",
          "https://support.google.com/gemini/answer/18560919",
        ],
      },
      {
        id: "scheduled-prompts",
        name: "Run a prompt on a schedule",
        values: ["verified", "verified", "missing", "partial"],
        note: "The free ChatGPT plan allows three active tasks. Jan has no scheduled prompts in the stable desktop app. Its makers list them as a goal. Google is still rolling out schedules to personal accounts. Gemini allows ten active schedules with History on.",
        sources: [
          "https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt",
          "https://docs.openwebui.com/features/automations/",
          "https://github.com/janhq/jan/issues/8754",
          "https://support.google.com/gemini/answer/16316416",
        ],
      },
      {
        id: "local-model",
        name: "Run a model on your own computer",
        values: ["missing", "verified", "verified", "missing"],
        note: "ChatGPT only runs OpenAI’s hosted models. Jan downloads a default model on first launch, so a model can run on your own computer right after installing. Gemini’s Mac app needs an internet connection.",
        sources: [
          "https://help.openai.com/en/articles/9260256-chatgpt-capabilities-overview",
          "https://docs.openwebui.com/getting-started/quick-start/",
          "https://jan.ai/docs/desktop/quickstart",
          "https://support.google.com/gemini/answer/17011627",
        ],
      },
    ],
  },
  gridIntro:
    "ChatGPT has **more that simply works**. Open WebUI has **more that you control** on a server you run. Jan has **the simplest start**: download the app, and a default model arrives with it.\n\nWe didn’t compare ChatGPT’s deep research mode or Open WebUI’s ability to send one question to several models at once. For Gemini, we checked what Google offers adults with personal accounts.",
  feedback: [
    {
      name: "ChatGPT",
      love: "Having a lot in one place. One person called it “just so far ahead” as an app for its code, search, voice, images and memory. Another built a working room booking system in four hours: “it felt like a breeze”. A third uploads research papers and asks for a quiz at the end.",
      miss: "Speed and order. One person describes a “1+ second delay from keypress to input” in the web version. Another says “The sidebar is jungle, and trying to find chats is tough”.",
      quotes: [
        {
          text: "just so far ahead",
          emphasis: "just so far ahead",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41987016",
        },
        {
          text: "it felt like a breeze",
          emphasis: "it felt like a breeze",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41757440",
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
      love: "One person calls it “a better ChatGPT interface than ChatGPT”. A parent who runs it at home says their teenager has “their own account they can use on our home network”.\n\nA team that uses it with its own models says it “is easy to stand up and maintain”.",
      miss: "It is heavy for a chat window. One person gave up “after the first 12 gigabytes” of downloads.\n\nAnother saw it use “a whopping 960 MB” of memory with every model hosted elsewhere.",
      quotes: [
        {
          text: "a better ChatGPT interface than ChatGPT",
          emphasis: "a better ChatGPT interface than ChatGPT",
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
          emphasis: "is easy to stand up and maintain",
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
      "Do I need an account to run Open WebUI at home?",
      "In the default setup, the first person creates a local administrator account. We did that on an offline server.",
      "Open WebUI’s account setup screen",
      "https://github.com/open-webui/open-webui/blob/8f8ff29b4c6e869049ccc915b2d73ab5ff3f03d4/src/routes/auth/%2Bpage.svelte#L439-L444",
    ],
    [
      "Is Open WebUI really free?",
      "Yes. You can run Open WebUI for free on your computer or server. If more than 50 distinct people use it directly in any rolling 30 days, removing its branding requires written permission or an enterprise license. Hosted models and rented servers cost extra.",
      "Open WebUI license",
      "https://docs.openwebui.com/license/",
    ],
    [
      "Is Open WebUI private?",
      "You can keep a chat offline when you run both the app and the model on your computer. A hosted model receives your messages, and on a shared server, administrators may be able to read chats.",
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
      "What kind of computer does Open WebUI need?",
      "Its desktop app runs on macOS 12 or later, Windows 10 or later, and Linux.",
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
      "Into Open WebUI, yes. ChatGPT lets personal accounts export their history as a ZIP file, and Open WebUI imports the conversations.json file inside it. We haven’t confirmed a way to bring them into Jan.",
      "Exporting your ChatGPT history",
      "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
    ],
  ],
  takeaway:
    "**Switch to Open WebUI** if you want most of ChatGPT’s everyday tools on a server you run, including voice, memory across chats and prompts on a schedule, or chat for a family or team. \n\n**Switch to Jan** if you want to download an app and chat with a model on your own computer, with no server to run. Chats with its own model stay on your computer, but that model is small, so check the facts it gives you.\n\n**Stay with ChatGPT** if you want a model ready to use, or you rely on image making, live video or a phone app.\n\nYou can also use ChatGPT for built-in tools and run Open WebUI or Jan with a local model for chats you want to keep on your computer.",
  method:
    "We checked features and limits in the documentation from OpenAI, Open WebUI, Jan and Google. The feature table covers the full version of Open WebUI and the stable Jan desktop app. We also tried Jan 0.8.8 with its own model on a Mac mini with 16 GB of memory.\n\nWe made 10 two-message chats from recipe data in the OpenAI Cookbook and saved them in ChatGPT’s conversations.json format. Open WebUI 0.14.3 imported all 10 on Linux. We checked the saved titles, both messages in each chat, who said what and the order. In a separate test, the Linux file picker hid the ZIP. We extracted conversations.json and imported it. Both chats in that file reopened after a page reload. We didn’t test attachments or moving chats back to ChatGPT. Only the ten-chat test counts toward the import grade. It doesn’t affect the rankings.\n\nUser feedback. Each app’s sources are listed with its reports. A positive report is worth one point and a mixed one half.\n\nDevelopment counts months with a dated release of the app. Google’s release notes and Workspace announcements show updates to the Gemini web app in all 12 months.\n\nPictures. The pictures of ChatGPT are OpenAI’s own, from its App Store page. Both pictures of Jan are ours.\n\nOpenAI makes ChatGPT and the GPT model that edited this guide. Anthropic’s Claude drafted it, and two other competing assistants, Google’s Gemini and Meta’s Muse, helped sort user reports.",
};
