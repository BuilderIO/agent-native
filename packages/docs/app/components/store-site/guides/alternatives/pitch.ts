import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchAlternatives: AlternativesGuide = {
  slug: "pitch",
  lead: "Pitch made good-looking team decks feel easy, and it tells you who read them. Open Slide has a stranger offer: your own AI agent builds the deck, and the result is a folder of files you own. Is that freedom, or just more work?",
  original: {
    intro:
      "Pitch is an online presentation app for teams that send decks to investors, clients and partners.",
    unique:
      "**You can see whether someone opened your deck and which slides held their attention.** Detailed tracking comes with the Team plan and above.",
    good: "Live editing and slide statuses suit a group rushing toward a deadline. It imports PowerPoint files, and the free plan allows unlimited presentations for up to five people. **You can build decks from Claude or ChatGPT here too**, even on the free plan, without using Pitch’s own AI credits. There’s a desktop app.",
    bad: "Your decks live in Pitch’s service. **PowerPoint export, custom fonts and video uploads need a paid plan**, and animations are lost on the way to PowerPoint. Version history starts at Team. Imported PowerPoint decks have to be widescreen, and parts can go missing. **Our NASA deck arrived without the main picture on its cover.**",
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
  },
  apps: {
    openslide: {
      intro:
        "Open Slide is a free slide maker where an AI agent writes each slide as code and the finished deck belongs to you.",
      unique:
        "**A deck is a folder of files on your computer**, so you can copy it, keep every past version and publish it wherever you like.",
      good: "Click anything, leave a comment, and Claude Code or Codex makes the change. Presenter view shows the next slide, your notes and a timer. You can publish the deck as a website, or export it to PDF or PowerPoint without a watermark.",
      bad: "**There’s no view tracking and no live editing with teammates.** It can’t open PowerPoint files or Pitch decks, and slides are always widescreen. Working with your agent takes a terminal install. The ready-made version in the Agent-Native Store skips that, but there you edit a starter deck by hand. It’s also young: the first version came out in April 2026.",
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
    },
  },
};
