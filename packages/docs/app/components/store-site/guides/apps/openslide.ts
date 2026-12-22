import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openslide: AppGuide = {
  id: "openslide",
  name: "Open Slide",
  path: "/apps/reviews/openslide/",
  title: "Open Slide review: can AI build your slides in 2027?",
  description:
    "Open Slide suits people who use Claude Code or Codex and start decks from scratch. Keep PowerPoint if you work in other people’s decks or edit as a team.",
  edition: "Tested December 2026 · Open Slide 2.6.0 · Apple silicon Mac",
  choice: "A free slide maker built around your AI agent",
  reason:
    "Open Slide suits people who already use Claude Code or Codex and start decks from scratch. **You describe the slides, then fix the details by hand.**",
  window: {
    src: "/store-preview/guides/openslide-review/galaxy-openslide.webp",
    width: 2000,
    height: 1250,
    alt: "A NASA slide in Open Slide, with a list of pages on the left and a Format panel on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/openslide-review/galaxy-openslide.webp",
      alt: "A NASA slide in Open Slide, with a list of pages on the left and a Format panel on the right",
      caption: "Open Slide with a NASA slide and its Format panel.",
      source: "https://svs.gsfc.nasa.gov/14175",
    },
    {
      src: "/store-preview/guides/openslide-review/galaxy-powerpoint.webp",
      alt: "The same NASA slide in PowerPoint for Mac, with a ribbon of tools across the top and speaker notes below",
      caption:
        "PowerPoint for Mac with the same slide. Used with permission from Microsoft.",
      source: "https://svs.gsfc.nasa.gov/14175",
    },
  ],
  verdict: {
    intro:
      "Making a deck in Open Slide is mostly giving directions: you say what the talk needs, your AI agent builds the pages and you tidy them up in your browser. It suits a new talk you’ll give yourself, and it’s a poor fit for decks other people have to edit.",
    good: [
      "**It uses the AI you already have.** Open Slide’s documentation says it works through your Claude Code or Codex login, so there’s no second AI bill. You can leave notes all over a deck and have your agent deal with them together. We haven’t tried that part, so we can’t say how good its slides are.",
      "**Small fixes don’t need the agent.** Retype a heading, change its size or color, or drag a picture to a better spot yourself. You can also change the typeface for the whole deck at once, if its slides were built to share fonts.",
      "**The presenter window is made for speaking.** It shows your notes, a timer and what’s coming next. You can enlarge the notes, turn the screen black or type a number to jump to a slide. Rehearse before a video call, though. One person reports that the talk ends if the shared window leaves full screen.",
      "**You can hand a deck over in several ways.** Save it as a web page, a PDF or a PowerPoint file, and none of them costs extra. Use a browser other than Safari when you want a PDF.",
    ],
    bad: [
      "**Your old decks stay behind.** Open Slide has no way to import a deck from PowerPoint, Keynote or Pitch, and it only makes widescreen slides. If your talks usually start from last year’s file, you’d be rebuilding it first.",
      "**In Open Slide 2.6.0, you can’t put something new on a slide by hand.** Your agent has to add any new text box, shape or blank page. You can duplicate a page and change what’s on it. Tools to add new items and pages came too late for 2.6.0, but the Agent-Native Store version has them.",
      "**It’s hard to share the work.** Nobody can join you in a deck live, and comments are instructions for your agent, with no names or replies. Colleagues can change words and pictures in a PowerPoint copy, but people report losing animations, transitions and playable videos.",
      "**The version with the agent needs a terminal.** That’s where you install and start Open Slide, and the terminal window has to stay open whenever you work on a deck. The Agent-Native Store version doesn’t need one, but it has no agent panel, so you edit a ready-made deck by hand.",
    ],
  },
  headline: "How does Open Slide feel next to PowerPoint?",
  body: "Quieter. Open Slide has a list of pages, your slide and one panel that changes with what you click. **PowerPoint shows you every tool. Open Slide shows you the slide.**",
  result:
    "It runs in your browser, but from your own computer, so your deck is a folder of files you keep.",
  snag: "Getting there isn’t PowerPoint-simple. You install Node.js, type three commands and leave a terminal window open while you work. A desktop app is listed as coming soon.",
  comparison: "Features: can Open Slide replace PowerPoint?",
  tradeoff:
    "For your own talks, it can. **For decks that pass between people, it can’t.** There’s no working together live and no way to open a PowerPoint file. Transitions and presenter view are there. Comments are notes to your agent, not a conversation with colleagues.",
  compatibility: {
    heading: "Can you bring your old decks into Open Slide?",
    body: "No. It can’t open PowerPoint, Keynote or Pitch files, so old slides have to be rebuilt. Slides are always widescreen, too. **If you live in an archive of old decks, that settles it.**",
    evidence: {
      label: "The open request to import PowerPoint files",
      href: "https://github.com/open-slide/open-slide/issues/726",
    },
  },
  takeaway:
    "**Switch if you start decks from scratch, already use Claude Code or Codex, and present them yourself.** **Stay with PowerPoint if you work in other people’s decks**, edit as a team or never want to see a terminal.",
  feedback:
    "Open Slide’s grades cover features and development. Speed isn’t graded yet, so there’s no overall grade. The features grade counts how many of 11 common slide jobs each app can do, with half a point for a job that works with a limit or needs a mod. For Open Slide, two of those half points come from mods made for its Agent-Native Store version. Without those two mods, Open Slide would score 45. We tried Open Slide’s presenter view and PowerPoint’s file editing ourselves, and read the rest in each maker’s documentation. We haven’t run the Agent-Native Store version, so what we say about it comes from its code. We ran Open Slide 2.6.0 on a Mac and copied 14 slides of a NASA talk into it with a script, which split long titles into separate lines. Then we edited, presented and exported them. We also opened the exported deck in PowerPoint for Mac and checked that its titles were real text and its pictures were separate. We didn’t try the picture-only export. We didn’t ask an agent to write slides, so what we say about that comes from Open Slide’s documentation and its users. Development is the share of full months since the first release that brought a new version, up to the last 12. Quotes come from Open Slide’s public issue list, where people go when something breaks, and don’t affect a grade.",
  activity:
    "**Work on Open Slide is steady.** From June to November 2026, its public code changed between 22 and 65 times a month. The count includes automated changes. Finished work isn’t always out right away. Adding a text box by hand was finished two days after version 2.6.0, and it isn’t in a release yet.",
  original: "powerpoint",
  stories: [
    {
      kind: "images",
      id: "agent",
      heading: "Can AI build the whole deck for you?",
      body: "That’s what it’s made for. Open Slide’s documentation says you describe a deck and your agent writes it page by page while you watch. After that, you select something and ask for a change, or pin notes to the slides and have the agent work through them all. **We haven’t judged how good its slides are**, and that depends a lot on the agent you connect. **Works well:** Open Slide’s documentation says it uses the Claude Code or Codex login you already have, so it adds no AI bill of its own. If you don’t have one, you’ll need to set it up first. **Falls short:** Your agent can only check how a slide looks if it has a browser tool. Without one, text can run off the page, so look through every slide before you present.",
      images: [
        {
          label: "Open Slide",
          src: "/store-preview/guides/openslide-review/agent-openslide.webp",
          alt: "Open Slide’s Agent panel, where a request to make the cover feel warmer is being carried out by Claude Code",
        },
        {
          label: "Open Slide",
          src: "/store-preview/guides/openslide-review/comment-openslide.webp",
          alt: "Open Slide’s comment mode, with three red pins on a slide and a note that says Add the meeting room",
        },
      ],
      credit: [
        {
          text: "How Open Slide’s agent works",
          href: "https://open-slide.dev/docs/core-feature/agent",
        },
        " · ",
        {
          text: "How agents check their slides",
          href: "https://github.com/open-slide/open-slide/pull/546",
        },
        " · ",
        {
          text: "Agent pictures by Open Slide, from a slightly earlier version",
          href: "https://github.com/open-slide/open-slide#readme",
        },
      ],
    },
    {
      kind: "images",
      id: "by-hand",
      heading: "Can you change a slide yourself?",
      body: "Yes, and this is what makes the AI bearable. Double-click a title and retype it, drag a picture or pick a color. **Nobody wants to write a message to move a heading.** In PowerPoint the same tools sit in the ribbon. In Open Slide they appear beside the slide when you need them. **Works well:** Text size, weight, color and position can all be changed without asking the agent. To change the typeface, use the Design panel, which works on slides built to use the deck’s shared fonts. **Falls short:** **You can change what’s on a slide, but you can’t add a text box, a shape or a blank page by hand.** You can duplicate a page you already have. For the rest, ask the agent. The developers have built this, but it isn’t in version 2.6.0. Parts kept in a separate shared file can’t be selected either.",
      images: [
        {
          label: "Open Slide",
          src: "/store-preview/guides/openslide-review/edit-openslide.webp",
          alt: "Open Slide with one line of a title selected and controls for weight, size, color and text",
        },
        {
          label: "PowerPoint",
          src: "/store-preview/guides/openslide-review/edit-powerpoint.webp",
          alt: "PowerPoint for Mac with the same title selected and the font tools in the ribbon",
        },
      ],
      credit: [
        {
          text: "Adding things by hand, built after 2.6.0",
          href: "https://github.com/open-slide/open-slide/pull/682",
        },
        " · ",
        {
          text: "The open problem with shared parts",
          href: "https://github.com/open-slide/open-slide/issues/327",
        },
        " · ",
        {
          text: "What Open Slide’s editor can do",
          href: "https://github.com/open-slide/open-slide#readme",
        },
        " · ",
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · ",
        {
          text: "PowerPoint pictures used with permission from Microsoft",
          href: "https://www.microsoft.com/en-us/legal/copyright/permissions",
        },
      ],
    },
    {
      kind: "images",
      id: "presenting",
      heading: "Can you present with notes and a timer?",
      body: "Yes, and it’s one of Open Slide’s best parts. A second window shows the current slide, the next one, your notes and a clock. You can jump to any slide by typing its number. **Works well:** You can make the notes larger, or turn the screen black while you talk. **Falls short:** **Take care on video calls.** One presenter reports that if the shared window leaves full screen, the talk ends and the presenter window stops controlling it. They say starting Presenter mode in a window avoids it. You’ll find Presenter mode in the Present menu. Rehearse with your call app first.",
      images: [
        {
          label: "Open Slide",
          src: "/store-preview/guides/openslide-review/presenter-openslide.webp",
          alt: "Open Slide’s presenter view with the current slide, the next slide, speaker notes and a timer",
        },
      ],
      credit: [
        {
          text: "The open request about leaving full screen",
          href: "https://github.com/open-slide/open-slide/issues/661",
        },
        " · ",
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
      ],
    },
    {
      kind: "images",
      id: "powerpoint",
      heading: "Can your colleagues edit it in PowerPoint?",
      body: "Yes, for small changes. Our NASA deck, exported from Open Slide, opened in PowerPoint for Mac without a repair message. **But each line break is fixed in place**, so longer rewrites will probably need their lines redone by hand. **Works well:** Titles stay real text and pictures stay separate, so you can change either in PowerPoint. The export menu also offers “Export as image PPTX”, for when the look matters more than editing. We haven’t tried that one. **Falls short:** People report that animations, transitions and playable videos are lost, and one says tables are hard to edit. Another says text wraps badly and overlaps in Google Slides.",
      images: [
        {
          label: "Open Slide",
          src: "/store-preview/guides/openslide-review/export-openslide.webp",
          alt: "Open Slide’s export menu with choices for HTML, PDF, PPTX and image PPTX",
        },
        {
          label: "PowerPoint",
          src: "/store-preview/guides/openslide-review/returned-powerpoint.webp",
          alt: "PowerPoint for Mac with a slide exported from Open Slide, with one line of the title selected as editable text",
        },
      ],
      credit: [
        {
          text: "Open Slide’s release notes on editable PowerPoint files",
          href: "https://github.com/open-slide/open-slide/releases/tag/%40open-slide/core%402.0.0",
        },
        " · ",
        {
          text: "Animations lost in PowerPoint files",
          href: "https://github.com/open-slide/open-slide/issues/592",
        },
        " · ",
        {
          text: "Tables in PowerPoint files",
          href: "https://github.com/open-slide/open-slide/issues/731",
        },
        " · ",
        {
          text: "Videos in PowerPoint files",
          href: "https://github.com/open-slide/open-slide/issues/645",
        },
        " · ",
        {
          text: "Overlapping text in Google Slides",
          href: "https://github.com/open-slide/open-slide/issues/541",
        },
        " · ",
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · ",
        {
          text: "PowerPoint pictures used with permission from Microsoft",
          href: "https://www.microsoft.com/en-us/legal/copyright/permissions",
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Do I need to know how to code to use Open Slide?",
      "**No, your agent writes the slides.** You do need to install Node.js and type three short commands to start.",
      "How to start Open Slide",
      "https://github.com/open-slide/open-slide#readme",
    ],
    [
      "Can I use Open Slide without AI?",
      "**Yes, to edit and present a deck you already have.** Making new slides without an agent means writing code.",
      "What Open Slide includes",
      "https://github.com/open-slide/open-slide#readme",
    ],
    [
      "Is there an Open Slide app without the terminal?",
      "**The version in the Agent-Native Store needs no terminal, but it works differently.** You start from a ready-made deck and edit it by hand, and you can add text, shapes and pages yourself. It has no agent panel.",
      "Open Slide in the Agent-Native Store",
      "https://www.agent-native.com/apps/store/openslide/",
    ],
    [
      "Can I share an Open Slide deck as a web page?",
      "**Yes.** It builds a small website you can put on any ordinary web host, or you can export a PDF. Use Chrome for the PDF, because Safari can’t make it.",
      "Open Slide on exporting",
      "https://open-slide.dev/docs/core-feature/export",
    ],
  ],
  notes: {
    "editable-pptx-files":
      "Open Slide can’t open a PowerPoint file. It exports one with editable text and no animations.",
    "live-editing": "With Open Slide, take turns with the files.",
    "macro-decks": "Open Slide can’t open PowerPoint files of any kind.",
    "presenter-view": "Both show your notes, the next slide and a timer.",
    "pdf-export": "Open Slide can’t export a PDF from Safari.",
    "hidden-slides":
      "The Skip slides mod gives Open Slide a short version of a talk. It’s for the Agent-Native Store version.",
    "print-handouts":
      "The Print handouts mod adds a page with room for notes. It’s for the Agent-Native Store version.",
    "slide-comments":
      "Open Slide’s comments are notes for your agent. They have no replies, so they don’t replace a conversation with colleagues.",
    "slide-transitions":
      "Open Slide’s transitions don’t carry over when you export to PowerPoint.",
    "font-replacement":
      "PowerPoint needs its desktop app for this. Open Slide’s Design panel does it for slides built to use the deck’s shared fonts.",
  },
  reports: [
    {
      name: "Open Slide",
      love: "People praise **using AI for the first draft** and how exported slides look.",
      miss: "People want **PowerPoint exports that keep their tables and animations**, and steadier control on video calls. The reports we read come from Open Slide’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "Hello, thanks for this great slide framework.",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/65",
        },
        {
          text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/731",
        },
        {
          text: "none of it survives a PPTX download",
          source: "GitHub, 2026, on transitions and animations",
          href: "https://github.com/open-slide/open-slide/issues/592",
        },
      ],
    },
  ],
};
