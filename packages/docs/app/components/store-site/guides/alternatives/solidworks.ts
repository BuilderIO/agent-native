import { clipSlide, solidcraftPlate } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworksAlternatives: AlternativesGuide = {
  slug: "solidworks",
  lead: "**A supplier can open your part and still have no way to edit the sketch that shaped it.** What needs to survive the handoff?",
  quickTake:
    "**SOLIDWORKS** if suppliers edit sketches and mates. **SolidCraft** for browser parts you print yourself. **FreeCAD** when drawings and CNC planning come along.",
  overview:
    "A STEP copy carries the shape but leaves the design history behind. SolidCraft suits parts you plan to print, while FreeCAD goes further with shop drawings and machining.",
  original: {
    intro:
      "SOLIDWORKS Design Standard **links parts to assemblies** and the drawings a shop uses.",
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
        caption: "Needs the Premium plan.",
        source:
          "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
        width: 800,
        height: 450,
      },
    ],
    review: {
      intro:
        "SOLIDWORKS **keeps a part’s sketch tree and assembly mates intact** for suppliers on a compatible commercial version, though its Windows-only desktop license is steep.",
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
          emphasis: "everything regenerates fairly reliably",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46792229",
          kind: "good",
        },
        {
          text: "SolidWorks can be very handy if you need to flatten shapes for cutting with a CNC.",
          emphasis: "flatten shapes for cutting with a CNC",
          source: "Graphic Design Forum, March 14, 2026",
          url: "https://www.graphicdesignforum.com/t/bim-vs-traditional-cad-which-is-better/34261/4",
          kind: "good",
        },
        {
          text: "Solidworks is an extremely difficult CAD system to learn.",
          emphasis: "extremely difficult CAD system to learn",
          source: "Family Woodworking, March 13, 2026",
          url: "https://familywoodworking.org/forums/index.php?threads/f-360-paid-version.47182/post-568761",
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
        "SolidCraft is a free, open-source modeler with **a timeline of edits you can revisit** in a browser.",
      slides: [
        {
          src: "/store-preview/guides/solidworks/cutaway-solidcraft.webp",
          width: 1559,
          height: 899,
          alt: "A part in SolidCraft cut open to show its inside, with the cut faces hatched",
          caption: "A part cut open to show its inside.",
        },
        clipSlide(solidcraftPlate),
      ],
      review: {
        intro:
          "SolidCraft suits parts you design from scratch for 3D printing. You can revisit earlier edits in a browser, but Agent-Native’s chat couldn’t build a part in our test.",
        good: [
          "**Keep several sizes in one design.** Double-click a sketch dimension to change it. Check the size after reopening if you’ve already extruded the part.",
          "**Use your own slicer.** In PrusaSlicer, both STL files from SolidCraft’s Mac command-line tool kept the plate’s dimensions and both holes stayed open through all 40 layers. The single hole in a different plate exported as 3MF from the web app stayed open on all 20 layers. We didn’t print either part.",
          "**Browser designs download as local .sc files.** Reopening our downloaded file kept the solid body intact.",
          "**You can connect an AI assistant in SolidCraft’s own desktop app.** One user modeled a part from a pencil sketch using Codex through MCP.",
        ],
        bad: [
          "**Native SOLIDWORKS parts don’t open.** You can import a STEP shape, but sketches and mates stay behind, and imported assemblies arrive rigid until you add joints.",
          "**Check the drawing before you send it.** Front and projected views worked, but dimension lines overlapped and automatic suggestions were unavailable.",
          "**Machining isn’t built yet.** SolidCraft lists CNC milling on its roadmap, and its interference check skips open surfaces.",
        ],
        quotes: [
          {
            text: "I gave it a photo of a pencil sketch and a paragraph; a few minutes later I had a 3D model.",
            emphasis: "a few minutes later I had a 3D model",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50420951",
            kind: "good",
          },
          {
            kind: "good",
            text: "Editing stl files isn’t easy from most cad programs, but the convert options in solidcraft are the first that have made it somewhat easy.",
            emphasis: "the first that have made it somewhat easy",
            source: "Family Woodworking, November 29, 2026",
            url: "https://familywoodworking.org/forums/index.php?threads/solidcraft.47694/post-573939",
          },
          {
            kind: "bad",
            text: "I've also tried out Solidcraft recently, it is impressive software but very slow and I keep running into bugs, so FreeCAD still wins for now.",
            emphasis: "very slow and I keep running into bugs",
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
        "FreeCAD is a free, open-source desktop app that takes a design **from sketch to CNC toolpath**.",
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
          caption: "Uses the free SheetMetal add-on.",
        },
        {
          src: "/store-preview/guides/solidworks/hand-freecad.webp",
          alt: "The robotic hand in FreeCAD with its components listed on the left",
          credit: works.roboticHand,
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
          "**Native SOLIDWORKS parts didn’t open.** Both free apps opened our STEP file, while neither opened any of our 10 native .sldprt parts.",
          "**Resizing a part can break rounded edges.** Our motor mount kept its new size, but one rounded edge lost its reference.",
          "**Older files can be hard to reopen.** One part failed to convert before we could edit it.",
          "**Some users prefer the feel of SOLIDWORKS.** One found FreeCAD less polished, and another reported occasional crashes.",
        ],
        quotes: [
          {
            text: "It so far has suited all my needs as well as being significantly easier to use than the pre 1.0 versions.",
            emphasis: "significantly easier to use",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46341391",
            kind: "good",
          },
          {
            text: "It now seems to be as robust in editing as solidworks or onshape is.. and is now quite usable.",
            emphasis: "as robust in editing",
            source: "Hacker News, 2025, on version 1.0",
            url: "https://news.ycombinator.com/item?id=43174928",
            kind: "good",
          },
          {
            text: "For [non-EDA] CAD, I use SolidWorks, as I find FreeCAD (and OpenSCAD) is not in the same quality and user-experience tier.",
            emphasis: "not in the same quality and user-experience tier",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47093023",
            kind: "bad",
          },
          {
            text: "Now, if the random crashing were fixed, that would make a real difference for me...",
            emphasis: "random crashing",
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
            "You can revise the original sketches, change how parts fit together and step back through the design history.",
          ],
        },
        {
          app: "SolidCraft",
          cells: [
            {
              status: "partial",
              text: "STEP shape only; SLDPRT 0 of 10, opening only",
            },
            { status: "partial", text: "Own timeline, rigid imports" },
            "**Imported assemblies start rigid.** Unlock the parts and add joints where you need movement.",
          ],
        },
        {
          app: "FreeCAD",
          cells: [
            {
              status: "partial",
              text: "STEP in; SLDPRT 0 of 10, opening only",
            },
            {
              status: "partial",
              text: "STEP shape, no sketches",
            },
            "Across six CAD and mesh formats, **17 of 20 files kept their shape** after saving and reopening in FreeCAD. IGES files can import as surfaces rather than editable solids.",
          ],
        },
      ],
    },
    body: "**Use STEP for the shape and send a drawing if colors matter.** Rounding edges on an imported STEP part in FreeCAD can drop face colors (two parts lost theirs).\n\nWe haven’t checked whether part names survive a SOLIDWORKS export.",
    evidence: {
      label: "What SolidCraft keeps from a STEP file",
      href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    },
  },
  credits: [
    works.roboticHand,
    { text: "SolidWorks picture: needs the Premium plan." },
    { text: "FreeCAD picture: uses the free SheetMetal add-on." },
  ],
};
