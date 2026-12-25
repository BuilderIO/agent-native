import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const librecad: AppGuide = {
  id: "librecad",
  name: "LibreCAD",
  path: "/apps/reviews/librecad/",
  title: "LibreCAD review: Can it replace AutoCAD?",
  description:
    "LibreCAD draws 2D plans and parts you exchange as DXF and print as a scaled PDF sheet. See how its sheets, units and text survive a round trip.",
  edition: "Tested December 2026 · LibreCAD 2.2.1.6 on Linux (Debian 13.7)",
  choice: "A free, open-source AutoCAD alternative for 2D plans and parts",
  reason:
    "LibreCAD covers **single-sheet DXF plans** you mark up and send as a scaled PDF. A DWG needs a DXF copy first: none of the DWGs we tried opened, and even a readable DXF could lose its sheet layouts.",
  verdict: {
    intro:
      "LibreCAD handles single-sheet 2D plans you exchange as DXF and print as a scaled PDF, with keyboard commands and snaps. The tradeoffs come when you exchange files. None of the DWGs we tried opened, and sheet layouts, units and text can change in a DXF.",
    good: [
      "**Make a clean copy for printing.** We could hide furniture while working on the walls or keep an entire layer out of the print preview. Switching the furniture layer back on brought it straight back.",
      "**Update a repeated symbol once.** Adding a circle to one plant in the Block List changed all three on our plan. The new outlines were still there when we reopened it.",
      "**Make a PDF to scale.** With the drawing in millimeters and the scale set to 1:50, a known span came out at the expected length to the nearest millimeter.",
    ],
    bad: [
      "**Get a DXF before you start.** Even two older R14 DWGs failed to open. LibreCAD offered DXF for saving our edits, so agree on that format with whoever needs the drawing back.",
      "**You can lose the sheets around a plan.** We saved a two-sheet drawing, closed it and opened it again. The house was there, but one empty layout had replaced the two named sheets.",
      "**Proofread the part numbers.** LibreCAD displayed “Arial” inside the labels on a cutting plan. On a separate electrical drawing, Cyrillic letters appeared as diamonds on our system.",
    ],
  },
  window: {
    src: "/store-preview/guides/librecad-review/house.webp",
    width: 2880,
    height: 1800,
    alt: "A three-bedroom home with labeled rooms and a carport in LibreCAD, with glazing highlighted in the Layer Tree",
  },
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
      src: "/store-preview/guides/librecad-review/plan.webp",
      alt: "LibreCAD shows the furnished River House floor plan in green and cyan beside the Layer Tree",
      caption: "Drawing by us, CC0.",
    },
  ],
  originalLead: "/store-preview/guides/autocad/office-plan-autocad.webp",
  headline: "Can I keep drawing from the keyboard?",
  body: "Press Space to type a command. If you use relative coordinates in AutoCAD, **the familiar @ still lets you measure from the last point**. We used it to draw the little notch for a key inside a hub. The command history on the right also shows measurements, though we had to scroll down to see the latest one.\n\nWatch the shortcuts. Lowercase “l” and “c” started a line and a circle. Typing tr started a circle tool when we wanted Trim. LibreCAD lists tm for Trim in the menu.",
  result:
    "For a drawing with lots of layers, the Layer Tree keeps useful controls together. We could hide the furniture with the eye icon and lock a section so the next click picked a different circle underneath.",
  snag: "Check which snap is active before placing a dimension. On the same section we got 111 by eye and 110 when we snapped to the endpoints.",
  comparison: "Features",
  tradeoff:
    "**LibreCAD worked best when we could finish the job on one sheet.** We edited blocks, snapped dimensions to endpoints and filled rings without covering their holes. Our saved copies lost paper layouts, and LibreCAD has no tool for placing several scaled views on a sheet. Many of the missing rows are AutoCAD’s tools for 3D work, linked files and projects with many sheets. For a floor plan or a flat part, look at layers, blocks, snaps and DXF first.",
  compatibility: {
    heading: "Can someone using AutoCAD pick up my drawing?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Ask for a DXF, send a reference PDF with your edits, and have the recipient check one returned copy before committing a project.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "DWG files",
          cells: [
            { status: "missing", text: "0 of 5 opened" },
            "We tried each of the five DWGs at least twice. None opened, including two older R14 DWGs.",
          ],
        },
        {
          app: "Edited DXF back to AutoCAD",
          cells: [
            { status: "partial", text: "0 of 20 exact copies" },
            "LibreCAD opened 18 of 20 public drawings. The other two were DWGs. In 12, the drawing looked right in both LibreCAD and AutoCAD, but no copy had only our change. LibreCAD added unused line types to every copy, changed the units in three of those 12 and lost page tabs in four copies. AutoCAD couldn’t open one copy.",
          ],
        },
        {
          app: "Multi-sheet drawing reopened",
          cells: [
            { status: "partial", text: "Sheets can be lost" },
            "One two-sheet drawing we made reopened with the house intact but one empty layout in place of the two named sheets.",
          ],
        },
      ],
    },
    body: "**Check the returned copy against the PDF:** sheet names, units, dimensions and text. LibreCAD warned us about incomplete DWG support.",
    evidence: {
      label: "LibreCAD’s advice on exchanging drawings",
      href: "https://dokuwiki.librecad.org/doku.php/usage:faq",
    },
  },
  stories: [
    {
      kind: "images",
      id: "repeated-symbols",
      heading: "Can I change every copy of a symbol at once?",
      body: "Yes, if they share a block. **Insert the symbol once from the Library Browser, then place the other copies from the Block List.** LibreCAD’s manual warns that repeated inserts from the browser create independent blocks. When we added a rim to a shared plant symbol, all three plants gained the outline.",
      images: [
        {
          label: "LibreCAD, a shared planting symbol",
          src: "/store-preview/guides/librecad-review/library.webp",
          alt: "The Library Browser in LibreCAD beside a plan with three round planting symbols down the right margin",
        },
      ],
      credit: [
        "Our own drawing, CC0. ",
        {
          text: "LibreCAD’s guide to linked blocks",
          href: "https://docs.librecad.org/en/latest/guides/blocks.html",
        },
      ],
    },
    {
      kind: "images",
      id: "stretch-dimensions",
      heading: "Will dimensions follow an edit?",
      body: "It depends on what you select. Our first stretch left the old measurement in place. The next one changed it from 37 to 47, but **the upright edges of the step now sloped**. Include the points that define the dimension, then check the outline as well as the number. We didn’t establish that the measurement updates automatically.",
      images: [
        {
          label: "LibreCAD, before stretching",
          src: "/store-preview/guides/librecad-review/hub.webp",
          alt: "The section on the right in LibreCAD has an upright step and a dimension of 37",
        },
        {
          label: "LibreCAD, after stretching",
          src: "/store-preview/guides/librecad-review/recovery.webp",
          alt: "The section in LibreCAD now reads 47, with sloping shoulders where the step used to be square",
        },
      ],
      credit: ["Our own drawing, CC0."],
    },
    {
      kind: "images",
      id: "print-a-plan",
      heading: "Can I export a floor plan to scale?",
      body: "Yes. **Check the drawing units before you trust the preview.** A mix-up between meters and millimeters gave us a convincing preview at the wrong scale. A script confirmed the scale in our corrected PDF. We didn’t print it. On paper, choose actual size and check a known length with a ruler.\n\nFor editable sheets, keep the original. In a separate check we hid the fixtures in a two-sheet version of this plan prepared by script and saved it. A script found that Ground and Kitchen had been replaced by one empty layout.",
      images: [
        {
          label: "LibreCAD, A3 print preview",
          src: "/store-preview/guides/librecad-review/sheet.webp",
          alt: "LibreCAD’s monochrome preview shows the furnished River House plan on one sheet",
        },
        {
          label: "LibreCAD, reopened drawing",
          src: "/store-preview/guides/librecad-review/layouts.webp",
          alt: "LibreCAD shows the River House drawing without furniture after saving the two-sheet example",
        },
      ],
      credit: ["Our own drawing, CC0."],
    },
    {
      kind: "images",
      id: "part-labels",
      heading: "Will the labels still make sense?",
      body: "Look at the text running up the narrow panels in the middle. **“Arial” appears as part of the label.** The original drawing uses that word in its font instructions. In LibreCAD it was visible before and after saving. Check a sheet at reading size before using it to identify cut parts.",
      images: [
        {
          label: "LibreCAD, labels on cutting sheets",
          src: "/store-preview/guides/librecad-review/panels.webp",
          alt: "LibreCAD displays Arial beside the part codes on a row of narrow blue panels",
        },
      ],
      credit: [
        {
          text: "WikiHouse Microhouse by wikihouseproject",
          href: "https://github.com/wikihouseproject/Microhouse/blob/5a57dbab774f3e8f6697a136f73d46e586fff447/Microhouse_WRENchassis_v0.5.dxf",
        },
        {
          text: "CC BY-SA 3.0",
          href: "https://creativecommons.org/licenses/by-sa/3.0/",
        },
        " · Shown on white with two layer colors changed.",
      ],
    },
  ],
  takeaway:
    "**We’d use LibreCAD to mark up a DXF floor plan or draw a part for a single sheet.** You can work by coordinates, keep symbols consistent and check a known dimension in the exported PDF. Its Features grade is low because we compare it with AutoCAD’s professional tools, including 3D modeling and sheet sets. If you only need simple 2D drawings, you can do without many of them.\n\n**We’d keep AutoCAD if the contract calls for DWG or a set of editable layouts.** A readable plan doesn’t tell you what happened to the sheets. Keep the originals until the recipient has checked the copy.",
  feedback:
    "We tested LibreCAD 2.2.1.6 on Linux. A script prepared our own starting drawings. We used the drawing tools for the edits, including snaps, layers, blocks, hatches and circular copies. AutoCAD features come from Autodesk’s documentation. Remaining details come from LibreCAD’s documentation and public source code.\n\nIn our first set of 20 drawings, we added a layer to each DXF we could open, then added a note to a fresh copy of each. All 18 readable DXFs kept the note. Four had lettering or layout problems. Six additional files included the three-bedroom house. All five DWG files we tried failed to open. We tried each at least twice. We inspected the reopened drawings in LibreCAD and used scripts to check notes, objects and layouts.\n\nFor compatibility, we used 20 public drawings. A drawing had to look right in LibreCAD and again in AutoCAD. We counted only copies that kept our edit without any other changes. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change. LibreCAD added unused line types to all 18 copies it saved and couldn’t open the two DWGs, so none of the 20 passed. AutoCAD couldn’t open one of the copies LibreCAD saved. In 12, the drawing itself looked right in both apps. LibreCAD also changed the units in three of those 12 and lost page tabs in four of the 18 copies. Our first view of two others showed only a corner, so we couldn’t judge how they looked. AutoCAD is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.\n\nFor the 1:50 scale check, a script measured a 13.5 m span at 270.065 mm in the A3 PDF, against 270 mm expected.\n\nThe Features grade compares LibreCAD with AutoCAD’s professional tools and gives every row equal weight. It doesn’t rate how well LibreCAD handles a simple 2D drawing. The comments quoted here come from Hacker News. Last updated December 2026.",
  original: "autocad",
  studies: {},
  questions: [
    [
      "Which DWG versions did LibreCAD have trouble with?",
      "**R14, 2007, 2013 and 2018.** We tried two R14 drawings and one from each of the other versions. LibreCAD describes its DWG support as basic. Ask for a DXF copy before you start.",
      "LibreCAD’s FAQ on DWG support",
      "https://dokuwiki.librecad.org/doku.php/usage:faq",
    ],
    [
      "Can I send a labeled plan as SVG?",
      "**Use PDF if the lettering matters.** Our CAM/plain SVG exports lost room names, dimensions and the title when viewed. A script found geometry but no text elements. The PNG kept the lettering.",
      "How LibreCAD prepares a sheet for printing",
      "https://docs.librecad.org/en/latest/guides/completion.html",
    ],
    [
      "How do I keep the hole clear when I hatch a ring?",
      "**Select both circles before starting Hatch.** We tried a solid fill and a diagonal pattern. Both openings stayed clear when we reopened the drawing.",
      "LibreCAD’s drawing tools",
      "https://docs.librecad.org/en/latest/ref/tools.html",
    ],
    [
      "Can I recover unsaved changes in LibreCAD?",
      "**Look beside the original for a filename starting with #.** We waited for autosave, then forced the app to close from the command line. We had to open the autosaved copy ourselves to recover the last circle and save a new copy.",
      "How LibreCAD names autosaved files",
      "https://docs.librecad.org/en/latest/getstart/configure.html",
    ],
    [
      "What if the right text is in the file but I see diamonds?",
      "**Check the fonts available on your machine before retyping the labels.** Our electrical diagram showed diamonds in place of Cyrillic letters, but a script found the original strings intact. We didn’t establish the cause.",
      "Fonts included with LibreCAD",
      "https://docs.librecad.org/en/latest/appx/fonts.html",
    ],
  ],
  credits: [
    {
      text: "Pictures: The River House plan is our own drawing, CC0.",
    },
  ],
  notes: {
    "dwg-files":
      "LibreCAD has a basic DWG importer, but all five files we tried failed to open. We tried each at least twice.",
    hatches:
      "We filled rings and kept the holes clear by selecting both circles. We didn’t test automatic fill of complex boundaries.",
    "formatted-notes":
      "We added multiline notes. You can change fonts and line spacing, but the editor has no controls for tabs, indents or columns.",
    "linked-tables":
      "LibreCAD can import points from a text file. We found no way to keep a table linked to a spreadsheet.",
    "plot-styles":
      "We exported a monochrome PDF. LibreCAD has no command to load AutoCAD’s CTB or STB plot styles.",
    "path-arrays":
      "LibreCAD can repeat a block in rows and columns, but it can’t spread copies along a path.",
    "reusable-blocks":
      "Editing one block updated three copies. LibreCAD can’t create dynamic blocks.",
    "object-snaps":
      "We snapped to endpoints in 2D. LibreCAD also lists midpoint, center and intersection snaps. Its manual flags a limit on intersections with polylines.",
    "sheet-set-manager":
      "LibreCAD has no tool for organizing sheets across several drawings.",
    "trace-overlays":
      "LibreCAD has no separate overlay for review marks. Marking up on a new layer still changes the drawing.",
    "drawing-packages":
      "LibreCAD has no command to gather a drawing and its linked files into one package.",
    "3d-modeling": "LibreCAD is a 2D drafting app.",
    "layer-controls":
      "We hid and locked layers and kept one out of the print preview. LibreCAD also has Show Active Layer Only for isolating one layer.",
    "dimension-styles":
      "We changed scale and precision for the drawing. LibreCAD can’t save named dimension styles and switch between them.",
    "geometric-constraints":
      "LibreCAD can draw a parallel line, but it doesn’t keep the lines parallel when you rotate one.",
    "sheet-layouts":
      "Our saved copies lost named paper layouts. LibreCAD can scale a printout but has no tool for placing scaled views on a sheet.",
    "linked-drawings":
      "Importing a drawing as a block copies it into your file. LibreCAD can’t attach an external drawing and reload it.",
    "dxf-files":
      "LibreCAD saved our edits as DXF 2007, but two named sheets disappeared from a saved drawing.",
    "grid-and-circle-copies":
      "LibreCAD can make both, but it can’t change a circular pattern’s count and spacing afterward, because the copies are separate objects. You can change the rows, columns and spacing of a block repeated in a grid.",
    "drawing-comparison":
      "LibreCAD has no tool to highlight changes between two drawings.",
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
      name: "LibreCAD",
      love: "Users describe **drawing house plans** and adding measurements to a downloaded drawing without an account.",
      miss: "One user couldn’t open an architect’s DWG. Another wanted **better block and text tools**.",
      quotes: [
        {
          text: "No account, no background service, completely gratis.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48769098",
        },
        {
          text: "Also, librecad is great for 2d work, house plans, projected profile views etc.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41516801",
        },
        {
          text: "The LibreCAD couldn't even open my dwg as it was some newer version.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49107377",
        },
        {
          text: "LibreCAD still lacks powerful grouping and block functions, and text could be better when compared to AutoCAD's DTEXT/MTEXT.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26280309",
        },
      ],
    },
  ],
};
