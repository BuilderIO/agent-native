import { clipSlide } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesignAlternatives: AlternativesGuide = {
  slug: "indesign",
  credits: [
    {
      text: "Scribus picture: This is Scribus 1.6.3, not the newest version.",
    },
    {
      text: "DesignCraft pictures: DesignCraft 0.22.0 on the web, including our own layout with Paragraph Styles open.",
    },
  ],
  lead: "Your menu needs a new price, but your InDesign subscription has expired. **Scribus** and **DesignCraft** are both free. Which one can open your old layout, and can either still send the job to the printer?",
  overview:
    "Scribus’s makers recommend its stable version for almost all production work. DesignCraft’s makers still call theirs pre-alpha. Scribus can’t open .indd files. In version 1.6.3, 19 of the 20 layouts we tried in InDesign’s exchange format, IDML, arrived with mistakes or empty. DesignCraft can open InDesign files, but a heading can disappear if the original font is missing. Neither app can save an .indd file.",
  original: {
    intro:
      "The professional standard for books, magazines, catalogs and anything else with many pages going to print.",
    slides: [
      {
        src: "/store-preview/workflows/indesign-window.webp",
        width: 2804,
        height: 2156,
        alt: "A page of colored circles and squares in InDesign, with one square selected and its settings on the right",
      },
    ],
    review: {
      intro:
        "InDesign shows two facing pages at a time. You can follow a chapter from one text frame to the next and see how a change affects the rest of the book.",
      good: [
        "**The type makes a difference.** One writer was surprised by how much better the text looked in their first PDF from InDesign.",
        "**One change reaches every page.** Adobe’s guide shows how to put page numbers on a parent page. Apply it to a whole chapter and the pages number themselves.",
        "**Hand off the whole job.** Adobe’s guide says the Package command gathers the layout, linked pictures and fonts in one folder. Check that your printer has the fonts you used.",
      ],
      bad: [
        "**You need a subscription to keep editing in InDesign.** Save a PDF for printing and an IDML copy for other layout apps before you cancel.",
        "**Paying monthly can still mean signing up for a year.** Check the plan length if you only need InDesign for one job.",
      ],
      quotes: [
        {
          kind: "good",
          text: "But I was blown away when I made my first PDF copy with InDesign how much better the typesetting is.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35244538",
        },
        {
          kind: "bad",
          text: "All the documents I created in InDesign are as good as gone.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=30521882",
        },
      ],
      link: [
        "Visit Adobe InDesign",
        "https://www.adobe.com/products/indesign.html",
      ],
      questions: [
        {
          q: "Can I use InDesign free for one project?",
          a: "Yes, if you can finish it in seven days. That’s how long the free trial lasts, and then it becomes a paid plan unless you cancel.",
          sources: [
            [
              "InDesign’s plans",
              "https://www.adobe.com/products/indesign/plans.html",
            ],
          ],
        },
        {
          q: "Does it cost anything to cancel InDesign early?",
          a: "It can. One person chose monthly payments for a single project and only realized later that the plan ran for a year. Check the cancellation terms on your plan before you sign up.",
          sources: [
            [
              "Adobe on cancelling",
              "https://helpx.adobe.com/account/individual/terms-policies-and-regulations/adobe-subscription-terms.html",
            ],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=26789056",
            ],
          ],
        },
        {
          q: "Does my client need InDesign to check a layout?",
          a: "No. Adobe says you can send a review link so your client can comment in a browser. A PDF works too.",
          sources: [
            [
              "Adobe on review links",
              "https://helpx.adobe.com/sg/indesign/desktop/collaborate-and-review/share-and-collaborate/share-for-review-overview.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    scribus: {
      intro:
        "Scribus is a free, open-source page layout program for Mac, Windows and Linux with more than twenty years of print work behind it.",
      slides: [
        {
          src: "/store-preview/guides/indesign/page-scribus.webp",
          alt: "A two-page newsletter called The Heath Post in Scribus, with photos of heather and an owl, arrows between the text frames, and lists of page objects and text styles on the right",
          caption: "This is Scribus 1.6.3, not the newest version.",
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Heath: Kees, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
            license: "https://creativecommons.org/licenses/by/2.0/",
          },
        },
        {
          src: "/store-preview/guides/indesign/export-scribus.webp",
          alt: "Scribus’s Save as PDF window beside the newsletter, with crop marks, registration marks, color bars and page information switched on",
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Heath: Kees, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
            license: "https://creativecommons.org/licenses/by/2.0/",
          },
        },
      ],
      review: {
        intro:
          "Scribus gives you pages, frames and styles in a traditional desktop window. Its makers recommend the stable version for almost all production work. We made the newsletter in the pictures with it and opened 20 InDesign layouts. The rest comes from its makers’ manual and feature list.",
        good: [
          "**It’s free, and so is its code.** Its files are plain text too, so your layouts aren’t locked in.",
          "**It’s built for the printer.** Its makers list the three common PDF types for printers (PDF/X-1a, PDF/X-3 and PDF/X-4) and a check for problems before you export. Collect for Output gathers the layout, linked pictures and fonts in one folder.",
          "**The everyday layout tools are there.** Its feature list has pages you design once and reuse, text styles, tables with merged cells, text that flows from frame to frame and a table of contents.",
        ],
        bad: [
          "**Expect to repair your InDesign layouts.** Scribus can’t open .indd files, so export IDML from InDesign first. We opened 20 IDML layouts in Scribus 1.6.3 with their fonts installed, and only a one-page book cover came in without mistakes. Fifteen showed text in the wrong font, four had shapes turned red, and one was empty.",
          "**It can’t save a layout for InDesign.** It has its own .sla format and can’t save IDML either. If a client needs an editable InDesign file back, don’t switch for that job.",
          "**Sharing means sending files.** Its feature list has no review links or online teamwork. Send a PDF for comments.",
        ],
        questions: [
          {
            q: "Can Scribus open my InDesign files?",
            a: "Not .indd files. In InDesign, export the layout as IDML and open that in Scribus. Expect repairs: only one of the 20 layouts we tried in version 1.6.3 came in without mistakes. Compare every page with a PDF from InDesign before you change anything.",
            sources: [
              [
                "Scribus’s manual on InDesign files",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/readme.html",
              ],
            ],
          },
          {
            q: "Is Scribus ready for paid print work?",
            a: "Its makers recommend the stable version for almost all production work. Ask your printer which kind of PDF/X they take, and check a printed proof.",
            sources: [
              ["Scribus’s download page", "https://www.scribus.net/downloads/"],
              [
                "Scribus’s Collect for Output manual",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/collect4output.html",
              ],
              [
                "Scribus’s 1.6.x data sheet",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
              ],
            ],
          },
          {
            q: "Does Scribus cost anything, or need an account?",
            a: "No. It’s free and works with files on your own computer; making a layout needs no account.",
            sources: [
              [
                "Scribus’s license file",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/COPYING",
              ],
            ],
          },
          {
            q: "Can Scribus make an ebook?",
            a: "Not an EPUB. Its export list has PDF, PostScript and XPS. Use a separate app for the ebook.",
            sources: [
              [
                "Scribus’s 1.6.x data sheet",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
              ],
            ],
          },
        ],
      },
    },
    designcraft: {
      intro:
        "A free page layout app for Mac, Windows, Linux and the browser that follows InDesign closely.",
      slides: [
        clipSlide({
          src: "/store-preview/guides/indesign/designcraft-sun-clip.mp4?v=b4ad0f01fe",
          poster:
            "/store-preview/guides/indesign/designcraft-sun-clip.webp?v=8acbd43e7b",
          width: 1280,
          height: 800,
          alt: "DesignCraft with a magazine spread called First light, a Japanese print of Mount Fuji. The pointer drags a red sun up from behind the mountain and back down.",
          caption: "This is DesignCraft 0.22.0 on the web.",
        }),
        {
          src: "/store-preview/guides/indesign/designcraft-styles.webp",
          width: 1440,
          height: 900,
          alt: "DesignCraft 0.22.0 showing a two-column field-notes layout with the Paragraph Styles panel open beside the page",
        },
      ],
      review: {
        intro:
          "We tried DesignCraft’s 0.22.0 web edition, which Get installs. We opened .indd files with its 0.23.0 command-line tool.",
        good: [
          "**You can reopen an old layout without renewing InDesign.** DesignCraft’s command-line tool opened all three layouts we tried without their fonts, though each lost some text.",
          "**Text flows from one frame to the next.** Add a line in the first frame in the web edition and its last line moves into the second frame.",
          "**You can make an ebook with a linked table of contents.** In the 0.22.0 web edition, both our chapters appeared in the contents after we set the heading style to h1, checked Split Document and split the book by export tags. DesignCraft’s guide also lists editable PowerPoint slides.",
        ],
        bad: [
          "**A missing font can cost you a heading.** Without its fonts, a leaflet lost three headings in the command-line tool. Compare every page with a PDF from InDesign.",
          "**It’s still an early test version.** Its makers call it pre-alpha. They say some installed fonts may not show up and that Windows and Linux have had little testing.",
          "**You can’t save an .indd file.** It saves its own format, or IDML, which InDesign can open. If a colleague is staying on InDesign, send them a test file first.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've used it for a few things, mostly making form fillable pdfs with designcraft. Seems pretty cool.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50053116",
          },
          {
            kind: "bad",
            text: "When inserting images and text the app starts to freeze and moving boxes are literally impossible.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/designcraft/issues/2855",
          },
          {
            kind: "bad",
            text: "on my laptop I run Debian 13, and still use FontBase as my font manager. I can't see any installed fonts in Craft Design, but I can in Vector and Photo.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/designcraft/issues/3294",
          },
        ],
        questions: [
          {
            q: "Will my InDesign layout look the same in DesignCraft?",
            a: "A 28-page booklet opened in DesignCraft’s command-line tool looked slightly different on most pages, with text cut off in three places. Install the original fonts first, then compare the last line of each text frame with a PDF from InDesign. If you use endnotes, keep the layout in InDesign. DesignCraft’s importer skips them without warning.",
            sources: [
              [
                "The report about missing endnotes",
                "https://github.com/storytold/designcraft/issues/3941",
              ],
            ],
          },
          {
            q: "Can I send a DesignCraft PDF to a professional printer?",
            a: "Ask the printer which PDF/X standard to use. DesignCraft’s guide says the Commercial Printing preset alone doesn’t select PDF/X-1a or PDF/X-4. Ask for a proof before ordering the full run.",
            sources: [
              [
                "What DesignCraft still lacks",
                "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can I open my old InDesign files on Linux?",
            a: "DesignCraft’s makers list Linux support and .indd import. They also say Linux has had little testing. Keep the original and check a copy page by page.",
            sources: [
              [
                "DesignCraft’s project page",
                "https://github.com/storytold/designcraft#readme",
              ],
              [
                "What DesignCraft still lacks",
                "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "scribus",
      name: "Scribus",
      icon: "scribus.png",
      href: "https://www.scribus.net/",
      action: "Visit Scribus",
    },
  ],
  compatibility: {
    heading: "Will your InDesign files open?",
    table: {
      takeaway:
        "Keep a PDF from InDesign beside the layout, whichever app you open it in.",
      columns: [
        ".indd files in",
        "IDML layouts",
        "Save back for InDesign",
        "What to expect",
      ],
      rows: [
        {
          app: "DesignCraft",
          cells: [
            { status: "partial", text: "Opens via command-line tool" },
            { status: "partial", text: "5 of 16 came back right" },
            { status: "partial", text: "IDML only, no .indd" },
            "All four .indd files we tried opened but lost some text. Endnotes are dropped without a warning. A heading can disappear when the font is missing.",
          ],
        },
        {
          app: "Scribus",
          cells: [
            { status: "missing", text: "Cannot open .indd" },
            { status: "partial", text: "1 of 20 opened without mistakes" },
            { status: "missing", text: "Only its own .sla format" },
            "Export IDML from InDesign first, then expect repairs: 15 of 20 layouts showed text in the wrong font even with fonts installed.",
          ],
        },
      ],
      caption:
        "In DesignCraft’s 0.22.0 web edition, we opened IDML, made an edit and saved it back for InDesign. We chose 20 layouts, but four have no result. In Scribus 1.6.3, we only opened the layouts, because it can’t save IDML.",
    },
    body: "Of the eleven IDML layouts that failed in DesignCraft, three shifted colors, two lost front pages, two broke lines differently, one moved a frame or picture, one brought italic words back upright, one lost the space between paragraphs, and one crashed InDesign both times we opened the file DesignCraft saved. In the three layouts where colors shifted, the color values didn’t change, but the returned files are missing their color profile. We didn’t test whether that causes the shift.\n\n**Take extra care with linked pictures.** All nine judged layouts with linked pictures failed, not always because of the pictures. None of the five that passed had any, and four of those five come from the same project.\n\nLinked pictures show as missing at first. Choose their folder once in the Links panel to bring them back. They’re then saved inside the file instead of linked to your picture files. EPS pictures stayed missing in our test.\n\n**Check the end of each text frame.** When we opened a flyer without its fonts, text no longer fit in 24 places. If the last few words are missing, enlarge the frame or shorten the text before exporting a PDF.\n\n**Endnotes disappear.** DesignCraft's importer skips them in .indd and IDML files without warning. Keep work that depends on endnotes in InDesign.\n\n**DesignCraft can’t save .indd.** To send an editable layout back, export IDML and ask your colleague to check it in InDesign before you commit to the job.",
    evidence: {
      label: "The open report about endnotes",
      href: "https://github.com/storytold/designcraft/issues/3941",
    },
  },
};
