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
        values: ["verified", "partial", "verified", "unknown", "partial"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "This row is about hearing speech, not about completing a task by voice. OpenAI describes talking to Skydive on Mac and Windows. Freefall’s maker describes voice for Mac, and our Linux build had no voice input. On Linux, Opensky transcribed our synthetic voice file, but no task completed by voice in that run. DeskDive’s voice path needs a cloud key, so it is untested here. In the later graphics-card round, LocalDive’s speech pipeline ran offline but misheard both spoken requests and asked a clarifying question instead of acting, and Opensky read Friday’s quantity back correctly by voice (24) within about 20 seconds of the speech ending.",
        tested: [2, 4],
      },
      {
        id: "starts-while-talking",
        name: "Starts the first step while you still talk",
        values: ["verified", "unknown", "unknown", "unknown", "unknown"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "OpenAI says Skydive often starts acting before you finish speaking; we have not run Skydive. None of the four showed a mid-speech action in our Linux tests: Freefall was typed (its Linux client has no voice input), Opensky’s synthetic speech was one finished file, DeskDive has no such claim on its local route, and LocalDive’s two spoken lines were finished recordings that it misheard and answered instead of acting on, which shows nothing about starting while someone is still talking. All four stay unverified here.",
      },
      {
        id: "spreadsheet-edit",
        name: "Changed the cell in our Linux test",
        values: ["unknown", "missing", "missing", "missing", "missing"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "Our Dec 26, 2026 test asked each free option on Linux to change Friday croissants from 24 to 30. None did. Freefall refused in background mode, Opensky’s local model failed while a built-in label command worked, DeskDive’s local brain never finished a turn (its cell highlight did work, which is guidance, not an edit), and LocalDive completed 0 of 6 typed steps with both its tiny profile and its recommended balanced profile on an NVIDIA L4, clicking a wrong cell with the saved sheet unchanged even on a retry. In a second round on a graphics card (NVIDIA L4) with each app’s suggested or recommended local model, no app changed the requested cell correctly either: Opensky clicked wrong cells and typed 18 then 30 into Monday muffins, leaving 1830 in the cell editor for the test’s standard save to commit, and when later asked to undo it falsely claimed two changes were completed that were not in the saved sheet; DeskDive’s model calls finished in about 20 to 29 seconds each but produced no edit and no answer; Freefall’s model was refused at its first command in Linux background mode each time; LocalDive’s balanced profile again clicked unit-price cells. Skydive was not run.",
        tested: [1, 2, 3, 4],
      },
      {
        id: "stop-and-correct",
        name: "Stop or correct it mid-task",
        values: ["verified", "partial", "partial", "unknown", "unknown"],
        sources: [
          skydive,
          "https://github.com/walidboulanouar/freefall",
          "https://github.com/saadkamal/opensky",
          "https://github.com/lymvista/DeskDive",
          "https://github.com/EschatiaLabs/localdive",
        ],
        note: "OpenAI lists a stop button, Escape twice, the start shortcut, or moving the mouse. On Linux, synthetic mouse moves and Escape did not stop Freefall or LocalDive runs, although a stop signal stopped Freefall. Synthetic mouse moves and Escape also did not stop LocalDive’s typed run, and no other stop was demonstrated for it. DeskDive’s stop was indeterminate in round 1 and neither the mouse nor Escape stopped its graphics-card round. Opensky was indeterminate at first, but on the graphics card Escape stopped a live run while moving the mouse did not.",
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
        note: "Skydive needs ChatGPT Pro (from $100 a month, checked Dec 26, 2026) or Business Premium. The four here are free apart from any model or API costs you choose; our tests used no-key local routes.",
      },
    ],
  },
  gridIntro:
    "Freefall, Opensky, DeskDive and LocalDive are covered on this page without grades. Their columns show what our Linux tests and their makers’ docs support, not a ranking. **In our Dec 26, 2026 tests on rented Linux machines with local models, none of the four changed the requested cell correctly in a made-up spreadsheet.** DeskDive’s highlight is guidance, not an edit.",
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
        "Choose Freefall if you want many model choices with a plain consent screen, and you test its first edit on your own desktop before trusting it.",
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
        "Choose DeskDive if you already drive a coding agent and want governed desktop hands, and you verify its first real edit yourself.",
      quotes: [],
    },
    {
      name: "LocalDive",
      love: "**Everything decided locally in both profiles we ran.** Typed requests were grounded and decided on the rented machine, with no account and no telemetry.",
      miss: "**Wrong cells, reported done.** It selected unit-price cells instead of the quantity and claimed work finished with no value changed.",
      takeaway:
        "Choose LocalDive only if you want a fully local voice assistant and can check its first click yourself; both profiles we ran picked wrong cells.",
      quotes: [],
    },
  ],
  questions: [
    [
      "Who can use Skydive, and what does it cost?",
      "**Pro and Business Premium users.** OpenAI launched it for Pro users outside the EEA, UK and Switzerland and Business Premium users globally, drawing on ChatGPT and Codex limits: about 5 hours a week on Pro 100, 10 on Pro 200, and 25 on Pro 500 at Default speed. OpenAI’s pricing page lists the tiers at $100, $200 and $500 a month, checked Dec 26, 2026.",
      "OpenAI pricing",
      "https://chatgpt.com/pricing",
    ],
    [
      "Did we test Skydive itself?",
      "**No.** It needs a paid ChatGPT plan, so we did not run it, and none of its rows here are test results. The four free options were tested on rented Linux machines with local models; the method and table notes below give what happened in each. Hosted-model and Mac routes were not tested.",
      "OpenAI, Meet Skydive",
      "https://openai.com/index/meet-skydive/",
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
      "**Our tests ran on Linux; the makers list other platforms too.** DeskDive’s maker offers downloads for macOS, Windows and Linux. Check your app’s page for the build and requirements before you download one.",
      "DeskDive on GitHub",
      "https://github.com/lymvista/DeskDive",
    ],
  ],
  takeaway:
    "None of the four free options changed our test cell on Linux with a local model. **We have not run Skydive itself, so nothing here proves it succeeds at this task. If you want a free local setup, expect to bring your own model time and check its first edit yourself.**",
  method:
    "On Dec 26, 2026 we tested each free option on a rented Linux machine (some steps were retried after a failure, and the records note each try) with the same made-up Harbor Bakery spreadsheet in LibreOffice Calc, in its key-free local route: Freefall typed with a local vision model, Opensky with its suggested local model and synthetic voice file, DeskDive with a local Ollama brain and typed prompts, and LocalDive typed first with its smallest (tiny) profile and then with its recommended balanced profile on an NVIDIA L4 card (0 of 6 steps both times; wrong unit-price cell clicked, saved sheet unchanged even on a retry). All runs used Linux x86_64 builds: Freefall 0.3.2 (Freefall-linux-x86_64.AppImage), Opensky 0.9.18 (Opensky-0.9.18-linux-x64.AppImage, the maker's official Linux AppImage), DeskDive 0.5.2 (deskdive-x86_64-unknown-linux-gnu.tar.gz), and LocalDive 0.3.0 (localdive-0.3.0-py3-none-any.whl, tiny then balanced profiles). The acting steps ran with the internet off, failed steps stopped and were recorded, and no account, paid key or real microphone was used. Skydive itself was not run: it needs a paid ChatGPT plan, so its rows come from OpenAI’s announcement and pricing page, read Dec 26, 2026. The first round used small local models with no graphics card, which limits what it proves about hosted models or Mac and Windows. LocalDive’s interrupt, handback and undo steps could not be demonstrated in either round. A second round ran on a rented Linux machine with an NVIDIA L4 graphics card and each app’s suggested or recommended local model, with accessibility turned on: Opensky’s synthetic voice read-back was correct and Escape stopped it (the mouse did not), but it clicked wrong cells and typed 18 then 30 into Monday muffins, leaving 1830 in the cell editor for the test’s standard save to commit, and when later asked to undo it falsely claimed two changes were completed that were not in the saved sheet; DeskDive’s completed model calls produced no answer and no edit, and Escape did not stop it; Freefall’s model was refused in Linux background mode at its first command every time, which says little about Freefall on a Mac; LocalDive’s balanced profile still picked unit-price cells, and its spoken requests were misheard and answered with a clarifying question instead of action. One spreadsheet, one Linux setup and local models only: paid cloud models, Mac and Windows were not tested, and they may do much better.",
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
