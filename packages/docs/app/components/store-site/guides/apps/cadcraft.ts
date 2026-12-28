import { autocadPerformance } from "../autocad-performance";
import {
  cadcraftCheckHole,
  cadcraftDraftPanel,
  cadcraftMenu,
  cadcraftPlan,
  clipSlide,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const jubileePanel = {
  src: "/store-preview/guides/cadcraft/jubilee-hatch.png",
  width: 1440,
  height: 900,
  alt: "Cyan diagonal lines fill the Jubilee back panel in CADCraft, leaving the holes and slots clear",
};

export const cadcraft: AppGuide = {
  id: "cadcraft",
  name: "CADCraft",
  path: "/apps/reviews/cadcraft/",
  title: "CADCraft review: A free 2D drafting app compared with AutoCAD",
  description:
    "CADCraft’s free web app suits DXF plans that won’t go back to AutoCAD. Keep AutoCAD if clients need editable drawings back, 3D models or linked sheet sets.",
  edition: "Tested December 2026 · Pre-alpha",
  choice: "A free, open-source AutoCAD alternative for 2D drafting",
  reason:
    "CADCraft’s web app is an option for a 2D plan that won’t go back to AutoCAD, if you can get a DXF. **Keep AutoCAD if a client needs an editable drawing back.**",
  verdict: {
    intro:
      "A drawing can look right in **CADCraft** and still change when your client opens it in AutoCAD.",
    good: [
      "**Keep cutouts clear when you hatch a panel.** The pattern on our panel printed in black and stayed editable in the saved DXF.",
      "**Walls can line up precisely.** Snap to endpoints, midpoints and line intersections.",
      "**You can lay out a drawing at scale.** Scale the view on the sheet while keeping the model at full size.",
    ],
    bad: [
      "**It’s still pre-alpha.** Its makers advise against using it for client work.",
      "**Linked drawings won’t appear in the plan here.** The separate desktop app supports DWGs and linked drawings, but saving a DWG can drop objects.",
      "**Sending a drawing back to an AutoCAD office is risky.** Even drawings that looked right came back with changes.",
    ],
  },
  window: jubileePanel,
  hideOriginalGallery: true,
  slides: [clipSlide(cadcraftPlan), clipSlide(cadcraftMenu)],
  headline: "How much of my AutoCAD drafting routine carries over?",
  body: "**You can still type commands and draw at full size.** You can organize a plan in layers too, but the app you get here needs DXF files instead of DWGs.",
  result:
    "CADCraft lists DXF 2000 through 2018 as save options, so you’ll need another tool if the shop requires R12.",
  snag: "**Arrows pointing to the same note can merge.**",
  comparison: "Features",
  tradeoff:
    "**Keep AutoCAD if you manage sheets across several drawings.** CADCraft supports scaled views on individual sheets, but lacks AutoCAD’s Sheet Set Manager and eTransmit for collecting linked files.\n\nThe version you install here can’t open DWG files or attach linked drawings. CADCraft’s own desktop app supports both, but saving a DWG can drop objects.",
  performance: autocadPerformance.summary,
  compatibility: {
    heading: "Can a colleague carry on in AutoCAD?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Even a DXF can come back changed.** Two lines under the drill notes came back short in one drawing.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "AutoCAD DWG",
          cells: [
            { status: "missing", text: "Neither DWG opened here" },
            "**CADCraft refused DWGs** and suggested DXF. CADCraft says its desktop app reads DWGs, though saving can drop objects.",
          ],
        },
        {
          app: "AutoCAD round trip (18 DXFs, 2 DWGs)",
          cells: [
            { status: "missing", text: "0 of 20 passed" },
            "**AutoCAD couldn’t open one saved copy.** CADCraft cut two lines short under the drill notes in one drawing and added an empty layer to 17 of 18 copies.",
          ],
        },
        {
          app: "DXF versions",
          cells: [
            { status: "partial", text: "DXF 2000 to 2018" },
            "CADCraft can’t save R12. Separate lines connecting several arrows to one note can merge.",
          ],
        },
        {
          app: "Linked drawings (Xrefs)",
          cells: [
            { status: "missing", text: "No linked drawing here" },
            "**The linked DXF opened in a separate tab** instead of appearing in the plan. The desktop app supports links but forgets which ones you unloaded when you close the file.",
          ],
        },
      ],
      caption:
        "We checked 18 DXFs and two DWGs in the app you get here. We used the desktop documentation for the separate download.",
    },
    body: "**One user could switch layouts only once** in AutoCAD after opening a DWG saved by CADCraft’s desktop app.",
    evidence: {
      label: "Read the report about switching layouts in AutoCAD",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
  takeaway:
    "**Consider CADCraft for personal 2D plans that don’t need to go back to AutoCAD.** You can edit a DXF and send a PDF for printing.\n\nThe early version that Agent-Native installs can’t open DWGs or attach linked drawings. There’s no autosave, so closing a tab can lose unsaved edits.\n\n**Keep AutoCAD for client DWGs, 3D modeling or multi-drawing sheet sets.** CADCraft has gaps in Visual LISP support and can’t import AutoCAD’s binary plot styles.",
  feedback:
    "We used CADCraft web 0.21.0 to fill the Jubilee back panel by Joshua Vasquez (CC BY 4.0), print a one-page monochrome A4 PDF and edit the hatch after reopening the DXF. We also tried attaching a DWG and a DXF as references.",
  method: [
    ["We read the hole diameter on the plate in CADCraft web 0.21.0."],
    [
      "Other features come from CADCraft’s documentation and public code. For DWG, hatches, plot styles, 3D modeling, sheet layouts and DXF, we read the sources for the Agent-Native version, 0.21.0.",
    ],
    [
      "On a Mac with Agent-Native Desktop 0.2.2508, we installed CADCraft through Get, created a two-column table and chose a CSV in the Mac file picker. We also used 0.22.1 documentation and code, including the desktop app for DWG, CSV links and linked drawings. We used Autodesk’s documentation for AutoCAD.",
    ],
    [
      "For compatibility, we used CADCraft web 0.21.0 and 20 public drawings. A drawing had to look right in CADCraft and again in AutoCAD, with the same page tabs and units.",
    ],
    [
      "We counted only copies that kept our edit without any other changes. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change.",
    ],
    [
      "CADCraft added an empty layer to 17 copies. In another, two lines under the drill notes were cut short.",
    ],
    ["CADCraft opened all 18 DXFs and neither DWG. None of the 20 passed."],
    [
      "In 14, the drawing itself looked right in both apps. AutoCAD couldn’t open one of the copies CADCraft saved.",
    ],
    [
      "The 20 drawings are public files showing machine parts, panels and building components, published by seven companies and open hardware projects.",
    ],
    [
      "Most show a single part, and eight have fewer than 20 shapes. They don’t show how an app handles a full set of construction sheets.",
    ],
    [
      "AutoCAD is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Each feature counts equally, with half credit for partial support. Last updated December 2026.",
    ],
  ],
  original: "autocad",
  stories: [
    {
      kind: "story",
      id: "draft-a-panel",
      heading: "Can I revise a panel drawing for the shop?",
      blocks: [
        {
          text: [
            "**You can lay out repeated holes, change their spacing and mark the material around them.** CADCraft supports snapping to centers and intersections, and you can change the spacing or count in a grid or circular pattern.",
          ],
        },
        {
          text: [
            "The cyan hatch left the holes clear and stayed editable when we reopened the DXF. It printed in black in the monochrome PDF, though CADCraft can’t import AutoCAD’s binary plot styles for line weights.",
          ],
        },
        {
          images: [{ label: "CADCraft", ...jubileePanel }],
        },
        {
          text: [
            "For a detail at a different scale, put a scaled view on the sheet and leave the part at full size.",
          ],
        },
      ],
      clip: cadcraftDraftPanel,
      credit: [
        {
          text: "Jubilee back panel by Joshua Vasquez",
          href: "https://github.com/machineagency/jubilee/blob/c877bd2e889560c83da2a68479641a4f7f0d9b83/frame/fabrication_exports/machined_parts/panels/machined_back_panel/back_panel.DXF",
        },
        " (",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        "). We added the hatch.",
      ],
    },
    {
      kind: "story",
      id: "check-a-hole",
      heading: "How do I check the size of an unlabeled hole?",
      blocks: [
        {
          text: [
            "Select the circle and open Properties to see its radius and diameter.",
          ],
        },
        {
          text: [
            "The left hole on our two-vent plate measured 98 units across. **That’s 98 mm only if the drawing uses millimeters.**",
          ],
        },
      ],
      clip: cadcraftCheckHole,
    },
    {
      kind: "story",
      id: "floor-plan",
      heading: "Is CADCraft a good fit for floor plans?",
      blocks: [
        {
          text: [
            "**Yes, for a standalone plan you can deliver as a DXF or PDF.** Put furniture and dimensions on separate layers to print a clean outline for one trade and a furnished plan for another.",
          ],
        },
        {
          images: [
            {
              label: "CADCraft",
              src: "/store-preview/guides/autocad/plan-cadcraft.webp",
              alt: "A small studio floor plan in CADCraft with its dimensions, and the list of layers beside it",
              width: 1559,
              height: 899,
            },
          ],
        },
        {
          text: [
            "Ask the architect for one DXF with the background included. You can’t attach a separate background drawing here.",
          ],
        },
      ],
    },
  ],
  studies: {},
  notes: {
    "dwg-files":
      "CADCraft’s web app needs DXF. Its separate desktop app opened both DWGs but warned that it had skipped a data table. Saving as DWG can also drop objects.",
    hatches:
      "Our ANSI31 hatch left interior holes clear. CADCraft lists 23 patterns but shows no preview in the hatch dialog.",
    "formatted-notes":
      "You can’t preview final tab, indent or column placement while typing.",
    "linked-tables":
      "In CADCraft, select the table border and choose Insert → Data Link. Picking a CSV filled our table with names and cities. We didn’t check whether later changes to the file carried over. You can’t link an Excel range or write changes back.",
    "plot-styles":
      "Monochrome plotting turned our cyan hatch black in a one-page PDF, but CADCraft can’t import AutoCAD’s binary CTB or STB files.",
    "path-arrays":
      "Copies along a path don’t follow if you change the path later.",
    "reusable-blocks":
      "Editing a block updates all copies; you can adjust an existing dynamic block, but only AutoCAD can create one.",
    "object-snaps":
      "Both cover endpoints, midpoints, centers and intersections; only AutoCAD adds 3D snaps.",
    "sheet-set-manager":
      "Supports individual sheets, but lacks AutoCAD’s Sheet Set Manager for multi-drawing sets.",
    "trace-overlays":
      "No AutoCAD Trace equivalent; marking up a separate layer still changes the drawing.",
    "drawing-packages":
      "No eTransmit equivalent; collect linked files yourself before sending a drawing.",
    "3d-modeling": "No 3D solids or surfaces.",
    "layer-controls": "Both support hiding, isolating and locking layers.",
    "dimension-styles": "Both support saving named dimension styles.",
    "geometric-constraints":
      "Both can keep two lines parallel when you rotate one.",
    "sheet-layouts": "Both support scaled views on a sheet.",
    "linked-drawings":
      "Trying to link a DXF opened a second tab with no reference. Desktop supports attaching, reloading and unloading drawings, but forgets unloaded state when you close the file.",
    "dxf-files":
      "Our saved DXF reopened with editable hatch scale. CADCraft saves DXF 2000 through 2018 but not R12, and separate leader lines on multi-arrow callouts can merge.",
    "grid-and-circle-copies":
      "Both support changing the count and spacing of grid and circular copies.",
    "drawing-comparison":
      "AutoCAD compares model space. CADCraft compares only the current tab.",
  },
  questions: [
    [
      "Does CADCraft save my work automatically?",
      "**Save a DXF before closing the tab.** Only the separate desktop app offers automatic DXF saves.",
      "CADCraft's known gaps",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
    ],
    [
      "Does CADCraft run on Linux?",
      "**CADCraft is available for Linux.** The browser version needs a DXF copy of a DWG.",
      "CADCraft’s desktop downloads",
      "https://github.com/storytold/cadcraft/releases/tag/v0.22.1",
    ],
    [
      "Can I use my AutoCAD fonts in CADCraft?",
      "**The desktop app can load SHX fonts** stored beside the drawing, according to CADCraft.",
      "CADCraft’s font support",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
    ],
    [
      "What does pre-alpha mean for CADCraft?",
      "**Its makers still advise against using it for client work.** Their list of unfinished work includes opening and saving DWGs safely.",
      "What CADCraft still has to fix",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
    ],
    [
      "Can I add a missing tool to CADCraft?",
      "**A mod adds a tool to the app.** Group circles sorts holes by size and layer. Total paths adds up line lengths for an estimate.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "AutoCAD",
      love: "One user likes **typing commands** while drawing.",
      miss: "One beginner still felt **overwhelmed after two days** of tutorials.",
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
      name: "CADCraft",
      love: "A CADCraft user chose it for personal projects. Another describes drawing through an AI agent.",
      miss: "One user could open a DWG saved by CADCraft in AutoCAD but could switch layouts only once. Another reported trouble reading labels when zoomed out in CADCraft.",
      quotes: [
        {
          emphasis: "my daily driver for my own projects",
          text: "Less features, sure, but it does everything I need, other than .dwg write support. It's now my daily driver for my own projects, and I expect this will be the last year I pay my AutoCAD license for commercial work.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802425",
        },
        {
          emphasis: "exactly what our profession is missing",
          text: "I drive it through the MCP bridge, and the agent-first approach is exactly what our profession is missing.",
          source: "GitHub, 2026, on using an AI agent",
          href: "https://github.com/storytold/cadcraft/issues/748",
        },
        {
          emphasis: "switching between layouts stops working",
          text: "Drawings with several layouts saved by CADCraft as DWG open in AutoCAD 2026, but switching between layouts stops working. In CADCraft the same file works.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/cadcraft/issues/3451",
        },
        {
          emphasis: "quite illegible quite quickly",
          text: "A lack of anti-aliasing makes the text labels quite illegible quite quickly.",
          source: "GitHub, 2026, on zooming out",
          href: "https://github.com/storytold/cadcraft/issues/3098",
        },
      ],
    },
  ],
};
