import {
  clipSlide,
  designcraftMagazine,
  designcraftPrintPdf,
  designcraftDataMerge,
} from "../clips";
import { indesignPerformance } from "../indesign-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const designcraft: AppGuide = {
  id: "designcraft",
  name: "DesignCraft",
  path: "/apps/reviews/designcraft/",
  title: "DesignCraft review: Can it replace InDesign in 2027?",
  description:
    "DesignCraft is a free alternative to InDesign for newsletters, magazines and books. It shines when you publish a PDF, but sharing editable layouts is harder.",
  intro:
    "You can lay out a newsletter in DesignCraft for free. What happens when a client asks for **the editable InDesign file** along with the PDF?",
  edition: "Reviewed December 2026 · Pre-alpha",
  choice: "A free, open-source alternative to Adobe InDesign",
  reason:
    "DesignCraft lets you lay out articles, reuse styles and publish a PDF without an Adobe subscription.",
  window: {
    src: "/store-preview/apps/designcraft.webp",
    width: 1600,
    height: 1000,
    alt: "A two-page magazine spread called Notes on the Grid in DesignCraft, with linked text columns, a pull quote and Text Frame settings on the right",
  },
  verdict: {
    intro:
      "We’d use **DesignCraft** for a newsletter we deliver as a PDF. Keep **InDesign** if a client needs an editable .indd file. If they accept IDML, check the layout in InDesign before handing it over.",
    good: [
      "**Redesign a whole issue at once.** Change a heading style once and every heading that uses it follows.",
      "**Move pictures without rebuilding the columns.** The text wraps around the picture and flows into the next linked frame.",
      "**Fast PDF exports.** We could proof a whole book again in a few seconds after a correction.",
    ],
    bad: [
      "**Save your layout yourself.** The version Agent-Native installs brings unsaved edits back after a reload or a crash, but doesn’t save the file for you.",
      "**Imported text can disappear.** We lost headings when fonts were missing, and DesignCraft skips endnotes without warning.",
      "**Missing pages.** Most layouts we sent back to InDesign as IDML changed. Some lost the first page.",
      "**Blue gradients can band in PDF/X-1a.** One user reported gray or brown bands in blue gradients exported to PDF/X-1a.",
    ],
  },
  hideOriginalGallery: true,
  slides: [
    clipSlide(designcraftMagazine),
    {
      src: "/store-preview/guides/designcraft/coastal-light.png",
      width: 1440,
      height: 900,
      alt: "A Coastal light magazine page in DesignCraft with a lighthouse photo, outlined text frames across the columns and the Paragraph Styles panel on the right",
    },
  ],
  headline: "How does DesignCraft feel next to InDesign?",
  body: "If you use InDesign, **the text frames and paragraph styles will feel familiar**. Draw a frame for each column and apply a style to keep the type consistent across the spread.",
  result:
    "Link the frames and a late edit flows straight into the next column across the spread.",
  snag: "For a book with a fixed page count, link the frames by hand. Pages that DesignCraft adds automatically can be hard to remove.",
  comparison: "Features",
  tradeoff:
    "**InDesign is better for team reviews.** You can collect everyone’s comments through a shared link and build one index across several chapters.",
  performance: indesignPerformance.summary,
  compatibility: {
    heading: "Can you send DesignCraft work back to InDesign?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Don’t count on sending a layout back to InDesign.** Most came back changed, and none with linked pictures came back intact.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Layouts sent back as IDML",
          cells: [
            { status: "partial", text: "Most changed" },
            "Colors shifted, line breaks moved, some layouts **lost the first page** and one file crashed InDesign both times we opened it.",
          ],
        },
        {
          app: "Of those, layouts with linked pictures",
          cells: [
            { status: "missing", text: "None matched" },
            "Choosing the picture folder restored missing images, but DesignCraft embedded them in the file. EPS images stayed missing.",
          ],
        },
      ],
    },
    body: "DesignCraft can export an editable IDML copy, but it **can’t save .indd**. If the layout has to match exactly, keep editing in InDesign. Colors can shift on return even when the color values stay the same.",
    evidence: {
      label: "What DesignCraft can open and save",
      href: "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose DesignCraft if you control the layout and deliver a PDF.** It’s especially handy for a recurring newsletter where you can reuse the typography and quickly proof each issue.\n\n**Keep InDesign for shared production.** You’ll avoid repairing layouts after a handoff, and your team can review the same document through a link.",
  method: [
    [
      "On a Mac, we opened Kenneth Ormandy’s proof.indd in the web edition of DesignCraft 0.22.0 installed through Get. The file had one page of text and no pictures. DesignCraft kept the page size and text and flagged two missing fonts it replaced. We edited the text, saved a .designcraft copy and reopened it in DesignCraft. The edit was still there. An eight-page brochure opened with all eight pages and its pictures. The first page matched the reference PDF. DesignCraft replaced six fonts and kept our edit after we saved and reopened its own file. Our automated session produced neither a PDF nor an IDML file. We didn’t try exporting those imported layouts by hand. On a Mac with Agent-Native Desktop 0.2.2508, we installed DesignCraft through Get, added two chapters from the file picker and reopened the exported book PDF with all eight pages. The cover image inside the exported EPUB matched the file we chose byte for byte. We checked .indd import and PDF/X with the separate 0.23.0 command-line tool. All four .indd files opened there, but each lost text: without the original fonts, text no longer fit in 24 places in one flyer, and even with the original fonts and pictures, three frames cut off text in a 28-page booklet. In a separate test, we opened the Neddy flyer from OpenPreserve in DesignCraft 0.23.0 for Linux. Four fonts were missing. We used the app’s controls to replace “Neddy” with “Proof” in one headline, saved a .designcraft copy and reopened it. The edit was still there. With substitute fonts, the app flagged overflow in all 28 blocks of text.",
    ],
    [
      "InDesign is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We could compare 16 of 20 IDML layouts. Three lacked a fair comparison and we excluded one before testing.\n\nWe changed the text once in DesignCraft, saved the layout as IDML and reopened it in InDesign by script. We compared every exported page with InDesign’s own reopened copy, allowing only the planned edit.\n\nWe used an automated comparison and two AI models. A third reading settled disagreements, twice using a model from the first pair.\n\n5 of 16 layouts passed, four from the same project. None of the nine layouts with linked pictures passed, though the pictures weren’t always the cause.\n\nThree layouts changed color and lost their color profiles, but we couldn’t establish a cause. Two lost front pages and two broke lines differently.\n\nOther layouts lost italics or paragraph spacing, or shifted a frame or picture. One crashed InDesign on both attempts.",
    ],
  ],
  original: "indesign",
  studies: {},
  activity:
    "It’s too early to know whether updates will keep coming every month.",
  stories: [
    {
      kind: "story",
      id: "missing-text",
      heading: "Does the text wrap as I move a picture?",
      blocks: [
        {
          text: [
            "**The columns reflow as you move the painting.** Lines shorten on the side it moves into and fill the space it leaves behind.",
          ],
        },
        {
          text: [
            "Linked frames save you from cutting and pasting paragraphs between pages.",
          ],
        },
        {
          text: [
            "If the page count is fixed, **check the last paragraph** after you move a picture. The columns can wrap neatly while the end of the article gets cut off.",
          ],
        },
      ],
      clip: {
        src: "/store-preview/guides/designcraft/designcraft-text-wrap-clip.mp4?v=6ef99ecf91",
        poster:
          "/store-preview/guides/designcraft/designcraft-text-wrap-clip.webp?v=7a93ccd7be",
        width: 1280,
        height: 800,
        alt: "DesignCraft with a magazine page called Ripe at last. The pointer drags a painting of fruit from the left of the page to the right and back, and the columns of text move around it.",
      },
    },
    {
      kind: "story",
      id: "open-indd",
      heading: "Can I reuse an old InDesign layout?",
      blocks: [
        {
          text: [
            "**Check where the text ends.** On Linux, our headline edit survived in the DesignCraft copy of an .indd flyer, but with substitute fonts the app flagged overflow in every block of text.",
          ],
        },
        {
          text: [
            "DesignCraft’s separate command-line tool lost text in every .indd file we tried. Even with the original fonts and pictures, our booklet had frames that cut off text. In the IDML example below, pink marks missing fonts throughout the contents page.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              detail: "InDesign PDF",
              src: "/store-preview/guides/designcraft/pdf-before-page.webp",
              width: 1280,
              height: 800,
              alt: "Page 3 of the Connected Interaction Kit booklet PDF exported from InDesign, showing a monospace contents list with red Tutorial labels and right-aligned page numbers.",
            },
            {
              label: "Opened in DesignCraft",
              detail: "IDML import",
              src: "/store-preview/guides/designcraft/designcraft-import-loss.webp",
              width: 1280,
              height: 800,
              alt: "The same booklet’s IDML file opened in DesignCraft with every contents line shaded pink for missing fonts, substituted in a sans-serif face with page numbers pushed against the right frame edge and 78 errors in the status bar.",
            },
          ],
        },
        {
          text: [
            "DesignCraft also drops endnotes without warning, and it can’t save back to .indd.",
          ],
        },
        {
          text: [
            "Ask for an IDML copy too. Check the fonts and line breaks before printing. The web edition substituted fonts in both .indd layouts we tried.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "styles",
      heading: "Can I change every heading in a newsletter at once?",
      blocks: [
        {
          text: [
            "You can **restyle a whole publication and still make exceptions.** For a newsletter, you can give every section heading a new look by editing its paragraph style.",
          ],
        },
        {
          images: [
            {
              label: "DesignCraft",
              src: "/store-preview/guides/indesign/designcraft-styles.webp",
              width: 1440,
              height: 900,
              alt: "A two-column field notes layout in DesignCraft with the Paragraph Styles panel beside the page.",
            },
          ],
        },
        {
          text: [
            "A character style gives you finer control. You can highlight a name or a quotation without changing the rest of the paragraph.",
          ],
        },
        {
          text: [
            "For a recurring logo or page number, put it on a parent page. Move it once and the change carries through to every page that uses that layout.",
          ],
        },
        {
          text: [
            "A larger headline style can push text out of its frame or leave less room beside a picture.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "data-merge",
      heading: "Can I use DesignCraft for a mailing?",
      blocks: [
        {
          text: [
            "For personalized letters or invitations, **keep using InDesign**. In the web edition of DesignCraft installed through Agent-Native, we couldn’t select our address list in Data Merge to produce individual copies.",
          ],
        },
        {
          text: [
            "DesignCraft’s separate desktop app lists CSV import, though we haven’t verified that it completes a mailing.",
          ],
        },
      ],
      clip: designcraftDataMerge,
    },
    {
      kind: "story",
      id: "print-pdf",
      heading: "Can DesignCraft make a PDF for a print shop?",
      blocks: [
        {
          text: [
            "**Yes, but pick PDF/X-1a or PDF/X-4 yourself.** Ask your printer which one they want. The Commercial Printing preset doesn’t select one for you.",
          ],
        },
        {
          text: [
            "Our PDF/X checks covered only the command-line tool. A placed PDF or RGB colors in the layout can fail its PDF/X-4 check. PDF/X-1a converts RGB automatically, though a user reported gray or brown bands in blue gradients.",
          ],
        },
      ],
      clip: designcraftPrintPdf,
    },
  ],
  notes: {
    "open-indd-files":
      "Save a DesignCraft copy and check for missing text. Our headline edit survived in the Linux app, but the flyer had overflowing text. Every .indd file we tried with the separate command-line tool lost text, even one with its original fonts. DesignCraft also drops endnotes without warning.",
    "paragraph-and-character-styles":
      "Change a style in DesignCraft and the text that uses it updates. Both apps list support for styling text that matches a pattern, such as every price.",
    "parent-pages":
      "Put page numbers and repeating artwork on a parent page to update all the pages that use it.",
    tables:
      "DesignCraft handles headers, merged cells and tables that run over several pages. Some of InDesign’s table options are missing.",
    "warnings-before-you-print-and-packaging":
      "InDesign and DesignCraft list missing fonts, missing pictures and text that doesn’t fit, and can gather everything into one folder.",
    "spelling-and-hyphenation-in-many-languages":
      "DesignCraft has an English spelling dictionary. Other languages need a dictionary you install, and hyphenation covers about two dozen languages.",
    "save-indd-files":
      "DesignCraft can’t save an .indd file. Export IDML to send a layout back to InDesign.",
    "share-a-link-for-comments":
      "InDesign can collect comments on a web link. With DesignCraft, send a PDF.",
    "see-each-ink-before-printing":
      "Both apps let you preview one ink at a time, including spot colors.",
    "epub-books":
      "In DesignCraft, use File → Export EPUB → Choose to pick a cover. Our ebook kept the original image. In the web edition, we got chapter headings into the contents by setting the heading style to export as h1, turning on Split Document in that style and splitting by export tags. Fixed pages export as pictures rather than live text.",
    "contents-indexes-and-multi-file-books":
      "In DesignCraft, choose New Book, add each chapter and use Update Numbering. Page numbers continued from one chapter to the next in our PDF. We didn’t test a shared index.",
    "personalized-copies-from-a-spreadsheet":
      "For personalized letters, use InDesign. In the version of DesignCraft you install here, Data Merge opened but we couldn’t choose an address list.",
    "indesign-plug-ins-and-scripts":
      "DesignCraft supports its own scripts and AI assistants. InDesign plug-ins and scripts won’t run there.",
    "open-and-save-idml":
      "Both apps exchange layouts through IDML, though DesignCraft drops endnotes on import without warning.",
    "text-that-flows-from-frame-to-frame":
      "Both apps carry text across linked frames. Link them by hand in DesignCraft to avoid extra pages.",
    "pdf-x-files-for-printers":
      "DesignCraft can flag RGB colors in PDF/X-4 files, and a user reported banding in blue gradients with PDF/X-1a.",
  },
  questions: [
    [
      "Can I automate a page layout?",
      "DesignCraft’s MCP server lets an AI assistant place images, lay out text frames and apply styles through the separate command-line tool. We verified those commands in the code.",
      "MCP server code",
      "https://github.com/storytold/designcraft/blob/d1cedf0989c950dabd1204e6e343b40510f42feb/crates/mcp/src/lib.rs",
    ],
    [
      "Is DesignCraft really free?",
      "**There’s no subscription or license server.** DesignCraft is open source and reports no usage tracking.",
      "DesignCraft's own summary",
      "https://github.com/storytold/designcraft#readme",
    ],
    [
      "Is DesignCraft ready for paid print work?",
      "**DesignCraft is still pre-alpha.** Most IDML layouts changed on return to InDesign. In our command-line checks, RGB colors could fail PDF/X-4 validation. A user reported banding in blue gradients with PDF/X-1a.",
      "What DesignCraft still lacks",
      "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can I open my old layouts in DesignCraft after I cancel InDesign?",
      "**Try a copy before you cancel.** The web edition kept our edits to a text template and a brochure in DesignCraft copies, but replaced missing fonts in both. Every .indd file we tried with the separate command-line tool lost text. DesignCraft drops endnotes without warning.",
      "The open report about endnotes",
      "https://github.com/storytold/designcraft/issues/3941",
    ],
    [
      "Why do my fonts look wrong in DesignCraft?",
      "**DesignCraft substitutes another font if yours is missing.** Install the original fonts and choose Reload Fonts from the Type menu, or keep a packaged layout beside its Document fonts folder.",
      "DesignCraft's font notes",
      "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#6-installed-fonts-not-always-found-f",
    ],
    [
      "Does DesignCraft save my work reliably?",
      "**The version Agent-Native installs brings unsaved edits back after a reload or a crash**, but doesn’t save the file for you. One user reported a long document that opened but wouldn’t save.",
      "The open report about saving",
      "https://github.com/storytold/designcraft/issues/3211",
    ],
    [
      "Can DesignCraft make PDF forms people fill in?",
      "**Export a regular PDF** for fillable fields, checkboxes and signatures. PDF/X files don’t support interactive forms.",
      "What DesignCraft's forms can do",
      "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
    ],
  ],
  reports: [
    {
      name: "Adobe InDesign",
      love: "**Control over long documents and good-looking text.**",
      miss: "**A better price for occasional use** and fewer crashes.",
      quotes: [
        {
          text: "All the documents I created in InDesign are as good as gone. I still have the files, but they're locked behind proprietary software that I couldn't use even if I wanted to.",
          emphasis: "locked behind proprietary software",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30521882",
        },
      ],
    },
    {
      name: "DesignCraft",
      love: "**Getting a simple layout or a fillable PDF form done** without paying.",
      miss: "**Smoother layout editing.** Adding pictures and text can cause freezes that make it hard to move frames.",
      quotes: [
        {
          text: "I've used it for a few things, mostly making form fillable pdfs with designcraft. Seems pretty cool.",
          emphasis: "Seems pretty cool",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50053116",
        },
        {
          text: "DesignCraft is also a portable app. It works fine, behaves really good.",
          emphasis: "It works fine",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50004632",
        },
        {
          text: "When inserting images and text the app starts to freeze and moving boxes are literally impossible.",
          emphasis: "the app starts to freeze",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/designcraft/issues/2855",
        },
      ],
    },
  ],
};
