import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibeliusAlternatives: AlternativesGuide = {
  slug: "sibelius",
  lead: "Sibelius and MuseScore Studio both turn a full score into parts for each player. MuseScore Studio does it for free, but **can you move your score and still turn the page during a rest?**",
  overview:
    "Choose MuseScore Studio if you teach, arrange for a school or community group, or write for more than eight staves without wanting to pay for it. **Stay with Sibelius if a publisher, copyist or ensemble expects Sibelius files**, or your parts are already approved and in rehearsal.",
  original: {
    intro:
      "Sibelius is Avid’s notation software, used to write, print and hand out sheet music. **Its strength is a working habit**: number pad, keyboard, next bar, without your hands ever leaving home.",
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
        "Sibelius works on the score as a finished page. You type or play the notes, and it keeps the page and the players’ parts up to date around you. Editing a score with more than eight staves takes a paid edition, and the free one can’t export MusicXML or PDF, so save those copies before a paid plan ends.",
      good: [
        "**It copes with last-minute changes.** A composer took four full-length musicals to the stage with it, through constant rewrites in rehearsal.",
        "**It won over a longtime Finale user.** After years with Finale, they found Sibelius much easier to use.",
      ],
      bad: [],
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
          q: "Is Sibelius on the iPad good enough by itself?",
          a: "**It depends on the job.** Two reviewers found it useful for first drafts or for putting in notes on the go. Others report crashes and lost work, so keep the computer version for anything that matters.",
          sources: [
            [
              "US reviews of the iPhone and iPad app",
              "https://apps.apple.com/us/app/id1503221259?see-all=reviews",
            ],
            [
              "UK reviews of the iPhone and iPad app",
              "https://apps.apple.com/gb/app/id1503221259?see-all=reviews",
            ],
          ],
        },
        {
          q: "Is Sibelius easier to use than MuseScore Studio?",
          a: "**Not for everyone.** One person copied out more than 1,600 pages in Sibelius and wished they’d used MuseScore Studio, which they found easier and cleaner.",
          sources: [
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
          "With MuseScore Studio you get the whole app for nothing, so a class or a choir can all use the same one. You put in notes with the mouse, the keyboard or a piano, and hear them straight back. One teacher had used it every day for ten years. If you’re coming from Sibelius, give your fingers a few weeks.",
        good: [],
        bad: [
          "**It’s strict about full bars.** Every bar has to add up, and adding a note doesn’t push the rest of the music along. Two people say they sketch in Guitar Pro first and finish in MuseScore Studio.",
          "**The better sounds need a second app.** On Windows and Mac, the ones called MuseSounds come through Muse Hub.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've considered using Lilypond, but I really like the autoplay feature in Musescore, as well as the lack of delay between placing notes and seeing the result.",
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
            a: "**Yes, but agree on who keeps the main copy.** You’d trade MusicXML files. The free Sibelius can open one, but they need a paid edition to send you one. One person says going back and forth between the two went badly. Send the notes across once and do the layout in one app.",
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
