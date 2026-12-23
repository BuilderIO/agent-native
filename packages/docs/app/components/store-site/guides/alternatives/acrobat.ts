import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobatAlternatives: AlternativesGuide = {
  slug: "acrobat",
  lead: "You probably need Acrobat for a few minutes at a time: sign this, combine those, black out an address. It’s a lot of subscription for a little work. PdfCraft offers to do the same jobs for nothing, so what do you give up when you cancel?",
  overview:
    "Acrobat Pro and PdfCraft put the document in the middle, with tools on the left and bookmarks on the right. **Open Organize pages in either app and you’ll see the pages laid out as small pictures you can turn or delete.** PdfCraft works on your computer without asking you to sign in.",
  original: {
    intro:
      "Acrobat comes from the company that invented the PDF, and it’s still the one to beat when a file is old, odd or official.",
    slides: [
      {
        src: "/store-preview/guides/acrobat/document-acrobat.webp",
        alt: "Two pages about Naples at night from NASA’s Earth at Night in Acrobat Pro for Mac, with bookmarks on the right.",
        caption:
          "Acrobat Pro puts the page in the middle, with a short tool strip on the left and bookmarks on the right.",
      },
      {
        src: "/store-preview/guides/acrobat/cover-acrobat.webp",
        alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
        caption:
          "Acrobat Pro opens NASA’s 200-page book with its bookmarks ready to use.",
      },
      {
        src: "/store-preview/guides/acrobat/edit-acrobat.webp",
        alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
        caption:
          "Acrobat Pro draws a box around text you can change, including labels on top of a photo.",
      },
      {
        src: "/store-preview/guides/acrobat/organize-acrobat.webp",
        alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
        caption:
          "Acrobat Pro’s Organize pages lets you insert, replace, split, turn or delete pages.",
      },
    ],
    review: {
      intro:
        "Acrobat puts your page in the middle and a small strip of tools beside it. It can feel like a big program for a small job. Then a form refuses to open anywhere else, and you’re glad to have it.",
      good: [
        "**It opens what other apps won’t.** One person tried three PDF viewers on a stubborn form, then ran Windows in a virtual machine just to use Acrobat, because no other app they tried would fill it in.",
        "**It’s careful with scans.** Adobe’s documentation says Acrobat reads many languages and points out the words it wasn’t sure of, so you can check those first.",
        "**It can do one job to a whole stack of files.** Adobe’s documentation says Pro can save a set of steps, then run them on as many PDFs as you like.",
      ],
      bad: [
        "**It keeps trying to sell you something.** Pop-ups, extra services and an AI assistant are what people complain about most. One iPhone or iPad user says the offers got worse after they paid, so they cancelled and went back to the free Reader.",
        "**Leaving early costs money.** The advertised $19.99 a month is a yearly contract, so stopping after one busy month can still cost you.",
        "**Small jobs can be fiddly.** After pop-ups, people who use it on a computer complain most about slowness, price and a confusing layout. One finds blacking out text fiddly and easy to get wrong.",
      ],
      quotes: [
        {
          kind: "good",
          text: "…I also depend on a paid subscription to Adobe Acrobat to do things with PDFs that free tools can't match or can't do well",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26753802",
        },
        {
          kind: "good",
          text: "Acrobat is much better at OCR of scanned documents than it used to be…",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/ianhecht.com/post/3lcnlczk2hc2w",
        },
        {
          kind: "bad",
          text: "It's way more fiddly and easy to screw up than one would expect.",
          source: "Hacker News, 2025, on redaction",
          url: "https://news.ycombinator.com/item?id=46379465",
        },
        {
          kind: "bad",
          text: "I mainly use simple PDFs, but Acrobat is indeed frustratingly slow just starting up without even rendering anything.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50737507",
        },
        {
          kind: "bad",
          text: '…the minute you open a PDF it starts with a compulsory "AI assistant" popup, whether you like it or not',
          source: "Hacker News, 2026, on the free Acrobat Reader",
          url: "https://news.ycombinator.com/item?id=50070142",
        },
      ],
      link: ["Visit Adobe Acrobat", "https://www.adobe.com/acrobat.html"],
      questions: [
        {
          q: "Is it hard to cancel Acrobat?",
          a: "**It depends on your plan and when you leave.** On the yearly plan you pay monthly, you can leave without a fee in the first 14 days. After that you can owe up to half of what’s left of the year.",
          sources: [
            [
              "Adobe’s Acrobat plans",
              "https://www.adobe.com/acrobat/plans.html",
            ],
          ],
        },
        {
          q: "Is the free Acrobat Reader enough?",
          a: "**Yes, if you read, comment, sign and fill in forms.** Once you need to change what’s on the page, you need a paid plan or another app.",
          sources: [
            [
              "Adobe on the free Reader",
              "https://www.adobe.com/acrobat/pdf-reader.html",
            ],
            [
              "Adobe on signing PDFs",
              "https://helpx.adobe.com/reader/desktop/sign-pdfs.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    pdfcraft: {
      intro:
        "PdfCraft is a free, very new PDF editor with an Acrobat-like layout that works on your own computer, without an account.",
      slides: [
        {
          src: "/store-preview/guides/acrobat/document-pdfcraft.webp",
          alt: "Two spreads of NASA’s Earth at Night in PdfCraft, with tools on the left and bookmarks on the right.",
          caption:
            "PdfCraft shows a long picture book with its bookmarks open.",
        },
        {
          src: "/store-preview/guides/acrobat/organize-pdfcraft.webp",
          alt: "Page thumbnails of Earth at Night in PdfCraft’s Organize pages view.",
          caption:
            "PdfCraft’s Organize pages lays a long book out so you can move, turn or remove pages.",
        },
        {
          src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
          alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
          caption:
            "PdfCraft draws a box around each block of text you can change.",
        },
        {
          src: "/store-preview/guides/acrobat/cover-pdfcraft.webp",
          alt: "The cover of Earth at Night in PdfCraft.",
          caption:
            "PdfCraft keeps its tools on the left and the document in the middle.",
        },
      ],
      review: {
        intro:
          "PdfCraft will feel familiar if you know Acrobat: tools on the left, the page in the middle, bookmarks at the side. It works on your own computer and never asks you to sign in.",
        good: [
          "**Sorting out a long document is a pleasure.** Your pages lie out like prints on a table. Drag, turn or remove them, and nothing in the file changes until you save.",
          "**Private papers stay on your computer.** You don’t upload anything or make an account, which matters for a contract or a medical form.",
          "**It covers the jobs people pay for.** Its makers say you can sign with a drawn signature or a certificate, build a form and make a scan searchable. One person has already cancelled Acrobat.",
        ],
        bad: [
          "**Don’t black out scans or photos with it.** It really does remove the words, but it can take the whole picture behind them too, without a warning. A scanned page is one big picture.",
          "**Test your printer before you cancel anything.** Printing came up often in the problem reports we read. One person’s pages came out in color with grayscale switched on.",
          "**A new version can be a step back.** After version 0.23, several people found pages blurry or scrolling jumpy, and some went back to 0.22. Don’t update the day before a deadline.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…PdfCraft works well enough for me that I cancelled my subscription",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50065902",
          },
          {
            kind: "good",
            text: "Finally an open-source PDF reader with all the functionalities we need!",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/gonzalezgarcia.bsky.social/post/3mxmuyaalh22e",
          },
          {
            kind: "bad",
            text: "Since 0.23.0 page content renders soft. 0.22.0 with the same file and zoom is sharp, so I went back to 0.22.0 for now.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/pdfcraft/issues/8820",
          },
          {
            kind: "bad",
            text: "but it would be convenient if the print in grayscale works fine",
            source: "GitHub, 2026, on printing in gray",
            url: "https://github.com/storytold/pdfcraft/issues/9275",
          },
        ],
        questions: [
          {
            q: "Does printing work in PdfCraft?",
            a: "**It depends on your setup.** One person praises its printing. Another got color with grayscale switched on, until they chose mono in the printer’s own settings. Print two pages of something real first.",
            sources: [
              [
                "A bug report about grayscale printing",
                "https://github.com/storytold/pdfcraft/issues/9275",
              ],
            ],
          },
          {
            q: "Can PdfCraft read a scan that isn’t in English?",
            a: "**No, not well on its own.** Accented letters come out as question marks. Its documentation says it can read 11 more languages if you install Tesseract, a free text reader.",
            sources: [
              [
                "A bug report about accented letters",
                "https://github.com/storytold/pdfcraft/issues/524",
              ],
              [
                "PdfCraft on reading scans",
                "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
              ],
            ],
          },
          {
            q: "Will a form I fill in with PdfCraft open for the other person?",
            a: "**Yes, for ordinary forms, though we haven’t checked in Acrobat.** The answers you type stay in the file. If you make a form in PdfCraft, try it in Acrobat first, because in an earlier version one person’s typed answers disappeared there. Some governments still use an older kind that PdfCraft doesn’t fully support, so keep the free Acrobat Reader for those.",
            sources: [
              [
                "PdfCraft on what’s missing",
                "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
              ],
              [
                "A bug report about form answers, since fixed",
                "https://github.com/storytold/pdfcraft/issues/3441",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you send a PDF from PdfCraft to someone who uses Acrobat?",
    table: {
      columns: [
        "Opens cleanly in Acrobat",
        "Both changes kept",
        "Looks right in both apps",
        "How we saved it",
      ],
      graded: 2,
      rows: [{ app: "PdfCraft", cells: [35, 35, 35, "Command-line tool"] }],
      caption:
        "Out of the same 35 PDFs. Opening cleanly means no new error, repair message or question about saving. The grade counts only the copies that passed all three checks.",
    },
    body: "**All 35 of ours opened, with both changes in place.** We turned the first page and deleted the second in 35 public PDFs, then opened each copy in Acrobat beside the original. Acrobat didn’t ask to repair any of them. We made the copies with PdfCraft’s command-line tool, where you type instructions instead of clicking in a window, and looked at 139 of their 1,760 pages.\n\n**Keep the original of any signed PDF.** Changing pages can invalidate a digital signature, which is there to show that nobody has changed the file. Acrobat said the US Constitution’s certification was valid on the original and invalid on our copy because the file had changed, even though the copy opened and looked right. If you need to change pages, do it before anyone signs.\n\n**PdfCraft’s A covers only those two changes.** It tells you nothing about text you’ve edited, forms you’ve filled in or pages you’ve redacted. Open those in Acrobat before you send them.\n\nAcrobat’s A is for setting the PDF standard, because Adobe created PDF. We didn’t measure it.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
};
