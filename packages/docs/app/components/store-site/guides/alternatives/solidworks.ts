import { clipSlide, solidcraftPlate } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworksAlternatives: AlternativesGuide = {
  slug: "solidworks",
  lead: "A customer sends back a SOLIDWORKS part and asks you to move a hole. Can you still edit the original sketch if you switch to **SolidCraft** or **FreeCAD**?",
  overview:
    "**A STEP copy carries the shape but leaves the design steps behind, so changing a sketch or a mate needs the SOLIDWORKS original.** For a new part, SolidCraft puts those steps on a timeline. FreeCAD lets you switch from drawing the part to planning the cuts for a mill.",
  original: {
    intro:
      "SOLIDWORKS Design Standard links parts to assemblies and the drawings a shop uses.",
    slides: [
      {
        src: "/store-preview/guides/solidworks/control-panel-solidworks.webp",
        alt: "A machine control panel in SOLIDWORKS with its small fasteners selected in blue",
        source:
          "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
        width: 800,
        height: 450,
      },
      {
        src: "/store-preview/guides/solidworks/wiring-solidworks.webp",
        alt: "Cables routed through a see-through electronics enclosure in SOLIDWORKS",
        caption: "This needs the Premium plan, $4,716 a year.",
        source:
          "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
        width: 800,
        height: 450,
      },
    ],
    review: {
      intro:
        "SOLIDWORKS shows how you built a part as a tree of features. If a sketch sets the position of a hole, you can go back to that sketch to move it.",
      good: [
        "**A design can follow one measurement.** A SOLIDWORKS user describes driving the model with sketches and equations so a change to one value carries through when they rebuild.",
        "**Your supplier can see how you made the part.** With the original SOLIDWORKS files and a compatible version, they can edit the sketches and mates that a STEP copy leaves behind.",
        "**Basic milling comes with the subscription.** SOLIDWORKS lists NC programming even on Standard, so you can plan cuts as well as draw the part.",
      ],
      bad: [
        "**Standard costs $2,820 a year in the US.** SOLIDWORKS lists photorealistic rendering under Professional and cable routing under Premium.",
        "**The desktop app needs Windows.** Check that your graphics card and drivers are supported before buying.",
        "**A crash can cost you work.** One SOLIDWORKS user describes losing changes and struggling to keep file versions straight with coworkers.",
      ],
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46792229",
          kind: "good",
        },
        {
          text: "I've used both FreeCad and solidworks for hobby stuff. Solidworks will take you perhaps only one quarter of the time to produce parts of similar complexity.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40433035",
          kind: "good",
        },
        {
          text: "Solidworks crashing and losing my work or fiddling with file versioning with coworkers is super annoying.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40436417",
          kind: "bad",
        },
      ],
      link: ["Visit SOLIDWORKS", "https://www.solidworks.com/"],
      questions: [
        {
          q: "Can I sell parts I make with SOLIDWORKS for Makers?",
          a: "SOLIDWORKS allows sales from personal projects if they bring in less than $2,000 a year. The $48 yearly Makers license leaves a watermark on native files. Commercial SOLIDWORKS can’t open them, but you can share a STEP export.",
          sources: [
            [
              "SOLIDWORKS for Makers terms",
              "https://www.solidworks.com/solution/solidworks-makers",
            ],
          ],
        },
        {
          q: "Which SOLIDWORKS plan includes rendering or cable routing?",
          a: "SOLIDWORKS lists photorealistic rendering with Professional at $3,456 a year and cable routing with Premium at $4,716 a year. These are US single-user prices before local tax.",
          sources: [
            [
              "SOLIDWORKS plans",
              "https://www.solidworks.com/how-to-buy/solidworks-design-plans-pricing",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    solidcraft: {
      intro:
        "SolidCraft is a free, open-source modeler with a timeline of edits you can revisit in a browser.",
      slides: [
        clipSlide(solidcraftPlate),
        {
          src: "/store-preview/guides/solidworks/cutaway-solidcraft.webp",
          width: 1559,
          height: 899,
          alt: "A part in SolidCraft cut open to show its inside, with the cut faces hatched",
        },
      ],
      review: {
        intro:
          "If the next bracket needs a wider hole, will you be editing a sketch or working from a finished shape? SolidCraft’s guides describe both ways to start.",
        good: [
          "**Revise a part you designed in SolidCraft.** Its modeling guide describes how changing a sketch dimension updates features that depend on it.",
          "**Prepare a part for printing.** SolidCraft’s file guide lists STL and 3MF export. Open the file in your slicer to check the size and orientation.",
          "**Your design stays reachable on your Mac.** In Agent-Native on a Mac, ⌘S keeps the design inside SolidCraft. To save a .sc file on your Mac, choose File > Download design. We reopened ours and saw the same solid body.",
          "**You can connect your own AI assistant.** The chat panel needs the desktop app, and one user modeled a part with Codex and SolidCraft through MCP.",
        ],
        bad: [
          "**Keep the original sketches and mates.** SolidCraft couldn’t open our part on its own, and a STEP copy leaves that design history behind.",
          "**Check for open surfaces before checking for collisions.** Its interference check skips open surfaces.",
          "**You’ll need another tool for milling.** SolidCraft lists machining on its roadmap.",
        ],
        quotes: [
          {
            text: "I gave it a photo of a pencil sketch and a paragraph; a few minutes later I had a 3D model.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50420951",
            kind: "good",
          },
          {
            kind: "good",
            text: "SolidCraft was a godsend for my use case - mostly 3D printed solutions for problems around the house.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50793363",
          },
          {
            kind: "bad",
            text: "I've also tried out Solidcraft recently, it is impressive software but very slow and I keep running into bugs, so FreeCAD still wins for now.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50571969",
          },
        ],
        questions: [
          {
            q: "Why won’t my imported assembly move in SolidCraft?",
            a: "Imported assemblies start out rigid. Unlock the contents and add joints where the parts should move.",
            sources: [
              [
                "SolidCraft’s import guide",
                "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
              ],
            ],
          },
          {
            q: "Can SolidCraft send a part straight to my slicer?",
            a: "That shortcut is desktop-only. In the web version, export an STL or 3MF and open it in your slicer. EasyPrint uploads your model and requires a Printables sign-in.",
            sources: [
              [
                "SolidCraft’s printing options",
                "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
              ],
            ],
          },
        ],
      },
    },
    freecad: {
      intro:
        "FreeCAD is a free, open-source desktop app that takes a design from sketch to CNC toolpath.",
      slides: [
        {
          src: "/store-preview/guides/solidworks/carrier-freecad.webp",
          alt: "A FreeCAD carrier with rounded corners, a recessed pocket and two threaded holes",
        },
        {
          src: "/store-preview/guides/solidworks/toolpath-freecad.webp",
          alt: "FreeCAD cutting paths inside the pocket and around the carrier",
        },
        {
          src: "/store-preview/guides/solidworks/exploded-freecad.webp",
          alt: "Four guide pins pulled out of a bracket in FreeCAD’s exploded view",
        },
        {
          src: "/store-preview/guides/solidworks/sheet-freecad.webp",
          alt: "A bent bracket beside its flat pattern and bend line in FreeCAD",
          caption: "This uses the free SheetMetal add-on.",
        },
        {
          src: "/store-preview/guides/solidworks/hand-freecad.webp",
          alt: "The robotic hand in FreeCAD with its components listed on the left",
          credit: {
            text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
            href: "https://www.schutawill.com/en/library/",
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
      ],
      review: {
        intro:
          "FreeCAD groups its tools into workbenches, so one window takes a part from sketch to shaping to planning the cuts.",
        good: [
          "**You can plan the machining yourself.** Make cutting paths for a pocket and the outside of a part, then play back the simulation. Check the corners before cutting stock. Ours had two thin slivers left.",
          "**One design can cover several sizes.** Link a thickness to a spreadsheet cell and change sizes without redrawing the pocket or the threaded holes. You will still change the cell reference for each size.",
          "**You can show how parts fit together.** Slide pins through a bracket and save an exploded view, model a thread in a part, and put views and dimensions on a drawing sheet. Our sheet still needed hole callouts and pocket depth.",
        ],
        bad: [
          "**Ask for STEP before giving up SOLIDWORKS.** FreeCAD on Linux rejected the SLDPRT part we tried.",
          "**Sheet metal took extra setup.** SheetMetal is a free add-on, but on Linux we had to install it separately. FreeCAD’s Addon Manager couldn’t load its catalog, and we also needed a separate Python package.",
          "**Check the shape after a change.** When we edited a motor mount in FreeCAD on Linux, it kept the new measurement but lost the reference for a rounded edge. Another file failed during migration, before any edit.",
        ],
        quotes: [
          {
            text: "It so far has suited all my needs as well as being significantly easier to use than the pre 1.0 versions.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46341391",
            kind: "good",
          },
          {
            text: "It now seems to be as robust in editing as solidworks or onshape is.. and is now quite usable.",
            source: "Hacker News, 2025, on version 1.0",
            url: "https://news.ycombinator.com/item?id=43174928",
            kind: "good",
          },
          {
            text: "For [non-EDA] CAD, I use SolidWorks, as I find FreeCAD (and OpenSCAD) is not in the same quality and user-experience tier.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47093023",
            kind: "bad",
          },
          {
            text: "Now, if the random crashing were fixed, that would make a real difference for me...",
            source: "Hacker News, 2025, on version 1.0",
            url: "https://news.ycombinator.com/item?id=46344879",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can FreeCAD find two parts that overlap?",
            a: "Yes, if you know which pair to check. Select the two parts and use Part, then Intersection: the result is just the material they share. We didn’t test automatic collision detection during motion.",
            sources: [
              [
                "FreeCAD’s intersection tool",
                "https://wiki.freecad.org/Part_Common",
              ],
            ],
          },
          {
            q: "Why does my threaded hole look smooth in FreeCAD?",
            a: "Set the hole type to Threaded and tick Model Thread to see the spiral inside the hole. We didn’t machine the thread.",
            sources: [
              [
                "FreeCAD’s Hole tool",
                "https://wiki.freecad.org/PartDesign_Hole",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "freecad",
      name: "FreeCAD",
      icon: "freecad.svg",
      href: "https://www.freecad.org/",
      action: "Visit FreeCAD",
    },
  ],
  compatibility: {
    heading: "Can a teammate still edit my SOLIDWORKS part?",
    table: {
      takeaway:
        "Keep the SOLIDWORKS originals if anyone may need to edit the sketches or mates.",
      columns: [
        "SOLIDWORKS and STEP files in",
        "Editing after the move",
        "What to expect",
      ],
      rows: [
        {
          app: "SOLIDWORKS",
          cells: [
            { status: "verified", text: "Native files" },
            { status: "verified", text: "Sketch tree intact" },
            "Standard is listed at $2,820 a year in the US.",
          ],
        },
        {
          app: "SolidCraft",
          cells: [
            { status: "partial", text: "STEP or a plug-in for our part" },
            { status: "partial", text: "Partial history with the plug-in" },
            "SolidCraft desktop 0.71.0 refused our valve part (.sldprt) on its own. With raykholo’s Dutchman 0.6.2 plug-in, it opened as two solids. The Workshop marked the plug-in “Unverified” on December 24, 2026.",
          ],
        },
        {
          app: "FreeCAD",
          cells: [
            { status: "partial", text: "STEP in, our SLDPRT rejected" },
            { status: "partial", text: "17 of 20 files passed" },
            "In a scripted test on Linux, 17 of 20 files in several formats passed our geometry checks after we saved and reopened them. Two IGES files imported as faces, not solids.",
          ],
        },
      ],
    },
    body: "**Check the import before you start work.** The importer reported rebuilding 7 of 14 features and dropping 207 colors or appearances. The first history step said “Imported body: nothing to edit.” We saw one side of the valve and didn’t compare it with the original in SOLIDWORKS. We didn’t try an assembly.\n\nFreeCAD on a Mac showed the named parts of a robotic hand, but Open CASCADE wrote that STEP file, so it doesn’t tell you how a SOLIDWORKS export will open. In FreeCAD on Linux, two other STEP parts lost colors when their edges were rounded.",
    evidence: {
      label: "What SolidCraft keeps from a STEP file",
      href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    },
  },
  credits: [
    {
      text: "Robotic hand SW-RH5 by Schutawill – schutawill.com",
      href: "https://www.schutawill.com/en/library/",
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      text: "SolidWorks picture: This needs the Premium plan, $4,716 a year.",
    },
    {
      text: "FreeCAD picture: This uses the free SheetMetal add-on.",
    },
  ],
};
