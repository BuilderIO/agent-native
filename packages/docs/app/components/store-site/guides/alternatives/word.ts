import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const wordAlternatives: AlternativesGuide = {
  slug: "word",
  lead: "Could you stop paying for Word without anyone noticing? For a letter, almost certainly. For a contract that five people are marking up, it depends on which app you choose.",
  overview:
    "WordCraft, LibreOffice Writer, ONLYOFFICE and GenOffice Docs are all free, and all four open Word files. They differ in how faithfully they keep a page’s layout, whether two people can write at once, and how much they feel like Word. All four run on Mac, Windows and Linux.",
  original: {
    intro:
      "Microsoft Word is the word processor the other four have to work with, and the safest choice when many people edit the same file.",
    slides: [
      {
        src: "/store-preview/guides/word/editor-microsoft-word.webp",
        alt: "Microsoft Word for Mac checking spelling and grammar in an article about coffee",
        caption:
          "Microsoft Word checks spelling and grammar in a panel beside the page. Picture by Microsoft.",
        source:
          "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
      },
      {
        src: "/store-preview/guides/word/comments-microsoft-word.webp",
        alt: "Comments from two people beside an article in Microsoft Word for Mac",
        caption:
          "Microsoft Word shows comments beside the text and a co-editor’s place in it. Picture by Microsoft.",
        source:
          "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
      },
      {
        src: "/store-preview/guides/word/table-microsoft-word.webp",
        alt: "Table styles open above a table of coffee drinks in Microsoft Word for Mac",
        caption:
          "Microsoft Word previews dozens of table styles. Picture by Microsoft.",
        source:
          "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
      },
    ],
    review: {
      intro:
        "Word gives you a sheet of paper on the screen and a wide band of buttons above it. Whatever you’ve been asked to produce, from a one-page letter to a 200-page report, there’s a command for it somewhere. Finding that command is often the hard part.",
      good: [
        "**What you send is what they see.** If the other person has Word too, page numbers, clauses and signatures have the best chance of landing where you put them.",
        "**A whole team can mark up one draft.** Store it in OneDrive or SharePoint and you’ll see each other’s changes as they’re typed. Turn on Track Changes and nobody has to guess who changed a price.",
        "**The dull jobs are built in.** Merge a list of names into 300 letters, number the footnotes or build the bibliography, all without an add-on.",
      ],
      bad: [
        "**You keep paying for the desktop app, unless you buy Office once.** It’s $99.99 a year, or $9.99 a month, for one person. That buys Excel, PowerPoint and storage too, which is poor value if you only write letters.",
        "**Signing in can lock you out.** Recent Mac reviews are full of people whose subscription wasn’t recognized, or whose work and personal accounts got tangled.",
        "**Pictures have a mind of their own.** Nudge a photo and the text around it can jump. One person has used Word nearly all their life and still can’t say what the rules are.",
      ],
      quotes: [
        {
          kind: "good",
          text: "You can see every change that your co-editors make as they make it. You can work on one file on two different devices at the same time. That is the kind of sync that I’d like.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=34074135",
        },
        {
          kind: "bad",
          text: "For example, try moving an image in the word doc. I have been using MS word my entire life it seems, still don't know what the rules are lol.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48717420",
        },
        {
          kind: "bad",
          text: "Nonetheless, eventually I transitioned to LibreOffice, as MS Office started to become worse, not better, in its user interface…",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50829104",
        },
        {
          kind: "good",
          text: "The best thing I've done for my editing efficiency recently is set up keyboard shortcuts in Word for accepting or rejecting tracked changes in the selected text.",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/erinkmaher.bsky.social/post/3l4bnsdkrm32o",
        },
      ],
      questions: [
        {
          q: "Can I still open my Word files if I cancel Microsoft 365?",
          a: "Yes. They’re ordinary files, and Word for the web opens them for free, as do all four apps here. What goes is the desktop app, which turns most of its features off without a plan.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/office/unlicensed-product-and-activation-errors-in-office-0d23d3c0-c19c-4b2f-9845-5344fedc4380",
            ],
            [
              "Microsoft’s plans page",
              "https://www.microsoft.com/en-us/microsoft-365/free-office-online-for-the-web",
            ],
          ],
        },
        {
          q: "Can I buy Word once instead of subscribing?",
          a: "Yes. Office Home 2024 costs $179.99 once, for one PC or Mac, and includes Word. You won’t get new features later. If you like Word and only dislike the yearly bill, look at that before you switch.",
          sources: [
            [
              "Microsoft’s plans page",
              "https://www.microsoft.com/en-us/microsoft-365/buy/compare-all-microsoft-365-products",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    wordcraft: {
      intro:
        "WordCraft is a free, open-source word processor written from scratch to look and work like Word.",
      slides: [
        {
          src: "/store-preview/guides/word/report-wordcraft.webp",
          alt: "A travel report about Yosemite open in WordCraft",
          caption:
            "WordCraft uses Word’s tab names, so most commands are where you’d look for them.",
        },
        {
          src: "/store-preview/guides/word/contract-wordcraft.webp",
          alt: "A photography contract with tracked changes and comments in WordCraft",
          caption:
            "WordCraft marks insertions and deletions in the text and keeps comments in the margin.",
        },
        {
          src: "/store-preview/guides/word/contents-wordcraft.webp",
          alt: "The contents list and visitor chart of the same report in WordCraft",
          caption:
            "WordCraft lists the headings beside the page, so you can jump around a long report.",
        },
        {
          src: "/store-preview/guides/word/paper-wordcraft.webp",
          alt: "A research paper with equations in WordCraft",
          caption:
            "WordCraft shows Word’s equations in the page, with an equation editor on the Insert tab.",
        },
        {
          src: "/store-preview/guides/word/letter-wordcraft.webp",
          alt: "A newsletter with a wide nebula photograph in WordCraft",
          caption:
            "WordCraft keeps the photograph across the page and the columns below it.",
        },
      ],
      review: {
        intro:
          "WordCraft is the one your hands already know. The tabs have Word’s names in nearly Word’s order, with a gallery of styles and a ruler across the top. It’s also the newest app here, and now and then it shows.",
        good: [
          "**Pages usually stay close to Word’s.** In the 22 files we compared, WordCraft kept lines and page breaks closer to the original than the other three. A bigger outside test, by someone who makes a competing tool, put ONLYOFFICE first. Try both.",
          "**Small edits usually stay small.** In our tests, the text and layout nearly always held after one change and a save. One person who saved with its command-line tool found sharp vector figures swapped for lower-resolution copies, so compare the copy with your original.",
          "**A lot of Word’s tools, for free.** Citations, footnotes, envelopes and a table of contents are all there. You don’t need an account, and spelling works offline.",
        ],
        bad: [
          "**It isn’t finished.** Its makers call it an alpha and reckon it’s about 60% ready for real work. On a Mac, one person found that quitting with ⌘Q closed it without asking to save. Save first, and keep the original of anything that matters.",
          "**Long tables can add pages.** A 44-page United Nations budget grew to 53 when we opened it. Check the page count before you send a big report.",
          "**You can’t write in it together.** One person edits at a time, and there’s no version history to go back to. Save dated copies.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Maybe it won't do everything Word does, but it did this task well.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50260647",
          },
          {
            kind: "good",
            text: "Just get a nice document going -> print -> pdf. Very easy.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50052553",
          },
          {
            kind: "bad",
            text: "…changing a text to a headline made it just crash on my M4 MacBook…",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50050813",
          },
          {
            kind: "bad",
            text: 'Wordcraft failed to detect spacing after paragraphs and I could not use "Remove spacing after paragraph", whereas it worked in Word.',
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50487056",
          },
        ],
        questions: [
          {
            q: "What happens if WordCraft crashes while I’m writing?",
            a: "It depends on when it last kept a copy. The desktop app keeps a copy of unsaved work every so often. Choose File, then Recover to find it. Files with a password aren’t covered, so save those often.",
            sources: [
              [
                "WordCraft’s documentation",
                "https://github.com/storytold/wordcraft/blob/main/docs/recovery.md",
              ],
            ],
          },
          {
            q: "Can WordCraft open really old Word files?",
            a: "Yes. It opens the .doc files Word made from 1997 to 2003, though it saves them as the newer .docx. Look through the result first, because one person lost their footnote numbers that way.",
            sources: [
              [
                "WordCraft’s documentation",
                "https://github.com/storytold/wordcraft#readme",
              ],
              [
                "A WordCraft bug report",
                "https://github.com/storytold/wordcraft/issues/11145",
              ],
            ],
          },
          {
            q: "Will people be able to tell I didn’t use Word?",
            a: "It depends on the document. A letter or a simple report should look ordinary. We haven’t opened WordCraft’s files in Word itself, so send a PDF when the layout has to be exact.",
            sources: [
              [
                "WordCraft’s documentation",
                "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
        ],
      },
    },
    "libreoffice-writer": {
      intro:
        "LibreOffice Writer is the long-established free word processor for books, theses and other long work.",
      slides: [
        {
          src: "/store-preview/guides/word/report-libreoffice-writer.webp",
          alt: "A travel report about Yosemite open in LibreOffice Writer",
          caption:
            "LibreOffice Writer opens with two rows of buttons and a sidebar for styles and spacing.",
        },
        {
          src: "/store-preview/guides/word/contract-libreoffice-writer.webp",
          alt: "A photography contract with tracked changes and comments in LibreOffice Writer",
          caption:
            "LibreOffice Writer draws a line from each comment to the words it’s about.",
        },
        {
          src: "/store-preview/guides/word/contents-libreoffice-writer.webp",
          alt: "The visitor chart of the same report in LibreOffice Writer, with the Navigator open",
          caption:
            "LibreOffice Writer’s Navigator lists headings, tables, images and footnotes beside the page.",
        },
        {
          src: "/store-preview/guides/word/paper-libreoffice-writer.webp",
          alt: "A research paper with equations in LibreOffice Writer",
          caption: "LibreOffice Writer shows Word’s equations in the page.",
        },
        {
          src: "/store-preview/guides/word/letter-libreoffice-writer.webp",
          alt: "A newsletter with a wide nebula photograph in LibreOffice Writer",
          caption:
            "LibreOffice Writer keeps the photograph and heading in place.",
        },
      ],
      review: {
        intro:
          "Writer looks like the Word you may remember from years ago: menus, two rows of small buttons and a page. A sidebar keeps styles and spacing within reach. It’s plain, sturdy and free.",
        good: [
          "**It holds up over hundreds of pages.** One person wrote a whole dissertation in it, and another calls writing a novel there a pleasure. Change one heading style and every chapter follows.",
          "**Some Word macros still run.** It handles some of the ones saved in Word files. WordCraft and ONLYOFFICE can’t run them at all.",
          "**Nobody asks you to sign in.** There’s no account, no cloud prompt and no AI button, which is just what some people switch for.",
        ],
        bad: [
          "**Word files can shift.** Lines break in different places and pages can grow. In our tests, the layout often moved again after one save.",
          "**The buttons are small and there are many.** If you only know Word’s tabs, expect to hunt at first.",
          "**The Mac App Store copy costs money and causes trouble.** It’s $8.99 there, and buyers reported freezes in 2024. The same app is free from LibreOffice’s own site.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Writing a novel in Writer is a pleasure.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46216919",
          },
          {
            kind: "good",
            text: "…I wrote my whole dissertation in LibreOffice Writer without any issues.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48342551",
          },
          {
            kind: "bad",
            text: "…works in general, but loses some alignment, magles styles etc.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=29268403",
          },
          {
            kind: "bad",
            text: "…LibreOffice Writer is clunky and Word is not much better…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40773748",
          },
        ],
        questions: [
          {
            q: "Should I save as .docx or .odt in LibreOffice?",
            a: "It depends on who’s next. Use .odt, its own format, while the document is yours alone. Save a .docx copy for people with Word, or a PDF if they only need to read it.",
            sources: [
              [
                "LibreOffice’s help page",
                "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_user.html",
              ],
            ],
          },
          {
            q: "Is LibreOffice the same as OpenOffice?",
            a: "No, though they share a family tree. LibreOffice grew out of the OpenOffice code and has its own makers. It’s the one we tested.",
            sources: [
              [
                "LibreOffice’s license page",
                "https://www.libreoffice.org/about-us/licenses/",
              ],
            ],
          },
        ],
      },
    },
    onlyoffice: {
      intro:
        "ONLYOFFICE is a free office suite built around Microsoft’s own file formats.",
      slides: [
        {
          src: "/store-preview/guides/word/report-onlyoffice.webp",
          alt: "A travel report about Yosemite open in ONLYOFFICE",
          caption:
            "ONLYOFFICE shows your styles as large samples along the top.",
        },
        {
          src: "/store-preview/guides/word/contract-onlyoffice.webp",
          alt: "A photography contract with tracked changes and comments in ONLYOFFICE",
          caption:
            "ONLYOFFICE lists the comments on the left, with the tracked changes in the page.",
        },
        {
          src: "/store-preview/guides/word/contents-onlyoffice.webp",
          alt: "The contents list and visitor chart of the same report in ONLYOFFICE",
          caption: "ONLYOFFICE opens headings from a narrow strip on the left.",
        },
        {
          src: "/store-preview/guides/word/paper-onlyoffice.webp",
          alt: "A research paper with equations in ONLYOFFICE",
          caption:
            "ONLYOFFICE keeps equations and page breaks on a short Insert tab.",
        },
        {
          src: "/store-preview/guides/word/letter-onlyoffice.webp",
          alt: "A newsletter with a wide nebula photograph in ONLYOFFICE",
          caption:
            "ONLYOFFICE puts columns, margins and line numbers together on the Layout tab.",
        },
      ],
      review: {
        intro:
          "ONLYOFFICE is the tidy one. The tabs are short, the style samples are big enough to read, and most of the window is your page. Spreadsheets, slides and PDFs open in the same window, each in its own tab.",
        good: [
          "**A team can write together.** Its maker says that once it’s connected to Dropbox, Nextcloud or your own server, several people can type in one document. We haven’t tried that.",
          "**It’s good with other people’s Word files.** An outside test of 1,000 files, by someone who makes a competing tool, ranked it first of these four. In our own tests, it kept the layout after a save as often as WordCraft did. One person edits their résumé in both apps and sees no difference.",
          "**It feels familiar after Word.** One person who recommends it for “a more Microsoft experience” finds it a lot more pleasant to use than LibreOffice.",
        ],
        bad: [
          "**Formal pages can move.** In our tests, documents with a special first page or tight spacing sometimes reflowed. Check the page numbers in a contract.",
          "**Bulk letters need the online version.** The desktop app can’t merge a list of names into a letter, and macros written for Word have to be rewritten.",
          "**One person lost days of work.** They moved off it after bugs in how it tracked changes to a file. That was some years ago, but keep backups.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I consider onlyoffice to be better at editing word docs than word.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50531462",
          },
          {
            kind: "good",
            text: "I have used OnlyOffice for my collaborative writing needs the last year, and it has been great.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=42838725",
          },
          {
            kind: "bad",
            text: "OnlyOffice basically has no character styles that work properly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48344413",
          },
          {
            kind: "bad",
            text: "We migrated off it a couple of years ago after losing several days of work due to severe (and, as it turned out, widely known) bugs in how it handled changes/document version tracking.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47632492",
          },
        ],
        questions: [
          {
            q: "Do I need a server to use ONLYOFFICE?",
            a: "No. The desktop app is free and opens files on your computer like any other. You only need a server, or a cloud account it can connect to, when you want to type together.",
            sources: [
              [
                "ONLYOFFICE’s website",
                "https://www.onlyoffice.com/desktop.aspx",
              ],
            ],
          },
          {
            q: "Can I hide my edits from others until I’m ready?",
            a: "Yes, when you’re working together online. Fast mode shows every change as it’s typed. Strict mode keeps yours to yourself until you save.",
            sources: [
              [
                "ONLYOFFICE’s website",
                "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/collaboration/collaborative-editing",
              ],
            ],
          },
        ],
      },
    },
    "genoffice-docs": {
      intro:
        "GenOffice Docs is a free word processor with an AI assistant that edits the document itself.",
      slides: [
        {
          src: "/store-preview/guides/word/report-genoffice-docs.webp",
          alt: "A travel report about Yosemite open in GenOffice Docs",
          caption:
            "GenOffice Docs opens with its assistant on the left. You can close it and just write.",
        },
        {
          src: "/store-preview/guides/word/contract-genoffice-docs.webp",
          alt: "A photography contract with tracked changes and comments in GenOffice Docs",
          caption:
            "GenOffice Docs shows tracked changes in the page and comments beside it.",
        },
        {
          src: "/store-preview/guides/word/contents-genoffice-docs.webp",
          alt: "The contents list and visitor chart of the same report in GenOffice Docs",
          caption:
            "GenOffice Docs lists the headings beside the page and keeps the report’s chart.",
        },
        {
          src: "/store-preview/guides/word/paper-genoffice-docs.webp",
          alt: "A research paper with equations in GenOffice Docs",
          caption:
            "GenOffice Docs opens Word’s equations, but check the symbols. Here, the bar over the last y is out of place.",
        },
        {
          src: "/store-preview/guides/word/letter-genoffice-docs.webp",
          alt: "A newsletter with a wide nebula photograph in GenOffice Docs",
          caption: "GenOffice Docs keeps the photograph across the page.",
        },
      ],
      review: {
        intro:
          "GenOffice Docs is a word processor with an assistant sitting beside the page. Its makers say you can ask it to rewrite a section, or you can close the panel and type as you would in Word. The tabs along the top will look familiar.",
        good: [
          "**You stay in charge of the AI.** Its makers say that with Track Changes on, the AI’s edits arrive as tracked changes, so you accept the good ones and throw out the rest. We haven’t tried the assistant.",
          "**You pick whose AI it is.** Its makers say you can sign in with Genspark, add your own API key for OpenAI, Claude or Gemini, or use a model running on your own computer. With Word, it’s Copilot.",
          "**It leaves the rest of your file alone.** Saving keeps most of what you didn’t touch as it was. Your documents stay on your computer unless you ask an online assistant for help.",
        ],
        bad: [
          "**Letterheads can go missing.** In our tests, several United Nations files lost their letterhead or special first page. Don’t send company letters without looking.",
          "**Long tables can run away.** One 44-page budget came out at 98 pages. LibreOffice and ONLYOFFICE both kept it at 44.",
          "**You can’t write in it together.** One person edits at a time. It keeps a copy before each change the assistant makes, but not of your own edits.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Hooked it up to my OpenAI sub, works as advertised",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/zottmann.dev/post/3myimsmiwyk24",
          },
          {
            kind: "bad",
            text: "After updating GenOffice, the application itself is deleted.",
            source: "GitHub, 2026",
            url: "https://github.com/genspark-ai/genoffice/issues/3324",
          },
        ],
        questions: [
          {
            q: "Can I use GenOffice without the AI?",
            a: "Yes. Close the assistant and it’s an ordinary word processor that works without an account or an internet connection.",
            sources: [
              [
                "GenOffice’s documentation",
                "https://github.com/genspark-ai/genoffice#readme",
              ],
            ],
          },
          {
            q: "Does GenOffice send my documents anywhere?",
            a: "Not while you’re only editing. When you ask an online assistant for help, the text it needs goes to that company, and through Genspark if you signed in there. The app also reports how it’s used, without file names or contents, and you can turn that off in Settings.",
            sources: [
              [
                "GenOffice’s privacy notes",
                "https://github.com/genspark-ai/genoffice/blob/main/PRIVACY.md",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "libreoffice-writer",
      name: "LibreOffice Writer",
      icon: "libreoffice-writer.png",
      href: "https://www.libreoffice.org/discover/writer/",
      action: "Visit LibreOffice Writer",
    },
    {
      id: "onlyoffice",
      name: "ONLYOFFICE Document Editor",
      icon: "onlyoffice.png",
      href: "https://www.onlyoffice.com/desktop.aspx",
      action: "Visit ONLYOFFICE",
    },
    {
      id: "genoffice-docs",
      name: "GenOffice Docs",
      icon: "genoffice.png",
      href: "https://github.com/genspark-ai/genoffice",
      action: "GenOffice on GitHub",
    },
  ],
};
