import { pitchTrial } from "../pitch-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitch: GuideData = {
  slug: "pitch",
  trial: pitchTrial,
  links: [
    {
      label: "Pitch: edit chart data",
      href: "https://help.pitch.com/en/articles/4156757-create-and-edit-charts",
    },
  ],
  grid: {
    apps: ["Pitch", "Open Slide", "DeckCraft"],
    rows: [
      {
        id: "live-editing",
        name: "Edit together, live",
        values: ["verified", "missing", "missing"],
        note: "With Open Slide you share the files, as developers do. With DeckCraft, take turns with the file.",
        sources: [
          "https://pitch.com/pricing",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/pull/919",
        ],
      },
      {
        id: "slide-comments",
        name: "Comments",
        values: ["verified", "verified", "verified"],
        note: "Open Slide saves comments with the deck, and your agent can act on them if you installed it from a terminal. DeckCraft includes comments in the deck.",
        sources: [
          "https://help.pitch.com/en/articles/4318672-collaborate-with-comments",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
      },
      {
        id: "themes",
        name: "Give a whole deck one look",
        values: ["verified", "partial", "verified"],
        note: "Pitch and DeckCraft give a whole deck one look with themes or slide styles that set colors and fonts. In Open Slide’s terminal version, name a theme and the agent uses its fonts and colors throughout the deck.",
        sources: [
          "https://help.pitch.com/en/articles/4059534-create-your-own-slide-style",
          "https://open-slide.dev/docs/core-feature/themes",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
      },
      {
        id: "share-link",
        name: "Share a deck with a link",
        values: ["verified", "partial", "partial"],
        note: "Pitch’s free plan includes basic sharing links. Some links ask for an email address or passcode. DeckCraft exports files. Open Slide’s terminal version can build a site you host yourself.",
        sources: [
          "https://pitch.com/pricing",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
      },
      {
        id: "speaker-view",
        name: "Speaker view",
        values: ["verified", "verified", "partial"],
        note: "Open Slide’s 2.6.0 source code shows a presenter view with speaker notes. DeckCraft opens presenter view in a separate window. Drag it to the right screen before you start.",
        sources: [
          "https://help.pitch.com/en/articles/4056889-present-using-speaker-view",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/routes/presenter.tsx",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/slideshow-parity.md#L45-L52",
        ],
      },
      {
        id: "powerpoint-import",
        name: "Open PowerPoint files",
        values: ["partial", "missing", "verified"],
        note: "Pitch imports widescreen PPTX files only, and parts can go missing. Our NASA cover kept its logo and title, but lost the big telescope picture. Its black background turned cream. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. DeckCraft opens and saves PPTX files.",
        sources: [
          "https://help.pitch.com/en/articles/4615453-import-a-presentation",
          "https://github.com/open-slide/open-slide/blob/f6fbfe2424429b030f761a2e2cea269550c639cf/packages/core/src/vite/open-slide-plugin.ts#L29-L38",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
        tested: [0],
      },
      {
        id: "tables-and-charts",
        name: "Add tables and charts",
        values: ["verified", "unknown", "partial"],
        note: "Pitch adds an editable table and an editable chart whose numbers you type in. DeckCraft inserts tables and charts, but editing chart data is limited. We haven’t confirmed editable tables or charts in Open Slide.",
        sources: [
          "https://help.pitch.com/en/articles/4156744-create-and-edit-tables",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/parity-checklist.md",
        ],
      },
      {
        id: "pdf-export",
        name: "Export to PDF",
        values: ["verified", "partial", "verified"],
        note: "Pitch’s free plan adds a watermark. Open Slide can’t export a PDF from Safari. DeckCraft exports PDF slides, notes pages and handouts with selectable text.",
        sources: [
          "https://help.pitch.com/en/articles/3551638-export-a-presentation-to-pdf",
          "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
      },
      {
        id: "powerpoint-export",
        name: "Export to PowerPoint",
        values: ["partial", "partial", "verified"],
        note: "Pitch needs a paid plan, so check that Plus includes it. Open Slide’s release notes describe editable text, but two users report losing animations. DeckCraft saves PPTX files for free.",
        sources: [
          "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/lib/export-pptx.ts#L43-L183",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
      },
      {
        id: "viewer-analytics",
        name: "See who viewed a deck",
        values: ["partial", "missing", "missing"],
        note: "Pitch includes detailed tracking on Team and above. With DeckCraft you send a file, so it can’t tell you who opened it.",
        sources: [
          "https://help.pitch.com/en/articles/5592127-view-presentation-analytics",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/lib/export-html.ts#L273-L351",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/crates/ui-egui/src/menus.rs",
        ],
      },
      {
        id: "skip-slides",
        name: "Skip a slide without deleting it",
        values: ["verified", "mod", "verified"],
        note: "Pitch has this built in. Open Slide can’t do this itself. The Skip slides mod adds it, but only in the Agent-Native version. That’s why it counts as half in the features grade. DeckCraft can hide a slide without deleting it.",
        sources: [
          "https://help.pitch.com/en/articles/4914907-skip-a-slide",
          "https://github.com/open-slide/open-slide/issues/716",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/parity-checklist.md?plain=1#L85",
        ],
        mod: "Skip slides",
      },
      {
        id: "slide-transitions",
        name: "Slide transitions",
        values: ["verified", "verified", "verified"],
        note: "Pitch calls its matching-object transition Continuity. Open Slide can morph shared elements. Some effects look different in DeckCraft, so rehearse the ones that matter.",
        sources: [
          "https://help.pitch.com/en/articles/7958562-add-animations-to-a-presentation",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/animation-parity.md#L35-L48",
        ],
      },
      {
        id: "own-website",
        name: "Host the deck on your own website",
        values: ["missing", "verified", "missing"],
        note: "Open Slide builds a small website you can put on any web host. Pitch keeps the deck on its service, though Team and Business links can use your own web address. DeckCraft can’t publish a deck as a website. A user has asked for it.",
        sources: [
          "https://help.pitch.com/en/articles/10118600-connect-a-custom-domain-for-your-links",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/issues/120",
        ],
      },
      {
        id: "own-agent",
        name: "Build decks from Claude or ChatGPT",
        values: ["verified", "verified", "verified"],
        note: "Pitch allows it on every plan, without using its AI credits. Open Slide works with Claude Code, Codex and similar agents. DeckCraft works with AI agents that support MCP, once you connect one.",
        sources: [
          "https://pitch.com/pricing",
          "https://github.com/open-slide/open-slide#readme",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Pitch",
      love: "People like Pitch’s **good-looking templates, easy teamwork and simple links**.",
      miss: "**Easier shape tools.** One person wants to join two shapes with an arrow straight from the canvas.",
      quotes: [
        {
          text: "Default going into Pitch are beautiful slides, which are fun to work on because it makes it easy to make them beautiful.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=24840535",
        },
        {
          text: "pitch.com changed the way we do collobarative presentations and was really well received from CEO to Intern because of the ease of use",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=29932432",
        },
        {
          text: "In Pitch, from one button you could create a link to share with any external party.",
          source: "Figma Forum, 2025",
          href: "https://forum.figma.com/suggest-a-feature-11/easier-sharing-of-presentation-46596",
        },
        {
          text: "Connecting two shapes using an arrow/line should be possible from the shape on the canvas",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=24839417",
        },
      ],
    },
    {
      name: "Open Slide",
      love: "Developers praise **Open Slide’s PDF export** and the idea behind it.",
      miss: "Two people report **animations lost on the way to PowerPoint**, and another says tables are hard to edit there. The reports we quote come from Open Slide’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "Hello, thanks for this great slide framework.",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/65",
        },
        {
          text: "open-slide's PDF exporter is genuinely good at these",
          source: "GitHub, 2026, on fonts and shadows",
          href: "https://github.com/open-slide/open-slide/issues/404",
        },
        {
          text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/731",
        },
      ],
    },
    {
      name: "DeckCraft",
      love: "One fan likes **how DeckCraft handles PowerPoint files** on a modest laptop.",
      miss: "People report **trouble at showtime**, from choppy transitions to notes showing up in a shared screen. Most of these come from DeckCraft’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "I have to do powerpoint presentations all the time on a weak laptop and I can say that Deckcraft runs much better than LibreOffice",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50820435",
        },
        {
          text: "Thank you for DeckCraft, and for making the CLI so easy to script.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/deckcraft/issues/1595",
        },
        {
          text: "When I am presenting with presenter mode and share only the screen dedicated for my slides, it also shows in the shared screen the presenter notes window…",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/deckcraft/issues/2377",
        },
      ],
    },
  ],
  questions: [
    [
      "Is there a free alternative to Pitch?",
      "**Both free options are open source.** DeckCraft is a desktop editor that opens PowerPoint files. Open Slide is a browser editor whose terminal version works with an AI agent. Pitch also has a free plan, with a watermark on PDFs and no PowerPoint export.",
      "Pitch’s plans",
      "https://pitch.com/pricing",
    ],
    [
      "Can either free option show who viewed my deck?",
      "**Open Slide can’t, and neither can DeckCraft.** With Open Slide you could publish the deck as a website and add your own analytics. With DeckCraft you send a file.",
      "How Pitch’s tracking works",
      "https://help.pitch.com/en/articles/5592127-view-presentation-analytics",
    ],
    [
      "Can I move my Pitch decks to a free option?",
      "**Use DeckCraft for old decks, and keep the original in Pitch.** Export from Pitch first, checking that your plan includes PowerPoint export. DeckCraft opens PPTX files. We found no PowerPoint importer in Open Slide’s 2.6.0 source code, so start those decks again.",
      "Exporting from Pitch",
      "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
    ],
    [
      "Do I need to know how to code for either free option?",
      "**No.** In DeckCraft you edit decks by hand in a familiar editor, and an outside agent is optional. With Open Slide the agent writes the deck. You do need Node.js, a free developer tool, and three short terminal commands to install and start its terminal version. The Agent-Native version needs no terminal, but you start from a ready-made deck and edit it by hand.",
      "How to start with Open Slide",
      "https://open-slide.dev/docs",
    ],
    [
      "Can several people work on a free deck together?",
      "**Not at the same time in either one.** Pass the file around in DeckCraft, or share the files as developers do with Open Slide. They can’t type in the same slide together.",
      "Open Slide on GitHub",
      "https://github.com/open-slide/open-slide#readme",
    ],
  ],
  takeaway:
    "**Stay with Pitch** if a deck is a sales tool for you. Knowing that a client reread the pricing slide is worth the subscription, and neither free option replaces it. Stay, too, if several people edit at once.\n\n**Choose DeckCraft** if you have PowerPoint decks to keep working on, want controls you know from PowerPoint, or need to send PowerPoint files without paying.\n\n**Choose Open Slide** if you make decks mostly on your own, use Claude Code or Codex already and want the deck as files you keep, published as a page on your own site.\n\n**If you mainly want to stop paying,** try Pitch’s free plan first.",
  method:
    "We found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility.\n\nPitch’s Development grade fell from A to B after we excluded a yearly recap and found no releases in July or September.\n\nWe imported a public NASA PowerPoint deck into Pitch for Mac 2.158.0 and looked at its cover and one photo slide. We didn’t test a file from Pitch itself. Pitch can export PowerPoint files. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. Open Slide’s other features come from its documentation and 2.6.0 source code. Pitch’s features, limits and prices come from its help center and pricing page. We haven’t judged slides an AI agent writes, in any of these apps. DeckCraft’s features come from its documentation and code for version 0.20.0, plus an unfinished change that would add live editing. We tested its web edition with 19 published PowerPoint files for our PowerPoint guide: 12 passed. That’s a count, not a grade. We haven’t tried a deck exported from Pitch.\n\nWe quote comments from Hacker News, GitHub and the Figma Forum. Bug reports and support requests don’t count toward a grade.\n\nWe compared DeckCraft and Open Slide with each other, not with Pitch. A separate AI reader checked the recorded pictures without seeing any times. In two of nine sequences, both from Pitch, the slide looked finished more than 50 ms before our timer stopped. That’s a fault in our measuring, not in Pitch. We first planned to give no grade at all if one of the three apps failed a check. Our timer got two of Pitch’s steps wrong, so Pitch has no grade. We then decided to compare the other two, before we looked at any times.\n\nWe tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159, on December 24, 2026. Both apps ran on the same Mac, taking turns. We tested the Open Slide you install from a terminal, and DeckCraft’s web edition, both from a small server on the same Mac. We timed three jobs in one deck of 93 slides: opening it, replacing eight pictures and exporting it as a PDF. We didn’t time starting the apps, typing or presenting. DeckCraft opens the deck from an editor that is already running. Open Slide starts from its deck list, freshly loaded. This may help DeckCraft. Slides 1 to 31 are NASA’s public deck about the Roman telescope. We repeated them twice with changed pictures, so the deck has 93 slides. No added picture file is there twice. On 12 of the added slides, the menu on the left shows mirrored words. That comes from how we changed the pictures. It’s the same in both apps and isn’t a fault of either of them. DeckCraft got the deck as a PowerPoint file. Open Slide can’t open PowerPoint files, so we rebuilt the deck for it with the same pictures and text. Opening ends when the slide and the previews beside it stop changing. In Open Slide, it starts with the click on the deck. In DeckCraft, it starts when the file is chosen. For the pictures, we add up eight waits, each from choosing the file until the slide stops changing. Open Slide also has a Save button, so its saving time is included. DeckCraft exports the edited deck without a save. Moving between slides and opening menus isn’t in the times. A small loading step after the slide has stood still for 3 seconds isn’t in the times either. Open Slide uses Chrome’s own printing. Our test browser saved the file without showing the print window, where you would also click Save. The PDFs can differ in size and picture quality. The two PDFs differ a lot in size, about 73 MB from Open Slide and 414 MB from DeckCraft. The new pictures were different files in every round in both apps. Both apps ran in the same browser profile. We had already used it for an earlier test of Pitch and Open Slide, but not DeckCraft. Before timing, each app had a full rehearsal and a practice run. An earlier test of Pitch and Open Slide with only 31 slides gave no grade, because neither app needed a second to open the deck. That’s why we used a bigger one. Our timer can miss the last faint step of a fade, about 17 ms per picture. During the test, macOS looked for updates for up to two minutes while Pitch had its turn. It didn’t download or install anything.",
};
