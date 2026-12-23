import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const deckcraft: AppGuide = {
  id: "deckcraft",
  name: "DeckCraft",
  path: "/apps/reviews/deckcraft/",
  title: "DeckCraft review: can it replace PowerPoint in 2027?",
  description:
    "DeckCraft suits people who write and give their own talks. Keep PowerPoint if several people edit the same deck or you rely on video, macros or animations.",
  edition:
    "DeckCraft 0.20.0, tested on a Mac in December 2026. Also runs on Windows, Linux and in a browser",
  choice: "A free, open-source PowerPoint alternative",
  reason:
    "DeckCraft opens the PowerPoint decks you already have and keeps the tabs where you expect them. It suits people who write and give their own talks. It’s still alpha, and its makers call it about 55% ready for real work.",
  window: {
    src: "/store-preview/guides/powerpoint/galaxy-deckcraft.webp",
    width: 2000,
    height: 1250,
    alt: "A NASA galaxy slide open in DeckCraft, with tabs across the top and thumbnails on the left",
  },
  slides: [
    {
      src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
      alt: "The NASA cover slide in DeckCraft.",
      caption:
        "DeckCraft keeps the tabs, thumbnails and notes where PowerPoint users expect them.",
    },
  ],
  originalLead: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
  verdict: {
    intro:
      "DeckCraft is easy to trust with writing a talk and harder to trust with giving one. The PowerPoint decks we tried all opened, and the copies we saved kept nearly all their words and notes. What catches people out is fonts, and what happens once the show starts.",
    good: [
      "**Nearly all your words and notes stay in the saved file.** The speaker notes survived in every public deck we saved, and the words in all but one. The copies all opened in PowerPoint for Mac without a repair message. PowerPoint removed some content from one of the decks we edited and saved again.",
      "**Everyday edits take no searching.** Home, Insert, Transitions, Animations and Slide Show are where PowerPoint puts them. The slide sorter shows the whole deck, and Replace Fonts changes a font everywhere at once.",
      "**There’s nothing to sign up for.** You don’t need an account or a subscription, there’s no built-in AI assistant, and the desktop app works offline on Mac, Windows and Linux.",
    ],
    bad: [
      "**Fonts decide how a deck looks.** Most of the public decks we checked used at least one font our Mac didn’t have, most often Calibri. DeckCraft swaps in a similar font, and lines can then run out of their box. Install the missing fonts first.",
      "**Presenting is where surprises happen.** People have reported a crash as the show starts on a MacBook Pro with a Touch Bar, a video that didn’t start and private notes showing in a shared screen. DeckCraft can’t play WMV videos, and it plays about a third of PowerPoint’s animation effects.",
      "**You have to remember to save.** DeckCraft can recover work after a crash, but it doesn’t save as you go.",
      "**Some files should stay in PowerPoint.** DeckCraft doesn’t support decks with macros (.pptm), and saving over one can damage it. If you change a chart’s numbers, the Excel sheet behind it is removed. Some animation details changed when we saved. PowerPoint also removed some content from one deck when we edited and saved it again, so keep your original.",
    ],
  },
  headline: "What is DeckCraft like if you know PowerPoint?",
  body: "DeckCraft’s tabs have the names you know, thumbnails run down the left and notes sit under the slide. **You’ll spend your time on the deck, not on the app.**",
  result:
    "Everyday edits in DeckCraft feel like PowerPoint. Click a heading, retype it, drag a slide somewhere else.",
  snag: "DeckCraft prints through a PDF and doesn’t save as you go. It can recover work after a crash, but press Save often. In version 0.20 its menus are only in English, though you can write slides in other languages.",
  comparison: "Features",
  tradeoff:
    "DeckCraft covers layouts, sections, tables, charts, transitions, animations and comments. SmartArt is limited, there’s no password protection, and files with macros (.pptm) aren’t supported. Saving over one can damage it, so keep your only copy out of DeckCraft.",
  compatibility: {
    heading: "Can I send a DeckCraft deck back to a PowerPoint user?",
    body: "**Usually, yes, as PPTX, though keep the original.** Copies saved with DeckCraft’s command-line tool kept nearly all their words, notes and links and opened in PowerPoint for Mac without a repair message, though we checked only a few slides closely. In one of the 27 decks we edited and saved again, PowerPoint removed content it couldn’t read, including the original behind a blurred photo.\n\n**Rehearse the animations and keep the chart data.** Animation details can change or disappear. Changing a number in a chart removes the Excel sheet behind it, so your colleague may no longer be able to edit its data in PowerPoint.",
    evidence: {
      label: "DeckCraft’s tests for embedded workbooks",
      href: "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/crates/pptx/tests/it/chart_embed.rs#L94-L144",
    },
  },
  takeaway:
    "**DeckCraft makes sense if you write and give your own talks**, want to stop paying and can rehearse on the computer you’ll use. Stay with PowerPoint if several people edit the same deck, or if you rely on video, macros or complex animations.\n\nDeckCraft is free and open source, under the MIT or Apache 2.0 license, and needs no account. Mods are small changes you add to an open source app. Two help on a deadline: **Flag overflow** finds text that no longer fits its box, and **Estimate pacing** finds slides whose notes take too long to say.",
  feedback:
    "Most of DeckCraft’s user reports come from its issue tracker, where people go when something breaks.",
  original: "powerpoint",
  method: [
    [
      "PowerPoint sets the standard for its own files, so we didn't measure its A for compatibility.",
    ],
    [
      "All 26 decks had the same slide count when drawn by DeckCraft’s command-line tool and by Microsoft’s free web version of PowerPoint. We also opened a chart deck saved by DeckCraft’s command-line tool in PowerPoint, where the patterns and bold labels were still there.",
    ],
    [
      "All 30 decks saved with DeckCraft’s command-line tool opened in PowerPoint for Mac without a repair message. Three saved again from DeckCraft’s window matched exactly. We changed a word, saved and reopened 27 in PowerPoint. In 26 the edit stayed and no message appeared. In the other, PowerPoint removed content on saving. The original didn’t have that problem. We haven’t compared that deck visually and checked only a few slides in the others. Six of the 30 decks saved with the command-line tool had changed or missing animation details, including color changes. We played one busy slide from one of those six and its 20 animations looked unchanged.",
    ],
  ],
  studies: {
    "opening-powerpoint-decks": {
      pairs: false,
      heading:
        "Can DeckCraft open my PowerPoint files and keep them looking right?",
      body: "Mostly. Photo slides looked nearly identical in pictures made by DeckCraft’s command-line tool and PowerPoint’s web version. **Fonts and charts are where the look slips.** When a font is missing, DeckCraft tells you and picks a similar one, but lines can wrap and spill out of a box, as they do in the green one here. Even with the font installed, a quote on one slide of a NASA deck wraps onto a third line and crowds the name below it in both DeckCraft’s window and its PDF. Charts keep their numbers, but DeckCraft can show them without patterned fills and bold labels. When we saved this chart deck with DeckCraft’s command-line tool and opened it in PowerPoint, the patterns and bold labels were still there. One person found equations drawn wrongly.",
      images: [
        {
          label: "PowerPoint web viewer, text slide",
          src: "/store-preview/guides/powerpoint/textwin-powerpoint.webp",
          alt: "A text slide in Microsoft’s free web viewer for PowerPoint, with every line inside its box",
        },
        {
          label: "DeckCraft, same slide",
          src: "/store-preview/guides/powerpoint/textwin-deckcraft.webp",
          alt: "The same slide in the DeckCraft window. Text runs past the green box, and a note says the Bierstadt font isn’t installed",
        },
        {
          label: "PowerPoint web viewer, chart",
          src: "/store-preview/guides/powerpoint/chartwin-powerpoint.webp",
          alt: "A pie chart with patterned slices and bold labels in Microsoft’s free web viewer for PowerPoint",
        },
        {
          label: "DeckCraft, same chart",
          src: "/store-preview/guides/powerpoint/chartwin-deckcraft.webp",
          alt: "The same pie chart in the DeckCraft window, with solid slices and small gray labels",
        },
      ],
      credit: [
        "Text: Caliptra workshop, CHIPS Alliance, Apache-2.0",
        " · ",
        "Chart: ICS course, nesfit, GPL-3.0",
        " · ",
        "DeckCraft shows a copy of each deck shortened to eight slides.",
        " · ",
        {
          text: "The report about equations",
          href: "https://github.com/storytold/deckcraft/issues/2274",
        },
      ],
    },
  },
  stories: [
    {
      kind: "images",
      id: "presenting-with-deckcraft",
      heading: "Does DeckCraft work well for giving a presentation?",
      body: "For a simple talk, yes, once you’ve rehearsed on the same computer. It doesn’t play WMV videos. Transitions and animations stay in the file, and DeckCraft plays 64 of PowerPoint’s roughly 190 animation effects, the common ones among them. **The bigger risk is a surprise in front of people.** Users have reported a crash as the show starts on a MacBook Pro with a Touch Bar, a video that didn’t start on Linux and private notes showing in a shared screen. The slides and presenter view can open on the same screen, so put each on the right one before you begin. Use the arrow keys, because the space bar can stop working after a click. Carry a PDF as a backup.",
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
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · ",
        "PowerPoint pictures are our own screenshots.",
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
          text: "Space bar",
          href: "https://github.com/storytold/deckcraft/issues/2871",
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
      heading: "Does DeckCraft show fonts correctly?",
      body: "If the font is installed, usually. DeckCraft uses only the regular, bold and italic styles, so light or heavy ones are missing, and one person found an installed Arabic font wasn’t recognized. To settle on one font, use Replace Fonts on DeckCraft’s Home tab. **It changes the whole deck at once, but only the font you name**, so repeat it for each one and look over small labels afterward. We ran a script to check the fonts in 27 public decks. Our Mac was missing at least one font in 25 of them, most often Calibri.",
      images: [
        {
          label: "PowerPoint’s slide sorter",
          src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
          alt: "The NASA deck as a grid of thumbnails in PowerPoint for Mac",
        },
        {
          label:
            "DeckCraft’s slide sorter, for checking the deck after a font change",
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft",
        },
      ],
      credit: [
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · ",
        "PowerPoint pictures are our own screenshots.",
        " · ",
        {
          text: "A font that isn’t recognized",
          href: "https://github.com/storytold/deckcraft/issues/2479",
        },
        " · ",
        {
          text: "Missing font styles",
          href: "https://github.com/storytold/deckcraft/issues/2897",
        },
      ],
    },
    {
      kind: "images",
      id: "copy-and-paste-in-deckcraft",
      heading: "Can I copy and paste text, pictures and shapes in DeckCraft?",
      body: "Text should, if you use Ctrl+V or Cmd+V. In version 0.20, the Paste button and right-click Paste don’t bring in what you copied from another app, and can erase text you had selected. If that happens, press Undo. **Pictures are less certain**: a report of copied images not arriving, on several systems, is still open, so use the Picture button on the Home tab if yours doesn’t. Slides and shapes can’t be copied between two DeckCraft windows. We haven’t tested pasting from other apps ourselves.",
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
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · ",
        "PowerPoint pictures are our own screenshots.",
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
  reports: [
    {
      name: "DeckCraft",
      love: "One person says it runs better than LibreOffice on a weak laptop and opens PPTX files better too. Another likes how easily it makes a PDF.",
      miss: "Printing without a PDF in between and smaller PDFs. Most complaints come from its issue tracker, where people go when something breaks.",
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
      "You can write slides in other languages, but in version 0.20 the menus are only in English. German has been added since and should come in a later version.",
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
