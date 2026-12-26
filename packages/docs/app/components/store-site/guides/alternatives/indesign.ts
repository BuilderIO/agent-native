import { clipSlide, designcraftMagazine } from "../clips";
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
  lead: "**Scribus is the safer free choice for new print work, while DesignCraft is the free alternative whose command-line tool opened .indd files.** Neither can replace InDesign if a client expects an editable InDesign file back.",
  overview:
    "**Scribus** has more than twenty years of print work behind it, and its makers recommend its stable version for production. **DesignCraft** follows InDesign more closely and makes ebooks, but its makers still call it pre-alpha. Neither saves .indd files, and both struggle with InDesign layouts you bring over.",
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
        "InDesign is still the standard for long print runs and shared agency files, where the free apps here leave gaps.",
      good: [
        "**The typesetting still stands apart.** One writer was surprised by how much better the text looked in their first PDF from InDesign.",
        "**One change reaches every page.** Adobe’s guide shows how to put page numbers on a parent page, so a whole chapter numbers itself.",
        "**Handing off to a printer is built in.** Adobe’s guide says the Package command gathers the layout, linked pictures and fonts in one folder.",
      ],
      bad: [
        "**Stopping the subscription locks you out of editing in InDesign.** Save a PDF for printing and an IDML copy for other layout apps before you cancel.",
        "**Monthly billing can still mean a one-year contract.** Check the plan length if you only need InDesign for a single job.",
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
          "Scribus is the established choice for new print work, though its layout and print features here come from its makers’ manual rather than hands-on use.",
        good: [
          "**Your layouts aren’t locked in.** It’s free, open source, and saves its files as plain text.",
          "**Its manual covers print handoff.** Its makers list the three common PDF types for printers (PDF/X-1a, PDF/X-3 and PDF/X-4), a preflight check before export, and Collect for Output to gather the layout, pictures and fonts.",
          "**Core layout tools are documented.** Its feature list covers reusable parent pages, text styles, tables with merged cells, linked text frames and a table of contents.",
        ],
        bad: [
          "**InDesign layouts rarely arrive intact.** Scribus can’t open .indd files, and only 1 of 20 IDML layouts opened without mistakes (15 showed the wrong font even with fonts installed, four turned shapes red, and one was empty).",
          "**You can’t send a layout back to InDesign.** It saves only its own .sla format and can’t export IDML, so skip it when a client needs an editable InDesign file.",
          "**Sharing means sending files.** Its feature list has no review links or online teamwork, so comments go through a PDF.",
        ],
        questions: [
          {
            q: "Can Scribus open my InDesign files?",
            a: "Not .indd files. Export IDML from InDesign first and open that in Scribus, though 19 of 20 layouts arrived with mistakes or empty.",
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
          "DesignCraft feels closest to InDesign and is the only free alternative here whose command-line tool opened .indd files, though Get installs its 0.22.0 web edition rather than that 0.23.0 command-line tool.",
        good: [
          "**Old .indd files can be rescued without renewing Adobe.** Its command-line tool opened all four InDesign layouts we tried, though all four lost some text.",
          "**Text flows between frames.** In the web edition, adding a line in one frame pushes its last line into the next, much as in InDesign.",
          "**Ebooks are built in.** The web edition exported an EPUB with linked chapter headings, and DesignCraft’s guide also lists editable PowerPoint slides.",
        ],
        bad: [
          "**Missing fonts can drop whole headings.** Without its fonts, a leaflet lost three headings in the command-line tool, so install the original fonts before reopening an old layout.",
          "**It’s still pre-alpha software.** Its makers warn that some installed fonts may not show up and that Windows and Linux have had little testing.",
          "**It can’t save an .indd file.** It saves its own format or IDML, so a colleague staying on InDesign still has to check an exported IDML copy.",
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
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/designcraft/issues/2855",
          },
          {
            kind: "bad",
            text: "on my laptop I run Debian 13, and still use FontBase as my font manager. I can't see any installed fonts in Craft Design, but I can in Vector and Photo.",
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/designcraft/issues/3294",
          },
        ],
        questions: [
          {
            q: "Will my InDesign layout look the same in DesignCraft?",
            a: "Expect small shifts. Even with its fonts installed, a 28-page booklet looked slightly different on most pages and cut off text in three places in DesignCraft’s command-line tool. Endnotes are skipped without warning, so keep layouts with endnotes in InDesign.",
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
    body: "**Sending a DesignCraft layout back to InDesign is still a gamble.** Failures among the 11 IDML layouts included shifted colors (their saved files were missing their color profile, though we didn’t test whether that caused the shift), lost front pages, different line breaks, moved frames, lost italics or spacing, and one file that crashed InDesign on reopening. All nine judged layouts with linked pictures failed, though not always because of the pictures; none of the five that passed had linked pictures, and four of those five came from the same project.\n\n**Relinking pictures embeds them, and EPS art stayed missing.** Linked pictures start out missing until you choose their folder in the Links panel, after which they are saved inside the file. Without the original fonts, text can clip quietly at the end of a frame, and endnotes disappear without warning.",
    evidence: {
      label: "The open report about endnotes",
      href: "https://github.com/storytold/designcraft/issues/3941",
    },
  },
};
