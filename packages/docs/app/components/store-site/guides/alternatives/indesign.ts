import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesignAlternatives: AlternativesGuide = {
  slug: "indesign",
  lead: "The menu, the catalog, the parish newsletter: once a layout lives in InDesign, you keep paying just to change a phone number. DesignCraft is free, looks familiar and can open those files. It's also very young, and a page can shift on the way in. **It's a good place for your next layout, and a risky one for tomorrow's print deadline.**",
  overview:
    "InDesign and DesignCraft both show two facing pages, with the list of pages on the right. Click into a paragraph in either one and its style and font appear there too. **We opened the same 28-page booklet in both, and DesignCraft lost a line of text on its worst page.**",
  original: {
    intro:
      "The professional standard for books, magazines, catalogs and anything else with many pages going to print.",
    slides: [
      {
        src: "/store-preview/guides/indesign/pages-indesign.webp",
        alt: "InDesign's Pages panel beside a spread from the booklet",
        caption:
          "Two facing pages of a 28-page booklet in InDesign. **The Pages panel on the right takes you to any spread.**",
        credit: {
          text: "Booklet: Connected Interaction Kit, TU Delft",
          href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
        },
      },
      {
        src: "/store-preview/guides/indesign/text-indesign.webp",
        alt: "A paragraph selected in InDesign with its paragraph styles open",
        caption:
          "Select a paragraph in InDesign and **its style, font and spacing appear on the right**.",
        credit: {
          text: "Booklet: Connected Interaction Kit, TU Delft",
          href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
        },
      },
      {
        src: "/store-preview/guides/indesign/export-indesign.webp",
        alt: "InDesign's Export Adobe PDF window over the booklet",
        caption:
          "InDesign gives you **fine control over the PDF you hand over**, from picture quality to crop marks.",
        credit: {
          text: "Booklet: Connected Interaction Kit, TU Delft",
          href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
        },
      },
    ],
    review: {
      intro:
        "InDesign shows you two facing pages, the way a reader will see them, and you place boxes of text and pictures on them. Pour in a chapter and it runs from box to box. **It feels strict at first and reassuring once the job reaches 40 pages.**",
      good: [
        "**Plain text comes out looking like a book.** One author wrote a book in Google Docs, placed the text here and was blown away by the first PDF.",
        "**One change reaches every page.** Restyle a heading once and all of them follow. Put the page number on a parent page and you never type it again.",
        "**Someone else can finish the job.** InDesign gathers the layout, pictures and fonts into one folder. A colleague or a printer can open that and carry on. Fonts from Adobe’s own library don’t get packed, so they’ll need those too.",
      ],
      bad: [
        "**Your old work is tied to Adobe’s app.** One person who moved to Linux still has a decade of files and no way to open the InDesign ones.",
        "**It misbehaves for some people.** One describes text that disappears until they move its box. Another saw underlines vanish without a warning.",
        "**It’s a lot for a one-page flyer.** Even someone who calls it the best of its kind remembers it as a pain to learn.",
      ],
      quotes: [
        {
          kind: "good",
          text: "But I was blown away when I made my first PDF copy with InDesign how much better the typesetting is.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35244538",
        },
        {
          kind: "good",
          text: "i’ve weaned myself off everything adobe except indesign, there just doesn’t seem to be an alternative w all the functionality i need",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/mollybrooks.bsky.social/post/3lryc5jiiqs2w",
        },
        {
          kind: "bad",
          text: "All the documents I created in InDesign are as good as gone.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=30521882",
        },
        {
          kind: "bad",
          text: "InDesign constantly crashes on me and does this thing now where the text just vanishes until I grab the text box and move it.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/wandawalker.bsky.social/post/3mcnjqckg6s2q",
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
          a: "It depends which plan you picked. A yearly plan that you pay monthly has a fee after the first 14 days: half of what’s left on the year. One person signed up for a single job without noticing it was a yearly plan.",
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
          a: "No. You can send a review link, and they leave comments in a browser. A PDF works too.",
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
    designcraft: {
      intro:
        "A free page layout app for Mac, Windows, Linux and the browser that follows InDesign closely.",
      slides: [
        {
          src: "/store-preview/guides/indesign/booklet-window-designcraft.webp",
          alt: "A spread from an electronics booklet open in DesignCraft, with pages and layers on the right",
          caption:
            "DesignCraft opened this 28-page InDesign booklet with its pictures and layers. **The last line on the left page no longer fits**, so it's hidden.",
          credit: {
            text: "Booklet: Connected Interaction Kit, TU Delft",
            href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
          },
        },
        {
          src: "/store-preview/guides/indesign/text-designcraft.webp",
          alt: "A paragraph selected in DesignCraft with its style, font and size on the right",
          caption:
            "Click into a paragraph in DesignCraft and **its style and font appear on the right**, ready to change.",
          credit: {
            text: "Booklet: Connected Interaction Kit, TU Delft",
            href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
          },
        },
        {
          src: "/store-preview/guides/indesign/booklet-stories-designcraft.webp",
          alt: "Two illustrated pages of the booklet in DesignCraft",
          caption:
            "The drawings and columns are in place in DesignCraft. **The pink blocks behind them aren't in the original**, and the line under the heading is missing.",
          credit: {
            text: "Booklet: Connected Interaction Kit, TU Delft",
            href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
          },
        },
        {
          src: "/store-preview/guides/indesign/preflight-designcraft.webp",
          alt: "DesignCraft's Preflight list reporting text that doesn't fit on pages 1 and 2",
          caption:
            "DesignCraft's Preflight list **tells you which pages have text that no longer fits**.",
          credit: {
            text: "Booklet: Connected Interaction Kit, TU Delft",
            href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
          },
        },
        {
          src: "/store-preview/guides/indesign/export-designcraft.webp",
          alt: "DesignCraft's Export PDF window with PDF/X-1a and PDF/X-4 in the preset list",
          caption:
            "DesignCraft can save **the PDF/X files many printers ask for**.",
          credit: {
            text: "Booklet: Connected Interaction Kit, TU Delft",
            href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
          },
        },
      ],
      review: {
        intro:
          "DesignCraft opens on the same pair of facing pages as InDesign, with pages, layers and styles down the right side. Click a paragraph and its font and style are waiting where you’d look. **It’s easy to forget how new it is, until a line of text goes missing.**",
        good: [
          "**It opens the files you already have.** We used its command-line tool to open a 28-page InDesign booklet with its fonts and pictures. Every page came in. Four looked almost identical, and most of the rest were slightly different.",
          "**It tells you where to look.** Its Preflight list names the pages where text no longer fits. Start with those, then look through the rest for smaller shifts.",
          "**You can take a layout into PowerPoint.** Its makers say it can save slides that people can edit, and ebooks too. We haven’t tried either.",
        ],
        bad: [
          "**A page can lose its last line.** That happened on the worst page of our booklet, and a printed rule went too. Compare every page with an old PDF before you print.",
          "**It’s still an early test version.** Its makers call it pre-alpha. Their own to-do list includes copy and paste failing on some Windows and Linux computers, and fonts that don’t show up.",
          "**You can’t hand back an InDesign file.** It saves its own format, or IDML, which InDesign can open. If a colleague is staying on InDesign, send them a test file first.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I'm impressed. Not perfect, but damn close and achieved exactly what I wanted it to do tonight.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/bluedonkey.mastodon.social.ap.brid.gy/post/3n3oe7ne66ms2",
          },
          {
            kind: "good",
            text: "I've used it for a few things, mostly making form fillable pdfs with designcraft. Seems pretty cool.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50053116",
          },
          {
            kind: "good",
            text: "It works fine, behaves really good.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50004632",
          },
          {
            kind: "bad",
            text: "When inserting images and text the app starts to freeze and moving boxes are literally impossible.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/designcraft/issues/2855",
          },
          {
            kind: "bad",
            text: "I can't see any installed fonts in Craft Design, but I can in Vector and Photo.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/designcraft/issues/3294",
          },
        ],
        questions: [
          {
            q: "Will my InDesign layout look the same in DesignCraft?",
            a: "It depends on the page. In our 28-page booklet, most pages looked slightly different, and text was cut off in three places. Install the original fonts first. The booklet came from a public collection the makers used while building this feature, so your files may do worse.",
            sources: [
              [
                "The booklet we used",
                "https://github.com/id-studiolab/Connected-Interaction-Kit",
              ],
            ],
          },
          {
            q: "Can I send a DesignCraft PDF to a professional printer?",
            a: "It depends on the job. It can save PDF/X-4 and PDF/X-1a, two formats printers ask for, but you have to pick one yourself. If you’ve placed other PDFs or SVGs on the page, it won’t convert their colors for print. Ask for a proof first, as we haven’t had one printed.",
            sources: [
              [
                "What DesignCraft still lacks",
                "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can I open my old InDesign files on Linux?",
            a: "Yes, DesignCraft runs on Linux and reads .indd files. Treat it as a rescue, not a perfect copy: check each page and save your new version in DesignCraft’s own format.",
            sources: [
              [
                "DesignCraft’s project page",
                "https://github.com/storytold/designcraft#readme",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Will your InDesign files open?",
    body: "They should open, but expect to fix some text. All four of the files we tried lost some text, and in some, whole headings disappeared. Three were opened without their original fonts. **Check the pictures, then the end of every text frame.**\n\n**Text can fall off the end.** If a line grows a little, the last words may no longer fit in the frame. They aren't printed and they aren't in the PDF. DesignCraft's Preflight list shows where this happens, so **read that list before you send anything.**\n\n**Missing fonts make it worse.** Without the original font, DesignCraft picks another one, and whole headings can vanish because they no longer fit. Put the document's fonts beside it in a folder called \"Document fonts\", or install them first.\n\n**Endnotes disappear.** DesignCraft drops them when it opens an InDesign or IDML file, text and all, and doesn't warn you. The report is still open. **If your document has endnotes, keep it in InDesign for now.**\n\n**Small things inside text shift.** Icons and labels that sit in a line of text can push the lines apart. Shadows and glows turn into pictures in the PDF.\n\n**There's no way back to .indd.** To return a job to an InDesign user, export IDML, the exchange format InDesign can open. Ask them to check it before you rely on it, because DesignCraft's makers haven't proven that trip on real files. If a client expects the finished .indd file, stay with InDesign.",
    evidence: {
      label: "The open report about endnotes",
      href: "https://github.com/storytold/designcraft/issues/3941",
    },
  },
  credits: [
    {
      text: "Connected Interaction Kit booklet: TU Delft, layout and graphic design by Adriaan Bernstein, Frederik Ueberschär and Yeun Kim, CERN Open Hardware Licence",
      href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
    },
  ],
};
