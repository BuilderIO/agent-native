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
  lead: "**Deleting a PDF page can leave its contents behind.** We recovered the original from copies saved in ONLYOFFICE.",
  quickTake:
    "Use **PdfCraft** to combine documents and **ONLYOFFICE** to fix a typo. For sensitive redactions, keep **Acrobat** and check the saved copy before sharing.",
  overview:
    "PdfCraft handles everyday reading, combining and organizing locally without an account, while ONLYOFFICE opens PDFs alongside Word files and edits text for free. **Acrobat still leads on trusted signing timestamps** and careful redaction.",
  original: {
    intro:
      "Adobe’s paid PDF editor lets you browse a book by chapter and black out names across many pages. **Names can survive in hidden picture descriptions when cleanup is off.**",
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
        "**You can go straight to the words that need checking.** Acrobat recognizes text in scans in many languages and flags words it’s unsure about.",
        "**One search can mark a whole book for redaction.** Acrobat found every mention of “Etna”, including a label on a photo.",
      ],
      bad: [
        "**Opening a PDF can come with interruptions.** One person describes an AI assistant prompt appearing as soon as the file opens.",
        "**The monthly price comes with a yearly commitment.**",
        "**Redacting can change more than you expect.** Acrobat Pro kept the photo under a label, but removed nearby words on other pages and stripped selectable text from most pages when default cleanup stayed on.",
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
          emphasis: 'a compulsory "AI assistant" popup',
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
        {
          ...clipSlide(acrobatRedaction),
          caption:
            "The clip shows PdfCraft’s web edition. In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. Don’t use it on pages with photos. It can delete the whole picture.",
        },
      ],
      review: {
        intro:
          "If you mainly combine reports or rearrange pages, you’ll recognize the controls in PdfCraft for Mac. The Agent-Native version is the web edition, which runs locally without an account.",
        good: [
          "**Long documents are easy to navigate.** Combining two PDFs gives each its own bookmark while keeping its inner bookmarks underneath.",
          "**You can work offline.** PdfCraft runs locally without an upload or an account.",
          "**The version Get installs saves a copy in Downloads.** It kept our page deletion even in a PDF it had repaired, leaving the original alone.",
          "**You can fill in ordinary forms.** We filled out a permit in the web app. Reopen your saved copy to check the answers before you send it.",
        ],
        bad: [
          "**Marking a word doesn’t remove it.** In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. Don’t use it on pages with photos. It can delete the whole picture.",
          "**Printing can come out on the wrong paper or in color.** One person got color pages with grayscale on, and another got A3 paper instead of A4.",
          "**Small text edits can disturb the layout.** Replacing a word shifted bullets and indents on one page.",
          "**A large page save can fail without a word.** In PdfCraft’s web version, saving pages 100–300 of a 600-page PDF gave no file and no error.",
        ],
        quotes: [
          {
            kind: "good",
            text: "PdfCraft works well enough for me that I cancelled my subscription",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50065902",
            emphasis: "works well enough for me",
          },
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
            emphasis: "print in grayscale works fine",
          },
        ],
        questions: [
          {
            q: "Does printing work in PdfCraft?",
            a: "**Yes. In Agent-Native, Print opens a PDF in your computer’s PDF viewer.** Choose Print there. In Chrome, use the browser’s print dialog.\n\nOne person also got color with grayscale switched on until they chose mono in the printer’s own settings, so print two real pages first.",
            sources: [
              [
                "How Agent-Native opens print previews",
                "https://github.com/BuilderIO/agent-native-desktop/pull/3723",
              ],
              [
                "A bug report about grayscale printing",
                "https://github.com/storytold/pdfcraft/issues/9275",
              ],
            ],
          },
          {
            q: "Can PdfCraft read a scan that isn’t in English?",
            a: "**Accented letters can come out as question marks.** One person reported question marks in place of accented letters. On desktop, installing Tesseract adds more languages.",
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
            a: "MuPDF found text in the fields we checked on three saved forms. **We didn’t verify every character or check the answers in Acrobat.**",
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
          "**It edits the words in a PDF for free.** ONLYOFFICE says Edit Text is in the free Community Edition, letting you change words inside text boxes.",
          "**Pages are easy to put right.** Drag thumbnails to reorder pages, insert or delete them, and copy pages between PDFs.",
          "**Redact removed the text we marked.** A hidden copy of the name survived in a picture description.",
        ],
        bad: [
          "**Reading a scan won’t make a PDF searchable.** ONLYOFFICE’s OCR plugin runs in Document Editor only, pulling text from a picture into a document rather than adding a text layer to the PDF.",
          "**Signing is a picture, not a certificate.** You can draw, type or upload a signature, with no documented support for certificate signatures or trusted timestamps.",
          "**Deleting a page won’t keep it secret.** Every saved copy we checked still contained the complete original, so a deleted page could be recovered from it.",
          "**Working on a PDF together takes setup.** Local files open without an account, while shared editing needs a cloud account or your own server.",
        ],
        questions: [
          {
            q: "Can ONLYOFFICE remove a name for good?",
            a: "**A hidden copy survived in our test PDF.** We marked the whole name and used Remove Hidden Information. The name disappeared from the pages, bookmark and file details, but it stayed in a picture’s hidden description.",
            sources: [
              [
                "ONLYOFFICE on redacting PDFs",
                "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/basic-operations/redact",
              ],
            ],
          },
          {
            q: "Can ONLYOFFICE make a scan searchable?",
            a: "**No, not inside the PDF.** ONLYOFFICE’s OCR plugin runs in Document Editor only and pulls text from a picture into a document rather than adding a searchable layer to a scanned PDF.",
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
            a: "**No for local files.** ONLYOFFICE says its desktop editors are free and work offline, with Edit Text included in the Community Edition.",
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
      takeaway:
        "**Open the saved copy in Acrobat before sending it**, and finish page edits before anyone signs.",
      columns: [
        "Opens cleanly in Acrobat",
        "Both changes kept",
        "Sample pages looked right in both",
        "How we saved it",
      ],
      graded: 2,
      rows: [
        { app: "PdfCraft", cells: [23, 23, 10, "Web edition"] },
        { app: "ONLYOFFICE", cells: [23, 23, 21, "Mac app"] },
      ],
      caption:
        "A file counts as passed only if it opens cleanly, keeps both changes and looks right. ONLYOFFICE copies were checked in Acrobat Reader, not Pro.",
    },
    body: "Both editors kept the rotation and page deletion in every file. In ONLYOFFICE, a form control and a table divider already looked different before editing. **In PdfCraft, only 10 of 23 files looked right after saving; 6 failed and 7 were too close to call.**\n\n**Changing a signed document’s pages breaks its certification in Acrobat.** This count covers page rotation and deletion only, not text edits, forms or redactions.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
};
