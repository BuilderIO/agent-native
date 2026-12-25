import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typoraAlternatives: AlternativesGuide = {
  slug: "typora",
  lead: "Typora shows your Markdown as a finished page while you write. Can **MarkText** or **Zettlr** give you that same view for free and leave the rest of your file alone when you edit it?",
  overview:
    "**MarkText keeps Typora’s finished-page view.** Save a copy first, though. On Linux, changing a heading in MarkText made us lose text in a table we hadn’t touched. **Zettlr kept the text intact** and adds tools for citations and chapters. Some tables still looked like code in Zettlr.",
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
        "Typora’s guide shows how the page changes as you write. Start a line with # and a space and it becomes a heading. Click back into a bold word and the marks around it return so you can edit them.",
      good: [
        "**You can see the page as you write.** Our exhibition plan showed pictures and a checklist together on the page. Typora’s guide shows how to type straight into table cells.",
        "**You can rearrange a table without retyping it.** Typora’s table guide shows how to drag columns into a new order.",
        "**You pay once.** We used Typora’s free trial on a Mac. Typora lists a price of $14.99 before tax for one person on three devices. You can try it free for 15 days.",
      ],
      bad: [
        "**A folder of chapters stays separate.** Typora’s guide shows how to search the folder. The request to export all the chapters as one document is still open.",
        "**Connecting Zotero takes extra setup.** Typora has no built-in link. A free add-on calls for a separate plugin system and Better BibTeX in Zotero. We haven’t tried it.",
        "**Count the columns before editing a table.** In Typora’s free trial on a Mac, editing a cell and saving erased text in a row with more cells than headings. Editing the paragraph below the table left the extra text alone.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Typora is the best markdown authoring experience out there, even surpassing obsidian imho.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46564048",
        },
        {
          kind: "good",
          text: "Best $15 I have spent.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40871213",
        },
        {
          kind: "bad",
          text: "I tried Typora, Coda, etc but they felt too limited and sluggish.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=39766241",
        },
      ],
      questions: [
        {
          q: "Will my pictures still show if I leave Typora?",
          a: "A Markdown file usually points to its pictures. If Typora copied them into a folder beside your writing, move that folder too. Keep the same names and check a page with pictures in the new editor.",
          sources: [["Typora’s guide", "https://support.typora.io/Images/"]],
        },
        {
          q: "Can two people write in Typora together?",
          a: "No, not at the same time. Your documents are ordinary files, so you can keep them in a shared Dropbox or Google Drive folder and take turns.",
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
          "MarkText puts your files in tabs across the top and your folder down the side. On Linux, we could write a heading or a list and see it take shape on the page, just as in Typora.",
        good: [
          "**You can switch to the Markdown source.** Most formatting marks disappear as you type. If a table looks wrong, switch to source view before saving.",
          "**It helps you concentrate.** Focus mode fades everything but the paragraph you’re on, and Typewriter mode moves that paragraph toward the middle of the screen.",
          "**It’s free, with nothing to unlock.** There’s no trial or license to move between computers, and anyone can read or change its code.",
        ],
        bad: [
          "**It can lose table text without warning.** On Linux, MarkText 0.24.0 hid extra cells in table rows wider than their headings. Changing only the title on the formatted page and saving erased them, and Undo didn’t bring them back. Work on copies first. The cells stayed intact when we edited and saved in source view (Ctrl+E on Linux).",
          "**Check a web page before publishing it.** A page we exported on Linux linked to a picture on our own computer. Anyone opening that page elsewhere would need a copy of the picture and a link that points to it.",
          "**A Word file takes extra setup.** MarkText’s guide says to install a free tool called Pandoc and switch on its menu in settings.",
          "**Your Mac may block the first launch.** A Mac’s own command-line check rejected our download. We tested MarkText on Linux.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I switch between VS Code and MarkText. It does the job perfectly.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44097718",
          },
          {
            kind: "bad",
            text: "Mark Text is rather buggy and has frustrated me too many times with lost data to recommend it.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=29703314",
          },
        ],
        questions: [
          {
            q: "Is MarkText still being updated?",
            a: "Yes. After a gap of more than four years, MarkText resumed releasing finished versions in May 2026. Version 0.24.0 came out on December 1, 2026.",
            sources: [
              [
                "MarkText’s releases",
                "https://github.com/marktext/marktext/releases",
              ],
            ],
          },
          {
            q: "Can MarkText open my Typora folder?",
            a: "Yes. Choose File, then Open Folder, and your files appear down the side. Typora’s themes won’t come along, but MarkText has its own.",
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
          "Zettlr looks more like a workshop than a blank page. Your folders are on the left, your writing is in the middle, and your sources and outline can sit on the right. It’s built for a thesis or a book, where the hard part is keeping track of it all.",
        good: [
          "**A folder can become a book.** Zettlr’s guide says you can keep each chapter in its own file, turn the folder into a project, and save them in the order you choose as one finished document.",
          "**You can cite a book as you write.** On Linux, typing @ and part of an author’s name brought up a book from our sample library. Zettlr’s guide explains how to use a library exported from Zotero.",
          "**Word export needs no extra installation.** Zettlr’s guide says it includes Pandoc, the tool you’d have to install separately for Typora. It can also turn Word documents into Markdown.",
        ],
        bad: [
          "**A PDF laid out like a printed paper takes extra setup.** Zettlr’s guide says it makes a simple PDF on its own. For more control over the layout, you usually need a free program called LaTeX.",
          "**It takes some learning.** Citations, projects and export profiles each have their own settings. If all you want is a page to write on, that’s a lot to walk past.",
          "**A table can look unfinished.** On Linux, Zettlr showed some of our tables as plain text. Check a chapter with tables before you switch.",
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
            text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47883809",
          },
          {
            kind: "good",
            text: "All in all I think it is a really good tool for scientific note taking or as a Zettelkasten, although I'm using it less these days since I quit my PhD.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41326879",
          },
        ],
        questions: [
          {
            q: "Does Zettlr hide the Markdown the way Typora does?",
            a: "Mostly. You can choose which elements to display in finished form. Some Markdown symbols stayed visible in our files, and a picture sized with an HTML tag appeared as code. Try a chapter with pictures and tables before you switch.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/editor/appearance.html",
              ],
            ],
          },
          {
            q: "Can I use Zettlr without knowing LaTeX?",
            a: "Yes. You write in ordinary Markdown and can save to Word or a web page without it. Zettlr makes simple PDFs on its own. For a PDF laid out like a printed paper, you usually need LaTeX.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/first-time-users/exporting-files.html",
              ],
            ],
          },
          {
            q: "Will Zettlr update my Zotero references by itself?",
            a: "Yes, with a free Zotero plugin called Better BibTeX. Choose “Keep updated” when you export your library. The plugin then keeps a copy of your library up to date in a file, and Zettlr notices when that file changes. Without it, you’d export again after every new source.",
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
        "Markdown files move; themes and some table details do not come along unchanged.",
      caption:
        "On Linux, 8 of 18 public Markdown files passed in MarkText and 3 of 18 in Zettlr. Typora itself got 7 of them right.",
      columns: ["Markdown folder", "Tables", "What to expect"],
      rows: [
        {
          app: "MarkText",
          cells: [
            { status: "verified", text: "Opens the folder" },
            { status: "partial", text: "Extra cells at risk" },
            "Choose File, then Open Folder. Typora’s themes will not come along. On Linux, the formatted view hid extra table cells and erased them when we saved. They stayed intact in source view.",
          ],
        },
        {
          app: "Zettlr",
          cells: [
            { status: "verified", text: "Opens the folder" },
            { status: "partial", text: "Some tables look like code" },
            "On Linux, the text stayed intact when we changed a heading. Try a chapter with pictures and tables before you switch.",
          ],
        },
      ],
    },
    body: "**A Word file takes extra setup in MarkText:** install Pandoc and switch on its menu in settings, per MarkText’s guide. Work on copies first where tables are wide.",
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
