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
    "Try **Meetily** for action items.\nUse **Yogurt** to bring over your Granola notes.\nChoose **Anarlog** to edit the transcript yourself.",
  overview:
    "Try Meetily first. **Its first summary had every job and final deadline right each time we gave it our made-up call**, though it also added details nobody said.\n\nYogurt scored highest for features. Two of its three summaries got a person or date wrong. Summary accuracy doesn’t count toward the grade. Stay with Granola if you take notes on your phone.",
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
          caption:
            "From the first of three live calls on Linux. All its next steps are right.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/yogurt-next-steps.webp",
          alt: "Close-up of Yogurt’s summary. Next steps: John tests the booking form by Friday, January 15, Sam sends the photo licenses by Tuesday, January 12, and Priya writes the launch email by Thursday, January 14",
          caption:
            "Yogurt gave each task an owner and a date after our first call on Linux, though its next two summaries had mistakes.",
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
          "Yogurt followed both changes of plan in all three live calls on Linux, but **only the first summary’s Next steps gave everyone the right job and deadline**. The second called Jon “Client” and lost the email’s deadline. The third listed only Jon’s job there.",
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
          "**You can bring your Granola history.** Yogurt takes the file Granola emails you, on any Granola plan. It kept every title, date, note, summary and speaker from our made-up file, but we haven’t tried a real export.",
          "**You can upload an old recording.** We gave it an 80-second sound file on a Mac without turning on the microphone, and it put the right speaker on every line.",
          "**It finds your own notes too.** Searching for a word we had only typed brought up all three meetings.",
        ],
        bad: [
          "**Two of its three live summaries got a person or date wrong.** The second didn’t name Jon as the tester or say when the email was due. The third put the launch on the wrong day of the week.",
          "**It’s very new.** The project went public in November 2026 and gets frequent updates.",
          "**It can give a job to the wrong person.** We uploaded one recording of the call on a Mac, and the transcript had Maya’s job going to Sam. In three summaries, Next steps gave it to Maya twice and to both of them once.",
          "**Your own notes may stay separate.** The reminder we typed was saved every time, but no first summary mentioned it. It appeared once we asked for a new one.",
          "**We found no way to correct the transcript.** You can’t fix a misheard word or put a name on Them. Adding Jon to the guest list did put his name in the next summary.",
          "**The first launch is a big download.** On our Mac with 16 GB of memory, Yogurt 0.3.126 downloaded 6.8 GB of models before we answered the first setup question. For an Apple silicon Mac with 48 GB and default English settings, we estimate about 21 GB from its setup code, including a model upgrade. On our Linux computer with 60 GB of memory, the models took up 19 GB of storage at first, then 14 GB.",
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
        "Anarlog keeps your own notes, the summary and the transcript side by side. **It suits people who want to choose which AI reads their meetings.** It used to be called Hyprnote.",
      slides: [
        {
          src: "/store-preview/guides/granola/anarlog-typed-note.webp",
          alt: "Close-up of an Anarlog note during recording, with the typed line “ask Priya about the old logo”",
          caption:
            "We typed this during the call, and Anarlog saved it word for word.",
          width: 749,
          height: 432,
        },
        {
          src: "/store-preview/guides/granola/anarlog-summary.webp",
          alt: "The end of an Anarlog summary, with the transcript pasted in and a Next Steps line saying no owners or deadlines were mentioned",
          caption: "With Llama 3.2, Next Steps missed all three jobs.",
          width: 2000,
          height: 1250,
        },
        {
          src: "/store-preview/guides/granola/anarlog-transcript.webp",
          alt: "Anarlog’s transcript of the made-up call, with each line marked You or Speaker 1",
          caption:
            "It caught both changes here but heard Priya as “PREA”. The next two transcripts turned January 15 into January 5.",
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
          "Anarlog gives you the most control over what the AI reads, but **the summary is only as good as the model you set up**. None of our three summaries was ready to send with the model its own guide suggests. A different one gave the right person every job once we changed a setting.",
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
          "**You can correct the transcript.** We fixed a misheard word and changed Speaker 1 to Jon everywhere at once. Both were still there after a restart.",
          "**It keeps your notes with the call.** What we typed was saved word for word, and the transcript showed who was speaking.",
          "**It saves the most file types.** Export to PDF, text, Markdown or Org, with your notes, the summary, the transcript or all three.",
        ],
        bad: [
          "**Two of its three transcripts got a deadline wrong.** The first caught both changes of plan but misheard Priya’s name. The other two turned January 15 into January 5, and their summaries repeated the mistake. You can correct the transcript before you ask for a new summary.",
          "**The summary depends on the model you set up.** With Llama 3.2, the one its guide suggests, none of our three summaries was ready to send.",
          "**The free setup can come back empty.** Qwen 3.5 4B in Ollama gave us no summary in three tries, because the text was cut off at Ollama’s standard length limit. Raising the OLLAMA_CONTEXT_LENGTH setting to 16384 gave us one all three times. Each had the right person on every job and a few made-up details.",
          "**Free private summaries take some setup.** You install a second program, such as Ollama, or use your own AI account. Hosted AI needs Pro at $14 a month.",
          "**Search missed words in our notes and transcripts.** It found meetings by title, but nothing for “gift card” or “logo”.",
          "**Windows and Linux are still in beta.** Live transcription on your own computer needs an Apple silicon Mac.",
        ],
        questions: [
          {
            q: "What’s free in Anarlog?",
            a: "**Recording, notes and AI you set up yourself.** Pro costs $14 a month or $140 a year and adds hosted AI, sync, sharing, and Google and Outlook calendars.",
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
            "The table is right. The first sentence wrongly hands the website to the Cedar team.",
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
          "Meetily **got every job and final deadline right in all three recordings** of our made-up call, even after two corrections. Each summary also added something nobody said.",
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
          "**It kept up when plans changed.** Its first summary had every job and final deadline right in three live calls on Linux and one recording uploaded on a Mac. The call times it lists beside them can point to the older date.",
        ],
        bad: [
          "**It doesn’t tell you who spoke**, and we found no way to fix a misheard word. Speaker names are part of Meetily Pro, which costs $10 per user a month, billed yearly.",
          "**There’s no notepad for the call.** You can add context before making a summary, but there was nowhere to type while recording. The note we added afterward didn’t make it into any of the three summaries, and the box was empty after a restart.",
          "**A second summary can be worse than the first.** The one we asked for replaced our edit and moved Priya’s deadline from Thursday to Tuesday.",
          "**It adds things nobody said.** Each of those four summaries did. On the Mac, the table correctly gave Sam the photo licenses, but the decisions said Sam took over from Jon. It was Maya. That summary and one from Linux also handed the website to another team, when only Maya was moving.",
          "**The automatic summary didn’t always appear.** We recorded a 10-minute mock meeting several times with Meetily 0.5.1 on a Mac. The app logged two summaries as ready about 69 and 79 seconds after we pressed Stop. Twice we stopped from the menu bar and saw no summary within 11 minutes. We don’t know why. We had too few comparable runs to grade speed.",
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
        "**Yogurt kept the titles and dates of our made-up meetings, and Anarlog didn’t.** Ask Granola for the export before you delete your account.",
      columns: ["Bring Granola notes in", "How", "What to expect"],
      rows: [
        {
          app: "Yogurt",
          cells: [
            { status: "verified", text: "Kept everything in our CSV" },
            "Granola’s CSV file or a direct connection",
            "Yogurt kept the titles, dates, notes, summaries and speakers in our hand-built CSV. Update Yogurt before a direct import. A bug fixed in December 2026 caused it to miss older meetings.",
          ],
        },
        {
          app: "Anarlog",
          cells: [
            { status: "partial", text: "Titles and dates lost" },
            "Granola’s CSV file. The option only appeared once the Granola app was installed.",
            "Anarlog kept the notes, summaries and transcripts. It used the file name as the title and showed the import date instead of the meeting date.",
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
        "We built the CSV by hand. Yogurt kept the titles, dates and speakers. Anarlog kept the text but showed the file name, import date and one speaker. We haven’t tested a real Granola export.",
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
