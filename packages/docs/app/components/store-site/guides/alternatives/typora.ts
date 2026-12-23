import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typoraAlternatives: AlternativesGuide = {
  slug: "typora",
  lead: "Typora made writing in Markdown feel like writing on a page. You type, the symbols melt away, and what’s left is your text. It costs $14.99 once, which is hard to resent. The better reasons to look around are open source and tools for longer work.",
  overview:
    "MarkText is the free app that shares Typora’s idea. Zettlr goes further, with citations, reference managers and whole projects for people writing papers and books. **If you only want a calm page to write on, Typora is still the one to beat.**",
  original: {
    intro:
      "Typora is a paid Markdown editor where your writing takes its finished shape as you type.",
    slides: [
      {
        src: "/store-preview/guides/typora/plan-typora.webp",
        alt: "Typora with an exhibition plan titled Thirty-six Views of Mount Fuji, Hokusai’s Great Wave and a checklist",
        caption: "Typora, an exhibition plan with a picture and a checklist.",
      },
      {
        src: "/store-preview/guides/typora/table-typora.webp",
        alt: "Typora with a table of eight Hokusai prints, their sizes, rooms and status",
        caption: "Typora, a table of prints.",
      },
      {
        src: "/store-preview/guides/typora/label-typora.webp",
        alt: "Typora with Hokusai’s Red Fuji above its wall label and a numbered list of rooms",
        caption: "Typora, a wall label under Red Fuji.",
      },
      {
        src: "/store-preview/guides/typora/official-typora.webp",
        alt: "Typora with matching files in the sidebar and the search word highlighted in the open document",
        caption:
          "Typora, searching a folder of notes. This is the maker’s own picture.",
        source: "https://typora.io/presskit.zip",
      },
    ],
    review: {
      intro:
        "Typora is one clean page. Type # and a space, and your line becomes a heading. Click back into it and the # reappears so you can change it. There’s no second pane showing a preview, because the page you’re typing on is the preview.",
      good: [
        "**It stays out of your way.** People keep coming back to how little is on the screen. One calls it their default when they just want to write some notes “without having any bloat.”",
        "**Tables and math don’t break the spell.** Drag to resize a table, or type a formula and see it set like a textbook. One graduate student said it had replaced LaTeX for assignments.",
        "**You pay once.** It’s $14.99 before tax, for three devices, with 15 days to try it first. One person says a subscription was probably the main reason they left Bear for Typora.",
      ],
      bad: [
        "**It’s an editor, not a notebook.** You get a list of folders and a search box. If you want help organizing hundreds of notes, people say it falls short.",
        "**References are left to you.** There’s no built-in link to Zotero, so a paper full of citations is awkward to write here.",
        "**Some editing tools are missing.** One person who keeps coming back to Typora misses using several cursors at once and selecting a column of text.",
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
          a: "It depends on where they’re stored. A Markdown file only points to its pictures. If Typora has been copying them into a folder beside your writing, move that folder too and they’ll show up.",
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
          caption:
            "MarkText, with a table and code in place. This is the maker’s own picture.",
          source: "https://github.com/marktext/marktext",
        },
        {
          src: "/store-preview/guides/typora/outline-marktext.webp",
          alt: "MarkText in a light theme with headings, code and a quote, and an outline of the page on the left",
          caption:
            "MarkText, with an outline of the page beside it. This is the maker’s own picture.",
          source: "https://github.com/marktext/marktext",
        },
      ],
      review: {
        intro:
          "MarkText looks like Typora’s free cousin: a white page, your words, and formatting that appears as you type. Files open in tabs across the top, with your folder down the side. We’ve used it on Linux but not on a Mac, so much of this comes from its maker’s guide and the people who use it.",
        good: [
          "**You keep the part you like about Typora.** The # and * marks fade once you’ve typed them, and you can switch to the plain source when you need it.",
          "**It helps you concentrate.** Focus mode fades everything but the line you’re on. Typewriter mode keeps that line in the middle of the screen.",
          "**It’s free, with nothing to unlock.** There’s no trial or license to move between computers, and anyone can read or change its code.",
        ],
        bad: [
          "**It deleted table text from two of our 20 files, with no warning.** We tested version 0.24.0 on Linux. When a table row has more cells than the header row, MarkText doesn’t show the extra cells on the formatted page. Once you edit anything there and save, their text is gone from the file. To avoid it, switch to source view (Ctrl+E), make your change there and save. In our test that changed nothing else in either file.",
          "**Try your longest file first.** In early 2025, someone writing 50,000-word tutorials said it lost their place and took “worryingly long” to undo. Version 0.24.0 includes fixes for large documents, but we haven’t tested them.",
          "**You can’t hand someone a Word file.** It saves to PDF and web pages, and that’s all. If an editor or teacher wants Word, you’ll need another app.",
          "**A Mac may stop you at the door.** Apple hasn’t checked the app, so your Mac may refuse to open it the first time. MarkText’s release notes give a Terminal command that allows it.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I switched to MarkText for now, which seems like a worthy FOSS alternative",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/pabischoff.bsky.social/post/3mgcvaq7iic2o",
          },
          {
            kind: "good",
            text: "MarkText can help with cleaning up markdown, it's a good editor.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/ninohardt.bsky.social/post/3lh2z7qzoj22y",
          },
          {
            kind: "bad",
            text: "Unfortunately, MarkText can't deal with properly long documents (I write long-form 50k+ word tutorials), and gets confused, skipping to the top of the document instead of start of the line, and undo/redo takes worryingly long.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/therealpomax.bsky.social/post/3lidoqrghdc2g",
          },
          {
            kind: "bad",
            text: "…it refuses to save any file location properly I tell it to for images…",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/outrun2019.neocities.org/post/3mjhnhkcss22a",
          },
        ],
        questions: [
          {
            q: "Is MarkText still being updated?",
            a: "Yes. It went more than four years without a release, from March 2022 to May 2026. Updates have come often since, and version 0.24.0 arrived on December 1, 2026.",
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
          caption:
            "Zettlr, a chapter with its files on the left and its headings on the right.",
        },
        {
          src: "/store-preview/guides/typora/search-zettlr.webp",
          alt: "Zettlr with six matches for “mountain” across four files, beside an open chapter",
          caption: "Zettlr, one search across four chapters.",
        },
        {
          src: "/store-preview/guides/typora/export-zettlr.webp",
          alt: "Zettlr with its export menu open over a chapter, set to HTML",
          caption: "Zettlr, the export menu.",
        },
      ],
      review: {
        intro:
          "Zettlr looks more like a workshop than a blank page. Your folders are on the left, your writing is in the middle, and your sources and outline can sit on the right. It’s built for a thesis or a book, where the hard part is keeping track of it all.",
        good: [
          "**A folder can become a book.** Keep each chapter in its own file, turn the folder into a project, and Zettlr joins them in the order you choose, as one finished document.",
          "**Your sources come with you.** Point it at a file from Zotero or another reference manager. Zettlr then suggests citations as you type and builds the list of references.",
          "**Word files need nothing extra.** Typora asks you to install a helper called Pandoc for that. Zettlr has it inside, and it can turn Word documents into Markdown too.",
        ],
        bad: [
          "**The first PDF is a chore.** You have to install a separate typesetting program first, usually LaTeX. Until you do, you’ll get an error instead of a PDF.",
          "**It takes some learning.** Citations, projects and export profiles each have their own settings. If all you want is a page to write on, that’s a lot to walk past.",
          "**It can trip over files that change behind its back.** One fan says it crashes when another program edits a file that’s open. That matters if you sync the same folder or edit it elsewhere.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I am not the primary intended audience, but I wrote my last sci-fi novel (The Grandmaster's Gamble) entirely using Zettlr and pandoc.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41326193",
          },
          {
            kind: "good",
            text: "Zettlr is an open-source writing tool that I've used for years. It's great.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/noaharroyo.bsky.social/post/3m2xybcmags2l",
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
          {
            kind: "bad",
            text: "Zettlr was good for me on the old laptop but malfunctioned in my main PC somehow…",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/pseudomon.bsky.social/post/3mzg4yhx3ks2p",
          },
        ],
        questions: [
          {
            q: "Does Zettlr hide the Markdown the way Typora does?",
            a: "Yes, mostly. Links, pictures and formulas appear in finished form, and you choose which ones in settings. Some marks stay, such as the # in front of a heading.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/editor/appearance.html",
              ],
            ],
          },
          {
            q: "Can I use Zettlr without knowing LaTeX?",
            a: "Yes. You write in ordinary Markdown and can save to Word or a web page without it. LaTeX only comes up for PDFs, and even then you install it and let Zettlr do the rest.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/export/pdf-engine.html",
              ],
            ],
          },
          {
            q: "Will Zettlr update my Zotero references by itself?",
            a: "Yes, with a free Zotero plugin called Better BibTeX. It keeps a copy of your library up to date in a file, and Zettlr notices when that file changes. Without it, you’d export again after every new source.",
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
