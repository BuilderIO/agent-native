import { deckcraftFlagOverflow, workflowImage } from "../../workflow-clips";
import {
  clipSlide,
  deckcraftCopyPaste,
  deckcraftFonts,
  deckcraftPresenting,
  deckcraftSorterClip,
} from "../clips";
import { powerpointPerformance } from "../powerpoint-performance";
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
  choice: "A free, open-source Microsoft PowerPoint alternative",
  reason:
    "DeckCraft puts tabs and speaker notes where PowerPoint users expect them. **Rehearse with your own slides** because fonts and animations can change.",
  window: {
    src: "/store-preview/apps/deckcraft-clip.webp",
    width: 1280,
    height: 800,
    alt: "A travel slideshow in DeckCraft, with slide thumbnails on the left and the title slide open in the middle",
  },
  slides: [
    {
      src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
      alt: "The NASA cover slide in DeckCraft.",
    },
    clipSlide(deckcraftSorterClip),
  ],
  originalLead: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
  verdict: {
    intro:
      "Will your PowerPoint deck **keep its custom fonts and animations** when you present it in DeckCraft?",
    good: [
      "**Everyday edits take little searching.** You can rewrite a heading on the slide and rearrange the talk in the slide sorter.",
      "**Your speaking notes are in reach.** They sit just below the slide as you write, so you can move a long explanation off the screen.",
      "**You can work without an account or subscription.** The desktop app works offline on Mac, Windows and Linux. There’s no built-in AI assistant.",
    ],
    bad: [
      "**Company fonts can change.** The version you install here can’t use fonts on your computer. DeckCraft for Mac can.",
      "**Editing a chart with embedded data can remove its Excel workbook.** DeckCraft’s own tests found the embedded data gone after editing a chart.",
      "**Crashes, videos that won’t play and speaker notes on the audience screen have been reported.**",
      "**You have to remember to save.** DeckCraft can recover work after a crash, but it doesn’t save as you go.",
    ],
  },
  headline: "Will PowerPoint users feel at home?",
  body: "**The slide sorter works much like PowerPoint’s.** Drag slides into order, then open a slide to edit its title or add speaker notes below it.",
  result:
    "If you have ten minutes instead of twenty, hide the slides you can skip. They’ll still be in the deck for the longer talk.",
  snag: "**Some slides looked different on the presenting computer, even though the edits made it back to PowerPoint.**",
  comparison: "Features",
  tradeoff:
    "**DeckCraft supports only some PowerPoint animations.** Slides that build up one step at a time can lose steps.\n\nDeckCraft lists an MCP server that lets a coding agent edit slides. For PowerPoint macros you’ll still need PowerPoint because DeckCraft can’t open .pptm files.",
  performance: powerpointPerformance.summary,
  compatibility: {
    heading: "What should I check before sending a deck back?",
    table: {
      rowLabel: "What you bring",
      takeaway: "**Editing a chart can remove its linked Excel workbook.**",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PowerPoint file (.pptx)",
          cells: [
            { status: "partial", text: "12 of 19 looked right in both apps" },
            "All 19 decks kept our edit, and 18 looked right back in PowerPoint. Seven of 19 looked different in DeckCraft’s web editor itself.",
          ],
        },
        {
          app: "Chart with an embedded Excel workbook",
          cells: [
            {
              status: "partial",
              text: "Chart data can be lost",
            },
            "In DeckCraft’s own tests, editing a chart could **remove the embedded Excel workbook**, leaving colleagues unable to change the numbers.",
          ],
        },
        {
          app: "Legacy PowerPoint file (.ppt)",
          cells: [
            { status: "partial", text: "Opens with losses" },
            "**Animations and links can be lost.** Convert important .ppt files to .pptx in PowerPoint first.",
          ],
        },
      ],
    },
    body: "**Ask your colleague to change a number in the chart.** A chart can still look right after it loses the spreadsheet that lets someone update it.",
    evidence: {
      label: "DeckCraft’s tests for embedded workbooks",
      href: "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/crates/pptx/tests/it/chart_embed.rs#L94-L144",
    },
  },
  takeaway:
    "DeckCraft suits talks you write yourself. For a company typeface, use the Mac app with the font installed.\n\n**Keep PowerPoint for video, complex animations or charts a colleague needs to update.** A chart can look fine after it loses its data.",
  feedback:
    "The GitHub issues quoted here describe problems people encountered. They don’t count toward the feedback grade.",
  method: [
    [
      "Our notes on the presenter window, handout printing, PDF options and font replacement refer to the Mac app. For the DeckCraft 0.21.0 web test, we ran the web app locally in headless Chromium on a Mac. We offered HTML and plain text with the same wording, first in an empty text box and then with the title selected. The HTML included bold and italic text, a link and two bullet points. We checked the results on screen, not in a saved web file. In the Mac app, we offered rich text as well as HTML and plain text, pasted into an empty text box and checked the saved files. After right-click Paste, we closed the app and reopened the presentation. The video shows plain text in the web editor. The English-only menus refer to DeckCraft 0.20.",
    ],
    [
      "PowerPoint is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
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
      body: "**One presenter saw their speaker notes on the audience display.** DeckCraft opens notes in a separate window, so its placement matters when you share a screen.\n\nYou’ll find slide transitions on the same tab as in PowerPoint, but some look different in DeckCraft.\n\nDeckCraft lists 64 animation effects and doesn’t support WMV video. Users reported a crash on a MacBook Pro with a Touch Bar and a video that wouldn’t start on Linux.",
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
      clip: deckcraftPresenting,
    },
    {
      kind: "images",
      id: "fonts-in-deckcraft",
      heading: "Will my PowerPoint headings still fit?",
      body: "**A different font can push a heading onto a second line.** The slide sorter helps you spot crowded headings, but zoom in to check small labels.\n\nThe optional Flag overflow mod finds text that spills out of its box. Click a result to jump to the slide and select the box.\n\nDeckCraft warns that Arabic or Hebrew letters can appear as boxes. On Mac, the separate desktop app uses installed fonts, though one user still had trouble with an Arabic typeface.",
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
        {
          label: "Re-wrapped text in the web editor",
          src: "/store-preview/guides/powerpoint/nasa-reflow-deckcraft.webp",
          alt: "Slide 7 of the NASA deck in DeckCraft's web editor, with the heading and bullets re-wrapped and still readable",
        },
        {
          label: "DeckCraft with the Flag overflow mod",
          ...workflowImage(deckcraftFlagOverflow),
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
      clip: deckcraftFonts,
    },
    {
      kind: "images",
      id: "copy-and-paste-in-deckcraft",
      heading: "How much of an existing deck can I reuse?",
      body: "**Use Command-V in DeckCraft 0.21.0 on the web.** It pasted plain text without bold, italics, links or bullets. It replaced a selected title, and Undo restored it. In an empty text box, it put the text in a new box. Neither the ribbon’s Paste button nor right-click Paste did anything in our browser test.\n\nIn an earlier test with the 0.20.0 web editor, both menu commands erased the selected title. Undo brought it back. A pasted PNG never appeared, so use the Picture button for images. You can’t copy slides or shapes between two DeckCraft windows.\n\n**In DeckCraft 0.21.0 for Mac, use Command-V or right-click Paste to keep bold and italics.** Both turned the link and bullet points into ordinary text. After a right-click paste, bold and italics survived closing and reopening the presentation. The Home tab’s Paste button removed all the formatting. Undo reversed the paste.",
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
      clip: deckcraftCopyPaste,
    },
  ],
  notes: {
    "pictures-and-charts":
      "Both let you add pictures and charts. In PowerPoint for Mac, changing the numbers updated the chart. DeckCraft only partly supports editing the underlying data.",
    themes:
      "Both can set colors, fonts and layouts throughout a deck with a theme or slide master.",
    shapes:
      "Both let you type inside shapes, align them and choose which one sits in front.",
    tables:
      "Both let you insert a table and edit its cells directly on the slide.",
    "editable-pptx-files":
      "DeckCraft opens and saves PPTX files, but edits can lose embedded chart data and some animations.",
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
    "slide-transitions": "Some effects look different in DeckCraft.",
    "font-replacement":
      "DeckCraft changes one typeface at a time, so small labels need a separate change.",
  },
  reports: [
    {
      name: "DeckCraft",
      love: "One user likes how DeckCraft runs on a weak laptop. Another appreciates being able to script it.",
      miss: "One presenter reported that the audience could see their speaker notes. This GitHub issue isn’t included in the count above.",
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
