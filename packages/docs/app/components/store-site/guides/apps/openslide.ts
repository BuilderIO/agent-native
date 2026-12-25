import { clipSlide, openslideNotes } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openslide: AppGuide = {
  id: "openslide",
  name: "Open Slide",
  path: "/apps/reviews/openslide/",
  opensWithClip: true,
  title: "Open Slide review: can AI build your slides in 2027?",
  description:
    "Open Slide suits new talks. Use the Agent-Native version to edit slides by hand or the terminal version to work with Claude Code or Codex. Keep PowerPoint for existing decks.",
  edition: "December 2026 · Open Slide 2.6.0",
  choice: "A free slide maker built around your AI agent",
  reason:
    "**Start with a new talk.** The Agent-Native version opens with a sample deck. For the AI agent, install Open Slide from a terminal.",
  slides: [
    clipSlide(openslideNotes),
    {
      src: "/store-preview/guides/openslide-review/agent-openslide.webp",
      alt: "Open Slide’s Agent panel, where a request to make the cover feel warmer is being carried out by Claude Code",
      caption: "This is an earlier version of Open Slide’s terminal edition.",
      width: 2000,
      height: 1268,
    },
  ],
  verdict: {
    intro:
      "Open Slide builds new widescreen decks in the browser and comes in two distinct editions: a terminal edition whose documentation describes using your Claude Code or Codex login to draft slides, and the Agent-Native edition for editing locally by hand without an agent panel. We found no PowerPoint importer in Open Slide 2.6.0’s source code.",
    good: [
      "**You can ask for several changes at once.** Open Slide’s documentation says the terminal version uses your Claude Code or Codex login and lets you leave notes for your agent to work through together.",
      "**You can make changes yourself.** The Agent-Native version’s code includes tools for adding a text box, a shape or a page.",
      "**Your audience doesn’t need Open Slide.** The export guide explains how to put a talk on your own website or share a PDF.",
    ],
    bad: [
      "**Keep PowerPoint for updates to old talks.** We found no PowerPoint importer in Open Slide 2.6.0’s source code, and it makes widescreen slides only.",
      "**In the terminal version of Open Slide 2.6.0, you can’t add new elements by hand.** Your agent has to add any new text box, shape or blank page, though you can duplicate an existing slide and edit its contents.",
      "**Check the copy you send.** Open Slide’s release notes describe editable PowerPoint exports, but two users report losing animations.",
      "**The version with the agent needs a terminal.** That’s where you install and start Open Slide, and the terminal window has to stay open whenever you work on a deck. The Agent-Native version’s build notes describe a local editor without the agent panel.",
    ],
  },
  headline: "Where do you start a talk in Open Slide?",
  body: "**For a first draft from an agent, start in a terminal.** Open Slide’s instructions show how to open the editor in your browser and ask Claude Code or Codex for a deck.",
  result:
    "The terminal version runs in your browser and keeps your deck in a folder on your computer.",
  snag: "For the version with the agent panel, install Node.js and leave a terminal window open while you work.",
  comparison: "Features: can Open Slide replace PowerPoint?",
  tradeoff:
    "Open Slide’s documentation covers transitions and a presenter view for new talks, **but we found no PowerPoint importer for revising existing decks.** In the terminal version, comments act as instructions for your agent rather than team review threads.",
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
            "We found no PowerPoint importer in Open Slide 2.6.0’s source code. In our test of the Agent-Native version, dropping in one PowerPoint file downloaded a copy and added no slides.",
          ],
        },
        {
          app: "Editable PowerPoint export",
          cells: [
            { status: "unknown", text: "Documented, untested" },
            "Release notes describe editable PPTX export, but two users report losing animations, and another says tables are hard to edit.",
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
    "**Choose the Agent-Native version** to start from a sample deck and make changes yourself. **Choose the terminal version** to have Claude Code or Codex write a first draft. Keep PowerPoint if most of your work starts with a PPTX file.",
  feedback:
    "Open Slide’s grades cover features, compatibility and development. The features grade gives partial credit for tasks that have limits or need a mod. The mods for skipping slides and printing handouts work in the Agent-Native version. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. We tried importing one PowerPoint file in the Agent-Native version. We also pinned a comment to our own sample slide in a local build of the Agent-Native version. The other details about that version come from its source code. We checked the other features against the makers’ documentation and Open Slide’s code. We didn’t ask an agent to write slides, so what we say about that comes from Open Slide’s documentation and its users. For Development, we count how many of the last 12 full months had a dated release, starting with the first full month after launch for newer apps. Quotes come from Open Slide’s public issue list, where people go when something breaks, and don’t affect a grade.",
  method: [
    [
      "PowerPoint sets the standard for its own files, so we didn't measure its A for compatibility.",
    ],
    [
      "On December 23, 2026, we tried macros, changing a font and printing handouts in PowerPoint for Mac 16.118. On December 24, we added a picture and a chart there. We couldn’t confirm editing a deck together live. It counts as zero, and either answer leaves its Features letter the same.",
    ],
    [
      "We found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility and a D overall.",
    ],
    [
      "We couldn’t verify a full year of dated releases for PowerPoint, so we removed its Development grade.",
    ],
  ],
  credits: [
    {
      text: "Agent panel screenshot: This is an earlier version of Open Slide’s terminal edition.",
    },
  ],
  original: "powerpoint",
  stories: [
    {
      kind: "images",
      id: "agent",
      heading: "Can AI build the whole deck for you?",
      body: "Yes, in the terminal version. Open Slide’s documentation says you describe a deck and your agent writes it page by page while you watch. After that, you select something and ask for a change, or pin notes to the slides and have the agent work through them all. **The Agent-Native edition has no agent panel**, though you can pin local comments directly to slide elements (as shown below) and save changes on your Mac. We haven’t judged the quality of slides made by an agent. **Works well:** Open Slide’s documentation says it uses the Claude Code or Codex login you already have, so it adds no AI bill of its own. If you don’t have one, you’ll need to set it up first. **Falls short:** Your agent can only check how a slide looks if it has a browser tool. Without one, text can run off the page, so look through every slide before you present.",
      images: [
        {
          label: "Open Slide 2.6.0 · Agent-Native version",
          src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
          alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
          width: 1440,
          height: 900,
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
        ". We made the Coast walk slide and took the screenshot. Photo: ",
        {
          text: "Carol M. Highsmith Archive, Library of Congress",
          href: "https://www.loc.gov/item/2013632217/",
        },
        ". Cropped and tinted blue on the slide. No known restrictions on publication.",
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Can I export editable PowerPoint slides?",
      "**Yes, according to Open Slide’s release notes.** Check tables and animations before you send the deck. Two users report losing animations, and another says tables are hard to edit.",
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
      "**No.** Open Slide’s documentation says the agent writes the slides in the terminal version. You can edit the text yourself.",
      "How to start Open Slide",
      "https://github.com/open-slide/open-slide#readme",
    ],
    [
      "Can I use Open Slide without AI?",
      "**Yes.** In the terminal version you can duplicate a page and edit what’s on it. The Agent-Native version’s code also shows tools for adding pages, text and shapes.",
      "What Open Slide includes",
      "https://github.com/open-slide/open-slide#readme",
    ],
    [
      "Is there an Open Slide app without the terminal?",
      "**Yes.** The Agent-Native version opens with a sample deck. Its build notes describe local editing and comment threads without the agent panel.",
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
