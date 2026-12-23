import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworksAlternatives: AlternativesGuide = {
  slug: "solidworks",
  lead: "A customer sends back a SOLIDWORKS part and asks you to move a hole. Can you still edit the original sketch if you switch to **SolidCraft** or **FreeCAD**?",
  overview:
    "SOLIDWORKS keeps the design steps in a tree, while SolidCraft lays them out on a timeline. FreeCAD changes the tools on screen as you move from sketching to assembly or machining.",
  original: {
    intro:
      "SOLIDWORKS Design Standard links parts to assemblies and the drawings a shop uses.",
    slides: [
      {
        src: "/store-preview/guides/solidworks/control-panel-solidworks.webp",
        alt: "A machine control panel in SOLIDWORKS with its small fasteners selected in blue",
        caption:
          "SOLIDWORKS 2026 highlights small components in a control panel. Image from SOLIDWORKS.",
        source:
          "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
        width: 800,
        height: 450,
      },
      {
        src: "/store-preview/guides/solidworks/wiring-solidworks.webp",
        alt: "Cables routed through a see-through electronics enclosure in SOLIDWORKS",
        caption:
          "Routing cables through an enclosure in SOLIDWORKS 2026. This needs the Premium plan, $4,716 a year. SOLIDWORKS’ own picture.",
        source:
          "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
        width: 800,
        height: 450,
      },
    ],
    review: {
      intro:
        "The feature tree on the left shows how a SOLIDWORKS part was built. To move a hole, you can return to the sketch that placed it.",
      good: [
        "**A design can follow one measurement.** A SOLIDWORKS user describes driving the model with sketches and equations so a change to one value carries through when they rebuild.",
        "**Your supplier can see how you made the part.** With the original SOLIDWORKS files and a compatible version, they can edit the sketches and mates that a STEP copy leaves behind.",
        "**Basic milling comes with the subscription.** SOLIDWORKS lists NC programming even on Standard, so you can plan cuts as well as draw the part.",
      ],
      bad: [
        "**Standard costs $2,820 a year in the US.** SOLIDWORKS lists photorealistic rendering under Professional and cable routing under Premium.",
        "**The desktop app needs Windows.** SOLIDWORKS lists Parallels for running Windows on a Mac. Check the system requirements before buying.",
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
        {
          text: "Solidworks (3D CAD) will crash on you in a heartbeat.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/jleep86.blacksky.app/post/3mit5fzuc522d",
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
        {
          src: "/store-preview/guides/solidworks/hand-solidcraft.webp",
          alt: "A robotic hand with named components in SolidCraft’s web version",
          caption:
            "A robotic hand in SolidCraft’s web version, with its named parts listed on the left.",
          credit: {
            text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
            href: "https://www.schutawill.com/en/library/",
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
        {
          src: "/store-preview/guides/solidworks/section-solidcraft.webp",
          alt: "A section through the robotic hand in SolidCraft’s web version showing the hollow forearm and the parts inside the fingers",
          caption:
            "The hand cut open in SolidCraft’s web version, showing the hollow forearm and the parts inside the fingers.",
          credit: {
            text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
            href: "https://www.schutawill.com/en/library/",
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
        {
          src: "/store-preview/guides/solidworks/import-warning-solidcraft.webp",
          alt: "The yellow import warning in SolidCraft’s web version lists five missing faces",
          caption:
            "In SolidCraft’s web version, the yellow triangle tells you which parts need attention.",
          credit: {
            text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
            href: "https://www.schutawill.com/en/library/",
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
        {
          src: "/store-preview/guides/solidworks/clearance-solidcraft.webp",
          alt: "SolidCraft’s web version lists pairs of hand components it could not check",
          caption:
            "The overlap check in SolidCraft’s web version lists the gaps between parts, and the pairs it couldn’t check.",
          credit: {
            text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
            href: "https://www.schutawill.com/en/library/",
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
        {
          src: "/store-preview/guides/solidworks/resized-solidcraft.webp",
          alt: "The longer sample enclosure with rounded corners in SolidCraft’s web version",
          caption:
            "An enclosure with rounded corners in SolidCraft’s web version, based on one of its sample designs.",
        },
      ],
      review: {
        intro:
          "SolidCraft puts the tools across the top and your edits along the bottom. In the web version, choosing the SolidWorks mouse settings let us rotate the model by dragging with the middle button.",
        good: [
          "**You can change a part late in the design.** When we lengthened SolidCraft’s sample enclosure in the web version, the snap clip, lip and rounded corners stayed in place.",
          "**You can prepare a print file in a browser.** SolidCraft’s web version saved the enclosure as STL and 3MF. We didn’t slice or print it.",
          "**You can connect your own AI assistant.** SolidCraft’s guide says its chat panel needs the desktop app. One user modeled a part with Codex and SolidCraft through MCP. We haven’t tried either workflow.",
        ],
        bad: [
          "**A complete-looking assembly can hide gaps.** SolidCraft’s web version reported five missing faces in the STEP hand. One finger part came in as surfaces and another needed repair. Hover over the yellow triangle to see the warning.",
          "**The overlap report can skip parts.** SolidCraft’s web version couldn’t check 33 pairs on that hand. Most involved a finger part imported as surfaces. The forearm was already open in the source file.",
          "**Machining is still on SolidCraft’s roadmap.** If you mill your parts, you’ll need another tool to plan the cuts.",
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
            a: "The hand moved as one piece in SolidCraft’s web version. SolidCraft’s guide says to right-click the assembly, choose Placement, then Unlock Contents and add joints where the parts should move. We didn’t recreate the joints.",
            sources: [
              [
                "SolidCraft’s import guide",
                "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
              ],
            ],
          },
          {
            q: "Can SolidCraft send a part straight to my slicer?",
            a: "SolidCraft’s documentation reserves that shortcut for the desktop app. In the web version, save an STL or 3MF and open it in your slicer. EasyPrint uploads your model and requires a Printables sign-in.",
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
          caption:
            "A carrier plate in FreeCAD on Linux, with a recessed pocket and two threaded holes.",
        },
        {
          src: "/store-preview/guides/solidworks/toolpath-freecad.webp",
          alt: "FreeCAD cutting paths inside the pocket and around the carrier",
          caption:
            "FreeCAD on Linux shows where the cutter will clear the pocket and follow the outside edge.",
        },
        {
          src: "/store-preview/guides/solidworks/exploded-freecad.webp",
          alt: "Four guide pins pulled out of a bracket in FreeCAD’s exploded view",
          caption:
            "An exploded view in FreeCAD on Linux pulls the pins out of a bracket to show how it fits together.",
        },
        {
          src: "/store-preview/guides/solidworks/sheet-freecad.webp",
          alt: "A bent bracket beside its flat pattern and bend line in FreeCAD",
          caption:
            "A bent bracket beside its flat pattern in FreeCAD on Linux. This uses the free SheetMetal add-on.",
        },
        {
          src: "/store-preview/guides/solidworks/hand-freecad.webp",
          alt: "The robotic hand in FreeCAD with its components listed on the left",
          caption:
            "The robotic hand in FreeCAD on a Mac, with its named parts listed on the left.",
          credit: {
            text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
            href: "https://www.schutawill.com/en/library/",
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
      ],
      review: {
        intro:
          "FreeCAD groups its tools into workbenches. On Linux we drew a carrier in Sketcher, shaped it in Part Design and switched to CAM to plan the cuts, all in the same window.",
        good: [
          "**You can plan the machining yourself.** By hand in FreeCAD on Linux, we made cutting paths for a pocket and the outside of the carrier, then played back the simulation. It left two thin slivers at the corners, worth checking before cutting stock.",
          "**One design can cover several sizes.** On Linux, linking the carrier’s thickness to a spreadsheet in FreeCAD let us change sizes without redrawing the pocket or the threaded holes. We had to change the cell reference each time.",
          "**You can show how parts fit together.** By hand in FreeCAD on Linux, we slid pins through a bracket and saved an exploded view. We also modeled a thread in the carrier and put views and dimensions on a drawing sheet. The sheet still needed hole callouts and pocket depth.",
        ],
        bad: [
          "**Ask for STEP before giving up SOLIDWORKS.** FreeCAD on Linux rejected the SLDPRT part we tried. We didn’t test a native assembly.",
          "**Sheet metal took extra setup.** SheetMetal is a free add-on, and on Linux we had to install it by hand. FreeCAD’s Addon Manager couldn’t load its catalog, and we also needed a separate Python package.",
          "**Check the shape after a change.** Two native FreeCAD files failed to rebuild after scripted edits on Linux. When we edited the motor mount by hand, it kept the new measurement but lost the reference for a rounded edge. The other file also failed during migration, before an edit.",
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
            a: "Yes, if you know which pair to check. In FreeCAD on Linux, we selected the bracket and a cylinder and used Part, then Intersection. The result showed just the material they shared. We didn’t test automatic collision detection during motion.",
            sources: [
              [
                "FreeCAD’s intersection tool",
                "https://wiki.freecad.org/Part_Common",
              ],
            ],
          },
          {
            q: "Why does my threaded hole look smooth in FreeCAD?",
            a: "In FreeCAD on Linux, we had to set the hole type to Threaded and tick Model Thread to see the spiral inside the hole. We didn’t machine the thread.",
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
    body: "**Keep the original if you’ll need to revise the sketch.** A STEP copy lets a supplier work with the shape, but leaves the original sketches, dimensions and assembly mates behind. SolidCraft’s file guide lists no native SOLIDWORKS reader. FreeCAD on Linux rejected our SLDPRT part.\n\nSolidCraft’s web version and FreeCAD on a Mac both opened the same robotic hand with named parts. Open CASCADE wrote that file. We didn’t test a SOLIDWORKS export. SolidCraft’s web version flagged the import with a yellow triangle. The warning said five faces were missing and one part needed repair, so check what came through. In FreeCAD on Linux, two other STEP parts lost colors after we rounded their edges by hand.\n\nCompatibility with SOLIDWORKS isn’t graded. We don’t have a Windows computer to run SOLIDWORKS, so we haven’t tested whether it can open files exported from SolidCraft or FreeCAD.",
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
  ],
};
