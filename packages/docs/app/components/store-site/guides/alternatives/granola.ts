import type { AlternativesGuide } from "../types";
// i18n-copy-ignore: i18n-raw-literal-disable-file for English source translated by the guide loader.
const granolaDocs = "https://docs.granola.ai/help-center";
const yogurt = "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/README.md";
const meetily =
  "https://github.com/Zackriya-Solutions/meetily/blob/v0.5.1/README.md";

export const granolaAlternatives: AlternativesGuide = {
  slug: "granola",
  lead: "Can you send AI meeting notes straight to your team, or do you need to check **who promised what** first?",
  quickTake:
    "Try **Meetily** for action items, and check the recap before sending it.\nUse **Yogurt** to bring over your Granola notes. Try a copy first, because we haven’t tested a real export.\nChoose **Anarlog** to edit the transcript yourself.",
  overview:
    "Start with Meetily if action items matter most. **It kept up when plans changed**, though its summaries also added details nobody said.\n\nYogurt scored highest for features, but its Next steps can leave out entire assignments or mix up who owes what by when. Stay with Granola if you take notes on your phone.",
  original: {
    intro:
      "Granola turns a call and your own rough notes into a tidy summary, **without a bot joining the meeting**.",
    slides: [],
    review: {
      intro:
        "Type a few words during a call and Granola fills in the rest when it ends. **Points that came from your own notes stand out in black**, so you can tell them from what the AI added.",
      good: [
        "**You can check where a line came from.** Point to it in the summary to see the matching words from the transcript.",
        "**It can put names to voices.** Speaker names work in Google Meet, Zoom and Microsoft Teams on Mac and Windows.",
        "**It goes where you go.** There are apps for Mac, Windows, iPhone and Android.",
      ],
      bad: [
        "**The free plan hides older notes.** After 30 days you can’t open a meeting in the app unless you pay, though you can still export it.",
        "**You can’t listen again.** Granola doesn’t save the sound, so if the transcript gets a number wrong there’s no recording to check.",
        "**Your meetings go online.** Granola transcribes them online and stores your notes in the US.",
      ],
      questions: [
        {
          q: "How much does Granola cost?",
          a: "**Nothing if you only need the last 30 days.** Business costs $14 per user a month and keeps your full history open. Enterprise starts at $35.",
          sources: [["Granola’s pricing", "https://www.granola.ai/pricing"]],
        },
        {
          q: "Can I turn an old recording into notes with Granola?",
          a: "**No, it only works with live meetings.** Granola says it doesn’t support uploading recordings.",
          sources: [
            [
              "How Granola transcribes meetings",
              `${granolaDocs}/taking-notes/transcription`,
            ],
          ],
        },
      ],
    },
  },
  apps: {
    yogurt: {
      intro:
        "Yogurt records a call, writes the transcript and summarizes it on your own computer. **It’s free and doesn’t need an account.**",
      slides: [
        {
          src: "/store-preview/guides/granola/yogurt-summary.webp",
          alt: "Yogurt’s summary of the made-up call. Next steps give John the booking form by January 15, Sam the photo licenses by January 12 and Priya the launch email by January 14",
          caption: "Yogurt’s summary with owners and deadlines in Next steps.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/yogurt-next-steps.webp",
          alt: "Close-up of Yogurt’s summary. Next steps: John tests the booking form by Friday, January 15, Sam sends the photo licenses by Tuesday, January 12, and Priya writes the launch email by Thursday, January 14",
          caption:
            "Check owners and dates carefully. Yogurt’s summaries can mix up names and deadlines.",
          width: 1040,
          height: 602,
        },
        {
          src: "/store-preview/guides/granola/yogurt-transcript.webp",
          alt: "Yogurt’s transcript of the made-up call, with one speaker’s lines on the right and the other’s on the left under Them",
          caption: "Your own lines sit on the right. The other person is Them.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/yogurt-recording.webp",
          alt: "A Yogurt meeting during recording, with the typed note “ask Priya about the old logo” under My notes",
          width: 2000,
          height: 1250,
        },
      ],
      review: {
        intro:
          "Yogurt follows changes of plan during a call, but **its summaries can drop a deadline or mix up who owns a task**. Check Next steps before sending them out.",
        quotes: [
          {
            kind: "good",
            text: "I love Yogurt — local-first privacy is the main reason I chose it over cloud note-takers",
            emphasis: "the main reason I chose it",
            source: "GitHub, December 2026",
            url: "https://github.com/FrigadeHQ/yogurt/issues/448",
          },
          {
            kind: "bad",
            text: 'a lot of the context gets missed since Yogurt categorizes "you vs them"',
            emphasis: "a lot of the context gets missed",
            source: "GitHub, December 2026",
            url: "https://github.com/FrigadeHQ/yogurt/issues/444",
          },
        ],
        good: [
          "**You can bring your Granola history.** Yogurt accepts the CSV Granola emails you on any plan. Try a copy first, because we haven’t tested a real export.",
          "**You can upload an old recording.** Yogurt turns saved audio files into transcripts and notes without turning on your microphone.",
          "**It searches your own notes too.** You can find past meetings by words from the call or from notes you typed.",
        ],
        bad: [
          "**Summaries often leave out assignments or mix up people and dates.** Check task owners, deadlines and days of the week before sharing.",
          "**It’s very new.** The project went public in November 2026 and gets frequent updates.",
          "**Check task owners on uploaded recordings too.** A misattributed line in the transcript can assign someone’s task to the wrong person.",
          "**Your own notes may stay out of the first summary.** Yogurt saves what you type during a call, but you may need to regenerate the summary to include it.",
          "**You can’t edit the transcript directly.** There’s no way to fix a misheard word or rename Them in the transcript, though adding someone to the guest list can put their name in the next summary.",
          "**Set aside time for the first launch.** Yogurt downloads at least several gigabytes before you can use it. On a Mac with lots of memory, expect about 21 GB.",
        ],
        questions: [
          {
            q: "Does anything leave my computer?",
            a: "**Not from an ordinary meeting.** Yogurt goes online to download its models and check for updates.\n\nIf you share a link, connect an online calendar or choose another AI for your notes, some information does leave. Yogurt encrypts shared notes before uploading them.",
            sources: [
              [
                "Yogurt’s help page",
                "https://github.com/FrigadeHQ/yogurt/blob/v0.3.126/docs/README.md",
              ],
            ],
          },
          {
            q: "What computer do I need?",
            a: "**At least 8 GB of memory.** Yogurt says 16 GB or more usually lets it run a larger model that writes better notes.\n\nIt runs on Apple silicon Macs, Windows 10 or newer and Ubuntu 22.04 or newer.",
            sources: [["Yogurt’s requirements", yogurt]],
          },
        ],
      },
    },
    anarlog: {
      intro:
        "Anarlog keeps your notes beside the transcript. **You can correct a name throughout the meeting.** It used to be called Hyprnote.",
      slides: [
        {
          src: "/store-preview/guides/granola/anarlog-typed-note.webp",
          alt: "Close-up of an Anarlog note during recording, with the typed line “ask Priya about the old logo”",
          caption:
            "Notes you type during a call stay saved alongside the transcript.",
          width: 749,
          height: 432,
        },
        {
          src: "/store-preview/guides/granola/anarlog-summary.webp",
          alt: "The end of an Anarlog summary, with the transcript pasted in and a Next Steps line saying no owners or deadlines were mentioned",
          caption:
            "With the default Llama 3.2 model, Next Steps can miss tasks completely.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/anarlog-transcript.webp",
          alt: "Anarlog’s transcript of the made-up call, with each line marked You or Speaker 1",
          caption:
            "Check names and dates in the transcript before asking for a summary.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/anarlog-recording.webp",
          alt: "An Anarlog note during recording, with the typed note “ask Priya about the old logo” and a Listening button",
          width: 2000,
          height: 1250,
        },
      ],
      review: {
        intro:
          "**Plan to check the transcript and choose your summary model carefully.** With default local models on Linux, summaries still needed editing before sharing.",
        quotes: [
          {
            kind: "good",
            text: "Love the use of both a manual memos and an AI transcript to generate one summary",
            emphasis: "both a manual memos and an AI transcript",
            source: "GitHub, November 2025, about an earlier version",
            url: "https://github.com/fastrepl/anarlog/discussions/1720",
          },
        ],
        good: [
          "**You can edit the transcript.** Fix a misheard word or rename a speaker everywhere at once, and your changes stay saved after a restart.",
          "**It keeps your notes beside the call.** Notes you type during a meeting stay saved next to the speaker-labeled transcript.",
          "**It saves the most file types.** Export to PDF, text, Markdown or Org, with your notes, the summary, the transcript or all three.",
        ],
        bad: [
          "**Most transcripts got a name or date wrong.** Fix any wrong date in the transcript first, or the summary will repeat it.",
          "**Summary quality depends on the model you set up.** With Llama 3.2, the model its guide suggests, none of the summaries were ready to send.",
          "**Larger local models need extra setup on Linux.** Raising Ollama’s context limit improved task tracking with Qwen 3.5 4B, though summaries still added details nobody said.",
          "**The Mac build you install here blocks local model servers.** It can’t connect to Ollama or LM Studio for local summaries, and Apple Speech requires a separate download.",
          "**Search may only find titles.** Words inside your notes and transcripts may not turn up in search.",
          "**Windows and Linux are still in beta.** Live transcription on your own computer needs an Apple silicon Mac.",
        ],
        questions: [
          {
            q: "What’s free in Anarlog?",
            a: "**You can record and take notes without an account.** Anarlog’s own app offers hosted AI with Pro for $14 a month or $140 a year.",
            sources: [
              ["Anarlog’s help page", "https://docs.anarlog.so/help"],
              ["Anarlog’s calendar guide", "https://docs.anarlog.so/calendar"],
            ],
          },
        ],
      },
    },
    meetily: {
      intro:
        "Meetily transcribes and summarizes calls on your own computer, with a choice of AI models. **It suits people who mainly want a private transcript and summary.**",
      slides: [
        {
          src: "/store-preview/guides/granola/meetily-action-items.webp",
          alt: "Close-up of Meetily’s action items. John tests the booking form by Friday, January 15, Sam sends the photo licenses by Tuesday, January 12 and Priya writes the launch email by Thursday, January 14",
          caption: "Each job has the right owner and deadline.",
          width: 948,
          height: 608,
        },
        {
          src: "/store-preview/guides/granola/meetily-summary.webp",
          alt: "Meetily’s summary of the made-up call beside its transcript. A table gives John the booking form by January 15, Sam the photo licenses by January 12 and Priya the launch email by January 14",
          caption:
            "Action items can be accurate even when the summary text adds details nobody said.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/meetily-recording.webp",
          alt: "Meetily during recording, with the transcript filling in line by line",
          caption: "Each line has a time, but no name.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/meetily-import-audio.webp?v=f3a26fbb1a",
          alt: "Meetily showing the transcript of an imported meeting recording.",
          width: 1280,
          height: 800,
        },
      ],
      review: {
        intro:
          "On our sample call, Meetily got every job and deadline right, even after plans changed. It also added things nobody said, so read the summary before you send it.",
        quotes: [
          {
            kind: "bad",
            text: "The lack of direct editing here is holding me back",
            emphasis: "holding me back",
            source: "Feature request on GitHub, March 2026",
            url: "https://github.com/Zackriya-Solutions/meetily/issues/377",
          },
        ],
        good: [
          "**No account or second program needed.** Meetily comes with its own way to run a summary model, and it can also use Ollama, Claude and others.",
          "**It kept up when plans changed.** First summaries kept the final owners and deadlines, though timestamps beside them can still point to an earlier date.",
        ],
        bad: [
          "**It doesn’t tell you who spoke**, and there’s no way to fix a misheard word. Speaker names require Meetily Pro, which costs $10 per user a month, billed yearly.",
          "**There’s no notepad during the call.** You can add context afterward before summarizing, though it may not carry into the summary and can clear after a restart.",
          "**Regenerating a summary can make it worse.** Asking for a second summary overwrites your edits and can change a deadline.",
          "**Summaries can invent details.** Check the decisions section carefully. Meetily added handoffs and team moves nobody mentioned, even when its action-item table was right.",
          "**The automatic summary doesn’t always show up.** Check that you have one before you move on.",
        ],
        questions: [
          {
            q: "Is Meetily Pro the same open-source app?",
            a: "**No, it’s a separate paid product.** The free Community Edition is open source under the MIT license. Pro adds speaker names, file exports and automatic meeting detection.",
            sources: [["Meetily’s plans", meetily]],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your Granola notes?",
    table: {
      takeaway:
        "**Yogurt keeps your titles and dates. Anarlog doesn’t.** We haven’t tried either with a real export. Ask Granola for your export before deleting your account.",
      columns: ["Bring Granola notes in", "How", "What to expect"],
      rows: [
        {
          app: "Yogurt",
          cells: [
            {
              status: "verified",
              text: "Kept titles and dates in our sample file",
            },
            "Granola’s CSV file or a direct connection",
            "Yogurt kept titles, dates, notes, summaries and speakers in a sample CSV (real export untested). Update Yogurt before a direct import to avoid an older bug that missed older meetings.",
          ],
        },
        {
          app: "Anarlog",
          cells: [
            { status: "partial", text: "Titles and dates lost" },
            "Granola’s CSV file. The option only appeared once the Granola app was installed.",
            "Anarlog kept the notes, summaries and transcripts, but used the file name as the title and showed the import date instead of the meeting date.",
          ],
        },
        {
          app: "Meetily",
          cells: [
            { status: "missing", text: "None found" },
            "No import for old notes",
            "You can import a sound file, but Granola doesn’t save any.",
          ],
        },
      ],
      caption:
        "Based on a sample CSV built in Granola’s format. We haven’t tested a real Granola export.",
    },
    body: "**Granola’s export includes notes older than 30 days**, even on the free plan. It leaves out deleted notes and any meeting without a summary.",
    evidence: {
      label: "How to export from Granola",
      href: `${granolaDocs}/sharing/exporting-notes`,
    },
  },
  outside: [
    {
      id: "meetily",
      name: "Meetily",
      icon: "meetily.png",
      href: "https://github.com/Zackriya-Solutions/meetily",
      action: "Visit Meetily",
    },
    {
      id: "yogurt",
      name: "Yogurt",
      icon: "yogurt.png",
      href: "https://github.com/FrigadeHQ/yogurt",
      action: "Visit Yogurt",
    },
    {
      id: "anarlog",
      name: "Anarlog",
      icon: "anarlog.png",
      href: "https://github.com/fastrepl/anarlog",
      action: "Visit Anarlog",
    },
  ],
  credits: [
    {
      text: "Meetily pictures: our Linux test with a made-up call, Dec 2026.",
      href: "https://github.com/Zackriya-Solutions/meetily",
    },
    {
      text: "Yogurt pictures: our Linux test with a made-up call, Dec 2026.",
      href: "https://github.com/FrigadeHQ/yogurt",
    },
    {
      text: "Anarlog pictures: our Linux test with a made-up call, Dec 2026.",
      href: "https://github.com/fastrepl/anarlog",
    },
  ],
};
