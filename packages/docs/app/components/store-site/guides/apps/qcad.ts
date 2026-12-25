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
    "If the plan in your inbox is a DWG, **ask for a DXF copy first**. None of the DWGs we tried opened in QCAD Community, but we could edit a repeated detail across a DXF drawing and turn a floor plan into a scaled PDF.",
  verdict: {
    intro:
      "The usual QCAD download includes a timed trial of the paid Professional edition. We tested the free Community edition, built from source with small code changes to get it running on our system. Your first launch of the trial may show tools the free edition lacks.",
    good: [
      "**Stay on the keyboard.** We drew a slot by typing coordinates, lengths and angles. You can start a line with L and tell QCAD exactly where the next corner should go.",
      "**Edit a detail once.** We added a circle to the block for one bolt hole. All eight positions changed, and the circles were still there when we reopened the drawing.",
      "**Make a plan to scale.** We switched from fitting the page to a fixed scale in Print Preview. In our PDF, a 13.6 m span measured 272.1 mm, against 272 mm expected at 1:50.",
    ],
    bad: [
      "**DWG needs the paid edition.** Our free build reported that it couldn’t find a DWG importer. QCAD lists DWG support under Professional, so opening a client file during the trial can give you the wrong impression.",
      "**A drawing can look right and lose information.** On a build plate, five attributes were still in the saved DXF but no longer belonged to their block. Check the values attached to symbols before using them in a parts list.",
      "**Keep the original sheets.** The plan images we put in two paper spaces vanished when we reopened the file. QCAD also reserves viewports for the paid edition.",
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
  body: "You can type below the drawing and check a selected line in the Property Editor on the right. On our house plan, we used the layer list above it to hide the glass while working on nearby lines, then locked the glass so we couldn’t select it by mistake.\n\n**Try your three most common commands before a deadline.** L started a line as expected. TR started a rectangular selection when we wanted to trim. C and O gave errors. We used C2 for a circle, LP for a parallel line and the Trim tool for the cut.",
  result:
    "For a row of repeated parts, make one block and place copies. In QCAD’s Block List we could double-click the definition, edit the shape and see every instance change together.",
  snag: "If Undo leaves the drawing untouched, check where you’re typing. With the cursor in the command box, Ctrl+Z left our lines alone. Clicking back on the drawing let us undo them.",
  comparison: "Features",
  tradeoff:
    "**The free edition covers a single drawing best.** We could trim edges, hatch a ring and rotate copies around a center. QCAD lists references to other drawings, named dimension styles and sheet viewports under Professional. If your plan depends on linked files, ask for a self-contained copy. Many of the missing rows are AutoCAD’s tools for 3D work, linked tables and projects with many sheets. For a floor plan or a flat part, look at layers, blocks, snaps and DXF first.",
  compatibility: {
    heading: "Can I send an edited drawing back to AutoCAD?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Agree on DXF 2000 with the recipient before sending drawings back.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "DWG drawing from a client",
          cells: [
            { status: "missing", text: "No importer in the free edition" },
            "None of the R14 DWGs we tried opened, even on a second attempt. QCAD lists DWG as a Professional feature.",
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
    body: "**Send one edited DXF with a PDF of each sheet.** Ask the recipient to switch layouts, check block attributes and edit the changed object before the rest of the job. Five labels on one drawing had come loose from their block, so check values attached to symbols too.",
    evidence: {
      label: "Compare the file formats in QCAD’s two editions",
      href: "https://qcad.org/en/features/",
    },
  },
  stories: [
    {
      kind: "images",
      id: "keyboard-drafting",
      heading: "Can I draw accurately without reaching for the mouse?",
      body: "For straight runs, yes. After pressing Space and typing L, we entered 40,10 for the starting point, then @18<0 for an 18-unit line to the right and @6<90 to turn upward. **Watch the snap indicator when you switch back to the mouse.** Twice we dimensioned the wrong points before waiting for the intersection marker.",
      images: [
        {
          label: "QCAD, typed slot",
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
      heading: "Can I lay out a circle of bolt holes?",
      body: "Yes. In Rotate, we chose Multiple Copies and spaced seven copies 45 degrees apart. Editing the shared block then changed all eight positions. **The hole shape can follow a single edit.** The copies are separate objects, so you can’t change the spacing of the whole circle afterward.",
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
      heading: "Can I print a floor plan to scale?",
      body: "Yes, for a single sheet. Choose A3, center the plan and set the scale to 1:50. In our PDF, a 13.6 m span measured 272.1 mm, against 272 mm expected. Check the frame after switching from Fit to a fixed scale. Ours extends past the blue margin in the preview. We didn’t print it on paper.\n\n**A PDF and an editable sheet are different deliveries.** We placed images of the plan in two paper spaces. They looked fine until we saved and reopened the DXF. Both spaces were empty, and the objects were gone.",
      images: [
        {
          label: "QCAD, A3 print preview",
          src: "/store-preview/guides/qcad-review/05-sheet.webp",
          alt: "QCAD shows the Garden House plan in black on an A3 sheet marked 1:50",
        },
        {
          label: "QCAD, before saving",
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
    "We built QCAD Community 27.1.0.0 from source on Linux and made small changes for our Qt setup. We used a script to prepare our own starting drawings, then made the edits in QCAD’s window. In our floor plan picture, we made the glazing cyan so it stands out from the walls. We tried layers, blocks, snaps, hatches, circular copies, paper space and file exchange. Other capabilities come from QCAD’s feature list and public source code, and from Autodesk’s documentation.\n\nIn our first set of 20 drawings, we changed a color or layer in 18 DXFs and reopened the R15 copies in QCAD. All kept the edit. We compared the views and used a script to check the drawing data. One file lost links to block attributes. Both DWGs failed twice.\n\nFor compatibility, a drawing had to look right in QCAD and again in AutoCAD with only our edit. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change. QCAD Community opened 18 of our 20 public drawings but couldn’t open the two DWGs, and none of the 20 passed. AutoCAD couldn’t open one of the copies QCAD saved. In 12, the drawing itself looked right in both apps. QCAD Community added an empty page tab to 14 copies, including those 12, and unused line types to 17 of the 18 copies it saved. AutoCAD sets the standard for its own files, so we didn’t measure its A for compatibility.\n\nThe Features grade compares QCAD Community with AutoCAD’s professional tools and gives every row equal weight. Five rows get half a point because QCAD sells those features in Professional: DWG files, copies along a path, dimension styles, sheet viewports and linked drawings. Community doesn’t include them. The grade doesn’t rate how well QCAD Community handles a simple 2D drawing. The two people quoted about QCAD didn’t say which edition they used. Last updated December 2026.",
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
      "**Include the dimension points in your selection.** Two measurements updated when we stretched the end of a part with those points selected. We haven’t checked whether they would follow an edit on their own.",
      "QCAD’s drawing tools",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I use my own symbols?",
      "**Yes.** We used File, Import and chose As Block to bring in a DXF from our own folder. We could then place two copies by typing their centers.",
      "QCAD’s block tools",
      "https://qcad.org/en/features/",
    ],
    [
      "Can I recover a drawing after a crash?",
      "**Try opening the original drawing again.** We set autosave to one minute, waited for a backup and forced QCAD to close. Opening the original brought up the recovery prompt. We got both unsaved inserts back and saved a new copy.",
      "QCAD’s project site",
      "https://qcad.org/en/",
    ],
  ],
  notes: {
    "dwg-files":
      "None of the R14 DWGs we tried opened, even on a second attempt. QCAD lists DWG as a Professional feature.",
    hatches:
      "We filled rings and kept the holes clear by selecting both circles. QCAD reserves automatic fill of complex boundaries for Professional.",
    "formatted-notes":
      "We changed a title’s typeface and height. Bold, italic and line spacing are there too, but the text editor has no controls for tabs, indents or columns.",
    "linked-tables":
      "QCAD Community can draw from a CSV file, but it doesn’t keep a table linked to the file.",
    "plot-styles":
      "We exported a monochrome PDF. QCAD Community has no command to load AutoCAD’s CTB or STB plot styles.",
    "path-arrays":
      "QCAD Community can repeat a block in rows and columns. Placing copies along a path requires QCAD Professional.",
    "reusable-blocks":
      "Editing one block updated eight copies. QCAD reserves block attributes for Professional.",
    "object-snaps":
      "We snapped to intersections in 2D. QCAD Community also lists endpoint, midpoint and center snaps.",
    "sheet-set-manager":
      "QCAD Community has no tool for organizing sheets across several drawings.",
    "trace-overlays":
      "QCAD Community has no separate overlay for review marks.",
    "drawing-packages":
      "QCAD Community has no command to gather a drawing and its linked files into one package.",
    "3d-modeling": "QCAD Community is a 2D drafting app.",
    "layer-controls":
      "We hid and locked layers. QCAD also lists Show Only Active Layer for isolating one layer.",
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
      "QCAD Community can merge drawings from the command line. We found no tool that highlights the differences.",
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
