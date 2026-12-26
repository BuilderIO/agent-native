import { autocadPerformance } from "../autocad-performance";
import { cadcraftMenu, cadcraftPlan, clipSlide } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cadcraft: AppGuide = {
  id: "cadcraft",
  name: "CADCraft",
  path: "/apps/reviews/cadcraft/",
  title: "CADCraft review: A free 2D drafting app compared with AutoCAD",
  description:
    "CADCraft’s free web app suits DXF plans that won’t go back to AutoCAD. Keep AutoCAD if clients need editable drawings back, 3D models or linked sheet sets.",
  edition:
    "Tested December 2026 · CADCraft 0.21.0 web and 0.22.1 documentation · Pre-alpha",
  choice: "A free, open-source AutoCAD alternative for 2D drafting",
  reason:
    "CADCraft’s web app is an option for a 2D plan that won’t go back to AutoCAD, if you can get a DXF. **Keep AutoCAD if a client needs an editable drawing back.**",
  verdict: {
    intro:
      "CADCraft is a pre-alpha, open-source 2D drafting app that will feel familiar to AutoCAD users. **Agent-Native installs its web edition, which handles DXF drafting but leaves out DWG support, autosave and linked drawings.**",
    good: [
      "**Keep cutouts clear when you hatch a panel.** In the web edition, we could still adjust the hatch after reopening the DXF. The holes stayed clear and the pattern printed in black on one A4 PDF page.",
      "**Walls can line up precisely.** CADCraft’s documentation lists snaps for endpoints, midpoints and line intersections.",
      "**You can lay out a drawing at scale.** CADCraft’s documentation describes sheet views that do this while the model stays at full size.",
    ],
    bad: [
      "**The web edition can’t open DWG files or attach linked drawings.** It refused our DWGs, and linking a DXF just opened it in a separate tab. CADCraft says its desktop app reads DWGs and links drawings, though saving a DWG can drop objects.",
      "**Save before closing the tab.** The web edition has no autosave, so closing a tab can lose unsaved changes.",
      "**Sending a drawing back to an AutoCAD office is risky.** None of the 20 public drawings we tried passed our test, though in 14 the drawing itself looked right in both apps. Visual LISP support has gaps too, and CADCraft can’t import AutoCAD’s binary plot styles.",
    ],
  },
  window: {
    src: "/store-preview/guides/cadcraft/twin-vent.png",
    width: 1440,
    height: 900,
    alt: "Our sample plate in CADCraft with the left circle selected and Properties showing a radius of 49 and a diameter of 98",
  },
  slides: [clipSlide(cadcraftPlan)],
  headline: "Which DXF version should I ask for?",
  body: "**Agree on a DXF version with the shop before you draw.** CADCraft lists DXF 2000 through 2018 as save options. If the shop needs R12, you’ll need another way to supply it.",
  result:
    "For a drawing you’ll send back, ask for a PDF of each sheet too. It gives you a reference for checking the scale and placement of notes.",
  snag: "**Check notes that point to several places.** CADCraft’s documentation warns that separate arrows leading to the same note can merge.",
  comparison: "Features",
  tradeoff:
    "**A sheet and a sheet set are different jobs.** CADCraft supports scaled views on individual sheets, but lacks AutoCAD’s Sheet Set Manager for organizing sheets across drawings and eTransmit for collecting linked files. Scores for DWG, linked tables and linked drawings include CADCraft’s desktop app; the web edition can’t attach linked drawings.",
  performance: autocadPerformance.summary,
  compatibility: {
    heading: "Can a colleague carry on in AutoCAD?",
    table: {
      rowLabel: "AutoCAD round trip (18 DXFs, 2 DWGs)",
      takeaway:
        "Keep the original DWG and ask colleagues to check a sample DXF, one edit and every layout tab in AutoCAD before relying on it.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "AutoCAD DWG",
          cells: [
            { status: "missing", text: "0 of 2 in web edition" },
            "CADCraft web 0.21.0 refused DWGs and suggested DXF. CADCraft says its desktop app reads DWGs, though saving can drop objects.",
          ],
        },
        {
          app: "Drawings edited and saved as DXF (web)",
          cells: [
            { status: "missing", text: "0 of 20 passed" },
            "CADCraft web 0.21.0 opened all 18 DXFs and neither DWG. Fourteen drawings looked right in both apps. Even so, 17 copies gained an empty layer. Two lines under the drill notes were cut short in one drawing. AutoCAD couldn’t open one saved copy.",
          ],
        },
        {
          app: "DXF versions",
          cells: [
            { status: "partial", text: "DXF 2000 to 2018" },
            "CADCraft’s documentation says it can’t save R12. It also warns that separate lines connecting several arrows to one note can merge.",
          ],
        },
        {
          app: "Linked drawings (Xrefs)",
          cells: [
            { status: "missing", text: "Not in web edition" },
            "In our web test, trying to link a DXF opened a separate tab with no reference; CADCraft documents links on desktop, but it forgets which ones you unloaded when you close the file.",
          ],
        },
      ],
      caption:
        "File round-trip test used CADCraft web 0.21.0 on 20 public drawings (18 DXF, 2 DWG); desktop notes come from 0.22.1 documentation.",
    },
    body: "**Check layouts on desktop too.** One user reported that a DWG saved by CADCraft’s desktop app opened in AutoCAD but let them switch layouts only once.",
    evidence: {
      label: "Read the report about switching layouts in AutoCAD",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
  takeaway:
    "**Consider CADCraft for personal 2D plans that don’t need to go back to AutoCAD.** Ask for DXF files if you start from someone else’s drawing. Save often and keep a backup.\n\n**Keep AutoCAD for client DWGs, 3D modeling or multi-drawing sheet sets.** Keep it too if a routine you depend on needs Visual LISP.",
  feedback:
    "We used CADCraft web 0.21.0 to fill the Jubilee back panel by Joshua Vasquez (CC BY 4.0), print a monochrome PDF and edit the hatch after reopening the DXF. We also tried attaching a DWG and a DXF as references. Other features come from CADCraft’s documentation and public code. For DWG, hatches, plot styles, 3D modeling, sheet layouts and DXF, we read the sources for the Agent-Native version, 0.21.0. We also used 0.22.1 documentation and code, including the desktop app for DWG, CSV links and linked drawings. We used Autodesk’s documentation for AutoCAD.\n\nFor compatibility, we used CADCraft web 0.21.0 and 20 public drawings. A drawing had to look right in CADCraft and again in AutoCAD, with the same page tabs and units. We counted only copies that kept our edit without any other changes. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change. CADCraft added an empty layer to 17 copies. In another, two lines under the drill notes were cut short. It couldn’t open the two DWGs, and none of the 20 passed. AutoCAD couldn’t open one of the copies CADCraft saved. In 14, the drawing itself looked right in both apps. The 20 drawings are public files showing machine parts, panels and building components, published by seven companies and open hardware projects. Most show a single part, and eight have fewer than 20 shapes. They don’t show how an app handles a full set of construction sheets. AutoCAD is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.\n\nEach feature counts equally, with half credit for partial support. Last updated December 2026.",
  original: "autocad",
  stories: [
    {
      kind: "story",
      id: "check-a-hole",
      heading: "How big is the hole in this drawing?",
      blocks: [
        {
          text: [
            "**Select the circle and read Diameter in Properties.** In CADCraft’s web edition (0.21.0), the left opening on our two-vent plate measures 98 drawing units across.",
          ],
        },
        {
          text: [
            "The radius is 49. If you give the shop that number as the diameter, the hole will be half as wide as you intended. Check the drawing units before quoting a size in millimeters.",
          ],
        },
        {
          images: [
            {
              label: "CADCraft",
              src: "/store-preview/guides/cadcraft/twin-vent.png",
              width: 1440,
              height: 900,
              alt: "The left circle on a two-vent plate selected in CADCraft, with Diameter 98.0000 and Radius 49 in Properties",
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "floor-plan",
      heading: "Is CADCraft a good fit for floor plans?",
      blocks: [
        {
          text: [
            "**Yes, for a standalone plan you can deliver as a DXF or PDF.** AutoCAD users can keep drafting with typed commands. Put furniture and dimensions on separate layers to print a clean outline for one trade and a furnished plan for another.",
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
            "If the architect sends a separate drawing to use as a linked background, the web edition can’t attach it. Ask for a single DXF with the background included.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "save-a-drawing",
      heading: "Will my drawing survive if I close the tab?",
      blocks: [
        {
          text: [
            "**Save a DXF before you close the tab.** CADCraft’s web edition has no autosave. Check that DXF is selected under File > Default Save Format, then choose File > Save As.",
          ],
        },
        {
          text: [
            "The clip opens the File menu and highlights Save As, then closes the menu without saving. Make sure the file is on your computer before closing the drawing.",
          ],
        },
      ],
      clip: cadcraftMenu,
    },
  ],
  studies: {},
  notes: {
    "dwg-files":
      "The web edition rejected our DWGs. CADCraft documents DWG support on desktop, but objects can disappear when you save back to DWG.",
    hatches:
      "In our web test, an ANSI31 hatch left interior holes clear. CADCraft lists 23 patterns but shows no preview in the hatch dialog.",
    "formatted-notes":
      "You can’t preview final tab, indent or column placement while typing.",
    "linked-tables":
      "Desktop links CSV files only; you can’t link an Excel cell range or write changes back.",
    "plot-styles":
      "In our web test, monochrome plotting turned a cyan hatch black in a one-page PDF, but CADCraft can’t import AutoCAD’s binary CTB or STB files.",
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
      "In our web test, trying to link a DXF opened a second tab with no reference. Desktop supports attaching, reloading and unloading drawings, but forgets unloaded state when you close the file.",
    "dxf-files":
      "In our web test, a saved DXF reopened with editable hatch scale. CADCraft saves DXF 2000 through 2018 but not R12, and separate leader lines on multi-arrow callouts can merge.",
    "grid-and-circle-copies":
      "Both support changing the count and spacing of grid and circular copies.",
    "drawing-comparison":
      "AutoCAD compares model space; CADCraft compares the current tab, so check each layout separately.",
  },
  questions: [
    [
      "Does CADCraft save my work automatically?",
      "**Only the desktop app lists automatic DXF saves.** In the browser, save a copy as you work.",
      "CADCraft's known gaps",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
    ],
    [
      "Does CADCraft run on Linux?",
      "**Yes.** Linux desktop builds are available. If you work in a browser instead, ask for a DXF copy of any DWG you receive.",
      "CADCraft’s desktop downloads",
      "https://github.com/storytold/cadcraft/releases/tag/v0.22.1",
    ],
    [
      "Can I use my AutoCAD fonts in CADCraft?",
      "**Check for missing fonts.** CADCraft says its desktop app can load SHX fonts stored beside the drawing. Compare the labels with a reference PDF before printing.",
      "CADCraft’s font support",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
    ],
    [
      "What does pre-alpha mean for CADCraft?",
      "**Its makers don't think it's ready for real work yet.** They keep a public list of what has to be fixed first. Opening and saving DWG safely is on it.",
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
      name: "CADCraft",
      love: "A CADCraft user chose it for personal projects. Another describes drawing through an AI agent.",
      miss: "One user could open a DWG saved by CADCraft in AutoCAD but could switch layouts only once. Another reported trouble reading labels when zoomed out in CADCraft.",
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
};
