import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchAlternatives: AlternativesGuide = {
  slug: "pitch",
  lead: "Pitch made good-looking team decks feel easy, and it tells you who read them. Open Slide has a stranger offer: your own AI agent builds the deck, and the result is a folder of files you own. Is that freedom, or just more work?",
  overview:
    "Pitch gives you designed templates, lets a team edit together and shows you who read the deck. Open Slide has no template gallery. Your AI agent writes the slides, and you keep the files. **It suits people who make decks on their own and already use Claude Code or Codex.**",
  original: {
    intro:
      "Pitch is an online presentation app for teams that send decks to investors, clients and partners.",
    slides: [
      {
        src: "/store-preview/guides/pitch/galaxy-pitch.webp",
        alt: "A NASA galaxy slide in Pitch for Mac, with thumbnails on the left and a few tools around the slide.",
        caption:
          "Pitch keeps slides on the left and a few controls around the page. This deck was imported from PowerPoint.",
      },
      {
        src: "/store-preview/guides/pitch/edit-pitch.webp",
        alt: "The title of the galaxy slide selected in Pitch, with a small text toolbar above it.",
        caption: "Pitch puts a small toolbar above whatever text you click.",
      },
      {
        src: "/store-preview/guides/pitch/cover-pitch.webp",
        alt: "The imported NASA cover in Pitch, with a message where the telescope picture should be.",
        caption:
          "Pitch couldn’t import the big telescope picture on this PowerPoint cover, and the black background turned cream. The logo and title came through.",
      },
    ],
    review: {
      intro:
        "Pitch opens on templates that already look designed, so you spend your time filling them in. A few controls sit around the page, and teammates can work in the same deck. When it’s ready, you send a link.",
      good: [
        "**It’s hard to make an ugly slide.** People who aren’t designers like that the ready-made slides, charts and tables steer them away from bad choices.",
        "**One person can set the look for everyone.** Fix the fonts and colors once, and the rest of the team can write without redesigning anything.",
        "**You learn what happened after you hit send.** The Team plan and above show visits and the time people spent on each slide, so you know which page to talk about when you follow up.",
      ],
      bad: [
        "**Paid plans jump as soon as there are two of you.** Plus covers one person. If two people need PowerPoint export or their own fonts, that’s Team, at $19 a month each in the US, paid yearly.",
        "**Your phone is for reviewing, not making.** You can comment, change notes and play a deck, but you can’t create or edit slides. iPad users have been asking for a proper app for years.",
        "**Some people struggled to cancel.** Four reviewers describe trouble with it. One kept being charged, and another saw an attempted charge. Get the cancellation in writing and check your next statement.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Pitch was exactly what I needed: a set of pre-defined slides, graphs, tables which don't allow someone like me to make bad decisions doing presentation",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=24837362",
        },
        {
          kind: "good",
          text: "Default going into Pitch are beautiful slides, which are fun to work on because it makes it easy to make them beautiful.",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=24840535",
        },
        {
          kind: "good",
          text: "my favourite part is just commenting on slides on the go, and assigning to myself to work on when I get back to my desk",
          source: "App Store, 2021",
          url: "https://apps.apple.com/us/app/id1551335606?see-all=reviews",
        },
        {
          kind: "bad",
          text: "There are zero mobile editing features, which makes the software effectively useless",
          source: "App Store, 2026, on the phone app",
          url: "https://apps.apple.com/us/app/id1551335606?see-all=reviews",
        },
        {
          kind: "bad",
          text: "Doesn’t work on iPad, it just signposts you to the browser",
          source: "App Store, 2025",
          url: "https://apps.apple.com/gb/app/id1551335606?see-all=reviews",
        },
      ],
      link: ["Visit Pitch", "https://pitch.com/"],
      questions: [
        {
          q: "Can I get my decks out of Pitch if I leave?",
          a: "**Yes, one at a time.** PDF works on every plan, with a small watermark on the free one. PowerPoint needs a paid plan, so check that yours includes it. Animations are lost, and videos you uploaded turn into still pictures.",
          sources: [
            [
              "Pitch on PDF export",
              "https://help.pitch.com/en/articles/3551638-export-a-presentation-to-pdf",
            ],
            [
              "Pitch on PowerPoint export",
              "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
            ],
          ],
        },
        {
          q: "Can I edit a Pitch deck on my phone or iPad?",
          a: "**No, not in the phone app.** It’s for comments, speaker notes and playing the deck. On an iPad, one reviewer says Pitch sends you to the browser.",
          sources: [
            [
              "Pitch on its phone app",
              "https://help.pitch.com/en/articles/5695595-review-presentations-on-mobile",
            ],
            [
              "Pitch’s App Store reviews",
              "https://apps.apple.com/gb/app/id1551335606?see-all=reviews",
            ],
          ],
        },
        {
          q: "Will my PowerPoint decks import cleanly into Pitch?",
          a: "**Yes, mostly, if they’re widescreen.** Text, tables, charts and notes come in. Animations, headers, your own fonts and videos stored in the file don’t. Pitch puts a yellow box wherever something couldn’t come across.",
          sources: [
            [
              "Pitch on importing",
              "https://help.pitch.com/en/articles/4615453-import-a-presentation",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    openslide: {
      intro:
        "Open Slide is a free slide maker where an AI agent writes each slide as code and the finished deck belongs to you.",
      slides: [
        {
          src: "/store-preview/guides/pitch/cover-openslide.webp",
          alt: "The NASA cover slide open in Open Slide, with page thumbnails on the left and the Format panel on the right.",
          caption:
            "Open Slide keeps the pages, the slide and one formatting panel in view.",
        },
        {
          src: "/store-preview/guides/pitch/galaxy-openslide.webp",
          alt: "A galaxy slide with a white title in the Open Slide editor.",
          caption:
            "Open Slide shows each slide at full size while you retype or move things on it.",
        },
        {
          src: "/store-preview/guides/pitch/edit-openslide.webp",
          alt: "The galaxy slide in Open Slide with one word of the title selected and its font settings open.",
          caption:
            "Open Slide lets you click a word and retype or resize it. Installed from a terminal, it also takes comments for your agent.",
        },
        {
          src: "/store-preview/guides/pitch/overview-openslide.webp",
          alt: "All the slides of the NASA deck in a grid in Open Slide.",
          caption: "Open Slide’s overview shows the whole deck at once.",
        },
        {
          src: "/store-preview/guides/pitch/presenter-openslide.webp",
          alt: "Open Slide presenter view with the current slide, the next slide, notes and a timer.",
          caption:
            "Open Slide’s presenter view puts the next slide, your notes and a timer in front of you.",
        },
        {
          src: "/store-preview/guides/pitch/export-openslide.webp",
          alt: "The download menu in Open Slide with web page, PDF and PowerPoint choices.",
          caption: "Open Slide exports a web page, a PDF or a PowerPoint file.",
        },
      ],
      review: {
        intro:
          "With Open Slide there’s no template gallery to browse. You tell your AI agent what the deck is for, watch it build the pages in your browser and point at what you’d change. It works on your own computer, one person at a time.",
        good: [
          "**You own the whole deck.** It’s a folder of files on your computer, not a page in someone’s service. You can copy it, keep old versions and put it online wherever you like.",
          "**Feedback goes straight to the one doing the work.** Click a heading, leave a note, and your agent handles all the notes in one go.",
          "**There’s no paid plan.** Google Fonts, video, PDFs without a watermark and PowerPoint export are all included. PowerPoint export has gaps, though: animations drop out, line breaks get fixed in place, and tables are hard to edit afterwards.",
        ],
        bad: [
          "**You won’t know if anyone read it.** Once you send the deck, that’s it. If you follow up with investors based on who opened what, you’ll miss Pitch on the first day.",
          "**It isn’t built for a team.** Nobody can join you in a slide. If several people review one deck, it doesn’t even show who left which comment.",
          "**Check every page yourself.** Your agent can only look at its own slides if it has a browser tool. Without one, text can run past the edge unnoticed. Pitch’s templates make that harder to do.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "When several people review a deck on the same self-hosted Open Slide instance, it’s hard to tell who left each comment.",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/643",
          },
          {
            kind: "bad",
            text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation…",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/731",
          },
        ],
        questions: [
          {
            q: "Can I send an Open Slide deck to someone who doesn’t have it?",
            a: "**Yes, as a PDF, a PowerPoint file or a link.** For a link, you put the deck on a web host yourself, such as Netlify or Vercel. That’s more work than Pitch, where you copy a link.",
            sources: [
              [
                "Open Slide on exporting",
                "https://open-slide.dev/docs/core-feature/export",
              ],
              [
                "Open Slide’s list of changes",
                "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
              ],
            ],
          },
          {
            q: "Can I keep my brand’s look in Open Slide?",
            a: "**Yes.** You can add your logo, pick fonts and colors for the whole deck, and save a theme for your agent to follow next time.",
            sources: [
              [
                "Open Slide’s documentation",
                "https://github.com/open-slide/open-slide#readme",
              ],
              [
                "Open Slide on themes",
                "https://open-slide.dev/docs/core-feature/themes",
              ],
            ],
          },
          {
            q: "Do I have to pay for AI to use Open Slide?",
            a: "**It depends on your agent.** Open Slide itself is free, and you can edit a deck by hand without AI. To have slides made for you, it uses the Claude Code or Codex login you already have.",
            sources: [
              [
                "Open Slide’s documentation",
                "https://github.com/open-slide/open-slide#readme",
              ],
            ],
          },
        ],
      },
    },
  },
};
