import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const qcad: AppGuide = {
  id: "qcad",
  name: "QCAD Community",
  path: "/apps/reviews/qcad/",
  title: "QCAD Community review: Can it replace AutoCAD?",
  description:
    "QCAD Community is a free 2D drafting app for DXF drawings and scaled PDFs. Keep AutoCAD if clients need DWG files or editable sheet layouts.",
  edition:
    "Tested December 2026 · QCAD Community 27.1.0.0 on Linux (Debian 13.7)",
  choice: "A free, open-source AutoCAD alternative for 2D drawings in DXF",
  reason:
    "QCAD Community suits 2D work you can deliver as a DXF drawing or a scaled PDF. If a client needs an editable DWG or a set of linked sheets, keep AutoCAD for that job.",
  verdict: {
    intro:
      "Check which edition you’re using before you commit to a project. The standard download includes a timed Professional trial, so tools you rely on at first can disappear when it ends. This review covers Community on Linux.",
    good: [
      "**Draft from measurements.** Enter lengths and angles directly instead of lining up each corner by eye.",
      "**Keep repeated details consistent.** A single change to a block updates every copy of that block.",
      "**Share a plan at a fixed scale.** You can set the scale for a single PDF sheet rather than shrinking the drawing to fit.",
    ],
    bad: [
      "**DWG needs the paid edition.** Our free build reported that it couldn’t find a DWG importer. QCAD lists DWG support under Professional, so opening a client file during the trial can give you the wrong impression.",
      "**A drawing can look right and lose information.** On a build plate, five attributes were still in the saved DXF but no longer belonged to their block. Check the values attached to symbols before using them in a parts list.",
      "**Keep the original sheets.** Plan images disappeared from both paper spaces after saving and reopening the DXF. Sheet viewports require Professional.",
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
  ],
  originalLead: "/store-preview/guides/autocad/office-plan-autocad.webp",
  headline: "How much of my AutoCAD routine carries over?",
  body: "**Hide layers to clear the view or lock them to protect finished parts of the drawing.** The Property Editor lets you check a selected line’s dimensions before you make the next cut.",
  result:
    "**AutoCAD shortcuts don’t always carry over.** TR starts a rectangular selection instead of trimming a line. Use the Trim tool for the cut, C2 for a circle and LP for a parallel line.",
  snag: "If Undo leaves the drawing untouched, check where you’re typing. With the cursor in the command box, Ctrl+Z left our lines alone. Clicking back on the drawing let us undo them.",
  comparison: "Features",
  tradeoff:
    "**The free edition covers a single drawing best.** We could trim edges, hatch a ring and rotate copies around a center. QCAD lists references to other drawings, named dimension styles and sheet viewports under Professional. If your plan depends on linked files, ask for a self-contained copy. Many of the missing rows are AutoCAD’s tools for 3D work, linked tables and projects with many sheets. For a floor plan or a flat part, look at layers, blocks, snaps and DXF first.",
  compatibility: {
    heading: "Can I send an edited drawing back to AutoCAD?",
    table: {
      rowLabel: "AutoCAD round trip (18 DXFs, 2 DWGs)",
      takeaway:
        "Agree on DXF 2000 with the recipient before sending drawings back.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "DWG drawing from a client",
          cells: [
            { status: "missing", text: "No importer in the free edition" },
            "None of the R14 DWGs opened, even on a second attempt. QCAD lists DWG as a Professional feature.",
          ],
        },
        {
          app: "Newer DXF, including DXF 2018",
          cells: [
            { status: "partial", text: "Some open" },
            "Our free build opened some drawings saved as DXF 2018. Save As offered only DXF 2000 (R15), so check the recipient can accept that version back.",
          ],
        },
        {
          app: "Edited DXF back to AutoCAD",
          cells: [
            { status: "partial", text: "0 of 20 exact copies" },
            "QCAD opened 18 of 20 public drawings. The other two were DWGs. In 12, the drawing itself looked right in both apps. AutoCAD couldn’t open one copy QCAD saved. QCAD added an empty page tab to 14 copies and unused line types to 17.",
          ],
        },
      ],
    },
    body: "**Send the edited DXF with a PDF of each sheet.** Before committing to a full project, ask the recipient to check the layouts, inspect the attributes on a block and edit an object in AutoCAD.",
    evidence: {
      label: "Compare the file formats in QCAD’s two editions",
      href: "https://qcad.org/en/features/",
    },
  },
  stories: [
    {
      kind: "images",
      id: "keyboard-drafting",
      heading: "How precise is keyboard drafting?",
      body: "For straight runs, you can place each corner exactly by entering coordinates, lengths and angles. Switching back to the mouse takes more care. Wait for the intersection marker before adding a dimension or you can measure the wrong points.",
      images: [
        {
          label: "QCAD, coordinate entry",
          src: "/store-preview/guides/qcad-review/06-commands.webp",
          alt: "In QCAD a short edge has red and blue handles, with the command history below the plate",
        },
      ],
      credit: [
        "Our drawing, CC0. ",
        {
          text: "QCAD project icons, CC BY 3.0",
          href: "https://creativecommons.org/licenses/by/3.0/",
        },
      ],
    },
    {
      kind: "images",
      id: "repeated-holes",
      heading: "Can you change a repeated part everywhere at once?",
      body: "**Edit the block once and every copy picks up the change.** That saves time when a part changes shape. If the spacing changes too, you’ll have to lay out the circular pattern again because each copy has its own position.",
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
      credit: [
        "Our drawing, CC0. ",
        {
          text: "QCAD project icons, CC BY 3.0",
          href: "https://creativecommons.org/licenses/by/3.0/",
        },
      ],
    },
    {
      kind: "images",
      id: "scaled-sheets",
      heading: "Can you rely on a PDF for a scale drawing?",
      body: "QCAD kept the scale accurate on a single-sheet PDF, but a fixed scale can push the drawing beyond the printable margins. Check the frame before sending it to print.",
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
      credit: [
        "Our drawing, CC0. ",
        {
          text: "QCAD project icons, CC BY 3.0",
          href: "https://creativecommons.org/licenses/by/3.0/",
        },
      ],
    },
  ],
  takeaway:
    "**We’d use QCAD Community for self-contained DXF drawings and single-sheet PDFs.** It’s a good fit if you type coordinates, repeat the same details and control the final print yourself. Its Features grade is low because we compare it with AutoCAD’s professional tools, including 3D modeling and sheet sets. If you only need simple 2D drawings, you can do without many of them.\n\n**We’d keep AutoCAD for jobs that have to come back as DWG.** If you depend on attributes or sheet layouts, start with a copy and check those details in the receiving app before you commit.",
  feedback:
    "We built QCAD Community 27.1.0.0 from source on Linux and made small changes for our Qt setup. We used a script to prepare our own starting drawings, then made the edits in QCAD’s window. In our floor plan picture, we made the glazing cyan so it stands out from the walls. We tried layers, blocks, snaps, hatches, circular copies, paper space and file exchange. In one A3 PDF at 1:50, a 13.6 m span measured 272.1 mm against an expected 272 mm. We didn’t print it on paper. Other capabilities come from QCAD’s feature list and public source code, and from Autodesk’s documentation.\n\nIn our first set of 20 drawings, we changed a color or layer in 18 DXFs and reopened the R15 copies in QCAD. All kept the edit. We compared the views and used a script to check the drawing data. One file lost links to block attributes. Both DWGs failed twice.\n\nFor compatibility, a drawing had to look right in QCAD and again in AutoCAD with only our edit. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change. QCAD Community opened 18 of our 20 public drawings but couldn’t open the two DWGs, and none of the 20 passed. AutoCAD couldn’t open one of the copies QCAD saved. In 12, the drawing itself looked right in both apps. QCAD Community added an empty page tab to 14 copies, including those 12, and unused line types to 17 of the 18 copies it saved. AutoCAD is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.\n\nThe Features grade compares QCAD Community with AutoCAD’s professional tools and gives every row equal weight. Five rows get half a point because QCAD sells those features in Professional: DWG files, copies along a path, dimension styles, sheet viewports and linked drawings. Community doesn’t include them. The grade doesn’t rate how well QCAD Community handles a simple 2D drawing. The two people quoted about QCAD didn’t say which edition they used. Last updated December 2026.",
  original: "autocad",
  studies: {},
  questions: [
    [
      "Does QCAD Community have a time limit?",
      "**The time limit belongs to the Professional trial.** QCAD says the usual download includes that trial. Community is the free edition. Check which edition is running before deciding a tool is included.",
      "QCAD downloads and trial terms",
      "https://www.qcad.org/en/download",
    ],
    [
      "Which DXF version should I ask a client for?",
      "**Ask for DXF 2000, also called R15.** We could read some newer DXFs, but R15 was the only format we could save. Check that the client can accept it back.",
      "QCAD’s format list",
      "https://qcad.org/en/features/",
    ],
    [
      "Will dimensions follow a stretched part?",
      "**Include the dimension points in your selection.** Two measurements updated when the end of a part was stretched with those points selected. Whether they follow an edit on their own is untested.",
      "QCAD’s drawing tools",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I use my own symbols?",
      "**Yes.** File, Import as Block brings in a DXF, and copies can be placed by typing their centers.",
      "QCAD’s block tools",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I recover a drawing after a crash?",
      "**Try opening the original drawing again.** With autosave set to one minute, the recovery prompt brings back unsaved inserts after QCAD is forced closed, and a new copy can be saved.",
      "QCAD’s project site",
      "https://qcad.org/en/",
    ],
  ],
  notes: {
    "dwg-files":
      "None of the R14 DWGs opened, even on a second attempt. QCAD lists DWG as a Professional feature.",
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
      "QCAD reserves sheet viewports for Professional. Both paper spaces we filled reopened empty.",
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
          text: "I personally love the keyboard/commandline integration of AutoCAD, makes for an efficient and 'tactile' workflow",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38884667",
        },
        {
          text: "I tried learning the basics of AutoCAD but after 2 days of tutorials I still felt overwhelmed.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46338806",
        },
      ],
    },
    {
      name: "QCAD Community",
      love: "One QCAD user likes **how much you can do by typing**. Another found it straightforward. Neither named the edition.",
      miss: "The same user who liked the price missed **3D modeling**.",
      quotes: [
        {
          text: "What I love about qcad is how keyboard-driven it is.",
          source: "Hacker News, 2024, edition unspecified",
          href: "https://news.ycombinator.com/item?id=39638608",
        },
        {
          text: "But qcad is very straight forward to use, runs on Linux, and is affordable. Unfortunately no 3D",
          source: "Hacker News, 2026, edition unspecified",
          href: "https://news.ycombinator.com/item?id=48807841",
        },
      ],
    },
  ],
};
