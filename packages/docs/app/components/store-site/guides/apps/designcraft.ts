import { clipSlide } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const designcraft: AppGuide = {
  id: "designcraft",
  name: "DesignCraft",
  path: "/apps/reviews/designcraft/",
  title: "DesignCraft review: Can it replace InDesign in 2027?",
  description:
    "DesignCraft suits your own flyers, menus, zines and small booklets, and it's free. Stay with InDesign for long books and paid work with a deadline.",
  intro:
    "Can you update an old InDesign flyer without paying for another year? DesignCraft opens .indd files for free, but you’ll need to check what happened to the type.",
  edition:
    "December 2026 · We tried the 0.22.0 web edition that Get installs and DesignCraft’s 0.23.0 command-line tool.",
  choice:
    "A free, open-source InDesign alternative for Mac, Windows, Linux and the browser",
  reason:
    "DesignCraft can open an old .indd layout without a subscription. It suits projects you can check page by page and deliver as a PDF.",
  window: {
    src: "/store-preview/guides/designcraft/designcraft-text-wrap-clip.webp",
    width: 1280,
    height: 800,
    alt: "A magazine page called Ripe at last in DesignCraft, with a still life painting and columns of text wrapped around it",
  },
  verdict: {
    intro:
      "DesignCraft suits someone who opens a layout app a few times a year: a menu, a zine, a club newsletter, or an old InDesign booklet that needs one date changed. Most of the tools you'd reach for are there, and it costs nothing. The risk is in what goes missing quietly, so it isn't ready for work you can't check page by page.",
    good: [
      "**You can reopen old work.** DesignCraft’s command-line tool opened a flyer and a leaflet saved in InDesign. Keep the originals so you can compare the text.",
      "**Text flows between linked frames.** In the 0.22.0 web edition, we added a line near the top of the first frame. Its last line moved into the second frame.",
      "**You can use it without a subscription.** DesignCraft is free and open source. InDesign’s US annual plan costs $22.99 a month.",
    ],
    bad: [
      "**Check every heading.** A leaflet opened without its original fonts lost three headings in DesignCraft’s command-line tool. The importer also skips endnotes without warning.",
      "**Sending work back is a gamble.** DesignCraft can't save .indd. It exports IDML for InDesign to open, but its makers say that trip isn't proven on real files.",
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
      caption: "This is DesignCraft 0.22.0 on the web.",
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
    "DesignCraft’s command-line tool opened all four InDesign files we tried, from a one-page flyer to a 28-page booklet.",
  snag: "All four layouts lost some text. Even with the booklet’s original fonts and pictures, text was cut off in three frames.",
  comparison: "Features",
  tradeoff:
    "**For personalized mailings, use the desktop app.** DesignCraft’s guide shows how Data Merge fills a layout from a CSV file. In the 0.22.0 web edition, Select Data Source opened no file picker, so we couldn’t choose our CSV. Data Merge made no copies. **Stay with InDesign if you need to save .indd files, build one index across several chapters or collect comments through a link.**",
  compatibility: {
    heading: "Can you send DesignCraft work back to InDesign?",
    body: "**5 of 16 layouts passed.** Of the eleven that failed, three shifted colors, two lost front pages, two broke lines differently, one moved a frame or picture, one brought italic words back upright, one lost the space between paragraphs, and one crashed InDesign both times we opened the file DesignCraft saved.\n\nInDesign had opened its own exchange copy of that last layout normally just before the second crash. We couldn’t compare the pages.\n\nIn the three layouts where colors shifted, the color values in the files did not change, but the returned files are missing their color profile. We didn’t test whether that causes the shift.\n\nFour of the five layouts that passed come from the same project. None of the five layouts that passed had linked pictures, and all nine judged layouts with linked pictures failed, not always because of the pictures.\n\nLinked pictures show as missing at first. Choose their folder once in the Links panel to bring them back. They’re then saved inside the file instead of linked to your picture files. EPS pictures stayed missing in our test.\n\nWe tested DesignCraft 0.22.0, the web edition Get installs. The desktop app is not part of this count.\n\nOf the 20 layouts in the set, 16 are in the count. Three are not judged because InDesign’s own reference copy leaves out over half of a page or over half of the text, and we left one out before the test because we may not take pictures of it.\n\n**If your colleague needs an .indd file, keep the job in InDesign.** DesignCraft can export IDML, the format InDesign uses to exchange layouts. Send one sample along with a PDF and ask your colleague to check the text and pictures in InDesign before you move the rest.",
    evidence: {
      label: "What DesignCraft can open and save",
      href: "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose DesignCraft for your own flyers, menus, zines and small booklets, or to get into an old .indd file.** Stay with InDesign for paid work with a deadline, for long books and for anyone who expects an .indd back.",
  method: [
    [
      "InDesign sets the standard for its own files, so we didn’t measure its A for compatibility.",
    ],
    [
      "InDesign saved each layout as an IDML exchange file, unless it already came with one. We opened that file in DesignCraft’s web edition, made one planned text change and saved it again as IDML. InDesign opened the files by script; we didn’t open them by hand. It exported every page in the same run. An automatic check compared the files, and two AI models compared the pages. A layout passed only if the check and both models found nothing but the planned change. If only one model found a fault, a third reading decided. For two layouts, that reading came from the same model as one of the first two. InDesign crashed on one layout DesignCraft saved, so there were no pages to compare. 5 of 16 layouts passed.",
    ],
  ],
  credits: [
    {
      text: "Pictures: DesignCraft 0.22.0 on the web, including our own layout with Paragraph Styles open.",
    },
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
            "DesignCraft reads .indd and IDML. **Compare the last line in each frame with your original.** When we used the command-line tool to open a flyer without its fonts, text no longer fit in 24 places. The importer also skips endnotes without warning.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "missing-text",
      heading: "How do you find missing text?",
      blocks: [
        {
          text: [
            "**Keep a PDF of the original open beside the layout.** Check the last few words in each frame. If the text runs past the bottom, make the frame taller or shorten the text. Check endnotes separately.",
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
            "Ask the print shop whether it takes PDF/X-1a or PDF/X-4. **The Commercial Printing preset alone doesn’t select either standard.** DesignCraft’s code shows that RGB colors in a layout or a placed PDF can fail its PDF/X-4 check. A user reported bands in blue gradients with PDF/X-1a. Ask for a proof before the full run.",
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
            "Yes. **Change a paragraph style once and every heading that uses it follows.** In the 0.22.0 web edition, we enlarged a heading and applied the same style to a second heading. A character style let us underline just one word. Check the bottom of the page afterwards, since larger headings push the text below them down.",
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
