import { clipSlide, designcraftMagazine } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesignAlternatives: AlternativesGuide = {
  slug: "indesign",
  credits: [{ text: "Scribus picture: version 1.6.3, not the newest." }],
  lead: "You can open some old InDesign files without paying for InDesign. How much of **the layout** survives?",
  quickTake:
    "Choose **Scribus** for a new print job.\nTry **DesignCraft** on a copy of an old .indd file and check for missing text.\nKeep **InDesign** if a client needs an editable .indd file back.",
  overview:
    "Scribus has tools for checking a job before it goes to press. DesignCraft links text frames much like InDesign, but imported text can go missing.",
  original: {
    intro:
      "InDesign brings **long documents, print preparation and client reviews together** in one app.",
    review: {
      intro:
        "InDesign makes it easier to keep a book consistent across chapters and collect comments without passing copies around.",
      good: [
        "**The typesetting still stands apart.** One writer was surprised by how much better the text looked in their first PDF from InDesign.",
        "**One change reaches every page.** Adobe’s guide shows how to put page numbers on a parent page, so a whole chapter numbers itself.",
        "**Handing off to a printer is built in.** The Package command gathers the layout, linked pictures and fonts in one folder.",
      ],
      bad: [
        "**Stopping the subscription locks you out of editing in InDesign.** Save a PDF for printing and an IDML copy for other layout apps before you cancel.",
        "**Monthly billing can still mean a one-year contract.** Cancelling a yearly plan billed monthly carries an early fee if you only needed InDesign for one job.",
      ],
      quotes: [
        {
          kind: "good",
          text: "But I was blown away when I made my first PDF copy with InDesign how much better the typesetting is.",
          emphasis: "how much better the typesetting is",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35244538",
        },
        {
          kind: "bad",
          text: "All the documents I created in InDesign are as good as gone.",
          emphasis: "as good as gone",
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
          a: "Monthly payments can still commit you to a year with an early cancellation fee, as one person discovered after signing up for a single project.",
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
          a: "No, Adobe says clients can comment in a browser through a review link. You can also send a PDF.",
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
        "Scribus is a free, open-source layout app with more than twenty years of print work behind it. It’s best for **starting a book or brochure from scratch**.",
      slides: [
        {
          src: "/store-preview/guides/indesign/page-scribus.webp",
          alt: "A two-page newsletter called The Heath Post in Scribus, with photos of heather and an owl, arrows between the text frames, and lists of page objects and text styles on the right",
          caption: "In Scribus, arrows show how the text flows between frames.",
          credit: works.owl,
        },
        {
          src: "/store-preview/guides/indesign/export-scribus.webp",
          alt: "Scribus’s Save as PDF window beside the newsletter, with crop marks, registration marks, color bars and page information switched on",
          credit: works.owl,
        },
      ],
      review: {
        intro:
          "Scribus runs on Mac, Windows and Linux. Its makers recommend the stable version for production, and our print advice comes from their manual.",
        good: [
          "**Your layouts aren’t locked in.** It’s free, open source, and saves its files as plain text.",
          "**Check the job before it goes to press.** Scribus offers preflight checks, PDF/X-1a, PDF/X-3 and PDF/X-4 export, and Collect for Output to gather the layout, pictures and fonts.",
          "**Reuse a layout across a book.** Scribus supports parent pages, text styles, linked frames, tables with merged cells and a table of contents.",
        ],
        bad: [
          "**Export IDML first.** Scribus can’t open .indd files. Almost every IDML layout we tried needed repairs or opened empty. We saw wrong fonts and shapes that turned red.",
          "**You can’t send a layout back to InDesign.** It saves only its own .sla format and can’t export IDML, so skip it when a client needs an editable InDesign file.",
          "**Sharing means sending files.** Its feature list has no review links or online teamwork, so comments go through a PDF.",
        ],
        questions: [
          {
            q: "Can Scribus open my InDesign files?",
            a: "**Export an IDML copy first.** Scribus can’t read .indd files, and almost every IDML layout we tried needed repairs or opened empty.",
            sources: [
              [
                "Scribus’s manual on InDesign files",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/readme.html",
              ],
            ],
          },
          {
            q: "Is Scribus ready for paid print work?",
            a: "Its makers recommend the stable version for almost all production work. It exports PDF/X-1a, PDF/X-3 and PDF/X-4, depending on which standard your printer accepts.",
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
            a: "No, you can lay out a document for free on your own computer without an account.",
            sources: [
              [
                "Scribus’s license file",
                "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/COPYING",
              ],
            ],
          },
          {
            q: "Can Scribus make an ebook?",
            a: "Scribus exports PDF, PostScript and XPS. You’ll need another app to make an EPUB.",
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
        "**DesignCraft suits newsletters and illustrated articles** that you’ll deliver as a PDF. Its separate command-line app also lets an AI assistant lay out pages through MCP.",
      slides: [
        clipSlide({
          src: "/store-preview/guides/indesign/designcraft-sun-clip.mp4?v=b4ad0f01fe",
          poster:
            "/store-preview/guides/indesign/designcraft-sun-clip.webp?v=8acbd43e7b",
          width: 1280,
          height: 800,
          alt: "DesignCraft with a magazine spread called First light, a Japanese print of Mount Fuji. The pointer drags a red sun up from behind the mountain and back down.",
        }),
        clipSlide(designcraftMagazine),
        {
          src: "/store-preview/guides/indesign/designcraft-styles.webp",
          width: 1440,
          height: 900,
          alt: "DesignCraft 0.22.0 showing a two-column field-notes layout with the Paragraph Styles panel open beside the page",
        },
      ],
      review: {
        intro:
          "If you’re used to InDesign, you’ll recognize the text frames and paragraph styles. Check the fonts before printing. DesignCraft’s web edition substituted fonts in both the text template and the illustrated brochure we opened.",
        good: [
          "**You may be able to reuse an old .indd file** without renewing InDesign. On Linux, our headline edit survived in a DesignCraft copy, but the flyer’s text overflowed with substitute fonts.",
          "**Link text frames** so a late edit can flow into the next column without cutting and pasting.",
          "**You can make an ebook from the same layout.** Our EPUB had linked chapter headings, and DesignCraft also supports editable PowerPoint slides.",
        ],
        bad: [
          "**Install the original fonts first.** We lost headings in a leaflet when fonts were missing.",
          "**It’s still pre-alpha software.** Its makers warn that some installed fonts may not show up and that Windows and Linux have had little testing.",
          "**DesignCraft can only send IDML back to InDesign.** Most layouts changed on the way back, sometimes losing entire front pages.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've used it for a few things, mostly making form fillable pdfs with designcraft. Seems pretty cool.",
            emphasis: "Seems pretty cool",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50053116",
          },
          {
            kind: "bad",
            text: "When inserting images and text the app starts to freeze and moving boxes are literally impossible.",
            emphasis: "the app starts to freeze",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/designcraft/issues/2855",
          },
          {
            kind: "bad",
            text: "on my laptop I run Debian 13, and still use FontBase as my font manager. I can't see any installed fonts in Craft Design, but I can in Vector and Photo.",
            emphasis: "I can't see any installed fonts",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/designcraft/issues/3294",
          },
        ],
        questions: [
          {
            q: "Will my InDesign layout look the same in DesignCraft?",
            a: "**Check the text even with the original fonts installed.** In our command-line test, most pages of a booklet looked different and some frames cut off text. DesignCraft also drops endnotes without warning.",
            sources: [
              [
                "The report about missing endnotes",
                "https://github.com/storytold/designcraft/issues/3941",
              ],
            ],
          },
          {
            q: "Can I send a DesignCraft PDF to a professional printer?",
            a: "**The Commercial Printing preset alone doesn’t select PDF/X-1a or PDF/X-4.** Choose the PDF/X standard your printer accepts, and note that PDF/X-1a has a reported banding issue in blue gradients.",
            sources: [
              [
                "What DesignCraft still lacks",
                "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can I open my old InDesign files on Linux?",
            a: "DesignCraft opened our .indd flyer on Linux and saved the edited headline in its own format. **Check for overflow** before you reuse a layout. We had missing fonts and text spilled out of its frames. You may need to replace fonts and repair the layout.",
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
        "**Keep the original InDesign file.** Scribus struggled to open IDML layouts, and most files edited in DesignCraft changed when reopened in InDesign.",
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
            {
              status: "partial",
              text: "Opened our samples in the web and Linux editions",
            },
            {
              status: "partial",
              text: "Most changed on the way back to InDesign.",
            },
            {
              status: "partial",
              text: "IDML only. No layout we tried with linked pictures came back intact, though the pictures weren’t always the cause.",
            },
            "Every .indd file we tried with the command-line tool lost text. Even with the original fonts installed, our booklet had **cut-off text**.",
          ],
        },
        {
          app: "Scribus",
          cells: [
            { status: "missing", text: "Cannot open .indd" },
            {
              status: "partial",
              text: "Almost all needed repairs or opened empty",
            },
            { status: "missing", text: "Only its own .sla format" },
            "Scribus often used **the wrong fonts** even when the right ones were installed. Some shapes turned red and one layout opened empty.",
          ],
        },
      ],
      caption:
        "We checked DesignCraft layouts after editing and reopening them in InDesign. For Scribus we checked only the import because it can’t export IDML.",
    },
    body: "Some IDML files we sent back from DesignCraft **lost front pages**. Frames moved, line breaks changed and some text lost italics or paragraph spacing. One file crashed InDesign both times we opened it. Some layouts shifted color and lost their color profiles. We couldn’t tell whether losing the profiles caused the shift.\n\nChoosing the pictures’ folder in DesignCraft’s Links panel brought back missing images by embedding them, though EPS artwork stayed missing. Even with original fonts installed, frames cut off text, and DesignCraft drops endnotes without warning.",
    evidence: {
      label: "The open report about endnotes",
      href: "https://github.com/storytold/designcraft/issues/3941",
    },
  },
};
