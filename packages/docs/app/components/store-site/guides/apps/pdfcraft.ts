import { acrobatPerformance } from "../acrobat-performance";
import {
  acrobatOrganize,
  clipSlide,
  pdfcraftEditText,
  pdfcraftOcr,
  pdfcraftPageJump,
  pdfcraftForms,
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
    "PdfCraft is a free PDF editor for combining files, rearranging pages and filling forms. Changing one word can shift the layout, and hidden text can survive redaction.",
  edition:
    "Tested December 2026 · PdfCraft 0.23.2 for Mac, its command-line tool and its web edition",
  choice: "A free Adobe Acrobat alternative for editing PDFs",
  reason:
    "PdfCraft lets you combine PDFs and rearrange pages for free. Text edits can shift the layout, and a blacked-out word can still be in the file.",
  window: {
    src: "/store-preview/apps/pdfcraft-clip.webp",
    width: 1280,
    height: 800,
    alt: "Travel guide pages in PdfCraft, with tools on the left and one page selected among thumbnails in the middle",
  },
  slides: [
    {
      src: "/store-preview/guides/pdfcraft-review/document-pdfcraft.webp",
      alt: "NASA’s Earth at Night in PdfCraft, with bookmarks beside the two-page spread.",
      credit: works.earthAtNight,
    },

    {
      src: "/store-preview/guides/pdfcraft-review/organize-pdfcraft.webp",
      alt: "Selecting a page about Mount Etna in PdfCraft’s page organizer.",
      credit: works.earthAtNight,
    },
    clipSlide(pdfcraftPageJump),
    clipSlide(pdfcraftOcr),
    {
      src: "/store-preview/guides/pdfcraft-review/edit-pdfcraft.webp",
      alt: "PdfCraft for Mac with a paragraph selected above a photo of Mount Etna.",
      credit: works.earthAtNight,
    },
  ],
  verdict: {
    intro:
      "**PdfCraft** makes it easy to combine PDFs and rearrange pages. For sensitive redactions, use Acrobat Pro with cleanup turned on. PdfCraft’s command-line tool can leave blacked-out names in image descriptions.",
    good: [
      "**Find a page by its thumbnail.** You can spot an upside-down scan or a duplicate in a long document without opening each page.",
      "**Fill in ordinary forms.** In the web app you can enter your name and address, then type a signature and date.",
      "**Work offline without an account.** The desktop app runs on Mac, Windows and Linux, and its makers say it collects no usage data.",
      "**The web editor saves a copy.** Look in Downloads for the edited PDF. Your original stays where you left it.",
    ],
    bad: [
      "**Marking a word doesn’t remove it.** In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. Don’t use it on pages with photos. It can delete the whole picture.",
      "**Changing one word can move a whole list.** Bullets and indents shifted on one page after a one-word edit. PdfCraft also warns that Word export loses the layout.",
      "**Large page extractions can fail silently in the web version.** Extracting a couple hundred pages from a long PDF can produce no file and no error.",
      "**Printing takes an extra step in Agent-Native.** Print opens a PDF in your computer’s PDF viewer. Choose Print there, or use Chrome’s print dialog if you’re working in the browser.",
      "**Paper size and color can come out wrong.** Users have reported A3 instead of A4 and color pages with grayscale selected.",
      "**The command-line tool overwrites your original by default.** Pass a new filename if you want to leave the source PDF untouched.",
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
        "The grade covers rotating and deleting pages only. It says nothing about forms, text edits or redactions.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "PDF page edits (web edition)",
          cells: [
            { status: "partial", text: "Fewer than half looked right" },
            "Every file kept its page edits, but fewer than half looked right back in Acrobat. The rest either changed visually or were too close to call.",
          ],
        },
        {
          app: "Signed or certified PDFs",
          cells: [
            { status: "missing", text: "Certification broken" },
            "**Editing a signed PDF breaks its certification.** Acrobat marked a certified document invalid after its pages were changed.",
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
    body: "**This grade covers rotating and deleting pages only.** It doesn’t tell you whether a form kept its answers or whether a redacted word disappeared everywhere in the file.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
  takeaway:
    "**Choose PdfCraft for reading, filling in ordinary forms and organizing pages.** You can combine files, rearrange pages and add comments.\n\nChanging a word can shift the layout, and printing goes through your computer’s PDF viewer.\n\n**Keep Acrobat for trusted timestamps.** Adobe explains how to add one.\n\n**Don’t rely on PdfCraft to remove private details.** Don’t use it on pages with photos. It can delete the whole picture.",
  method: [
    [
      "Get installs the web edition. We checked Save with PdfCraft 0.23.2 in Agent-Native Desktop 0.2.2099 and compared the interface in the Mac apps.",
    ],
    [
      "Our 23 PDFs included three originals and 20 made from published presentations. Separately, we split a book into ten files (the pages looked the same, though a title disappeared from searchable text and a hyphen changed) and filled in three forms from the command line on Mac. In PdfCraft’s web edition, saving pages 100–300 of a 600-page PDF gave no file and no error. We read six fields per form in MuPDF. Our check accepted a match on the first character alone, so it couldn’t confirm every answer in full. We didn’t check the answers in Acrobat.",
    ],
    [
      "On December 23, 2026, we tried text editing, Word export and form filling in Acrobat Pro 26.003.22210, and all three worked. Our first attempt to create a digital ID stopped at the password step.",
    ],
    [
      "On December 26, 2026, we signed a test PDF in free Acrobat Reader 26.003.22210 for Mac without signing in. We used a certificate we created and saved to a file.",
    ],
    [
      "On December 27, we signed a separate PDF in Acrobat Pro for Mac while signed in, using a new certificate saved to a file. Both Pro and Reader marked our own signatures as valid on reopening and confirmed that the documents hadn’t changed.",
    ],
    [
      "Each signing time came from the Mac’s clock. We didn’t check whether a recipient’s software would trust either certificate.",
    ],
    [
      "We tried PdfCraft 0.23.2 for Mac and Acrobat Pro 26.003.22210 for Mac. We used PdfCraft’s command-line tool on a Mac for text edits, forms, signatures, comments and reading scans, as separate checks that are not part of the file count. We did not try columns, tables, pictures or scans in the text-edit or Word-export checks. We tested redaction in both Mac apps and with PdfCraft’s command-line tool. Other features come from the makers’ documentation. Problems on PdfCraft’s public issue list don’t affect a grade.\n\nIn PdfCraft installed through Agent-Native Desktop 0.2.2458, we marked a word and chose Apply from the … menu. Saving before Apply left the word in the PDF without warning. After Apply, searching the saved copy found no matches.",
    ],
    [
      "For compatibility we rotated the first page and deleted the second in PdfCraft’s web edition. All 23 kept both edits. 10 of 23 looked right, six failed, and for seven our AI readers couldn’t tell whether the pages matched. Those seven don’t count as passed. 16 files had clear results. An earlier A came off because it was for PdfCraft’s command-line tool, and we now test the web edition. We compared 91 of the 886 pages against the originals. PdfCraft showed a white line up to two pixels wide at the edge of some pages, and Acrobat didn’t. We had decided before counting that this line alone doesn’t fail a page. No file passed because of that, but three ended as “couldn’t tell” instead of failing. We chose the first, third, middle and last page of each document, and three pages of the shortest one. AI readers compared the originals in PdfCraft and Acrobat, and the originals with the changed copies. Adobe created PDF, so Acrobat’s Compatibility says Native. Overall leaves it out.",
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
      kind: "story",
      id: "pages",
      heading: "Can I put pages from several PDFs in the order I want?",
      blocks: [
        {
          text: [
            "**Use the thumbnails to spot duplicates and pages that are out of order.** If you scanned a page twice, ",
            {
              text: "delete the extra page and save a copy",
              href: "/apps/guides/delete-a-page-from-a-pdf/",
            },
            ". Rotating and deleting pages kept both changes in every file, though fewer than half looked identical back in Acrobat.",
          ],
        },
        {
          text: [
            "When you ",
            { text: "combine PDFs", href: "/apps/guides/combine-pdfs/" },
            ", each file gets its own bookmark, with its original bookmarks underneath. **Splitting a PDF can change its searchable text.** Split pages can look the same while dropping a title from searchable text or altering punctuation.",
          ],
        },
        {
          images: [
            {
              width: 2000,
              height: 1250,
              label: "PdfCraft",
              src: "/store-preview/guides/pdfcraft-review/organize-pdfcraft.webp",
              alt: "PdfCraft’s Organize pages view with page thumbnails, one page selected, and buttons to insert, replace and split",
            },
            {
              width: 2000,
              height: 1250,
              label: "Adobe Acrobat",
              src: "/store-preview/guides/pdfcraft-review/organize-acrobat.webp",
              alt: "Acrobat Pro’s Organize pages view with thumbnails of the same book and one page selected",
            },
          ],
        },
      ],
      clip: {
        ...acrobatOrganize,
        alt: "In PdfCraft’s web edition, dragging the green page from page two to page four moves the yellow and purple pages up.",
      },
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
      taskGuide: {
        path: "/apps/guides/fill-out-a-pdf-form/",
        task: "filling out a PDF form",
      },
      heading: "Can PdfCraft fill in and sign a form?",
      body: "**Reopen the saved copy and check each answer before you send it.** Our filled forms showed text in another reader, but we didn’t verify every character or check them in Acrobat. PdfCraft warns that some older government forms have limited support.\n\nYou can type a signature and date, as shown here. You can’t add a trusted timestamp to prove when you signed.",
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
      clip: pdfcraftForms,
    },
    {
      kind: "images",
      id: "edit-text",
      taskGuide: {
        path: "/apps/guides/edit-a-pdf-on-mac/",
        task: "editing a PDF on a Mac for free",
      },
      heading: "Can I fix a typo without disturbing the layout?",
      body: "**If you have the original, fix the typo there and export a fresh PDF.** Short, same-line edits in paragraphs and bullets kept nearby bullets and indents aligned after reopening in Preview. Wrapping a line inside a bulleted list shifted every line below it away from its bullet, and replacing a word with PdfCraft’s command-line tool also shifted bullets and indents.\n\nOn Mac, boxes mark the text you can edit. PdfCraft uses only openly licensed fonts installed on your computer, so the replacement can look different.",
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
      clip: pdfcraftEditText,
    },
    {
      kind: "images",
      id: "redaction",
      heading: "Can PdfCraft black out private information?",
      body: "**Marking a word doesn’t remove it.** In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. After Apply, searching our saved copy found no matches. Don’t use it on pages with photos. It can delete the whole picture.\n\nSaving before Apply leaves the word in the PDF without warning.\n\nAcrobat keeps the photo, though it can remove nearby words on other pages. Acrobat’s default cleanup clears hidden words more thoroughly, while turning most pages into non-selectable images.\n\nPdfCraft’s command-line tool removes the word from the page, but leaves it in bookmarks and hidden picture descriptions. Cleanup deletes the bookmarks, while picture descriptions can still keep the word.",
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
      "**Don’t rely on PdfCraft to remove private details.** PdfCraft’s makers say the desktop app collects no usage data. PdfCraft’s command-line tool removed the word from the page but left it in bookmarks and hidden picture descriptions.",
      "PdfCraft on privacy",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
    ],
    [
      "Can PdfCraft read a scanned document?",
      "**Clean English print can become searchable.** PdfCraft recognized about 95 in every 100 words in simulated scans processed from the command line. Accents can come out as question marks, so copied names and numbers can be wrong.",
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
      "Our filled forms showed text in another reader, but we didn’t verify every character or check them in Acrobat. PdfCraft only partly supports an older form type some governments use. Acrobat Pro keeps text, checkboxes and list selections editable after saving.",
    "edit-text":
      "Short, same-line edits in PdfCraft keep bullets aligned until text wraps to a new line. Replacing a word with PdfCraft’s command-line tool can shift bullets and indents, and signed files can’t be edited. Its makers warn that text editing is limited. In Acrobat Pro, changing one word kept the same line breaks.",
    "review-comments":
      "A note and a highlight we added with PdfCraft’s command-line tool showed up in another PDF reader.",
    "organize-pages":
      "Saving applies page changes right away. The web editor downloads a copy, while the command-line tool overwrites your original unless you pass a new filename.",
    "combine-pdfs":
      "PdfCraft’s command-line tool gives each combined file its own bookmark and keeps the original bookmarks underneath.",
    "searchable-scans":
      "PdfCraft can read one PDF or several selected PDFs on your computer.",
    "word-export":
      "Expect to repair the layout in Word after exporting from PdfCraft. In a simple two-page export from Acrobat Pro, basic text, line breaks and numbered lists stayed editable, though the title moved into the page header.",
    "direct-scanning":
      "Scan in a separate app first, then open the PDF in PdfCraft.",
    "ocr-corrections":
      "Acrobat flags words it’s unsure of. PdfCraft highlights them only if you install Tesseract, a free text reader.",
    "compare-versions":
      "PdfCraft shows both versions side by side but groups changes to images, comments and formatting together.",
    "accented-text-recognition":
      "PdfCraft’s built-in reader misses accents, so check names like José. Installing Tesseract, a free text reader, adds more languages.",
    "permanent-redaction":
      "In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. After Apply, searching our saved copy found no matches. Don’t use it on pages with photos. It can delete the whole picture. PdfCraft’s command-line tool removes the word from the page, but leaves it in bookmarks and hidden picture descriptions. Acrobat keeps photos, and its default cleanup clears hidden words while turning most pages into non-selectable images. Turning cleanup off leaves hidden words behind.",
    "trusted-timestamps":
      "PdfCraft can’t ask a timestamp server to verify when you signed.",
    "sign-documents":
      "Acrobat Pro and free Acrobat Reader both support certificate signing, though recipients may not trust a self-signed certificate.\n\nPdfCraft’s Mac command-line tool supports typed and certificate signatures. Its makers also list drawn signatures.",
  },
  reports: [
    {
      name: "PdfCraft",
      love: "**An alternative to paying for Acrobat** every month.",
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
