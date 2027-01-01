import { clipSlide, openslideDeck, openslideNotes } from "../clips";
import type { AlternativesGuide } from "../types";
import { libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchAlternatives: AlternativesGuide = {
  slug: "pitch",
  credits: [
    {
      text: "Galaxy pictures: NASA and STScI",
      href: "https://svs.gsfc.nasa.gov/14175",
    },
  ],
  lead: "Will your team build the slides together or present a PowerPoint deck that needs to **look exactly as it did before**?",
  quickTake:
    "Choose **Pitch** for live team editing.\nUse **DeckCraft** to edit and send PowerPoint files for free.\nBuild with a coding agent in **Open Slide** to publish a new deck on your site.",
  overview:
    "**DeckCraft is for people with PowerPoint decks to keep working on.** Open Slide is for people who already work with an AI coding agent and want the deck as files they keep.",
  original: {
    intro:
      "Pitch is an online presentation app **for teams that send decks to investors, clients and partners**.",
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
        "Pitch opens on templates that already look designed, so a team spends its time filling them in and then sends a link.",
      good: [
        "**It’s hard to make an ugly slide.** One person likes that the ready-made slides, charts and tables steer them away from bad choices.",
        "**One person can set the look for everyone.** Fix the fonts and colors once, and the rest of the team writes without redesigning anything.",
        "**You learn what happened after you hit send.** The Team plan and above show visits and the time people spent on each slide, so you know which page to raise when you follow up.",
      ],
      bad: [
        "**Prices jump as soon as there are two of you.** Plus covers one person. If two people need PowerPoint export or their own fonts, that’s Team, at $19 a month each in the US, paid yearly.",
        "**Your phone is for reviewing, not making.** You can comment, change notes and play a deck, but you can’t create or edit slides.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Pitch was exactly what I needed: a set of pre-defined slides, graphs, tables which don't allow someone like me to make bad decisions doing presentation",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=24837362",
          emphasis: "exactly what I needed",
        },
        {
          kind: "good",
          text: "In Pitch, from one button you could create a link to share with any external party.",
          source: "Figma Forum, 2025",
          url: "https://forum.figma.com/suggest-a-feature-11/easier-sharing-of-presentation-46596",
          emphasis: "from one button you could create a link",
        },
      ],
      link: ["Visit Pitch", "https://pitch.com/"],
      questions: [
        {
          q: "Can I get my decks out of Pitch if I leave?",
          a: "**Yes, one at a time.** Every plan allows PDF export, with a small watermark on the free plan.\n\nPowerPoint export requires a paid plan. Animations disappear and uploaded videos become still pictures.",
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
          a: "**Pictures can go missing even in a widescreen deck.** Pitch kept the title but dropped the telescope photo from our NASA cover and changed the background from black to cream. Pitch also warns that animations and embedded videos won’t come across.",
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
        "DeckCraft is a free editor for existing PowerPoint decks. The version you install here **can’t use your computer’s fonts**, so check company templates carefully.",
      slides: [
        {
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft.",
        },
        {
          src: "/store-preview/apps/deckcraft-clip.webp",
          alt: "DeckCraft open on a travel slideshow, with thumbnails on the left and the title slide in the middle.",
        },
      ],
      review: {
        intro: "",
        good: [
          "**PowerPoint users can start right away.** Click a heading to edit it on the slide, hide a slide without deleting it and leave comments in the deck, as in PowerPoint.",
          "**PowerPoint files cost nothing.** DeckCraft opens and saves PPTX files for free, where Pitch needs a paid plan for PowerPoint export.",
          "**There’s no account and no built-in AI.** The desktop app works on your own computer, and you can connect an AI agent if you want one.",
        ],
        bad: [
          "**You won’t know who read your deck.** There’s no hosted link, so you send a file or a PDF. That’s the biggest thing you give up from Pitch.",
          "**Teammates take turns with the file.** DeckCraft has no live editing yet, though its makers are working on it.",
          "**It is alpha software, and private notes have been reported visible in a shared screen.**",
        ],
        quotes: [
          {
            kind: "good",
            text: "DeckCraft made pitch decks really easy, and I use them to explain how things work. It's much better than Google Slides, and I actually prefer it.",
            source: "How-To Geek, 2026",
            url: "https://www.howtogeek.com/i-ran-a-free-open-source-app-stack-instead-of-microsoft-365-for-a-month/",
            emphasis: "made pitch decks really easy",
          },
          {
            kind: "good",
            text: "And it's much better at opening pptx files…",
            source:
              "Hacker News, 2026, comparing DeckCraft with LibreOffice and OnlyOffice",
            url: "https://news.ycombinator.com/item?id=50820435",
            emphasis: "much better at opening pptx files",
          },
          {
            kind: "bad",
            text: "Transitions appear stuttery, laggy, and less fluid than expected.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/deckcraft/issues/1624",
            emphasis: "Transitions appear stuttery, laggy",
          },
        ],
        questions: [
          {
            q: "Can DeckCraft open a deck I made in Pitch?",
            a: "**Export it from Pitch as a PowerPoint file first, then open that.** We haven’t tried a deck exported from Pitch, so keep the original until you’ve checked the copy.",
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
            a: "**You can connect an external coding agent.** DeckCraft has no built-in assistant, but DeckCraft says agents can use every button through an MCP connection.",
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
        "Open Slide is free and suits new decks. Edit by hand in Agent-Native or **use the terminal edition for an AI draft**.",
      slides: [
        clipSlide(openslideDeck),
        clipSlide(openslideNotes),
        {
          src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
          alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
          credit: libraryOfCongress("https://www.loc.gov/item/2013632217/"),
        },
      ],
      review: {
        intro:
          "**Open Slide suits new talks and custom designs.** Edit by hand in Agent-Native or use the terminal edition to draft slides with Claude Code or Codex.",
        good: [
          "**Your deck is yours as files.** The terminal version saves it as a folder, so you can keep earlier drafts and publish the one you like on your own site.",
          "**You can hand over a list of edits at once.** In the terminal version, pin notes to the slides you want changed and your agent can work through them together.",
          "**Nothing is behind a paywall.** Google Fonts, video, PDFs without a watermark and PowerPoint export are all included, though two users report that PowerPoint exports lose animations and another says tables are hard to edit.",
        ],
        bad: [
          "**Old talks have to be rebuilt.** We found no PowerPoint importer in Open Slide, so even a Pitch deck exported as PowerPoint can’t come in.",
          "**Visit tracking is up to you.** We couldn’t confirm any. If you publish the slides on your own site, you can add your own analytics.",
          "**Team review is clumsy.** One user of the self-hosted version found it hard to tell who left each comment.",
          "**Nothing checks the layout for you.** Without a browser tool, a coding agent in the terminal version can run text past the slide edge unnoticed, which Pitch’s templates make harder to do.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "When several people review a deck on the same self-hosted Open Slide instance, it’s hard to tell who left each comment.",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/643",
            emphasis: "hard to tell who left each comment",
          },
          {
            kind: "bad",
            text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation…",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/731",
            emphasis: "makes tables hard to edit",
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
            a: "**Save a theme for your next deck.** In the terminal version, you can add your logo and choose fonts and colors for the whole presentation. Your agent can reuse those choices next time.",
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
        "Export old Pitch decks to PowerPoint for DeckCraft, and **keep the originals in Pitch until you have checked them**.",
      columns: [
        "PowerPoint file (.pptx)",
        "Pitch deck exported to PowerPoint",
        "What to expect",
      ],
      rows: [
        {
          app: "DeckCraft",
          cells: [
            { status: "partial", text: "More than half passed" },
            {
              status: "partial",
              text: "Needs a paid Pitch plan",
              source: "https://pitch.com/pricing",
            },
            "More than half of the PowerPoint files we tried **looked right in DeckCraft and back in PowerPoint** with our edit intact. Pitch exports PowerPoint only on paid plans (the free plan exports a PDF with Pitch branding), and we haven’t tried one.",
          ],
        },
        {
          app: "Open Slide",
          cells: [
            { status: "missing", text: "No way found" },
            { status: "missing", text: "No importer found" },
            "We found **no PowerPoint importer** in Open Slide, so plan to start those decks again.",
          ],
        },
      ],
      caption:
        "Pitch itself imports widescreen PPTX files only, and parts can go missing: our NASA cover lost its telescope picture and its black background turned cream.",
    },
    body: "**A PowerPoint export from Pitch loses animations and turns uploaded videos into still pictures.** Export requires a paid plan.\n\nDeckCraft opens PowerPoint files, but we haven’t tried one from Pitch. Open Slide can’t import the exported deck.",
    evidence: {
      label: "Pitch on PowerPoint export",
      href: "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
    },
  },
};
