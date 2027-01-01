// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
import type { AlternativesGuide } from "../types";

export const openaiSkydiveAlternatives: AlternativesGuide = {
  slug: "openai-skydive",
  credits: [
    {
      text: "Freefall picture: our Linux test with made-up data, Dec 2026.",
      href: "https://github.com/walidboulanouar/freefall",
    },
    {
      text: "Opensky pictures: our Linux test and a separate Mac built-in command demo, both with made-up data, Dec 2026.",
      href: "https://github.com/saadkamal/opensky",
    },
    {
      text: "DeskDive picture: our Linux test with made-up data, Dec 2026.",
      href: "https://github.com/lymvista/DeskDive",
    },
    {
      text: "LocalDive picture: our Linux test with made-up data, Dec 2026.",
      href: "https://github.com/EschatiaLabs/localdive",
    },
  ],
  lead: "One free assistant said it had updated our spreadsheet. The saved file **told a different story**. Which edits can you trust?",
  quickTake:
    "**Freefall** if you have an Apple silicon Mac. It came closest to Skydive, and the app is free.\n**Skydive** if you already pay for ChatGPT Pro and use it to fill in forms.\n**None of the free ones** for editing spreadsheets offline on Linux. Not yet.",
  overview:
    "Skydive works your computer for you from inside the ChatGPT app. **On a Mac, Freefall is the closest free app.** Opensky depends on which AI you use, and LocalDive and DeskDive aren’t ready to rely on.\n\nWhichever you choose, open the file it says it changed and check it yourself.",
  original: {
    intro:
      "Skydive is built into ChatGPT on Mac and Windows. Tell it what you want, by voice or text, and watch it work. It isn’t related to skydive.com, which is shutting down.",
    review: {
      intro:
        "OpenAI says Skydive **starts the first step while you are still talking**, and you can change direction mid-task by voice, text or mouse.",
      good: [
        "**It’s the one we’d trust with a form.** On a Mac, it gets simple ones right when you type what you want. We haven’t tried it by voice.",
        "**You can stop it at any time.** Use the Stop button. Moving your mouse can pause Skydive, but it may take the pointer back. Keep an eye on it, because it only pauses a few seconds before it sends a message or permanently deletes a file.",
        "**OpenAI sees your whole screen, but says it doesn’t save it.** That goes for your voice, too. If a safety check flags something, OpenAI may keep a transcript, a summary of your screen and a record of what it did.",
      ],
      bad: [
        "**You need ChatGPT Pro or Business Premium.** Pro starts at $100 a month and doesn’t include Skydive in the EEA, UK or Switzerland. Business Premium does.",
        "**Your hours are limited.** On the cheapest Pro plan you get about 5 hours a week, and only if you use ChatGPT and Codex for nothing else.",
        "**There’s no Linux version.** On a Mac, you need macOS 26 or later.",
      ],
      questions: [
        {
          q: "Who can use Skydive, and what does it cost?",
          a: "ChatGPT Pro and Business Premium subscribers. Pro starts at $100 a month and doesn’t include Skydive in the EEA, UK or Switzerland. Business Premium does. There’s no separate price, but it uses up the same allowance as ChatGPT and Codex. On a Mac, you need macOS 26 or later.",
          sources: [
            ["OpenAI, Meet Skydive", "https://openai.com/index/meet-skydive/"],
            [
              "OpenAI pricing",
              "https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers",
            ],
            [
              "CreatorManch on Skydive for Mac",
              "https://creatormanch.com/blog/what-is-openai-skydive-chatgpt-controls-your-mac-by-voice",
            ],
          ],
        },
        {
          q: "What happens to my screen and voice?",
          a: "OpenAI says it doesn’t save pictures or video of your screen, or sound from your microphone. If a safety check flags something, it may keep a transcript, a summary of your screen and a record of what Skydive did. On a Mac, you’ll be asked for Screen Recording and Accessibility access, plus the microphone if you use voice.",
          sources: [
            ["OpenAI, Meet Skydive", "https://openai.com/index/meet-skydive/"],
            [
              "BetaNews on Skydive permissions",
              "https://betanews.com/article/openai-skydive-chatgpt-mac-voice-control/",
            ],
          ],
        },
        {
          q: "How do I stop it or take back control?",
          a: "OpenAI says you can use the Stop button, or press Escape twice on a Mac. Moving your mouse can pause it, but some actions may carry on, and it can take the pointer back once you stop moving.",
          sources: [
            ["OpenAI, Meet Skydive", "https://openai.com/index/meet-skydive/"],
          ],
        },
      ],
    },
  },
  apps: {
    freefall: {
      slides: [
        {
          src: "/store-preview/guides/openai-skydive/freefall-sheet.webp",
          alt: "LibreOffice Calc showing the Harbor Bakery orders sheet with Friday Croissants at 24, after Freefall's first edit attempt on Linux",
          caption: "On Linux, Freefall refused to make the edit.",
          width: 1600,
          height: 1000,
        },
        {
          src: "/store-preview/guides/openai-skydive/freefall-config.webp",
          alt: "LibreOffice Calc sheet with a text window open on the Freefall local-model config used in our test, showing the local Ollama provider and no hosted services",
          width: 1600,
          height: 1000,
        },
      ],
      intro:
        "Freefall is a free app that works your screen for you. Bring whichever AI you like, including the ChatGPT plan you already have, through Codex.",
      review: {
        intro:
          "Freefall’s maker says it **starts acting while you are still talking**, judged step by step by a fast local decision model, so the big model only plans.",
        quotes: [
          {
            kind: "bad",
            text: "Speech recognition sometimes gets one word of a request wrong.",
            emphasis: "gets one word of a request wrong",
            source: "Freefall issue 3443",
            url: "https://github.com/walidboulanouar/freefall/issues/3443",
          },
        ],
        good: [
          "**It’s the closest to Skydive on a Mac.** We used it with Claude Sonnet 5, and it got most simple form tasks right.",
          "**You choose the AI.** Use OpenAI, Claude, Gemini or a model on your own computer.",
          "**You choose what it sees.** In Private mode, its maker says it only sees the app you pick and hides password fields.",
        ],
        bad: [
          "**It can save the same thing twice.** Check for repeated text before you submit a form.",
          "**On a Mac, you need Apple silicon.** macOS will block it the first time, so you’ll have to allow it in System Settings. The Windows and Linux versions are previews. The Linux one we tried took only typed requests, and don’t count on it to edit a spreadsheet.",
          "**The app is free, but the AI may not be.** With an API key, you pay for what you use, and that company receives pictures of your screen and your voice.",
        ],
        questions: [
          {
            q: "Do I need an API key for Freefall?",
            a: "Not to try it. The maker’s Demo model is scripted and offline, and a local model through Ollama needs no key. For real work you paste a key for the provider you pick, saved in your login Keychain, or use the ChatGPT-plan route through the Codex app you signed in with.",
            sources: [
              [
                "Freefall README",
                "https://github.com/walidboulanouar/freefall",
              ],
            ],
          },
          {
            q: "What leaves my computer in Freefall?",
            a: "The maker says your whole screen while it runs, or one app’s windows in Private mode, your voice while you hold the talk shortcut or while Live is on, and the text of the app you are using, sent to the providers you picked. The maker says there is no telemetry and timing logs stay on your machine.",
            sources: [
              [
                "Freefall README",
                "https://github.com/walidboulanouar/freefall",
              ],
            ],
          },
          {
            q: "Which computers does Freefall run on?",
            a: "The maker ships Mac (macOS 14 or later, Apple silicon only), and preview builds for Windows and Linux. Only download from the GitHub releases page, freefall.run or the maker’s installer in the README; the maker warns against look-alike sites using the Freefall name.",
            sources: [
              [
                "Freefall README",
                "https://github.com/walidboulanouar/freefall",
              ],
            ],
          },
        ],
      },
    },
    opensky: {
      slides: [
        {
          src: "/store-preview/guides/openai-skydive/opensky-sheet.webp",
          alt: "LibreOffice Calc with Opensky's Thinking bar at the top and the orders sheet unchanged, Friday Croissants still 24",
          caption:
            "On Linux, Opensky can sit on Thinking without changing anything.",
          width: 1600,
          height: 1000,
        },
        {
          src: "/store-preview/guides/openai-skydive/opensky-mac-demo.webp?v=1441ab2c50",
          alt: "In a separate Mac demo on a made-up Maple Bakery form, Opensky's built-in commands show Done while the delivery note reads Ring the bell and page events log save #1, with no AI model connected",
          caption: "Opensky can type and save a note on a Mac without any AI.",
          width: 860,
          height: 700,
        },
      ],
      intro:
        "Opensky is a free desktop assistant you can talk to. Use your ChatGPT account, your own API key or a model on your computer.",
      review: {
        intro:
          "Opensky’s maker says **voice works as soon as you install it on Mac and Windows**, with speech turned into text on your computer by default.",
        quotes: [
          {
            kind: "bad",
            text: "The Open Sky tutorial panel remains at the bottom of the screen and won’t close, no matter what I click.",
            emphasis: "won’t close, no matter what I click",
            source: "Opensky issue 902",
            url: "https://github.com/saadkamal/opensky/issues/902",
          },
        ],
        good: [
          "**It can work without an account or internet.** On Mac and Windows, its maker says you download a 1.9 GB model once and you’re set.",
          "**You know who’s listening.** Settings shows whether your voice stays on your computer before you say anything.",
          "**Some commands don’t need AI.** Its maker says you can open an app before you’ve set up a model.",
        ],
        bad: [
          "**Check the saved file before you trust an undo.** On Linux, Opensky changed the wrong cell in our spreadsheet, then said it had fixed it. The mistake was still there.",
          "**It depends a lot on the AI you pick.** Some can click the right thing and others can’t. Check that your work is saved, because Opensky can say it’s done when it isn’t.",
          "**Linux takes more work.** You set up the model and voice yourself.",
        ],
        questions: [
          {
            q: "Can Opensky run fully offline?",
            a: "Yes, in the maker’s private mode. On Mac or Windows you choose Keep it on this Mac or this PC in setup. Opensky downloads a 1.9 GB vision model once from Hugging Face and runs it with the included speech recognition, with no account, no API key and no charge after that.",
            sources: [
              [
                "Opensky local mode docs",
                "https://github.com/saadkamal/opensky/blob/main/docs/local.md",
              ],
            ],
          },
          {
            q: "Who receives my screenshots and voice in Opensky?",
            a: "It depends on the route you pick, and the maker tables it in SECURITY.md. Built-in commands stay local. With ChatGPT through Codex, prompts and selected screenshots go to ChatGPT, and microphone audio stays on your computer while on-device transcription is on. With an API key, the provider you chose receives your text and current screenshot. With the private local model, nothing leaves.",
            sources: [
              [
                "Opensky security and privacy",
                "https://github.com/saadkamal/opensky/blob/main/SECURITY.md",
              ],
            ],
          },
          {
            q: "Do I need an account or API key for Opensky?",
            a: "No. The maker offers three routes: sign in with ChatGPT, connect a local server such as Ollama, or choose Decide later in setup and use the built-in local commands. Voice is included on Mac and Windows; on Linux you add Whisper yourself.",
            sources: [
              ["Opensky README", "https://github.com/saadkamal/opensky"],
            ],
          },
        ],
      },
    },
    deskdive: {
      slides: [
        {
          src: "/store-preview/guides/openai-skydive/deskdive-sheet.webp",
          alt: "LibreOffice Calc with DeskDive's Ready and Stop bar and a label reading Friday croissants 24 over the sheet",
          caption: "Guide mode points at the cell and leaves it alone.",
          width: 1600,
          height: 1000,
        },
      ],
      intro:
        "DeskDive lets a coding agent you already use, like Claude Code or Codex, see and control your desktop.",
      review: {
        intro:
          "DeskDive’s maker sells **control staying with you**: moving your mouse or pressing a key pauses automation, and risky actions wait at a local Confirm dialog.",
        quotes: [
          {
            kind: "bad",
            text: "It doesn’t answer/click on Windows—meaning it doesn’t work.",
            emphasis: "meaning it doesn’t work",
            source: "DeskDive issue 365",
            url: "https://github.com/lymvista/DeskDive/issues/365",
          },
        ],
        good: [
          "**It works with the agent you have.** Its maker also lists OpenCode, Cursor, Antigravity and GitHub Copilot.",
          "**You can cap the bill at zero.** Its maker says you can block paid AI calls and use a model on your own computer.",
          "**It can point without touching.** Guide mode shows you where to click and leaves the clicking to you.",
        ],
        bad: [
          "**It isn’t ready to work on its own.** It can refuse to act on a Mac or get stuck on Linux, where Escape may not stop it. It may do better through a coding agent, but we haven’t tried that.",
          "**It’s made for developers.** You’ll edit settings before you can use it, and voice needs a separate service.",
        ],
        questions: [
          {
            q: "What do I still need besides DeskDive?",
            a: "An agent to drive it: one of the coding agents the maker lists (Claude Code, Codex, OpenCode, Cursor, Antigravity or GitHub Copilot CLI) connected over MCP, an installed agent CLI DeskDive launches, or a local Ollama model on loopback. Without one of those, DeskDive alone does not converse. For local voice input, connect a separate transcription service such as whisper.cpp.",
            sources: [
              ["DeskDive README", "https://github.com/lymvista/DeskDive"],
              [
                "DeskDive speech settings",
                "https://github.com/lymvista/DeskDive/blob/629a2292328dca6d7052e32d193662d581e40d87/docs/configuration.md#L402",
              ],
            ],
          },
          {
            q: "Can DeskDive run with no cloud and no key?",
            a: "The maker says yes: route the brain to a local Ollama server on 127.0.0.1 and set the session cost cap to block metered cloud calls. Self-check, doctor and the default steps run without a GPU or a paid API key.",
            sources: [
              ["DeskDive README", "https://github.com/lymvista/DeskDive"],
            ],
          },
          {
            q: "How do I stop DeskDive mid-task?",
            a: "The maker says moving your mouse or pressing a key pauses automation and releases held keys. High-risk actions pause at a local Confirm dialog that MCP tools cannot click or bypass.",
            sources: [
              ["DeskDive README", "https://github.com/lymvista/DeskDive"],
            ],
          },
        ],
      },
    },
    localdive: {
      slides: [
        {
          src: "/store-preview/guides/openai-skydive/localdive-sheet.webp",
          alt: "LibreOffice Calc with the unit price cell for Friday Croissants selected, while the quantity stays 24",
          caption: "LocalDive picked the price instead of the quantity.",
          width: 1600,
          height: 1000,
        },
      ],
      intro:
        "LocalDive is a free voice assistant that runs on your own computer with Ollama.",
      review: {
        intro:
          "You start it once and speak. LocalDive’s maker says it **keeps listening while it thinks, replies and works**, and speaking over it interrupts.",
        quotes: [
          {
            kind: "bad",
            text: "It clicks the right spot and prints done, but the page stays the same.",
            emphasis: "prints done, but the page stays the same",
            source: "LocalDive issue 444",
            url: "https://github.com/EschatiaLabs/localdive/issues/444",
          },
        ],
        good: [
          "**Nothing has to leave your computer.** Keep it on local models and your voice, screen and requests stay there. There’s no account.",
          "**It picks a model that fits your computer.** You approve the download first.",
          "**You can interrupt it.** Its maker says you can say “stop”, or change your mind halfway through.",
        ],
        bad: [
          "**It isn’t ready to rely on.** It often clicks the wrong thing, even when you type what you want. One user says it prints “done” when nothing has changed.",
          "**It can mishear you, too.**",
          "**There’s some setup.** Install Ollama first. On Linux, it doesn’t support Wayland yet.",
        ],
        questions: [
          {
            q: "What does LocalDive need on my machine?",
            a: "Ollama 0.12.11 or newer, then `localdive setup` checks your hardware, picks a profile and downloads its models after you approve. Profiles run from a CPU with 8 GB RAM (tiny) to 24 GB GPU or Apple Silicon with 32 GB RAM (max). LM Studio and MLX variants exist for Apple silicon.",
            sources: [
              ["LocalDive README", "https://github.com/EschatiaLabs/localdive"],
            ],
          },
          {
            q: "Does anything leave my computer?",
            a: "With local endpoints, the maker says screenshots, audio and model prompts stay on your computer, microphone audio is processed by the local speech model, and there is no telemetry or account. Installers and first model downloads use the network. If you connect a hosted MCP client or a remote model endpoint, that client has its own data path.",
            sources: [
              ["LocalDive README", "https://github.com/EschatiaLabs/localdive"],
            ],
          },
          {
            q: "Can I interrupt or correct LocalDive while it works?",
            a: "Yes, by speaking. The maker says it keeps listening while it works, speaking while it talks or works stops it, “stop” cancels a task, and a new instruction during a task drops the old one and becomes the context.",
            sources: [
              ["LocalDive README", "https://github.com/EschatiaLabs/localdive"],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "freefall",
      name: "Freefall",
      icon: "freefall.svg",
      href: "https://github.com/walidboulanouar/freefall",
      action: "Visit Freefall",
      ungraded: true,
    },
    {
      id: "opensky",
      name: "Opensky",
      icon: "opensky.png",
      href: "https://github.com/saadkamal/opensky",
      action: "Visit Opensky",
      ungraded: true,
    },
    {
      id: "deskdive",
      name: "DeskDive",
      icon: "deskdive.png",
      href: "https://github.com/lymvista/DeskDive",
      action: "Visit DeskDive",
      ungraded: true,
    },
    {
      id: "localdive",
      name: "LocalDive",
      icon: "localdive.png",
      href: "https://github.com/EschatiaLabs/localdive",
      action: "Visit LocalDive",
      ungraded: true,
    },
  ],
};
