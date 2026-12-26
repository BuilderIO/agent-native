import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibeliusAlternatives: AlternativesGuide = {
  slug: "sibelius",
  credits: [
    {
      text: "MuseScore Studio picture: Score from OpenScore, free to reuse under CC0.",
    },
    {
      text: "MuseScore Studio picture: The Check page turns mod flags short rests in the first violin part. Check those spots before printing so the player has time to turn the page.",
    },
    {
      text: "Picture: Avid",
      href: "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
    },
    {
      text: "Sibelius is a trademark of Avid, which has no connection to this guide.",
    },
    {
      text: "Sibelius picture: This is Sibelius Ultimate, the paid edition with the most features.",
    },
  ],
  lead: "Sibelius, MuseScore Studio and LilyPond all turn a full score into parts for each player. **MuseScore Studio works much like Sibelius, for free. In LilyPond you type the music as text.** Can you move your score, and will the page still turn during a rest?",
  overview:
    "MuseScore Studio works much like Sibelius and is free at any size, from a school band to more than eight staves, with notes clicked or tapped onto the page. LilyPond with Frescobaldi turns text you type into the printed page, which suits people who care most about how that page looks. The risk in switching is in the files: a score another person must edit needs MusicXML from a paid Sibelius edition, and MusicXML moved into LilyPond often needs repair. Sibelius files are what a publisher, copyist or ensemble may expect, and parts already approved and in rehearsal stay in their original files.",
  original: {
    intro:
      "Sibelius is Avid’s notation software. **You can change the full score and keep the players’ parts linked to it.** Which parts you can edit depends on your edition.",
    slides: [
      {
        src: "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
        alt: "Sibelius Ultimate with a score for two guitars open, showing notes and tablature under the Notations tools",
        caption:
          "This is Sibelius Ultimate, the paid edition with the most features. Sibelius is a trademark of Avid, which has no connection to this guide.",
        source:
          "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
      },
    ],
    review: {
      intro:
        "If the conductor wants a change on the morning of a concert, you can make it in the score and check the affected parts. Sibelius Ultimate gives the most control over those parts.",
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
          source: "Conrad Askland, 2021, on four musicals",
          url: "https://conradaskland.com/why-i-use-sibelius-notation-software/",
        },
        {
          kind: "good",
          text: "I found Sibelius much easier to use…",
          source: "Hacker News, 2024, after years with Finale",
          url: "https://news.ycombinator.com/item?id=41364103",
        },
      ],
      link: ["Visit Sibelius", "https://www.avid.com/sibelius"],
      questions: [
        {
          q: "Can I send a score to a player who uses MuseScore Studio?",
          a: "**Send MusicXML if they need to edit it.** Avid lists MusicXML export in Artist and Ultimate. Include a printout or PDF as a reference for the spacing and page breaks.",
          sources: [
            [
              "Avid’s guide to Sibelius editions",
              "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
            ],
          ],
        },
        {
          q: "Is Sibelius easier to use than MuseScore Studio?",
          a: "**It depends on what you know.** One longtime Finale user found Sibelius easier than Finale. Someone who digitized family sheet music in Sibelius later wished they’d chosen MuseScore.",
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
        "MuseScore Studio is a free, open-source notation app for Mac, Windows and Linux. **The same free edition handles more than eight staves**, so a school band and a symphony get the same tools.",
      slides: [
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-main.webp",
          alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with palettes of symbols on the left",
          caption: "Score from OpenScore, free to reuse under CC0.",
        },
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-parts.webp",
          alt: "The cello part of the Grosse Fuge in MuseScore Studio, with a tab for each of the four players",
        },
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-page-turns.webp",
          alt: "The Check page turns mod open over the first violin part in MuseScore Studio, listing turns with too little rest",
          caption:
            "The Check page turns mod flags short rests in the first violin part. Check those spots before printing so the player has time to turn the page.",
        },
      ],
      review: {
        intro:
          "In MuseScore Studio, the conductor and the players can all use the same free app, and each player’s part shows where they will have to turn the page.",
        good: [
          "**A change in the score reaches the parts.** Each player’s part opens in its own tab, linked to the full score. We made all four parts from Beethoven’s Grosse Fuge and could switch straight to the cello part.",
          "**You can hand out the parts in one go.** The MuseScore handbook explains how to export each part as a separate PDF without a subscription.",
          "**You hear the notes as you enter them.** One musician singled out the playback and how quickly the notes appeared on the page.",
        ],
        bad: [
          "**Sketching can feel rigid.** One musician found it hard to experiment while keeping the right number of beats in every bar.",
          "**The page turns need your attention.** The Check page turns mod points out short rests. You decide where to move the breaks in each part.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've considered using Lilypond, but I really like the autoplay feature in Musescore, as well as the lack of delay between placing notes and seeing the result.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48905377",
          },
          {
            kind: "bad",
            text: "…muse score is incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar.",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=33992469",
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
            a: "**Agree on who keeps the main copy.** Avid says Sibelius First can read MusicXML, but sending it back requires Artist or Ultimate. One musician reported trouble moving a score both ways. Do the final layout in one app and share the printed parts.",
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
        "LilyPond is a free, open-source program that engraves music from **text you type**, and Frescobaldi is an editor made for typing that text. **There is no clicking notes onto a staff.**",
      slides: [
        {
          src: "/store-preview/guides/sibelius/score-frescobaldi.webp",
          alt: "A Bach chorale typed as text on the left in Frescobaldi, with the finished one-page score on the right",
          caption: "The music is Bach’s “Aus meines Herzens Grunde”.",
        },
        {
          src: "/store-preview/guides/sibelius/prelude-frescobaldi.webp",
          alt: "Chopin’s Prelude in C minor as LilyPond text on the left in Frescobaldi, with the finished one-page piano score on the right",
          credit: {
            text: "Notes: Magnus Lewis-Smith, Mutopia Project, CC0",
            href: "https://github.com/MutopiaProject/MutopiaProject",
          },
        },
      ],
      review: {
        intro:
          "This is the big difference from Sibelius and MuseScore Studio. You write notes as letters and words in a text file, then LilyPond turns that text into the printed page.",
        good: [
          "**One text file feeds the score and every part.** Score and parts come from a single input file, so changing a note always affects the score and parts.",
          "**The printed page is the main job.** Its engraving aims at traditional classical-music layout, and with page-turn breaking on, breaks fall only where you mark a suitable place or where a long section without notes is found.",
          "**Nothing is held back for a paid edition.** Both parts are free software with no stave limit, and Frescobaldi is designed to run on Linux, macOS and Windows.",
        ],
        bad: [
          "**You type music, you don’t click it in.** Frescobaldi is a text editor for LilyPond files. Clicking a note moves the cursor to its text. People who sketch by ear with the mouse will feel this every day.",
          "**Expect to repair scores you move in.** Only one of the 20 MusicXML scores we put through LilyPond’s converter came out right. Fifteen had mistakes such as missing ties or words under the wrong note, and four gave no page at all. Frescobaldi imports with LilyPond’s tools too, and its own MusicXML export is experimental.",
          "**You check the page by making it again.** Frescobaldi’s own workflow is type, press the keys to run LilyPond, fix errors, then run it again to see the new page.",
        ],
        questions: [
          {
            q: "Can someone using Sibelius or MuseScore Studio edit my LilyPond score?",
            a: "**Send a PDF or a MIDI file if they only need to read or hear it. Test MusicXML first if they need to edit it.** Frescobaldi calls its MusicXML export experimental. LilyPond itself makes a MIDI file from a score, which has no sound in it until another program plays it.",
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
            a: "**It suits people who revise the same file many times and want the printed page to stay put.** The same named music can feed the full score and a transposed part, which helps when a change has to reach every part. If you start a piece by clicking notes to hear if they work, MuseScore Studio is the closer move from Sibelius.",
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
        "Export MusicXML and a PDF reference before a paid Sibelius edition ends, and test one real score first.",
      columns: ["MusicXML score in", "Parts from the score", "What to expect"],
      rows: [
        {
          app: "Sibelius",
          cells: [
            { status: "verified", text: "First reads MusicXML" },
            { status: "partial", text: "Full part control in Ultimate" },
            "First can’t export MusicXML; Artist and Ultimate can. Avid’s own pages disagree on whether the free edition can edit parts at all.",
          ],
        },
        {
          app: "MuseScore Studio",
          cells: [
            { status: "verified", text: "Opens MusicXML" },
            { status: "verified", text: "Parts linked in tabs" },
            "Free at any size. The Check page turns mod points out short rests, but you still move the breaks yourself. Check where words and dynamics land after importing MusicXML. In a score from an earlier version of MuseScore, “sempre” ended up on top of “pp”. We haven’t tried a file from Sibelius.",
          ],
        },
        {
          app: "LilyPond and Frescobaldi",
          cells: [
            { status: "partial", text: "Mostly needs repair" },
            { status: "verified", text: "One file feeds all parts" },
            "Of 20 MusicXML scores, 1 came out right, 15 had mistakes and 4 gave no page.",
          ],
        },
      ],
    },
    body: "**Compare each part with the printed original.** Imported breaks can move with different fonts and spacing, so a turn that fell on a rest can land mid-phrase. Check the flagged short rests in each part.",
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
