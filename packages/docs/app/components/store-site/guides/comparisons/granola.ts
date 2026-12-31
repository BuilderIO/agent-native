import type { GuideData } from "./types";
// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
const meetily =
  "https://github.com/Zackriya-Solutions/meetily/blob/v0.5.1/README.md";
const anarlog = "https://docs.anarlog.so";
const yogurt = "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/README.md";
const yogurtHelp =
  "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/docs/README.md";
const granolaDocs = "https://docs.granola.ai/help-center";

export const granola: GuideData = {
  slug: "granola",
  gridIntro:
    "**Meetily and Yogurt can write summaries on your Mac.** We also got local summaries from Anarlog on Linux, but couldn’t on the Mac version installed through Get. Granola writes summaries online.",
  grid: {
    apps: ["Granola", "Meetily", "Anarlog", "Yogurt"],
    rows: [
      {
        id: "no-bot",
        name: "Hears both sides without a bot",
        values: ["verified", "verified", "verified", "verified"],
        tested: [1, 2, 3],
        note: "All four listen to your microphone and the computer’s sound, so nobody extra appears in the call. Tell people before you record them.",
        sources: [
          `${granolaDocs}/taking-notes/transcription`,
          meetily,
          `${anarlog}/meetings`,
          yogurt,
        ],
      },
      {
        id: "typed-notes",
        name: "Uses the notes you type",
        values: ["verified", "partial", "partial", "partial"],
        tested: [1, 2, 3],
        note: "Granola says it builds the summary around your notes. Anarlog and Yogurt give you a place to type, and both kept our reminder word for word. None of Yogurt’s three first summaries on Linux mentioned it, and Anarlog’s did so once in three with each of two models. Meetily takes extra context after the call, and left it out all three times.",
        sources: [
          `${granolaDocs}/taking-notes/ai-enhanced-notes`,
          "https://github.com/Zackriya-Solutions/meetily/blob/v0.5.1/frontend/src/components/MeetingDetails/TranscriptPanel.tsx",
          `${anarlog}/meetings`,
          yogurt,
        ],
      },
      {
        id: "speakers",
        name: "Shows who said what",
        values: ["partial", "missing", "partial", "partial"],
        tested: [1, 2, 3],
        note: "Granola and Yogurt can take names from Zoom, Teams and Google Meet. Otherwise Granola shows Me and Them, and Yogurt marks the other side as Them. On Linux, Anarlog marked our two speakers You and Speaker 1, and you can put names to them. In Meetily this is part of paid Pro.",
        sources: [
          `${granolaDocs}/taking-notes/speaker-attribution`,
          meetily,
          `${anarlog}/notes`,
          yogurt,
        ],
      },
      {
        id: "local-summary",
        name: "Writes the summary on your computer",
        values: ["missing", "verified", "partial", "verified"],
        tested: [1, 2, 3],
        note: "Meetily and Yogurt download a model. We used Ollama with Anarlog on Linux. The Mac version installed through Get (2.0.23) blocks connections to Ollama and LM Studio. Granola writes summaries online.",
        sources: [
          `${granolaDocs}/taking-notes/ai-enhanced-notes`,
          meetily,
          `${anarlog}/offline`,
          yogurt,
        ],
      },
      {
        id: "fix-transcript",
        name: "Fix a wrong word in the transcript",
        values: ["unknown", "missing", "verified", "missing"],
        tested: [1, 2, 3],
        note: "We couldn’t verify whether Granola lets you edit the transcript. In Anarlog, choose the pencil above the transcript after recording. Our correction and Jon’s name survived a restart. We found no such control in Yogurt or Meetily.",
        sources: [
          `${granolaDocs}/taking-notes/transcription`,
          "https://github.com/Zackriya-Solutions/meetily/issues/377",
          `${anarlog}/notes`,
          "",
        ],
      },
      {
        id: "edit-summary",
        name: "Edit the summary or write it again",
        values: ["verified", "verified", "verified", "verified"],
        tested: [1, 2, 3],
        note: "In all three free apps, asking for a new summary replaced the one we had edited. Yogurt warns you first.",
        sources: [
          `${granolaDocs}/taking-notes/ai-enhanced-notes`,
          meetily,
          `${anarlog}/notes`,
          yogurt,
        ],
      },
      {
        id: "search",
        name: "Search old meetings",
        values: ["partial", "verified", "partial", "verified"],
        tested: [1, 2, 3],
        note: "Granola’s free plan shows only the last 30 days. Meetily and Yogurt both found all three meetings by a phrase from the call, and Yogurt also found the notes we typed. On Linux, Anarlog found meetings by title but not by those words.",
        sources: [
          "https://www.granola.ai/pricing",
          "https://github.com/Zackriya-Solutions/meetily/blob/v0.5.1/frontend/src-tauri/src/database/repositories/transcript.rs",
          `${anarlog}/models-and-providers`,
          yogurt,
        ],
      },
      {
        id: "export",
        name: "Save a meeting as a file",
        values: ["partial", "partial", "verified", "verified"],
        tested: [1, 2, 3],
        note: "Anarlog saves PDF, text, Markdown and Org files. Yogurt saves Markdown. We saved one Markdown file from each, with the notes, summary and transcript. Granola emails you one CSV with your whole history. In free Meetily you copy the text; its file exports are part of Pro.",
        sources: [
          `${granolaDocs}/sharing/exporting-notes`,
          meetily,
          `${anarlog}/notes`,
          yogurt,
        ],
      },
      {
        id: "keep-audio",
        name: "Listen to the meeting again",
        values: ["missing", "partial", "verified", "verified"],
        tested: [1, 2, 3],
        note: "Granola never saves the sound. Meetily for Mac saved audio.wav, but we found no player in the app. Open the file in an audio player to listen again. You can turn that off in Yogurt, or choose how long Anarlog keeps it.",
        sources: [
          `${granolaDocs}/taking-notes/transcription`,
          meetily,
          `${anarlog}/data-and-privacy`,
          yogurt,
        ],
      },
      {
        id: "import-audio",
        name: "Turn an old recording into notes",
        values: ["missing", "partial", "verified", "verified"],
        tested: [1, 2, 3],
        note: "Yogurt takes MP3, M4A and WAV files. Anarlog also takes a few others and ready-made transcripts. Meetily’s import is in beta. On a Mac, Meetily and Yogurt each turned a short WAV into a transcript without microphone access. In Anarlog on a Mac, we chose More → Upload audio and the app transcribed a WAV file on the device.",
        sources: [
          `${granolaDocs}/taking-notes/transcription`,
          meetily,
          `${anarlog}/import-recordings`,
          yogurt,
        ],
      },
      {
        id: "import-granola",
        name: "Bring your Granola notes",
        values: ["verified", "missing", "partial", "verified"],
        note: "Yogurt accepts a Granola CSV. Anarlog offers import when it detects the Granola app. We couldn’t find a way to import Granola notes into Meetily. We haven’t tested Yogurt or Anarlog with a real Granola export.",
        sources: [
          `${granolaDocs}/sharing/exporting-notes`,
          meetily,
          `${anarlog}/imports`,
          "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/app/src/renderer/src/components/GranolaImport.tsx",
        ],
      },
      {
        id: "offline",
        name: "Works without the internet",
        values: ["missing", "verified", "partial", "verified"],
        tested: [1, 2, 3],
        note: "After downloading the models, we transcribed and summarized calls offline on Linux. In Anarlog 2.0.23 from Get on Mac, we verified recording only.",
        sources: [
          `${granolaDocs}/taking-notes/transcription`,
          meetily,
          `${anarlog}/offline`,
          yogurt,
        ],
      },
      {
        id: "calendar",
        name: "Shows meetings from your calendar",
        values: ["verified", "missing", "partial", "verified"],
        note: "Yogurt reads the calendars on your Mac, or a private calendar link on Windows and Linux. Anarlog reads Apple Calendar for free on a Mac; Google and Outlook need Pro. Meetily lists this as coming soon to Pro.",
        sources: [
          `${granolaDocs}/getting-started/syncing-your-calendars`,
          meetily,
          `${anarlog}/calendar`,
          yogurtHelp,
        ],
      },
      {
        id: "share",
        name: "Share notes with a link",
        values: ["verified", "missing", "partial", "verified"],
        note: "Yogurt encrypts the note before it uploads it, and links last up to 30 days. Anyone who has the link can read it. Anarlog needs Pro. We found no share links in free Meetily.",
        sources: [
          `${granolaDocs}/sharing/sharing-notes`,
          meetily,
          `${anarlog}/sharing`,
          "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/share/README.md",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "missing", "partial", "partial"],
        note: "Granola has iPhone and Android apps. Yogurt’s iPhone app isn’t in the App Store, so you install it from a Mac with Xcode. Anarlog has code for a phone app, but we found no public download for it.",
        sources: [
          "https://www.granola.ai/pricing",
          meetily,
          "https://github.com/fastrepl/anarlog/blob/a755e7843bd832b7ce4077913ec47b82e5eb45bb/apps/mobile/src/app/index.tsx#L366",
          "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/ios/README.md",
        ],
      },
      {
        id: "linux",
        name: "Linux app",
        values: ["missing", "verified", "partial", "verified"],
        tested: [1, 2, 3],
        note: "Granola’s desktop app is for Mac and Windows. Anarlog’s Linux and Windows versions are in beta.",
        sources: [
          `${granolaDocs}/taking-notes/transcription`,
          meetily,
          `${anarlog}/desktop-installation`,
          yogurt,
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Meetily",
      miss: "**Editing the transcript** before a misheard name makes it into the summary.",
      quotes: [],
    },
    {
      name: "Yogurt",
      love: "**Private notes** that stay off cloud services.",
      miss: "**Clearer speaker identification** on group calls.",
      quotes: [],
    },
    {
      name: "Anarlog",
      love: "**Notes that guide the summary**, a strength highlighted when the app was called Hyprnote.",
      quotes: [],
    },
  ],
  questions: [
    [
      "Will I lose my notes if I stop paying for Granola?",
      "**No, but you won’t see the older ones in the app.** The free plan shows the last 30 days and keeps the rest out of sight.\n\nYou can still export everything. Granola emails you a CSV with your full history, usually within a few hours.",
      "Exporting notes from Granola",
      `${granolaDocs}/sharing/exporting-notes`,
    ],
    [
      "Does Granola train AI on my meetings?",
      "**It may use anonymized data to improve its own service** on the free and Business plans, unless you opt out in Settings. Granola says other companies’ models are never trained on your data.",
      "Models and training at Granola",
      `${granolaDocs}/consent-security-privacy/model-training`,
    ],
    [
      "Do these apps work with Zoom, Teams and Google Meet?",
      "**They should, because they record your computer’s sound and don’t join the call.** Yogurt says it can also name the speakers in all three.\n\nWe played our call on a computer. We haven’t tried a live Zoom, Teams or Meet call.",
      "How Yogurt records calls",
      yogurt,
    ],
    [
      "Do the free apps keep my meetings on my computer?",
      "**Meetily and Yogurt can transcribe and summarize locally.** We verified that in Anarlog on Linux. The Mac version from Get blocks connections to local model servers.\n\nIf you choose an online AI in Meetily, it sends the text of the transcript but not the sound.",
      "What Meetily keeps on your computer",
      meetily,
    ],
    [
      "Do I have to tell people I’m recording?",
      "**Tell them every time.** None of these apps shows up in the call, so nobody will know unless you say so. In some places the law requires everyone’s consent.",
      "Yogurt’s advice on recording",
      yogurt,
    ],
  ],
  takeaway:
    "**Start with Meetily if you mostly need to know who does what by when.** Its first summary had every job and deadline right each time, and it needs no account or second program. It also added details nobody said.\n\n**Pick Yogurt if you want to see who said what**, upload old recordings or bring your Granola history. The grades don’t count how well each app followed our call, and two of its three live summaries got a person or date wrong.\n\n**Choose Anarlog to edit an existing transcript.** For local summaries on Mac, try Meetily or Yogurt.\n\n**Stay with Granola if you take notes on your phone** or share them with a team. None of these three has a phone app that’s as easy to install.",

  method:
    "We made up a short project call between two people, Maya and Jon, and played it with computer voices. Jon moves a deadline and Maya hands a job to Sam, so an app has to follow two changes. All three apps first heard Jon as “John”. We accepted either spelling.\n\nOn Linux, Meetily 0.5.1, Anarlog 2.0.22 and Yogurt 0.3.126 each recorded the call live three times with the internet switched off. We ran the maker’s official Linux AppImage of Yogurt. Meetily wrote its summaries with Qwen 3.5 4B, and Yogurt with GPT-OSS 20B. For Anarlog we used Whisper Small for the transcript and tried two models in Ollama for the summary, Llama 3.2 and Qwen 3.5 4B. Qwen needed a longer text limit, and we had corrected one of its three transcripts before that try.\n\nOn a Mac, Meetily and Yogurt each turned an uploaded recording of the same call into notes, with different voices. Yogurt summarized its file three times with Gemma 4 E4B, and Meetily summarized its file once with Qwen 3.5 4B. Those were uploads and not live calls, so don’t read the results as a ranking or compare them with Linux. In a separate Mac test, Anarlog transcribed a WAV file from its Upload audio menu. We didn’t test a summary for that file.\n\nOn one M2 Mac, we used Agent-Native to install Yogurt 0.3.127, Anarlog 2.0.23 and Meetily 0.5.1. We saved eight fictional meetings in each app and ran five rounds, reversing the app order for the last two. We timed three tasks. We reopened each app after quitting and waited for its home screen. We navigated from home to a saved passage. We also pasted a meeting title and waited for a single matching result. The passage was in a memo in Yogurt and Anarlog and in a transcript in Meetily. Opening Meetily’s sidebar counted toward finding the passage.\n\nTwo readers checked screen recordings independently. The times below are medians. Anarlog’s list settled 0.86 seconds after launch. A notice asking for a transcription provider partly covered the question bar and disappeared 5.16 seconds after launch. We used the time when the list settled. We didn’t click a meeting while the notice was visible. Waiting for dismissal changes the launch order. Meetily’s passage was readable at 0.42 seconds. We used 0.62 seconds, when it stopped moving and darkening.\n\nOnly launch took a median of at least one second in any app. That held when we left out each round in turn. Neither choice of endpoint changes that. We need three such tasks to grade or rank the apps by speed. We left out recording start, transcription and summaries without penalty. We couldn’t verify a common recording indicator or comparable transcripts and summaries for a ten-minute call. Anarlog recorded without transcription in this test.\n\nFor the move from Granola, we made CSV files in the layout Yogurt reads and imported them into Yogurt 0.3.126 and Anarlog 2.0.22 on an Apple silicon Mac. Each app got ten made-up meetings in each of three rounds, and we checked them all after reopening the app.\n\nYogurt kept the title, date, note, summary and transcript with speakers for all 30. Anarlog kept the notes, summaries and transcript for all 30 meetings. The database retained the speaker names, but the Mac app showed only Speaker 1. Every meeting took the file name as its title and had no start time.\n\nAnarlog’s command-line Markdown export kept the text of all 30, but not the original titles, dates or speaker names. These counts don’t change any grade.\n\nMeetily’s Linux package clashed with another program on our machine, so we unpacked it by hand.\n\nWe read the makers’ documentation, public code and prices on December 26, 2026. Our Granola results come from its documentation. Granola’s terms don’t allow benchmarking, so we didn’t time it.\n\nThe quotes are from support requests on GitHub, where people mostly write about problems. We don’t count them as reviews.",
};
