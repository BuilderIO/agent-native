import { pitchLongDeckTrial, pitchTrial } from "../pitch-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitch: GuideData = {
  slug: "pitch",
  trial: pitchTrial,
  additionalTrials: [pitchLongDeckTrial],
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
        note: "Open Slide shows a presenter view with speaker notes. DeckCraft opens presenter view in a separate window. Drag it to the right screen before you start.",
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
        note: "Pitch imports widescreen PPTX files only, and parts can go missing. Our NASA cover kept its logo and title, but lost the big telescope picture. Its black background turned cream. We found no PowerPoint importer in Open Slide’s source code. DeckCraft opens and saves PPTX files.",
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
        values: ["verified", "partial", "partial"],
        note: "Pitch adds an editable table and an editable chart whose numbers you type in. DeckCraft inserts tables and charts, but editing chart data is limited. Open Slide has no button for adding either one, but you or a coding agent can write them in the slide’s code.",
        sources: [
          "https://help.pitch.com/en/articles/4156744-create-and-edit-tables",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/components/inspector/insert-toolbar.tsx",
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
        note: "Pitch includes detailed tracking on Team and above. With DeckCraft you send a file, so it can’t tell you who opened it. We couldn’t confirm visit tracking in Open Slide.",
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
        note: "Pitch has this built in. Open Slide can’t do this itself. The Skip slides mod adds it, but only in the Agent-Native version. DeckCraft can hide a slide without deleting it.",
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
  gridIntro:
    "**Pitch lets several people edit a deck at once.** DeckCraft can open an existing PowerPoint file, while Open Slide lets you host a new talk on your own site.",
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
          emphasis: "easy to make them beautiful",
        },
        {
          text: "pitch.com changed the way we do collobarative presentations and was really well received from CEO to Intern because of the ease of use",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=29932432",
          emphasis: "really well received from CEO to Intern",
        },
        {
          text: "In Pitch, from one button you could create a link to share with any external party.",
          source: "Figma Forum, 2025",
          href: "https://forum.figma.com/suggest-a-feature-11/easier-sharing-of-presentation-46596",
          emphasis: "from one button you could create a link",
        },
        {
          text: "Connecting two shapes using an arrow/line should be possible from the shape on the canvas",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=24839417",
          emphasis: "should be possible from the shape on the canvas",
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
          emphasis: "thanks for this great slide framework",
        },
        {
          text: "open-slide's PDF exporter is genuinely good at these",
          source: "GitHub, 2026, on fonts and shadows",
          href: "https://github.com/open-slide/open-slide/issues/404",
          emphasis: "PDF exporter is genuinely good",
        },
        {
          text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/731",
          emphasis: "makes tables hard to edit",
        },
      ],
    },
    {
      name: "DeckCraft",
      love: "One fan likes **how DeckCraft handles PowerPoint files** on a modest laptop.",
      miss: "People report **trouble at showtime**, from choppy transitions to notes showing up in a shared screen. Most of these come from DeckCraft’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "DeckCraft made pitch decks really easy, and I use them to explain how things work. It's much better than Google Slides, and I actually prefer it.",
          source: "How-To Geek, 2026",
          href: "https://www.howtogeek.com/i-ran-a-free-open-source-app-stack-instead-of-microsoft-365-for-a-month/",
          emphasis: "made pitch decks really easy",
        },
        {
          text: "I have to do powerpoint presentations all the time on a weak laptop and I can say that Deckcraft runs much better than LibreOffice",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50820435",
          emphasis: "Deckcraft runs much better than LibreOffice",
        },
        {
          text: "Thank you for DeckCraft, and for making the CLI so easy to script.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/deckcraft/issues/1595",
          emphasis: "making the CLI so easy to script",
        },
        {
          text: "When I am presenting with presenter mode and share only the screen dedicated for my slides, it also shows in the shared screen the presenter notes window…",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/deckcraft/issues/2377",
          emphasis: "shows in the shared screen the presenter notes window",
        },
      ],
    },
  ],
  questions: [
    [
      "Is there a free alternative to Pitch?",
      "**Both alternatives are free and open source.** Pitch also has a free plan, but it watermarks PDFs and leaves out PowerPoint export.",
      "Pitch’s plans",
      "https://pitch.com/pricing",
    ],
    [
      "Can either free option show who viewed my deck?",
      "**DeckCraft can’t, because you send a file.** We couldn’t confirm visit tracking in Open Slide. You could publish its slides on your own site and add your own analytics.",
      "How Pitch’s tracking works",
      "https://help.pitch.com/en/articles/5592127-view-presentation-analytics",
    ],
    [
      "Can I move my Pitch decks to a free option?",
      "**Export a PowerPoint file for DeckCraft and keep your Pitch original.** Check that your plan includes the export, because Open Slide can’t import it and we haven’t tried a Pitch export in DeckCraft.",
      "Exporting from Pitch",
      "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
    ],
    [
      "Do I need to know how to code for either free option?",
      "**No.** Both apps let you edit manually, and DeckCraft’s external agent is optional.\n\nFor an AI draft in Open Slide, you’ll need Node.js and three terminal commands to install and start the editor. In Agent-Native you start with a sample deck and edit by hand.",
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
    "**Stay with Pitch for live editing or to see which slides a client viewed.** Detailed tracking requires Team or above, while DeckCraft doesn’t track visits and we couldn’t confirm that Open Slide does.\n\n**Choose DeckCraft to edit and send PowerPoint files for free**, or **choose Open Slide** for new decks you want to draft with a coding agent and publish on your own site.\n\nIf cost is your main concern, try Pitch’s free plan first.",
  method:
    "The DeckCraft pictures show the Mac app, while Get installs the web editor. The Open Slide picture shows our Agent-Native version.\n\nWe found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility.\n\nPitch’s Development grade fell from A to B after we excluded a yearly recap and found no releases in July or September.\n\nWe imported a public NASA PowerPoint deck into Pitch for Mac 2.158.0 and looked at its cover and one photo slide. We didn’t test a file from Pitch itself. Pitch can export PowerPoint files. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. Open Slide’s other features come from its documentation and 2.6.0 source code. Pitch’s features, limits and prices come from its help center and pricing page. We haven’t judged slides an AI agent writes, in any of these apps. DeckCraft’s features come from its documentation and code for version 0.20.0, plus an unfinished change that would add live editing. We tested its web edition with 19 published PowerPoint files for our PowerPoint guide: 12 passed, checking sample slides in both DeckCraft’s web edition and back in PowerPoint. We haven’t tried a deck exported from Pitch.\n\nWe quote comments from Hacker News, GitHub, the Figma Forum and How-To Geek. Bug reports and support requests don’t count toward a grade.\n\nFor the speed test, slides 1 to 31 are NASA’s public deck about the Roman telescope. We repeated them twice with changed pictures, so the deck has 93 slides. No added picture file is there twice. On 12 of the added slides, the menu on the left shows mirrored words. That comes from how we changed the pictures. It’s the same in all three apps and isn’t a fault of any of them. The new pictures were different files in every round. Before timing, each app did all three jobs in an untimed run and again in a practice run. An earlier test with only 31 slides gave no grade, so we used a bigger deck.",
};
