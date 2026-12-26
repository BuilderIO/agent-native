import { clipSlide, designcraftMagazine } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesignAlternatives: AlternativesGuide = {
  slug: "indesign",
  credits: [{ text: "Scribus picture: version 1.6.3, not the newest." }],
  lead: "A magazine can look perfect as a PDF and still be a headache for the next designer. **Can a free layout app send an editable issue back to InDesign** without moving the text?",
  overview:
    "Scribus has tools for checking a job before it goes to press. DesignCraft links text frames much like InDesign, but imported text can go missing.",
  original: {
    intro:
      "InDesign brings **long documents, print preparation and client reviews together** in one app.",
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
        "InDesign makes it easier to keep a book consistent across chapters and collect comments without passing copies around.",
      good: [
        "**The typesetting still stands apart.** One writer was surprised by how much better the text looked in their first PDF from InDesign.",
        "**One change reaches every page.** Adobe’s guide shows how to put page numbers on a parent page, so a whole chapter numbers itself.",
        "**Handing off to a printer is built in.** The Package command gathers the layout, linked pictures and fonts in one folder.",
      ],
      bad: [
        "**Stopping the subscription locks you out of editing in InDesign.** Save a PDF for printing and an IDML copy for other layout apps before you cancel.",
        "**Monthly billing can still mean a one-year contract.** Check the plan length if you only need InDesign for a single job.",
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
          a: "Monthly payments can still commit you to a year, as one person discovered after signing up for a single project. Check the cancellation terms before you subscribe.",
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
          caption: "Version 1.6.3, not the newest.",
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
          "**Expect repairs when you bring over an InDesign file.** Scribus needs an IDML copy, and we saw wrong fonts, red shapes and even a blank layout.",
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
          "If you’re used to InDesign, you’ll recognize the text frames and paragraph styles. Get installs the web app, where we tried IDML but haven’t tested .indd files.",
        good: [
          "**You may be able to recover an old .indd layout without renewing InDesign.** DesignCraft’s separate command-line tool opened ours, but every layout lost text.",
          "**Text flows between frames.** When we added a line in one frame, the last line moved into the next.",
          "**You can make an ebook from the same layout.** Our EPUB had linked chapter headings, and DesignCraft also supports editable PowerPoint slides.",
        ],
        bad: [
          "**Install the original fonts first.** Missing fonts cost us three headings in a leaflet.",
          "**It’s still pre-alpha software.** Its makers warn that some installed fonts may not show up and that Windows and Linux have had little testing.",
          "**It can’t save an .indd file.** It saves its own format or IDML, so a colleague staying on InDesign still has to check an exported IDML copy.",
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
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/designcraft/issues/2855",
          },
          {
            kind: "bad",
            text: "on my laptop I run Debian 13, and still use FontBase as my font manager. I can't see any installed fonts in Craft Design, but I can in Vector and Photo.",
            emphasis: "I can't see any installed fonts",
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/designcraft/issues/3294",
          },
        ],
        questions: [
          {
            q: "Will my InDesign layout look the same in DesignCraft?",
            a: "**Check every page against a PDF**, since most pages in our booklet looked different even with the original fonts. Keep work with endnotes in InDesign because DesignCraft skips them without warning.",
            sources: [
              [
                "The report about missing endnotes",
                "https://github.com/storytold/designcraft/issues/3941",
              ],
            ],
          },
          {
            q: "Can I send a DesignCraft PDF to a professional printer?",
            a: "Ask your printer which PDF/X standard to use and request a proof before ordering a full run. The Commercial Printing preset alone doesn’t select PDF/X-1a or PDF/X-4.",
            sources: [
              [
                "What DesignCraft still lacks",
                "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can I open my old InDesign files on Linux?",
            a: "DesignCraft supports .indd import on Linux, but the Linux version has had little testing. Keep the original and check a copy page by page.",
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
        "**Keep a PDF from InDesign beside the layout**, whichever app you open it in.",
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
            {
              status: "partial",
              text: "5 of 16 came back right, 11 failed. None of the five had linked pictures, and four came from one project.",
            },
            {
              status: "partial",
              text: "IDML only. All nine layouts with linked pictures failed, though the pictures weren’t always the cause.",
            },
            "All four .indd files opened but lost text. Even with fonts installed, **three frames cut off text** in a 28-page booklet.",
          ],
        },
        {
          app: "Scribus",
          cells: [
            { status: "missing", text: "Cannot open .indd" },
            { status: "partial", text: "1 of 20 opened without mistakes" },
            { status: "missing", text: "Only its own .sla format" },
            "Of 20 IDML layouts, 15 used the wrong fonts despite having them installed, four turned shapes red and one opened empty. In all, 19 needed repairs or were empty.",
          ],
        },
      ],
      caption:
        "We judged 16 of 20 IDML layouts after editing in DesignCraft and returning to InDesign. For Scribus, we checked a separate set of 20 on opening only.",
    },
    body: "Send a sample back to InDesign before moving the whole job. Front pages disappeared, line breaks changed, frames moved and some text lost italics or spacing.\n\nOne file crashed InDesign on reopening. Colors shifted in files that had lost their color profiles, though we didn’t establish the cause.\n\nKeep the original artwork. Choosing the pictures’ folder in DesignCraft’s Links panel brought back missing pictures and embedded them, but EPS art stayed missing.\n\nCheck the last line in every frame after installing the original fonts. Keep endnotes in InDesign because DesignCraft drops them without warning.",
    evidence: {
      label: "The open report about endnotes",
      href: "https://github.com/storytold/designcraft/issues/3941",
    },
  },
};
