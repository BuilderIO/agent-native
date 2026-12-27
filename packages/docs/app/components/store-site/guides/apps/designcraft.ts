import { clipSlide, designcraftMagazine } from "../clips";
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
    "A magazine article fits its last column exactly. **Will the whole story still fit** when another designer reopens the layout in InDesign?",
  edition: "Reviewed December 2026 · Pre-alpha",
  choice: "A free, open-source alternative to Adobe InDesign",
  reason:
    "DesignCraft lets you lay out articles, reuse styles and publish a PDF without an Adobe subscription.",
  window: {
    src: "/store-preview/guides/designcraft/designcraft-text-wrap-clip.webp",
    width: 1280,
    height: 800,
    alt: "A magazine page called Ripe at last in DesignCraft, with a still life painting and columns of text wrapped around it",
  },
  verdict: {
    intro:
      "A magazine article fits its last column exactly. **Will the whole story still fit** when another designer reopens the layout in InDesign?",
    good: [
      "**Redesign a whole issue at once.** Change a heading style once and every heading that uses it follows.",
      "**Move pictures without rebuilding the columns.** The text wraps around the picture and flows into the next linked frame.",
      "**Fast PDF exports.** We could proof a whole book again in a few seconds after a correction.",
    ],
    bad: [
      "**Imported text can disappear.** We lost headings when fonts were missing, and DesignCraft skips endnotes without warning.",
      "**Unreliable InDesign handoffs.** Only 5 of 16 layouts came back to InDesign intact.",
      "**Check gradients before printing.** One user saw gray or brown bands in blue gradients in a PDF/X-1a file.",
    ],
  },
  hideOriginalGallery: true,
  slides: [clipSlide(designcraftMagazine)],
  headline: "How does DesignCraft feel next to InDesign?",
  body: "If you use InDesign, **the text frames and paragraph styles will feel familiar**. Draw a frame for each column and apply a style to keep the type consistent across the spread.",
  result:
    "Link the frames and a late edit can flow into the next column. You can also move a picture across the page and watch the text wrap around it.",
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
        "For an editable handoff, send a sample with a PDF so your colleague can see exactly how the pages should look.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Layouts sent back as IDML",
          cells: [
            { status: "partial", text: "5 of 16 passed" },
            "Colors shifted, line breaks moved, **two layouts lost their first page**, and one exported file crashed InDesign on opening.",
          ],
        },
        {
          app: "Of those, layouts with linked pictures",
          cells: [
            { status: "missing", text: "0 of 9 passed" },
            "Choosing the picture folder restored missing images, but DesignCraft embedded them in the file. EPS images stayed missing.",
          ],
        },
      ],
    },
    body: "**You can send an editable copy, but you can’t save an InDesign .indd file.** DesignCraft exports IDML, which InDesign can open.\n\nIf the layout has to match exactly, keep editing in InDesign. Colors can shift on return even when the color values stay the same.",
    evidence: {
      label: "What DesignCraft can open and save",
      href: "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose DesignCraft if you control the layout and deliver a PDF.** It’s especially handy for a recurring newsletter where you can reuse the typography and quickly proof each issue.\n\n**Keep InDesign for shared production.** You’ll avoid repairing layouts after a handoff, and your team can review the same document through a link.",
  method: [
    [
      "We used DesignCraft 0.22.0 for the web, the version available here. We checked .indd import and PDF/X with the separate 0.23.0 command-line tool. All four .indd files opened there, but each lost text: without the original fonts, text no longer fit in 24 places in one flyer, and even with the original fonts and pictures, three frames cut off text in a 28-page booklet.",
    ],
    [
      "InDesign is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We could compare 16 of 20 IDML layouts. Three lacked a fair comparison and we excluded one before testing.\n\nWe changed the text once in DesignCraft, saved the layout as IDML and reopened it in InDesign by script. We compared every exported page with InDesign’s own reopened copy, allowing only the planned edit.\n\nWe used an automated comparison and two AI models. A third reading settled disagreements, twice using a model from the first pair.\n\nFive layouts passed, four from the same project. None of the nine layouts with linked pictures passed, though the pictures weren’t always the cause.\n\nThree layouts changed color and lost their color profiles, but we couldn’t establish a cause. Two lost front pages and two broke lines differently.\n\nOther layouts lost italics or paragraph spacing, or shifted a frame or picture. One crashed InDesign on both attempts.",
    ],
  ],
  original: "indesign",
  studies: {},
  activity:
    "DesignCraft shipped an update in November, **the only full month behind its A**. It’s too early to know whether updates will keep coming every month.",
  stories: [
    {
      kind: "story",
      id: "missing-text",
      heading: "How well does DesignCraft handle a long article?",
      blocks: [
        {
          text: [
            "**You can move a picture even after the article is laid out.** Watch the columns narrow on one side of the painting and fill the space it leaves behind.",
          ],
        },
        {
          text: [
            "Linked frames save you from cutting and pasting paragraphs between pages. When we added a line at the top, the extra text carried straight on into the next frame.",
          ],
        },
        {
          text: [
            "An article can still run out of room at the end of the last frame. Check the last sentence after a big edit, especially when the page count is fixed.",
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
            "**Expect to repair missing text.** DesignCraft’s separate import tool can open .indd files, but every one we tried lost text.",
          ],
        },
        {
          text: [
            "Missing fonts cause widespread text overflow, and frames can still cut off text even when the original fonts and pictures are installed.",
          ],
        },
        {
          text: [
            "Save a PDF before you give up access to InDesign so you can check each page. Keep a separate copy of any endnotes, which DesignCraft drops without warning.",
          ],
        },
        {
          text: [
            "If you use the app from this page, ask for an IDML copy too. That’s the format we verified there.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "styles",
      heading: "How easy is it to restyle a layout?",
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
            "Check the fit after changing a style. A bigger headline may leave less room for the picture or the opening paragraph.",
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
            "**For personalized letters or invitations, keep using InDesign.** We couldn’t select our address list in DesignCraft’s Data Merge, so we couldn’t produce the individual copies.",
          ],
        },
        {
          text: [
            "If you have the separate desktop app, try a few addresses first. It lists CSV import, but we haven’t verified that it completes a mailing.",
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
            "**Yes, but ask the printer which PDF standard they accept.** You need to choose PDF/X-1a or PDF/X-4 yourself, even with the Commercial Printing preset.",
          ],
        },
        {
          text: [
            "A placed PDF or a layout with RGB colors can fail the PDF/X-4 check. If you use PDF/X-1a, order a proof first, especially for skies or other smooth gradients.",
          ],
        },
      ],
    },
  ],
  notes: {
    "open-indd-files":
      "DesignCraft converts InDesign files as it opens them and silently drops endnotes. All four files we opened lost text, and three were missing fonts.",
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
      "Both apps export EPUB. In DesignCraft, both chapters appeared in the contents once we marked headings as h1, enabled Split Document and split by export tags. In DesignCraft, fixed pages become pictures, so check the reading order separately.",
    "contents-indexes-and-multi-file-books":
      "DesignCraft can join chapters into a book and make one table of contents. It can’t build one index across the book.",
    "personalized-copies-from-a-spreadsheet":
      "Both apps call this Data Merge. You can’t choose a spreadsheet here, so use InDesign or DesignCraft’s separate desktop app for a mailing.",
    "indesign-plug-ins-and-scripts":
      "DesignCraft supports its own scripts and AI assistants. InDesign plug-ins and scripts won’t run there.",
    "open-and-save-idml":
      "Both apps exchange layouts through IDML. Keep a separate copy of your endnotes because DesignCraft drops them on import.",
    "text-that-flows-from-frame-to-frame":
      "Both apps carry text across linked frames. Link them by hand in DesignCraft to avoid extra pages.",
    "pdf-x-files-for-printers":
      "DesignCraft can flag RGB colors in PDF/X-4 files. Check gradients on a printed proof before ordering a full run.",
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
      "**DesignCraft is still in pre-alpha.** Start with a small job and check a printed proof before you commit to a full run.",
      "What DesignCraft still lacks",
      "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can I open my old layouts in DesignCraft after I cancel InDesign?",
      "**Save PDF copies before you cancel** so you can spot missing text or changed line breaks. The separate import tool can read .indd files without InDesign installed, but we haven’t tried opening them in the app available here.",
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
      "**Save manually and reopen a copy before you commit to a long project.** The app available here loses unsaved edits, and one user reported a long document that opened but wouldn’t save.",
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
      miss: "**A fair price for occasional use, and fewer crashes.** One person still has their InDesign files but can no longer open them.",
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
      miss: "**Smoother editing.** One user described the app freezing while they added pictures and text, making it hard to move frames.",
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
