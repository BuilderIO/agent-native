import { linuxCadPerformance } from "../autocad-performance";
import { qcadMove } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const qcad: AppGuide = {
  id: "qcad",
  name: "QCAD Community",
  path: "/apps/reviews/qcad/",
  title: "QCAD Community review: Can it replace AutoCAD?",
  description:
    "QCAD Community is a free 2D drafting app for DXF drawings and scaled PDFs. Keep AutoCAD if clients need DWG files or editable sheet layouts.",
  edition: "Tested December 2026",
  choice: "A free, open-source AutoCAD alternative for 2D drawings in DXF",
  reason:
    "QCAD Community suits 2D work you can deliver as a DXF drawing or a scaled PDF. If a client needs an editable DWG or a set of linked sheets, keep AutoCAD for that job.",
  verdict: {
    intro:
      "The QCAD Professional trial is over, but your drawing is only half finished. **Which tools can you keep using for free?**",
    good: [
      "**Draft from measurements.** Enter lengths and angles directly instead of lining up each corner by eye.",
      "**Keep repeated details consistent.** A single change to a block updates every copy of that block.",
      "**Share a plan at a fixed scale.** You can set the scale for a single PDF sheet rather than shrinking the drawing to fit.",
    ],
    bad: [
      "**Ask for a DXF before accepting a job.** DWG support belongs to Professional and disappears when the trial ends.",
      "**Check the values attached to symbols before making a parts list.** Our DXF kept the values but lost their connection to the block.",
      "**Keep the original sheets.** Both sheets in our saved DXF lost their plan images.",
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
  snag: "Click back on the drawing before pressing Ctrl+Z. With the cursor in the command box, the shortcut didn’t undo our last drawing change.",
  comparison: "Features",
  tradeoff:
    "**QCAD Community works best for a self-contained drawing.** You can trim edges, hatch a ring and rotate copies around a center.\n\nYou need Professional to link other drawings, save named dimension styles or add viewports to a sheet. If your plan depends on linked files, ask for a self-contained copy.\n\nMany of the missing rows are AutoCAD’s tools for 3D work, linked tables and projects with many sheets. For a floor plan or a flat part, look at layers, blocks, snaps and DXF first.",
  performance: linuxCadPerformance.summary,
  performanceText: linuxCadPerformance,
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
            "Ask for DXF even for older drawings. Our R14 files wouldn’t open in Community, and QCAD lists DWG support under Professional.",
          ],
        },
        {
          app: "Newer DXF, including DXF 2018",
          cells: [
            { status: "partial", text: "Some open" },
            "Our free build opened some drawings saved as DXF 2018. **Save As offered only DXF 2000 (R15)**, so check the recipient can accept that version back.",
          ],
        },
        {
          app: "Edited DXF back to AutoCAD",
          cells: [
            { status: "partial", text: "0 of 20 exact copies" },
            "**Check that the recipient can open the file.** AutoCAD couldn’t open one copy, and even drawings that looked right gained empty page tabs and unused line types.",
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
      heading: "Can I draw precisely from the keyboard?",
      body: "**Type coordinates, lengths and angles to position each corner.** Wait for the intersection marker before adding a dimension or you can measure the wrong points. Move 14 selected elements by typing @120,0, 120 units right and zero up or down, confirm the move, then Undo from the toolbar returns them.",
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
      heading: "Can you change a repeated part everywhere at once?",
      body: "**Edit the block once and every copy picks up the change.** If the spacing changes too, you’ll have to lay out the circular pattern again because each copy has its own position.",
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
      body: "**QCAD kept the scale accurate on a single-sheet PDF**, but a fixed scale can push the drawing beyond the printable margins. Check the frame before sending it to print.",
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
    "**Use QCAD Community for self-contained DXF drawings and single-sheet PDFs.** You can type coordinates, repeat details and set the scale yourself.\n\nDWG support and links to other drawings go away when the Professional trial ends.\n\nIts Features grade reflects the comparison with AutoCAD, including 3D modeling and sheet sets. You can do without those for a simple 2D plan.\n\n**Keep AutoCAD for jobs that have to come back as DWG.** If symbols carry part numbers or the drawing has several layouts, check both in the receiving app before committing to a switch.",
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
      "All five attributes on our build plate stayed in the saved DXF but lost their connection to the block.",
    ],
    [
      "In our floor plan picture, we made the glazing cyan so it stands out from the walls. We tried layers, blocks, snaps, hatches, circular copies, paper space and file exchange.",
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
      "AutoCAD is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "The Features grade compares QCAD Community with AutoCAD’s professional tools and gives every row equal weight. Five rows get half a point because QCAD sells those features in Professional: DWG files, copies along a path, dimension styles, sheet viewports and linked drawings.",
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
      "**Community has no time limit.** The usual download includes a timed Professional trial, so check which tools you’ll keep before you commit to a project.",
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
      "**Include the dimension points when you stretch a part.** Both measurements on our part updated that way, but we didn’t check whether they would follow the edit on their own.",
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
      "Ask for DXF even for older drawings. Our R14 files wouldn’t open in Community, and QCAD lists DWG support under Professional.",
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
