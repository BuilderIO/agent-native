import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const autocad: GuideData = {
  slug: "autocad",
  feedback: [
    {
      name: "AutoCAD",
      love: "AutoCAD users describe drawing from the keyboard and automating repeated work with AutoLISP.",
      miss: "Learning the commands can take time. Users disagree on how often AutoCAD crashes.",
      quotes: [
        {
          text: "I personally love the keyboard/commandline integration of AutoCAD, makes for an efficient and 'tactile' workflow",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38884667",
        },
        {
          text: "I use it everyday and almost zero issues.",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/f700es.bsky.social/post/3lbibcyxaqs23",
        },
        {
          text: "I tried learning the basics of AutoCAD but after 2 days of tutorials I still felt overwhelmed.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46338806",
        },
        {
          text: "I wish they would make an AutoCAD that doesn't crash five times a day, and by they I mean Autodesk!",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/tigerinpearls.bsky.social/post/3lf6ik5gijk2r",
        },
      ],
    },
    {
      name: "CADCraft",
      love: "A CADCraft user chose it for personal projects. Another describes drawing through an AI agent.",
      miss: "One user could open a DWG saved by CADCraft in AutoCAD but couldn’t switch layouts. Another reported trouble reading labels when zoomed out in CADCraft.",
      quotes: [
        {
          text: "It's now my daily driver for my own projects",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802425",
        },
        {
          text: "I drive it through the MCP bridge, and the agent-first approach is exactly what our profession is missing.",
          source: "GitHub, 2026, on using an AI agent",
          href: "https://github.com/storytold/cadcraft/issues/748",
        },
        {
          text: "Drawings with several layouts saved by CADCraft as DWG open in AutoCAD 2026, but switching between layouts stops working. In CADCraft the same file works.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/cadcraft/issues/3451",
        },
        {
          text: "A lack of anti-aliasing makes the text labels quite illegible quite quickly.",
          source: "GitHub, 2026, on zooming out",
          href: "https://github.com/storytold/cadcraft/issues/3098",
        },
      ],
    },
  ],
  grid: {
    apps: ["AutoCAD", "CADCraft", "LibreCAD", "QCAD Community"],
    rows: [
      {
        id: "dwg-files",
        name: "DWG files",
        values: ["verified", "partial", "missing", "missing"],
        note: "CADCraft’s desktop app opened a DWG, but its makers warn that saving can drop objects. Its browser edition needs DXF. LibreCAD on Linux gave import errors. All five DWG files we tried failed to open. QCAD Community on Linux found no DWG importer for either file we tried.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5692ECA7-091D-446B-B946-BC8FF893E296.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
          "https://dokuwiki.librecad.org/doku.php/usage:faq",
          "https://qcad.org/en/features/",
          "https://github.com/LibreCAD/LibreCAD/blob/v2.2.1.6/README.md",
          "https://sourceforge.net/projects/libdxfrw/",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "hatches",
        name: "Hatches",
        values: ["verified", "partial", "partial", "partial"],
        note: "CADCraft’s browser edition left two openings clear. Its hatch dialog lacks a preview. In LibreCAD and QCAD Community on Linux, selecting both circles kept the hole clear after saving. We didn’t test automatic fills of complex areas in LibreCAD. QCAD reserves those for Professional.",
        sources: [
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-27C104F2-B687-4025-B50B-A58E37329832.htm",
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-006BE8D3-0731-47BA-A7CF-1B50282CD108.htm",
          "https://qcad.org/en/features/",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "formatted-notes",
        name: "Formatted notes",
        values: ["verified", "partial", "unknown", "unknown"],
        note: "CADCraft’s text editor doesn’t show the final placement of tabs, indents and columns while you type.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E6BCE05D-B9E3-4875-BBBC-29134EA6FD51.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
      {
        id: "linked-tables",
        name: "Linked tables",
        values: ["verified", "partial", "unknown", "unknown"],
        note: "CADCraft’s desktop app links CSV files. It can’t link an Excel range or write changes back.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-3A038CCF-A659-4E8A-AE6E-1D88D00D3A23.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
      {
        id: "plot-styles",
        name: "Plot styles",
        values: ["verified", "partial", "unknown", "unknown"],
        note: "CADCraft’s browser edition plotted our colored plan in black. Its documentation says it can’t import binary CTB or STB plot styles from AutoCAD.",
        sources: [
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://help.autodesk.com/view/ACD/2026/ENU/?guid=GUID-2FD01085-DDD8-49D2-A910-E63EA45A7FED",
        ],
        tested: [1],
      },
      {
        id: "path-arrays",
        name: "Copies that follow a path",
        values: ["verified", "partial", "unknown", "unknown"],
        note: "CADCraft can place copies along a path, but they don’t update when the path changes.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-07CB282A-2C71-46FE-937F-BC3DFB2C068B.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
      {
        id: "reusable-blocks",
        name: "Reusable blocks",
        values: ["verified", "partial", "unknown", "partial"],
        note: "AutoCAD can create dynamic blocks. CADCraft can adjust existing ones but can’t create them. In LibreCAD and QCAD Community on Linux, editing one block updated all its copies. We couldn’t confirm dynamic block creation in LibreCAD. QCAD reserves block attributes for Professional.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-7410E7FB-3E0D-4411-B8F6-DBD59C71E87D.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/ui-parity.md",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D57D4195-72FC-4FA5-B9F4-E021291D808C.htm",
          "https://qcad.org/en/features/",
          "https://docs.librecad.org/en/latest/guides/blocks.html",
        ],
        tested: [2, 3],
      },
      {
        id: "object-snaps",
        name: "Object snaps",
        values: ["verified", "partial", "partial", "partial"],
        note: "CADCraft’s documentation lists common snaps such as endpoint, midpoint, center and intersection. It has no 3D snaps. On Linux we snapped to endpoints in LibreCAD and intersections in QCAD Community. Both apps are for 2D drawings.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-OnBoarding/files/ACD_FOUNDATIONS_MAIN6.html",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/ui-parity.md#object-snaps--45",
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D2C4AB61-9F54-4513-9921-B959815C6C5E.htm",
          "https://docs.librecad.org/en/latest/ref/snaps.html",
          "https://docs.librecad.org/en/latest/ref/fundamentals.html",
          "https://qcad.org/en/features/",
        ],
        tested: [2, 3],
      },
      {
        id: "sheet-set-manager",
        name: "Sheet Set Manager",
        values: ["verified", "missing", "unknown", "unknown"],
        note: "CADCraft can lay out individual sheets but lacks AutoCAD’s Sheet Set Manager for organizing several drawings.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-34D889BC-19AD-4CD1-ADB1-F359D9B515FB.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
      {
        id: "trace-overlays",
        name: "Trace overlays",
        values: ["verified", "missing", "unknown", "unknown"],
        note: "CADCraft lacks AutoCAD’s Trace tool for marking up a drawing without changing the original.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Platform/files/GUID-5D5E0BA1-10E7-4662-8118-E046EC579B08.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
      {
        id: "drawing-packages",
        name: "Packaging a drawing with its files",
        values: ["verified", "missing", "unknown", "unknown"],
        note: "With CADCraft, you collect linked files yourself before sending a drawing.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0C34FD41-C06A-4CEE-B5C6-D783A1774062.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
      {
        id: "3d-modeling",
        name: "3D modeling",
        values: ["verified", "missing", "missing", "missing"],
        note: "CADCraft’s browser edition showed disabled solid tools and didn’t recognize BOX. Its documentation rules out 3D modeling. LibreCAD and QCAD Community are 2D drafting tools.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-A6C31606-37F1-4D83-A325-C1399488AD42.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://docs.librecad.org/en/latest/ref/fundamentals.html",
          "https://qcad.org/en/features/",
        ],
        tested: [1],
      },
      {
        id: "layer-controls",
        name: "Layer controls",
        values: ["verified", "verified", "unknown", "verified"],
        note: "AutoCAD and CADCraft can hide, isolate and lock layers. Hiding and locking worked in both Linux apps. QCAD lists Show only active layer for Community. We couldn’t confirm isolation in LibreCAD.",
        sources: [
          "https://help.autodesk.com/view/ACD/2026/ENU/?guid=GUID-FA005756-B8F5-4A78-988F-31335A68D77C",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/crates/engine/src/cmd/layer.rs",
          "https://docs.librecad.org/en/latest/ref/widgets.html",
          "https://qcad.org/en/features/",
        ],
        tested: [2, 3],
      },
      {
        id: "dimension-styles",
        name: "Dimension styles",
        values: ["verified", "verified", "unknown", "missing"],
        note: "AutoCAD and CADCraft both save named dimension styles. QCAD lists dimension styles as a Professional feature.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5469B348-3425-41C6-9CEC-F267BF6CCCA2.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/crates/ui-egui/src/managers/dimstyle.rs",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://qcad.org/en/features/",
        ],
      },
      {
        id: "geometric-constraints",
        name: "Geometric constraints",
        values: ["verified", "verified", "unknown", "unknown"],
        note: "AutoCAD and CADCraft can keep lines parallel as you move them.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-668B1B7D-9991-44CA-8607-83665A82FF7F.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/geometry-parity.md",
        ],
      },
      {
        id: "sheet-layouts",
        name: "Sheet layouts",
        values: ["verified", "verified", "unknown", "missing"],
        note: "AutoCAD and CADCraft support scaled views. We made layouts in CADCraft’s browser edition and with its command-line tool. On Linux both LibreCAD and QCAD Community lost sheet content after saving. We couldn’t confirm that LibreCAD can create scaled viewports. QCAD reserves them for Professional.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-93E88E2A-3BA8-40C1-8BF5-9A50B716EB34.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/crates/engine/src/cmd/layout/viewports.rs",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
          "https://qcad.org/en/features/",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "linked-drawings",
        name: "Linked drawings",
        values: ["verified", "verified", "unknown", "missing"],
        note: "AutoCAD and CADCraft can attach, reload and unload a drawing. CADCraft’s notes say the unloaded state lasts only until you close the drawing. QCAD reserves external references for Professional.",
        sources: [
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-70599862-DF52-4291-B64B-8A4C45599F39.htm",
          "https://qcad.org/en/features/",
        ],
      },
      {
        id: "dxf-files",
        name: "DXF files",
        values: ["verified", "verified", "partial", "partial"],
        note: "CADCraft’s browser edition reopened the saved DXF with dimensions and hatching intact. On Linux, LibreCAD saved a DXF 2007 copy. QCAD Community opened some DXF 2018 drawings but offered only DXF 2000 (R15) for saving. Both Linux apps lost content on paper sheets.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5692ECA7-091D-446B-B946-BC8FF893E296.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E2CEA3F2-43CA-41D0-A2C6-BACF2229715A.htm",
          "https://dokuwiki.librecad.org/doku.php/usage:faq",
          "https://qcad.org/en/features/",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "grid-and-circle-copies",
        name: "Copies in a grid or circle",
        values: ["verified", "verified", "partial", "partial"],
        note: "AutoCAD and CADCraft let you change the count and spacing of copies. On Linux, LibreCAD and QCAD Community made circular patterns. We didn’t confirm that either could create an editable grid or change the spacing afterward.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-07CB282A-2C71-46FE-937F-BC3DFB2C068B.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
          "https://docs.librecad.org/en/latest/guides/blocks.html",
          "https://qcad.org/en/features/",
        ],
        tested: [2, 3],
      },
      {
        id: "drawing-comparison",
        name: "Comparing two drawings",
        values: ["verified", "verified", "unknown", "unknown"],
        note: "AutoCAD and CADCraft highlight changes. CADCraft compares the current tab, so check each layout separately.",
        sources: [
          "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-2D69E78D-5C82-464F-B864-CD29D5720EB9.htm",
          "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
        ],
      },
    ],
  },
  questions: [
    [
      "Can the CADCraft in the Store open a DWG?",
      "No. The Store uses CADCraft’s browser edition. Ask for a DXF copy or open a copy of the DWG in CADCraft’s desktop app.",
      "CADCraft’s file formats",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
    ],
    [
      "How do I print a CADCraft plan to scale?",
      "Set the view scale on a sheet layout and export that sheet to PDF. CADCraft’s maintainers say exporting from model space fits the drawing to the page. Print the PDF at actual size with scaling off, then measure a known length on paper.",
      "CADCraft’s explanation of print scaling",
      "https://github.com/storytold/cadcraft/issues/3216",
    ],
    [
      "Which DXF should I ask for if we use different drafting apps?",
      "Try DXF 2000 (R15) first. LibreCAD lists it and CADCraft can save it. QCAD Community on Linux opened some newer DXFs but saved only R15. Have the recipient check dimensions, layers and sheets.",
      "QCAD’s file formats",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I model a solid in these free apps?",
      "AutoCAD supports 3D solids. CADCraft, LibreCAD and QCAD Community are for 2D drafting. An isometric drawing in LibreCAD is still a flat drawing.",
      "LibreCAD on drawing in two dimensions",
      "https://docs.librecad.org/en/latest/ref/fundamentals.html",
    ],
    [
      "Is CADCraft ready for client work?",
      "Its makers still call it pre-alpha. Keep your original DWG, work on a copy and check the result in AutoCAD before promising a client an editable file.",
      "CADCraft’s roadmap",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
    ],
  ],
  gridIntro:
    "**Check the file formats first, then the tools you use to finish a sheet.** CADCraft documents 2D snaps but lacks 3D snaps. QCAD lists linked drawings and sheet viewports as paid features. Unknown means we couldn’t confirm the full feature in that edition.",
  takeaway:
    "**Keep AutoCAD** if clients expect editable DWGs, you model in 3D or you manage sheets across drawings.\n\n**Try CADCraft** for personal 2D plans and PDFs. In its browser edition we plotted a sheet in black and ran a room-numbering routine. Save often and keep a backup.\n\n**Try LibreCAD** for single-sheet DXF work, especially if you reuse symbols or need a scaled PDF. Keep a copy of the original layouts.\n\n**Try QCAD Community** for keyboard drafting if your team accepts DXF 2000. Keep the original if you receive newer drawings, and check the sheets after saving.",
  method:
    "We used Autodesk’s documentation for AutoCAD. In CADCraft 0.22.1 we opened the church DWG on desktop, then used the command-line tool to lay out a sheet and convert the DWG to DXF. In the browser edition we checked a cropped DXF, hatches, sheet layouts, plot styles and 3D tools. We saved a DXF and reopened it in the browser. We also ran a room-numbering script there and tried a Visual LISP call that failed. We didn’t test saving a DWG.\n\nWe tested LibreCAD 2.2.1.6 and QCAD Community 27.1.0.0 in their windows on Linux. We built the free QCAD edition from source with small code changes for Linux and Qt compatibility. The church screenshot shows a separate QCAD 3.33.1 Professional trial.\n\nWe tried each DWG twice. LibreCAD failed on five files, including two R14 drawings. QCAD Community failed on both R14 files we tried. We used different file sets and edits, so the results can’t rank the apps. We checked saved DXFs in each app and used scripts to inspect sheet contents. We also tried snaps, layers, blocks, hatches and circular copies in both apps. Other feature details come from the makers’ documentation and public source code.\n\nEach feature counts equally, with half credit for partial support. More than a fifth of the rows are unknown for LibreCAD and QCAD Community, so neither has a Features grade. AutoCAD sets the DWG standard by definition. We didn’t measure return compatibility or speed. Development measures the share of full months with a public release since launch, up to twelve months. Bug reports don’t count toward user feedback. Last updated December 2026.",
};
