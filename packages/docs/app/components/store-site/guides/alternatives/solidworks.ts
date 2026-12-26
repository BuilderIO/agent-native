import { clipSlide, solidcraftPlate } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworksAlternatives: AlternativesGuide = {
  slug: "solidworks",
  lead: "**Neither SolidCraft nor FreeCAD replaces SOLIDWORKS for editing native SOLIDWORKS sketches and assemblies.** Moving works best for new parts: **FreeCAD** takes a design all the way to CNC toolpaths, while **SolidCraft** puts a modern modeling timeline in your browser.",
  overview:
    "**A STEP export carries the finished shape, not the sketches or mates behind it**, so revising a client’s SOLIDWORKS assembly still points you back to SOLIDWORKS. Between the free apps, FreeCAD goes further into machining and drawings, while SolidCraft suits 3D-printed parts and browser access.",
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
        "SOLIDWORKS keeps a part’s sketch tree and assembly mates intact for suppliers on a compatible commercial version, though its Windows-only desktop license is steep.",
      good: [
        "**A single dimension can drive the whole part.** One user reports that changing a sketch dimension or equation regenerates the model reliably, and another says hobby parts take a quarter of the time they take in FreeCAD.",
        "**Suppliers get the full design history.** Native files let a shop with a compatible version edit sketches and mates that a STEP export leaves behind.",
        "**Basic milling is listed even on Standard.** SOLIDWORKS lists NC programming on its entry tier, so planning cuts doesn’t require a second program.",
      ],
      bad: [
        "**Commercial seats are expensive.** Standard is listed at $2,820 a year in the US, with photorealistic rendering in Professional and cable routing in Premium.",
        "**Desktop SOLIDWORKS is Windows-only.** Mac users have to run it through Parallels or another setup, and supported graphics drivers matter.",
        "**Crashes and version juggling still happen.** One user describes losing work to crashes and fighting file versioning with coworkers.",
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
          "SolidCraft suits 3D-printed parts you design from scratch, with a browser timeline and AI hookups, though its feature list here comes from its 0.69.1 documentation rather than hands-on modeling.",
        good: [
          "**Sketches update downstream features.** SolidCraft’s modeling guide describes changing a sketch dimension to update the features that depend on it.",
          "**3D printing exports are documented.** Its file guide lists STL and 3MF export, and several users design parts to 3D print.",
          "**Designs save locally from Agent-Native.** In Agent-Native on a Mac, ⌘S keeps the design inside SolidCraft, while File > Download design saves a .sc file that reopened with the solid body intact.",
          "**You can connect an AI assistant.** The built-in chat panel needs the desktop app, and one user modeled a part from a pencil sketch using Codex through MCP.",
        ],
        bad: [
          "**Native SOLIDWORKS parts don’t open.** You can import a STEP shape, but sketches and mates stay behind, and imported assemblies arrive rigid until you add joints.",
          "**One user hit slowdowns and bugs.** They preferred FreeCAD after trying SolidCraft.",
          "**Machining isn’t built yet.** SolidCraft lists CNC milling on its roadmap, and its interference check skips open surfaces.",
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
          "FreeCAD is the more complete free desktop modeler here, covering drawings, spreadsheets and CNC toolpaths, though its workbenches still have rough edges.",
        good: [
          "**It handles machining as well as modeling.** You can generate and simulate pocket and profile toolpaths in the same app, though our simulated pocket left two thin slivers in the corners.",
          "**One model can drive several sizes.** Linking a dimension to a spreadsheet lets you resize a part without redrawing pockets or threads, though you still update the cell reference for each size.",
          "**Assemblies, threads and drawings are all included.** It handled exploded pin views, modeled threads and drawing sheets, though our drawing still needed hole callouts and pocket depth.",
        ],
        bad: [
          "**Our SOLIDWORKS part didn’t open in FreeCAD.** FreeCAD on Linux rejected the SLDPRT file we tried, so ask for a STEP export while you still have SOLIDWORKS.",
          "**Edits and add-ons can still break.** On Linux, resizing a motor mount dropped a rounded-edge reference, another file failed during migration, and the free SheetMetal add-on needed manual installation.",
          "**Random crashes and UX friction remain.** One user reports random crashes in version 1.0, and another prefers SOLIDWORKS’s polish and feel.",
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
            { status: "partial", text: "STEP shape only" },
            { status: "partial", text: "Own timeline, rigid imports" },
            "Its file guide lists no native SOLIDWORKS reader. Imported assemblies start rigid until you unlock them and add joints.",
          ],
        },
        {
          app: "FreeCAD",
          cells: [
            { status: "partial", text: "STEP in, our SLDPRT rejected" },
            { status: "partial", text: "17 of 20 files passed" },
            "After a script saved and reopened 20 files in six formats in FreeCAD on Linux, 17 passed the geometry checks. Both IGES files opened as surfaces, so we couldn’t edit them as solid parts.",
          ],
        },
      ],
    },
    body: "**Use STEP for the shape and send a drawing if the colors matter.** STEP won’t transfer the whole project. Two STEP parts lost colors after we rounded their edges in FreeCAD on Linux. On a Mac, FreeCAD showed the names of the parts in a robotic hand. Open CASCADE wrote that file, so it tells us little about STEP exports from SOLIDWORKS.",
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
