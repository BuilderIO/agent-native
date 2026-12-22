import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const autocadAlternatives: AlternativesGuide = {
  slug: "autocad",
  lead: "AutoCAD users often need more than a drawing they can print. Can CADCraft, LibreCAD or QCAD Community edit a plan and send it back in a format the next drafter can use?",
  overview:
    "**Start with DXF for LibreCAD and QCAD Community.** Neither opened the DWGs we tried on Linux, and both lost sheet content when saving DXF. CADCraft’s desktop app opened a DWG, but its makers warn that saving can drop objects.",
  original: {
    intro:
      "AutoCAD lets you type commands below the drawing. If you already know the shortcuts, you can start a line or trim a wall without reaching for a menu.",
    good: "**Keep the drawing in DWG.** When a client wants an editable AutoCAD file back, you can work in the original format. Autodesk’s eTransmit tool bundles the drawing with its linked files.",
    bad: "**The subscription adds up.** Autodesk lists one US seat at $2,095 a year or $260 paid monthly. Autodesk also offers a 15-day trial.",
    slides: [
      {
        src: "/store-preview/guides/autocad/office-plan-autocad.webp",
        alt: "An office floor plan in AutoCAD for Mac with rows of desks, green chairs selected, and a palette of repeated shapes",
        caption:
          "Autodesk’s picture of AutoCAD for Mac 2027 shows repeated chairs selected beside the Detect palette. It uses an office plan, a different drawing from the church below.",
        source:
          "https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-WhatsNew/files/GUID-81FF4C76-6077-4D2B-9081-250BDBEA645D.htm",
        width: 1186,
        height: 668,
      },
    ],
    review: {
      intro:
        "AutoCAD lets you type commands below the drawing. If you already know the shortcuts, you can start a line or trim a wall without reaching for a menu.",
      good: [
        "**Keep the drawing in DWG.** When a client wants an editable AutoCAD file back, you can work in the original format. Autodesk’s eTransmit tool bundles the drawing with its linked files.",
        "**Automate repeated work.** An AutoCAD drafter describes using AutoLISP to turn routine drafting tasks into scripts.",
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
          text: "I use it everyday and almost zero issues.",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/f700es.bsky.social/post/3lbibcyxaqs23",
          kind: "good",
        },
        {
          text: "I tried learning the basics of AutoCAD but after 2 days of tutorials I still felt overwhelmed.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46338806",
          kind: "bad",
        },
        {
          text: "I wish they would make an AutoCAD that doesn't crash five times a day, and by they I mean Autodesk!",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/tigerinpearls.bsky.social/post/3lf6ik5gijk2r",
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
        "CADCraft puts the command line below the drawing and the layer list on the right. The Store edition runs in a browser, so the first thing to ask for is a DXF.",
      good: "**Familiar commands carry over.** In CADCraft’s browser edition, DLI added a dimension and H opened the hatch dialog. The dimension and hatch survived a save and reopen in CADCraft.",
      bad: "**A saved DWG can lose objects.** CADCraft’s makers still call it pre-alpha and warn that some large or 3D files may fail to open. Keep the original and check the return copy in AutoCAD.",
      slides: [
        {
          src: "/store-preview/guides/autocad/church-plan-cadcraft.webp",
          alt: "The floor plan of a Roman church in CADCraft, with drawing tools on the left and layers and properties on the right",
          caption:
            "The DWG of Sant’Andrea della Valle in Rome, rotated to fit the window in CADCraft’s desktop app. Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0.",
          source: "https://doi.org/10.5281/zenodo.17508809",
        },
        {
          src: "/store-preview/guides/autocad/church-sheet-cadcraft.webp",
          alt: "The same church plan on a printable sheet in CADCraft, with a title and scale",
          caption:
            "The rotated plan on a sheet in CADCraft. We made the layout with CADCraft’s command-line tool. Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0.",
          source: "https://doi.org/10.5281/zenodo.17508809",
        },
      ],
      review: {
        intro:
          "CADCraft puts the command line below the drawing and the layer list on the right. The Store edition runs in a browser, so the first thing to ask for is a DXF.",
        good: [
          "**Familiar commands carry over.** In CADCraft’s browser edition, DLI added a dimension and H opened the hatch dialog. The dimension and hatch survived a save and reopen in CADCraft.",
          "**You can hand over a PDF.** The browser edition plotted a sheet of colored layers in black. Check a known length on paper with page scaling off.",
          "**You can open a DWG on the desktop.** CADCraft’s desktop app displayed the church plan and its layers without a separate conversion step.",
        ],
        bad: [
          "**A saved DWG can lose objects.** CADCraft’s makers still call it pre-alpha and warn that some large or 3D files may fail to open. Keep the original and check the return copy in AutoCAD.",
          "**The Store edition can’t open or save DWG.** Its documentation also says there’s no browser autosave. Save a DXF before closing the tab.",
          "**Office routines may need changes.** Our room-numbering routine ran in CADCraft’s browser edition, but a Visual LISP call failed.",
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
            a: "**It depends on the routine.** We numbered rooms with a script in the browser edition. CADCraft’s notes list Visual LISP, custom dialogs written in DCL and reactors as unfinished, so try the routines your office depends on.",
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
        "LibreCAD is a free 2D drafting app for plans you can exchange as DXF. The drawing sits between the tools on the left and the layer list on the right.",
      good: "**You can work from a DXF.** LibreCAD opened the church plan we converted with CADCraft’s command-line tool. If a survey looks like a dot, zoom in on the drawing before assuming it’s empty.",
      bad: "**Ask for DXF before you start.** LibreCAD describes its DWG support as basic. On Linux, even the older DWGs we tried failed to open.",
      slides: [
        {
          src: "/store-preview/guides/autocad/church-plan-librecad.webp",
          alt: "The church plan in LibreCAD, with drawing tools on the left and the drawing’s layers on the right",
          caption:
            "LibreCAD 2.2.1.6 displaying the rotated church plan. We converted the DWG to DXF with CADCraft’s command-line tool. Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0.",
          source: "https://doi.org/10.5281/zenodo.17508809",
        },
      ],
      review: {
        intro:
          "LibreCAD is a free 2D drafting app for plans you can exchange as DXF. The drawing sits between the tools on the left and the layer list on the right.",
        good: [
          "**You can work from a DXF.** LibreCAD opened the church plan we converted with CADCraft’s command-line tool. If a survey looks like a dot, zoom in on the drawing before assuming it’s empty.",
          "**Edit one block to change every copy.** In LibreCAD on Linux, adding a ring to a plant symbol updated all three places we’d used it. The changes survived reopening.",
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
            a: "**Yes, for a PDF.** We set a scale of 1:50 in LibreCAD’s Linux print preview and checked the exported PDF with a script. Check your drawing units first and measure a known length on the printout.",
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
        "QCAD Community is the free 2D edition of QCAD. It opened newer DXF drawings on Linux, but Save As offered only DXF 2000 (R15).",
      good: "**Protect a layer while you draw.** In QCAD Community on Linux, locking the glass layer kept us from selecting it by mistake. We could also hide it and bring it back.",
      bad: "**Ask for DXF.** QCAD Community on Linux couldn’t open either DWG we tried. Even if a DWG opens in the Professional trial, check that you have a DXF before the trial ends.",
      slides: [
        {
          src: "/store-preview/guides/autocad/church-plan-qcad.webp",
          alt: "The church plan in QCAD Professional’s trial, with layers on the right and a trial panel",
          caption:
            "QCAD 3.33.1 with the Professional trial active. The rotated plan is a DXF 2018 made with CADCraft’s command-line tool. We tested the free Community edition separately on Linux. Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0.",
          source: "https://doi.org/10.5281/zenodo.17508809",
        },
      ],
      review: {
        intro:
          "QCAD Community is the free 2D edition of QCAD. It opened newer DXF drawings on Linux, but Save As offered only DXF 2000 (R15).",
        good: [
          "**Protect a layer while you draw.** In QCAD Community on Linux, locking the glass layer kept us from selecting it by mistake. We could also hide it and bring it back.",
          "**Start tools with two letters.** QCAD lists two-letter shortcuts for Community. On Linux, TR selected a rectangle, so use the Trim tool to shorten a line.",
        ],
        bad: [
          "**Ask for DXF.** QCAD Community on Linux couldn’t open either DWG we tried. Even if a DWG opens in the Professional trial, check that you have a DXF before the trial ends.",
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
    body: "**Keep the original DWG and agree on a return format first.** If DXF is acceptable, send a copy with one edit. Ask the recipient to open it in AutoCAD, try changing your edit, switch layouts and check linked drawings. We haven’t verified a return in AutoCAD.\n\nCADCraft’s desktop app opened our church DWG. Its makers warn that saving can drop objects. A user reported a saved DWG that opened in AutoCAD but no longer let them switch layouts. The Store edition of CADCraft needs DXF. For LibreCAD and QCAD Community, ask for DXF and a PDF of each sheet. Both lost sheet content in our Linux checks. A drawing can look right in model space while its print layouts are empty.",
    evidence: {
      label: "Read the CADCraft layout report",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
  credits: [
    {
      text: "Plan of Sant’Andrea della Valle by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani",
      href: "https://doi.org/10.5281/zenodo.17508809",
      license: "CC BY 4.0",
    },
  ],
};
