import { clipSlide, openslideDeck, openslideNotes } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchAlternatives: AlternativesGuide = {
  slug: "pitch",
  credits: [
    {
      text: "NASA galaxy pictures: “Expanding Our View”, NASA and STScI",
      href: "https://svs.gsfc.nasa.gov/14175",
    },
    {
      text: "Open Slide picture: This is Open Slide’s Agent-Native version.",
    },
  ],
  lead: "**Pitch** can tell you which slide a client lingered on. For a free replacement, **DeckCraft** opens PowerPoint files on your own computer, while **Open Slide** saves the talk as files you can publish on your own site. DeckCraft sends a file, and we couldn’t confirm visit tracking in Open Slide.",
  overview:
    "Pitch hosts your deck and tracks visits. **DeckCraft opens and saves PowerPoint files.** Open Slide lets you publish the deck on your own site, and its documentation explains how to export the talk as a web page. Moving an existing Pitch deck means exporting it first, and animations and uploaded videos won’t survive that trip.",
  original: {
    intro:
      "Pitch is an online presentation app for teams that send decks to investors, clients and partners.",
    slides: [
      {
        src: "/store-preview/guides/pitch/galaxy-pitch.webp",
        alt: "A NASA galaxy slide in Pitch for Mac, with thumbnails on the left and a few tools around the slide.",
      },
      {
        src: "/store-preview/guides/pitch/edit-pitch.webp",
        alt: "The title of the galaxy slide selected in Pitch, with a small text toolbar above it.",
      },
    ],
    review: {
      intro:
        "Pitch opens on templates that already look designed, so you spend your time filling them in. Teammates can work in the same deck, and when it’s ready, you send a link.",
      good: [
        "**It’s hard to make an ugly slide.** One person likes that the ready-made slides, charts and tables steer them away from bad choices.",
        "**One person can set the look for everyone.** Fix the fonts and colors once, and the rest of the team can write without redesigning anything.",
        "**You learn what happened after you hit send.** The Team plan and above show visits and the time people spent on each slide, so you know which page to talk about when you follow up.",
      ],
      bad: [
        "**Paid plans jump as soon as there are two of you.** Plus covers one person. If two people need PowerPoint export or their own fonts, that’s Team, at $19 a month each in the US, paid yearly.",
        "**Your phone is for reviewing, not making.** You can comment, change notes and play a deck, but you can’t create or edit slides.",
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
          q: "Can I edit a Pitch deck on my phone?",
          a: "**No, not in the phone app.** It’s for comments, speaker notes and playing the deck.",
          sources: [
            [
              "Pitch on its phone app",
              "https://help.pitch.com/en/articles/5695595-review-presentations-on-mobile",
            ],
          ],
        },
        {
          q: "Will my PowerPoint decks import cleanly into Pitch?",
          a: "**Check the pictures even in a widescreen deck.** Pitch dropped the telescope photo from our NASA cover and changed the background from black to cream. Pitch also warns that animations and embedded videos won’t come across.",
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
    deckcraft: {
      keepsWindow: true,
      intro:
        "DeckCraft is a free slide editor that opens PowerPoint files, looks like PowerPoint and saves back to the same format. You don’t need an account.",
      slides: [
        {
          src: "/store-preview/apps/deckcraft-clip.webp",
          alt: "DeckCraft open on a travel slideshow, with thumbnails on the left and the title slide in the middle.",
        },
        {
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft.",
        },
      ],
      review: {
        intro:
          "The pictures here show DeckCraft for Mac. Get installs the web edition, which can’t use the fonts installed on your computer. That matters if you have to match a company template.",
        good: [
          "**The controls feel familiar.** Click a heading to edit it right on the slide, hide a slide without deleting it, and leave comments in the deck, as in PowerPoint.",
          "**Your PowerPoint files stay PowerPoint files.** DeckCraft opens and saves PPTX files, and it’s free. In Pitch, PowerPoint export needs a paid plan.",
          "**There’s nothing to sign up for, and no AI built in.** The desktop app works on your own computer. You can connect an AI agent if you want one.",
        ],
        bad: [
          "**There’s no hosted link, and it can’t tell you who viewed your deck.** You send a file or a PDF. If you follow up based on who read which slide, stay with Pitch.",
          "**Teammates take turns with the file.** DeckCraft has no live editing yet. Its makers are working on it.",
          "**It’s an early version, so rehearse the show.** DeckCraft’s makers call it alpha software. People have reported private notes visible in a shared screen.",
        ],
        quotes: [
          {
            kind: "good",
            text: "And it's much better at opening pptx files…",
            source:
              "Hacker News, 2026, comparing DeckCraft with LibreOffice and OnlyOffice",
            url: "https://news.ycombinator.com/item?id=50820435",
          },
          {
            kind: "bad",
            text: "Transitions appear stuttery, laggy, and less fluid than expected.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/deckcraft/issues/1624",
          },
        ],
        questions: [
          {
            q: "Can DeckCraft open a deck I made in Pitch?",
            a: "**Export it from Pitch first, then open the PowerPoint file.** Check that your Pitch plan includes PowerPoint export. Pitch says animations are lost and uploaded videos turn into still pictures, so keep the original.",
            sources: [
              [
                "Pitch on PowerPoint export",
                "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
              ],
              [
                "DeckCraft’s documentation",
                "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
              ],
            ],
          },
          {
            q: "Can someone without DeckCraft view my deck?",
            a: "**Send a PDF or the PowerPoint file.** DeckCraft can’t publish a deck as a web page. Open Slide can, if you want to host it yourself.",
            sources: [
              [
                "DeckCraft’s documentation",
                "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
              ],
              [
                "DeckCraft’s HTML export request",
                "https://github.com/storytold/deckcraft/issues/120",
              ],
            ],
          },
          {
            q: "Can Claude or ChatGPT build decks in DeckCraft?",
            a: "**An outside agent can, if you connect one.** DeckCraft’s makers say an AI agent can use every button through MCP, a common way to connect AI to other apps. There’s no assistant built in.",
            sources: [
              [
                "DeckCraft on agents, the CLI and MCP",
                "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
              ],
            ],
          },
          {
            q: "Where do my speaker notes appear when I present?",
            a: "**In a separate presenter window.** It may not open on your own screen, so check where it is before you share anything.",
            sources: [
              [
                "DeckCraft on presenter view",
                "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/slideshow-parity.md#L45-L52",
              ],
            ],
          },
        ],
      },
    },
    openslide: {
      intro:
        "Open Slide is a free browser editor. Its terminal version works with an AI agent that writes slides as code. We found no way to open PowerPoint files in it.",
      slides: [
        clipSlide(openslideDeck),
        clipSlide(openslideNotes),
        {
          src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
          alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
          caption: "This is Open Slide’s Agent-Native version.",
          credit: {
            text: "Photo: Carol M. Highsmith Archive, Library of Congress. Cropped and tinted blue.",
            href: "https://www.loc.gov/item/2013632217/",
          },
        },
      ],
      review: {
        intro:
          "The Agent-Native version opens with a sample deck. For the AI agent, install Open Slide from a terminal.",
        good: [
          "**Keep your own copies.** The terminal version saves the deck as a folder of files. You can keep earlier drafts and publish the one you like on your own site.",
          "**You can ask for several edits at once.** Open Slide’s documentation says that in the terminal version you can pin notes to slides and have your agent work through them together.",
          "**There’s no paid plan.** Google Fonts, video, PDFs without a watermark and PowerPoint export are all included. Two users report that PowerPoint exports lose animations, and another says tables are hard to edit.",
        ],
        bad: [
          "**Plan to rebuild old talks.** We found no PowerPoint importer in Open Slide. That matters even if your Pitch plan lets you export PowerPoint files.",
          "**We couldn’t confirm visit tracking.** If you publish the slides on your own site, you can add your own analytics.",
          "**Reviewing as a team is harder.** One user of the self-hosted version found it hard to tell who left each comment.",
          "**Check every page yourself.** In the terminal version, your agent needs a browser tool to check its slides. Without one, text can run past the edge unnoticed. Pitch’s templates make that harder to do.",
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
            a: "**Yes.** Open Slide’s documentation says that in the terminal version you can add your logo, pick fonts and colors for the whole deck, and save a theme for your agent to follow next time.",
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
            a: "**It depends on your agent.** Open Slide itself is free, and you can edit a deck by hand without AI. To have slides made for you, the terminal version uses the Claude Code or Codex login you already have.",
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
  compatibility: {
    heading: "Will your Pitch decks open?",
    table: {
      takeaway:
        "Export old Pitch decks to PowerPoint for DeckCraft, and keep the originals in Pitch until you have checked them.",
      columns: [
        "PowerPoint file (.pptx)",
        "Pitch deck exported to PowerPoint",
        "What to expect",
      ],
      rows: [
        {
          app: "DeckCraft",
          cells: [
            { status: "partial", text: "12 of 19 passed" },
            { status: "unknown", text: "Not tried" },
            "The 12-of-19 count is from DeckCraft’s web edition in our PowerPoint test, not from a Pitch export. We have not tried a deck exported from Pitch.",
          ],
        },
        {
          app: "Open Slide",
          cells: [
            { status: "missing", text: "No way found" },
            { status: "missing", text: "No importer found" },
            "We found no PowerPoint importer in Open Slide, so plan to start those decks again.",
          ],
        },
      ],
      caption:
        "Pitch itself imports widescreen PPTX files only, and parts can go missing: our NASA cover lost its telescope picture and its black background turned cream.",
    },
    body: "**Exporting from Pitch loses work.** Animations are lost and videos you uploaded turn into still pictures, and PowerPoint export needs a paid Pitch plan. Check that your plan includes it before you rely on the move.",
    evidence: {
      label: "Pitch on PowerPoint export",
      href: "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
    },
  },
};
