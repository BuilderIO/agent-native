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
    "DesignCraft is free for page layout. Its command-line tool opened our InDesign files, but a leaflet lost three headings without its original fonts.",
  intro:
    "InDesign users will recognize the text frames and paragraph styles. The real work starts when you bring an old layout over and need to check that every line still fits.",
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
      "DesignCraft covers the occasional layout: a menu, a zine, a club newsletter, or an old InDesign booklet that needs one date changed. Check each page against the original because imported text can disappear without warning.",
    good: [
      "**You can reopen old work.** Keep the originals to compare the text, as we did when DesignCraft’s command-line tool opened an InDesign flyer and leaflet.",
      "**Text flows between linked frames.** In the web edition, adding a line to the first frame moves the overflow into the next one.",
      "**You can use it without a subscription.** DesignCraft is free and open source, while InDesign’s US annual plan costs $22.99 a month.",
    ],
    bad: [
      "**Check every heading.** DesignCraft’s command-line tool lost three headings in a leaflet without its original fonts, and the importer skips endnotes without warning.",
      "**Sending work back is a gamble.** DesignCraft can’t save .indd, so it uses IDML for the return trip, where only 5 of the 16 layouts we could judge came back right in InDesign.",
      "**Ask your printer for a proof.** Check skies and other gradients because one user saw gray or brown bands in blue gradients in PDF/X-1a files.",
    ],
  },
  slides: [clipSlide(designcraftMagazine)],
  headline: "How does DesignCraft feel next to InDesign?",
  body: "**If you know InDesign, you’ll recognize the text frames and the Paragraph Styles panel.** Link two frames and the story flows from one to the next as you type.",
  result:
    "The difference shows up when you add pages. DesignCraft’s makers warn that automatic page creation can leave extra pages that are hard to remove, so link frames by hand if the page count matters.",
  snag: "**Check imported text against the original.** An InDesign layout can open in DesignCraft with lines missing.",
  comparison: "Features",
  tradeoff:
    "DesignCraft’s desktop guide describes mailings from a CSV file, but the 0.22.0 web edition never opened the file picker. **You still need InDesign to save .indd files, build one index across several chapters or collect comments through a link.**",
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
    body: "**Check the colors against a PDF of the original.** Three layouts changed color even though the color values stayed the same.\n\nThe files came back without their color profiles. We don’t know whether that caused the shift.\n\nIn the web edition (0.22.0) that Get installs, we could judge 16 of 20 layouts. Three lacked a fair comparison and we left one out before testing.\n\n**If your colleague needs an .indd file, keep the job in InDesign.** DesignCraft can export IDML, the format InDesign uses to exchange layouts.",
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
      id: "missing-text",
      heading: "How well does DesignCraft handle a long article?",
      blocks: [
        {
          text: [
            "**DesignCraft makes it easy to rearrange an illustrated article.** The columns wrap around the painting as it moves from one side of this page to the other.",
          ],
        },
        {
          text: [
            "When a story runs onto another page, link the text frames. In the 0.22.0 web edition, adding a line at the top pushed the extra text into the next frame.",
          ],
        },
        {
          text: [
            "For a whole book, allow time to check the page count. DesignCraft’s makers warn that adding pages automatically can leave extra ones that are hard to remove.",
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
      id: "styles",
      heading: "How easy is it to restyle a layout?",
      blocks: [
        {
          text: [
            "**One style change can update every heading that uses it.** In the 0.22.0 web edition, we could also give a single word its own style without changing the rest of the paragraph.",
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
            "The catch is space. Larger headings push the article down, so check the last line of each column before you print.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "open-indd",
      heading: "Can I reuse an old InDesign layout?",
      blocks: [
        {
          text: [
            "**A flyer is easy to check, but allow extra time for a booklet.** DesignCraft’s 0.23.0 command-line tool opened all four .indd files we tried, but each lost some text.",
          ],
        },
        {
          text: [
            "Without the original fonts, text no longer fit in 24 places in one flyer. Even with the right fonts and pictures, three frames cut off text in a 28-page booklet.",
          ],
        },
        {
          text: [
            "Compare each page with a PDF of the original and check the endnotes separately. The importer skips them without warning.",
          ],
        },
        {
          text: [
            "In the 0.22.0 web edition that Get installs, we tried IDML files only. We haven’t checked whether it opens .indd files.",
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
            "**Keep your mailing in InDesign if you need personalized copies today.** In DesignCraft’s 0.22.0 web edition, Data Merge wouldn’t let us choose our CSV file, so it made no copies.",
          ],
        },
        {
          text: [
            "DesignCraft’s desktop guide describes importing a CSV. We haven’t tried that edition for a mailing, so test a few addresses before committing to a print run.",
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
            "**Yes, but don’t send a full print run without a proof.** Ask the print shop whether it takes PDF/X-1a or PDF/X-4, because the Commercial Printing preset alone doesn’t select either standard.",
          ],
        },
        {
          text: [
            "DesignCraft’s code shows that RGB colors in a layout or a placed PDF can fail its PDF/X-4 check, and a user reported bands in blue gradients with PDF/X-1a. For weekly client work, stick with InDesign until the printer approves a DesignCraft proof.",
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
      "Can I automate a page layout?",
      "With DesignCraft’s separate command-line app, an AI assistant can use MCP to lay out text frames, apply styles and place pictures. We checked the code without running the server.",
      "MCP server code",
      "https://github.com/storytold/designcraft/blob/d1cedf0989c950dabd1204e6e343b40510f42feb/crates/mcp/src/lib.rs",
    ],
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
