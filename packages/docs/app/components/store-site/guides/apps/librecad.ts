import { autocadPerformance } from "../autocad-performance";
import { clipSlide, librecadIsland } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const librecad: AppGuide = {
  id: "librecad",
  name: "LibreCAD",
  path: "/apps/reviews/librecad/",
  quickTake:
    "Use **LibreCAD** for a single sheet drawn to scale. Keep AutoCAD if the client needs a DWG back.",
  title: "LibreCAD review: Can it replace AutoCAD?",
  description:
    "LibreCAD draws 2D plans and parts you exchange as DXF and print as a scaled PDF sheet. See how its sheets, units and text survive a round trip.",
  edition: "Tested December 2026",
  choice: "A free, open-source AutoCAD alternative for 2D plans and parts",
  reason:
    "LibreCAD suits 2D work you can finish on one sheet. You can draft from measurements and send a scaled PDF, but a client who expects an editable AutoCAD drawing back may need to change how you exchange files.",
  verdict: {
    intro:
      "A **LibreCAD** floor plan can print correctly yet look different in AutoCAD. Check the labels before sending it.",
    good: [
      "**You can print only what matters.** Hide the furniture while you work on the walls, or keep a whole layer out of the print. Switch it back on and everything returns.",
      "**Keep repeated symbols consistent.** Copies of the same block update together, even after you close and reopen the drawing.",
      "**Export a plan to scale.** Our 1:50 PDF kept the measured span accurate to the nearest millimeter.",
    ],
    bad: [
      "**None of our DWGs opened.** LibreCAD’s FAQ points to the free ODA File Converter to turn them into DXF. Check what comes back, because our DXFs changed.",
      "**Both named sheets disappeared.** LibreCAD kept the floor plan but replaced the sheets with one empty layout.",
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
      src: "/store-preview/guides/librecad-review/plan.webp",
      alt: "LibreCAD shows the furnished River House floor plan in green and cyan beside the Layer Tree",
    },
    {
      src: "/store-preview/guides/librecad-review/house.webp",
      alt: "A three-bedroom home with labeled rooms and a carport in LibreCAD, with glazing highlighted in the Layer Tree",
      credit: works.floorplan,
    },
    clipSlide(librecadIsland),
  ],
  originalLead: "/store-preview/guides/autocad/office-plan-autocad.webp",
  headline: "How familiar is LibreCAD after AutoCAD?",
  body: "**Layers and snaps feel familiar, but the shortcuts change.** You can still enter a point relative to the last one with @.",
  result:
    "Type “tm” to trim a line. The familiar “tr” starts a circle instead.\n\nIn the Layer Tree, hide the furniture to see the floor plan or lock a section to select what’s underneath it.",
  snag: "Snap to both endpoints before adding a dimension. Placing it by eye made our part look longer than it was.",
  comparison: "Features",
  tradeoff:
    "**LibreCAD worked best when we could finish the job on one sheet.** We edited blocks, snapped dimensions to endpoints and filled rings without covering their holes.\n\nOur saved copies lost paper layouts, and LibreCAD has no tool for placing several scaled views on a sheet. Many of the missing rows are AutoCAD’s tools for 3D work, linked files and projects with many sheets.",
  performance: autocadPerformance.summary,
  compatibility: {
    heading: "Opening and returning AutoCAD drawings",
    table: {
      rowLabel: "Test",
      takeaway:
        "**A DXF can come back with different units** even when the drawing looks right in AutoCAD.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Opening five DWGs",
          cells: [
            { status: "missing", text: "0 of 5 opened" },
            "**None of our five DWGs opened** in LibreCAD’s basic importer, including both older R14 drawings.",
          ],
        },
        {
          app: "AutoCAD round trip (18 DXFs, 2 DWGs)",
          cells: [
            { status: "partial", text: "0 of 20 exact copies" },
            "**Three drawings that looked right changed units**, and four copies lost page tabs. All 18 copies gained unused line types, and AutoCAD couldn’t open one.",
          ],
        },
        {
          app: "Multi-sheet drawing reopened",
          cells: [
            { status: "partial", text: "Sheets can be lost" },
            "**Both named sheets disappeared.** LibreCAD kept the floor plan but replaced the sheets with one empty layout.",
          ],
        },
      ],
    },
    body: "**LibreCAD warned us that DWG support is incomplete.** Our DXF copies could also lose sheet tabs or change units.",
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
      body: "**Only copies that share a block update together.**\n\nEach insert from the Library Browser creates an independent block. Place subsequent copies from the Block List to keep them linked.",
      images: [
        {
          label: "LibreCAD, a shared planting symbol",
          src: "/store-preview/guides/librecad-review/library.webp",
          alt: "The Library Browser in LibreCAD beside a plan with three round planting symbols down the right margin",
        },
      ],
      credit: [
        {
          text: "LibreCAD’s guide to linked blocks",
          href: "https://docs.librecad.org/en/latest/guides/blocks.html",
        },
      ],
    },
    {
      kind: "images",
      id: "stretch-dimensions",
      heading: "Will a part keep its shape if I stretch it?",
      body: "**Stretching distorted our part even though the dimension updated.** With the dimension points included, the measurement changed from 37 to 47, but square shoulders turned into slopes.\n\nInclude the dimension’s reference point when you stretch a drawing. We stretched two identical rectangles from 100 mm to 120 mm. The label stayed at 100 mm on the copy where we left the right reference point out of the selection. On the other copy, we included it and the label changed to 120 mm. Both labels stayed that way after we reopened the files.",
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
    },
    {
      kind: "story",
      id: "zoom-to-detail",
      heading: "How do I check a dimension on a busy plan?",
      blocks: [
        {
          text: [
            "**Window Zoom takes you straight to the detail you box in.** Here it makes the kitchen island’s 2,410 mm width easy to read. Auto Zoom brings the whole studio back into view.",
          ],
        },
      ],
      clip: librecadIsland,
    },
    {
      kind: "images",
      id: "print-a-plan",
      heading: "Can I export a floor plan to scale?",
      body: "For a single sheet, yes. With the right drawing units, **our 1:50 PDF matched the expected length to the nearest millimeter.**\n\nA mix-up between meters and millimeters can still look convincing in the preview. We measured the PDF only, not a paper print.",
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
    },
    {
      kind: "images",
      id: "part-labels",
      heading: "Will the labels on a cutting plan stay readable?",
      body: "**A label can look wrong even when the text is intact.** We saw font instructions in the labels on a cutting plan and diamonds in place of some Cyrillic letters.",
      images: [
        {
          label: "LibreCAD, labels on cutting sheets",
          src: "/store-preview/guides/librecad-review/panels.webp",
          alt: "LibreCAD displays Arial beside the part codes on a row of narrow blue panels",
        },
      ],
      credit: [...creditParts([works.microhouse])],
    },
  ],
  takeaway:
    "**We’d use LibreCAD to mark up a DXF floor plan or draw a part for a single sheet.** You can work by coordinates, keep symbols consistent and export a PDF to scale.\n\nIts Features grade is low because we compare it with AutoCAD’s professional tools, including 3D modeling and sheet sets. If you only need simple 2D drawings, you can do without many of them.\n\n**We’d keep AutoCAD if the contract calls for DWG or a set of editable layouts.** Entire sheets can come back empty.",
  feedback: "We tested LibreCAD 2.2.1.6 on Linux (Debian 13.7).",
  method: [
    [
      "One section measured 111 by eye and 110 with endpoint snapping. On the stepped part, the dimension changed from 37 to 47. In a separate check in LibreCAD 2.2.1.6 on Ubuntu 24.04.5, we placed the dimension’s reference points 5 mm above the rectangle’s top corners. We selected both right corners each time and moved them 20 mm to the right. The height stayed at 50 mm. This check didn’t affect the grades.",
    ],
    [
      "After we forced LibreCAD to close, the autosaved file still contained the last circle we drew.",
    ],
    [
      "A script found geometry but no text elements in the CAM/plain SVG exports.",
    ],
    [
      "A script prepared our own starting drawings. We used the drawing tools for the edits, including snaps, layers, blocks, hatches and circular copies.",
    ],
    [
      "AutoCAD features come from Autodesk’s documentation. Remaining details come from LibreCAD’s documentation and public source code.",
    ],
    [
      "In our first set of 20 drawings, we added a layer to each DXF we could open, then added a note to a fresh copy of each. All 18 readable DXFs kept the note.",
    ],
    [
      "Four had lettering or layout problems. Six additional files included the three-bedroom house.",
    ],
    [
      "We tried two R14 drawings and one each from 2007, 2013 and 2018. None of the five DWGs opened.",
    ],
    [
      "We tried each at least twice. We inspected the reopened drawings in LibreCAD and used scripts to check notes, objects and layouts.",
    ],
    [
      "For compatibility, we used 20 public drawings. A drawing had to look right in LibreCAD and again in AutoCAD.",
    ],
    [
      "We counted only copies that kept our edit without any other changes. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change.",
    ],
    [
      "LibreCAD added unused line types to all 18 copies it saved and couldn’t open the two DWGs, so none of the 20 passed. AutoCAD couldn’t open one of the copies LibreCAD saved.",
    ],
    [
      "In 12, the drawing itself looked right in both apps. LibreCAD also changed the units in three of those 12 and lost page tabs in four of the 18 copies.",
    ],
    [
      "Our first view of two others showed only a corner, so we couldn’t judge how they looked.",
    ],
    [
      "AutoCAD is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "The drawing used millimeters. At 1:50, a script measured a 13.5 m span at 270.065 mm in the A3 PDF, against 270 mm expected.",
    ],
    [
      "The Features grade compares LibreCAD with AutoCAD’s professional tools and gives every row equal weight. It doesn’t rate how well LibreCAD handles a simple 2D drawing.",
    ],
    [
      "The comments quoted here come from Hacker News and the OSArch Community. Last updated December 2026.",
    ],
  ],
  original: "autocad",
  studies: {},
  questions: [
    [
      "Which DWG versions did LibreCAD have trouble with?",
      "**R14, 2007, 2013 and 2018.** LibreCAD describes DWG support as basic.",
      "LibreCAD’s FAQ on DWG support",
      "https://dokuwiki.librecad.org/doku.php/usage:faq",
    ],
    [
      "Can I send a labeled plan as SVG?",
      "**Use PDF if the lettering matters.** Room names, dimensions and the title disappeared in our CAM/plain SVG exports, while PNG kept the lettering.",
      "How LibreCAD prepares a sheet for printing",
      "https://docs.librecad.org/en/latest/guides/completion.html",
    ],
    [
      "How do I keep the hole clear when I hatch a ring?",
      "**Select both circles before starting Hatch.** The holes in our saved drawing stayed clear with both solid and diagonal fills.",
      "LibreCAD’s drawing tools",
      "https://docs.librecad.org/en/latest/ref/tools.html",
    ],
    [
      "Can I recover unsaved changes in LibreCAD?",
      "**Look beside the original for a filename starting with #.** Open that autosaved file and save a new copy.",
      "How LibreCAD names autosaved files",
      "https://docs.librecad.org/en/latest/getstart/configure.html",
    ],
    [
      "What if the right text is in the file but I see diamonds?",
      "**Our electrical diagram kept its text** even though some Cyrillic letters appeared as diamonds. We couldn’t establish the cause.",
      "Fonts included with LibreCAD",
      "https://docs.librecad.org/en/latest/appx/fonts.html",
    ],
  ],
  notes: {
    "dwg-files":
      "LibreCAD’s basic DWG importer couldn’t open any of our five DWG files.",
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
      name: "LibreCAD",
      love: "Users describe **drawing house plans** and adding measurements to a downloaded drawing without an account.",
      miss: "One user couldn’t open an architect’s DWG. Another wanted **better block and text tools**.",
      quotes: [
        {
          emphasis: "No account, no background service",
          text: "No account, no background service, completely gratis.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48769098",
        },
        {
          emphasis: "great for 2d work",
          text: "Also, librecad is great for 2d work, house plans, projected profile views etc.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41516801",
        },
        {
          emphasis: "couldn't even open my dwg",
          text: "The LibreCAD couldn't even open my dwg as it was some newer version.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49107377",
        },
        {
          emphasis: "lacks powerful grouping and block functions",
          text: "LibreCAD still lacks powerful grouping and block functions, and text could be better when compared to AutoCAD's DTEXT/MTEXT.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26280309",
        },
        {
          text: "Interesting, I use LibreCAD (fork of QCad) just for previewing dxf files (oda-file-converter to get them from .dwg), because it starts up blazingly fast (faster than anything else I could find) - literally less than a second. I found it very hard to use it for any real drawing though.",
          emphasis: "just for previewing dxf files",
          source: "OSArch Community, 2023",
          href: "https://community.osarch.org/thread/1748/p1#21182",
        },
      ],
    },
  ],
};
