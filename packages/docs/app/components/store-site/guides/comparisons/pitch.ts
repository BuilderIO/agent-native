import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitch: GuideData = {
  slug: "pitch",
  grid: {
    apps: ["Pitch", "Open Slide"],
    rows: [
      {
        id: "viewer-analytics",
        name: "See who viewed a deck",
        values: ["verified", "missing"],
        note: "Pitch includes detailed tracking on Team and above.",
        sources: [
          "https://help.pitch.com/en/articles/5592127-view-presentation-analytics",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/lib/export-html.ts#L273-L351",
        ],
      },
      {
        id: "live-editing",
        name: "Edit together, live",
        values: ["verified", "missing"],
        note: "With Open Slide you share the files, as developers do.",
        sources: [
          "https://pitch.com/pricing",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "powerpoint-import",
        name: "Open PowerPoint files",
        values: ["partial", "missing"],
        note: "Pitch imports widescreen PPTX files only, and parts can go missing. Our NASA cover kept its logo and title, but lost the big telescope picture. Its black background turned cream. We found no PowerPoint importer in Open Slide’s 2.6.0 source code.",
        sources: [
          "https://help.pitch.com/en/articles/4615453-import-a-presentation",
          "https://github.com/open-slide/open-slide/blob/f6fbfe2424429b030f761a2e2cea269550c639cf/packages/core/src/vite/open-slide-plugin.ts#L29-L38",
        ],
        tested: [0],
      },
      {
        id: "pdf-export",
        name: "Export to PDF",
        values: ["verified", "partial"],
        note: "Pitch’s free plan adds a watermark. Open Slide can’t export a PDF from Safari.",
        sources: [
          "https://help.pitch.com/en/articles/3551638-export-a-presentation-to-pdf",
          "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
        ],
      },
      {
        id: "own-website",
        name: "Host the deck on your own website",
        values: ["missing", "verified"],
        note: "Open Slide builds a small website you can put on any web host. Pitch keeps the deck on its service, though Team and Business links can use your own web address.",
        sources: [
          "https://help.pitch.com/en/articles/10118600-connect-a-custom-domain-for-your-links",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "skip-slides",
        name: "Skip a slide without deleting it",
        values: ["verified", "mod"],
        note: "Pitch has this built in. Open Slide can’t do this itself. The Skip slides mod adds it, but only in the version from the Agent-Native Store. That’s why it counts as half in the features grade.",
        sources: [
          "https://help.pitch.com/en/articles/4914907-skip-a-slide",
          "https://github.com/open-slide/open-slide/issues/716",
        ],
        mod: "Skip slides",
      },
      {
        id: "slide-comments",
        name: "Comments",
        values: ["verified", "verified"],
        note: "Open Slide saves comments with the deck, and your agent can act on them if you installed it from a terminal.",
        sources: [
          "https://help.pitch.com/en/articles/4318672-collaborate-with-comments",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "own-agent",
        name: "Build decks from Claude or ChatGPT",
        values: ["verified", "verified"],
        note: "Pitch allows it on every plan, without using its AI credits. Open Slide works with Claude Code, Codex and similar agents.",
        sources: [
          "https://pitch.com/pricing",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "speaker-view",
        name: "Speaker view",
        values: ["verified", "verified"],
        note: "Open Slide’s 2.6.0 source code shows a presenter view with speaker notes.",
        sources: [
          "https://help.pitch.com/en/articles/4056889-present-using-speaker-view",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/routes/presenter.tsx",
        ],
      },
      {
        id: "slide-transitions",
        name: "Slide transitions",
        values: ["verified", "verified"],
        note: "Pitch calls its matching-object transition Continuity. Open Slide can morph shared elements.",
        sources: [
          "https://help.pitch.com/en/articles/7958562-add-animations-to-a-presentation",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "powerpoint-export",
        name: "Export to PowerPoint",
        values: ["partial", "partial"],
        note: "Pitch needs a paid plan, so check that Plus includes it. Open Slide’s release notes describe editable text, but one user reports losing animations.",
        sources: [
          "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/lib/export-pptx.ts#L43-L183",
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
      miss: "One person reports **animations lost on the way to PowerPoint**, and another says tables are hard to edit there. The reports we quote come from Open Slide’s public issue list, where people go when something breaks.",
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
  ],
  questions: [
    [
      "Is there a free alternative to Pitch?",
      "**Open Slide is free and open source.** Pitch also has a free plan, with a watermark on PDFs and no PowerPoint export.",
      "Pitch’s plans",
      "https://pitch.com/pricing",
    ],
    [
      "Can Open Slide show who viewed my deck?",
      "**No.** You could publish the deck as a website and add your own analytics, but nothing is built in.",
      "How Pitch’s tracking works",
      "https://help.pitch.com/en/articles/5592127-view-presentation-analytics",
    ],
    [
      "Can I move my Pitch decks to Open Slide?",
      "**Keep the original in Pitch.** We didn’t test a file from Pitch itself. We found no PowerPoint importer in Open Slide’s 2.6.0 source code.",
      "Exporting from Pitch",
      "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
    ],
    [
      "Do I need to know how to code to use Open Slide?",
      "**No, the agent writes the deck.** You do need Node.js, a free developer tool, and three short terminal commands to install and start it. The version in the Agent-Native Store needs no terminal, but you start from a ready-made deck and edit it by hand.",
      "How to start with Open Slide",
      "https://open-slide.dev/docs",
    ],
    [
      "Can several people work on an Open Slide deck?",
      "**Yes, by sharing the files as developers do.** They can’t type in the same slide together.",
      "Open Slide on GitHub",
      "https://github.com/open-slide/open-slide#readme",
    ],
  ],
  takeaway:
    "**Stay with Pitch** if a deck is a sales tool for you. Knowing that a client reread the pricing slide is worth the subscription, and nothing in Open Slide replaces it. Stay, too, if several people edit at once.\n\n**Choose Open Slide** if you make decks mostly on your own, use Claude Code or Codex already and want the deck as files you keep. It’s a good fit for conference talks and product demos you can publish as a page.\n\n**If you mainly want to stop paying,** try Pitch’s free plan first. If PowerPoint files matter most, read our PowerPoint alternatives instead.",
  method:
    "We found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility and a D overall.\n\nPitch’s Development grade fell from A to B after we excluded a yearly recap and found no releases in July or September.\n\nWe imported a public NASA PowerPoint deck into Pitch for Mac 2.158.0 and looked at its cover and one photo slide. We didn’t test a file from Pitch itself. Pitch can export PowerPoint files. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. Open Slide’s other features come from its documentation and 2.6.0 source code. Pitch’s features, limits and prices come from its help center and pricing page. We haven’t judged slides an AI agent writes, in either app.\n\nWe quote comments from Hacker News, GitHub and the Figma Forum. Bug reports and support requests don’t count toward a grade. Performance is ungraded because the demanding jobs haven’t been timed.",
};
