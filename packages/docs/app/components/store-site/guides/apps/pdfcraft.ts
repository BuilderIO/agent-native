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
  choice: "A free PDF editor that feels like Acrobat",
  reason:
    "PdfCraft lets you combine PDFs and rearrange pages for free. Check the result carefully if you change text or remove private details.",
  window: {
    src: "/store-preview/apps/pdfcraft-clip.webp",
    width: 1280,
    height: 800,
    alt: "Travel guide pages in PdfCraft, with tools on the left and one page selected among thumbnails in the middle",
  },
  slides: [
    clipSlide(pdfcraftRotate),
    clipSlide(pdfcraftPageJump),
    clipSlide(pdfcraftOcr),
    {
      src: "/store-preview/guides/pdfcraft-review/document-pdfcraft.webp",
      alt: "NASA’s Earth at Night open in PdfCraft, with a list of tools on the left, two-page spreads in the middle and bookmarks on the right",
      credit: works.earthAtNight,
    },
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
      "PdfCraft is a free editor for assembling PDFs and filling in forms. If you black out a name, **can someone still find it in the file**?",
    good: [
      "**Page thumbnails make long PDFs easy to navigate.** When you combine files with the command-line tool, each gets a bookmark with its original bookmarks underneath.",
      "**You can fill in ordinary forms.** Answers saved with the command-line tool appeared in another reader, but check them in Acrobat if that’s what the recipient uses.",
      "**The desktop app works offline.** You don’t need an account, and the makers say they collect no usage data. There are versions for Mac, Windows and Linux.",
      "**The version Get installs leaves your original alone.** Save puts a copy in Downloads.",
    ],
    bad: [
      "**Don’t trust it with sensitive redactions.** Blacking out a label in the Mac app erased the photo behind it, while the command-line tool left the word in hidden descriptions that screen readers can read.",
      "**A small edit can shift the layout.** Replacing one word with the command-line tool moved bullets and indents on the page. The makers also warn that Word export loses the layout.",
      "**Try printing before you need a paper copy.** Print opened a dialog in Chrome but did nothing in Agent-Native Desktop.",
      "**Check paper size and color.** Users have reported A3 instead of A4 and color pages with grayscale selected.",
      "**Give the command-line tool a new filename.** By default it overwrites the original, as it did when we saved without one.",
    ],
  },
  headline: "How does PdfCraft feel next to Acrobat?",
  body: "**Acrobat users will recognize the toolbar above the page** with editing, conversion and signing tools. You can browse bookmarks without losing sight of the document.",
  result:
    "You can see two pages side by side in either app, handy when a map or photo crosses the fold.",
  snag: "Some tools are marked “Ready” while others are grayed out. A familiar button doesn’t always mean the feature is available.",
  comparison: "Features: can PdfCraft replace Acrobat?",
  tradeoff:
    "PdfCraft covers reading, commenting and rearranging pages, **but can’t add a trusted signing timestamp** like Acrobat or scan directly from a paper scanner without a separate app.",
  performance: acrobatPerformance.summary,
  compatibility: {
    heading: "What changes when you save a PDF in PdfCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Check saved pages visually after editing, keep signed originals intact, and verify text edits, forms and redactions separately.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PDF page edits (web edition)",
          cells: [
            { status: "partial", text: "10 of 23 looked right" },
            "All 23 PDFs kept the first page rotated and the second page removed. Across 91 of 886 pages, 10 files looked right, six showed differences and seven were inconclusive.",
          ],
        },
        {
          app: "Signed or certified PDFs",
          cells: [
            { status: "missing", text: "Certification broken" },
            "Make page changes before anyone signs. When we changed pages in one certified PDF with the command-line tool, **Acrobat marked the certification invalid**.",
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
    body: "**Check the saved copy in your usual reader.** The file grade covers rotating and deleting pages only.",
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
      "Our 23 PDFs included three originals and 20 made from published presentations. Separately, we split a book into ten files and checked answers on three forms in MuPDF, not Acrobat.",
    ],
    [
      "On December 23, 2026, we tried text editing, Word export and form filling in Acrobat Pro 26.003.22210, and all three worked. We couldn’t confirm signing. It counts as zero, and either answer leaves the Features letter the same.",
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
      body: "**Thumbnails make it easy to spot a page that’s out of order.** When you combine PDFs with the command-line tool, bookmarks keep each document easy to find.\n\nXDA’s reviewer calls Organize pages “probably one of the tools I rely on most”. Our web copies kept both page edits, but some looked different and others were too close to call.\n\n**Check the text if people will search or copy it.** When we split a book with the command-line tool, the pages looked the same but a title went missing from the underlying text and a hyphen changed.",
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
          text: "XDA’s review of PdfCraft",
          href: "https://www.xda-developers.com/tried-dozens-free-adobe-acrobat-alternatives-only-one-does-everything-i-paid-for",
        },
        " · ",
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
      body: "**For ordinary forms, yes.** MuPDF showed the answers we saved with the command-line tool, but we didn’t check them in Acrobat.\n\nPdfCraft’s makers warn that some older government forms have limited support. You can type a signature and date, but PdfCraft can’t add a trusted timestamp to confirm when you signed.",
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
      body: "**If you have the original document, edit it there and make a fresh PDF.** Replacing just one word with PdfCraft’s command-line tool shifted bullets and indents on one page, even though the font stayed the same.\n\nIn PdfCraft for Mac, boxes show which text you can edit. The app uses only openly licensed fonts installed on your computer, so your new text may look different.",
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
      body: "**Don’t rely on PdfCraft to remove sensitive information.** Blacking out one word in a NASA book with PdfCraft for Mac erased the entire photo behind it.\n\nAcrobat Pro kept the photo but removed nearby words on other pages.\n\n**The word can also survive where you can’t see it.** The Mac app warned us that it was still in bookmarks.\n\nIt stayed in hidden picture descriptions even after we used the command-line tool to remove hidden information.\n\nAcrobat Pro’s default cleanup cleared it everywhere we checked, but most pages lost selectable text.",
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
      "**The desktop app works locally, and its makers say it collects no usage data.** However, redaction left hidden text intact in our tests, so it shouldn’t be relied on to scrub sensitive information before sharing.",
      "PdfCraft on privacy",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
    ],
    [
      "Can PdfCraft read a scanned document?",
      "**It can make clean English print searchable.** The command-line tool recognized about 95 in every 100 words in our simulated scans.\n\nCheck names and numbers before copying them. Accents can come out as question marks.",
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
      "**Yes, as well as Mac.** We tested it on a Mac. Several of the printing complaints come from Windows.",
      "PdfCraft downloads",
      "https://github.com/storytold/pdfcraft/releases/latest",
    ],
  ],
  notes: {
    "sign-documents":
      "We used PdfCraft’s command-line tool on a Mac for typed and certificate signatures. Its documentation lists drawn ones too.",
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
