import {
  clipSlide,
  wordcraftAlign,
  wordcraftItalic,
  wordcraftList,
  wordcraftReport,
  wordcraftContract,
  wordcraftPaper,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const wordAlternatives: AlternativesGuide = {
  slug: "word",
  lead: "A colleague asks you to check a clause on page 12 of a contract. If you open it in a free alternative to Word, **will page 12 still mean the same thing to both of you**?",
  overview:
    "LibreOffice Writer lets you manage a long report from its sidebar, while WordCraft puts familiar tabs and styles within reach. ONLYOFFICE lets a team work on one shared copy online. GenOffice Docs can show an AI assistant’s edits as tracked changes, according to its makers. All four are free on Mac, Windows and Linux. **Check tracked changes, footnotes and page breaks in the editor your readers use.**",
  original: {
    intro:
      "Microsoft Word combines **page layout, tracked changes and live editing in one document**.",
    slides: [
      {
        src: "/store-preview/guides/word/editor-microsoft-word.webp",
        alt: "Microsoft Word for Mac checking spelling and grammar in an article about coffee",
        source:
          "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
      },
      {
        src: "/store-preview/guides/word/comments-microsoft-word.webp",
        alt: "Comments from two people beside an article in Microsoft Word for Mac",
        source:
          "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
      },
      {
        src: "/store-preview/guides/word/table-microsoft-word.webp",
        alt: "Table styles open above a table of coffee drinks in Microsoft Word for Mac",
        source:
          "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
      },
    ],
    review: {
      intro:
        "Word puts styles, page layout and review tools on separate tabs. If you know where to look, you can go from outlining a report to reviewing the final copy in the same window.",
      good: [
        "**You can combine separate drafts.** Microsoft’s instructions show how to bring one reviewer’s edits into a new document, then repeat with the next copy.",
        "**A whole team can mark up one draft.** Microsoft says you can see each other’s edits as you type in a document shared through OneDrive or SharePoint. Turn on Track Changes to see who changed a price.",
        "**Long reports get a table of contents.** Microsoft lists tools for heading styles, footnotes and a table of contents in Word. Use them to help readers find a chapter.",
      ],
      bad: [
        "**You may be paying for more than you need.** Microsoft 365 Personal costs $9.99 a month or $99.99 a year in the US. If you only write the occasional letter, try Word for the web first.",
        "**The browser edition can’t run Word macros.** Microsoft’s comparison says you’ll need desktop Word to run the code in an automated template.",
        "**Moving pictures is confusing.** One person has used Word nearly all their life and still can’t say what the rules are.",
      ],
      quotes: [
        {
          kind: "good",
          text: "You can see every change that your co-editors make as they make it. You can work on one file on two different devices at the same time. That is the kind of sync that I’d like.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=34074135",
          emphasis: "see every change that your co-editors make",
        },
        {
          kind: "bad",
          text: "For example, try moving an image in the word doc. I have been using MS word my entire life it seems, still don't know what the rules are lol.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48717420",
          emphasis: "still don't know what the rules are",
        },
        {
          kind: "bad",
          text: "…MS Office started to become worse, not better, in its user interface, so LibreOffice Writer became better than MS Word for what I need…",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50829104",
          emphasis: "LibreOffice Writer became better than MS Word",
        },
      ],
      questions: [
        {
          q: "Can I still open my Word files if I cancel Microsoft 365?",
          a: "Yes. Word for the web is free with a Microsoft account, and all four free editors here can open Word files. Keep a copy of your documents on your computer before you cancel.",
          sources: [
            [
              "Microsoft’s comparison of desktop Word and Word for the web",
              "https://support.microsoft.com/en-us/word/differences-between-using-a-document-in-the-browser-and-in-word",
            ],
            [
              "Microsoft 365 Personal",
              "https://www.microsoft.com/en-us/microsoft-365/p/office-365-personal/cfq7ttc0k5bf",
            ],
          ],
        },
        {
          q: "How do I review a draft if someone forgot to track edits?",
          a: "Keep the copy you sent out. Microsoft’s Compare command can show you the differences between that document and the edited copy.",
          sources: [
            [
              "Microsoft’s guide to comparing documents",
              "https://support.microsoft.com/en-gb/word/compare-document-differences-using-the-legal-blackline-option",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    wordcraft: {
      keepsWindow: true,
      intro:
        "WordCraft is a free, open-source word processor with familiar Word tabs. **It suits letters and reports you write on your own.**",
      slides: [
        clipSlide(wordcraftReport),
        clipSlide(wordcraftItalic),
        clipSlide(wordcraftAlign),
        clipSlide(wordcraftList),
        {
          src: "/store-preview/guides/word/contract-wordcraft.webp",
          alt: "A photography contract with tracked changes and comments in WordCraft",
        },
        {
          src: "/store-preview/guides/word/paper-wordcraft.webp",
          alt: "A research paper with equations in WordCraft",
        },
        {
          src: "/store-preview/guides/word/letter-wordcraft.webp",
          alt: "A newsletter with a wide nebula photograph in WordCraft",
        },
        clipSlide(wordcraftContract),
        clipSlide(wordcraftPaper),
      ],
      review: {
        intro:
          "WordCraft feels familiar for revising a draft, from margin comments to the References tab. If you need PDF export, the desktop app worked for us and the version Get installs didn’t.",
        good: [
          "**The layout often stays close.** Of the four editors, WordCraft most often kept words near their original positions in exported PDFs.",
          "**Review marks stay visible.** WordCraft shows each reviewer’s edits in a different color, with comments alongside the text. We also found tracked changes inside the files its command-line tool saved.",
          "**You can build a bibliography.** WordCraft’s documentation lists citation styles including APA and MLA. It also describes how to use a Zotero library.",
        ],
        bad: [
          "**It’s an early release.** WordCraft’s makers call it an alpha. Save a copy before a big edit, especially if you’re working to a deadline.",
          "**Check page breaks before printing.** Long tables stretched a United Nations budget by nine pages in WordCraft’s PDF.",
          "**You can’t write in it together.** One person edits at a time, and there’s no version history to go back to. Save dated copies.",
        ],
        quotes: [
          {
            kind: "good",
            text: "hasn't crashed on me and has 90% of the features already there.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50046901",
            emphasis: "hasn't crashed on me",
          },
          {
            kind: "bad",
            text: "…changing a text to a headline made it just crash on my M4 MacBook…",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50050813",
            emphasis: "made it just crash",
          },
          {
            kind: "bad",
            text: "I can't input Vietnamese via ibus-unikey, m17n",
            source: "Linux app store reviews, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/ai.storyteller.wordcraft#686923",
            emphasis: "I can't input Vietnamese",
          },
        ],
        questions: [
          {
            q: "What happens if WordCraft crashes while I’m writing?",
            a: "WordCraft’s documentation says the desktop app saves recovery copies except for password-protected files. We haven’t checked recovery in the web edition. Keep a separate backup of important drafts.",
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
            q: "How can I share a document when the layout has to be exact?",
            a: "**Send a PDF and check it in the reader your recipient uses.** WordCraft’s Mac app exported our short document, while the web editor saved a .docx but produced no PDF.",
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
        "LibreOffice Writer is the long-established free word processor **for books, theses and other long work**.",
      slides: [
        {
          src: "/store-preview/guides/word/report-libreoffice-writer.webp",
          alt: "A travel report about Yosemite open in LibreOffice Writer",
        },
        {
          src: "/store-preview/guides/word/contract-libreoffice-writer.webp",
          alt: "A photography contract with tracked changes and comments in LibreOffice Writer",
        },
        {
          src: "/store-preview/guides/word/contents-libreoffice-writer.webp",
          alt: "The visitor chart of the same report in LibreOffice Writer, with the Navigator open",
        },
        {
          src: "/store-preview/guides/word/paper-libreoffice-writer.webp",
          alt: "A research paper with equations in LibreOffice Writer",
        },
        {
          src: "/store-preview/guides/word/letter-libreoffice-writer.webp",
          alt: "A newsletter with a wide nebula photograph in LibreOffice Writer",
        },
      ],
      review: {
        intro:
          "LibreOffice Writer looks like the Word you may remember from years ago. It’s plain, sturdy and free.",
        good: [
          "**It holds up over hundreds of pages.** One person wrote a whole dissertation in it, and another calls writing a novel there a pleasure. Change one heading style and every chapter follows.",
          "**Some Word macros can run.** LibreOffice’s help says you may need to edit them first. WordCraft and ONLYOFFICE can’t run Word macros.",
          "**You can write without signing in.** Open a file on your computer and start editing. You don’t need a cloud account.",
        ],
        bad: [
          "**Check footnotes and page references.** Page breaks moved in some exported PDFs, and in one document back in Word the footnotes started at 8 instead of 1.",
          "**The buttons are small and there are many.** If you only know Word’s tabs, expect to hunt at first.",
          "**You’ll need to check the proofreading settings.** Writer caught spelling errors but missed two grammar mistakes in our documents. Its help explains how to turn on LanguageTool for grammar checks.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Writing a novel in Writer is a pleasure.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46216919",
            emphasis: "Writing a novel in Writer is a pleasure",
          },
          {
            kind: "good",
            text: "…I wrote my whole dissertation in LibreOffice Writer without any issues.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48342551",
            emphasis:
              "whole dissertation in LibreOffice Writer without any issues",
          },
          {
            kind: "good",
            text: "I can use it and exchange documents with people using Word without problem in the enormous majority of the cases.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50047499",
            emphasis:
              "exchange documents with people using Word without problem",
          },
          {
            kind: "bad",
            text: "…when existing documents showed up visually misaligned, they had to switch back.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43493180",
            emphasis: "visually misaligned, they had to switch back",
          },
          {
            kind: "bad",
            text: "…LibreOffice Writer is clunky and Word is not much better…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40773748",
            emphasis: "LibreOffice Writer is clunky",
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
            a: "No, though they share a family tree. LibreOffice grew out of the OpenOffice code and has its own makers. It’s the one compared here.",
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
        "ONLYOFFICE is a free office suite **built around Microsoft’s own file formats**.",
      slides: [
        {
          src: "/store-preview/guides/word/report-onlyoffice.webp",
          alt: "A travel report about Yosemite open in ONLYOFFICE",
        },
        {
          src: "/store-preview/guides/word/contract-onlyoffice.webp",
          alt: "A photography contract with tracked changes and comments in ONLYOFFICE",
        },
        {
          src: "/store-preview/guides/word/contents-onlyoffice.webp",
          alt: "The contents list and visitor chart of the same report in ONLYOFFICE",
        },
        {
          src: "/store-preview/guides/word/paper-onlyoffice.webp",
          alt: "A research paper with equations in ONLYOFFICE",
        },
        {
          src: "/store-preview/guides/word/letter-onlyoffice.webp",
          alt: "A newsletter with a wide nebula photograph in ONLYOFFICE",
        },
      ],
      review: {
        intro: "",
        good: [
          "**A team can write together.** Its maker says that once it’s connected to Dropbox, Nextcloud or your own server, several people can type in one document.",
          "**Most documents kept their page count as PDFs.** A separate comparison by a rival tool’s maker ranked ONLYOFFICE’s server edition first among these four.",
          "**It feels familiar after Word.** You’ll find Home, Insert and Layout along the top, with a sample of each style on the Home tab.",
        ],
        bad: [
          "**Check captions and comments.** In some documents saved from ONLYOFFICE, words ran together in picture captions and some hidden comments lost their links to the page.",
          "**Mail merge needs an online document.** ONLYOFFICE’s help says you can’t merge a list of names into a letter stored on your computer. Macros written for Word also need rewriting.",
          "**One team lost days of work.** They moved off it after bugs in how it tracked changes to a file. Keep a backup before you combine several drafts.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I consider onlyoffice to be better at editing word docs than word.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50531462",
            emphasis: "better at editing word docs than word",
          },
          {
            kind: "good",
            text: "I have used OnlyOffice for my collaborative writing needs the last year, and it has been great.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=42838725",
            emphasis: "it has been great",
          },
          {
            kind: "bad",
            text: "OnlyOffice basically has no character styles that work properly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48344413",
            emphasis: "no character styles that work properly",
          },
          {
            kind: "bad",
            text: "We migrated off it a couple of years ago after losing several days of work due to severe (and, as it turned out, widely known) bugs in how it handled changes/document version tracking.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47632492",
            emphasis: "losing several days of work",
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
        "GenOffice Docs is a free word processor with **an AI assistant that edits the document itself**.",
      slides: [
        {
          src: "/store-preview/guides/word/report-genoffice-docs.webp",
          alt: "A travel report about Yosemite open in GenOffice Docs",
        },
        {
          src: "/store-preview/guides/word/contract-genoffice-docs.webp",
          alt: "A photography contract with tracked changes and comments in GenOffice Docs",
        },
        {
          src: "/store-preview/guides/word/contents-genoffice-docs.webp",
          alt: "The contents list and visitor chart of the same report in GenOffice Docs",
        },
        {
          src: "/store-preview/guides/word/letter-genoffice-docs.webp",
          alt: "A newsletter with a wide nebula photograph in GenOffice Docs",
        },
      ],
      review: {
        intro:
          "GenOffice Docs is a word processor with an assistant sitting beside the page. Its makers say you can ask it to rewrite a section, or close the panel and type as you would in Word.",
        good: [
          "**You stay in charge of the AI.** Its makers say that with Track Changes on, the AI’s edits arrive as tracked changes, so you accept the good ones and throw out the rest.",
          "**You pick whose AI it is.** Its makers say you can sign in with Genspark, add your own API key for OpenAI, Claude or Gemini, or use a model running on your own computer.",
          "**You can work offline.** GenOffice’s makers say you can close the assistant and edit files on your computer without an account. An online assistant needs access to the text it works on.",
        ],
        bad: [
          "**Check the first page.** Several United Nations documents lost their letterhead or special first page in GenOffice’s PDFs.",
          "**Check new edits before you share.** In a document with tracking on, a new edit was saved as ordinary text in the file we checked. A reviewer could miss it.",
          "**You can’t write in it together.** One person edits at a time. It keeps a copy before each change the assistant makes, but not of your own edits.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "MathType equations appear blank when I open Word documents in GenOffice, although they display correctly in Microsoft Word.",
            source: "GitHub, 2026",
            url: "https://github.com/genspark-ai/genoffice/issues/2316",
            emphasis: "MathType equations appear blank",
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
            a: "GenOffice says editing alone keeps your file on your computer. An online assistant receives the text it needs, through Genspark if you signed in there.\n\nUsage reports exclude file names and contents, and you can turn them off in Settings.",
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
  compatibility: {
    heading: "Can I bring my Word documents?",
    table: {
      takeaway:
        "Open one edited copy in Word and check breaks, footnotes and first pages before you rely on it.",
      columns: [
        "Came back right in Word",
        "Kept the page count in a PDF",
        "What to expect",
      ],
      rows: [
        {
          app: "WordCraft",
          cells: [
            { status: "partial", text: "9 of 12" },
            { status: "partial", text: "18 of 22" },
            "In one document, a table lost its black shading, so white headings came back black on white.",
          ],
        },
        {
          app: "LibreOffice Writer",
          cells: [
            { status: "partial", text: "3 of 12" },
            { status: "partial", text: "15 of 22" },
            "Most documents looked different in Word. In one, the **footnotes started at 8 instead of 1**.",
          ],
        },
        {
          app: "ONLYOFFICE",
          cells: [
            { status: "partial", text: "9 of 12" },
            { status: "partial", text: "18 of 22" },
            "In some other files saved from its desktop window, **hidden comments lost their links to the page** and words ran together in picture captions.",
          ],
        },
        {
          app: "GenOffice Docs",
          cells: [
            { status: "partial", text: "11 of 12" },
            { status: "partial", text: "18 of 21" },
            "In a separate document with tracking on, **a new edit was saved as ordinary text**. Several United Nations PDFs lost their letterhead.",
          ],
        },
      ],
      caption:
        "To edit the 12 GOV.UK documents, we used WordCraft’s web edition, LibreOffice Writer without opening its window, ONLYOFFICE’s desktop window and GenOffice’s command-line tool. Of the three that came back right from Writer, two also looked right when we opened the originals in its Mac window. The separate PDF comparison used Mac command-line tools. GenOffice finished 21 of 22 files.",
    },
    body: "**Keep a copy of your documents on your computer before you cancel Microsoft 365.** Word for the web is free with an account, and all four editors here can open Word files.",
    evidence: {
      label: "How we checked the Word files and PDFs",
      href: "#scoring",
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
