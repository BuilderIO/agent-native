import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const designcraft: AppGuide = {
  id: "designcraft",
  name: "DesignCraft",
  path: "/apps/reviews/designcraft/",
  title: "DesignCraft review: Can it replace InDesign in 2027?",
  description:
    "DesignCraft suits your own flyers, menus, zines and small booklets, and it's free. Stay with InDesign for long books and paid work with a deadline.",
  edition:
    "Tested December 2026 · DesignCraft 0.23.0, web version and command-line tool",
  choice:
    "A free, open-source InDesign alternative for Mac, Windows, Linux and the browser",
  reason:
    "DesignCraft opens .indd files and works with frames, parent pages and styles much as InDesign does. It's a good home for your own small layouts, and a way into old ones without a subscription, as long as you check every page.",
  window: {
    src: "/store-preview/apps/designcraft.webp",
    width: 1600,
    height: 1000,
    alt: "A magazine spread in DesignCraft with linked text frames and the Properties panel open",
  },
  verdict: {
    intro:
      "DesignCraft suits someone who opens a layout app a few times a year: a menu, a zine, a club newsletter, or an old InDesign booklet that needs one date changed. Most of the tools you'd reach for are there, and it costs nothing. The risk is in what goes missing quietly, so it isn't ready for work you can't check page by page.",
    good: [
      "**Your old layouts open and stay editable.** DesignCraft reads .indd files without InDesign on your computer. A 28-page booklet kept its pictures, its named styles and nearly all its text.",
      "**The working tools are here.** Long text runs through linked frames, one style controls every heading, and a spreadsheet can fill in names for personalized copies.",
      "**Nobody can lock you out.** There's no subscription or license server, and the code is public. InDesign costs $22.99 a month on a yearly plan, even if you open it twice.",
    ],
    bad: [
      "**Text can vanish when you open an InDesign file.** Every file we opened lost some, though most of them were missing their fonts. DesignCraft also drops endnotes without telling you, so compare against a PDF from InDesign.",
      "**Sending work back is a gamble.** DesignCraft can't save .indd. It exports IDML for InDesign to open, but its makers say that trip isn't proven on real files.",
      "**Print files need care.** The newer PDF/X-4 failed DesignCraft's own check on our booklet because some artwork was still in RGB, or screen color. The older PDF/X-1a passed.",
    ],
  },
  slides: [
    {
      src: "/store-preview/apps/designcraft.webp",
      width: 1600,
      height: 1000,
      alt: "A magazine spread in DesignCraft with linked text frames and the Properties panel open",
      caption:
        "In DesignCraft’s built-in sample magazine, a blue line connects the text frames across the spread.",
      credit: {
        text: "DesignCraft picture by the ArtCraft team, MIT or Apache 2.0 license",
        href: "https://github.com/storytold/designcraft/tree/v0.22.0/docs/images",
      },
    },
  ],
  headline: "How does DesignCraft feel next to InDesign?",
  body: "Familiar. The tools are on the left, pages and layers are on the right, and text runs through linked frames. **If you've made a booklet in InDesign, you'll know your way around DesignCraft.** It's also very new. Its makers call it pre-alpha, and say it has had little testing on Windows and Linux.",
  result:
    "Opened with its command-line tool, DesignCraft kept the pictures, named styles and nearly all the text of a 28-page InDesign booklet. Body text mostly landed where it should, and some pages looked almost the same.",
  snag: "The line under the booklet’s headings disappeared throughout, and text was cut off in three places. Pink shadows appeared behind four drawings that weren’t in InDesign’s PDF.",
  comparison: "Features",
  tradeoff:
    "DesignCraft covers columns, linked text, styles, tables, data merge and print PDFs. **It can't save an .indd file, build one index for a whole book or collect comments through a link.** InDesign does all three.",
  compatibility: {
    heading: "Can you send DesignCraft work back to InDesign?",
    body: "Perhaps, so don't promise it. DesignCraft can't save .indd, but it can export IDML, which InDesign is meant to open. **Its makers say that trip isn't proven on real files, and we haven't finished testing it.** Try one file with the other person first, keep the original, and send a PDF so they can see how each page should look.",
    evidence: {
      label: "What DesignCraft can open and save",
      href: "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose DesignCraft for your own flyers, menus, zines and small booklets, or to get into an old .indd file.** Stay with InDesign for paid work with a deadline, for long books and for anyone who expects an .indd back.",
  feedback:
    "DesignCraft has grades for features and development. Compatibility isn't graded yet, so its overall score says “so far”. Speed and user feedback aren't graded either. We opened four InDesign files with DesignCraft's command-line tool. All four lost some text, though three of them were missing their fonts.",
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
            "Yes, .indd and IDML, but check every page. We opened a 28-page booklet with DesignCraft's command-line tool. On one page, the line under the heading disappeared, small labels pushed the text apart and the last line fell out of its frame. Other pages came much closer. **Endnotes are the bigger danger: DesignCraft drops them, text and all, without a warning.** Install the document's fonts first, or whole headings can go missing, and keep a PDF from InDesign to compare.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "missing-text",
      heading: "Will DesignCraft tell you when text doesn't fit?",
      blocks: [
        {
          text: [
            "Yes, and this is the first place to look after opening an InDesign file. A page with a missing line can still look finished. **DesignCraft's Preflight list gives you the page and the number of characters that don't fit**, along with missing fonts and pictures. Start with the errors, because the warnings run long. If text doesn't fit, make the frame taller or cut a few words. It won't tell you about lost endnotes.",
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
            "Yes, but ask the shop which kind it takes. **PDF/X-1a is the one that passed.** All 28 pages of our test booklet cleared DesignCraft's own check. One open report says it can leave gray or brown bands in pictures with blue gradients, such as skies, so look at those closely. PDF/X-4 failed because some artwork was still in RGB, or screen color. Going by DesignCraft's code, ordinary photos should pass that check, but RGB colors you pick in the layout, or RGB inside a placed PDF, can fail. The Commercial Printing preset adds marks but doesn't set either standard. We haven't sent a file to a press, so ask for a proof.",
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
            "Yes, with paragraph styles, as in InDesign. The booklet's styles came across with their names. **Change a style once and every heading that uses it follows**, on every page. The text below moves down to make room. Check the bottom of each page afterwards.",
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
      "DesignCraft’s PDF/X-4 failed its own check on our booklet because some artwork was still in RGB. Its older PDF/X-1a passed that check, though an open report shows gray or brown bands in pictures with blue gradients. Ask your printer which one they take.",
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
      "Not for anything you can't check yourself. **Its makers still call it pre-alpha**, and they list what's missing in public. For a simple flyer or booklet with a printed proof, it can do the job.",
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
      "It keeps a recovery copy of unsaved work every 30 seconds. Still, one person had a long InDesign document that opened but wouldn't save in an earlier version, and nobody has found the cause. **Before you move a long document, save it, close it and open it again.**",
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
