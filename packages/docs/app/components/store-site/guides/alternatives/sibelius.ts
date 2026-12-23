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
        "Sibelius works on the score as a finished page. You type or play the notes, and it keeps the page and the players’ parts up to date around you. It rewards people who stay with it, and the licensing can test their patience.",
      good: [
        "**It copes with last-minute changes.** A composer took four full-length musicals to the stage with it, through constant rewrites in rehearsal.",
        "**It feels natural once you know it.** One person took a long time to get used to it and now doesn’t want to learn anything else.",
      ],
      bad: [
        "**Getting into your own copy can be the hard part.** One subscriber of several years couldn’t get Avid Link, the app that handles licenses, to accept their activation ID.",
        "**Scores with more than eight staves cost money to edit.** Avid’s guide says the free edition opens bigger scores, but only to read. It can’t export MusicXML or PDF either, so save those copies before a paid plan ends.",
        "**A new computer can force a decision.** One person couldn’t put their old version on theirs, and moved to MuseScore Studio instead of subscribing.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I've tried many other IDEs (MuseScore, Finale, etc) and Sibelius is the most flexible with the most intuitive interface IMO.",
          source: "Bluesky, 2025, after trying MuseScore and Finale",
          url: "https://bsky.app/profile/lillypip.bsky.social/post/3lxxe3qvjnc2i",
        },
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
        {
          kind: "bad",
          text: "It is shocking that your product is this dysfunctional.",
          source: "Bluesky, 2026, on activating it",
          url: "https://bsky.app/profile/andrewrbutler.bsky.social/post/3mcnf7w3ftk2k",
        },
        {
          kind: "bad",
          text: "Also the multiple accounts that you need to have is just annoying as hell…",
          source: "Bluesky, 2026, on Avid",
          url: "https://bsky.app/profile/trombonafide.bsky.social/post/3mgw2bimaqs2f",
        },
      ],
      link: ["Visit Sibelius", "https://www.avid.com/sibelius"],
      questions: [
        {
          q: "Is Sibelius on the iPad good enough by itself?",
          a: "**It depends on the job.** Two reviewers found it useful for first drafts or for putting in notes on the go. Crashes and lost work are the most common complaint in the reviews we read, so keep the computer version for anything that matters.",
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
          a: "**It depends on what you learned first.** One person who tried both finds Sibelius more intuitive. Another copied out more than 1,600 pages in Sibelius and wished they’d used MuseScore Studio, which they found easier and cleaner.",
          sources: [
            [
              "A user who prefers Sibelius",
              "https://bsky.app/profile/lillypip.bsky.social/post/3lxxe3qvjnc2i",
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
          "With MuseScore Studio you get the whole app for nothing, so a class or a choir can all use the same one. You put in notes with the mouse, the keyboard or a piano, and hear them straight back. If you’re coming from Sibelius, give your fingers a few weeks.",
        good: [
          "**It holds up over years of work.** One teacher had used it daily for a decade. Another musician’s symphony orchestra used it for its sheet music.",
          "**The free sounds are worth having.** A game maker used them for their music and found them convincing.",
          "**You can turn a score into a video.** One composer used the new video export for a finished piece, with no extra steps.",
        ],
        bad: [
          "**It’s strict about full bars.** Every bar has to add up, and adding a note doesn’t push the rest of the music along. Two people say they sketch in Guitar Pro first and finish in MuseScore Studio.",
          "**The better sounds need a second app.** On Windows and Mac, the ones called MuseSounds come through Muse Hub. In 2024, one person said something went wrong at every update, though they got it working again.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Just as easy to use as any of the big paid notation software while also being completely free.",
            source: "Bluesky, 2025, from a former Finale user",
            url: "https://bsky.app/profile/jamesareillymusic.bsky.social/post/3lfzshx5sds2h",
          },
          {
            kind: "good",
            text: "I've considered using Lilypond, but I really like the autoplay feature in Musescore, as well as the lack of delay between placing notes and seeing the result.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48905377",
          },
          {
            kind: "good",
            text: "Found I preferred it (not just because it was free!)",
            source: "Bluesky, 2025, after Sibelius and Finale",
            url: "https://bsky.app/profile/girlinbluemusic.bsky.social/post/3lf4n7gt6xc2h",
          },
          {
            kind: "bad",
            text: "Visually it looks fine, industry standard, but note entry and editing is weirdly cumbersome.",
            source: "Bluesky, 2026, after three other programs",
            url: "https://bsky.app/profile/iamed2.bsky.social/post/3mo7xht2vj22x",
          },
          {
            kind: "bad",
            text: "every update something goes wrong…",
            source: "Bluesky, 2024, on Muse Hub",
            url: "https://bsky.app/profile/weikie.bsky.social/post/3lbrkx5gr622q",
          },
        ],
        questions: [
          {
            q: "Is MuseScore Studio really free?",
            a: "**Yes, all of it.** The subscription people complain about belongs to musescore.com, a website for sharing and downloading scores. You don’t need it to write, print or export your own.",
            sources: [
              [
                "MuseScore Studio on GitHub",
                "https://github.com/musescore/MuseScore/blob/v4.7.8/README.md",
              ],
              [
                "A musescore.com customer",
                "https://bsky.app/profile/icepr1ncess.bsky.social/post/3n3muz7trqk22",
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
