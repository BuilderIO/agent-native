import { autocadPerformance } from "../autocad-performance";
import { qcadMove } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const qcad: AppGuide = {
  id: "qcad",
  name: "QCAD Community",
  path: "/apps/reviews/qcad/",
  quickTake:
    "Choose **QCAD Community** for a drawing you need to print on a single sheet at a precise scale.",
  title: "QCAD Community review: Can it replace AutoCAD?",
  description:
    "QCAD Community is a free 2D drafting app for DXF drawings and scaled PDFs. Keep AutoCAD if clients need DWG files or editable sheet layouts.",
  edition: "Tested December 2026",
  choice: "A free, open-source AutoCAD alternative for 2D drawings in DXF",
  reason:
    "QCAD Community suits 2D work you can deliver as a DXF drawing or a scaled PDF. If a client needs an editable DWG or a set of linked sheets, keep AutoCAD for that job.",
  verdict: {
    intro:
      "Your DWG files may stop opening when the trial ends. Ask for DXF copies before switching to **QCAD Community**.",
    good: [
      "**Draft from measurements.** Enter lengths and angles directly instead of lining up each corner by eye.",
      "**Keep repeated details consistent.** A single change to a block updates every copy of that block.",
      "**Share a plan at a fixed scale.** You can set the scale for a single PDF sheet rather than shrinking the drawing to fit.",
    ],
    bad: [
      "**DWG import disappears when the Professional trial ends.** It isn’t included in Community.",
      "**Symbol values can lose their connection to the block.** All five values survived in our DXF, but none stayed linked.",
      "**Both sheets lost their plan images** when we saved and reopened our DXF.",
    ],
  },
  window: {
    src: "/store-preview/guides/qcad-review/01-plan.webp",
    width: 2880,
    height: 1800,
    alt: "Garden House floor plan open in QCAD Community with the glazing layer selected in the layer list",
  },
  slides: [
    {
      src: "/store-preview/guides/qcad-review/02-keyboard.webp",
      alt: "A keyboard plate in QCAD Community with an orange edge above the switch openings",
      credit: [works.atomicPlate, works.qcadIcons],
    },
    {
      src: "/store-preview/guides/qcad-review/01-plan.webp",
      alt: "Garden House floor plan open in QCAD Community with the glazing layer selected in the layer list",
      credit: works.qcadIcons,
    },
  ],
  originalLead: "/store-preview/guides/autocad/office-plan-autocad.webp",
  headline: "How much of my AutoCAD routine carries over?",
  body: "**The layers will feel familiar, but some AutoCAD shortcuts do different jobs.** You can hide layers to clear the view or lock them to protect finished work.",
  result:
    "TR starts a rectangular selection instead of trimming a line. Use the Trim tool for the cut, C2 for a circle and LP for a parallel line.",
  snag: "With the cursor in the command box, Ctrl+Z didn’t undo our last drawing change.",
  comparison: "Features",
  tradeoff:
    "**QCAD Community works best for a self-contained drawing.** You can trim edges, hatch a ring and rotate copies around a center.\n\nYou need Professional to link other drawings, save named dimension styles or add viewports to a sheet.\n\nMany of the missing rows are AutoCAD’s tools for 3D work, linked tables and projects with many sheets.",
  performance: autocadPerformance.summary,
  compatibility: {
    heading: "Can I send an edited drawing back to AutoCAD?",
    table: {
      rowLabel: "AutoCAD round trip (18 DXFs, 2 DWGs)",
      takeaway:
        "**DXF 2000 was the only format we could save**, even for newer drawings.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "DWG drawing from a client",
          cells: [
            { status: "missing", text: "No importer in the free edition" },
            "**None of our three R14 DWGs opened in Community.** QCAD reserves DWG support for Professional.",
          ],
        },
        {
          app: "Newer DXF, including DXF 2018",
          cells: [
            { status: "partial", text: "Some open" },
            "Our free build opened some drawings saved as DXF 2018. **Save As offered only DXF 2000 (R15)**.",
          ],
        },
        {
          app: "Edited DXF back to AutoCAD",
          cells: [
            { status: "partial", text: "0 of 20 exact copies" },
            "**AutoCAD couldn’t open one copy.** All 12 drawings that looked right in both apps gained an empty page tab and unused line types.",
          ],
        },
      ],
    },
    body: "**The drawing can survive while sheet layouts change.** Both sheets in our saved DXF lost their plan images.",
    evidence: {
      label: "Compare the file formats in QCAD’s two editions",
      href: "https://qcad.org/en/features/",
    },
  },
  stories: [
    {
      kind: "images",
      id: "keyboard-drafting",
      heading: "Can I draw precisely from the keyboard?",
      body: "**You can position corners by typing coordinates, lengths and angles.** A dimension can pick up the wrong points if you click before the intersection marker appears.",
      images: [
        {
          label: "QCAD, coordinate entry",
          src: "/store-preview/guides/qcad-review/06-commands.webp",
          alt: "In QCAD a short edge has red and blue handles, with the command history below the plate",
        },
      ],
      credit: [...creditParts([works.qcadIcons])],
      clip: qcadMove,
    },
    {
      kind: "images",
      id: "repeated-holes",
      heading: "Can I resize eight bolt holes in one edit?",
      body: "**If the holes are copies of one block, changing its diameter updates all eight.** Their positions stay put. Changing the spacing means laying out the circular pattern again.",
      images: [
        {
          label: "QCAD, repeated holes",
          src: "/store-preview/guides/qcad-review/undo.webp",
          alt: "Eight holes surround the bore in QCAD. The upper-right hole is selected and the Property Editor shows a 315° rotation",
        },
        {
          label: "QCAD, two added inserts",
          src: "/store-preview/guides/qcad-review/07-library.webp",
          alt: "Two library inserts on a backplate in QCAD, one selected in yellow",
        },
      ],
      credit: [...creditParts([works.qcadIcons])],
    },
    {
      kind: "images",
      id: "scaled-sheets",
      heading: "Can you rely on a PDF for a scale drawing?",
      body: "**Our single-sheet A3 PDF was within 0.1 mm of the expected size.** At 1:50, a 13.6 m span measured 272.1 mm in the file instead of 272 mm. We didn’t print it on paper. At a fixed scale, a larger plan can extend beyond the printable margins.",
      images: [
        {
          label: "QCAD, A3 print preview",
          src: "/store-preview/guides/qcad-review/05-sheet.webp",
          alt: "QCAD shows the Garden House plan in black on an A3 sheet marked 1:50",
        },
        {
          label: "QCAD, plan in paper space before saving",
          src: "/store-preview/guides/qcad-review/sheets-png.webp",
          alt: "A PNG of Garden House placed in paper space in QCAD before saving the drawing",
        },
      ],
      credit: [...creditParts([works.qcadIcons])],
    },
  ],
  takeaway:
    "**Use QCAD Community for self-contained DXF drawings and single-sheet PDFs.** You can type coordinates, repeat details and set the scale yourself.\n\nDWG support and links to other drawings go away when the Professional trial ends. If you need DWG now and then, QCAD Professional costs $48 once.\n\nIts Features grade reflects the comparison with AutoCAD, including 3D modeling and sheet sets. You can do without those for a simple 2D plan.\n\n**Keep AutoCAD for jobs that have to come back as DWG.** Our saved DXFs lost links between symbols and their values, and sheets lost their plan images.",
  feedback:
    "We built QCAD Community 27.1.0.0 from source on Linux (Debian 13.7) and made small changes for our Qt setup. We used a script to prepare our own starting drawings, then made the edits in QCAD’s window.",
  method: [
    [
      "For the DWG feature check, we tried each of three R14 files at least twice. None opened in QCAD Community.",
    ],
    [
      "With autosave set to one minute, we recovered unsaved inserts after forcing QCAD to close and saved a new copy.",
    ],
    [
      "All five attributes on our build plate stayed in the saved DXF but lost their connection to the block. In a separate drawing in QCAD Community Edition 27.1.0 on a Mac, we placed the dimension points 5 mm above the top corners of two 100 × 60 mm rectangles. We stretched each right edge by 20 mm, including the right dimension point only on the second rectangle. The numbers didn’t appear on screen, so we measured the distance between the reference points in the saved DXF.",
    ],
    [
      "In our floor plan picture, we made the glazing cyan so it stands out from the walls. We tried layers, blocks, snaps, hatches, circular copies, paper space and file exchange.\n\nTyping @120,0 moved 14 selected elements 120 units to the right. Undo on the toolbar returned them to their starting positions.",
    ],
    [
      "In one A3 PDF at 1:50, a 13.6 m span measured 272.1 mm against an expected 272 mm. We didn’t print it on paper.",
    ],
    [
      "Other capabilities come from QCAD’s feature list and public source code, and from Autodesk’s documentation.",
    ],
    [
      "In our first set of 20 drawings, we changed a color or layer in 18 DXFs and reopened the R15 copies in QCAD. All kept the edit.",
    ],
    ["We compared the views and used a script to check the drawing data."],
    ["One file lost links to block attributes. Both DWGs failed twice."],
    [
      "For compatibility, a drawing had to look right in QCAD and again in AutoCAD with only our edit. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change.",
    ],
    [
      "QCAD Community opened 18 of our 20 public drawings but couldn’t open the two DWGs, and none of the 20 passed. AutoCAD couldn’t open one of the copies QCAD saved.",
    ],
    [
      "QCAD Community added an empty page tab to 14 of the 18 copies it saved and unused line types to 17. All 12 drawings that looked right in both apps had both changes.",
    ],
    [
      "AutoCAD is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "The Features grade compares QCAD Community with AutoCAD’s professional tools and gives every row equal weight. Five features require QCAD Professional and earn no points for Community: DWG files, copies along a path, dimension styles, sheet viewports and linked drawings.",
    ],
    [
      "Community doesn’t include them. The grade doesn’t rate how well QCAD Community handles a simple 2D drawing.",
    ],
    [
      "The people quoted about QCAD didn’t say which edition they used. Last updated December 2026.",
    ],
  ],
  original: "autocad",
  studies: {},
  questions: [
    [
      "Does QCAD Community have a time limit?",
      "**Community has no time limit.** The usual download includes a timed Professional trial, so features such as DWG import disappear when it ends.",
      "QCAD downloads and trial terms",
      "https://www.qcad.org/en/download",
    ],
    [
      "Which DXF version should I ask a client for?",
      "**DXF 2000 (R15) works both ways.** We could read some newer DXFs, but R15 was the only format we could save.",
      "QCAD’s format list",
      "https://qcad.org/en/features/",
    ],
    [
      "Will dimensions follow a stretched part?",
      "**Include the dimension’s reference point when you stretch the part.** Both rectangles widened from 100 to 120 mm. In the saved DXF, the dimension still spanned 100 mm where we missed its right reference point. Where we included it, the dimension spanned 120 mm.",
      "QCAD’s drawing tools",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I use my own symbols?",
      "**Import the DXF as a block.** You can place each copy by typing the coordinates of its center.",
      "QCAD’s block tools",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I recover a drawing after a crash?",
      "**Reopen the original drawing and look for the recovery prompt.** Save the recovered drawing as a new copy so you keep the original.",
      "QCAD’s project site",
      "https://qcad.org/en/",
    ],
  ],
  notes: {
    "dwg-files":
      "None of our three R14 DWGs opened in Community. QCAD reserves DWG support for Professional.",
    hatches:
      "Select both circles to hatch a ring without filling the hole. Automatic fills for complex boundaries require Professional.",
    "formatted-notes":
      "You can change the typeface, height and line spacing, but the text editor lacks tabs, indents and columns.",
    "linked-tables":
      "QCAD Community can draw from a CSV file, but it doesn’t keep a table linked to the file.",
    "plot-styles":
      "You can export a monochrome PDF, but QCAD Community can’t load AutoCAD’s CTB or STB plot styles.",
    "path-arrays":
      "QCAD Community can repeat a block in rows and columns. Placing copies along a path requires QCAD Professional.",
    "reusable-blocks":
      "Editing the shared block updated all eight holes in a circular pattern. The change survived reopening. QCAD reserves block attributes for Professional.",
    "object-snaps":
      "You can snap to intersections in 2D. QCAD also lists endpoint, midpoint and center snaps.",
    "sheet-set-manager":
      "QCAD Community has no tool for organizing sheets across several drawings.",
    "trace-overlays":
      "QCAD Community has no separate overlay for review marks.",
    "drawing-packages":
      "QCAD Community has no command to gather a drawing and its linked files into one package.",
    "3d-modeling": "QCAD Community is a 2D drafting app.",
    "layer-controls":
      "Hide layers to simplify the view or lock them to prevent accidental changes. QCAD also lists an option to show only the active layer.",
    "dimension-styles":
      "QCAD lists named dimension styles as a Professional feature.",
    "geometric-constraints":
      "QCAD Community can draw a parallel line, but it doesn’t keep the lines parallel when you rotate one.",
    "sheet-layouts":
      "QCAD reserves sheet viewports for Professional. Both sheets in our saved DXF lost their plan images.",
    "linked-drawings":
      "QCAD lists external drawing references as a Professional feature.",
    "dxf-files":
      "Our free build opened some newer DXFs, including DXF 2018. Save As offered only DXF 2000 (R15).",
    "grid-and-circle-copies":
      "QCAD Community can make both, but it can’t change a circular pattern’s count and spacing afterward, because the copies are separate objects. You can change the rows, columns and spacing of a block repeated in a grid.",
    "drawing-comparison":
      "QCAD Community can merge drawings from the command line, with no tool that highlights the differences.",
  },
  reports: [
    {
      name: "AutoCAD",
      love: "One AutoCAD user especially likes **drafting from the keyboard**.",
      miss: "Another felt overwhelmed after two days of tutorials.",
      quotes: [
        {
          emphasis: "love the keyboard/commandline integration",
          text: "I personally love the keyboard/commandline integration of AutoCAD, makes for an efficient and 'tactile' workflow",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38884667",
        },
        {
          emphasis: "I still felt overwhelmed",
          text: "I tried learning the basics of AutoCAD but after 2 days of tutorials I still felt overwhelmed.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46338806",
        },
      ],
    },
    {
      name: "QCAD Community",
      love: "One QCAD user likes **how much you can do by typing**. Another found it straightforward. Neither named the edition.",
      miss: "The same user who liked the price missed **3D modeling**. An architect coming from other CAD software found **the workflow unfamiliar**.",
      quotes: [
        {
          emphasis: "love about qcad is how keyboard-driven it is",
          text: "What I love about qcad is how keyboard-driven it is.",
          source: "Hacker News, 2024, edition unspecified",
          href: "https://news.ycombinator.com/item?id=39638608",
        },
        {
          emphasis: "Unfortunately no 3D",
          text: "But qcad is very straight forward to use, runs on Linux, and is affordable. Unfortunately no 3D",
          source: "Hacker News, 2026, edition unspecified",
          href: "https://news.ycombinator.com/item?id=48807841",
        },
        {
          emphasis: "I need to click on the command line in order to type",
          text: "However, I noticed it has many differencies to its workflow compared to common commercial CAD drafting software, like AutoCAD. For example, I need to click on the command line in order to type",
          source: "QCAD forum, 2026, edition unspecified",
          href: "https://forum.qcad.org/t/qcad-as-a-familiar-2d-drafting-environment/11591/1",
        },
      ],
    },
  ],
};
