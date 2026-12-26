import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typoraAlternatives: AlternativesGuide = {
  slug: "typora",
  lead: "Typora shows your Markdown as a finished page while you write. Can MarkText or Zettlr give you that same view for free and **leave the rest of your file alone when you edit it**?",
  overview:
    "MarkText keeps Typora’s finished-page view. On Linux, changing a heading in MarkText lost text in a table that had not been touched.\n\nZettlr kept the text intact and adds tools for citations and chapters. Some tables still looked like code in Zettlr.",
  original: {
    intro:
      "Typora is a paid Markdown editor where your writing takes its finished shape as you type.",
    slides: [
      {
        src: "/store-preview/guides/typora/plan-typora.webp",
        alt: "Typora with an exhibition plan titled Thirty-six Views of Mount Fuji, Hokusai’s Great Wave and a checklist",
      },
      {
        src: "/store-preview/guides/typora/table-typora.webp",
        alt: "Typora with a table of eight Hokusai prints, their sizes, rooms and status",
      },
      {
        src: "/store-preview/guides/typora/label-typora.webp",
        alt: "Typora with Hokusai’s Red Fuji above its wall label and a numbered list of rooms",
      },
      {
        src: "/store-preview/guides/typora/official-typora.webp",
        alt: "Typora with matching files in the sidebar and the search word highlighted in the open document",
        source: "https://typora.io/presskit.zip",
      },
    ],
    review: {
      intro:
        "**Typora is still the most polished single-page Markdown editor here for $14.99 once**, though it leaves out multi-chapter book export and built-in citations.",
      good: [
        "**You can see the page as you write.** Pictures, checklists and formatted text sit together on one clean page, and Typora’s guide shows how to type straight into table cells.",
        "**You can rearrange a table without retyping it.** Typora’s table guide shows how to drag columns into a new order.",
        "**You pay once.** Typora lists a price of $14.99 before tax for one person on three devices, with a 15-day free trial.",
      ],
      bad: [
        "**A folder of chapters stays separate.** Typora’s guide shows how to search the folder. The request to export all the chapters as one document is still open.",
        "**Connecting Zotero takes extra setup.** Typora has no built-in link. A free add-on calls for a separate plugin system and Better BibTeX in Zotero. We haven’t tried it.",
        "**Count the columns before editing a table.** In Typora’s free trial on a Mac, editing a cell and saving erased text in a row with more cells than headings. Editing the paragraph below the table left the extra text alone.",
        "**Replace All can miss some matches.** In a document with 5,149 matches, Typora’s Replace All left 118 unchanged until run a second time. Zettlr changed them all in one go.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "best markdown authoring experience out there",
          text: "Typora is the best markdown authoring experience out there, even surpassing obsidian imho.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46564048",
        },
        {
          kind: "good",
          emphasis: "Best $15 I have spent",
          text: "Best $15 I have spent.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40871213",
        },
        {
          kind: "bad",
          emphasis: "they felt too limited and sluggish",
          text: "I tried Typora, Coda, etc but they felt too limited and sluggish.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=39766241",
        },
      ],
      questions: [
        {
          q: "Will your pictures still show if you leave Typora?",
          a: "**Ordinary Markdown image links will, as long as you bring their folder along.** If Typora copied pictures into a folder beside your writing, move that folder too with the same names. Pictures sized with HTML tags can show as code in Zettlr, so check any pages that use them.",
          sources: [["Typora’s guide", "https://support.typora.io/Images/"]],
        },
        {
          q: "Can you collaborate in Typora?",
          a: "**Not at the same time.** Your documents are ordinary files, so you can keep them in a shared Dropbox or Google Drive folder and take turns.",
          sources: [["Typora’s guide", "https://support.typora.io/Sync/"]],
        },
      ],
    },
  },
  apps: {
    marktext: {
      intro:
        "MarkText is a free Markdown editor that, like Typora, formats your writing in place.",
      slides: [
        {
          src: "/store-preview/guides/typora/table-marktext.webp",
          alt: "MarkText in a dark theme with a heading, a table, a block of code and a formula on one page",
          source: "https://github.com/marktext/marktext",
        },
        {
          src: "/store-preview/guides/marktext/restored-marktext.webp",
          alt: "MarkText in a dark theme with files and section headings beside a draft about tides",
          width: 1920,
          height: 1200,
        },
      ],
      review: {
        intro:
          "**MarkText comes closest to Typora’s live-formatted page for free**, but a table-saving bug on Linux and a possible Mac launch block mean you should work on copies first.",
        good: [
          "**You can switch to the Markdown source.** Most formatting marks disappear as you type. If a table looks wrong, switch to source view before saving.",
          "**It helps you concentrate.** Focus mode fades everything but the paragraph you’re on, and Typewriter mode moves that paragraph toward the middle of the screen.",
          "**It’s free, with nothing to unlock.** There’s no trial or license to move between computers, and anyone can read or change its code.",
        ],
        bad: [
          "**It can lose table text without warning.** Saving after a title change can erase extra cells in rows wider than their headings for good, and Undo doesn’t bring them back, so work on copies first; editing in source view (Ctrl+E) first kept the text.",
          "**Check a web page before publishing it.** An exported page can link to a picture that exists only on your own computer, so anyone opening it elsewhere would miss the picture.",
          "**A Word file takes extra setup.** MarkText’s guide says to install a free tool called Pandoc and switch on its menu in settings.",
          "**Your Mac may block MarkText at first.** A Mac’s command-line check rejected the MarkText download, so we tested MarkText on Linux.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "It does the job perfectly",
            text: "I switch between VS Code and MarkText. It does the job perfectly.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44097718",
          },
          {
            kind: "bad",
            emphasis: "frustrated me too many times with lost data",
            text: "Mark Text is rather buggy and has frustrated me too many times with lost data to recommend it.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=29703314",
          },
        ],
        questions: [
          {
            q: "Is MarkText actively maintained again?",
            a: "**Yes, after a long pause.** Releases resumed in May 2026 after a gap of more than four years, most recently in December 2026.",
            sources: [
              [
                "MarkText’s releases",
                "https://github.com/marktext/marktext/releases",
              ],
            ],
          },
          {
            q: "How easy is it to move a Typora folder into MarkText?",
            a: "**Simple for files, though Typora’s themes stay behind.** Choose File, then Open Folder to see your files down the side, and pick from MarkText’s own themes instead.",
            sources: [
              ["MarkText’s guide", "https://marktext.me/docs/basics"],
              [
                "MarkText’s guide",
                "https://marktext.me/docs/key-bindings-macos",
              ],
              ["MarkText’s guide", "https://marktext.me/docs/themes"],
            ],
          },
        ],
      },
    },
    zettlr: {
      intro:
        "Zettlr is a free Markdown editor for people who write with sources, footnotes and deadlines.",
      slides: [
        {
          src: "/store-preview/guides/typora/intro-zettlr.webp",
          alt: "Zettlr with four chapters on the left, Hokusai’s Great Wave in the first one, and a table of contents on the right",
        },
        {
          src: "/store-preview/guides/typora/search-zettlr.webp",
          alt: "Zettlr with six matches for “mountain” across four files, beside an open chapter",
        },
        {
          src: "/store-preview/guides/typora/export-zettlr.webp",
          alt: "Zettlr with its export menu open over a chapter, set to HTML",
        },
      ],
      review: {
        intro:
          "Zettlr is **the stronger choice for theses, books and cited work**, though it takes more setup and leaves some Markdown symbols and tables looking like plain text.",
        good: [
          "**A folder can become a book.** Zettlr’s guide says you can keep each chapter in its own file, turn the folder into a project, and save them in the order you choose as one finished document.",
          "**You can cite a source as you write.** Typing @ and part of a name brings up matching entries from a library you connect from Zotero, as its guide explains.",
          "**Word export needs no extra installation.** Zettlr’s guide says it includes Pandoc, the tool you’d have to install separately for Typora. It can also turn Word documents into Markdown.",
        ],
        bad: [
          "**A PDF laid out like a printed paper takes extra setup.** Zettlr’s guide says it makes a simple PDF on its own. For more control over the layout, you usually need a free program called LaTeX.",
          "**It takes some learning.** Citations, projects and export profiles each have their own settings. If all you want is a page to write on, that’s a lot to walk past.",
          "**A table can look unfinished.** Some tables showed as plain text on Linux.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I am not the primary intended audience, but I wrote my last sci-fi novel (The Grandmaster's Gamble) entirely using Zettlr and pandoc.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41326193",
          },
          {
            kind: "bad",
            emphasis: "always crashing when markdown changes behind the scenes",
            text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47883809",
          },
          {
            kind: "good",
            emphasis: "really good tool for scientific note taking",
            text: "All in all I think it is a really good tool for scientific note taking or as a Zettelkasten, although I'm using it less these days since I quit my PhD.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41326879",
          },
        ],
        questions: [
          {
            q: "How close is Zettlr’s view to Typora’s?",
            a: "**Not as seamless.** You can choose which elements display in finished form, but some symbols stay visible and a picture sized with an HTML tag appears as code.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/editor/appearance.html",
              ],
            ],
          },
          {
            q: "Do you need LaTeX to export from Zettlr?",
            a: "**Only for print-style PDFs.** You write in ordinary Markdown and can save to Word, a web page or a simple PDF on its own. For a PDF laid out like a printed paper, you usually need LaTeX.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/first-time-users/exporting-files.html",
              ],
            ],
          },
          {
            q: "How well does Zettlr stay in sync with Zotero?",
            a: "**Well, once you add Better BibTeX.** Choose “Keep updated” when exporting your Zotero library with that free plugin, and Zettlr notices when the file changes. Without it, you’d export again after every new source.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/guides/reference-manager-integration.html",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I open my Typora folder in MarkText or Zettlr?",
    table: {
      takeaway:
        "Markdown files move; **themes and some table details do not come along unchanged**.",
      caption:
        "On Linux, 8 of 18 public Markdown files passed in MarkText and 3 of 18 in Zettlr. Typora itself got 7 of them right.",
      columns: ["Markdown folder", "Tables", "What to expect"],
      rows: [
        {
          app: "MarkText",
          cells: [
            { status: "verified", text: "Opens the folder" },
            { status: "partial", text: "Extra cells at risk" },
            "Choose File, then Open Folder. Typora’s themes won’t come along. On Linux, formatted view hid extra table cells and **erased them on save; source view kept them intact**.",
          ],
        },
        {
          app: "Zettlr",
          cells: [
            { status: "verified", text: "Opens the folder" },
            { status: "partial", text: "Some tables look like code" },
            "On Linux, changing a heading left the rest of the file intact. **Try a chapter with pictures and tables before you switch**.",
          ],
        },
      ],
    },
    body: "A Word file takes extra setup in MarkText: install Pandoc and switch on its menu in settings, per MarkText’s guide. **Work on copies first where tables are wide.**",
    evidence: {
      label: "MarkText’s guide",
      href: "https://marktext.me/docs/basics",
    },
  },
  outside: [
    {
      id: "marktext",
      name: "MarkText",
      icon: "marktext.png",
      href: "https://marktext.me",
      action: "Visit MarkText",
    },
    {
      id: "zettlr",
      name: "Zettlr",
      icon: "zettlr.png",
      href: "https://www.zettlr.com",
      action: "Visit Zettlr",
    },
  ],
};
