import { clipSlide, deckcraftSorterClip } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const deckcraft: AppGuide = {
  id: "deckcraft",
  name: "DeckCraft",
  path: "/apps/reviews/deckcraft/",
  title: "DeckCraft review: Can it replace PowerPoint in 2027?",
  description:
    "DeckCraft is a free, open-source editor for talks you write yourself, with tabs, thumbnails and speaker notes where PowerPoint puts them. Video in a talk and complex animations need rehearsal, and the web edition can’t use fonts installed on your computer.",
  edition:
    "DeckCraft 0.20.0 for Mac, tested in December 2026. Get installs the web edition.",
  choice: "A free, open-source PowerPoint alternative",
  reason:
    "DeckCraft for Mac puts the tabs and speaker notes where PowerPoint users expect them. **Check your fonts first.** The web edition can’t use fonts installed on your computer.",
  window: {
    src: "/store-preview/apps/deckcraft-clip.webp",
    width: 1280,
    height: 800,
    alt: "A travel slideshow in DeckCraft, with slide thumbnails on the left and the title slide open in the middle",
  },
  slides: [
    clipSlide(deckcraftSorterClip),
    {
      src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
      alt: "The NASA cover slide in DeckCraft.",
    },
  ],
  originalLead: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
  verdict: {
    intro:
      "DeckCraft puts familiar PowerPoint tools in a free slide editor. Will a company deck **keep its custom fonts and animations** on the computer you present from?",
    good: [
      "**Everyday edits take little searching.** You can rewrite a heading on the slide and rearrange the talk in the slide sorter.",
      "**Your speaking notes are in reach.** They sit just below the slide as you write, so you can move a long explanation off the screen.",
      "**There’s nothing to sign up for.** You don’t need an account or a subscription, there’s no built-in AI assistant, and the desktop app works offline on Mac, Windows and Linux.",
    ],
    bad: [
      "**Check which fonts you need.** Get installs the web edition, so use the desktop app instead if you need a font installed on your computer.",
      "**Keep a copy of any charts with embedded data.** DeckCraft’s own tests show that editing a chart can remove its Excel workbook.",
      "**Rehearse with your presentation screen connected.** People have reported crashes, videos that didn’t play and speaker notes showing on the audience’s screen.",
      "**You have to remember to save.** DeckCraft can recover work after a crash, but it doesn’t save as you go.",
    ],
  },
  headline: "What is DeckCraft like if you know PowerPoint?",
  body: "**You can work on the whole talk or one slide at a time.** As in PowerPoint, use the slide sorter to put the argument in order, then click a heading on a slide to rewrite it.",
  result:
    "When you’re cutting a talk for time, you can hide a slide without deleting it. Keep the longer explanation in the notes below the slide.",
  snag: "Rehearse in the edition you’ll present from. Every deck kept our edit back in PowerPoint, but some slides looked different in the web editor.",
  comparison: "Features",
  tradeoff:
    "**Rehearse any slide that builds up one step at a time.** DeckCraft’s documentation lists only some of PowerPoint’s animation effects.\n\nDeckCraft’s guide describes an MCP server that lets a coding agent edit slides. Keep PowerPoint if you automate edits with macros, because DeckCraft can’t open .pptm decks.",
  compatibility: {
    heading: "What should I check before sending a deck back?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Before you send the deck back, make sure the next person can still edit the chart data. Keep the original until they confirm.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PowerPoint file (.pptx)",
          cells: [
            { status: "partial", text: "12 of 19 files looked right" },
            "We checked five slides in each deck in DeckCraft’s web edition. Back in PowerPoint, all 19 decks kept our edit and 18 looked right.",
          ],
        },
        {
          app: "Chart with an embedded Excel workbook",
          cells: [
            {
              status: "partial",
              text: "DeckCraft’s own tests: data can be lost",
            },
            "Editing the chart can **remove the Excel workbook behind it**, so the data stops being editable.",
          ],
        },
        {
          app: "Legacy PowerPoint file (.ppt)",
          cells: [
            { status: "partial", text: "Opens with losses" },
            "**Animations and links can be lost**. Convert important ones in PowerPoint first.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "DeckCraft’s tests for embedded workbooks",
      href: "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/crates/pptx/tests/it/chart_embed.rs#L94-L144",
    },
  },
  takeaway:
    "**Choose DeckCraft if you write your own talks** and can rehearse on the computer you’ll use. For a company typeface, use the desktop app with the font installed because the web edition can’t use fonts on your computer.\n\n**Keep PowerPoint for video, complex animations or charts a colleague needs to update.**\n\nA rehearsal can tell you whether the video plays. It won’t tell you whether the spreadsheet behind a chart is still there.",
  feedback:
    "Most of DeckCraft’s user reports come from its issue tracker, where people go when something breaks. The GitHub issue quotes shown here are not included in the user-report count.",
  method: [
    [
      "Our notes on the presenter window, handout printing, PDF options and font replacement refer to the Mac app. The paste warnings and English-only menus refer to DeckCraft 0.20.",
    ],
    [
      "PowerPoint is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "On December 23, 2026, we tried macros, changing a font and printing handouts in PowerPoint for Mac 16.118. On December 24, we added a picture and a chart there. Google’s comparison with PowerPoint confirms that people can edit a deck together on SharePoint or OneDrive. We didn’t try that ourselves.",
    ],
    [
      "Homebrew lists a new version of PowerPoint for Mac in each of the 12 months we checked.",
    ],
    [
      "DeckCraft’s web edition passed all three steps with 12 of 19 published PowerPoint files: 12 looked right in DeckCraft, all 19 opened in PowerPoint with our edit in place, and 18 copies looked right in PowerPoint.",
    ],
    [
      "Two AI models each judged pictures of five slides in each deck, not every slide. Where they disagreed, a third model decided. Two of the seven failing decks each failed only because of one picture that was decided 2 to 1. We’d planned 20 decks, but too few passed our checks for picture rights and private details. The web edition replaced some installed fonts, such as Arial, and its Rescan Installed Fonts button loaded nothing in our test. A different font alone didn’t count as a fault, and we couldn’t tell whether fonts caused any of the failures.",
    ],
  ],
  original: "powerpoint",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "presenting-with-deckcraft",
      heading: "Can I rely on DeckCraft for a live presentation?",
      body: "**For a simple talk, yes. Rehearse on the presentation computer if you rely on video or animation.** The familiar transition controls make it easy to plan how one slide gives way to the next.\n\nDeckCraft’s documentation lists 64 animation effects and rules out WMV video. Users have reported a crash on a MacBook Pro with a Touch Bar and a video that wouldn’t start on Linux.\n\n**Check what your audience sees.** One presenter shared their notes by mistake when the two windows appeared on the same screen.\n\nMove the notes to your own screen before you start.",
      images: [
        {
          label: "PowerPoint’s Transitions tab",
          src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
          alt: "The Transitions tab in PowerPoint for Mac above a NASA slide",
        },
        {
          label: "DeckCraft’s Transitions tab",
          src: "/store-preview/guides/powerpoint/transitions-deckcraft.webp",
          alt: "The Transitions tab in DeckCraft above a NASA slide",
        },
      ],
      credit: [
        ...creditParts([works.expandingOurView]),
        " · ",
        {
          text: "Crash with a Touch Bar",
          href: "https://github.com/storytold/deckcraft/issues/2586",
        },
        " · ",
        {
          text: "Video on Linux",
          href: "https://github.com/storytold/deckcraft/issues/3010",
        },
        " · ",
        {
          text: "Notes in a shared screen",
          href: "https://github.com/storytold/deckcraft/issues/2377",
        },
        " · ",
        {
          text: "Animation effects",
          href: "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/animation-parity.md",
        },
        " · ",
        {
          text: "Videos and presenter view",
          href: "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/slideshow-parity.md",
        },
      ],
    },
    {
      kind: "images",
      id: "fonts-in-deckcraft",
      heading: "Will my PowerPoint slides look the same in DeckCraft?",
      body: "**The web edition can change the layout, especially if your deck uses custom fonts.** Crowded headings stand out in the slide sorter, but smaller labels need a closer look.\n\nThe web edition Get installs can’t use the fonts on your computer, and DeckCraft’s documentation warns that it can show boxes in place of Arabic or Hebrew letters.\n\nDeckCraft for Mac uses installed fonts, though one user reported trouble with an Arabic one.",
      images: [
        {
          label: "PowerPoint’s slide sorter",
          src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
          alt: "The NASA deck as a grid of thumbnails in PowerPoint for Mac",
        },
        {
          label: "DeckCraft for Mac with the whole talk in view",
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft",
        },
      ],
      credit: [
        ...creditParts([works.expandingOurView]),
        " · ",
        {
          text: "A font that isn’t recognized",
          href: "https://github.com/storytold/deckcraft/issues/2479",
        },
        " · ",
        {
          text: "DeckCraft’s web fonts and language support",
          href: "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/gaps.md#localization",
        },
      ],
    },
    {
      kind: "images",
      id: "copy-and-paste-in-deckcraft",
      heading: "Can I reuse slides, pictures and text in DeckCraft?",
      body: "**Revising a heading is easier than assembling a new talk from old slides.** For text from another app, the keyboard shortcut is safer than the Paste button or right-click Paste.\n\nPeople report that both can erase the selected text without inserting what you copied from another app.\n\nIf that happens, press Undo.\n\nSlides and shapes can’t be copied between two DeckCraft windows. A report of copied pictures not arriving, on several systems, is still open too, so use the Picture button if yours doesn’t.\n\nWe haven’t tested pasting from other apps ourselves.",
      images: [
        {
          label: "PowerPoint’s Home tab",
          src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
          alt: "A text box selected on a NASA slide in PowerPoint for Mac",
        },
        {
          label: "DeckCraft’s Home tab, with Paste on the left",
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft",
        },
      ],
      credit: [
        ...creditParts([works.expandingOurView]),
        " · ",
        {
          text: "The Paste button",
          href: "https://github.com/storytold/deckcraft/issues/2128",
        },
        " · ",
        {
          text: "Pasting pictures",
          href: "https://github.com/storytold/deckcraft/issues/763",
        },
        " · ",
        {
          text: "Copying between windows",
          href: "https://github.com/storytold/deckcraft/issues/2316",
        },
      ],
    },
  ],
  notes: {
    "editable-pptx-files":
      "DeckCraft opens and saves PPTX files. Work on a copy if you need to send changes back.",
    "live-editing": "Take turns editing the DeckCraft file.",
    "macro-decks": "DeckCraft doesn’t support PPTM files.",
    "slide-layouts":
      "Use a slide layout in DeckCraft to give successive slides the same structure.",
    "presenter-view":
      "DeckCraft opens your notes in a separate window. Move it to your own screen before you start.",
    "pdf-export": "You can include speaker notes in the PDF.",
    "hidden-slides":
      "Hide a slide in DeckCraft to leave it out of the talk without deleting it.",
    "print-handouts":
      "Choose a layout and finish printing in the viewer that opens.",
    "slide-comments": "Leave a comment on a slide in DeckCraft.",
    "slide-transitions":
      "Some effects look different in DeckCraft. Rehearse the ones that matter.",
    "font-replacement":
      "DeckCraft changes one typeface at a time. Check small labels after each change.",
  },
  reports: [
    {
      name: "DeckCraft",
      love: "One user likes how DeckCraft runs on a weak laptop. Another appreciates being able to script it.",
      miss: "One presenter’s notes window also appeared on the shared screen. That report comes from DeckCraft’s issue tracker. This GitHub report isn’t included in the count above.",
      quotes: [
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
          text: "When I am presenting with presenter mode and share only the screen dedicated for my slides, it also shows in the shared screen the presenter notes window",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/deckcraft/issues/2377",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I use DeckCraft in my own language?",
      "You can write slides in other languages, but the release we checked had English menus only. German has since been added to the code for a later release.",
      "Languages in DeckCraft 0.20",
      "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/localization-parity.md",
    ],
    [
      "Does DeckCraft work offline?",
      "Yes, the desktop app does. The browser version can’t use the fonts on your computer and comes with only two of its own, so scripts like Arabic and Hebrew can show as boxes.",
      "DeckCraft’s list of language gaps",
      "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/gaps.md#localization",
    ],
    [
      "Can DeckCraft open old .ppt files?",
      "Yes, but they lose more than newer files do, including animations and links. Convert important ones in PowerPoint first, and work on a copy.",
      "What DeckCraft leaves out of .ppt files",
      "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/gaps.md#legacy-ppt-import-is-partial",
    ],
  ],
};
