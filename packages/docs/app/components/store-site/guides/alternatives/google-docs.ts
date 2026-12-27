import {
  clipSlide,
  wordcraftAlign,
  wordcraftItalic,
  wordcraftList,
  wordcraftReport,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleDocsAlternatives: AlternativesGuide = {
  slug: "google-docs",
  credits: [
    { text: "Google Docs picture: only some paid plans have the video calls." },
  ],
  lead: "A report can start as a shared draft and end as a carefully laid out PDF. Which free editors let you **write together and still control the printed page**?",
  overview:
    "**ONLYOFFICE offers live editing through a shared online service.** For solo work, LibreOffice Writer can organize a thesis, WordCraft has familiar Word tabs and GenOffice Docs offers an AI assistant. All four work without a Google Account.",
  original: {
    intro:
      "Google Docs is a free word processor in the browser, made for **several people working on the same page**.",
    slides: [
      {
        src: "/store-preview/guides/google-docs/editor-google-docs.webp",
        alt: "A Google Docs page beside the choice between Pages and Pageless",
        source: "https://workspace.google.com/products/docs/",
      },
      {
        src: "/store-preview/guides/google-docs/working-together-google-docs.webp",
        alt: "Two named cursors in one Google Docs document during a video call",
        caption: "Only some paid plans have the video calls.",
        source: "https://workspace.google.com/products/docs/",
      },
      {
        src: "/store-preview/guides/google-docs/assign-comment-google-docs.webp",
        alt: "A comment in Google Docs assigned to a teammate",
        source: "https://workspace.google.com/products/docs/",
      },
      {
        src: "/store-preview/guides/google-docs/version-history-google-docs.webp",
        alt: "Earlier versions of a Google Docs document listed by author",
        source: "https://workspace.google.com/products/docs/",
      },
      {
        src: "/store-preview/guides/google-docs/sharing-google-docs.webp",
        alt: "The sharing window in Google Docs with viewer, commenter and editor roles",
        source: "https://workspace.google.com/products/docs/",
      },
    ],
    review: {
      intro:
        "Share a link and your co-author’s cursor appears beside yours. Google saves each change, so you can pick up the same draft on another computer.",
      good: [
        "**Everyone edits the same copy.** One person described how a writer and editor reviewed a book in Google Docs before it was exported for layout.",
        "**You can undo a whole afternoon.** Google’s version history lets you bring back Monday’s draft if someone deletes a section on Tuesday.",
        "**Your work isn’t tied to one computer.** Sign in on a borrowed laptop or your phone and the document is there, as you left it.",
      ],
      bad: [
        "**Strict layouts can push you out.** One person drafted most of a dissertation in Docs, then moved to Word for the department’s formatting rules. That was in 2015. In 2020, another said they regularly export to a desktop suite to format documents.",
        "**Your drafts live in Google Drive.** You need a Google Account to create a document. Download a copy before you move to another editor.",
        "**Offline work takes planning.** Google’s instructions say to turn on offline access in Chrome or Edge while you’re still online.",
      ],
      quotes: [
        {
          kind: "good",
          text: "…I've come to enjoy the comment/live editing functionality of Google Docs more than Word.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46192605",
          emphasis: "enjoy the comment/live editing functionality",
        },
        {
          kind: "good",
          text: "The collaboration features of Google Docs streamline work with a proofreader and editor better than anything else I’ve seen.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=32888932",
          emphasis: "streamline work with a proofreader and editor",
        },
        {
          kind: "bad",
          text: "I only rarely encounter people who use Google Docs, but when I do it’s a huge pain if you care about preserving the formatting at all.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42226089",
          emphasis: "a huge pain",
        },
      ],
      questions: [
        {
          q: "Can a Google Doc be too long?",
          a: "Yes. One document holds up to 1.02 million characters. For a thesis, strict page layout rules are more likely to push you out than the length.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/drive/answer/37603",
            ],
          ],
        },
        {
          q: "Can I keep using Word files in Google Docs?",
          a: "Yes. Docs can edit a Word file directly and keep it as one, so you don’t have to convert it. That’s handy while you move, because the apps here open the same file.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/docs/answer/6055139",
            ],
          ],
        },
        {
          q: "If I download my documents, are they gone from Google?",
          a: "No. Downloading makes copies and leaves the originals where they are. Check that the copies open in your new app before you delete anything.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/accounts/answer/3024190",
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
        "WordCraft is a free, open-source word processor for writing on your own computer. **Reviewers take turns editing copies.**",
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
      ],
      review: {
        intro:
          "WordCraft suits a report that needs numbered figures, footnotes and a bibliography. Get installs the web editor, where we could save a Word file but couldn’t export a PDF.",
        good: [
          "**You get Word’s page tools without paying.** Its documentation lists numbered captions, a list of figures and clauses you can restart at any number. That’s the kind of finishing people leave Docs for.",
          "**You can review a draft on your own.** WordCraft shows tracked edits in different colors and puts comments in the margin. Save a separate copy for each round of edits.",
          "**You can build a bibliography.** WordCraft’s documentation lists citation styles including APA and MLA. It also describes how to use a Zotero library.",
        ],
        bad: [
          "**It’s an early release.** WordCraft’s makers call it an alpha. Save a copy before a big edit, especially if you’re working to a deadline.",
          "**Check page breaks before printing.** Long tables added nine pages to a United Nations budget in the PDF from WordCraft’s command-line tool.",
          "**You lose both of Docs’s safety nets.** Two people can’t type in one document, and there’s no version history to go back to. Save dated copies.",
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
            q: "Can WordCraft open my Google Docs?",
            a: "Download a Microsoft Word copy from Google Docs and open it in WordCraft. Changes to the copy won’t appear in the original.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/docs/answer/49114",
              ],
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
        intro: "",
        good: [
          "**It holds up over hundreds of pages.** One person wrote a whole dissertation in it, and another calls writing a novel there a pleasure. Change one heading style and every chapter follows.",
          "**Writer can personalize a batch of letters.** It filled in names and addresses from our list, but check the address order before printing.",
          "**You can write without signing in.** Open a file on your computer and start editing. You don’t need a cloud account.",
        ],
        bad: [
          "**You’ll need to exchange copies.** Writer’s desktop app doesn’t let two people type in the same document at once. Decide who will combine the edits.",
          "**It looks crowded after Docs.** The buttons are small and there are many. Expect to hunt at first.",
          "**Check the proofreading settings.** Writer caught spelling errors but missed grammar mistakes, and its help explains how to turn on LanguageTool for grammar checks.",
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
            a: "It depends on who’s next. Use .odt, its own format, while the document is yours alone. Save a .docx copy for people with Word or Google Docs, or a PDF if they only need to read it.",
            sources: [
              [
                "LibreOffice’s help page",
                "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_user.html",
              ],
            ],
          },
          {
            q: "Is LibreOffice the same as OpenOffice?",
            a: "No, though they share a family tree. LibreOffice grew out of the OpenOffice code and has its own makers.",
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
        "ONLYOFFICE is a free office suite for your computer that can also **connect to a cloud service or your own server**.",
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
          "**You can still write together.** Its maker says that once it’s connected to Dropbox, Nextcloud or your own server, several people can type in one document.",
          "**Most PDFs kept the original page count.** A separate comparison by a competing tool’s maker ranked ONLYOFFICE’s server edition first among these four.",
          "**It feels familiar after Word.** You’ll find Home, Insert and Layout along the top, with a sample of each style on the Home tab.",
        ],
        bad: [
          "**Sharing isn’t one click any more.** Everyone needs access to the same cloud service, or somebody has to look after a server. In Docs, you’d send a link.",
          "**Check captions and comments.** Some saved files had words running together in picture captions or hidden comments that no longer pointed to the right passage.",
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
        "GenOffice Docs is a free word processor for your computer with **an AI assistant that edits the document itself**.",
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
          "GenOffice Docs’ makers say you can ask its assistant to rewrite a section. It’s a desktop app, so your documents are files on your computer and not links.",
        good: [
          "**The AI’s edits arrive like a colleague’s.** Its makers say that with Track Changes on, they show up as tracked changes, much like suggestions in Docs. You accept the good ones and throw out the rest.",
          "**You pick whose AI it is.** Its makers say you can sign in with Genspark, add your own API key for OpenAI, Claude or Gemini, or use a model running on your own computer. In Docs, it’s Gemini.",
          "**You can work offline.** GenOffice’s makers say you can close the assistant and edit files on your computer without an account. An online assistant needs access to the text it works on.",
        ],
        bad: [
          "**Check the letterhead before sending a PDF.** Several United Nations documents lost their letterhead or special first page when converted with GenOffice’s command-line tool.",
          "**A reviewer could miss your changes.** GenOffice’s command-line tool saved a new edit as ordinary text even with tracking on.",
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
    heading: "Can I take my drafts with me?",
    table: {
      takeaway:
        "Download the document as a Word file and check the copy before deleting the Google original.",
      columns: ["Word file (.docx)", "Tracked changes", "What to expect"],
      rows: [
        {
          app: "WordCraft",
          cells: [
            { status: "verified", text: "Opens .docx" },
            { status: "verified", text: "Accept or reject each one" },
            "The web edition saved a short document as .docx but **did nothing when we tried to export the same document to PDF**.",
          ],
        },
        {
          app: "LibreOffice Writer",
          cells: [
            { status: "verified", text: "Opens .docx" },
            { status: "verified", text: "Accept or reject each one" },
            "You pass copies back and forth. Two people can’t type in one document at once.",
          ],
        },
        {
          app: "ONLYOFFICE Document Editor",
          cells: [
            { status: "verified", text: "Opens .docx" },
            { status: "verified", text: "Accept or reject each one" },
            "Typing together needs its cloud service or your own server.",
          ],
        },
        {
          app: "GenOffice Docs",
          cells: [
            { status: "verified", text: "Opens .docx" },
            { status: "partial", text: "Can miss new edits" },
            "You can accept or reject tracked changes. The command-line tool **saved a new edit as ordinary text even with tracking on**.",
          ],
        },
      ],
      caption:
        "The counts come from 22 published Word files converted with each app’s command-line tool: GenOffice Docs finished 21, and the others finished all 22. Get installs WordCraft’s web edition, which was not part of that count.",
    },
    body: "**Settle comments and suggestions first.** We haven’t tested how well they carry over in a download.",
    evidence: {
      label: "Google on downloading a document",
      href: "https://support.google.com/docs/answer/49114",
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
