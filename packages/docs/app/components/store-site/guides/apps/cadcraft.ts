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
  edition: "Tested December 2026 · Pre-alpha",
  choice: "A free, open-source AutoCAD alternative for 2D drafting",
  reason:
    "CADCraft’s web app is an option for a 2D plan that won’t go back to AutoCAD, if you can get a DXF. **Keep AutoCAD if a client needs an editable drawing back.**",
  verdict: {
    intro:
      "CADCraft is a free app for drawing 2D plans. If a client sends you a drawing to revise, **can you send it back in a format they can still edit?**",
    good: [
      "**Keep cutouts clear when you hatch a panel.** Our hatch stayed editable when we reopened the DXF and printed in black without filling the holes.",
      "**Walls can line up precisely.** Snap to endpoints, midpoints and line intersections.",
      "**You can lay out a drawing at scale.** Scale the view on the sheet while keeping the model at full size.",
    ],
    bad: [
      "**Ask for one DXF with the background included.** The separate desktop app supports DWGs and linked drawings, but saving a DWG can drop objects.",
      "**Save before closing the tab.** Otherwise you can lose the changes you just made.",
      "**Sending a drawing back to an AutoCAD office is risky.** Even drawings that looked right came back with changes.",
    ],
  },
  window: {
    src: "/store-preview/guides/cadcraft/twin-vent.png",
    width: 1440,
    height: 900,
    alt: "Our sample plate in CADCraft with the left circle selected and Properties showing a radius of 49 and a diameter of 98",
  },
  slides: [clipSlide(cadcraftPlan), clipSlide(cadcraftMenu)],
  headline: "How much of my AutoCAD drafting routine carries over?",
  body: "**You can still type commands, draw at full size and organize a plan in layers.** The biggest change is how you exchange drawings, because the web edition needs a DXF instead of a DWG.",
  result:
    "CADCraft lists DXF 2000 through 2018 as save options, so you’ll need another tool if the shop requires R12. Ask for a PDF of each sheet to check scale and note placement.",
  snag: "**Check notes that point to several places.** CADCraft’s documentation warns that separate arrows leading to the same note can merge.",
  comparison: "Features",
  tradeoff:
    "**Keep AutoCAD if you manage sheets across several drawings.** CADCraft supports scaled views on individual sheets, but lacks AutoCAD’s Sheet Set Manager and eTransmit for collecting linked files.\n\nScores for DWG, linked tables and linked drawings include CADCraft’s desktop app. The web edition can’t attach linked drawings.",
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
            "**CADCraft refused DWGs** and suggested DXF. CADCraft says its desktop app reads DWGs, though saving can drop objects.",
          ],
        },
        {
          app: "Drawings edited and saved as DXF (web)",
          cells: [
            { status: "missing", text: "0 of 20 passed" },
            "CADCraft opened all 18 DXFs and neither DWG. Fourteen drawings looked right in both apps. Even so, 17 copies gained an empty layer. Two lines under the drill notes were cut short in one drawing. **AutoCAD couldn’t open one saved copy**.",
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
    "**Consider CADCraft for personal 2D plans that don’t need to go back to AutoCAD.** Ask for a DXF to edit and send a PDF if the recipient only needs a printout.\n\nThe early version that Agent-Native installs can’t open DWGs or attach linked drawings. There’s no autosave, so save often and keep a backup.\n\n**Keep AutoCAD for client DWGs, 3D modeling or multi-drawing sheet sets.** CADCraft has gaps in Visual LISP support and can’t import AutoCAD’s binary plot styles.",
  feedback:
    "We used CADCraft web 0.21.0 to fill the Jubilee back panel by Joshua Vasquez (CC BY 4.0), print a one-page monochrome A4 PDF and edit the hatch after reopening the DXF. We also tried attaching a DWG and a DXF as references.",
  method: [
    ["We read the hole diameter on the plate in CADCraft web 0.21.0."],
    [
      "Other features come from CADCraft’s documentation and public code. For DWG, hatches, plot styles, 3D modeling, sheet layouts and DXF, we read the sources for the Agent-Native version, 0.21.0.",
    ],
    [
      "We also used 0.22.1 documentation and code, including the desktop app for DWG, CSV links and linked drawings. We used Autodesk’s documentation for AutoCAD.",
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
    [
      "It couldn’t open the two DWGs, and none of the 20 passed. AutoCAD couldn’t open one of the copies CADCraft saved.",
    ],
    ["In 14, the drawing itself looked right in both apps."],
    [
      "The 20 drawings are public files showing machine parts, panels and building components, published by seven companies and open hardware projects.",
    ],
    [
      "Most show a single part, and eight have fewer than 20 shapes. They don’t show how an app handles a full set of construction sheets.",
    ],
    [
      "AutoCAD is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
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
            "Our hatch left the holes clear and stayed editable after we reopened the DXF. The pattern printed in black on the PDF, but if the shop uses AutoCAD plot styles, check the line weights yourself.",
          ],
        },
        {
          text: [
            "For a detail at a different scale, put a scaled view on the sheet and leave the part at full size. Check the PDF against a known dimension before anyone cuts material.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "check-a-hole",
      heading: "How do I check the size of an unlabeled hole?",
      blocks: [
        {
          text: [
            "**Select the circle to read its diameter.** On this plate, the properties panel gave us both the radius and the diameter of the left opening.",
          ],
        },
        {
          text: [
            "The hole is 98 drawing units across. Before ordering a part with a 98 mm hole, check that the drawing uses millimeters.",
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
            "If the architect sends a separate drawing to use as a linked background, the web edition can’t attach it. Ask for a single DXF with the background included.",
          ],
        },
      ],
    },
  ],
  studies: {},
  notes: {
    "dwg-files":
      "The web edition rejected our DWGs. CADCraft documents DWG support on desktop, but objects can disappear when you save back to DWG.",
    hatches:
      "Our ANSI31 hatch left interior holes clear. CADCraft lists 23 patterns but shows no preview in the hatch dialog.",
    "formatted-notes":
      "You can’t preview final tab, indent or column placement while typing.",
    "linked-tables":
      "Desktop links CSV files only; you can’t link an Excel cell range or write changes back.",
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
      "AutoCAD compares model space; CADCraft compares the current tab, so check each layout separately.",
  },
  questions: [
    [
      "Does CADCraft save my work automatically?",
      "**The web edition has no autosave.** Save a DXF as you work and check that the file is on your computer before closing the tab. Only the desktop app lists automatic DXF saves.",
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
          text: "It's now my daily driver for my own projects",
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
