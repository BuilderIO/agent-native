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
    "**Meetily and Yogurt can write summaries on your Mac.** We also got local summaries from Anarlog on Linux, but couldn’t on the Mac version you install here. Granola writes summaries online.",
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
        note: "Granola says it builds the summary around your notes. Anarlog and Yogurt let you type notes during a call, though first summaries may leave them out until you regenerate. Meetily only takes extra context after the call and can leave it out of the summary.",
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
        note: "Granola and Yogurt can take names from Zoom, Teams and Google Meet. Otherwise Granola shows Me and Them, and Yogurt marks the other side as Them. Anarlog labels speakers generically and lets you rename them. In Meetily, speaker names require paid Pro.",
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
        note: "Meetily and Yogurt download a local model. Anarlog works with Ollama on Linux, while the Mac build you install here blocks connections to Ollama and LM Studio. Granola writes summaries online.",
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
        note: "We couldn’t verify whether Granola lets you edit the transcript. In Anarlog, click the pencil above the transcript after recording to fix words and rename speakers; edits stay saved after a restart. Neither Yogurt nor Meetily offers direct transcript editing.",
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
        note: "In all three free apps, regenerating a summary overwrites any edits you made. Yogurt warns you first.",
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
        note: "Granola’s free plan shows only the last 30 days. Meetily and Yogurt both search inside past transcripts, and Yogurt searches your typed notes too. On Linux, Anarlog may only match meeting titles.",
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
        note: "Anarlog saves PDF, text, Markdown and Org files. Yogurt saves Markdown with your notes, summary and transcript. Granola emails you one CSV with your whole history. In free Meetily you copy the text; file exports require Pro.",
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
        note: "Yogurt accepts MP3, M4A and WAV files. Anarlog accepts several audio formats and ready-made transcripts (More → Upload audio). Meetily’s import is in beta. Meetily and Yogurt can transcribe a saved WAV file locally on a Mac without microphone access, and Anarlog transcribes uploaded WAV files locally on a Mac too.",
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
        note: "Meetily and Yogurt transcribe and summarize offline after downloading their models. Anarlog supports offline summaries on Linux. On the Mac build you install here, we could only verify local recording.",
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
      "**Meetily and Yogurt can transcribe and summarize locally.** We verified that in Anarlog on Linux. The Mac version you install here blocks connections to local model servers.\n\nIf you choose an online AI in Meetily, it sends the text of the transcript but not the sound.",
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
    "**Start with Meetily if you mostly need to know who does what by when.** It kept up when plans changed without needing an account, though you should check each summary for added details before sharing.\n\n**Pick Yogurt if you want speaker labels**, uploaded recordings or a path for Granola history. Test a copy of your export first, and double-check summary names and dates.\n\n**Choose Anarlog to edit an existing transcript.** For local summaries on Mac, try Meetily or Yogurt.\n\n**Stay with Granola if you take notes on your phone** or share them with a team. None of these three has a phone app that’s as easy to install.",

  method:
    "We made up a short project call between two people, Maya and Jon, and played it with computer voices. Jon moves a deadline and Maya hands a job to Sam, so an app has to follow two changes. All three apps first heard Jon as “John”. We accepted either spelling. Summary accuracy didn’t count toward the grades.\n\nOn Linux, Meetily 0.5.1, Anarlog 2.0.22 and Yogurt 0.3.126 each recorded the call live three times with the internet switched off. We ran the maker’s official Linux AppImage of Yogurt. Meetily wrote its summaries with Qwen 3.5 4B, and Yogurt with GPT-OSS 20B. For Anarlog we used Whisper Small for the transcript and tried two models in Ollama for the summary, Llama 3.2 and Qwen 3.5 4B (with context raised to 16,384, after correcting one of its three transcripts). In Yogurt’s three live Linux summaries, only the first gave everyone the right job and deadline: the second called Jon “Client” and dropped the email deadline, and the third listed only Jon’s job and put the launch on the wrong day. In Anarlog, Llama 3.2 missed tasks in all three summaries, and two of three transcripts turned January 15 into January 5; Qwen 3.5 4B tracked every task but added details nobody said. In Meetily, all three live Linux summaries and one Mac upload got every task and final deadline right, but every summary also added details nobody said (such as saying Sam took over from Jon instead of Maya, or handing the website to the Cedar team), and regenerating a summary moved Priya’s deadline from Thursday to Tuesday. Typed reminders (“ask Priya about the old logo”) were saved word for word in Yogurt and Anarlog, omitted from Yogurt’s three first summaries until regenerated, included once in three in Anarlog, and omitted from Meetily’s summaries (with the box clearing on restart). Search found all three calls by a spoken phrase in Meetily and Yogurt (and by typed notes in Yogurt), while Anarlog matched titles only.\n\nOn a Mac, Meetily and Yogurt each turned an uploaded 80-second recording of the same call into notes, with different voices. Yogurt summarized its file three times with Gemma 4 E4B (attributing Maya’s task to Sam in the transcript, then to Maya twice and both once in Next steps), and Meetily summarized its file once with Qwen 3.5 4B. Those were uploads and not live calls, so don’t read the results as a ranking or compare them with Linux. In a separate Mac test, Anarlog transcribed a WAV file from More → Upload audio; we didn’t test a summary for that file. On a Mac with 16 GB of memory, Yogurt 0.3.126 downloaded 6.8 GB of models before setup questions; we estimate about 21 GB on a 48 GB Apple silicon Mac from setup code, and Linux (60 GB) used 19 GB initially then 14 GB. In Meetily 0.5.1 on a Mac, two 10-minute mock calls logged summaries about 69 and 79 seconds after stopping in the main window, while stopping twice from the menu bar produced no summary within 11 minutes.\n\nOn one M2 Mac, we used Agent-Native to install Yogurt 0.3.127, Anarlog 2.0.23 and Meetily 0.5.1. We saved eight fictional meetings in each app and ran five rounds, reversing the app order for the last two. We timed three tasks. We reopened each app after quitting and waited for its home screen. We navigated from home to a saved passage. We also pasted a meeting title and waited for a single matching result. The passage was in a memo in Yogurt and Anarlog and in a transcript in Meetily. Opening Meetily’s sidebar counted toward finding the passage.\n\nTwo readers checked screen recordings independently. The times below are medians. Anarlog’s list settled 0.86 seconds after launch. A notice asking for a transcription provider partly covered the question bar and disappeared 5.16 seconds after launch. We used the time when the list settled. We didn’t click a meeting while the notice was visible. Waiting for dismissal changes the launch order. Meetily’s passage was readable at 0.42 seconds. We used 0.62 seconds, when it stopped moving and darkening.\n\nOnly launch took a median of at least one second in any app. That held when we left out each round in turn. Neither choice of endpoint changes that. We need three such tasks to grade or rank the apps by speed. We left out recording start, transcription and summaries without penalty. We couldn’t verify a common recording indicator or comparable transcripts and summaries for a ten-minute call. Anarlog recorded without transcription in this test.\n\nFor the move from Granola, we made CSV files in the layout Yogurt reads and imported them into Yogurt 0.3.126 and Anarlog 2.0.22 on an Apple silicon Mac. Each app got ten made-up meetings in each of three rounds, and we checked them all after reopening the app.\n\nYogurt kept the title, date, note, summary and transcript with speakers for all 30. Anarlog kept the notes, summaries and transcript for all 30 meetings. The database retained the speaker names, but the Mac app showed only Speaker 1. Every meeting took the file name as its title and had no start time.\n\nAnarlog’s command-line Markdown export kept the text of all 30, but not the original titles, dates or speaker names. These counts don’t change any grade.\n\nMeetily’s Linux package clashed with another program on our machine, so we unpacked it by hand.\n\nWe read the makers’ documentation, public code and prices on December 26, 2026. Our Granola results come from its documentation. Granola’s terms don’t allow benchmarking, so we didn’t time it.\n\nThe quotes are from support requests on GitHub, where people mostly write about problems. We don’t count them as reviews.",
};
