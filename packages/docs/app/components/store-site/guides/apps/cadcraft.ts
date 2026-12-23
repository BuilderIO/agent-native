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
      "The Store installs CADCraft’s web edition. Its drawing tools sit on the left, with a command line below the plan and the Properties panel on the right.",
    good: [
      "**Keep holes clear when you shade a part.** The hatch on our panel left the holes clear. We could still change its scale after reopening the DXF in the web app. A monochrome plot turned the cyan hatch black in a one-page A4 PDF.",
      "**Line up walls precisely.** CADCraft lists tools that snap to the end or midpoint of a line and to the intersection of two lines.",
      "**Show a drawing at scale.** CADCraft’s guide describes how to set the scale of a view on a sheet while keeping the drawing at full size.",
    ],
    bad: [
      "**The Store’s web app can’t open DWG files or attach linked drawings.** It rejected a DWG we tried to attach and opened a DXF in a separate tab. Neither drawing listed a link. CADCraft says its desktop app can open DWGs and link drawings, but saving a DWG can drop objects.",
      "**Save before closing the tab.** CADCraft’s notes say the browser edition has no autosave.",
      "**Check your office tools first.** CADCraft’s notes list gaps in Visual LISP and say it can’t import AutoCAD’s binary plot styles.",
    ],
  },
  window: {
    src: "/store-preview/apps/cadcraft.webp",
    width: 1600,
    height: 1000,
    alt: "An apartment floor plan in CADCraft, with a room schedule and the Properties panel on the right",
  },
  slides: [
    {
      src: "/store-preview/apps/cadcraft.webp",
      alt: "An apartment floor plan in CADCraft, with a room schedule and the Properties panel on the right",
      caption:
        "The plan shows the rooms and their measurements. The table lists each room’s area.",
      credit: {
        text: "Image from CADCraft 0.21.0",
        href: "https://raw.githubusercontent.com/storytold/cadcraft/v0.21.0/docs/images/ui-apartment.png",
      },
    },
  ],
  headline: "Which DXF version should I ask for?",
  body: "Before you start drawing, **agree on a DXF version that both sides can save.** CADCraft’s documentation lists DXF 2000 through 2018 for saving. If a workshop needs the older R12 format, CADCraft can’t supply it.",
  result:
    "For a drawing you’ll send back, ask for a PDF of each sheet too. It gives you a reference for checking the scale and placement of notes.",
  snag: "Check notes with several arrows. CADCraft’s documentation warns that the separate lines connecting them to a single note can merge.",
  comparison: "Features",
  tradeoff:
    "**A sheet and a sheet set are different jobs.** CADCraft documents scaled views on a sheet. It lacks AutoCAD’s Sheet Set Manager for organizing sheets across drawings and eTransmit for collecting linked files. The scores for DWG, linked tables and linked drawings include CADCraft’s desktop app (0.22.1). The web app can’t attach linked drawings.",
  compatibility: {
    heading: "Can a colleague carry on in AutoCAD?",
    body: "Keep the original DWG. **Ask your colleague to open a sample DXF in AutoCAD, change one of your edits and switch between layouts.** CADCraft’s web edition opened 18 of our 20 test drawings, and none came back without other changes. AutoCAD couldn’t open one of the copies CADCraft saved. In 14, the drawing itself looked right in both apps, but CADCraft had added an empty layer to 17 copies. In another, two lines under the drill notes were cut short.\n\nIf you use CADCraft’s desktop app for DWG, check the layouts there too. One user reported that a DWG saved by CADCraft opened in AutoCAD but let them switch layouts only once.",
    evidence: {
      label: "Read the report about switching layouts in AutoCAD",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
  takeaway:
    "**Consider CADCraft for personal 2D plans that don’t need to go back to AutoCAD.** Ask for DXF files if you start from someone else’s drawing. Save often and keep a backup.\n\n**Keep AutoCAD for client DWGs, 3D modeling or multi-drawing sheet sets.** Keep it too if a routine you depend on needs Visual LISP.",
  feedback:
    "We used CADCraft web 0.21.0 to fill the Jubilee back panel by Joshua Vasquez (CC BY 4.0), print a monochrome PDF and edit the hatch after reopening the DXF. We also tried attaching a DWG and a DXF as references. Other features come from CADCraft’s documentation and public code. For DWG, hatches, plot styles, 3D modeling, sheet layouts and DXF, we read the sources for the Store’s web version, 0.21.0. We also used 0.22.1 documentation and code, including the desktop app for DWG, CSV links and linked drawings. The apartment picture comes from CADCraft’s own guide. We used Autodesk’s documentation for AutoCAD.\n\nFor compatibility, we used CADCraft web 0.21.0 and 20 public drawings. A drawing had to look right in CADCraft and again in AutoCAD, with the same page tabs and units. We counted only copies that kept our edit without any other changes. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change. CADCraft added an empty layer to 17 copies. In another, two lines under the drill notes were cut short. It couldn’t open the two DWGs, and none of the 20 passed. AutoCAD couldn’t open one of the copies CADCraft saved. In 14, the drawing itself looked right in both apps. The 20 drawings are public files showing machine parts, panels and building components, published by seven companies and open hardware projects. Most show a single part, and eight have fewer than 20 shapes. They don’t show how an app handles a full set of construction sheets. AutoCAD sets the standard for its own files, so we didn't measure its A for compatibility.\n\nEach feature counts equally, with half credit for partial support. Last updated December 2026.",
  original: "autocad",
  studies: {},
  notes: {
    "dwg-files":
      "When we tried to attach a DWG, CADCraft web 0.21.0 said it couldn’t open DWG files and suggested DXF. CADCraft says its desktop app reads DWGs but may lose objects when saving.",
    hatches:
      "In CADCraft web 0.21.0, the ANSI31 hatch left the holes in the panel clear. CADCraft lists 23 patterns but no preview in the hatch dialog.",
    "formatted-notes":
      "CADCraft’s documentation says you can’t see the final placement of tabs, indents and columns while typing.",
    "linked-tables":
      "CADCraft documents links to CSV files in its desktop app. You can’t link a range of Excel cells or write changes back.",
    "plot-styles":
      "In CADCraft web 0.21.0, monochrome.ctb turned the cyan hatch black in a one-page PDF. CADCraft says it can’t read AutoCAD’s binary CTB or STB files.",
    "path-arrays":
      "CADCraft documents placing copies along a path. If you change the path later, the copies won’t follow.",
    "reusable-blocks":
      "CADCraft documents updating all copies by editing one block. You can adjust an existing dynamic block, but only AutoCAD can create one.",
    "object-snaps":
      "Both apps list snaps for endpoints, midpoints, centers and intersections. Only AutoCAD lists 3D snaps.",
    "sheet-set-manager":
      "CADCraft documents individual sheets but lacks AutoCAD’s Sheet Set Manager for organizing several drawings.",
    "trace-overlays":
      "CADCraft’s notes list AutoCAD’s Trace tool as missing. Marking up a separate layer still changes the drawing.",
    "drawing-packages":
      "CADCraft’s documentation lists eTransmit as missing. Collect linked files yourself before sending a drawing.",
    "3d-modeling":
      "CADCraft’s 0.21.0 documentation lists 3D solids and surfaces as missing.",
    "layer-controls":
      "Both apps document hiding, isolating and locking layers.",
    "dimension-styles":
      "AutoCAD and CADCraft both document saving named dimension styles.",
    "geometric-constraints":
      "Both apps document how to keep two lines parallel when you rotate one.",
    "sheet-layouts":
      "AutoCAD supports scaled views. CADCraft’s 0.21.0 documentation shows how a sheet can display a drawing at scale.",
    "linked-drawings":
      "When we tried to link a DXF in CADCraft web 0.21.0, it opened in a second tab. Neither drawing listed a reference. CADCraft documents attaching, reloading and unloading drawings on desktop, but it forgets which ones you unloaded when you close the file.",
    "dxf-files":
      "We reopened a saved DXF in CADCraft web 0.21.0, selected the hatch and changed its scale to 3. CADCraft documents saving DXF 2000 through 2018. It can’t save R12, and separate lines connecting several arrows to one note can merge.",
    "grid-and-circle-copies":
      "Both apps document changing the number and spacing of copies in a grid or circle.",
    "drawing-comparison":
      "Both apps document highlighting changes. AutoCAD compares model space. CADCraft compares the current tab, so check each layout separately.",
  },
  questions: [
    [
      "Does CADCraft save my work automatically?",
      "**Only on desktop, according to CADCraft’s notes.** Desktop autosave files use DXF. In the browser, save a DXF often so a closed tab doesn’t cost you the afternoon.",
      "CADCraft's known gaps",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
    ],
    [
      "Does CADCraft run on Linux?",
      "**Yes.** CADCraft lists Linux as a desktop option. If you work in a browser instead, ask for a DXF copy of any DWG you receive.",
      "CADCraft’s desktop downloads",
      "https://github.com/storytold/cadcraft/releases/tag/v0.22.1",
    ],
    [
      "Can I use my AutoCAD fonts in CADCraft?",
      "**Check the font files.** CADCraft’s format notes say the desktop app can find SHX files beside the drawing. Ask for a PDF too, so you can check that the text fits.",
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
