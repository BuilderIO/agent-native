import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const autocadAlternatives: AlternativesGuide = {
  slug: "autocad",
  credits: [
    {
      text: "CADCraft picture: We drew this plate with two vents for CADCraft 0.21.0 on the web.",
    },
    {
      text: "LibreCAD pictures: Drawing by us, CC0.",
    },
  ],
  lead: "Some AutoCAD users need more than a drawing they can print. Can CADCraft, LibreCAD or QCAD Community edit a plan and send it back in a format the next drafter can use?",
  overview:
    "All three open DXF drawings, but none returned one unchanged apart from our edit. The Agent-Native version of CADCraft can’t open DWG files or attach linked drawings, though CADCraft’s documentation says the desktop app can do both. On Linux, LibreCAD and QCAD Community couldn’t open the DWG files we tried, and both lost sheet content when we saved a DXF.",
  original: {
    intro: "AutoCAD lets you type commands below the drawing.",
    good: "**Keep the drawing in DWG.** When a client wants an editable AutoCAD file back, you can work in the original format. Autodesk’s eTransmit tool bundles the drawing with its linked files.",
    bad: "**The subscription adds up.** Autodesk lists one US seat at $2,095 a year or $260 paid monthly. Autodesk also offers a 15-day trial.",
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
        "If you already know the shortcuts, you can start a line or trim a wall without reaching for a menu.",
      good: [
        "**Keep the drawing in DWG.** When a client wants an editable AutoCAD file back, you can work in the original format. Autodesk’s eTransmit tool bundles the drawing with its linked files.",
        "**Draw from the keyboard.** One user likes how AutoCAD lets them type commands as they draw.",
        "**Manage sheets across drawings.** Autodesk’s Sheet Set Manager groups the sheets for a whole project, even when they live in separate files.",
      ],
      bad: [
        "**The subscription adds up.** Autodesk lists one US seat at $2,095 a year or $260 paid monthly. Autodesk also offers a 15-day trial.",
        "**Learning the commands takes time.** One new user still felt lost after two days of tutorials.",
      ],
      quotes: [
        {
          text: "I personally love the keyboard/commandline integration of AutoCAD, makes for an efficient and 'tactile' workflow",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=38884667",
          kind: "good",
        },
        {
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
          a: "**Use eTransmit.** Autodesk says it collects the drawing and its dependencies in a package. Check the file list for the survey and other references your recipient needs.",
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
        "CADCraft puts the command line below the drawing and the Properties panel on the right.",
      good: "**Show a plan at scale.** CADCraft’s guide shows how to put a scaled view of a drawing on a sheet.",
      bad: "**The Agent-Native version can’t open DWG.** DWG needs a DXF instead, and the web app has no autosave, so an unsaved tab is lost work.",
      slides: [
        {
          src: "/store-preview/guides/cadcraft/twin-vent.png",
          width: 1440,
          height: 900,
          alt: "Our sample plate in CADCraft with the left circle selected and its radius of 49 shown on the right",
          caption:
            "We drew this plate with two vents for CADCraft 0.21.0 on the web.",
        },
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
          "**Keep holes clear when you fill a panel.** In CADCraft web 0.21.0, the hatch left the holes clear, and we could still edit the pattern after reopening the DXF. A monochrome plot turned the cyan hatch black on a single A4 page.",
        ],
        bad: [
          "**The Agent-Native version can’t open DWG.** DWG needs a DXF instead, and the web app has no autosave, so saving often matters.",
          "**Ask for a self-contained drawing.** CADCraft documents linked drawings only for its desktop app. The web app rejected a DWG we tried to attach, and a DXF we tried to link opened in a separate tab instead.",
          "**Keep a copy of your plot settings.** CADCraft says it can’t read AutoCAD’s binary CTB or STB files, which control how lines look on paper.",
        ],
        quotes: [
          {
            text: "It's now my daily driver for my own projects",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50802425",
            kind: "good",
          },
          {
            text: "I drive it through the MCP bridge, and the agent-first approach is exactly what our profession is missing.",
            source: "GitHub, 2026, on using an AI agent",
            url: "https://github.com/storytold/cadcraft/issues/748",
            kind: "good",
          },
          {
            text: "Drawings with several layouts saved by CADCraft as DWG open in AutoCAD 2026, but switching between layouts stops working. In CADCraft the same file works.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/cadcraft/issues/3451",
            kind: "bad",
          },
          {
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
            a: "**Check which commands your routines use.** CADCraft’s roadmap lists Visual LISP, custom dialogs written in DCL and reactors as unfinished. Try the routines your office depends on before switching.",
            sources: [
              [
                "CADCraft’s roadmap",
                "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
              ],
            ],
          },
          {
            q: "Does CADCraft back up a DWG before replacing it?",
            a: "**Yes, for a desktop quick save.** CADCraft’s notes say QSAVE asks before replacing a DWG and keeps the old file as a .bak copy. Keep your own original too.",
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
        "LibreCAD is a free 2D drafting app for plans you can exchange as DXF.",
      good: "**You can work from a DXF.** On Linux, LibreCAD opened a three-bedroom house plan with its glazing layer in the list on the right.",
      bad: "**Ask for DXF before you start.** LibreCAD describes its DWG support as basic. On Linux, even the older DWGs we tried failed to open.",
      slides: [
        {
          src: "/store-preview/guides/librecad-review/house.webp",
          alt: "A three-bedroom home with labeled rooms and a carport in LibreCAD, with glazing highlighted in the Layer Tree",
          credit: {
            text: "Drawing © 2026 floorplan-suite contributors, MIT license",
            href: "https://github.com/chwkr/floorplan-suite/blob/3cdbb41a8c8f01cf46642348854bd10c99363490/examples/house-3bed-pipeline/interior.dxf",
            license:
              "https://github.com/chwkr/floorplan-suite/blob/3cdbb41a8c8f01cf46642348854bd10c99363490/LICENSE",
          },
        },
        {
          src: "/store-preview/guides/librecad-review/library.webp",
          alt: "The Library Browser in LibreCAD beside a plan with three round planting symbols down the right margin",
          caption: "Drawing by us, CC0.",
        },
        {
          src: "/store-preview/guides/librecad-review/sheet.webp",
          alt: "LibreCAD’s monochrome preview shows the furnished River House plan on one sheet",
          caption: "Drawing by us, CC0.",
        },
      ],
      review: {
        intro:
          "The drawing sits between the tools on the left and the layer list on the right.",
        good: [
          "**You can work from a DXF.** On Linux, LibreCAD opened a three-bedroom house plan with its glazing layer in the list on the right.",
          "**Edit one block to change every copy.** In LibreCAD on Linux, adding a ring to a plant symbol updated all three places we’d used it, and the changes survived reopening.",
        ],
        bad: [
          "**Ask for DXF before you start.** LibreCAD describes its DWG support as basic. On Linux, even the older DWGs we tried failed to open.",
          "**Keep the original sheets.** On Linux, LibreCAD replaced two named sheets with one empty layout when we saved and reopened a house plan. Keep a PDF of each sheet for reference.",
        ],
        quotes: [
          {
            text: "No account, no background service, completely gratis.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48769098",
            kind: "good",
          },
          {
            text: "Also, librecad is great for 2d work, house plans, projected profile views etc.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41516801",
            kind: "good",
          },
          {
            text: "The LibreCAD couldn't even open my dwg as it was some newer version.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49107377",
            kind: "bad",
          },
          {
            text: "LibreCAD still lacks powerful grouping and block functions, and text could be better when compared to AutoCAD's DTEXT/MTEXT.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=26280309",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I use a DWG that LibreCAD won’t open?",
            a: "**Try a DXF copy.** LibreCAD’s FAQ recommends converting the drawing if import fails. Ask the sender for DXF 2000 if you also work with QCAD Community.",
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
            a: "**Yes, for a PDF.** We set a scale of 1:50 in LibreCAD’s print preview on Linux and checked the exported PDF with a script. Check your drawing units first and measure a known length on the printout.",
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
      intro: "QCAD Community is the free 2D edition of QCAD.",
      good: "**Protect a layer while you draw.** Lock the glass layer and you can’t select it by mistake. You can also hide it and bring it back.",
      bad: "**Ask for DXF.** QCAD Community on Linux couldn’t open any of the DWGs we tried. Even if a DWG opens in the Professional trial, check that you have a DXF before the trial ends.",
      slides: [
        {
          src: "/store-preview/guides/qcad-review/01-plan.webp",
          alt: "Garden House floor plan open in QCAD Community with the glazing layer selected in the layer list",
          credit: {
            text: "Our drawing, CC0. QCAD project icons, CC BY 3.0",
            href: "https://github.com/qcad/qcad/blob/14047b788a2fe33ff0ff034d23e7624ae5e3efc4/LICENSE.txt",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/qcad-review/02-keyboard.webp",
          alt: "A keyboard plate in QCAD Community with an orange edge above the switch openings",
          credit: {
            text: "Atomic plate by OLKB, adapted under CC BY-SA 4.0. QCAD project icons, CC BY 3.0",
            href: "https://github.com/OLKB/olkb_parts/blob/b3693b0c0fa690420ca8233ea394299650219434/atomic/tops/TOPAUN50.dxf",
            license: "https://creativecommons.org/licenses/by-sa/4.0/",
          },
        },
        {
          src: "/store-preview/guides/qcad-review/05-sheet.webp",
          alt: "QCAD shows the Garden House plan in black on an A3 sheet marked 1:50",
          credit: {
            text: "Our drawing, CC0. QCAD project icons, CC BY 3.0",
            href: "https://github.com/qcad/qcad/blob/14047b788a2fe33ff0ff034d23e7624ae5e3efc4/LICENSE.txt",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
      ],
      review: {
        intro:
          "QCAD Community is for 2D drawings you share as DXF. On Linux, it opened newer DXF drawings, but Save As offered only DXF 2000 (R15).",
        good: [
          "**Protect a layer while you draw.** Lock the glass layer and you can’t select it by mistake. You can also hide it and bring it back.",
          "**Start tools with two letters.** QCAD lists two-letter shortcuts for Community. On Linux, TR selected a rectangle, so use the Trim tool to shorten a line.",
        ],
        bad: [
          "**Ask for DXF.** QCAD Community on Linux couldn’t open any of the DWGs we tried. Even if a DWG opens in the Professional trial, check that you have a DXF before the trial ends.",
          "**Check every sheet after saving.** In QCAD Community on Linux, the two sheets we added a plan to reopened empty. QCAD lists sheet viewports and linked drawings as Professional features.",
        ],
        quotes: [
          {
            text: "What I love about qcad is how keyboard-driven it is.",
            source: "Hacker News, 2024, QCAD edition unspecified",
            url: "https://news.ycombinator.com/item?id=39638608",
            kind: "good",
          },
          {
            text: "But qcad is very straight forward to use, runs on Linux, and is affordable.",
            source: "Hacker News, 2026, QCAD edition unspecified",
            url: "https://news.ycombinator.com/item?id=48807841",
            kind: "good",
          },
        ],
        questions: [
          {
            q: "Does opening a file in the QCAD trial mean Community can read it?",
            a: "**No.** The trial includes Professional’s DWG importer. On Linux, Community opened some DXF 2018 files but could save only DXF 2000 (R15). Keep the original if you need a newer format.",
            sources: [
              ["QCAD’s editions", "https://qcad.org/en/features/"],
              ["QCAD downloads", "https://www.qcad.org/en/download"],
            ],
          },
          {
            q: "Does QCAD Community have a time limit?",
            a: "**No.** QCAD’s download includes a Professional trial that runs for 15 minutes at a time. On a separate Mac copy of QCAD 3.33.1, we removed the trial files before first launch and macOS wouldn’t open the app. We haven’t tried removing them after launch or in newer versions.",
            sources: [["QCAD downloads", "https://www.qcad.org/en/download"]],
          },
          {
            q: "Should I choose QCAD Community or LibreCAD for DWG files?",
            a: "**Ask for a DXF instead.** Neither app opened the DWGs we tried on Linux. If your client expects a DWG back, keep AutoCAD for that job.",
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
        "Agree a return format first, and send a PDF of each sheet with the DXF.",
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
            "None came back with just the intended change in our test, though 14 looked right in both apps. AutoCAD couldn’t open one saved copy, 17 gained an empty layer, and in another, two lines under the drill notes were cut short.",
          ],
        },
        {
          app: "LibreCAD",
          cells: [
            { status: "missing", text: "No DWG we tried opened on Linux" },
            { status: "partial", text: "Opened 18 of 20 drawings" },
            "None came back with just the intended change. AutoCAD couldn’t open one saved copy. In 12, the drawing looked right in both apps, but the units changed in 3 of those. Every copy gained unused line types, and 4 lost page tabs.",
          ],
        },
        {
          app: "QCAD Community",
          cells: [
            { status: "missing", text: "No DWG we tried opened on Linux" },
            { status: "partial", text: "Opened 18 of 20 drawings" },
            "None came back with just the intended change. AutoCAD couldn’t open one saved copy. In 12, the drawing looked right in both apps, but QCAD added an empty page tab to 14 copies and unused line types to 17 of the 18 it saved.",
          ],
        },
      ],
      caption:
        "We tried the same 20 public drawings in each app and in AutoCAD. A drawing can look right even when the file has changed.",
    },
    body: "**Keep the original DWG.** If DXF is acceptable, send a copy with one edit and ask the recipient to open it in AutoCAD, try changing your edit, switch layouts and check linked drawings. The Agent-Native version of CADCraft needs DXF, and its makers warn the separate desktop app can lose objects when saving DWG. One user reported that a DWG saved by CADCraft opened in AutoCAD but let them switch layouts only once.",
    evidence: {
      label: "Read the CADCraft layout report",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
};
