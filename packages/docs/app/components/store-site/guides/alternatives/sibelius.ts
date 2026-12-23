import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibeliusAlternatives: AlternativesGuide = {
  slug: "sibelius",
  lead: "Sibelius and MuseScore Studio both turn a full score into parts for each player. MuseScore Studio does it for free, but **can you move your score and still turn the page during a rest?**",
  overview:
    "Choose MuseScore Studio if you teach, arrange for a school or community group, or write for more than eight staves without wanting to pay for it. **Stay with Sibelius if a publisher, copyist or ensemble expects Sibelius files**, or your parts are already approved and in rehearsal.",
  original: {
    intro:
      "Sibelius is Avid’s notation software. **You can change the full score and keep the players’ parts linked to it.** Which parts you can edit depends on your edition.",
    slides: [
      {
        src: "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
        alt: "Sibelius Ultimate with a score for two guitars open, showing notes and tablature under the Notations tools",
        caption:
          "Two guitar parts in Sibelius Ultimate, the paid edition with the most features. This is Avid’s own picture. Sibelius is a trademark of Avid, which has no connection to this guide.",
        source:
          "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
      },
    ],
    review: {
      intro:
        "If the conductor wants a change on the morning of a concert, you can make it in the score and check the affected parts. Avid’s guide lists the most control over those parts in Sibelius Ultimate.",
      good: [
        "**It copes with last-minute changes.** A composer took four full-length musicals to the stage with it, through constant rewrites in rehearsal.",
        "**You can plan turns around rests.** Avid’s guide says Sibelius Ultimate can place a page break where the player has time to turn and print a warning for a difficult turn.",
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
      intro:
        "MuseScore Studio is a free, open-source notation app for Mac, Windows and Linux. **The same free edition handles more than eight staves**, so a school band and a symphony get the same tools.",
      slides: [
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-main.webp",
          alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with palettes of symbols on the left",
          caption:
            "Beethoven’s Grosse Fuge in MuseScore Studio, on the page as it will print. Score from OpenScore, free to reuse under CC0.",
        },
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-parts.webp",
          alt: "The cello part of the Grosse Fuge in MuseScore Studio, with a tab for each of the four players",
          caption:
            "MuseScore Studio made all four players’ parts from the same score. Each one opens in its own tab, and this is the cello’s.",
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
          "In MuseScore Studio, the conductor and the players can all use the same free app. Open a part in its own tab and check where that player will have to turn the page.",
        good: [
          "**A change in the score reaches the parts.** We made all four players’ parts from Beethoven’s Grosse Fuge and could switch from the score to the cello part in a tab.",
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
  },
};
