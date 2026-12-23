import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpoint: GuideData = {
  slug: "powerpoint",
  grid: {
    apps: ["Microsoft PowerPoint", "DeckCraft", "Open Slide"],
    rows: [
      {
        id: "editable-pptx-files",
        name: "Edit PowerPoint files",
        values: ["verified", "verified", "missing"],
        note: "DeckCraft opens and saves PPTX. Open Slide can’t open one. It exports a PPTX with editable text and no animations.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
        ],
        tested: [0, 1],
      },
      {
        id: "live-editing",
        name: "Work on a deck together, live",
        values: ["verified", "missing", "missing"],
        note: "With DeckCraft and Open Slide, take turns with the file.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/work-together-on-powerpoint-presentations",
          "https://github.com/storytold/deckcraft/issues/919",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "macro-decks",
        name: "Open decks with macros",
        values: ["verified", "missing", "missing"],
        note: "DeckCraft doesn’t support PPTM files. Save a copy as PPTX in PowerPoint first, without the macros.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
          "https://github.com/storytold/deckcraft/issues/523",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "slide-layouts",
        name: "Slide layouts",
        values: ["verified", "verified", "partial"],
        note: "Open Slide has themes instead of layouts with placeholders. Your agent builds each page.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/apply-a-slide-layout",
          "https://github.com/storytold/deckcraft#readme",
          "https://open-slide.dev/docs",
        ],
      },
      {
        id: "presenter-view",
        name: "Presenter view",
        values: ["verified", "partial", "verified"],
        note: "DeckCraft opens presenter view as a separate window. Drag it to the right screen before you start.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/use-presenter-view-in-powerpoint",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/slideshow-parity.md#L45-L52",
          "https://github.com/open-slide/open-slide#readme",
        ],
        tested: [2],
      },
      {
        id: "pdf-export",
        name: "PDF export",
        values: ["verified", "verified", "partial"],
        note: "DeckCraft can add notes or handouts. Open Slide can’t export a PDF from Safari.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/file-formats-that-are-supported-in-powerpoint",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide/blob/main/packages/core/CHANGELOG.md",
        ],
        tested: [1],
      },
      {
        id: "hidden-slides",
        name: "Skip or hide slides",
        values: ["verified", "verified", "mod"],
        note: "Open Slide can’t do this itself. The Skip slides mod adds it, but only in the version of Open Slide from the Agent-Native Store. That’s why it counts as half in the features grade.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/hide-or-show-a-slide",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/parity-checklist.md?plain=1#L85",
          "https://github.com/open-slide/open-slide/issues/716",
        ],
        mod: "Skip slides",
      },
      {
        id: "print-handouts",
        name: "Print handouts",
        values: ["verified", "partial", "mod"],
        note: "DeckCraft prints through a PDF. Choose handouts, then pick your printer in the PDF viewer that opens. Open Slide can’t do this itself. The Print handouts mod adds a page with room for notes, but only in the version from the Agent-Native Store. That’s why Open Slide counts as half in the features grade.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/print-your-powerpoint-slides-handouts-or-notes",
          "https://github.com/storytold/deckcraft/issues/607",
          "https://www.agent-native.com/apps/store/openslide/",
        ],
        mod: "Print handouts",
      },
      {
        id: "slide-comments",
        name: "Comments",
        values: ["verified", "verified", "verified"],
        note: "Open Slide pins comments to an element so your agent can act on them.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/add-change-hide-or-delete-comments-in-a-presentation",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "slide-transitions",
        name: "Transitions",
        values: ["verified", "verified", "verified"],
        note: "Some effects look different in DeckCraft. Rehearse the ones that matter.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/training/add-change-or-remove-transitions-between-slides",
          "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/animation-parity.md#L35-L48",
          "https://github.com/open-slide/open-slide#readme",
        ],
      },
      {
        id: "font-replacement",
        name: "Change a font across the deck",
        values: ["verified", "verified", "verified"],
        note: "PowerPoint needs its desktop app for this. DeckCraft changes only the font you name, so repeat it for each one. Open Slide does it in the Design panel.",
        sources: [
          "https://support.microsoft.com/en-us/powerpoint/change-the-fonts-in-a-presentation",
          "https://github.com/storytold/deckcraft#readme",
          "https://github.com/open-slide/open-slide#readme",
        ],
        tested: [1],
      },
    ],
  },
  feedback: [
    {
      name: "Microsoft PowerPoint",
      love: "People like PowerPoint for **quick diagrams, video and captions**, as well as for talks. Several prefer it to every other slide app they’ve tried.",
      miss: "People complain about **fiddly steps and interruptions**, subscriptions and sign-in trouble, weak slides from Copilot and a web version that falls short.",
      quotes: [
        {
          text: "I am a fan of Microsoft's Powerpoint because I can use it quickly draw any kind of business or technical diagram I want.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31672767",
        },
        {
          text: "As a hard of hearing person I love them, but know it's a turn off for some others.",
          source: "Bluesky, 2026, on PowerPoint’s automatic subtitles",
          href: "https://bsky.app/profile/saskchemprof.bsky.social/post/3mzob4f4rx22n",
        },
        {
          text: 'I hate how when you sometimes import a graphic into PowerPoint, it like "suggests" some improvement. There\'s an option to turn it off ONLY until you restart the app.',
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/ajsteinmetz.com/post/3lbcvdtqf722c",
        },
        {
          text: "asked Copilot to take some text and turn it into some Powerpoint slides and I was shocked by how bad it was",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/aessaji.bsky.social/post/3mbsmrdz5dk2q",
        },
      ],
    },
    {
      name: "DeckCraft",
      love: "Early fans like **how DeckCraft handles PowerPoint files** on modest computers, and how quickly it improves.",
      miss: "People report **trouble at showtime**, from choppy transitions to notes showing up in a shared screen. Most of these come from DeckCraft’s public issue list, where people go when something breaks.",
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
    {
      name: "Open Slide",
      love: "Developers praise **Open Slide’s PDF export** and the idea behind it. The praise we quote comes from its public issue list.",
      miss: "People report **animations lost on the way to PowerPoint**, and tables that are hard to edit there. These reports come from Open Slide’s public issue list, where people go when something breaks.",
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
      "What is the best free alternative to PowerPoint?",
      "**Of these two, DeckCraft, if you have PowerPoint files to open.** Try Microsoft’s own free web version first if you only need basic editing. LibreOffice Impress, Google Slides and Keynote open PowerPoint files too.",
      "DeckCraft’s features",
      "https://github.com/storytold/deckcraft#readme",
    ],
    [
      "Can I open a PPTX without PowerPoint?",
      "**Yes.** DeckCraft opens PPTX files on Mac, Windows and Linux. It has a browser version too, but that one is short of fonts, so use the desktop app. Open Slide can’t open them.",
      "Formats DeckCraft opens",
      "https://github.com/storytold/deckcraft#readme",
    ],
    [
      "Will my animations and speaker notes survive?",
      "**In DeckCraft, notes and transitions stay in the file.** So do animations, but DeckCraft doesn’t play every effect the way PowerPoint does. Some animations lost a detail when we saved the deck. Run through the show once.",
      "How DeckCraft plays animations",
      "https://github.com/storytold/deckcraft/blob/99f845c691382f9d6e38d224cd19b617ac49096d/docs/animation-parity.md",
    ],
    [
      "Why does my deck look different in another app?",
      "**Usually it’s the font.** Install the fonts the deck uses, then open it again.",
      "How to embed fonts in PowerPoint",
      "https://support.microsoft.com/en-us/office/fonts/benefits-of-embedding-custom-fonts",
    ],
    [
      "Can Open Slide make a PowerPoint file for my team?",
      "**Yes, with editable text.** Animations don’t come along, and videos won’t play.",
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
      "**Copilot goes away in both, but only DeckCraft keeps AI out of the way.** It has no built-in assistant, and an outside agent can use it only if you connect one. Open Slide is built around your own AI agent, so expect more AI there, not less. You can still edit its slides by hand. If Copilot is your only complaint, PowerPoint’s desktop app lets you turn it off when you use a personal account. The web version doesn’t.",
      "Turning off Copilot",
      "https://support.microsoft.com/en-us/office/turn-off-copilot-in-microsoft-365-apps-bc7e530b-152d-4123-8e78-edc06f8b85f1",
    ],
  ],
  takeaway:
    "**Stay with PowerPoint** if several people edit the same deck, or if you depend on macros or video. If you only present now and then, try the free web version before paying.\n\n**Choose DeckCraft** if you want to stop paying and keep your existing decks. It suits people who write their own slides and present from their own computer. Keep the originals while you get used to it.\n\n**Choose Open Slide** if you start most decks from scratch, already use an AI coding agent and care more about design than about PowerPoint files.",
  method:
    "We used one NASA presentation in every app, then compared 26 openly shared PowerPoint decks, 836 slides in all, as drawn by Microsoft’s web version and by the command-line tool in DeckCraft 0.20.0, not its window. Every deck opened with the right number of slides, and the text matched on 94% of them. Decks came from NASA and public GitHub projects, including lectures, conference talks and Chinese-language slides. The Mac we used lacked some of their fonts. The same tool saved 30 decks, and we compared their contents before and after. Words matched in 29, notes in all 30, and all 1,474 animations were still there, though in six decks some had changed inside. Three decks saved again from DeckCraft’s window matched the tool’s files exactly. We then opened all 30, and Open Slide’s export, in PowerPoint for Mac, and looked closely at a few slides in two of them and in Open Slide’s export. In 27 we also changed a word, saved and opened the deck again. That worked in 26. In a Chinese-language deck, PowerPoint removed content it couldn’t read. Open Slide can’t import PowerPoint files. We dropped one onto its home page and onto an open deck, and no slides were added. So we rebuilt 14 slides of the NASA deck there with a script. We haven’t judged slides an AI agent writes.\n\nUser comments come from the Mac App Store, Hacker News, Bluesky, Reddit and GitHub. Counts leave out bug trackers, where people go when something is wrong. Prices were checked on each maker’s site. There’s no speed grade. On one Mac, we timed three jobs five times each in all three apps: starting the app and opening a deck, changing a font and exporting a PDF. For Open Slide, we started the browser with its local server already running and used a copy of the deck we rebuilt. We couldn’t reliably compare the font changes or the PDF exports, and a grade needs at least three jobs that count.",
};
