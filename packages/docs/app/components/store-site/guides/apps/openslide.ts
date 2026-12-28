import { openslideNotes } from "../clips";
import { powerpointPerformance } from "../powerpoint-performance";
import type { AppGuide } from "../types";
import { creditParts, libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openslide: AppGuide = {
  performance: powerpointPerformance.summary,
  id: "openslide",
  name: "Open Slide",
  path: "/apps/reviews/openslide/",
  opensWithClip: true,
  quickTake:
    "Build a deck by hand in **Open Slide** or ask a coding agent to draft it from the terminal.",
  title: "Open Slide review 2027: AI-built slide decks for developers",
  description:
    "Open Slide builds new widescreen decks either by hand in Agent-Native or via Claude Code and Codex in a terminal, without importing existing PowerPoint (.pptx) files.",
  edition: "Reviewed December 2026",
  choice: "A free Microsoft PowerPoint alternative for new presentations",
  reason:
    "**Start a widescreen talk from scratch.** Edit by hand in Agent-Native or draft slides with Claude Code or Codex in a terminal.",
  hideOriginalGallery: true,
  slides: [],
  verdict: {
    intro:
      "A deck made in **Open Slide** can be ready to present yet hard to update in PowerPoint, especially the charts.",
    good: [
      "**Give your agent several revisions at once.** In the terminal version, pin a note to each part of the deck you want Claude Code or Codex to change.",
      "**You can build slides by hand in Agent-Native.** Add slides, text boxes and shapes yourself.",
      "**Your audience doesn’t need Open Slide.** You can export a standalone web page or a PDF. Make the PDF in Chrome, because Safari can’t.",
    ],
    bad: [
      "**You’ll need to rebuild old talks.** We found no PowerPoint importer in the source code, and Open Slide makes widescreen slides only.",
      "**In the terminal edition, your agent adds new slides, text boxes and shapes.** You can duplicate and edit existing slides by hand.",
      "**Tables can be hard to update in PowerPoint.** Our table came through as separate boxes and the chart as a picture. Two users also reported losing animations.",
      "**Keep a terminal open while you work with an agent.** You’ll need Node.js for that setup. Agent-Native lets you edit locally without the agent panel.",
    ],
  },
  headline: "How does it compare with PowerPoint?",
  body: "**You can edit text on the slide as in PowerPoint, but the way you start a deck differs.** In Agent-Native you edit a sample deck by hand, while the terminal edition pairs a browser with Claude Code or Codex.",
  result:
    "The terminal version runs in your browser and keeps your deck in a folder on your computer.",
  snag: "Get installs Open Slide without the agent panel. For that, install Node.js and leave a terminal window open while you work.",
  comparison: "Can it replace PowerPoint?",
  tradeoff:
    "**Start with the files your team needs to edit.** A developer can revise Open Slide’s source files with a coding agent. A colleague bringing an existing PowerPoint deck will need an app that can open it.\n\nOpen Slide offers transitions and a presenter view. In the terminal version, comments give your agent instructions instead of starting a discussion with colleagues.",
  compatibility: {
    heading: "Can I reuse a PowerPoint deck?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Keep PowerPoint for existing decks.** If you send a new Open Slide talk as a PPTX file, check tables and animations before sharing it.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PowerPoint decks (.pptx import)",
          cells: [
            { status: "missing", text: "No importer found" },
            "**Open Slide can’t import a PowerPoint deck.** Dragging one in only downloads a copy and adds no slides, so plan to rebuild existing slides.",
          ],
        },
        {
          app: "Editable PowerPoint export",
          cells: [
            { status: "partial", text: "Table splits into boxes" },
            "**Text and shapes stayed editable, but the table and chart didn’t.** Our six-slide deck opened in PowerPoint for Mac 16.118 without a repair warning, with its speaker notes. The table arrived as separate boxes and lines, the chart as a picture, and a heading font the Mac didn’t have showed as a plain one. In a separate one-slide test, a rectangle faded in during the Open Slide presentation. The PPTX kept the rectangle but had no animation timing for it.",
          ],
        },
      ],
    },
    body: "**Share a finished deck as a web page or PDF** if your audience doesn’t need to edit it. Use Chrome for the PDF because Safari can’t make one.",
    evidence: {
      label: "How Open Slide loads a deck",
      href: "https://github.com/open-slide/open-slide/blob/f6fbfe2424429b030f761a2e2cea269550c639cf/packages/core/src/vite/open-slide-plugin.ts#L29-L38",
    },
  },
  takeaway:
    "**Choose the Agent-Native version** to start from a sample deck and make changes yourself. **Choose the terminal version** to have Claude Code or Codex write a first draft.\n\nKeep PowerPoint if most of your work starts with a PPTX file. If your client needs to update a chart’s numbers, build it in PowerPoint. Our exported chart was a picture.",
  feedback:
    "Open Slide’s grades cover features, compatibility, performance, development and user feedback. The features grade gives partial credit for tasks that have limits or need a mod. The mods for skipping slides and printing handouts work in the Agent-Native version. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. We tried importing one PowerPoint file in the Agent-Native version. We also pinned a comment to our own sample slide in a local build of the Agent-Native version. The other details about that version come from its source code. We checked the other features against the makers’ documentation and Open Slide’s code. Claude Code followed the slide-writing guide installed by Open Slide 2.6.0 with CLI 2.0.1. We inspected the exported PowerPoint file separately from the three-slide test. We didn’t use the built-in agent panel. For Development, we count how many of the last 12 full months had a dated release, starting with the first full month after launch for newer apps. Quotes come from Open Slide’s public issue list, where people go when something breaks, and don’t affect a grade.",
  method: [
    [
      "PowerPoint is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "On December 23, 2026, we tried macros, changing a font and printing handouts in PowerPoint for Mac 16.118. On December 24, we added a picture and a chart there. Google’s comparison with PowerPoint confirms that people can edit a deck together on SharePoint or OneDrive. We didn’t try that ourselves.",
    ],
    [
      "We found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility. In the other direction, we exported three text slides from the Agent-Native version of Open Slide 2.6.0 in Chrome and checked text order and line breaks in PowerPoint for Mac 16.118. We didn’t test image-only export. Separately, a six-slide deck from Open Slide core 2.6.0 and CLI 2.0.1 opened in PowerPoint for Mac 16.118 without a repair prompt. We didn’t check Windows or video. In a separate local build of Open Slide 2.6.0, we gave one rectangle a 600 ms fade in code and left another static. We stepped back and forward in Present mode to see the fade. Both shapes were in the exported slide’s XML, with no animation timing. We didn’t play that file in PowerPoint.",
    ],
    [
      "Homebrew lists a new version of PowerPoint for Mac in each of the 12 months we checked.",
    ],
  ],
  credits: [{ text: "Agent panel picture: an earlier version of Open Slide." }],
  original: "powerpoint",
  stories: [
    {
      kind: "images",
      id: "agent",
      heading: "How much of the design can I leave to AI?",
      body: "**Claude Code wrote six slides that all opened in Open Slide.** The first draft hid bullets and list numbers, so we revised the styles once to bring them back.\n\nAll six slides kept their speaker notes in PowerPoint for Mac. The headings looked different because PowerPoint substituted another font for the missing Fraunces.\n\nWe used Open Slide’s writing guide in the terminal. The picture shows the built-in agent panel in an earlier version, which we didn’t test.",
      images: [
        {
          label: "Open Slide · earlier version",
          src: "/store-preview/guides/openslide-review/agent-openslide.webp",
          alt: "Open Slide’s Agent panel, where a request to make the cover feel warmer is being carried out by Claude Code",
          width: 2000,
          height: 1268,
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
      ],
    },
    {
      kind: "story",
      id: "speaker-notes",
      heading: "Can I keep talking points off the slides?",
      blocks: [
        {
          text: [
            "**Presenter view lets you read speaker notes without putting them on the slide.** If you share the deck later, keep essentials like dates on the slide so readers can find them without you.",
          ],
        },
        {
          text: [
            "One presenter reported that leaving full screen ended the talk. They suggested opening presenter mode in a window for video calls.",
          ],
        },
      ],
      clip: openslideNotes,
      credit: [
        {
          text: "A presenter’s report",
          href: "https://github.com/open-slide/open-slide/issues/661",
        },
      ],
    },
    {
      kind: "images",
      id: "pin-a-comment",
      heading: "Can a team review a deck together?",
      body: "**Open Slide works better for taking turns than for editing together.** You can pin a comment beside the words you want changed, but in Agent-Native the comments stay on your computer.\n\nChoose Google Slides if everyone needs to work on the deck at once. In the terminal version of Open Slide, a coding agent can work through several pinned comments together.",
      images: [
        {
          label: "Open Slide 2.6.0 · Agent-Native version",
          src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
          alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
          width: 1440,
          height: 900,
        },
      ],
      credit: creditParts([
        libraryOfCongress("https://www.loc.gov/item/2013632217/"),
      ]),
    },
    {
      kind: "story",
      id: "share-the-deck",
      heading: "What can a client view or edit after export?",
      blocks: [
        {
          text: [
            "**For viewing, send a web page or a PDF.** Open Slide’s guide recommends Chrome for making the PDF because Safari can’t do it.",
          ],
        },
        {
          text: [
            "**Your client can edit text and shapes in PowerPoint for Mac.** Changes to both were still there after we saved and reopened the six-slide deck.",
          ],
        },
        {
          images: [
            {
              label: "PowerPoint",
              width: 2000,
              height: 1250,
              src: "/store-preview/guides/openslide-review/returned-powerpoint.webp",
              alt: "The deck Open Slide exported, open in PowerPoint with its SCIENCE text box selected for editing",
            },
          ],
        },
        {
          text: [
            "**The table came through as separate boxes.** You can edit each box individually. The chart was a picture, so you can’t change its numbers in PowerPoint.",
          ],
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Can I export editable PowerPoint slides?",
      "**Yes, for text and shapes.** In PowerPoint for Mac, the table split into editable boxes and the chart became a picture. Don’t count on a fade carrying over. A rectangle faded in on a different slide in Open Slide, but its PPTX file contained no animation timing. We didn’t play that file in PowerPoint.",
      "Open Slide’s PowerPoint export",
      "https://github.com/open-slide/open-slide/releases/tag/%40open-slide/core%402.0.0",
    ],
    [
      "Can I present on a video call?",
      "**Rehearse first.** One presenter reports that leaving full screen ends the talk. They suggest starting presenter mode in a window.",
      "A presenter’s report",
      "https://github.com/open-slide/open-slide/issues/661",
    ],
    [
      "Do I need to know how to code to use Open Slide?",
      "**No.** In the terminal version your agent writes the slides from plain-language prompts, and you can edit slide text directly.",
      "How to start Open Slide",
      "https://github.com/open-slide/open-slide#readme",
    ],
    [
      "Can I use Open Slide without AI?",
      "**Yes.** In the terminal version you can duplicate and edit existing slides, and the Agent-Native version includes manual tools for adding pages, text and shapes.",
      "What Open Slide includes",
      "https://github.com/open-slide/open-slide#readme",
    ],
    [
      "Is there an Open Slide app without the terminal?",
      "**Yes.** The Agent-Native version opens locally with a sample deck, manual editing and comment threads, without the agent panel.",
      "How the Agent-Native version works",
      "https://github.com/BuilderIO/agent-native/blob/main/mods/openslide/SOURCE.md",
    ],
    [
      "What else makes slides from code?",
      "**Slidev lets developers write slides in Markdown.** We haven’t tested it for this review.",
      "Slidev",
      "https://sli.dev/",
    ],
    [
      "Can I share an Open Slide deck as a web page?",
      "**Yes.** It builds a small website you can put on any ordinary web host, or you can export a PDF. Use Chrome for the PDF, because Safari can’t make it.",
      "Open Slide on exporting",
      "https://open-slide.dev/docs/core-feature/export",
    ],
  ],
  notes: {
    "pictures-and-charts":
      "In PowerPoint for Mac, we added a picture and a chart that updated when its numbers changed. Open Slide’s terminal version can add pictures, but the Agent-Native version has picture insertion turned off. Charts require code.",
    themes:
      "PowerPoint themes and slide masters set colors, fonts and layouts. In Open Slide’s terminal version, an agent can apply a named theme’s fonts and colors across the deck.",
    shapes:
      "PowerPoint lets you type inside shapes and control their alignment and order. Open Slide can align and stack rectangles, rounded rectangles, ellipses and lines. We couldn’t confirm whether you can type inside them.",
    tables:
      "PowerPoint inserts an editable table. Open Slide has no button to add one, but you or a coding agent can write a table in the slide’s code.",
    "editable-pptx-files":
      "We found no PowerPoint importer in Open Slide’s code, though its release notes describe editable PowerPoint exports.",
    "live-editing": "With Open Slide, take turns with the files.",
    "macro-decks": "We found no PowerPoint importer in Open Slide’s code.",
    "slide-layouts":
      "Open Slide uses themes instead of layouts with placeholders.",
    "presenter-view": "Open Slide’s presenter view includes speaker notes.",
    "pdf-export": "Open Slide can’t export a PDF from Safari.",
    "hidden-slides":
      "The Skip slides mod gives Open Slide a short version of a talk. It’s for the Agent-Native version.",
    "print-handouts":
      "The Print handouts mod adds a page with room for notes. It’s for the Agent-Native version.",
    "slide-comments":
      "In the terminal version, comments are instructions for your agent. The Agent-Native version’s code shows local comments with replies.",
    "slide-transitions":
      "Open Slide’s transitions don’t carry over when you export to PowerPoint.",
    "font-replacement":
      "Open Slide’s Design panel changes fonts on slides built to share them.",
  },
  reports: [
    {
      name: "Open Slide",
      love: "One user likes **how the exported slides look**, even though the tables are hard to edit.",
      miss: "People want **PowerPoint exports that keep their tables and animations**, and steadier control on video calls. The reports we quote come from Open Slide’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "Hello, thanks for this great slide framework.",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/65",
          emphasis: "thanks for this great slide framework",
        },
        {
          text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation",
          source: "GitHub, 2026",
          href: "https://github.com/open-slide/open-slide/issues/731",
          emphasis: "makes tables hard to edit",
        },
        {
          text: "none of it survives a PPTX download",
          source: "GitHub, 2026, on transitions and animations",
          href: "https://github.com/open-slide/open-slide/issues/592",
          emphasis: "none of it survives a PPTX download",
        },
      ],
    },
  ],
};
