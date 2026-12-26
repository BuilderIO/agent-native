import { clipSlide } from "../clips";
import { indesignPerformance } from "../indesign-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const designcraft: AppGuide = {
  id: "designcraft",
  name: "DesignCraft",
  path: "/apps/reviews/designcraft/",
  title: "DesignCraft review: Can it replace InDesign in 2027?",
  description:
    "DesignCraft is free for page layout. Its command-line tool opened our InDesign files, but a leaflet lost three headings without its original fonts.",
  intro:
    "Can you update an old InDesign flyer without paying for another year? DesignCraft opens .indd files for free, but you’ll need to check what happened to the type.",
  edition:
    "December 2026 · We tried the 0.22.0 web edition that Get installs and DesignCraft’s 0.23.0 command-line tool.",
  choice:
    "A free, open-source InDesign alternative for Mac, Windows, Linux and the browser",
  reason:
    "DesignCraft can open an old .indd layout without a subscription. It works for projects you can check page by page and deliver as a PDF.",
  window: {
    src: "/store-preview/guides/designcraft/designcraft-text-wrap-clip.webp",
    width: 1280,
    height: 800,
    alt: "A magazine page called Ripe at last in DesignCraft, with a still life painting and columns of text wrapped around it",
  },
  verdict: {
    intro:
      "DesignCraft covers the occasional layout: a menu, a zine, a club newsletter, or an old InDesign booklet that needs one date changed. It’s free, but imported text can go missing without warning. Check each page against the original.",
    good: [
      "**You can reopen old work.** DesignCraft’s command-line tool opened a flyer and a leaflet saved in InDesign. Keep the originals so you can compare the text.",
      "**Text flows between linked frames.** In the web edition, adding a line to the first frame moves the overflow into the next one.",
      "**You can use it without a subscription.** DesignCraft is free and open source. InDesign’s US annual plan costs $22.99 a month.",
    ],
    bad: [
      "**Check every heading.** A leaflet opened without its original fonts lost three headings in DesignCraft’s command-line tool. The importer also skips endnotes without warning.",
      "**Sending work back is a gamble.** DesignCraft can’t save .indd. It exports IDML for InDesign to open, but only 5 of the 16 layouts we could judge came back right.",
      "**Ask your printer for a proof.** One report describes gray or brown bands in blue gradients in PDF/X-1a files. Check skies and other smooth changes of color.",
    ],
  },
  slides: [
    clipSlide({
      src: "/store-preview/guides/designcraft/designcraft-text-wrap-clip.mp4?v=6ef99ecf91",
      poster:
        "/store-preview/guides/designcraft/designcraft-text-wrap-clip.webp?v=7a93ccd7be",
      width: 1280,
      height: 800,
      alt: "DesignCraft with a magazine page called Ripe at last. The pointer drags a painting of fruit from the left of the page to the right and back, and the columns of text move around it.",
    }),
    {
      src: "/store-preview/guides/indesign/designcraft-styles.webp",
      width: 1440,
      height: 900,
      alt: "DesignCraft 0.22.0 showing a two-column field-notes layout with the Paragraph Styles panel open beside the page",
    },
  ],
  headline: "How does DesignCraft feel next to InDesign?",
  body: "**How you hand off the layout matters.** If a colleague needs to edit it in InDesign, send an IDML copy and a PDF so they can check the layout.",
  result:
    "You can reopen an old .indd file without renewing InDesign. DesignCraft’s command-line tool opened all four we tried, from a one-page flyer to a 28-page booklet.",
  snag: "All four layouts lost some text. Even with the booklet’s original fonts and pictures, text was cut off in three frames.",
  comparison: "Features",
  tradeoff:
    "**For personalized mailings, start in the desktop app.** DesignCraft’s guide shows how Data Merge fills a layout from a CSV file. In the 0.22.0 web edition, Select Data Source opened no file picker, so we couldn’t choose our CSV. **You still need InDesign to save .indd files, build one index across several chapters or collect comments through a link.**",
  performance: indesignPerformance.summary,
  compatibility: {
    heading: "Can you send DesignCraft work back to InDesign?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Send one IDML sample with a PDF and have it checked in InDesign before moving the rest.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Layout sent back as IDML (web edition)",
          cells: [
            { status: "partial", text: "5 of 16 passed" },
            "Of the eleven failures: three shifted colors, two lost front pages, two broke lines differently, one moved a frame or picture, one turned italic words upright, one lost the space between paragraphs, and one crashed InDesign both times we opened it. Four of the five passes come from the same project.",
          ],
        },
        {
          app: "Layout with linked pictures",
          cells: [
            { status: "missing", text: "0 of 9 passed" },
            "The pictures weren’t always the reason. They show as missing at first. Point DesignCraft at their folder once and they come back, saved inside the file instead of linked. EPS pictures stayed missing in our test.",
          ],
        },
      ],
    },
    body: "**Check the colors against a PDF of the original.** Three layouts changed color even though the color values stayed the same. The files came back without their color profiles. We don’t know whether that caused the shift.\n\nWe used the web edition (0.22.0) that Get installs. Of 20 layouts, we could judge 16. Three lacked a fair comparison and we left one out before testing.\n\n**If your colleague needs an .indd file, keep the job in InDesign.** DesignCraft can export IDML, the format InDesign uses to exchange layouts.",
    evidence: {
      label: "What DesignCraft can open and save",
      href: "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose DesignCraft for your own flyers, menus, zines and small booklets, or to get into an old .indd file.** Stay with InDesign for paid work with a deadline, for long books and for anyone who expects an .indd back.",
  method: [
    [
      "InDesign is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "InDesign saved each layout as an IDML exchange file, unless it already came with one. We opened that file in DesignCraft’s web edition, made one planned text change and saved it again as IDML. InDesign opened the files by script; we didn’t open them by hand. It exported every page in the same run. An automatic check compared the files, and two AI models compared the pages. A layout passed only if the check and both models found nothing but the planned change. If only one model found a fault, a third reading decided. For two layouts, that reading came from the same model as one of the first two. InDesign crashed on one layout DesignCraft saved, so there were no pages to compare. 5 of 16 layouts passed.",
    ],
  ],
  original: "indesign",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "open-indd",
      heading: "Can DesignCraft open InDesign files?",
      blocks: [
        {
          text: [
            "**The 0.23.0 command-line tool opened all four .indd files we tried.** We used IDML in the 0.22.0 web edition that Get installs. We haven’t tried .indd files there. Install the original fonts first. In a flyer we opened without them, text no longer fit in 24 places. The importer also skips endnotes without warning.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "missing-text",
      heading: "How much checking does an old layout need?",
      blocks: [
        {
          text: [
            "**Check the last line of every text frame against a PDF of the original.** All four layouts we opened with DesignCraft’s 0.23.0 command-line tool lost some text. Even with the original fonts and pictures, three frames in a 28-page booklet cut off text.",
          ],
        },
        {
          text: [
            "For a few missing words, make the frame taller or shorten the copy. For a longer story, link it to another frame. In a sample we made in the 0.22.0 web edition, the first frame ended at “04 Bridge”. Linking a second frame brought back “05 Creek” and the rest of the list. When we added a line at the top, “04 Bridge” moved into the second frame too.",
          ],
        },
        {
          text: [
            "Linking frames won’t recover endnotes that the importer skipped. Check those separately.",
          ],
        },
        {
          images: [
            {
              label: "DesignCraft",
              detail: "before linking",
              src: "/store-preview/guides/designcraft/flow-overset.png",
              alt: "The first text frame in our sample ends at 04 Bridge. The rest of the list is cut off.",
              width: 1440,
              height: 900,
            },
            {
              label: "DesignCraft",
              detail: "after linking",
              src: "/store-preview/guides/designcraft/flow-linked.png",
              alt: "The linked second frame starts with 05 Creek and continues to 10 Ridge.",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "print-pdf",
      heading: "Can DesignCraft make a PDF for a print shop?",
      blocks: [
        {
          text: [
            "**Yes, but don’t send a full print run without a proof.** Ask the print shop whether it takes PDF/X-1a or PDF/X-4, because the Commercial Printing preset alone doesn’t select either standard. DesignCraft’s code shows that RGB colors in a layout or a placed PDF can fail its PDF/X-4 check, and a user reported bands in blue gradients with PDF/X-1a. If you print for clients every week, InDesign is the safer choice.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "styles",
      heading: "Can you change every heading at once in DesignCraft?",
      blocks: [
        {
          text: [
            "**Yes, if the headings share a paragraph style.** In the 0.22.0 web edition, we changed a paragraph style to Heading 1 at 22 points. We then applied that same style to “06 Meadow”. Now we can change both headings by editing Heading 1 once.",
          ],
        },
        {
          text: [
            "For a single word, use a character style instead. We underlined “Harbor” without underlining the rest of the line. After enlarging headings, check the bottom of each page for text that no longer fits.",
          ],
        },
        {
          images: [
            {
              label: "DesignCraft",
              detail: "heading style",
              src: "/store-preview/guides/designcraft/para-updated.png",
              alt: "DesignCraft shows the paragraph style renamed Heading 1 and set to 22 points.",
              width: 1440,
              height: 900,
            },
            {
              label: "DesignCraft",
              detail: "same style applied again",
              src: "/store-preview/guides/designcraft/second-heading.png",
              alt: "The line 06 Meadow now uses Heading 1 in the same sample layout.",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "data-merge",
      heading: "Can I make a personalized copy for each name in a spreadsheet?",
      blocks: [
        {
          text: [
            "**We couldn’t make even one copy in the 0.22.0 web edition.** In Window > Utilities > Data Merge, we chose Select Data Source. No file picker opened for our CSV. Creating a merged document failed with both All records and Single record.",
          ],
        },
        {
          text: [
            "For a mailing, start in the desktop app, where DesignCraft’s guide describes importing a CSV. Try a few names first so you can check that the longest one fits.",
          ],
        },
        {
          images: [
            {
              label: "DesignCraft",
              detail: "choosing the CSV",
              src: "/store-preview/guides/designcraft/merge-load.png",
              alt: "The Data Merge panel asks for data through the control channel instead of offering a file picker.",
              width: 1440,
              height: 900,
            },
            {
              label: "DesignCraft",
              detail: "trying to create copies",
              src: "/store-preview/guides/designcraft/merge-create.png",
              alt: "Create Merged Document reports that a data source is required. No copies were created.",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
    },
  ],
  notes: {
    "open-and-save-idml":
      "IDML is the exchange format for moving a layout between the two. DesignCraft’s makers say the return trip isn’t proven on real files, and it drops endnotes when it opens one.",
    "text-that-flows-from-frame-to-frame":
      "Both can run one story through linked frames. DesignCraft’s makers say its automatic page creation can leave extra pages that are hard to delete, so link frames by hand.",
    "pdf-x-files-for-printers":
      "DesignCraft’s PDF/X-4 check can flag RGB colors in a layout or a placed PDF. One user reported gray or brown bands in blue gradients with PDF/X-1a. Ask your printer for a proof.",
  },
  questions: [
    [
      "Is DesignCraft really free?",
      "Yes. It's open source, with no subscription, no license server and no usage tracking.",
      "DesignCraft's own summary",
      "https://github.com/storytold/designcraft#readme",
    ],
    [
      "Is DesignCraft ready for paid print work?",
      "Start with a small job you can proof yourself. **Its makers still call it pre-alpha.** Check a printed copy before you order a full run, especially if the design has gradients.",
      "What DesignCraft still lacks",
      "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can I open my old layouts in DesignCraft after I cancel InDesign?",
      "Yes, but not perfectly. DesignCraft reads .indd files without InDesign on your computer. **Before you cancel, save a PDF of each layout you care about**, so you can see what moved or went missing. Do it first for anything with endnotes, because DesignCraft loses them.",
      "The open report about endnotes",
      "https://github.com/storytold/designcraft/issues/3941",
    ],
    [
      "Why do my fonts look wrong in DesignCraft?",
      "DesignCraft swaps in another font when it can't find yours. Install the fonts, then choose Reload Fonts from the Type menu. If InDesign packaged your file, **keep it in the same folder as Document fonts** and DesignCraft will use those.",
      "DesignCraft's font notes",
      "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#6-installed-fonts-not-always-found-f",
    ],
    [
      "Does DesignCraft save my work reliably?",
      "**Only when you press Save.** The version Get installs doesn’t keep unsaved work. DesignCraft’s notes describe a recovery copy every 30 seconds for its desktop app. One user reported a long layout that opened but wouldn’t save in an earlier version. **Before you move a long document, save a copy, close it and open it again.**",
      "The open report about saving",
      "https://github.com/storytold/designcraft/issues/3211",
    ],
    [
      "Can DesignCraft make PDF forms people fill in?",
      "Yes. DesignCraft's documentation lists text fields, check boxes, menus and signature fields, and one user says it's mostly what they use it for. Forms don't work in PDF/X files, so export a regular PDF instead.",
      "What DesignCraft's forms can do",
      "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
    ],
  ],
  reports: [
    {
      name: "Adobe InDesign",
      love: "**Control over long documents and good-looking text.**",
      miss: "**A fair price for occasional use, and fewer crashes.** One person still has their InDesign files but can no longer open them.",
      quotes: [
        {
          text: "All the documents I created in InDesign are as good as gone. I still have the files, but they're locked behind proprietary software that I couldn't use even if I wanted to.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30521882",
        },
      ],
    },
    {
      name: "DesignCraft",
      love: "**Getting a simple layout or a fillable PDF form done** without paying.",
      miss: "**Font handling and basic editing that always work.** These come from its public list of known problems, not from the reports counted here.",
      quotes: [
        {
          text: "I've used it for a few things, mostly making form fillable pdfs with designcraft. Seems pretty cool.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50053116",
        },
        {
          text: "DesignCraft is also a portable app. It works fine, behaves really good.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50004632",
        },
        {
          text: "When inserting images and text the app starts to freeze and moving boxes are literally impossible.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/designcraft/issues/2855",
        },
      ],
    },
  ],
};
