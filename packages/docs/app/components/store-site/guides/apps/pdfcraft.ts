import { acrobatPerformance } from "../acrobat-performance";
import {
  clipSlide,
  pdfcraftOcr,
  pdfcraftPageJump,
  pdfcraftRotate,
  pdfcraftRedact,
} from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pdfcraft: AppGuide = {
  id: "pdfcraft",
  name: "PdfCraft",
  path: "/apps/reviews/pdfcraft/",
  title: "PdfCraft review: Can you cancel Acrobat in 2027?",
  description:
    "PdfCraft is a free PDF editor for combining files, rearranging pages and filling forms. Changing one word shifted the layout in our test, and hidden text survived redaction.",
  edition:
    "Tested December 2026 · PdfCraft 0.23.2 for Mac, its command-line tool and its web edition",
  choice: "A free Adobe Acrobat alternative for editing PDFs",
  reason:
    "PdfCraft lets you combine PDFs and rearrange pages for free. Check the result carefully if you change text or remove private details.",
  window: {
    src: "/store-preview/apps/pdfcraft-clip.webp",
    width: 1280,
    height: 800,
    alt: "Travel guide pages in PdfCraft, with tools on the left and one page selected among thumbnails in the middle",
  },
  slides: [
    {
      src: "/store-preview/guides/pdfcraft-review/document-pdfcraft.webp",
      alt: "NASA’s Earth at Night open in PdfCraft, with a list of tools on the left, two-page spreads in the middle and bookmarks on the right",
      credit: works.earthAtNight,
    },
    clipSlide(pdfcraftRotate),
    clipSlide(pdfcraftPageJump),
    clipSlide(pdfcraftOcr),
    {
      src: "/store-preview/guides/pdfcraft-review/organize-pdfcraft.webp",
      alt: "Page thumbnails in PdfCraft for Mac with a page about Mount Etna selected.",
      credit: works.earthAtNight,
    },
    clipSlide(pdfcraftRedact),
    {
      src: "/store-preview/guides/pdfcraft-review/edit-pdfcraft.webp",
      alt: "PdfCraft for Mac with a paragraph selected above a photo of Mount Etna.",
      credit: works.earthAtNight,
    },
  ],
  verdict: {
    intro:
      "If you black out a client’s name in a PDF, **can someone still find it in the file**?",
    good: [
      "**Find a page by its thumbnail.** You can spot an upside-down scan or a duplicate in a long document without opening each page.",
      "**Fill in ordinary forms.** Three forms kept their answers in another reader after a command-line save. Check them in Acrobat if that’s what the recipient uses.",
      "**Work offline without an account.** The desktop app runs on Mac, Windows and Linux, and its makers say it collects no usage data.",
      "**The web editor saves a copy.** Look in Downloads for the edited PDF. Your original stays where you left it.",
    ],
    bad: [
      "**Don’t rely on PdfCraft for sensitive redactions.** A blacked-out name can remain in a picture description that a screen reader reads aloud. On Mac, one redaction erased the photo behind the word.",
      "**Changing one word can move a whole list.** Check bullets and indents after a text edit. PdfCraft also warns that Word export loses the layout.",
      "**Printing takes an extra step in Agent-Native.** Print opens a PDF in your computer’s PDF viewer. Choose Print there, or use Chrome’s print dialog if you’re working in the browser.",
      "**Check paper size and color.** Users have reported A3 instead of A4 and color pages with grayscale selected.",
      "**Give the command-line tool a new filename.** It overwrites the original by default, as it did when we saved without a new name.",
    ],
  },
  headline: "How does PdfCraft feel next to Acrobat?",
  body: "**Acrobat users will recognize the toolbar above the page** with editing, conversion and signing tools. You can browse bookmarks without losing sight of the document.",
  result:
    "You can see two pages side by side in either app, handy when a map or photo crosses the fold.",
  snag: "Some tools are marked “Ready” while others are grayed out. A familiar button doesn’t always mean the feature is available.",
  comparison: "Which Acrobat tools would I lose?",
  tradeoff:
    "**Keep Acrobat for trusted signing timestamps.** PdfCraft covers reading, commenting and rearranging pages, but you’ll need a separate app to scan paper.",
  performance: acrobatPerformance.summary,
  compatibility: {
    heading: "What changes when you save a PDF in PdfCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep signed originals. Check forms, text edits and redactions separately before sharing a copy.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PDF page edits (web edition)",
          cells: [
            { status: "partial", text: "10 of 23 looked right" },
            "All 23 PDFs kept the first page rotated and the second page removed. Six files showed differences and seven were too close to call.",
          ],
        },
        {
          app: "Signed or certified PDFs",
          cells: [
            { status: "missing", text: "Certification broken" },
            "**Editing a signed PDF breaks its certification.** Acrobat marked a certified document invalid after its pages were changed, so make changes before anyone signs and keep the signed original.",
          ],
        },
        {
          app: "Exporting PDF to Word",
          cells: [
            { status: "partial", text: "Loses layout" },
            "PdfCraft’s makers warn that **Word export loses the layout**, so expect to tidy the result.",
          ],
        },
      ],
    },
    body: "**Check the saved copy in your usual reader.** The file grade covers rotating and deleting pages only. It doesn’t tell you whether a form kept its answers or a name disappeared everywhere.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
  takeaway:
    "**Choose PdfCraft for reading, filling in ordinary forms and organizing pages.** You can combine files, rearrange pages and add comments.\n\nChanging a word can shift the layout. Check the saved copy and try printing before you need paper copies.\n\n**Keep Acrobat for trusted timestamps.** Adobe explains how to add one, but check cancellation terms before subscribing.\n\n**Use another tool for sensitive redactions.** A black box on the page can hide a word that’s still in the file.",
  method: [
    [
      "Get installs the web edition. We checked Save with PdfCraft 0.23.2 in Agent-Native Desktop 0.2.2099 and compared the interface in the Mac apps.",
    ],
    [
      "Our 23 PDFs included three originals and 20 made from published presentations. Separately, we split a book into ten files and filled in three forms from the command line on Mac. We checked the answers in MuPDF, not Acrobat.",
    ],
    [
      "On December 23, 2026, we tried text editing, Word export and form filling in Acrobat Pro 26.003.22210, and all three worked. We stopped at the password step when creating a digital ID in Pro, so we relied on Adobe’s documentation for signing.",
    ],
    [
      "On December 26, 2026, we signed a test PDF in free Acrobat Reader 26.003.22210 for Mac without signing in. We used a certificate we created and saved to a file.",
    ],
    [
      "Reader confirmed that the signed copy hadn’t changed since signing. The time came from the Mac’s clock, and we didn’t check whether a recipient would trust the signature.",
    ],
    [
      "We tried PdfCraft 0.23.2 for Mac and Acrobat Pro 26.003.22210 for Mac. We used PdfCraft’s command-line tool on a Mac for text edits, forms, signatures, comments and reading scans, as separate checks that are not part of the file count. We tested redaction in both Mac apps and with PdfCraft’s command-line tool. Other features come from the makers’ documentation. Problems on PdfCraft’s public issue list don’t affect a grade.",
    ],
    [
      "For compatibility we rotated the first page and deleted the second in PdfCraft’s web edition. All 23 kept both edits. In 10 the pages looked right, six failed, and for seven our AI readers couldn’t tell whether the pages matched. Those seven don’t count as passed. 16 files had clear results. An earlier A came off because it was for PdfCraft’s command-line tool, and we now test the web edition. We compared 91 of the 886 pages against the originals. PdfCraft showed a white line up to two pixels wide at the edge of some pages, and Acrobat didn’t. We had decided before counting that this line alone doesn’t fail a page. No file passed because of that, but three ended as “couldn’t tell” instead of failing. We chose the first, third, middle and last page of each document, and three pages of the shortest one. AI readers compared the originals in PdfCraft and Acrobat, and the originals with the changed copies. Adobe created PDF, so we count Acrobat’s Compatibility as 100. We didn’t test compatibility separately.",
    ],
    [
      "For the scan check, PdfCraft’s command-line tool on a Mac read ten English pages converted to pictures. We counted matching words regardless of order. We didn’t test handwriting or a scanner.",
    ],
  ],
  credits: [
    {
      text: "The clips show PdfCraft’s web edition, the pictures its Mac app.",
    },
  ],
  activity:
    "PdfCraft first came out in October 2026. Its makers **still describe the desktop editor as an alpha version**.",
  original: "acrobat",
  stories: [
    {
      kind: "images",
      id: "pages",
      heading: "Can PdfCraft combine, split and rearrange pages?",
      body: "**The thumbnail view makes it easy to spot a page that’s out of order.** Rotating and deleting pages kept both changes in every file, though some pages looked different.\n\nCombining files gives each its own bookmark, with its original bookmarks underneath. **Splitting can quietly change the text underneath.** The pages look the same, but a title can disappear from searchable text and a hyphen can change. Search for a heading and copy a passage before you distribute the chapters.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/organize-pdfcraft.webp",
          alt: "PdfCraft’s Organize pages view with page thumbnails, one page selected, and buttons to insert, replace and split",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/pdfcraft-review/organize-acrobat.webp",
          alt: "Acrobat Pro’s Organize pages view with thumbnails of the same book and one page selected",
        },
      ],
      credit: [
        {
          text: "PdfCraft on organizing pages",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
        },
        " · ",
        ...creditParts([works.earthAtNight]),
      ],
    },
    {
      kind: "images",
      id: "forms",
      heading: "Can PdfCraft fill in and sign a form?",
      body: "**Check the saved form in the reader your recipient uses.** Answers stayed visible in another reader, but we haven’t checked them in Acrobat, so reopen a filled form there before sending it. PdfCraft warns that some older government forms have limited support.\n\nYou can type a signature and date, as shown here. You can’t add a trusted timestamp to prove when you signed.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/form-pdfcraft.webp",
          alt: "A US tax form in PdfCraft filled in with a made-up name and address, beside the Fill & Sign panel",
        },
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/signed-pdfcraft.webp",
          alt: "The same tax form in PdfCraft for Mac with a made-up signature and date added using its command-line tool",
        },
      ],
      credit: [
        {
          text: "PdfCraft’s list of form and signature gaps",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/docs/gaps.md",
        },
      ],
    },
    {
      kind: "images",
      id: "edit-text",
      heading: "Can PdfCraft edit the text in a PDF?",
      body: "**If you have the original document, edit it there and make a fresh PDF.** A small text edit can disturb the page around it: replacing one word shifted bullets and indents on a page, even though the font stayed the same.\n\nOn Mac, boxes mark the text you can edit. PdfCraft uses only openly licensed fonts installed on your computer, so the replacement can look different.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/edit-pdfcraft.webp",
          alt: "PdfCraft’s Edit a PDF panel beside a page about Mount Etna, with one paragraph selected and boxes around the other text",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/pdfcraft-review/edit-acrobat.webp",
          alt: "Acrobat Pro’s Edit panel beside the same page about Mount Etna, with dashed boxes around each block of text",
        },
      ],
      credit: [
        {
          text: "PdfCraft on what’s ready and what isn’t",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
        },
        " · ",
        {
          text: "PdfCraft on editing text and fonts",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/docs/editing-existing-text.md",
        },
        " · ",
        ...creditParts([works.earthAtNight]),
      ],
    },
    {
      kind: "images",
      id: "redaction",
      heading: "Can PdfCraft black out private information?",
      body: "**Use another tool for sensitive redactions. Blacking out one word can erase the whole photo behind the word.** Acrobat kept the photo but removed nearby words on other pages.\n\n**The word can survive outside the page.** It stayed in bookmarks, which the app warns about, and in hidden picture descriptions, even after cleanup.\n\nAcrobat’s default cleanup removed the word everywhere we checked, but most pages lost their selectable text and became pictures.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/redact-pdfcraft.webp",
          alt: "The Mount Etna page in PdfCraft after redaction. The name is blacked out and the whole photo is gone, leaving a few place names on white",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/pdfcraft-review/redact-acrobat.webp",
          alt: "The Mount Etna page in Acrobat Pro after the same redaction. The name is covered and the night photo is still there",
        },
      ],
      credit: [
        {
          text: "The open problem with photos and scans",
          href: "https://github.com/storytold/pdfcraft/issues/283",
        },
        " · ",
        ...creditParts([works.earthAtNight]),
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is PdfCraft really free?",
      "**Yes.** You can use the editor for free without making an account.",
      "PdfCraft’s project page",
      "https://github.com/storytold/pdfcraft#readme",
    ],
    [
      "Is PdfCraft safe for private documents?",
      "**Working offline doesn’t make a redaction permanent.** PdfCraft’s makers say the desktop app collects no usage data. Hidden text survived redaction, so don’t rely on it to remove private details before sharing.",
      "PdfCraft on privacy",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
    ],
    [
      "Can PdfCraft read a scanned document?",
      "**Clean English print can become searchable.** PdfCraft recognized about 95 in every 100 words in simulated scans processed from the command line.\n\nCheck names and numbers before copying them. Accents can come out as question marks.",
      "PdfCraft on reading scans",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
    ],
    [
      "Can PdfCraft turn a PDF into a Word document?",
      "**Yes, but the layout is lost**, so expect to tidy the result.",
      "PdfCraft’s known gaps",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/docs/gaps.md",
    ],
    [
      "Does PdfCraft work on Windows and Linux?",
      "**Yes, and there’s a Mac app too.** Our results are from a Mac. Several printing complaints came from Windows users.",
      "PdfCraft downloads",
      "https://github.com/storytold/pdfcraft/releases/latest",
    ],
  ],
  notes: {
    "fill-forms":
      "Answers stayed in PdfCraft’s saved copies of three ordinary forms. It only partly supports an older form type some governments use. In Acrobat Pro, the text, checkbox and list selection in one form stayed editable after saving and reopening.",
    "edit-text":
      "Replacing a word shifted bullets and indents on one page, and a signed file could not be edited at all. Its makers warn that text editing is limited. In Acrobat Pro, a one-word change kept the same line breaks after reopening. Columns, tables and scans were not tried.",
    "review-comments":
      "A note and a highlight added with PdfCraft’s command-line tool appeared in another PDF reader.",
    "organize-pages":
      "Saving applies page changes right away. The web editor downloads a copy, but the command-line tool overwrites your original unless you give it a new filename, so keep a backup.",
    "combine-pdfs":
      "PdfCraft’s command-line tool gave each file its own bookmark and kept the original bookmarks underneath.",
    "searchable-scans":
      "PdfCraft can read one PDF or several selected PDFs on your computer.",
    "word-export":
      "Expect to repair the layout in Word after exporting from PdfCraft. In one simple two-page export from Acrobat Pro, the text stayed editable and the line breaks and numbered list survived. The bold title moved into the page header with automatic page numbers. The document had no columns, tables, pictures or scans.",
    "direct-scanning":
      "Scan in a separate app first, then open the PDF in PdfCraft.",
    "ocr-corrections":
      "Acrobat flags words it’s unsure of. PdfCraft highlights them only if you install Tesseract, a free text reader.",
    "compare-versions":
      "PdfCraft shows both versions side by side but groups changes to images, comments and formatting together.",
    "accented-text-recognition":
      "PdfCraft’s built-in reader misses accents, so check names like José. Installing Tesseract, a free text reader, adds more languages.",
    "permanent-redaction":
      "Avoid PdfCraft for scans, photos and sensitive details. Blacking out a word deleted the whole photo behind it, and the word stayed in hidden picture descriptions. Acrobat kept the photo: with cleanup on it removed the hidden word but turned most pages into pictures without selectable text; with cleanup off, the hidden word stayed.",
    "trusted-timestamps":
      "PdfCraft can’t ask a timestamp server to verify when you signed.",
    "sign-documents":
      "PdfCraft supports typed and certificate signatures from the command line on Mac. Its makers also list drawn signatures. Free Acrobat Reader let us sign a PDF with a certificate while signed out. Reader showed the signature as valid when we reopened the copy on the same Mac. In Acrobat Pro, we stopped at the password step for a new digital ID.",
  },
  reports: [
    {
      name: "PdfCraft",
      love: "Fans like **getting away from the subscription**. One has already cancelled Acrobat.",
      miss: "People miss **printing they can count on and sharp text**. These complaints come from PdfCraft’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "PdfCraft works well enough for me that I cancelled my subscription",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50065902",
          emphasis: "works well enough for me",
        },
        {
          text: "it's like adobe acrobat but it's free and open source and works on linux",
          source: "Linux app store reviews, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/ai.storyteller.pdfcraft#685795",
          emphasis: "free and open source and works on linux",
        },
        {
          text: "it prints in color",
          source: "GitHub, 2026, on ticking the grayscale box",
          href: "https://github.com/storytold/pdfcraft/issues/9275",
        },
        {
          text: "Since 0.23.0 page content renders soft.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/8820",
          emphasis: "page content renders soft",
        },
        {
          text: "recognising a scanned German page turns every accented letter into „?“",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/524",
          emphasis: "turns every accented letter into „?“",
        },
      ],
    },
  ],
};
