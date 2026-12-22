import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const stackedit: AppGuide = {
  "id": "stackedit",
  "name": "StackEdit",
  "path": "/apps/reviews/stackedit/",
  "title": "StackEdit review: is it still a good free Typora alternative in 2027?",
  "description": "StackEdit is a free Markdown editor in your browser that shows the finished page beside your text. See how it handles math, cloud storage and long documents, and why you should keep copies.",
  "edition": "Tested December 2026 · StackEdit 5.15.4 · In a browser, on a Mac",
  "choice": "A free, open-source Markdown editor in your browser",
  "reason": "StackEdit suits people who want to write a page of Markdown right now, on any computer. **There’s nothing to install and no account to make.**",
  "window": {
    "src": "/store-preview/guides/stackedit/plan-stackedit.webp",
    "width": 1920,
    "height": 1200,
    "alt": "StackEdit with Hokusai’s Great Wave and an exhibition plan, the Markdown on the left and the finished page on the right"
  },
  "slides": [
    {
      "src": "/store-preview/guides/stackedit/table-stackedit.webp",
      "alt": "StackEdit with a table of prints typed in Markdown on the left and drawn as a table on the right",
      "caption": "StackEdit shows a table twice, as you typed it and as it will look."
    },
    {
      "src": "/store-preview/guides/stackedit/export-stackedit.webp",
      "alt": "StackEdit with its import and export menu open, and red sponsor labels beside PDF and Pandoc",
      "caption": "StackEdit’s ways to save. The ones marked in red need a paid sponsorship."
    }
  ],
  "originalLead": "/store-preview/guides/typora/plan-typora.webp",
  "headline": "How does StackEdit feel next to Typora?",
  "body": "Typora gives you one page, and the Markdown symbols disappear as you type. StackEdit gives you two. **You write on the left and see the finished page on the right**, and the two scroll together. If you like seeing exactly what you typed, StackEdit makes mistakes easy to spot. If symbols distract you, Typora is calmer.",
  "result": "StackEdit opens in a browser tab, ready to type.",
  "snag": "StackEdit is no longer being developed. Its last code change was in May 2023, and people still report bugs that nobody has fixed.",
  "comparison": "Features",
  "tradeoff": "StackEdit costs nothing, runs in any browser and shows your text beside the result. You give up Typora’s tidy single page, easy tables, pasted pictures and files that live in your own folders.",
  "compatibility": {
    "heading": "Can StackEdit open my Typora files?",
    "body": "Yes, one at a time. Both apps use ordinary Markdown, and **our exhibition plan opened in StackEdit with its headings, checklist and table in place**. Pictures are the catch. StackEdit showed the ones that were on the web, but not one stored in a folder beside the file. Going back is as easy: StackEdit saves a Markdown file that Typora can open.",
    "evidence": {
      "label": "StackEdit’s import and export menu",
      "href": "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue"
    }
  },
  "method": [["We used StackEdit 5.15.4 in a browser on a Mac in December 2026. We opened an exhibition plan, a page of math and a whole novel, saved a Markdown file and a web page, and wrote with the connection cut. We didn’t link a cloud account or pay for a sponsorship. Typora 1.14.18 was open on the same plan."], ["The exhibition is a sample plan. The prints are real works by Katsushika Hokusai, from ", {"text": "The Met’s Open Access collection", "href": "https://www.metmuseum.org/art/collection/search/45434"}, "."]],
  "takeaway": "**Use StackEdit for short pieces you’ll copy or save somewhere else, such as a README, a blog post or a page of math.** Stay with Typora, or choose an app that’s still being updated, for anything long or anything you’d hate to lose.",
  "feedback": "StackEdit has no overall grade yet, because its speed hasn’t been measured. There isn’t enough feedback in any one place to grade that either. Much of what we read comes from its public list of bug reports, where people go when something breaks.",
  "original": "typora",
  "studies": {},
  "stories": [
    {
      "kind": "images",
      "id": "preview-in-stackedit",
      "heading": "Can I see the finished page while I write in StackEdit?",
      "body": "Yes, and it’s one of the things people like most about StackEdit. **The preview keeps up as you type and scrolls with your text.** It earns its space with tables: in StackEdit a button adds an empty table and you fill it in between the bars, so you’ll want to see the result. In Typora you click into the table and type.",
      "images": [
        {
          "label": "StackEdit, the text and the result",
          "src": "/store-preview/guides/stackedit/table-stackedit.webp",
          "alt": "StackEdit with a table of prints typed in Markdown on the left and drawn as a table on the right"
        },
        {
          "label": "Typora, the same table",
          "src": "/store-preview/guides/stackedit/table-typora.webp",
          "alt": "Typora with the same table of prints and no symbols showing"
        }
      ],
      "credit": [
        {
          "text": "Prints by Katsushika Hokusai, The Metropolitan Museum of Art",
          "href": "https://www.metmuseum.org/art/collection/search/45434"
        }
      ]
    },
    {
      "kind": "images",
      "id": "math-in-stackedit",
      "heading": "Can StackEdit show math equations?",
      "body": "Yes, and it’s free. **Type a formula in LaTeX, the usual way to write math on a computer, and StackEdit draws it beside your text.** Our square root and fraction came out right. If you write a lot of math, know that a shortcut you define works only inside that one formula. Some people report trouble with diagrams, too. Typora does math too, right where you type it.",
      "images": [
        {
          "label": "StackEdit, a formula and a table",
          "src": "/store-preview/guides/stackedit/math-stackedit.webp",
          "alt": "StackEdit with a formula for the speed of a wave typed on the left and drawn on the right"
        }
      ],
      "credit": [
        {
          "text": "How shortcuts in formulas work",
          "href": "https://github.com/benweet/stackedit/issues/1371"
        },
        {
          "text": "A diagram drawn wrong",
          "href": "https://github.com/benweet/stackedit/issues/1902"
        }
      ]
    },
    {
      "kind": "images",
      "id": "sync-in-stackedit",
      "heading": "Does StackEdit sync with Google Drive or Dropbox?",
      "body": "It offers both, plus GitHub and GitLab. **But since late 2024, many people say Google blocks StackEdit from their Drive.** One person’s way round it is to tick Restrict access when you add the account, which limits StackEdit to files you open or create with it. Linking an account doesn’t copy everything: you choose Save on for each document. Signing in with Google is meant to sync them all, to a hidden folder in your Drive. You can also set up a separate workspace that’s meant to sync everything in it to GitHub or GitLab. There’s a Google Drive one too, but it asks for full access to your Drive, and one person who tried it in December 2025 was blocked. Until you sync a document or save a copy, it exists only in the browser you wrote it in. People are split on how well syncing works. One keeps game notes in step with GitHub. Others say syncing jumbled their text, one as recently as February 2026. We didn’t link an account, so we can’t say how it behaves today.",
      "images": [
        {
          "label": "StackEdit’s storage choices",
          "src": "/store-preview/guides/stackedit/sync-stackedit.webp",
          "alt": "StackEdit with its Synchronize menu open, offering Dropbox, GitHub, GitLab and Google Drive"
        }
      ],
      "credit": [
        {
          "text": "Notes kept in step with GitHub",
          "href": "https://news.ycombinator.com/item?id=26508961"
        },
        {
          "text": "People blocked by Google",
          "href": "https://github.com/benweet/stackedit/issues/1860"
        },
        {
          "text": "A document ruined, February 2026",
          "href": "https://github.com/benweet/stackedit/issues/1876"
        }
      ]
    },
    {
      "kind": "images",
      "id": "keeping-notes-safe-in-stackedit",
      "heading": "Will my notes be safe in StackEdit?",
      "body": "Not without a copy somewhere else. This is where StackEdit struggles. We gave it a whole novel, and **it kept about the first fifth and dropped the rest without a warning**. The limit is 250,000 characters, or roughly 44,000 words. Someone lost work to that limit in 2019. In 2025, another person found almost all their notes gone and couldn’t get them back. Short notes did survive closing the connection and reloading in our test. Still, save a Markdown file of anything that matters.",
      "images": [
        {
          "label": "StackEdit, where the novel stops",
          "src": "/store-preview/guides/stackedit/cutoff-stackedit.webp",
          "alt": "StackEdit with Moby-Dick ending in the middle of a sentence, and 250001 bytes in the bar below"
        }
      ],
      "credit": [
        "Text from Moby-Dick by Herman Melville, public domain",
        {
          "text": "The limit in StackEdit’s code",
          "href": "https://github.com/benweet/stackedit/blob/master/src/data/constants.js"
        },
        {
          "text": "Work lost to the limit",
          "href": "https://github.com/benweet/stackedit/issues/1453"
        },
        {
          "text": "The report about lost notes",
          "href": "https://github.com/benweet/stackedit/issues/1879"
        }
      ]
    }
  ],
  "questions": [
    [
      "Is StackEdit free?",
      "Yes, and it’s open source. Saving a PDF or a Word document straight from StackEdit takes a sponsorship, $5 for three months or $15 a year, and a Google sign-in. Saving Markdown or a web page is free.",
      "StackEdit on GitHub",
      "https://github.com/benweet/stackedit"
    ],
    [
      "Is StackEdit still being updated?",
      "No. Its last code change was in May 2023. The site still works, but don’t count on bugs being fixed.",
      "StackEdit’s code changes",
      "https://github.com/benweet/stackedit/commits/master"
    ],
    [
      "Where does StackEdit keep my documents?",
      "In the browser you wrote them in. Linking Dropbox or GitHub doesn’t copy them all: you choose Save on for each document. Signing in with Google is meant to sync them all. Clear that browser’s data, and anything you haven’t saved elsewhere goes too.",
      "StackEdit’s own welcome page",
      "https://github.com/benweet/stackedit/blob/master/src/data/welcomeFile.md"
    ],
    [
      "Does StackEdit work offline?",
      "Yes, once you’ve opened it in that browser. We cut the connection, reloaded the page and kept writing, and our text was still there afterwards.",
      "StackEdit’s website",
      "https://stackedit.io/"
    ],
    [
      "What’s different about StackEdit in the Agent-Native Store?",
      "You can add two mods to it: one pastes spreadsheet cells as a table, and one finds heading links that lead nowhere.",
      "StackEdit in our Store",
      "https://www.agent-native.com/apps/store/stackedit/"
    ]
  ],
  "grid": {
    "apps": [
      "Typora",
      "StackEdit"
    ],
    "rows": [
      {
        "id": "open-source",
        "name": "Open source",
        "values": [
          "missing",
          "verified"
        ],
        "sources": [
          "https://store.typora.io/",
          "https://github.com/benweet/stackedit"
        ]
      },
      {
        "id": "no-install",
        "name": "Opens in a browser, with nothing to install",
        "values": [
          "missing",
          "verified"
        ],
        "sources": [
          "https://store.typora.io/",
          "https://stackedit.io/"
        ],
        "tested": [
          1
        ]
      },
      {
        "id": "beside",
        "name": "See your text and the finished page side by side",
        "values": [
          "missing",
          "verified"
        ],
        "sources": [
          "https://typora.io/",
          "https://stackedit.io/"
        ],
        "note": "Typora shows one page, which is why some people prefer it.",
        "tested": [
          0,
          1
        ]
      },
      {
        "id": "format-in-place",
        "name": "Symbols disappear as you type",
        "values": [
          "verified",
          "partial"
        ],
        "sources": [
          "https://typora.io/",
          "https://stackedit.io/"
        ],
        "note": "StackEdit makes headings big and words bold while you type, but the symbols stay.",
        "tested": [
          0,
          1
        ]
      },
      {
        "id": "export-pdf",
        "name": "Save as a PDF",
        "values": [
          "verified",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue"
        ],
        "note": "StackEdit asks for a sponsorship first, $5 for three months or $15 a year. We didn’t buy one."
      },
      {
        "id": "tables",
        "name": "Edit tables without typing symbols",
        "values": [
          "verified",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/Table-Editing/",
          "https://stackedit.io/"
        ],
        "note": "StackEdit has a button that adds an empty table. After that, you type between the bars.",
        "tested": [
          1
        ]
      },
      {
        "id": "paste-images",
        "name": "Paste a picture straight in",
        "values": [
          "verified",
          "missing"
        ],
        "sources": [
          "https://support.typora.io/Images/",
          "https://github.com/benweet/stackedit/issues/1852"
        ],
        "note": "StackEdit asks for the picture’s web address, or for a Google Photos account, which someone says Google blocks too."
      },
      {
        "id": "plain-files",
        "name": "Keeps ordinary files in your own folders",
        "values": [
          "verified",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/File-Management/",
          "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue"
        ],
        "note": "StackEdit keeps documents inside your browser. You can save each one as an ordinary file.",
        "tested": [
          0,
          1
        ]
      },
      {
        "id": "search-folder",
        "name": "Search all your documents",
        "values": [
          "verified",
          "missing"
        ],
        "sources": [
          "https://support.typora.io/Search/",
          "https://github.com/benweet/stackedit/issues/1347"
        ],
        "note": "People have asked StackEdit for this since 2014."
      },
      {
        "id": "long",
        "name": "Holds a whole novel in one document",
        "values": [
          "unknown",
          "missing"
        ],
        "sources": [
          "https://support.typora.io/",
          "https://github.com/benweet/stackedit/blob/master/src/data/constants.js"
        ],
        "note": "StackEdit cuts a document off after 250,000 characters. We haven’t tried the novel in Typora.",
        "tested": [
          1
        ]
      },
      {
        "id": "phone",
        "name": "Works on a phone or tablet",
        "values": [
          "missing",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/Sync/",
          "https://github.com/benweet/stackedit/issues/1903"
        ],
        "note": "StackEdit opens in a phone’s browser, but people report typing trouble on Android and a hidden sync button on an iPhone."
      },
      {
        "id": "share",
        "name": "Work on a document with someone else",
        "values": [
          "missing",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/Sync/",
          "https://stackedit.io/"
        ],
        "note": "In StackEdit, two people can share documents and leave comments once they link cloud storage. It isn’t live, and many people say Google blocks the Drive link."
      },
      {
        "id": "themes",
        "name": "Change how it looks",
        "values": [
          "verified",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/About-Themes/",
          "https://github.com/benweet/stackedit/blob/master/src/data/defaults/defaultSettings.yml"
        ],
        "note": "StackEdit has a light and a dark look, and you can change how saved web pages look."
      },
      {
        "id": "cloud",
        "name": "Connects to your cloud storage",
        "values": [
          "partial",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/Sync/",
          "https://stackedit.io/"
        ],
        "note": "Typora has no syncing of its own, but you can keep its files in a synced folder. StackEdit offers Google Drive, Dropbox, GitHub and GitLab, but since late 2024, many people say Google blocks StackEdit from their Drive. We haven’t linked an account."
      },
      {
        "id": "export-word",
        "name": "Save as a Word document",
        "values": [
          "partial",
          "partial"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue"
        ],
        "note": "Typora needs a free helper called Pandoc. StackEdit asks for a sponsorship, $5 for three months or $15 a year."
      },
      {
        "id": "math",
        "name": "Math formulas",
        "values": [
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Math/",
          "https://stackedit.io/"
        ],
        "tested": [
          1
        ]
      },
      {
        "id": "footnotes",
        "name": "Footnotes",
        "values": [
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Markdown-Reference/",
          "https://github.com/benweet/stackedit/blob/master/package.json"
        ],
        "tested": [
          1
        ]
      },
      {
        "id": "diagrams",
        "name": "Diagrams from text",
        "values": [
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Draw-Diagrams-With-Markdown/",
          "https://stackedit.io/"
        ],
        "note": "Some people say StackEdit draws certain diagrams wrong, or not at all."
      },
      {
        "id": "outline",
        "name": "See an outline of the page",
        "values": [
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Outline/",
          "https://github.com/benweet/stackedit/blob/master/src/components/Toc.vue"
        ]
      },
      {
        "id": "web-page",
        "name": "Save as a web page",
        "values": [
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue"
        ],
        "tested": [
          1
        ]
      }
    ]
  },
  "reports": [
    {
      "name": "StackEdit",
      "love": "**People like seeing the finished page beside their text in StackEdit**, and how simple it is to start. Several use it for math, or to keep notes in step with Google Drive or GitHub.",
      "miss": "**Trouble with cloud storage and signing in is the most common complaint about StackEdit** in the bug reports we read. Typing glitches, and gaps in math and diagrams, come next. Some say syncing scrambled their text or files went missing.",
      "quotes": [
        {
          "text": "StackEdit has fully taken over all of my Markdown note writing. It's a fabulous free little PWA that keeps things simple and gets the job done.",
          "source": "Hacker News, 2022",
          "href": "https://news.ycombinator.com/item?id=32798041"
        },
        {
          "text": "browser based, easy to use, and easy to sync with git repos.",
          "source": "Hacker News, 2021",
          "href": "https://news.ycombinator.com/item?id=26508961"
        },
        {
          "text": "stopped using it because of bugs when trying to edit on mobile. And it basically abandoned for the last 2 years",
          "source": "Hacker News, 2021",
          "href": "https://news.ycombinator.com/item?id=28735659"
        },
        {
          "text": "new text I write is always spliced into incoherent places.",
          "source": "GitHub, 2025",
          "href": "https://github.com/benweet/stackedit/issues/1882"
        }
      ]
    }
  ]
};
