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
        note: "OpenAI describes voice input on Mac and Windows. We used typed requests in Skydive and didn’t test voice input. DeskDive needs a separate speech service, which can run locally. We typed in DeskDive and in Freefall, whose Linux build had no voice input. Opensky read Friday’s quantity back correctly on a graphics card. LocalDive ran offline but misheard both requests and asked a question instead of acting.",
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
        note: "OpenAI says Skydive often starts before you finish speaking. We didn’t test that timing. Freefall’s command-line tool can start from a partial transcript. DeskDive and LocalDive wait for the final transcript to start a task. Opensky’s code shows your words while you talk but sends the request only after you pause. Our Linux tests used typed requests or prerecorded sentences, so they couldn’t show this.",
      },
      {
        id: "spreadsheet-edit",
        name: "Changed the cell in our Linux test",
        values: ["unknown", "missing", "missing", "missing", "missing"],
        reasons: ["No Linux version listed"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "We asked each free app on Linux, with a local model, to change one number in a made-up spreadsheet, and none changed the requested cell correctly. Opensky changed the wrong cell and later claimed success for changes that were not in the saved sheet. LocalDive completed 0 of 6 typed steps with both its tiny and balanced models. Freefall would not edit in Linux background mode, and DeskDive never edited a cell; its one visible success was highlighting the cell.",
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
        note: "OpenAI lists a stop button, two presses of Escape, the start shortcut or moving the mouse. We didn’t test those stop controls in Skydive. DeskDive documents a spoken stop command and LocalDive lists a Stop button, but we couldn’t demonstrate a stop in either on Linux. Escape stopped Opensky. A stop signal stopped Freefall once. Mouse movement didn’t stop Opensky, Freefall or LocalDive, and Escape didn’t stop Freefall or LocalDive.",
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
        note: "Skydive runs inside ChatGPT, so its models are OpenAI’s. Freefall’s local route stayed on loopback in our test. Opensky’s built-in commands ran offline, but its model steps failed. DeskDive’s local brain stayed on loopback without finishing a turn. LocalDive’s tiny and balanced profiles decided locally and picked wrong cells.",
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
        note: "OpenAI launched Skydive for Mac, then Windows on Dec 18, 2026, with no Linux version listed. All four free options ran on Linux in our tests (Freefall’s Linux build is a preview, and LocalDive needs X11).",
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
        note: "Skydive needs ChatGPT Pro (from US$100 a month, checked Dec 26, 2026) or Business Premium. The four here are free apart from any model or API costs you choose; our tests used no-key local routes.",
      },
    ],
  },
  gridIntro:
    "Freefall, Opensky, DeskDive and LocalDive are covered on this page without grades. Their columns show what our Linux tests and their makers’ docs support, not a ranking. On a Mac order form, Freefall finished 8 of 9 attempts. DeskDive’s highlight is guidance, not an edit.",
  feedback: [
    {
      name: "Skydive",
      love: "**Talk, watch, correct as it goes.** OpenAI describes voice and text control with on-screen drawings, and taking back control with the mouse at any time.",
      miss: "**Plan-gated with weekly hours.** It needs ChatGPT Pro or Business Premium, and the hours come out of your ChatGPT and Codex allowance.",
      takeaway:
        "Stay with Skydive if you already pay for Pro and want voice control on Mac or Windows, and accept the weekly limits.",
      quotes: [],
    },
    {
      name: "Freefall",
      love: "**Consent names the service before anything is sent.** In our Linux test Freefall named the hosted service it would send to, sent nothing when we refused, and its local route stayed on loopback.",
      miss: "**Its Linux edit was refused, and its read-back was wrong.** Background mode acts on elements only there, Friday croissants stayed 24, and in the first round it read back 18 (muffins) when asked for croissants.",
      takeaway:
        "Choose Freefall if you want many model choices with a plain consent screen, though our Linux local-model edit was refused in background mode.",
      quotes: [],
    },
    {
      name: "Opensky",
      love: "**Built-in commands work with no model at all.** The label command ran offline in our Linux test, and Whisper transcribed our synthetic voice file.",
      miss: "**In the first round, its suggested local model failed every model step.** Qwen3-VL 2B replies broke the local call or came back unusable, and no spreadsheet cell changed. On a graphics card it went further by voice, but still landed no correct edit.",
      takeaway:
        "Choose Opensky if you want built-in voice commands on Mac or Windows, or a local route you set up yourself, and you accept update downloads of about 130 to 190 MB.",
      quotes: [],
    },
    {
      name: "DeskDive",
      love: "**Guide mode points without clicking.** DeskDive labelled our Friday croissants cell on screen through local MCP, with no click and no change.",
      miss: "**In the first round, the local brain never finished a turn.** Every typed step stopped before acting on that machine. On a graphics card its calls finished, but still produced no answer and no edit.",
      takeaway:
        "Choose DeskDive if you already drive a coding agent and want governed desktop hands, though our local Ollama run produced highlights only and no edit.",
      quotes: [],
    },
    {
      name: "LocalDive",
      love: "**Everything decided locally in both profiles we ran.** Typed requests were grounded and decided on the rented machine, with no account and no telemetry.",
      miss: "**Wrong cells, reported done.** It selected unit-price cells instead of the quantity and claimed work finished with no value changed.",
      takeaway:
        "LocalDive keeps voice and decisions fully local, though both profiles we ran clicked wrong cells and changed nothing.",
      quotes: [],
    },
  ],
  questions: [
    [
      "Who can use Skydive, and what does it cost?",
      "**Pro and Business Premium users.** OpenAI launched it for Pro users outside the EEA, UK and Switzerland and Business Premium users globally, drawing on ChatGPT and Codex limits: about 5 hours a week on Pro 100, 10 on Pro 200, and 25 on Pro 500 at Default speed. OpenAI’s pricing page lists the tiers at US$100, US$200 and US$500 a month, checked Dec 26, 2026.",
      "OpenAI pricing",
      "https://chatgpt.com/pricing",
    ],
    [
      "Did we test Skydive itself?",
      "**Yes. Skydive finished all nine attempts on a Mac.** We used Default speed in the GPT-6 model family. From Send to the requested action, the median was 0.85 seconds to select Wednesday Muffins, 0.77 to tick Gift wrap and 1.69 to type “Ring the bell” and save it. Each saved note survived a reload. Freefall used Claude Sonnet 5 in Safari. Where we tried two setups of an app, we count the better one. We used different Macs for the other apps, so we compare completed attempts without awarding speed grades.",
      "All attempts and repeat checks",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/skydive-bakery/README.md",
    ],
    [
      "What happens to my screen and voice with Skydive?",
      "**OpenAI says screen images, video and mic audio are not saved.** It may keep a transcript, a text summary of the screen and a record of its actions if a safety check flags a concern.",
      "OpenAI, Meet Skydive",
      "https://openai.com/index/meet-skydive/",
    ],
    [
      "Can I use the free options without an account or a paid key?",
      "**Yes, on the local route we tested.** None of the four needed an account, a paid key or a real microphone in our Dec 26, 2026 Linux tests; you bring your own local model, and its time and quality decide what happens next.",
      "Freefall on GitHub",
      "https://github.com/walidboulanouar/freefall",
    ],
    [
      "Which computers do they run on?",
      "**All four free options list Mac, Windows and Linux builds**, and we tested on Mac and Linux (and Freefall’s Windows and Linux builds are previews, while LocalDive needs X11 on Linux). OpenAI lists Skydive for Mac and Windows with no Linux version.",
      "DeskDive on GitHub",
      "https://github.com/lymvista/DeskDive",
    ],
  ],
  takeaway:
    "**Keep Skydive if you rely on it to fill in forms.** On a Mac, it completed all 9 attempts on our bakery order form. Freefall finished 8 of 9, Opensky 6, LocalDive 3 and DeskDive 0. If you’re switching, try Freefall with Claude Sonnet 5 first. Check each save. It entered the right delivery note twice on one try. In a separate Linux spreadsheet test with local models, none of the four alternatives made the requested edit correctly. Opensky selected the order and ticked the box with GPT-6.1 Terra, but it said it was done without saving the note. LocalDive only managed the checkbox. DeskDive refused the actions in our setup. Another provider might work.",
  method:
    "On December 27, 2026, we reset the same bakery form before each attempt and tried each of three tasks three times. We checked the actions the page received and reloaded it to verify saves. Skydive ran on an M5 Mac and the other apps on M4 Macs. Where we tried two setups, we show the higher count. We kept repeats on other Macs separate.\n\nFreefall used Claude Sonnet 5 in Safari. Opensky scored 6 of 9 with GPT-6.1 Terra and 0 with Sonnet 5, which selected Tuesday Muffins instead of Wednesday Muffins all three times. LocalDive scored 3 of 9 with Sonnet 5 choosing actions and Deixis-4B locating targets, and 0 with Sonnet 5 alone. DeskDive 0.5.2 scored 0 of 9 with Sonnet 5 through OpenRouter and 0 of 9 with GPT-5. It reported refusing three consecutive batches of actions each time. One extra Sonnet 5 check with its documented OpenRouter-compatible setting produced the same refusal. We couldn’t establish why and didn’t try another provider.\n\nOn Dec 26, 2026 we tested each free option on a rented Linux machine (some steps were retried after a failure, and the records note each try) with the same made-up Harbor Bakery spreadsheet in LibreOffice Calc, in its key-free local route: Freefall typed with a local vision model, Opensky with its suggested local model and synthetic voice file, DeskDive with a local Ollama brain and typed prompts, and LocalDive typed first with its smallest (tiny) profile and then with its recommended balanced profile on an NVIDIA L4 card (0 of 6 steps both times; wrong unit-price cell clicked, saved sheet unchanged even on a retry). All runs used Linux x86_64 builds: Freefall 0.3.2 (Freefall-linux-x86_64.AppImage), Opensky 0.9.18 (Opensky-0.9.18-linux-x64.AppImage, the maker's official Linux AppImage), DeskDive 0.5.2 (deskdive-x86_64-unknown-linux-gnu.tar.gz), and LocalDive 0.3.0 (localdive-0.3.0-py3-none-any.whl, tiny then balanced profiles). The acting steps ran with the internet off, failed steps stopped and were recorded, and no account, paid key or real microphone was used. We didn’t run Skydive in the Linux spreadsheet test. Its feature descriptions come from OpenAI’s announcement and pricing page, read Dec 26, 2026. The first round used small local models with no graphics card, which limits what it proves about hosted models or Mac and Windows. LocalDive’s interrupt, handback and undo steps could not be demonstrated in either round. A second round ran on a rented Linux machine with an NVIDIA L4 graphics card and each app’s suggested or recommended local model, with accessibility turned on: Opensky’s synthetic voice read-back was correct and Escape stopped it (the mouse did not), but it clicked wrong cells, typed into Monday muffins instead (1830 ended up saved there), and when later asked to undo it falsely claimed two changes were completed that were not in the saved sheet; DeskDive’s completed model calls produced no answer and no edit, and Escape did not stop it; Freefall’s model was refused in Linux background mode at its first command every time, which says little about Freefall on a Mac; LocalDive’s balanced profile still picked unit-price cells, and its spoken requests were misheard and answered with a clarifying question instead of action. The Linux results cover one spreadsheet and local models. The Mac test used a different task. We didn’t test Windows.",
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
