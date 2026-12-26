import { openslideNotes } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openslide: AppGuide = {
  id: "openslide",
  name: "Open Slide",
  path: "/apps/reviews/openslide/",
  opensWithClip: true,
  title: "Open Slide review: Can it replace PowerPoint in 2027?",
  description:
    "Open Slide builds new widescreen decks either by hand in Agent-Native or via Claude Code and Codex in a terminal, without importing existing PowerPoint (.pptx) files.",
  edition: "December 2026 · Open Slide 2.6.0",
  choice:
    "A free slide maker with manual editing in Agent-Native and AI drafting in the terminal",
  reason:
    "Built for new widescreen talks: the Agent-Native version edits locally by hand, while the terminal version pairs with Claude Code or Codex.",
  slides: [],
  verdict: {
    intro:
      "**Choose Open Slide for a new widescreen talk and keep PowerPoint for revising old decks.** In Agent-Native you edit by hand without an agent panel, while the terminal edition’s guide describes drafting slides with your Claude Code or Codex login.",
    good: [
      "**You can revise in batches with the coding agent you already have.** Open Slide’s documentation says you can pin notes in the terminal version and have Claude Code or Codex work through them together.",
      "**You can edit by hand in the Agent-Native version.** Its code includes tools to add text boxes, shapes and new slides.",
      "**Your audience doesn’t need Open Slide.** You can export a standalone web page or a PDF. Make the PDF in Chrome, because Safari can’t.",
    ],
    bad: [
      "**Can’t import existing PowerPoint decks.** We found no PowerPoint importer in Open Slide 2.6.0’s source code, and it builds widescreen slides only.",
      "**In the terminal version of Open Slide 2.6.0, you can’t add new elements by hand.** Your agent must add any new text box, shape or blank slide, though you can duplicate and edit existing slides.",
      "**PowerPoint exports have rough edges.** Release notes list editable PPTX export, but two users report losing animations and another reports hard-to-edit tables.",
      "**The agent edition requires keeping a terminal open.** Installing and running the terminal version needs Node.js and a live terminal session, while the Agent-Native version edits locally without the agent panel.",
    ],
  },
  headline: "Where do you start a talk in Open Slide?",
  body: "**The two editions start differently.** The terminal version runs in a browser paired with Claude Code or Codex to draft slides, while the Agent-Native version opens locally with a sample deck and manual tools.",
  result:
    "The terminal version runs in your browser and keeps your deck in a folder on your computer.",
  snag: "For the version with the agent panel, install Node.js and leave a terminal window open while you work.",
  comparison: "Features: can Open Slide replace PowerPoint?",
  tradeoff:
    "**Choose the handoff before you start.** A developer can work on Open Slide’s source files with a coding agent, while someone expecting to revise an existing PowerPoint deck needs PowerPoint or another app that opens it.\n\nOpen Slide’s guide describes transitions and a presenter view. In the terminal edition, comments give your agent instructions, so they don’t work like PowerPoint review threads.",
  compatibility: {
    heading: "Can you bring your old decks into Open Slide?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep PowerPoint for revising existing decks, and check exported tables and animations if you send a new Open Slide talk as PPTX.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PowerPoint decks (.pptx import)",
          cells: [
            { status: "missing", text: "No importer found" },
            "Plan to rebuild existing slides. Dragging one PowerPoint file into the Agent-Native version downloaded a copy without adding any slides. We found no importer in Open Slide 2.6.0’s source code.",
          ],
        },
        {
          app: "Editable PowerPoint export",
          cells: [
            { status: "unknown", text: "Text only checked" },
            "We opened a three-slide export in PowerPoint for Mac. The nine text boxes were editable. That tells us little about complex layouts, tables or animations.",
          ],
        },
      ],
    },
    body: "For sharing a finished deck without PowerPoint, Open Slide’s export guide covers building a small web page or saving a PDF from Chrome (Safari can’t make the PDF).",
    evidence: {
      label: "How Open Slide loads a deck",
      href: "https://github.com/open-slide/open-slide/blob/f6fbfe2424429b030f761a2e2cea269550c639cf/packages/core/src/vite/open-slide-plugin.ts#L29-L38",
    },
  },
  takeaway:
    "**Choose the Agent-Native version** to start from a sample deck and make changes yourself. **Choose the terminal version** to have Claude Code or Codex write a first draft.\n\nKeep PowerPoint if most of your work starts with a PPTX file.",
  feedback:
    "Open Slide’s grades cover features, compatibility and development. The features grade gives partial credit for tasks that have limits or need a mod. The mods for skipping slides and printing handouts work in the Agent-Native version. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. We tried importing one PowerPoint file in the Agent-Native version. We also pinned a comment to our own sample slide in a local build of the Agent-Native version. The other details about that version come from its source code. We checked the other features against the makers’ documentation and Open Slide’s code. We didn’t ask an agent to write slides, so what we say about that comes from Open Slide’s documentation and its users. For Development, we count how many of the last 12 full months had a dated release, starting with the first full month after launch for newer apps. Quotes come from Open Slide’s public issue list, where people go when something breaks, and don’t affect a grade.",
  method: [
    [
      "PowerPoint is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "On December 23, 2026, we tried macros, changing a font and printing handouts in PowerPoint for Mac 16.118. On December 24, we added a picture and a chart there. Google’s comparison with PowerPoint confirms that people can edit a deck together on SharePoint or OneDrive. We didn’t try that ourselves.",
    ],
    [
      "We found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility and a D overall. In the other direction, we exported three text slides from the Agent-Native version of Open Slide 2.6.0 in Chrome and checked text order and line breaks in PowerPoint for Mac 16.118. We didn’t test image-only export.",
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
      body: "**The terminal edition can draft a deck, but you still need to check the layout.** You can ask for design changes in ordinary language, such as a warmer look for a cover.\n\nThe earlier version pictured here shows Claude Code working on that request.\n\nThe Agent-Native edition has no agent panel.\n\nOpen Slide’s guide says you can use your Claude Code or Codex login to draft a deck and work through revisions. We haven’t judged the slides it makes.\n\nCheck that the text fits, especially if the agent has no browser to check the layout.",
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
      kind: "images",
      id: "pin-a-comment",
      heading: "Is Open Slide good for reviewing a deck together?",
      body: "**It works better for taking turns than for editing together.** In a local build of Open Slide 2.6.0 for Agent-Native, we could pin a reminder about a missing meeting point directly to the slide title.\n\nThat keeps the request beside the wording that needs work.\n\nThe Agent-Native edition keeps comments on your computer. For a team that needs to work on the same deck at once, Google Slides is a better fit.\n\nIn Open Slide’s terminal edition, comments can instead give a coding agent a batch of revisions.",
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
      id: "speaker-notes",
      heading: "Is Open Slide a good choice for presenting?",
      blocks: [
        {
          text: [
            "**It suits a talk you give from speaker notes.** A launch date can stay in your notes while the audience sees a clean cover slide. If you’ll send the deck around afterwards, include the date on a slide people can read without you.",
          ],
        },
        {
          text: [
            "Rehearse before a video call. One presenter reported that leaving full screen ended the talk and suggested using presenter mode in a window.",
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
      kind: "story",
      id: "share-the-deck",
      heading: "Can you give the finished deck to someone else?",
      blocks: [
        {
          text: [
            "**Yes if they only need to watch it.** Open Slide’s export guide covers a small web page or a PDF, so your audience doesn’t need the app. Make the PDF in Chrome, because Safari can’t.",
          ],
        },
        {
          text: [
            "**Be careful if they need to edit it in PowerPoint.** Our simple text slides opened in PowerPoint. We didn’t check tables or animations. Two users report losing animations and another says tables are hard to edit. If a client expects a PPTX, build the deck in PowerPoint.",
          ],
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Can I export editable PowerPoint slides?",
      "**Yes, for text.** Our three-slide export contained nine editable text boxes. Check tables and animations before you send the deck. Two users report losing animations, and another says tables are hard to edit.",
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
      "Can I share an Open Slide deck as a web page?",
      "**Yes.** It builds a small website you can put on any ordinary web host, or you can export a PDF. Use Chrome for the PDF, because Safari can’t make it.",
      "Open Slide on exporting",
      "https://open-slide.dev/docs/core-feature/export",
    ],
  ],
  notes: {
    "editable-pptx-files":
      "We found no PowerPoint importer in Open Slide 2.6.0’s source code, though its release notes describe editable PowerPoint exports.",
    "live-editing": "With Open Slide, take turns with the files.",
    "macro-decks":
      "We found no PowerPoint importer in Open Slide 2.6.0’s source code.",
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
