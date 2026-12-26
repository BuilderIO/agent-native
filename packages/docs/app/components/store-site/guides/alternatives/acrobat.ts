import {
  acrobatOrganize,
  acrobatRedaction,
  clipSlide,
  pdfcraftPageJump,
  pdfcraftRotate,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobatAlternatives: AlternativesGuide = {
  slug: "acrobat",
  credits: [
    {
      text: "The clips show PdfCraft’s web edition, the pictures its Mac app.",
    },
  ],
  lead: "You need to remove a client’s name from a PDF before you send it for signature. With a free editor, **can you be sure the name is gone**?",
  overview:
    "**Organize pages gives you a thumbnail of each page** in Acrobat Pro and PdfCraft for Mac, so you can spot an upside-down scan or a duplicate. ONLYOFFICE opens PDFs in the same app as Word files. Agent-Native installs PdfCraft’s web edition, which runs on your computer.",
  original: {
    intro:
      "Adobe’s paid PDF editor lets you browse a book by chapter and black out names across many pages. **Check hidden descriptions for names too**.",
    slides: [
      {
        src: "/store-preview/guides/acrobat/document-acrobat.webp",
        alt: "Two pages about Naples at night from NASA’s Earth at Night in Acrobat Pro for Mac, with bookmarks on the right.",
      },
      {
        src: "/store-preview/guides/acrobat/cover-acrobat.webp",
        alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
      },
      {
        src: "/store-preview/guides/acrobat/edit-acrobat.webp",
        alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
      },
      {
        src: "/store-preview/guides/acrobat/organize-acrobat.webp",
        alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
      },
    ],
    review: {
      intro:
        "Finding every mention of a name in a book was straightforward. Removing just the name took more care.",
      good: [
        "**You can keep your place.** In Acrobat Pro, you can browse a book’s chapters in the bookmarks panel with the current page still in view.",
        "**It’s careful with scans.** Adobe’s documentation says Acrobat reads many languages and points out the words it wasn’t sure of, so you can check those first.",
        "**One search can mark a whole book for redaction.** Acrobat found every mention of “Etna”, including a label on a photo.",
      ],
      bad: [
        "**Opening a PDF can come with interruptions.** One person describes an AI assistant prompt appearing as soon as the file opens.",
        "**The monthly price comes with a yearly commitment.** Check your plan’s cancellation terms before you subscribe.",
        "**Redacting can change more than you expect.** Acrobat Pro kept the photo under a label but removed nearby words on other pages. With the default cleanup on, most pages of the book lost selectable text.",
      ],
      quotes: [
        {
          kind: "good",
          text: "…I also depend on a paid subscription to Adobe Acrobat to do things with PDFs that free tools can't match or can't do well",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26753802",
          emphasis: "free tools can't match or can't do well",
        },
        {
          kind: "bad",
          text: "It's way more fiddly and easy to screw up than one would expect.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46379465",
          emphasis: "more fiddly and easy to screw up",
        },
        {
          kind: "bad",
          text: "I mainly use simple PDFs, but Acrobat is indeed frustratingly slow just starting up without even rendering anything.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50737507",
          emphasis: "frustratingly slow just starting up",
        },
        {
          kind: "bad",
          text: '…the minute you open a PDF it starts with a compulsory "AI assistant" popup, whether you like it or not',
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50070142",
          emphasis: "a compulsory \"AI assistant\" popup",
        },
      ],
      link: ["Visit Adobe Acrobat", "https://www.adobe.com/acrobat.html"],
      questions: [
        {
          q: "How much does Acrobat Pro cost?",
          a: "Acrobat Pro costs $19.99 a month on a yearly plan billed monthly.",
          sources: [
            [
              "Adobe’s Acrobat plans",
              "https://www.adobe.com/acrobat/plans.html?country=US",
            ],
          ],
        },
        {
          q: "Does blacking out a name in Acrobat Pro remove it everywhere?",
          a: "**A name can survive in hidden picture descriptions if you turn cleanup off.** With cleanup on, the name disappeared everywhere we checked, but most pages lost selectable text.",
          sources: [
            [
              "Adobe on redaction and cleanup",
              "https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    pdfcraft: {
      intro:
        "PdfCraft is a free, open-source PDF editor that **runs locally without an account**.",
      slides: [
        clipSlide(pdfcraftRotate),
        clipSlide(pdfcraftPageJump),
        {
          src: "/store-preview/guides/acrobat/document-pdfcraft.webp",
          alt: "Two spreads of NASA’s Earth at Night in PdfCraft, with tools on the left and bookmarks on the right.",
        },
        {
          src: "/store-preview/guides/acrobat/organize-pdfcraft.webp",
          alt: "Page thumbnails of Earth at Night in PdfCraft’s Organize pages view.",
        },
        {
          src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
          alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
        },
        {
          src: "/store-preview/guides/acrobat/cover-pdfcraft.webp",
          alt: "The cover of Earth at Night in PdfCraft.",
        },
        clipSlide(acrobatOrganize),
        clipSlide(acrobatRedaction),
      ],
      review: {
        intro:
          "If you mainly combine reports or rearrange pages, you’ll recognize the controls in PdfCraft for Mac. The Agent-Native version is the web edition, which runs locally without an account.",
        good: [
          "**Long documents are easy to navigate.** Combining two PDFs with PdfCraft’s command-line tool gives each its own bookmark.",
          "**You can work offline.** PdfCraft’s desktop app doesn’t require an upload or an account.",
          "**The version Get installs saves a copy in Downloads.** It kept our page deletion even in a PDF it had repaired, leaving the original alone.",
          "**You can fill in ordinary forms.** Answers saved with PdfCraft’s command-line tool appeared in another reader, but we didn’t check them in Acrobat.",
        ],
        bad: [
          "**Don’t rely on it to redact private details.** Blacking out a label in PdfCraft for Mac erased the entire photo behind it. In a copy made with its command-line tool, the word survived in hidden picture descriptions even after cleanup.",
          "**Try your printer first.** One person got color pages with grayscale switched on. Another got A3 paper instead of A4.",
          "**Small text edits can disturb the layout.** Replacing a word with PdfCraft’s command-line tool can shift bullets and indents on the page.",
        ],
        quotes: [
          {
            kind: "good",
            text: "it's like adobe acrobat but it's free and open source and works on linux",
            source: "Linux app store reviews, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/ai.storyteller.pdfcraft#685795",
            emphasis: "free and open source and works on linux",
          },
          {
            kind: "bad",
            text: "Since 0.23.0 page content renders soft. 0.22.0 with the same file and zoom is sharp, so I went back to 0.22.0 for now.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/pdfcraft/issues/8820",
            emphasis: "page content renders soft",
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
            a: "**It depends on where you run it.** The web edition opened the print window in Chrome, but in Agent-Native Desktop nothing happened when we pressed Print. One person got color with grayscale switched on, until they chose mono in the printer’s own settings. Print two pages of something real first.",
            sources: [
              [
                "A bug report about grayscale printing",
                "https://github.com/storytold/pdfcraft/issues/9275",
              ],
            ],
          },
          {
            q: "Can PdfCraft read a scan that isn’t in English?",
            a: "**Check names and accents carefully.** One person reported question marks in place of accented letters. On desktop, installing Tesseract adds more languages.",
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
            a: "Answers saved with PdfCraft’s command-line tool showed up in MuPDF, another PDF reader. **We didn’t check those answers in Acrobat.** If the recipient uses Acrobat, reopen the form there before sending it.",
            sources: [
              [
                "PdfCraft on what’s missing",
                "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
              ],
              [
                "A report about missing form answers",
                "https://github.com/storytold/pdfcraft/issues/3441",
              ],
            ],
          },
        ],
      },
    },
    onlyoffice: {
      intro:
        "ONLYOFFICE Document Editor is the free desktop suite whose PDF Editor **edits text, fills forms, redacts and rearranges pages**.",
      slides: [
        {
          src: "/store-preview/guides/acrobat/edit-onlyoffice.webp",
          width: 1920,
          height: 959,
          alt: "A page about Mount Etna in ONLYOFFICE with boxes around the text, ready to edit, and page thumbnails on the left",
        },
        {
          src: "/store-preview/guides/acrobat/form-onlyoffice.webp",
          width: 1920,
          height: 1080,
          alt: "A sign-up form in ONLYOFFICE with a name, an email address, a market day and a ticked box, and buttons for new form fields along the top",
        },
      ],
      review: {
        intro:
          "If you want one desktop app for Word files and PDFs, ONLYOFFICE keeps both in one place, with text editing built into its PDF Editor.",
        good: [
          "**It edits the words in a PDF, free.** Its makers say the Edit Text option is in the Community Edition build, and you edit text inside marked-up text boxes.",
          "**Pages are easy to put right.** You can drag thumbnails to change their order, insert and delete pages, and copy pages from one PDF into another.",
          "**Redaction is built in.** Its Redact tab blacks out text and whole pages, finds every match of a word, and removes hidden data when you save.",
        ],
        bad: [
          "**Reading a scan takes an extra plugin, and it does not run in the PDF Editor.** The scan reader its makers document belongs to Document Editor only and pulls text from a picture into a document. It does not add a searchable layer inside the PDF, so scanned PDFs stay made of pictures.",
          "**Signing is a picture, as far as its help shows.** You draw, type or upload a signature. We found no maker page about signing a PDF with a certificate or a trusted timestamp.",
          "**Deleting a page in ONLYOFFICE won’t keep it secret.** Every saved PDF we checked still contained the complete original, so the deleted page could be recovered.",
          "**Working on a PDF together takes more setup.** Files on your computer open without an account, but shared editing needs a cloud account or your own server.",
        ],
        questions: [
          {
            q: "Can ONLYOFFICE remove a name for good?",
            a: "**Use its Redact tab, not a black box.** Its makers say you can black out visible text and pages and strip hidden data such as metadata, comments and embedded files. Find & Redact can mark every match of the word at once.",
            sources: [
              [
                "ONLYOFFICE on redacting PDFs",
                "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/basic-operations/redact",
              ],
            ],
          },
          {
            q: "Can ONLYOFFICE make a scan searchable?",
            a: "**No, not inside the PDF.** Its documented scan reader is a plugin for Document Editor only. It extracts text from a picture (.png or .jpg) into a document. It does not add a searchable layer to a scanned PDF.",
            sources: [
              [
                "ONLYOFFICE OCR plugin help",
                "https://helpcenter.onlyoffice.com/docs/userguides/plugins/ocr",
              ],
              [
                "ONLYOFFICE OCR plugin settings",
                "https://github.com/ONLYOFFICE/onlyoffice.github.io/blob/76ad7540cc0c600cce1eba14c814b8fea3c06cf1/sdkjs-plugins/content/ocr/config.json#L81",
              ],
            ],
          },
          {
            q: "Does ONLYOFFICE need an account or payment?",
            a: "**No for local files.** The desktop editors are a free office suite, and its makers say you can edit documents on your Mac without an Internet connection. Its changelog puts Edit Text in the Community Edition build.",
            sources: [
              [
                "ONLYOFFICE Desktop Editors README",
                "https://github.com/ONLYOFFICE/DesktopEditors/blob/v10.0.0/README.md",
              ],
              [
                "ONLYOFFICE Desktop Editors changelog",
                "https://github.com/ONLYOFFICE/DesktopEditors/blob/v10.0.0/CHANGELOG.md",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "onlyoffice",
      name: "ONLYOFFICE Document Editor",
      icon: "onlyoffice.png",
      href: "https://www.onlyoffice.com/desktop.aspx",
      action: "Visit ONLYOFFICE",
    },
  ],
  compatibility: {
    heading: "Will a PDF still look right in Acrobat?",
    table: {
      columns: [
        "Opens cleanly in Acrobat",
        "Both changes kept",
        "Sample pages looked right in both",
        "How we saved it",
      ],
      graded: 2,
      rows: [{ app: "PdfCraft", cells: [23, 23, 10, "Web edition"] }],
      caption:
        "Each column covers the same 23 files edited in PdfCraft’s web edition. Three started as PDFs and 20 came from published presentations we saved as PDFs. We compared pictures of 91 of the 886 pages. A file had to pass all three checks to count.",
    },
    body: "Open the saved copy in Acrobat before sending it. Every PDF kept our rotation and page deletion, but some pages looked different and others were too close to call.\n\n**Make changes before anyone signs and keep the signed original.** In a separate check with the command-line tool, Acrobat marked a document’s certification invalid after we changed its pages.\n\nCheck text changes, forms and redactions separately.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
};
