import { cadcraftMenu, clipSlide } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const autocadAlternatives: AlternativesGuide = {
  slug: "autocad",
  lead: "**You can keep the drawing and still lose parts of the sheets you need to print.** What will your client get when you switch from AutoCAD?",
  quickTake:
    "**AutoCAD** for editable DWG and sheet sets across files. **CADCraft** for solo DXF plans. **LibreCAD** for a free sheet that reuses symbols.",
  overview:
    "CADCraft’s web edition can’t open DWGs or attach linked drawings, though its documentation says the desktop app can do both. On Linux, LibreCAD and QCAD Community couldn’t open the DWGs we tried, and both lost sheet content when we saved a DXF.",
  original: {
    intro:
      "Keep AutoCAD for **editable DWGs, linked drawings and sets of sheets** that span several files.",
    good: "**Keep the drawing in DWG.** When a client wants an editable AutoCAD file back, you can work in the original format. Autodesk’s eTransmit tool bundles the drawing with its linked files.",
    bad: "**The subscription adds up.** One US seat is $2,095 a year. The 2D-only AutoCAD LT is $540, and eligible students and teachers can use AutoCAD free.",
    slides: [
      {
        src: "/store-preview/guides/autocad/office-plan-autocad.webp",
        alt: "An office floor plan in AutoCAD for Mac with rows of desks, green chairs selected, and a palette of repeated shapes",
        source:
          "https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-WhatsNew/files/GUID-81FF4C76-6077-4D2B-9081-250BDBEA645D.htm",
        width: 1186,
        height: 668,
      },
    ],
    review: {
      intro:
        "If you already know the shortcuts, you can **start a line or trim a wall without reaching for a menu**.",
      good: [
        "**Keep the drawing in DWG.** When a client wants an editable AutoCAD file back, you can work in the original format. Autodesk’s eTransmit tool bundles the drawing with its linked files.",
        "**Draw from the keyboard.** One user likes how AutoCAD lets them type commands as they draw.",
        "**Manage sheets across drawings.** Autodesk’s Sheet Set Manager groups the sheets for a whole project, even when they live in separate files.",
      ],
      bad: [
        "**The subscription adds up.** One US seat is $2,095 a year. The 2D-only AutoCAD LT is $540, and eligible students and teachers can use AutoCAD free.",
        "**Learning the commands takes time.** One new user still felt lost after two days of tutorials.",
      ],
      quotes: [
        {
          emphasis: "love the keyboard/commandline integration",
          text: "I personally love the keyboard/commandline integration of AutoCAD, makes for an efficient and 'tactile' workflow",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=38884667",
          kind: "good",
        },
        {
          emphasis: "I still felt overwhelmed",
          text: "I tried learning the basics of AutoCAD but after 2 days of tutorials I still felt overwhelmed.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46338806",
          kind: "bad",
        },
      ],
      link: [
        "Visit AutoCAD",
        "https://www.autodesk.com/products/autocad/overview",
      ],
      questions: [
        {
          q: "Can I pay for just one month of AutoCAD?",
          a: "**Yes.** Autodesk lists a monthly US subscription at $260. The lower monthly figure on the annual plan is an average over the year.",
          sources: [
            [
              "Autodesk’s US pricing",
              "https://www.autodesk.com/products/autocad/buy",
            ],
          ],
        },
        {
          q: "How do I send a DWG with the drawings it links to?",
          a: "**eTransmit packages the drawing with its dependencies**, including linked references.",
          sources: [
            [
              "Autodesk on drawing packages",
              "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0C34FD41-C06A-4CEE-B5C6-D783A1774062.htm",
            ],
          ],
        },
        {
          q: "Can I ask for a DXF that QCAD Community can read?",
          a: "**Yes.** Ask the AutoCAD user to save a DXF copy and choose the 2000 version. QCAD calls this R15.",
          sources: [
            [
              "AutoCAD Save As",
              "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E2CEA3F2-43CA-41D0-A2C6-BACF2229715A.htm",
            ],
            ["QCAD formats", "https://qcad.org/en/features/"],
          ],
        },
      ],
    },
  },
  apps: {
    cadcraft: {
      intro:
        "CADCraft suits **standalone DXF plans**. You’ll recognize the command line below the drawing and the Properties panel on the right.",
      good: "**Show a plan at scale.** CADCraft’s guide shows how to put a scaled view of a drawing on a sheet.",
      bad: "**It’s still pre-alpha, first released in October 2026.** Its makers advise against using it for client work.",
          "**The version you get here needs DXF for AutoCAD drawings.** It can’t open DWGs and has no autosave, so closing the tab can lose unsaved work.",
      slides: [
        {
          src: "/store-preview/guides/cadcraft/twin-vent.png",
          width: 1440,
          height: 900,
          alt: "Our sample plate in CADCraft with the left circle selected and its radius of 49 shown on the right",
        },
        clipSlide(cadcraftMenu),
        {
          src: "/store-preview/guides/autocad/plan-cadcraft.webp",
          width: 1559,
          height: 899,
          alt: "A small floor plan in CADCraft with its dimensions, and the list of layers beside it",
        },
      ],
      review: {
        intro:
          "Agent-Native installs CADCraft’s web edition, which works from DXF. The desktop app is the edition documented for DWG files and linked drawings.",
        good: [
          "**Show a plan at scale.** CADCraft’s guide describes how to set the scale of a view on a sheet. You can keep the drawing itself at full size.",
          "**Fill a panel without covering the holes.** The pattern on our panel printed in black and stayed editable in the saved DXF.",
        ],
        bad: [
          "**It’s still pre-alpha, first released in October 2026.** Its makers advise against using it for client work.",
          "**The version you get here needs DXF for AutoCAD drawings.** It can’t open DWGs and has no autosave, so closing the tab can lose unsaved work.",
          "**Linked drawings need the desktop app.** The web app rejected a DWG attachment and opened a linked DXF in a separate tab instead of showing it in the plan.",
          "**AutoCAD plot styles don’t carry over.** CADCraft can’t read binary CTB or STB files, which control how lines look on paper.",
        ],
        quotes: [
          {
            emphasis: "my daily driver for my own projects",
            text: "Less features, sure, but it does everything I need, other than .dwg write support. It's now my daily driver for my own projects, and I expect this will be the last year I pay my AutoCAD license for commercial work.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50802425",
            kind: "good",
          },
          {
            emphasis: "exactly what our profession is missing",
            text: "I drive it through the MCP bridge, and the agent-first approach is exactly what our profession is missing.",
            source: "GitHub, 2026, on using an AI agent",
            url: "https://github.com/storytold/cadcraft/issues/748",
            kind: "good",
          },
          {
            emphasis: "switching between layouts stops working",
            text: "Drawings with several layouts saved by CADCraft as DWG open in AutoCAD 2026, but switching between layouts stops working. In CADCraft the same file works.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/cadcraft/issues/3451",
            kind: "bad",
          },
          {
            emphasis: "quite illegible quite quickly",
            text: "A lack of anti-aliasing makes the text labels quite illegible quite quickly.",
            source: "GitHub, 2026, on zooming out",
            url: "https://github.com/storytold/cadcraft/issues/3098",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Which CADCraft edition should I use for a DWG?",
            a: "**Use the desktop app on a copy.** The browser edition needs a DXF. CADCraft’s makers say the desktop app can drop some objects when it saves a DWG.",
            sources: [
              [
                "CADCraft file formats",
                "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
              ],
              [
                "CADCraft’s known limits",
                "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Will my AutoLISP routines run in CADCraft?",
            a: "**Some AutoLISP routines may need changes.** CADCraft’s roadmap lists Visual LISP, custom dialogs written in DCL and reactors as unfinished.",
            sources: [
              [
                "CADCraft’s roadmap",
                "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
              ],
            ],
          },
          {
            q: "Does CADCraft back up a DWG before replacing it?",
            a: "**Yes, for a desktop quick save.** CADCraft’s notes say QSAVE asks before replacing a DWG and keeps the old file as a .bak copy.",
            sources: [
              [
                "CADCraft’s save warning",
                "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
              ],
            ],
          },
        ],
      },
    },
    librecad: {
      intro:
        "LibreCAD is a free 2D drafting app for **plans you can exchange as DXF**.",
      good: "**Use DXF to work with individual layers.** Our house plan kept its separate glazing layer.",
      bad: "**None of our five DWGs opened** in LibreCAD’s basic importer, including both older R14 drawings.",
      slides: [
        {
          src: "/store-preview/guides/librecad-review/house.webp",
          alt: "A three-bedroom home with labeled rooms and a carport in LibreCAD, with glazing highlighted in the Layer Tree",
          credit: works.floorplan,
        },
        {
          src: "/store-preview/guides/librecad-review/library.webp",
          alt: "The Library Browser in LibreCAD beside a plan with three round planting symbols down the right margin",
        },
        {
          src: "/store-preview/guides/librecad-review/sheet.webp",
          alt: "LibreCAD’s monochrome preview shows the furnished River House plan on one sheet",
        },
      ],
      review: {
        intro: "",
        good: [
          "**Use DXF to work with individual layers.** Our house plan kept its separate glazing layer.",
          "**Edit a symbol once to update every copy.** All three copies of our plant symbol kept the new ring in the saved drawing.",
        ],
        bad: [
          "**None of our five DWGs opened** in LibreCAD’s basic importer, including both older R14 drawings.",
          "**Both named sheets disappeared.** LibreCAD kept the floor plan but replaced the sheets with one empty layout.",
        ],
        quotes: [
          {
            emphasis: "No account, no background service",
            text: "No account, no background service, completely gratis.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48769098",
            kind: "good",
          },
          {
            emphasis: "great for 2d work",
            text: "Also, librecad is great for 2d work, house plans, projected profile views etc.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41516801",
            kind: "good",
          },
          {
            emphasis: "couldn't even open my dwg",
            text: "The LibreCAD couldn't even open my dwg as it was some newer version.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49107377",
            kind: "bad",
          },
          {
            emphasis: "lacks powerful grouping and block functions",
            text: "LibreCAD still lacks powerful grouping and block functions, and text could be better when compared to AutoCAD's DTEXT/MTEXT.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=26280309",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I use a DWG that LibreCAD won’t open?",
            a: "**LibreCAD recommends converting the drawing if import fails.** DXF 2000 is also the format QCAD Community could save.",
            sources: [
              [
                "LibreCAD’s file advice",
                "https://dokuwiki.librecad.org/doku.php/usage:faq",
              ],
              ["QCAD formats", "https://qcad.org/en/features/"],
            ],
          },
          {
            q: "Will changing one door update the others in LibreCAD?",
            a: "**Yes, if they’re instances of the same block.** Insert them from the Block List. LibreCAD says repeated imports from a separate file create independent blocks.",
            sources: [
              [
                "LibreCAD’s block guide",
                "https://docs.librecad.org/en/latest/guides/blocks.html",
              ],
            ],
          },
          {
            q: "Can I print to scale from LibreCAD?",
            a: "**Yes, to a PDF.** With the drawing units set correctly, our 1:50 PDF was accurate to the nearest millimeter.\n\nWe didn’t measure a paper print.",
            sources: [
              [
                "LibreCAD’s common questions",
                "https://dokuwiki.librecad.org/doku.php/usage:faq",
              ],
            ],
          },
        ],
      },
    },
    qcad: {
      intro:
        "QCAD Community suits **keyboard-driven 2D drafting** if you can deliver a DXF 2000 file.",
      good: "**Protect a layer while you draw.** Lock the glass layer and you can’t select it by mistake. You can also hide it and bring it back.",
      bad: "**DWG import requires QCAD Professional.** Our R14 drawings wouldn’t open in Community.",
      slides: [
        {
          src: "/store-preview/guides/qcad-review/01-plan.webp",
          alt: "Garden House floor plan open in QCAD Community with the glazing layer selected in the layer list",
          credit: works.qcadIcons,
        },
        {
          src: "/store-preview/guides/qcad-review/02-keyboard.webp",
          alt: "A keyboard plate in QCAD Community with an orange edge above the switch openings",
          credit: [works.atomicPlate, works.qcadIcons],
        },
        {
          src: "/store-preview/guides/qcad-review/05-sheet.webp",
          alt: "QCAD shows the Garden House plan in black on an A3 sheet marked 1:50",
          credit: works.qcadIcons,
        },
      ],
      review: {
        intro:
          "QCAD Community is for 2D drawings you share as DXF. On Linux, it opened newer DXF drawings, but Save As offered only DXF 2000 (R15).",
        good: [
          "**Protect a layer while you draw.** Lock the glass layer and you can’t select it by mistake. You can also hide it and bring it back.",
          "**Start tools with two letters.** Use Trim to shorten a line because TR starts a rectangular selection in QCAD.",
        ],
        bad: [
          "**DWG import disappears when the Professional trial ends.** None of our three R14 drawings opened in Community.",
          "**Both sheets in our saved DXF lost their plan images.** Sheet viewports and linked drawings require QCAD Professional.",
        ],
        quotes: [
          {
            emphasis: "love about qcad is how keyboard-driven it is",
            text: "What I love about qcad is how keyboard-driven it is.",
            source: "Hacker News, 2024, QCAD edition unspecified",
            url: "https://news.ycombinator.com/item?id=39638608",
            kind: "good",
          },
          {
            emphasis: "very straight forward to use",
            text: "But qcad is very straight forward to use, runs on Linux, and is affordable.",
            source: "Hacker News, 2026, QCAD edition unspecified",
            url: "https://news.ycombinator.com/item?id=48807841",
            kind: "good",
          },
        ],
        questions: [
          {
            q: "Will files from the QCAD trial open in Community?",
            a: "**The Professional trial includes a DWG importer.** Community leaves it out.\n\nCommunity opened some DXF 2018 files but could save only DXF 2000 (R15).",
            sources: [
              ["QCAD’s editions", "https://qcad.org/en/features/"],
              ["QCAD downloads", "https://www.qcad.org/en/download"],
            ],
          },
          {
            q: "Does QCAD Community have a time limit?",
            a: "**No.** QCAD’s download includes a Professional trial that runs for 15 minutes at a time.",
            sources: [["QCAD downloads", "https://www.qcad.org/en/download"]],
          },
          {
            q: "Should I choose QCAD Community or LibreCAD for DWG files?",
            a: "**Neither opened our DWGs.** LibreCAD’s FAQ points to the free ODA File Converter. Convert the drawing to DXF, edit it, convert it back and check the result in AutoCAD if you can.",
            sources: [
              [
                "LibreCAD’s FAQ",
                "https://dokuwiki.librecad.org/doku.php/usage:faq",
              ],
              ["QCAD’s feature list", "https://qcad.org/en/features/"],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "librecad",
      name: "LibreCAD",
      icon: "librecad.png",
      href: "https://librecad.org/",
      action: "Visit LibreCAD",
    },
    {
      id: "qcad",
      name: "QCAD Community",
      icon: "qcad.svg",
      href: "https://qcad.org/en/download/",
      action: "Visit QCAD",
    },
  ],
  compatibility: {
    heading: "Can I send the drawing back to someone using AutoCAD?",
    table: {
      takeaway:
        "**An edited DXF can look right and still lose data.** None of the three free apps returned all the drawing details intact across our set.",
      columns: ["DWG file", "DXF drawing", "What to expect"],
      rows: [
        {
          app: "CADCraft",
          cells: [
            {
              status: "partial",
              text: "Desktop app documented; web edition needs DXF",
            },
            { status: "partial", text: "Opened 18 of 20 drawings" },
            "**AutoCAD couldn’t open one saved copy.** CADCraft cut two lines short under the drill notes in one drawing and added an empty layer to 17 of 18 copies.",
          ],
        },
        {
          app: "LibreCAD",
          cells: [
            { status: "missing", text: "None of our DWGs opened on Linux" },
            { status: "partial", text: "Opened 18 of 20 drawings" },
            "**Three drawings that looked right changed units**, and four copies lost page tabs. All 18 copies gained unused line types, and AutoCAD couldn’t open one.",
          ],
        },
        {
          app: "QCAD Community",
          cells: [
            { status: "missing", text: "None of our DWGs opened on Linux" },
            { status: "partial", text: "Opened 18 of 20 drawings" },
            "**AutoCAD couldn’t open one saved copy.** QCAD added an empty page tab to 14 of 18 copies and unused line types to 17.",
          ],
        },
      ],
      caption:
        "All three apps started with the same 20 public drawings. A drawing can look right in AutoCAD even when its units or layers have changed.",
    },
    body: "**CADCraft needs DXF here.** Its makers warn that the separate desktop app can lose objects when saving a DWG.\n\nOne user reported that a DWG saved by CADCraft opened in AutoCAD but let them switch layouts only once.",
    evidence: {
      label: "Read the CADCraft layout report",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
};
