import type { GuideData } from "./types";

// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
// Draft: not registered yet, so the page isn't published. The four free
// options are ungraded and stay out of the table; see gridIntro.
const skydive = "https://openai.com/index/meet-skydive/";
export const openaiSkydive: GuideData = {
  slug: "openai-skydive",
  grid: {
    apps: ["Skydive"],
    rows: [
      {
        id: "voice-and-text-control",
        name: "Control apps by voice or text",
        values: ["verified"],
        sources: [skydive],
        note: "OpenAI describes talking or typing a task while Skydive works on screen in the ChatGPT desktop app.",
      },
      {
        id: "starts-while-talking",
        name: "Starts the first step while you still talk",
        values: ["verified"],
        sources: [skydive],
        note: "OpenAI says Skydive often starts acting before you finish speaking. We have not run Skydive, so this is OpenAI’s claim.",
      },
      {
        id: "stop-and-correct",
        name: "Stop or correct it mid-task",
        values: ["verified"],
        sources: [skydive],
        note: "Stop button, Escape twice, the start shortcut, or moving your mouse. OpenAI says it pauses before actions like sending or permanent deletes.",
      },
      {
        id: "usage-limits",
        name: "Weekly limits by plan",
        values: ["verified"],
        sources: [skydive, "https://chatgpt.com/pricing"],
        note: "About 5 hours a week on Pro 100, 10 on Pro 200, and 25 on Pro 500 at Default speed (2.7 at Fastest), drawn from your ChatGPT and Codex pool.",
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing"],
        sources: [skydive],
        note: "OpenAI launched Skydive for Mac, then Windows on Dec 18, 2026. No Linux version is listed.",
      },
      {
        id: "offline-local",
        name: "Works fully on your own computer",
        values: ["missing"],
        sources: [skydive],
        note: "Skydive runs inside ChatGPT, so its models are OpenAI’s. The free options below are the local routes, and none of them changed our test cell on Linux.",
      },
    ],
  },
  gridIntro:
    "Freefall, Opensky, DeskDive and LocalDive are covered on this page without grades, so they are not columns here. **In our Dec 26, 2026 tests on rented Linux machines with local models, none of the four changed Friday croissants from 24 to 30 in a made-up spreadsheet, and only Opensky heard synthetic voice.** DeskDive’s highlight is guidance, not an edit.",
  feedback: [
    {
      name: "Skydive",
      love: "**Talk, watch, correct as it goes.** OpenAI describes voice and text control with on-screen drawings, and taking back control with the mouse at any time.",
      miss: "**Plan-gated with weekly hours.** It needs ChatGPT Pro or Business Premium, and the hours come out of your ChatGPT and Codex allowance.",
      takeaway:
        "Stay with Skydive if you already pay for Pro and want OpenAI’s finished voice control on Mac or Windows, and accept the weekly limits.",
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
      "Did any free option pass the spreadsheet test?",
      "**None of the four changed the cell on Linux.** With local models on rented Linux machines on Dec 26, 2026, Freefall refused its first command in background mode, Opensky’s model replies failed while its built-in label command worked, DeskDive’s local brain never finished a turn (its cell highlight did work), and LocalDive’s smallest profile picked wrong cells. Only Opensky heard synthetic voice. Hosted-model and Mac routes were not tested.",
      "OpenAI, Meet Skydive",
      "https://openai.com/index/meet-skydive/",
    ],
    [
      "What happens to my screen and voice with Skydive?",
      "**OpenAI says screen images, video and mic audio are not saved.** It may keep a transcript, a text summary of the screen and a record of its actions if a safety check flags a concern.",
      "OpenAI, Meet Skydive",
      "https://openai.com/index/meet-skydive/",
    ],
  ],
  takeaway:
    "None of the four free options changed our test cell on Linux with a local model. **If you need the job done today, Skydive’s plan is the known route; if you want a free local setup, expect to bring your own model time and check its first edit yourself.**",
  method:
    "On Dec 26, 2026 we ran each free option once on a rented Linux machine with the same made-up Harbor Bakery spreadsheet in LibreOffice Calc, in its key-free local route: Freefall typed with a local vision model, Opensky with its suggested local model and synthetic voice file, DeskDive with a local Ollama brain and typed prompts, and LocalDive typed with its smallest (tiny) profile. The acting steps ran with the internet off, failed steps stopped and were recorded, and no account, paid key or real microphone was used. Skydive itself was not run: it needs a paid ChatGPT plan, so its rows come from OpenAI’s announcement and pricing page, read Dec 26, 2026.",
  links: [
    { label: "OpenAI announcement", href: skydive },
    { label: "ChatGPT pricing", href: "https://chatgpt.com/pricing" },
    { label: "Freefall on GitHub", href: "https://github.com/walidboulanouar/freefall" },
    { label: "Opensky on GitHub", href: "https://github.com/saadkamal/opensky" },
    { label: "DeskDive on GitHub", href: "https://github.com/lymvista/DeskDive" },
    { label: "LocalDive on GitHub", href: "https://github.com/EschatiaLabs/localdive" },
  ],
};
