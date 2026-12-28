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
  lead: "One free assistant said it had updated our spreadsheet. **The saved file told a different story.** Which edits can you trust?",
  quickTake:
    "On a Mac, **Freefall** came closest to **Skydive**. For offline spreadsheet edits on Linux, we wouldn’t trust any of the four alternatives yet.",
  overview:
    "Skydive is OpenAI’s voice and screen layer in the ChatGPT desktop app. You talk or type, and it clicks, types and moves between apps while you watch, with drawings and notes overlaid on your screen. **On a Mac, Skydive completed all nine attempts on a bakery order form on December 27, 2026. Freefall finished 8 of 9, Opensky 6, LocalDive 3 and DeskDive 0.** We asked each to select an order, tick a box and save a delivery note three times each. We counted a task only if the app did exactly what we asked and the saved note survived a reload.\n\n**In our Dec 26, 2026 tests on rented Linux machines with local models, none of the four free options below changed the requested cell correctly in a made-up spreadsheet.** DeskDive’s one visible success was a highlight on the cell, which is guidance, not an edit.\n\nOpenAI limits it by plan and by week: about 5 hours a week on Pro 100, 10 on Pro 200 and 25 on Pro 500 at Default speed, drawn from the same pool as ChatGPT and Codex. **If that pool is the problem, the answer is how each free option spends your own model time, not a longer allowance.**",
  original: {
    intro:
      "Skydive is ChatGPT’s computer-use mode for Mac and Windows. You describe a task by voice or text and watch it happen on your screen. The January 4, 2027 shutdown affects agents on skydive.com, a separate product from OpenAI’s Skydive.",
    review: {
      intro:
        "OpenAI says Skydive **starts the first step while you are still talking**, and you can change direction mid-task by voice, text or mouse.",
      good: [
        "**OpenAI says it never saves your screen or microphone audio.** Images, video and mic audio are not retained; OpenAI may keep a transcript, a text summary of the screen and a record of its actions if a safety check flags a concern.",
        "**OpenAI says your mouse always wins.** OpenAI says moving the mouse takes control back at any time, and it pauses for your review before actions like sending a message or permanently deleting files.",
        "**OpenAI’s own speed test is quick.** OpenAI measured 17 times faster responses at Default and 26 times at Fastest than its existing computer use, and about 2 minutes per desktop task against 11 minutes before.",
      ],
      bad: [
        "**It needs a high ChatGPT plan.** At launch it is for Pro users outside the EEA, UK and Switzerland and Business Premium users globally, and the hours above come out of your ChatGPT and Codex allowance. OpenAI’s pricing page lists Pro from US$100 a month, in three tiers at US$100, US$200 and US$500 (checked Dec 26, 2026).",
        "**Fastest burns the week fast.** Pro 500 gets about 2.7 hours a week at Fastest speed, against 25 at Default.",
        "**Recent systems only.** CreatorManch’s December 2026 write-up says the Mac version needs macOS 26 or later. OpenAI’s announcement lists Mac and Windows, with Windows added on Dec 18, 2026, and no Linux version.",
      ],
      questions: [
        {
          q: "Who can use Skydive, and what does it cost?",
          a: "OpenAI rolled it out to Pro users outside the EEA, UK and Switzerland and to Business Premium users globally. Skydive has no separate price: it draws from your ChatGPT and Codex usage limits, about 5 hours a week on Pro 100, 10 on Pro 200, and 25 on Pro 500 at Default speed. OpenAI’s pricing page lists the three Pro tiers at US$100, US$200 and US$500 a month (checked Dec 26, 2026). Toolfolio reported a one-hour-a-week Plus trial until Jan 2, 2027. CreatorManch says the Mac version needs macOS 26 or later.",
          sources: [
            ["OpenAI, Meet Skydive", "https://openai.com/index/meet-skydive/"],
            [
              "OpenAI pricing",
              "https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers",
            ],
            [
              "Toolfolio on Skydive pricing",
              "https://toolfolio.com/articles/what-is-openai-skydive-how-chatgpts-desktop-computer-use-agent-works-on-mac-and-windows-pricing-holiday-promo-and-skydive-vs-claude",
            ],
            [
              "CreatorManch on Skydive for Mac",
              "https://creatormanch.com/blog/what-is-openai-skydive-chatgpt-controls-your-mac-by-voice",
            ],
          ],
        },
        {
          q: "What happens to my screen and voice?",
          a: "OpenAI says it does not save images or video of your screen or audio from your microphone during use, for any reason. It may retain a transcript of what was prompted or said, a text summary of what was on screen, and a record of Skydive’s actions if its safety checks flag a concern. Setup on a Mac asks for Screen Recording and Accessibility, plus the microphone if you use voice.",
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
          a: "OpenAI says you can stop with the on-screen stop button, the Escape key twice, or the same shortcut that starts it. Moving your mouse takes control at any time, because Skydive prioritizes your input over its own.",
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
          caption:
            "Freefall ran headless for this test, so its window is not shown. The value stayed 24.",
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
        "Freefall is a free, open-source screen agent for Mac, Windows and Linux, with voice control that the maker describes for Mac. Our Linux build had no voice input. You bring the model: OpenAI, Anthropic, Gemini, OpenRouter, a local model, or your ChatGPT plan through the Codex app you already signed in with.",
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
          "**It nearly matched Skydive on a Mac.** Using Claude Sonnet 5, it missed only one of nine tries on our order form.",
          "**Freefall works with many models.** The maker lists OpenAI, Anthropic, Gemini, OpenRouter and local servers including Ollama, LM Studio and vLLM, plus a ChatGPT-plan route with no API key.",
          "**You can try it with no key and no network.** The maker’s Demo mode is scripted, runs offline and never clicks; it runs in dry-run and Guide modes only.",
          "**Private mode narrows the capture.** The maker says only the app you pick is captured and read, anything outside its windows is masked, and password field values are never read in either mode. There is no telemetry.",
          "**On Linux, the consent screen works as the maker describes.** In our Dec 26, 2026 test on a rented Linux machine, Freefall named the hosted service it would send to and sent nothing when we refused. With a local model it reported that nothing leaves the computer, and our network check agreed. Voice was not tested there: the Linux client has no voice input.",
        ],
        bad: [
          "**Mac means Apple silicon.** The maker says macOS 14 or later on Apple silicon, and Intel Macs are not supported. Windows and Linux builds are previews, and the Windows installer is not signed yet.",
          "**Real work needs a model you pay for or run yourself.** Apart from Demo and a local model, you paste an API key for the provider you choose, and your screen frames and held-shortcut voice go to that provider.",
          "**Permissions attach to Freefall itself.** The maker warns that permissions granted to Terminal or your editor do nothing for the app, and rebuilds can silently break them.",
          "**On Linux, our local-model edit never landed.** Typed into LibreOffice Calc with a local vision model on Dec 26, 2026, Freefall refused its first command because Linux background mode acts on elements only and offers no drive mode, so Friday croissants stayed 24. It also read back 18 (muffins) when asked for Friday croissants, and synthetic mouse moves and Escape keys did not stop its run, although a stop signal did. That is the Linux preview build with a local model, typed by command line, not the Mac app with a hosted model. On a graphics card the model’s first command was refused the same way every time, which says little about Freefall on a Mac.",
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
            "Opensky showed Thinking during our first Linux test. No cell changed in that run.",
          width: 1600,
          height: 1000,
        },
        {
          src: "/store-preview/guides/openai-skydive/opensky-mac-demo.webp?v=1441ab2c50",
          alt: "In a separate Mac demo on a made-up Maple Bakery form, Opensky's built-in commands show Done while the delivery note reads Ring the bell and page events log save #1, with no AI model connected",
          caption:
            "In a separate Mac demo, Opensky’s built-in commands typed ‘Ring the bell’ and pressed Enter. The note survived a reload. No AI model ran.",
          width: 860,
          height: 700,
        },
      ],
      intro:
        "Opensky is a free, open-source desktop agent for Mac, Windows and Linux. You can sign in with ChatGPT, use your own API key, or keep everything on your computer, with its built-in model on Mac and Windows or a local server you set up.",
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
          "**A private mode with no account and no key, on Mac and Windows.** The maker says setup downloads a vision model once (1.9 GB), then works with the internet disconnected. Nothing else to install. On Linux the app does not offer that download and sends you to a local server instead.",
          "**You choose who hears you.** Settings shows who receives your voice before you speak: on-device transcription by default on Mac and Windows, or a live conversation with the AI you chose.",
          "**Some commands need no AI at all.** The maker lists built-in commands such as label and open that run on your computer, and they work before any model is set up. We saw the label command work offline on Linux on Dec 26, 2026.",
        ],
        bad: [
          "**Local means a big download and slower answers.** The 1.9 GB model is a one-time download from Hugging Face, and the maker says the private AI on Windows runs on the processor, so it needs more time than on a Mac.",
          "**Linux voice is a setup job.** On Linux you add Whisper yourself or let a speech-aware AI hear you, and desktop tools differ by Linux setup (X11, GNOME Wayland, Hyprland and others).",
          "**Updates are large.** The maker says Opensky downloads new versions of about 130 to 190 MB in the background once a day and installs them when you quit.",
          "**On Linux, every model-driven step failed in our first test.** With Opensky’s suggested local Qwen3-VL 2B model and Whisper voice on Dec 26, 2026, Opensky heard the spoken lines and showed Thinking, but its model replies either broke the local server call or came back unusable, and no spreadsheet cell ever changed. The built-in label command above did work. In a second round on a graphics card with its suggested model, Opensky read Friday’s quantity back correctly by voice and Escape stopped a run (moving the mouse did not), but it clicked wrong cells, typed into Monday muffins instead (1830 ended up saved there), and when later asked to undo it falsely claimed two changes were completed that were not in the saved sheet. We tested Opensky separately on a Mac with hosted models. It finished 6 of 9 attempts with GPT-6.1 Terra and 0 of 9 with Claude Sonnet 5.",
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
          caption:
            "Highlight only: DeskDive labelled the cell without clicking or changing it.",
          width: 1600,
          height: 1000,
        },
      ],
      intro:
        "DeskDive is a free, open-source desktop-control tool for Linux, Mac and Windows. It gives a coding agent you already use, or a local Ollama model, eyes and hands on your desktop over MCP. For voice input, you need to connect a speech service.",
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
          "**It plugs into agents you may already have.** The maker lists Claude Code, Codex, OpenCode, Cursor, Antigravity and GitHub Copilot CLI over MCP, or a local Ollama brain on your own computer.",
          "**Cloud spending can be capped to zero.** The maker’s docs describe blocking metered cloud calls entirely and keeping the decision steps local, so a local run sends nothing off the machine on loopback.",
          "**Guide mode only points.** The maker says Guide mode highlights targets on screen without clicking unless you switch modes, and the floating HUD is hidden from screenshots. We saw the highlight half work on Linux on Dec 26, 2026: DeskDive labelled the Friday croissants cell on screen with no click and no cell change.",
        ],
        bad: [
          "**Voice takes extra setup.** You can run a speech service such as whisper.cpp on your computer without a cloud key, or connect a cloud provider.",
          "**It is a developer tool.** Setup means registering DeskDive with an agent CLI or wiring MCP by config, not opening an app and talking.",
          "**On our local Linux test, no edit ever happened.** With DeskDive’s local Ollama brain on Dec 26, 2026, no model turn completed on that machine in that first round, so every typed step stopped before acting and the sheet never changed. On a graphics card the model calls completed, but still produced no answer and no edit, the screen stayed on Running, and Escape did not stop the run. We didn’t test voice, cloud providers or signed-in coding agents.",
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
          caption:
            "LocalDive ran from a terminal here, so its window is not shown. It selected the price cell, not the quantity.",
          width: 1600,
          height: 1000,
        },
      ],
      intro:
        "LocalDive is a free, open-source voice assistant for Mac, Windows and Linux that listens, answers, points and clicks with models that run on your own machine through Ollama.",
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
          "**Local by design.** With local endpoints, screenshots, audio and prompts stay on your computer. The maker says there is no telemetry and no account.",
          "**Built to be interrupted and corrected.** Say “stop” to cancel a task, or give a new instruction during a task and it drops the old one. You can also type instead of speaking.",
          "**Profiles match your machine.** Setup checks your hardware and downloads a model profile after you approve: tiny for a CPU with 8 GB RAM, balanced at 16 GB, max for larger machines, with LM Studio and MLX variants on Apple silicon.",
        ],
        bad: [
          "**You install and feed Ollama first.** Setup needs Ollama 0.12.11 or newer, then downloads the profile’s models. First-time model downloads need the network.",
          "**Linux is X11 only in this release.** The maker says Wayland has input and capture limits, so Linux runs need an X11 session.",
          "**Local models are the ceiling.** Action choices come from the local decision model in your profile, so results depend on the hardware profile you pick. On Dec 26, 2026, typed requests on one made-up spreadsheet on Linux (X11) completed 0 of 6 steps with both the smallest (tiny) profile and the balanced profile the maker recommends, run on an NVIDIA L4 card. It clicked a unit-price cell instead of the quantity, and the saved sheet did not change even on a retry. We could not demonstrate interrupting it, handing control back or undo in those runs, which is not the same as those features missing. Voice was tested afterwards on the graphics-card machine: its speech pipeline ran offline, but it misheard both spoken requests and asked a clarifying question instead of acting, so neither spoken step passed either.",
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
