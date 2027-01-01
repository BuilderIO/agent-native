import {
  deckcraftMacTrial,
  googleSlidesTrial,
  impressTrial,
  powerpointThreeTrial,
  powerpointTrial,
} from "../powerpoint-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpoint: GuideData = {
  slug: "powerpoint",
  trial: powerpointThreeTrial,
  additionalTrials: [
    googleSlidesTrial,
    deckcraftMacTrial,
    powerpointTrial,
    impressTrial,
  ],
  gridIntro:
    "DeckCraft keeps the familiar PowerPoint tools, while Google Slides lets the team work in one file.\n\n**Open Slide has no PowerPoint importer.** Start with a blank deck or slides your coding agent writes as code.",
  grid: {
    apps: ["Microsoft PowerPoint", "DeckCraft", "Open Slide", "Google Slides"],
    rows: [
      {
        id: "slide-layouts",
        name: "Slide layouts",
        values: ["verified", "verified", "partial", "verified"],
        note: "Open Slide has themes instead of layouts with placeholders. Your agent builds each page.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/apply-a-slide-layout",
          "https://github.com/storytold/deckcraft#readme",
          "https://open-slide.dev/docs",
          "https://support.google.com/docs/answer/1705254?hl=en",
        ],
      },
      {
        id: "pictures-and-charts",
        name: "Add pictures and charts",
        values: ["verified", "partial", "missing", "verified"],
        note: "PowerPoint for Mac lets you insert pictures and charts, and the chart updates when you edit its numbers. DeckCraft inserts pictures and charts, but editing a chart’s data is only partly done. Open Slide’s terminal version inserts pictures, and its charts are written as code. Inserting pictures is turned off in the Agent-Native version.",
        sources: [
          "#scoring",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/parity-checklist.md?plain=1#L184",
          "https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/openslide/001-local.patch#L1354-L1370",
          "https://support.google.com/docs/answer/7009814?hl=en",
        ],
        tested: [0],
      },
      {
        id: "themes",
        name: "Give a whole deck one look",
        values: ["verified", "verified", "partial", "verified"],
        note: "Microsoft PowerPoint and DeckCraft give a whole deck one look with a theme or master that sets colors, fonts and layouts. In Open Slide’s terminal version, name a theme and the agent uses its fonts and colors throughout the deck.",
        sources: [
          "https://workforce.libretexts.org/Bookshelves/Information_Technology/Computer_Applications/Workplace_Software_and_Skills_(OpenStax)/06:_Preparing_Presentations/6.02:_Designing_a_Presentation_in_Microsoft_PowerPoint",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/README.md",
          "https://open-slide.dev/docs/core-feature/themes",
          "https://support.google.com/docs/answer/1705254?hl=en",
        ],
      },
      {
        id: "editable-pptx-files",
        name: "Edit PowerPoint files",
        values: ["verified", "verified", "missing", "verified"],
        note: "DeckCraft opens and saves PPTX. Open Slide can’t open PowerPoint files, so keep a copy in PowerPoint, DeckCraft or Google Slides. Slides turns embedded charts and videos into pictures.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide/blob/f6fbfe2424429b030f761a2e2cea269550c639cf/packages/core/src/vite/open-slide-plugin.ts#L29-L38",
          "https://support.google.com/docs/answer/6055139?hl=en",
        ],
        tested: [0, 1],
      },
      {
        id: "shapes",
        name: "Draw and line up shapes",
        values: ["verified", "verified", "partial", "verified"],
        note: "Microsoft PowerPoint and DeckCraft add shapes with text, align them, and change which is in front. Open Slide lets you add, line up and stack rectangles, rounded rectangles, ellipses and lines. Its instructions don’t mention typing inside a shape.",
        sources: [
          "https://workforce.libretexts.org/Courses/Coalinga_College/Introduction_to_Computers_in_Agriculture_(C-ID_AG-AB_108_108)/06%3A_Presentation_Management_Applications_in_Agriculture/6.02%3A_Chapter_Learning_Objectives/6.2.09%3A_Inserting_and_Modifying_Shapes",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/parity-checklist.md",
          "https://open-slide.dev/docs/core-feature/inspector",
          "https://support.google.com/docs/answer/1696521?hl=en",
        ],
      },
      {
        id: "tables",
        name: "Add tables",
        values: ["verified", "verified", "partial", "verified"],
        note: "Microsoft PowerPoint and DeckCraft insert an editable table on a slide. Open Slide has no button for adding a table, but you or a coding agent can write one in the slide’s code.",
        sources: [
          "https://workforce.libretexts.org/Bookshelves/Information_Technology/Computer_Applications/Workplace_Software_and_Skills_(OpenStax)/06:_Preparing_Presentations/6.04:_Adding_Visuals_and_Features_to_Microsoft_PowerPoint_Slides",
          "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/parity-checklist.md",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/apps/demo/slides/northfold-q3-board/index.tsx#L1662-L1717",
          "https://support.google.com/docs/answer/1696711?hl=en",
        ],
      },
      {
        id: "presenter-view",
        name: "Presenter view",
        values: ["verified", "partial", "verified", "verified"],
        note: "DeckCraft opens presenter view as a separate window. Drag it to the right screen before you start.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/use-presenter-view-in-powerpoint",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/slideshow-parity.md#L45-L52",
          "https://github.com/open-slide/open-slide/blob/94bd950352398dff9066ef6962dc7b26428fdf9b/packages/core/src/app/routes/presenter.tsx",
          "https://support.google.com/docs/answer/1696787?hl=en",
        ],
      },
      {
        id: "pdf-export",
        name: "PDF export",
        values: ["verified", "verified", "partial", "verified"],
        note: "DeckCraft can add notes or handouts. Open Slide can’t export a PDF from Safari.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
          "https://support.google.com/docs/answer/143346?hl=en",
        ],
        tested: [1],
      },
      {
        id: "slide-comments",
        name: "Comments",
        values: ["verified", "verified", "verified", "verified"],
        note: "Open Slide pins comments to an element so your agent can act on them.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/add-change-hide-or-delete-comments-in-a-presentation",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide#readme",
          "https://support.google.com/docs/answer/1696717?hl=en",
        ],
      },
      {
        id: "hidden-slides",
        name: "Skip or hide slides",
        values: ["verified", "verified", "mod", "verified"],
        note: "Open Slide can’t do this itself. The Skip slides mod adds it, but only in the Agent-Native version of Open Slide.",
        sources: [
          "https://learn.microsoft.com/en-us/office365/servicedescriptions/office-online-service-description/powerpoint-online#create-and-manage-slides",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/parity-checklist.md?plain=1#L85",
          "https://github.com/open-slide/open-slide/issues/716",
          "https://support.google.com/docs/answer/1694830?hl=en",
        ],
        mod: "Skip slides",
      },
      {
        id: "slide-transitions",
        name: "Transitions",
        values: ["verified", "verified", "verified", "verified"],
        note: "Some effects look different in DeckCraft. Rehearse the ones that matter.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/add-change-or-remove-transitions-between-slides",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/animation-parity.md#L35-L48",
          "https://github.com/open-slide/open-slide#readme",
          "https://support.google.com/docs/answer/1689475?hl=en",
        ],
      },
      {
        id: "print-handouts",
        name: "Print handouts",
        values: ["verified", "partial", "mod", "verified"],
        note: "DeckCraft prints through a PDF. Choose handouts, then arrange the slides on each sheet and pick your printer in the PDF viewer that opens. Open Slide can’t do this itself. The Print handouts mod adds a page with room for notes, but only in the Agent-Native version. In PowerPoint for Mac, File > Print offers handouts with 2, 3, 4, 6 or 9 slides per page, including three-per-page PDF handouts with lines for notes.",
        sources: [
          "",
          "https://github.com/storytold/deckcraft/issues/607",
          "https://www.agent-native.com/apps/store/openslide/",
          "https://support.google.com/docs/answer/143346?hl=en",
        ],
        tested: [0],
        mod: "Print handouts",
      },
      {
        id: "live-editing",
        name: "Work on a deck together, live",
        values: ["verified", "missing", "missing", "verified"],
        note: "In PowerPoint, save the deck to SharePoint or OneDrive to edit it together. In Google Slides, you can see your teammates’ changes as they work. With DeckCraft and Open Slide, take turns with the file.",
        sources: [
          "https://support.google.com/docs/answer/9310378?hl=en",
          "https://github.com/storytold/deckcraft/issues/919",
          "https://github.com/open-slide/open-slide#readme",
          "https://workspace.google.com/products/slides/",
        ],
      },
      {
        id: "font-replacement",
        name: "Change a font across the deck",
        values: ["verified", "verified", "verified", "partial"],
        note: "DeckCraft changes only the font you name, so repeat it for each one. Open Slide does it in the Design panel. In PowerPoint for Mac, Replace Fonts swapped a font across our short deck in one step, though it had no notes, charts or grouped shapes. In Google Slides, changing the theme changes its fonts. We couldn’t confirm a way to replace one font everywhere.",
        sources: [
          "",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide#readme",
          "https://support.google.com/docs/answer/1705254?hl=en",
        ],
        tested: [0, 1],
      },
      {
        id: "macro-decks",
        name: "Open decks with macros",
        values: ["verified", "missing", "missing", "missing"],
        note: "DeckCraft and Google Slides don’t support PPTM files. If you have a PPTX copy without macros, use that instead. In PowerPoint for Mac, a simple macro we wrote ran after the usual warning and survived saving. We haven’t tried Windows macros.",
        sources: [
          "",
          "https://github.com/storytold/deckcraft/issues/523",
          "https://github.com/open-slide/open-slide#readme",
          "https://support.google.com/docs/answer/6055139?hl=en",
        ],
        tested: [0],
      },
    ],
  },
  feedback: [
    {
      name: "Microsoft PowerPoint",
      love: "**Quick diagrams** and tools for aligning objects.",
      miss: "People complain about **fiddly controls**, weak slides from Copilot and a web version that falls short.",
      quotes: [
        {
          text: "I am a fan of Microsoft's Powerpoint because I can use it quickly draw any kind of business or technical diagram I want.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31672767",
          emphasis: "I am a fan of Microsoft's Powerpoint",
        },
        {
          text: "I’ve worked in academia for years (in computer vision labs) and I can confidently say that PowerPoint is the best tool to prepare research presentations.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47716965",
          emphasis: "best tool to prepare research presentations",
        },
      ],
    },
    {
      name: "DeckCraft",
      love: "**Working with PowerPoint files** on a modest laptop.",
      miss: "People report **trouble at showtime**, from choppy transitions to notes showing up in a shared screen. Most of these come from DeckCraft’s public issue list, where people go when something breaks.",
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
          emphasis: "shows in the shared screen the presenter notes window",
        },
      ],
    },
    {
      name: "Open Slide",
      love: "Developers praise **Open Slide’s PDF export** and the idea behind it. The praise we quote comes from its public issue list.",
      miss: "**Editable tables and intact animations** when exporting to PowerPoint. The reports come from Open Slide’s public issue list.",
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
  ],
  questions: [
    [
      "What is the best free alternative to PowerPoint?",
      "**DeckCraft and Google Slides can open PowerPoint files.** Try Microsoft’s own free web version first if you only need basic editing. LibreOffice Impress and Keynote open PowerPoint files too.",
      "DeckCraft’s features",
      "https://github.com/storytold/deckcraft#readme",
    ],
    [
      "Can I open a PPTX without PowerPoint?",
      "**Yes.** DeckCraft opens PPTX files on Mac, Windows and Linux. It has a browser version too, but that one is short of fonts, so use the desktop app. We found no way to open them in Open Slide.",
      "Formats DeckCraft opens",
      "https://github.com/storytold/deckcraft#readme",
    ],
    [
      "Will my animations and speaker notes survive?",
      "**In DeckCraft, notes and transitions stay in the file.** So do animations, but DeckCraft doesn’t play every effect the way PowerPoint does. Run through the show once.",
      "How DeckCraft plays animations",
      "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/animation-parity.md",
    ],
    [
      "Can Open Slide make a PowerPoint file for my team?",
      "**Your team can edit text and shapes.** In PowerPoint for Mac, our exported deck kept its speaker notes, but the table split into editable boxes and the chart became a picture.\n\n**Check your animations before sharing.** In our check, a fade-in worked inside Open Slide, but the exported PPTX carried no animation timing for it.",
      "Open Slide’s release notes",
      "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
    ],
    [
      "Can I present without an internet connection?",
      "**DeckCraft’s desktop app runs on your computer.** Open Slide runs locally too, though its AI agent needs a connection.",
      "DeckCraft downloads",
      "https://github.com/storytold/deckcraft/releases",
    ],
    [
      "Will switching get me away from Copilot?",
      "**DeckCraft has no built-in assistant.** An outside coding agent can work through its MCP server only if you connect one.\n\nOpen Slide supports drafting with a coding agent in the terminal. In Agent-Native you edit by hand.",
      "DeckCraft’s features",
      "https://github.com/storytold/deckcraft#readme",
    ],
  ],
  takeaway:
    "**Stay with PowerPoint if you depend on video or complex animations.** For occasional talks, try the free web version first.\n\n**Choose DeckCraft for existing presentations** you edit on your own computer, and rehearse first because some slides lost symbols or changed layout.\n\n**Choose Google Slides for a shared draft**, or **choose Open Slide** for a new talk if you already use a coding agent and don’t need to import old slides.",
  method:
    "The Open Slide picture shows our Agent-Native version. Google Slides’ feature ratings come from Google’s help pages. We tested Google Slides and DeckCraft with the same 19 presentations: 12 of 19 passed in each (8 passed in both apps, 4 only in Google Slides, 4 only in DeckCraft, and 3 failed in both). We checked five slides per presentation. They had to look right in the app and again in PowerPoint for Mac 16.118 after we changed one word and saved a copy. PowerPoint had to open the copy without a warning, with the same slide count and the edit in place.\n\nA change to a bullet alone didn’t count as a fault in either app. In five presentations, Google Slides turned blue or white bullets black in the saved copy. They were hard to see on one dark background. DeckCraft also changed some bullets in its own view, including blue arrows that became small black dots.\n\nGoogle’s release notes don’t always say when an update reached everyone, so we couldn’t confirm a full year of release dates for Google Slides.\n\nPowerPoint is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nOn December 23, 2026, we tried macros, Replace Fonts (on a six-slide deck with no notes, charts or grouped shapes) and saving a three-per-page handout as a PDF (without printing on paper or trying other layouts) in PowerPoint for Mac 16.118. On December 24, we added a picture and a chart there. Google’s comparison with PowerPoint confirms that people can edit a deck together on SharePoint or OneDrive. We didn’t try that ourselves.\n\nWe found no way to import PowerPoint files into Open Slide, so we gave it zero for Compatibility. In a separate Open Slide 2.6.0 check, a rectangle faded in when we advanced a step, and the exported PPTX kept the rectangle with no animation timing (we didn’t play that file in PowerPoint). Our six-slide Open Slide export kept all speaker notes in PowerPoint for Mac, with the table split into editable boxes and the chart as a picture.\n\nHomebrew lists a new version of PowerPoint for Mac in each of the 12 months we checked.\n\nAgent-Native installs DeckCraft’s web edition, version 0.20.0. We tested it in Chrome with 19 published PowerPoint files: 12 passed. A file passed only if it looked right in DeckCraft, PowerPoint opened DeckCraft’s saved copy with our edit in place, and that copy looked right in PowerPoint. By step, 12 of 19 looked right in DeckCraft, all 19 opened in PowerPoint with the edit in place, and 18 of the 19 copies looked right in PowerPoint. Every failing deck failed the first step. The most common faults were text that wrapped onto extra lines and overlapped something else, and symbols that showed as empty boxes. A different font alone didn’t count as a fault. The web edition replaced some fonts even when they were installed, such as Arial, and its Rescan Installed Fonts button loaded nothing in our test. We didn’t prove that fonts caused any fail. Two AI models each judged pictures of five slides in each deck, not every slide. Where they disagreed, a third model decided. Two of the seven failing decks each failed only because of one picture that was decided 2 to 1. We’d planned 20 decks, but too few passed our checks for picture rights and private details. When we joined the two sets, the results of 8 earlier decks were already known, and four of them had used an older edit list. One deck ran on a second Mac.\n\nIn an earlier, separate check, we saved 26 PowerPoint decks with DeckCraft 0.20.0’s command-line tool and compared their contents before and after. It didn’t test the web edition, so it doesn’t count toward the grade. The decks came from NASA and public GitHub projects, including lectures, conference talks and Chinese-language slides. Words matched in 25, notes in all 26, and all 1,108 animations were still there, though in five decks some had changed inside. Three decks saved again from DeckCraft’s window matched the tool’s files exactly. We then opened all 26 in PowerPoint for Mac and looked closely at a few slides in one deck. In 24 we also changed a word, saved and opened the deck again. That worked in 23. In a Chinese-language deck, PowerPoint removed content it couldn’t read. These totals leave out four other decks we also ran, because we can’t share those files. We found no PowerPoint importer in Open Slide’s 2.6.0 source code. We tried one file in the Agent-Native version using Chrome. We haven’t judged slides an AI agent writes.\n\nEach app’s user feedback sources are listed with its reports. We also quote GitHub issues to illustrate problems, but they don’t count toward a grade. Prices were checked on each maker’s site.",
};
