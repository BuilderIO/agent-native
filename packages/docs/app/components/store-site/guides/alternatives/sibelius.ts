import { musescorePlay } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibeliusAlternatives: AlternativesGuide = {
  slug: "sibelius",
  credits: [
    { text: "Sibelius picture: the paid Ultimate edition." },
    {
      text: "Sibelius is a trademark of Avid, which has no connection to this guide.",
    },
  ],
  lead: "**LilyPond lets you edit a score as plain text.** The tradeoff comes when you want to hear it. You’ll need to convert the score and open it in a separate player.",
  quickTake:
    "**MuseScore Studio** handles teaching and scores over eight staves free. **LilyPond with Frescobaldi** favors printed page over easy playback. **Sibelius** is needed when partners expect its files.",
  overview:
    "MuseScore Studio is free for a group of any size. LilyPond is free too, but it’s a much bigger change, and scores you move into it often need repair. **Stay with Sibelius if a publisher or copyist expects its files.** Neither free app opens them, and only a paid Sibelius edition can export the MusicXML you’d need to switch.",
  original: {
    intro:
      "Sibelius is Avid’s notation software. **You can change the full score and keep the players’ parts linked to it.** Which parts you can edit depends on your edition.",
    slides: [
      {
        src: "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
        alt: "Sibelius Ultimate with a score for two guitars open, showing notes and tablature under the Notations tools",
        caption:
          "The paid Ultimate edition showing a two-guitar score with standard notation and tablature.",
        source:
          "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
      },
    ],
    review: {
      intro:
        "**Change a note in the score and every linked part updates.** Sibelius Ultimate gives you the most control over how those parts look.",
      good: [
        "**It copes with last-minute changes.** A composer took four full-length musicals to the stage with it, through constant rewrites in rehearsal.",
        "**You can plan turns around rests.** Sibelius Ultimate can place a page break where the player has time to turn and print a warning for a difficult turn.",
      ],
      bad: [
        "**Sibelius First stops at eight staves.** Editing a larger ensemble score takes a paid edition.",
        "**Moving your work takes planning.** First can open MusicXML but can’t export it. Save a MusicXML copy in Artist or Ultimate while you still have access.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Sibelius was wonderful to use during those rigorous rehearsal schedules.",
          emphasis:
            "wonderful to use during those rigorous rehearsal schedules",
          source: "Conrad Askland, 2021, on four musicals",
          url: "https://conradaskland.com/why-i-use-sibelius-notation-software/",
        },
        {
          kind: "bad",
          text: "Trying to read a score exported from Musescore as MusicXML in Sibelius or vice versa feels worse than switching between Microsoft Office and other ostensibly compatible formats.",
          emphasis: "feels worse than switching between Microsoft Office",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=38460821",
        },
        {
          kind: "good",
          text: "I found Sibelius much easier to use…",
          emphasis: "much easier to use",
          source: "Hacker News, 2024, after years with Finale",
          url: "https://news.ycombinator.com/item?id=41364103",
        },
      ],
      link: ["Visit Sibelius", "https://www.avid.com/sibelius"],
      questions: [
        {
          q: "Can I send a score to a player who uses MuseScore Studio?",
          a: "**Send MusicXML if they need to edit it.** Avid lists MusicXML export in Artist and Ultimate.\n\nInclude a printout or PDF as a reference for the spacing and page breaks.",
          sources: [
            [
              "Avid’s guide to Sibelius editions",
              "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
            ],
          ],
        },
        {
          q: "Is Sibelius easier to use than MuseScore Studio?",
          a: "**It depends on what you know.** One longtime Finale user found Sibelius easier than Finale.\n\nSomeone who digitized family sheet music in Sibelius later wished they’d chosen MuseScore.",
          sources: [
            [
              "A former Finale user on Sibelius",
              "https://news.ycombinator.com/item?id=41364103",
            ],
            [
              "A user who regrets choosing Sibelius",
              "https://news.ycombinator.com/item?id=27044216",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    musescore: {
      keepsWindow: true,
      intro:
        "MuseScore Studio is a free, open-source app for writing sheet music. **There’s no limit of eight staves**, so a school band and a symphony get the same tools. In the clip, the blue line follows the first few bars of a piano study, then returns to the start.",
      slides: [
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-main.webp",
          alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with palettes of symbols on the left",
        },
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-parts.webp",
          alt: "The cello part of the Grosse Fuge in MuseScore Studio, with a tab for each of the four players",
        },
      ],
      review: {
        intro:
          "**MuseScore Studio suits teachers, arrangers and community groups**, because everyone can open the score without paying. You write it once, and each player gets a part linked to it.",
        clip: musescorePlay,
        good: [
          "**A change in the score reaches the parts.** Each player’s part opens in its own tab, linked to the full score. With a string quartet, you can switch straight to the cello part to see what that player will get.",
          "**You can hand out the parts in one go.** MuseScore Studio documents exporting each part as a separate PDF without a subscription.",
          "**You hear the notes as you enter them.** One musician singled out the playback and how quickly the notes appeared on the page.",
        ],
        bad: [
          "**Sketching can feel rigid.** One musician found it hard to experiment while keeping the right number of beats in every bar.",
          "**The page turns need your attention.** The Check page turns mod points out short rests, but you still have to move the breaks in each part.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I tried it first and then said, well, let me try the commercial products, they MUST be better, right? But for what I need, I actually like MuseScore better and went back to it",
            emphasis: "for what I need, I actually like MuseScore better",
            source: "Mastodon, 2026",
            url: "https://hachyderm.io/@constantorbit/117102052943709235",
          },
          {
            kind: "bad",
            text: "…muse score is incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar.",
            emphasis: "incredibly stubborn about making sure",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=33992469",
          },
          {
            kind: "good",
            text: "I've considered using Lilypond, but I really like the autoplay feature in Musescore, as well as the lack of delay between placing notes and seeing the result.",
            emphasis: "I really like the autoplay feature",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48905377",
          },
        ],
        questions: [
          {
            q: "Is MuseScore Studio really free?",
            a: "**Yes, all of it.** musescore.com is a separate website for sharing and downloading scores. You don’t need it to write, print or export your own.",
            sources: [
              [
                "MuseScore Studio on GitHub",
                "https://github.com/musescore/MuseScore/blob/v4.7.8/README.md",
              ],
            ],
          },
          {
            q: "Can I work with someone who still uses Sibelius?",
            a: "**Agree on who keeps the main copy.** Avid says Sibelius First can read MusicXML, but sending it back requires Artist or Ultimate.\n\nOne musician reported trouble moving a score both ways. Do the final layout in one app and share the printed parts.",
            sources: [
              [
                "Avid’s guide to what each edition can export",
                "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
              ],
              [
                "A user on moving files both ways",
                "https://news.ycombinator.com/item?id=38460821",
              ],
            ],
          },
        ],
      },
    },
    lilypond: {
      intro:
        "LilyPond is a free, open-source program that engraves music from text you type, and Frescobaldi is an editor made for typing that text. **There is no clicking notes onto a staff.**",
      slides: [
        {
          src: "/store-preview/guides/sibelius/score-frescobaldi.webp",
          alt: "A Bach chorale typed as text on the left in Frescobaldi, with the finished one-page score on the right",
        },
        {
          src: "/store-preview/guides/sibelius/prelude-frescobaldi.webp",
          alt: "Chopin’s Prelude in C minor as LilyPond text on the left in Frescobaldi, with the finished one-page piano score on the right",
        },
      ],
      review: {
        intro:
          "**LilyPond suits people who like working in text** and will revise the same piece many times. You write notes as letters and words, then LilyPond turns them into the printed page.",
        good: [
          "**One text file feeds the score and every part.** Change a note once, and it changes in the full score and in the player’s part.",
          "**The printed page is the main job.** LilyPond aims for the look of traditional classical engraving. It can also keep page turns to long rests, or to places you mark.",
          "**Nothing is held back for a paid edition.** There’s no stave limit, and both LilyPond and its Frescobaldi editor are free.",
        ],
        bad: [
          "**You type music, you don’t click it in.** Frescobaldi is a text editor for LilyPond files, where clicking a note moves the cursor to its text. People who sketch by ear with the mouse will feel this every day.",
          "**Expect to repair scores you move in.** Most scores we tried had mistakes such as missing ties or words under the wrong note, and some gave no page at all. Sending a score back out as MusicXML is still experimental.",
          "**You check the page by making it again.** You type, run LilyPond, fix any errors and run it again to see the new page.",
        ],
        questions: [
          {
            q: "Can someone using Sibelius or MuseScore Studio edit my LilyPond score?",
            a: "**Send a PDF or a MIDI file if they only need to read or hear it. Test MusicXML first if they need to edit it.**\n\nFrescobaldi calls its MusicXML export experimental. LilyPond itself makes a MIDI file from a score, which has no sound in it until another program plays it.",
            sources: [
              [
                "Frescobaldi on GitHub",
                "https://github.com/frescobaldi/frescobaldi/blob/v4.0.8/README.md",
              ],
              [
                "LilyPond’s Notation Reference, Creating MIDI output",
                "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/input.itely",
              ],
            ],
          },
          {
            q: "Who is typed notation actually for?",
            a: "**It suits people who revise the same file many times and want the printed page to stay put.** The same named music can feed the full score and a transposed part, which helps when a change has to reach every part.\n\nIf you start a piece by clicking notes to hear if they work, MuseScore Studio is the closer move from Sibelius.",
            sources: [
              [
                "LilyPond’s Introduction, Orchestral parts",
                "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/web/introduction.itexi",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can another app open my Sibelius score?",
    table: {
      takeaway:
        "**Neither free app opens .sib files.** Export MusicXML while you still have a paid Sibelius edition, since Sibelius First can’t export it.",
      columns: ["MusicXML score in", "Parts from the score", "What to expect"],
      rows: [
        {
          app: "Sibelius",
          cells: [
            { status: "verified", text: "First reads MusicXML" },
            { status: "partial", text: "Full part control in Ultimate" },
            "**First can’t export MusicXML**; Artist and Ultimate can. Avid’s own pages disagree on whether the free edition can edit parts at all.",
          ],
        },
        {
          app: "MuseScore Studio",
          cells: [
            { status: "partial", text: "41 of 63 scores matched" },
            { status: "verified", text: "Parts linked in tabs" },
            "**Check the rhythm before rehearsing.** Four scores lost only lyrics. The other 18 that didn’t match required ignoring warnings and changed note lengths.",
          ],
        },
        {
          app: "LilyPond and Frescobaldi",
          cells: [
            { status: "partial", text: "2 of 63 scores matched" },
            { status: "verified", text: "One file feeds all parts" },
            "**A PDF can still have the wrong rhythms.** LilyPond produced 55 PDFs, but only two matched the source. Eight scores failed during page breaking.",
          ],
        },
      ],
    },
    body: "**Imported page turns can shift mid-phrase.** Different fonts and spacing move breaks away from rests, and MuseScore Studio’s Check page turns mod flags the short rests left behind.",
    evidence: {
      label: "MuseScore Studio’s MusicXML guide",
      href: "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    },
  },
  outside: [
    {
      id: "lilypond",
      name: "LilyPond and Frescobaldi",
      icon: "lilypond.png",
      href: "https://lilypond.org/",
      action: "Visit LilyPond",
    },
  ],
};
