import { clipSlide, onlyofficeSchedule, onlyofficeContents } from "../clips";
import type { AppGuide } from "../types";
import { wordPerformance } from "../word-performance";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onlyoffice: AppGuide = {
  id: "onlyoffice",
  name: "ONLYOFFICE Document Editor",
  path: "/apps/reviews/onlyoffice/",
  title: "ONLYOFFICE review 2027: A free offline Microsoft Word alternative",
  description:
    "ONLYOFFICE lets you edit Word files offline for free. We checked what happened to page breaks, comments and tracked changes when we saved a copy for someone using Word.",
  edition:
    "Reviewed December 2026 · ONLYOFFICE Desktop Editors 10.0.0 on a Mac · With reports, contracts and published Word files",
  choice: "A free offline Microsoft Word alternative",
  reason:
    "ONLYOFFICE opens and saves Word files offline. To edit the same draft together, connect it to a shared service or your own server.",
  verdict: {
    intro:
      "**ONLYOFFICE Document Editor** lets you work on Word files offline for free. To edit together, you’ll need a connected service or server.",
    good: [
      "**You can work offline without an account.** Save your draft as a Word file and send it back without converting it.",
      "**See a style before applying it.** The toolbar shows a sample of each style, and the left sidebar keeps headings and comments within reach.",
      "**Review edits one at a time.** Each reviewer gets a color, with Accept and Reject above the page.",
    ],
    bad: [
      "**Thousands of replacements are very slow.** Replacing thousands of matches in a book-length file took over a minute and a half, compared with about a second and a half in Word.",
      "**Live editing needs a shared service.** ONLYOFFICE offers its own cloud with 2 GB free, or you can connect Nextcloud or your own server. Live co-editing works in the browser when connected to a server. We haven’t tested co-authoring in Desktop Editors.",
      "**Keep Word for local mail merge and VBA macros.** ONLYOFFICE lists mail merge for online documents only, and its macros use JavaScript.",
      "**Styling individual words and phrases can be frustrating.** One person reported trouble with it.",
    ],
  },
  window: {
    src: "/store-preview/guides/onlyoffice/report-onlyoffice.webp",
    width: 2000,
    height: 1250,
    alt: "A report about Yosemite in ONLYOFFICE, with short tabs and large style samples above the page.",
  },
  slides: [
    {
      src: "/store-preview/guides/onlyoffice/contract-onlyoffice.webp",
      alt: "Two reviewers’ comments on the left of a photography contract in ONLYOFFICE.",
    },
    clipSlide(onlyofficeContents),
    {
      src: "/store-preview/guides/onlyoffice/letter-onlyoffice.webp",
      alt: "A newsletter with a wide nebula photo in ONLYOFFICE.",
      credit: { text: "NASA, ESA, CSA and STScI" },
    },
    clipSlide(onlyofficeSchedule),
  ],
  originalLead: "/store-preview/guides/word/comments-microsoft-word.webp",
  headline: "What is ONLYOFFICE like if you know Word?",
  body: "**Word users will recognize Home, Insert and Layout.** Each document opens in its own tab, and tracked changes are under Collaboration.",
  result:
    "The same download opens spreadsheets and presentations. You can switch between documents without filling your desktop with windows.",
  snag: "After a year of use, one person preferred ONLYOFFICE to LibreOffice but found few settings to adjust.",
  comparison: "Features",
  tradeoff:
    "**Styles, contents lists, footnotes, tracked changes and PDF tools are built in.** You’ll need plugins for grammar checks and citations, including Zotero or Mendeley for references.\n\nAI help needs your own account or local model. Dictation doesn’t work on desktop, and only online files have version history.",
  performance: wordPerformance.summary,
  compatibility: {
    heading: "Can I send my edits back to Word?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "A file can look right back in Word even if its layout changed in ONLYOFFICE.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Edited Word files back in Word (.docx)",
          cells: [
            { status: "partial", text: "Most kept our edits in Word" },
            "**Only a third looked right in both apps**, though most came back cleanly in Word. One copy came back with extra hyphens throughout.",
          ],
        },
        {
          app: "Word to PDF layout (command-line tool)",
          cells: [
            { status: "partial", text: "Most kept their page count" },
            "**Lines can shift** even when the page count matches.",
          ],
        },
        {
          app: "Word VBA macros",
          cells: [
            { status: "missing", text: "Won’t run" },
            "ONLYOFFICE’s help says macros use JavaScript rather than Word’s VBA, so **existing macros need rewriting**.",
          ],
        },
      ],
    },
    body: "**Words ran together in some picture captions.** Some hidden comments lost their links to the text, so Word may no longer show them.\n\nBody text, tables and footnotes survived in our files, though tracked changes can split into smaller pieces. One user saw no formatting changes when editing a résumé in both apps.",
    evidence: {
      label: "How ONLYOFFICE handles tracked changes",
      href: "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/collaboration/review",
    },
  },
  takeaway:
    "**Choose ONLYOFFICE for everyday Word files** if you want to work offline for free. The ribbon will feel familiar if you use Word.\n\nPicture captions can lose spaces, and comments can lose their link to the text.\n\n**Stay with Word for desktop mail merge or VBA macros**, or if your team already shares documents through OneDrive or SharePoint. **Try LibreOffice Writer for a thesis** if you want a built-in bibliography.",
  feedback:
    "Each app’s user feedback sources are listed with its reports. For ONLYOFFICE Document Editor, we left out reviews of the phone and tablet apps.",
  original: "word",
  method: [
    [
      "The command-line tools kept the page count in 18 of 22 documents for ONLYOFFICE and WordCraft, 15 for LibreOffice Writer and 18 of the 21 GenOffice Docs finished. Each of the other four ONLYOFFICE PDFs differed by one page, and in three at least half the words changed pages.",
    ],
    [
      "At least 95% of the words stayed within about 2 mm of their original positions in 13 WordCraft files and seven ONLYOFFICE files. We used a Mac and WordCraft 0.21.0, distinct from the version you install here.",
    ],
    [
      "A separate 1,000-file comparison ranked ONLYOFFICE’s server edition ahead of WordCraft 0.19.1, LibreOffice and GenOffice Docs. Our long-document checks included a 336-page book and a United Nations budget that stayed at 44 pages with the command-line tool.",
    ],
    [
      "A book-wide replacement (2,584 matches in an 836,000-word document took over a minute and a half, against about a second and a half in Word) and a refreshed contents list came out right. Some text shifted within pages in the budget PDF. Separately, two browser sessions on our own ONLYOFFICE Docs server edited one Word document live without refreshing, and both edits were present on reopening.",
    ],
    [
      "In a separate set of saved documents, some hidden comments lost their links to the page.",
    ],
    [
      "Word is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We took 20 Word documents published on GOV.UK, the UK government’s website. An AI agent picked the web pages for 18 of them itself, and a fixed rule picked the other two. Of the 12 that count, the agent picked 11. Both lists of pages were fixed before any app saved a copy. We later replaced three documents that contained email addresses with others from the same page lists that passed our checks. Some apps had already saved copies of those three by then, but we hadn’t opened those three in Word. A script made one small edit in each document and saved it. We used ONLYOFFICE 10.0.0’s own window. We opened the saved copies in Microsoft Word and compared their pages with the originals. Only 12 of the documents count, because the other eight use fonts that weren’t on both of our test Macs.",
    ],
    [
      "For all four apps, the original had to look right in the editor and the edited copy had to look right back in Word. AI models compared the returned pages without knowing which app had saved them. After our first count, we added a check. In eight of those 12 documents, the edit itself could have moved something, so we made the same edit in Word and compared again. A change that Word makes too doesn’t count against an app. We set that rule before we saw the new results. One AI model, Claude Opus 5.6, did this second comparison. It added one document to ONLYOFFICE’s count. We checked every page in ONLYOFFICE 10.0.0 build 564 on a Mac with all five fonts installed. Four originals matched Word’s layout, and 9 of 12 edited copies came back right in Word (4 of 12 looked right in both apps). In one of the other eight, a table ran off the right edge of the page.",
    ],
    [
      "Homebrew lists a new version of Word for Mac in each of the 12 months we checked.",
    ],
    [
      "We tested Word 16.118 ourselves on December 23, 2026 for citations, its AI writing panel, text columns and find-and-replace. On December 24, we looked for the choice of pages in the print windows of Word, ONLYOFFICE 10.0.0 and GenOffice Docs 0.15.259, without printing. In Chrome, WordCraft printed pages 2 and 3 to a PDF. A signed build of Agent-Native opened WordCraft’s PDF in Preview, but we haven’t checked printing selected pages from there. Desktop Word has no Linux version from Microsoft, so Runs on Linux counts as zero for Word and leaves its Features letter unchanged.",
    ],
  ],
  studies: {},
  stories: [
    {
      kind: "images",
      id: "word-files",
      heading: "Will my PDF match Word’s page breaks?",
      body: "**A one-page difference can move half the text.** In three of our PDFs, a one-page difference put at least half the words on a different page.\n\nWordCraft matched page counts just as often and kept more text close to its original position. These results cover automated PDF exports only, so they tell us nothing about the web editors.\n\nONLYOFFICE’s server edition placed first among these editors in a separate comparison.",
      images: [
        {
          label: "The original, made with Word",
          src: "/store-preview/guides/onlyoffice/word-file-microsoft-word.webp",
          alt: "A page of a university library guide, as its authors published it from Word.",
        },
        {
          label: "ONLYOFFICE",
          src: "/store-preview/guides/onlyoffice/word-file-onlyoffice.webp",
          alt: "The same page from ONLYOFFICE, with every line in the same place.",
        },
      ],
      credit: [
        ...creditParts([works.licensingGuide]),
        " · ",
        {
          text: "Benchmark of 1,000 Word files",
          href: "https://github.com/jandira-tech/neurotic_docx_bench",
        },
        ", whose author also makes a competing tool. Our page counts exclude one Arabic document and one Chinese document because we couldn’t match their fonts.",
      ],
    },
    {
      kind: "images",
      id: "reviewing",
      heading: "How easy is it to review a draft?",
      body: "You can compare or combine drafts, but **tracked changes sometimes split into pieces**. Some hidden comments lost their links to the page.\n\nFor everyday reviews, a list on the left pairs each comment with its passage, much like Word’s. Each reviewer gets a color, with Accept and Reject above the page.\n\nOne person said their team switched away after problems with changes and versions cost them several days of work.",
      images: [
        {
          label: "Microsoft Word",
          src: "/store-preview/guides/onlyoffice/comments-microsoft-word.webp",
          alt: "Comments from two people beside an article in Microsoft Word for Mac.",
        },
        {
          label: "ONLYOFFICE",
          src: "/store-preview/guides/onlyoffice/contract-onlyoffice.webp",
          alt: "A contract in ONLYOFFICE with two reviewers’ comments listed on the left and their edits in different colors.",
        },
      ],
      credit: [
        "Word’s picture shows a different document. The lost work is from ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=47632492",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "writing-together",
      heading: "Can two people edit the same draft at once?",
      body: "**Yes, in the browser.** We edited one Word document in two browser windows. Each saw the other’s changes, and both edits were there when we reopened it.\n\nONLYOFFICE says you can also share changes only when you save. Both modes need shared storage through its cloud, Nextcloud, Dropbox or your own server.\n\nOne user praised a year of team editing, while a 2023 update broke another team’s file-server connection.",
      images: [
        {
          label: "ONLYOFFICE Docs (browser)",
          detail: "Live co-editing",
          src: "/store-preview/guides/onlyoffice/onlyoffice-writing-together.webp?v=39e326983b",
          alt: "ONLYOFFICE Docs web editor on Linux showing a sample document edited live by two sessions, with a purple John Smith cursor after Look for the blue flag. and the local cursor after Bags provided., browser edition only",
          width: 1176,
          height: 506,
        },
      ],
      credit: [
        "The happy year is from ",
        {
          text: "one comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=42838725",
        },
        ", and the broken connection from ",
        {
          text: "another",
          href: "https://news.ycombinator.com/item?id=38460048",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "long-documents",
      heading: "Can it handle a thesis or long report?",
      body: "**Book-wide replacements and table-of-contents updates came out right in our book.** Check complex layouts when exporting to PDF, because text can still shift within pages.\n\nONLYOFFICE lists footnotes, equations, a Headings panel and plugins for Zotero and Mendeley. One person had trouble styling individual words.\n\nIf you prefer a built-in bibliography, LibreOffice Writer includes one. One person wrote a dissertation in it.",
      clip: {
        ...onlyofficeContents,
        alt: "In ONLYOFFICE, clicking headings in the sidebar jumps from the contents of a tide report to a chart near the end.",
      },
      images: [
        {
          label: "ONLYOFFICE: a paper",
          src: "/store-preview/guides/onlyoffice/paper-onlyoffice.webp",
          alt: "A short scientific paper in ONLYOFFICE with two equations.",
        },
        {
          label: "ONLYOFFICE: a report",
          src: "/store-preview/guides/onlyoffice/contents-onlyoffice.webp",
          alt: "A report in ONLYOFFICE with its headings listed on the left, a contents list and a chart.",
        },
      ],
      credit: [
        "The paper and report are samples that use public visitor counts from the National Park Service. The complaint about styles is from ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=48344413",
        },
        ". The dissertation writer described their experience in ",
        {
          text: "another comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=48342551",
        },
        ".",
      ],
    },
  ],
  questions: [
    [
      "Is ONLYOFFICE really free?",
      "**Yes, the desktop app is free and open source on Windows, Mac and Linux.** The company also sells cloud and server plans.\n\nWord for the web is free with a Microsoft account. Microsoft 365 Personal includes desktop Word for $9.99 a month or $99.99 a year.",
      "Download ONLYOFFICE",
      "https://www.onlyoffice.com/desktop.aspx",
    ],
    [
      "Do I need the cloud to use ONLYOFFICE?",
      "**No.** The desktop app opens and saves local files without an account or internet connection. Online storage (including a free cloud tier) is needed only for co-authoring, version history and mail merge.",
      "How to connect ONLYOFFICE’s cloud",
      "https://helpcenter.onlyoffice.com/desktop/connection/desktop-connect-saas.aspx",
    ],
    [
      "Will my Word macros run in ONLYOFFICE?",
      "**No, they need rewriting.** ONLYOFFICE macros use JavaScript rather than Word’s VBA. LibreOffice Writer runs some VBA macros, though many still need edits.",
      "Macros in ONLYOFFICE",
      "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/tools-and-settings/using-macros",
    ],
    [
      "Is ONLYOFFICE or LibreOffice better for Word files?",
      "**ONLYOFFICE kept the original page count more often in our PDF comparison.** Writer is stronger for local mail merge and built-in bibliography management.",
      "The outside test",
      "https://github.com/jandira-tech/neurotic_docx_bench",
    ],
    [
      "Can AI help me write in ONLYOFFICE?",
      "**Yes, if you connect an AI service or local model.** ONLYOFFICE lists summaries, translation and rewriting. We haven’t tried these tools, and online providers may charge for them.",
      "AI in the ONLYOFFICE document editor",
      "https://helpcenter.onlyoffice.com/ai/userguides/ai-in-the-document-editor",
    ],
  ],
  notes: {
    "word-files": "Both can open, edit and save .docx files.",
    print:
      "Both print windows offer a page range option. We didn’t print a copy from either app.",
    "mail-merge":
      "Word merges a list into letters or emails. ONLYOFFICE does it only for documents stored online, not for files on your computer.",
    "existing-word-macros":
      "ONLYOFFICE has its own macros, written in JavaScript. Word’s have to be rewritten.",
    citations: "ONLYOFFICE uses plugins for Zotero and Mendeley.",
    "ai-writing-help":
      "In ONLYOFFICE, you connect an AI service or set up a model on your own computer.",
    dictation:
      "Word has dictation built in. ONLYOFFICE has a plugin for it that works in the web version in Chrome, not in the desktop app.",
    "document-translation":
      "Word has a built-in document translation command. ONLYOFFICE’s free plugin translates text you select. Its help says it can also translate a whole document once you connect an AI.",
    "runs-on-linux":
      "ONLYOFFICE offers a Linux desktop app. Desktop Word runs on Windows and Mac only, and there is no Linux version from Microsoft. Word on the web is a separate edition.",
    "live-coauthoring":
      "Word offers this for files in OneDrive or SharePoint. ONLYOFFICE offers it through its own cloud, a service such as Nextcloud or your own server.",
    "spelling-and-grammar":
      "Both check spelling. Word checks grammar too. ONLYOFFICE has a free LanguageTool plugin that checks the grammar of text you select.",
    "tracked-changes":
      "Both let you accept or reject each change in a returned draft.",
    comments: "Both show who said what beside the text.",
    "compare-drafts":
      "Useful when someone edits a copy without tracking changes.",
    "multilevel-lists":
      "Both can nest numbered items, as contracts and outlines need.",
    "contents-list":
      "Both build the list from your headings and can refresh it.",
    footnotes: "Both number footnotes for you.",
    "headers-and-footers": "Both support headers and footers.",
    tables: "Both can merge and split cells.",
    pictures: "Both let you choose how text flows around a picture.",
    equations: "Both have an equation editor.",
    columns: "ONLYOFFICE puts columns on the Layout tab.",
    "find-and-replace": "ONLYOFFICE can replace a word throughout a document.",
    "offline-writing":
      "Both work without a connection. Editing together needs one.",
    "pdf-export": "Both can make a PDF for readers who won’t be editing.",
  },
  reports: [
    {
      name: "Microsoft Word",
      love: "**Writing and editing together.**",
      miss: "**Moving pictures** without disrupting the rest of the page.",
      quotes: [
        {
          text: "Word, especially co-authoring, can't be replaced.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39669554",
          emphasis: "Word, especially co-authoring, can't be replaced",
        },
        {
          text: "try moving an image in the word doc. I have been using MS word my entire life it seems, still don't know what the rules are lol.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48717420",
          emphasis: "still don't know what the rules are",
        },
      ],
    },
    {
      name: "ONLYOFFICE Document Editor",
      love: "**Keeping Word documents looking the same** when editing in both apps.",
      miss: "**Reliable change tracking** and less lag while typing. An older report describes losing several days of work.",
      quotes: [
        {
          text: 'I edit things like "my resume" in both word and onlyoffice and see no formatting differences.',
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50531462",
          emphasis: "see no formatting differences",
        },
        {
          text: "We migrated off it a couple of years ago after losing several days of work",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47632492",
          emphasis: "losing several days of work",
        },
        {
          text: "when typing there is a lag, while it is not very huge lag, but coming from using ms word, this is really noticeable and puts me off from using only office.",
          source: "ONLYOFFICE Forum, 2026",
          href: "https://community.onlyoffice.com/t/typing-latency/20633/1",
          emphasis: "coming from using ms word, this is really noticeable",
        },
      ],
    },
  ],
};
