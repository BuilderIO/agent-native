import type { GuideData } from "./types";

// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
const skydive = "https://openai.com/index/meet-skydive/";
export const openaiSkydive: GuideData = {
  slug: "openai-skydive",
  grid: {
    apps: ["Skydive", "Freefall", "Opensky", "DeskDive", "LocalDive"],
    rows: [
      {
        id: "voice-and-text-control",
        name: "Voice input (speech to text)",
        values: ["verified", "partial", "verified", "partial", "partial"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive/blob/629a2292328dca6d7052e32d193662d581e40d87/docs/configuration.md#L402",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "Opensky understood what we said. LocalDive misheard us. DeskDive needs a separate speech service, and the Linux preview of Freefall we tried took only typed requests. We haven’t tried talking to Skydive.",
        tested: [2, 4],
      },
      {
        id: "starts-while-talking",
        name: "Starts the first step while you still talk",
        values: ["verified", "partial", "missing", "missing", "missing"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall/blob/23c2f77a6c980ef8a0a006e224c8325723bce5bb/src/freefall/cli.py#L1155",
          "https://github.com/saadkamal/opensky/blob/1b636fa00452f1afd73c7362b0e013066e1661f8/app/speech.js",
          "https://github.com/lymvista/DeskDive/blob/629a2292328dca6d7052e32d193662d581e40d87/src/control/owner/dialogue/turn.rs#L1525",
          "https://github.com/EschatiaLabs/localdive/blob/cbc2d696a7ad99f3d3e57b7aecab61d6def90f85/src/localdive/session/duplex.py#L494",
        ],
        note: "OpenAI says Skydive often starts before you finish speaking, and Freefall’s command-line tool can too. The others wait until you’re done. We haven’t tried this ourselves.",
      },
      {
        id: "spreadsheet-edit",
        name: "Edits a spreadsheet offline on Linux",
        values: ["unknown", "missing", "missing", "missing", "missing"],
        reasons: ["No Linux version listed"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "None of the four got the edit right. Opensky changed the wrong cell, then said it had fixed it. LocalDive picked the wrong cell and changed nothing. Freefall refused to make the edit. DeskDive only pointed at the cell.",
        tested: [1, 2, 3, 4],
      },
      {
        id: "stop-and-correct",
        name: "Stop or correct it mid-task",
        values: ["verified", "partial", "partial", "partial", "partial"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive/blob/629a2292328dca6d7052e32d193662d581e40d87/docs/configuration.md#L433",
          "https://github.com/EschatiaLabs/localdive/blob/cbc2d696a7ad99f3d3e57b7aecab61d6def90f85/docs/safety.md#L84",
        ],
        note: "OpenAI says you can stop Skydive with the Stop button, or by pressing Escape twice on a Mac. Moving the mouse can pause it, but some actions may carry on. We haven’t tried those. Escape stops Opensky, but moving the mouse may not. On Linux, neither one stopped Freefall or LocalDive for us, and Escape didn’t stop DeskDive.",
        tested: [1, 2, 4],
      },
      {
        id: "offline-local",
        name: "Works fully on your own computer",
        values: ["missing", "verified", "partial", "partial", "verified"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "Skydive uses OpenAI’s models. Freefall, DeskDive and LocalDive can use one on your computer, and so can Opensky. On Linux, none of them got a spreadsheet edit right that way.",
        tested: [1, 2, 3, 4],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified", "verified", "verified", "verified"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "OpenAI lists Skydive for Mac and Windows only. Freefall’s Linux version is a preview, and LocalDive doesn’t support Wayland yet.",
        tested: [1, 2, 3, 4],
      },
      {
        id: "free-to-try",
        name: "Free to try without a paid plan",
        values: ["missing", "verified", "verified", "verified", "verified"],
        sources: [
          "https://chatgpt.com/pricing",
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "Skydive needs ChatGPT Pro, from $100 a month, or Business Premium. The others are free, apart from any AI you choose to pay for.",
      },
    ],
  },
  gridIntro:
    "The free apps don’t have grades yet. Open a feature to see what we tried and what we took from the maker.",
  feedback: [
    {
      name: "Skydive",
      love: "**You can talk, watch and correct it as it goes.** Use the Stop button when you want it to end.",
      miss: "**It costs a lot, and the hours are limited.** ChatGPT and Codex use up the same allowance.",
      takeaway:
        "Stay with Skydive if you already pay for Pro and use it to fill in forms.",
      quotes: [],
    },
    {
      name: "Freefall",
      love: "**It asks before sharing your screen.** Freefall names each company that would receive it and sends nothing until you agree. It remembers your answer.",
      miss: "**The Linux version isn’t ready.** The preview we tried took only typed requests, and it refused to edit our spreadsheet.",
      takeaway: "Try Freefall first if you have an Apple silicon Mac.",
      quotes: [],
    },
    {
      name: "Opensky",
      love: "**Some commands work without AI.** You can use them before you set up a model.",
      miss: "**It can say it’s done when it isn’t.** Check the saved file.",
      takeaway:
        "Try Opensky if you want to talk to your computer without an account, and check its work.",
      quotes: [],
    },
    {
      name: "DeskDive",
      love: "**Guide mode points without clicking.**",
      miss: "**It isn’t ready to work on its own.** It can refuse to act or get stuck.",
      takeaway:
        "Try DeskDive if you already use a coding agent and don’t mind editing settings.",
      quotes: [],
    },
    {
      name: "LocalDive",
      love: "**Your voice and screen can stay on your computer.** There’s no account.",
      miss: "**It often clicks the wrong thing.**",
      takeaway: "Wait on LocalDive if you need it to get things right.",
      quotes: [],
    },
  ],
  questions: [
    [
      "Who can use Skydive, and what does it cost?",
      "**ChatGPT Pro and Business Premium subscribers.** Pro starts at $100 a month and doesn’t include Skydive in the EEA, UK or Switzerland. Business Premium does. ChatGPT and Codex use up the same allowance, so the more you use them, the fewer hours you get.",
      "OpenAI pricing",
      "https://chatgpt.com/pricing",
    ],
    [
      "How close do the free apps get?",
      "**On a Mac, Freefall gets close.** It can handle a simple form, but read it over before you submit, because it can save the same thing twice. Opensky depends on the AI you pick. LocalDive and DeskDive aren’t ready to rely on.",
      "All attempts and repeat checks",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/skydive-bakery/README.md",
    ],
    [
      "What happens to my screen and voice with Skydive?",
      "**OpenAI says it doesn’t save pictures, video or sound.** If a safety check flags something, it may keep a transcript, a summary of your screen and a record of what Skydive did.",
      "OpenAI, Meet Skydive",
      "https://openai.com/index/meet-skydive/",
    ],
    [
      "Can I use the free options without an account or a paid key?",
      "**Yes, with a model on your own computer.** Don’t count on that for spreadsheets yet.",
      "Freefall on GitHub",
      "https://github.com/walidboulanouar/freefall",
    ],
    [
      "Which computers do they run on?",
      "**The free ones run on Mac, Windows and Linux.** On a Mac, Freefall needs Apple silicon. Its Windows and Linux versions are previews, and LocalDive doesn’t support Wayland on Linux. Skydive is only for Mac and Windows. We haven’t tried any of them on Windows.",
      "DeskDive on GitHub",
      "https://github.com/lymvista/DeskDive",
    ],
  ],
  takeaway:
    "**Keep Skydive** if you use it to fill in forms and already pay for Pro. It’s the one we’d trust most.\n\n**Try Freefall** if you have an Apple silicon Mac and don’t want to spend $100 a month. Read over what it typed before you submit anything.\n\nWhichever you choose, don’t take its word for it. Open the file it says it changed, and check the cells around the edit too.",
  method:
    "On December 27, 2026, we reset the same bakery form before each attempt and tried each of three tasks three times. We checked the actions the page received and reloaded it to verify saves. Skydive ran on an M5 Mac and the other apps on M4 Macs. Where we tried two setups, we show the higher count. We kept repeats on other Macs separate. Skydive finished 9 of 9, Freefall 8, Opensky 6, LocalDive 3 and DeskDive 0.\n\nWe typed our requests to Skydive at Default speed in the GPT-6 model family. From Send to the finished action, the median was 0.85 seconds to select the order, 0.77 to tick the box and 1.69 to type and save the note. Because the Macs differed, we don’t grade speed.\n\nFreefall used Claude Sonnet 5 in Safari. On one try it saved the note twice, and in a separate check it left the text repeated. Opensky scored 6 of 9 with GPT-6.1 Terra and 0 with Sonnet 5, which selected Tuesday Muffins instead of Wednesday Muffins all three times. LocalDive scored 3 of 9 with Sonnet 5 choosing actions and Deixis-4B locating targets, and 0 with Sonnet 5 alone. DeskDive 0.5.2 scored 0 of 9 with Sonnet 5 through OpenRouter and 0 of 9 with GPT-5. It reported refusing three consecutive batches of actions each time. One extra Sonnet 5 check with its documented OpenRouter-compatible setting produced the same refusal. We couldn’t establish why and didn’t try another provider.\n\nOn Dec 26, 2026 we tested each free option on a rented Linux machine (some steps were retried after a failure, and the records note each try) with the same made-up Harbor Bakery spreadsheet in LibreOffice Calc, in its key-free local route: Freefall typed with a local vision model, Opensky with its suggested local model and synthetic voice file, DeskDive with a local Ollama brain and typed prompts, and LocalDive typed first with its smallest (tiny) profile and then with its recommended balanced profile on an NVIDIA L4 card (0 of 6 steps both times; wrong unit-price cell clicked, saved sheet unchanged even on a retry). All runs used Linux x86_64 builds: Freefall 0.3.2 (Freefall-linux-x86_64.AppImage), Opensky 0.9.18 (Opensky-0.9.18-linux-x64.AppImage, the maker's official Linux AppImage), DeskDive 0.5.2 (deskdive-x86_64-unknown-linux-gnu.tar.gz), and LocalDive 0.3.0 (localdive-0.3.0-py3-none-any.whl, tiny then balanced profiles). The acting steps ran with the internet off, failed steps stopped and were recorded, and no account, paid key or real microphone was used. We didn’t run Skydive in the Linux spreadsheet test. Its feature descriptions come from OpenAI’s announcement and pricing page, read Dec 26, 2026. In that round, Freefall read back the muffins when asked for croissants, and only a stop signal ended its run. The first round used small local models with no graphics card, which limits what it proves about hosted models or Mac and Windows. LocalDive’s interrupt, handback and undo steps could not be demonstrated in either round. A second round ran on a rented Linux machine with an NVIDIA L4 graphics card and each app’s suggested or recommended local model, with accessibility turned on: Opensky’s synthetic voice read-back was correct and Escape stopped it (the mouse did not), but it clicked wrong cells, typed into Monday muffins instead (1830 ended up saved there), and when later asked to undo it falsely claimed two changes were completed that were not in the saved sheet; DeskDive’s completed model calls produced no answer and no edit, and Escape did not stop it; Freefall’s model was refused in Linux background mode at its first command every time, which says little about Freefall on a Mac; LocalDive’s balanced profile still picked unit-price cells, and its spoken requests were misheard and answered with a clarifying question instead of action. The Linux results cover one spreadsheet and local models. The Mac test used a different task. We didn’t test Windows.",
  links: [
    { label: "OpenAI announcement", href: skydive },
    { label: "ChatGPT pricing", href: "https://chatgpt.com/pricing" },
    {
      label: "Freefall on GitHub",
      href: "https://github.com/walidboulanouar/freefall",
    },
    {
      label: "Opensky on GitHub",
      href: "https://github.com/saadkamal/opensky",
    },
    {
      label: "DeskDive on GitHub",
      href: "https://github.com/lymvista/DeskDive",
    },
    {
      label: "LocalDive on GitHub",
      href: "https://github.com/EschatiaLabs/localdive",
    },
  ],
};
