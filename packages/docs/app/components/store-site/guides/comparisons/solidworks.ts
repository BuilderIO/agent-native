import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworks: GuideData = {
  slug: "solidworks",
  grid: {
    apps: ["SOLIDWORKS", "SolidCraft", "FreeCAD"],
    rows: [
      {
        id: "solidworks-files",
        name: "Part files (.SLDPRT)",
        values: ["verified", "missing", "missing"],
        note: "SolidCraft’s documentation rules out native SOLIDWORKS files. FreeCAD on Linux rejected our SLDPRT part. We didn’t try SLDASM in FreeCAD. Ask for STEP.",
        sources: [
          "https://help.solidworks.com/2026/english/solidworks/acadhelp/c_moving2d3d_types_files.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/step-import.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [2],
      },
      {
        id: "ai-assistant",
        name: "An AI assistant can build parts",
        values: ["partial", "verified", "partial"],
        note: "SOLIDWORKS documents adding holes from a description. We couldn’t confirm a whole part from a prompt. SolidCraft documents connecting your own assistant in its desktop app. Users describe modeling with AI in SolidCraft. FreeCAD’s Robust MCP Bridge needs a separate server. We haven’t tried AI modeling in any of the three.",
        sources: [
          "https://blogs.solidworks.com/products/solidworks/ai-purpose-built-for-the-way-engineers-work-whats-new-in-solidworks-ai-r2026x-fd04/",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/agent-chat.md",
          "https://github.com/spkane/freecad-addon-robust-mcp-server/blob/main/README.md",
        ],
      },
      {
        id: "machining",
        name: "Machining tools",
        values: ["verified", "missing", "verified"],
        note: "SOLIDWORKS documents basic milling with a subscription. SolidCraft lists machining as planned. In FreeCAD on Linux we simulated both cuts and saved a program. We didn’t run a mill.",
        sources: [
          "https://help.solidworks.com/2023/English/WhatsNew/c_wn_cam.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/ROADMAP.md",
          "https://wiki.freecad.org/CAM_Workbench",
        ],
        tested: [2],
      },
      {
        id: "product-renders",
        name: "Product renders",
        values: ["missing", "verified", "partial"],
        note: "SOLIDWORKS lists photorealistic rendering with Professional and Premium. SolidCraft documents a built-in Render workspace. FreeCAD’s Render add-on needs a separate rendering program.",
        sources: [
          "https://www.solidworks.com/how-to-buy/solidworks-design-plans-pricing",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/render-workspace.md",
          "https://wiki.freecad.org/Render_Workbench",
        ],
      },
      {
        id: "interference",
        name: "Checks for parts that collide",
        values: ["verified", "verified", "partial"],
        note: "SolidCraft’s web version skipped 33 pairs involving open surfaces on the robotic hand. Check the bottom of the list. FreeCAD on Linux showed where two selected parts overlapped when we used Intersection.",
        sources: [
          "https://help.solidworks.com/2025/english/SolidWorks/sldworks/c_Interference_Detection.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/assemblies.md",
          "https://wiki.freecad.org/Part_Common",
        ],
        tested: [1, 2],
      },
      {
        id: "glb-export",
        name: "GLB models for the web",
        values: ["verified", "partial", "verified"],
        note: "SolidCraft’s file guide says transparent parts and image textures can stop a GLB export.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/t_export_using_extended_reality.htm?id=18.14",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
      },
      {
        id: "flat-pattern",
        name: "Sheet metal and flat patterns",
        values: ["verified", "verified", "partial"],
        note: "FreeCAD’s sheet metal tools are a free add-on called SheetMetal. On Linux, we had to install it by hand.",
        sources: [
          "https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_Exporting_to_DXF_or_DWG_Files.htm?format=P",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/sheet-metal.md",
          "https://wiki.freecad.org/SheetMetal_Workbench",
        ],
        tested: [2],
      },
      {
        id: "constrained-sketches",
        name: "Sketches driven by dimensions",
        values: ["verified", "verified", "verified"],
        note: "In FreeCAD on Linux, changing the sketch width rebuilt the part.",
        sources: [
          "https://help.solidworks.com/2025/english/Solidworks/sldworks/c_FAQ_Sketch_Relations.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/sketching.md",
          "https://wiki.freecad.org/Sketcher_Workbench",
        ],
        tested: [2],
      },
      {
        id: "assembly-motion",
        name: "Assemblies with moving parts",
        values: ["verified", "verified", "verified"],
        note: "SOLIDWORKS calls the connections mates. In SolidCraft’s web version we swung a sample hinge. In FreeCAD on Linux we slid pins through a bracket.",
        sources: [
          "https://help.solidworks.com/2020/english/solidworks/sldworks/c_Mates_Overview_Assemblies.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/assemblies.md",
          "https://wiki.freecad.org/Assembly_Workbench",
        ],
        tested: [1, 2],
      },
      {
        id: "dimensioned-drawings",
        name: "Dimensioned drawings",
        values: ["verified", "verified", "verified"],
        note: "In SolidCraft’s web version, choose Overall size of the part to include rounded corners. FreeCAD on Linux exported a dimensioned PDF. Our draft still needed hole callouts and pocket depth.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_Drawings_Overview_AcadHelp.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/features.md",
          "https://wiki.freecad.org/TechDraw_Workbench",
        ],
        tested: [1, 2],
      },
      {
        id: "step-files",
        name: "STEP files",
        values: ["verified", "verified", "verified"],
        note: "In SolidCraft’s web version a STEP copy reopened without the steps that made it. In FreeCAD on Linux, we could round edges on imported solids, though some colors changed.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/Sldworks/c_Step_Files.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [1, 2],
      },
      {
        id: "configurations",
        name: "Several sizes of one part",
        values: ["verified", "verified", "verified"],
        note: "In FreeCAD on Linux we switched thicknesses by changing which spreadsheet cell the part used. FreeCAD also documents configuration tables.",
        sources: [
          "https://help.solidworks.com/2012/english/solidworks/sldworks/configurations_overview.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/parameters.md",
          "https://wiki.freecad.org/Configuration_Tables",
        ],
        tested: [2],
      },
      {
        id: "lofts-and-sweeps",
        name: "Lofts and sweeps",
        values: ["verified", "verified", "verified"],
        note: "Blend between outlines, or carry one along a path.",
        sources: [
          "https://help.solidworks.com/2020/english/SolidWorks/acadhelp/c_feature_based_models.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
          "https://wiki.freecad.org/PartDesign_Workbench",
        ],
      },
      {
        id: "thickening",
        name: "Turning a surface into a solid",
        values: ["verified", "verified", "verified"],
        note: "Add thickness to a surface to make a solid.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/t_thicken_feature.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
          "https://wiki.freecad.org/Part_Offset",
        ],
      },
      {
        id: "threads",
        name: "Threads",
        values: ["verified", "verified", "verified"],
        note: "In FreeCAD on Linux, choosing Threaded and Model Thread put the spiral into the geometry.",
        sources: [
          "https://help.solidworks.com/2025/english/SolidWorks/sldworks/c_thread_wizard.htm?id=23.6.39",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
          "https://wiki.freecad.org/PartDesign_Hole",
        ],
        tested: [2],
      },
      {
        id: "exploded-views",
        name: "Exploded views",
        values: ["verified", "verified", "verified"],
        note: "The saved exploded view in FreeCAD on Linux let us pull the pins out together after reopening the assembly with its source parts open.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_Exploded_Views_in_Assemblies.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/assemblies.md",
          "https://wiki.freecad.org/Assembly_Workbench",
        ],
        tested: [2],
      },
      {
        id: "iges-files",
        name: "IGES files",
        values: ["verified", "verified", "verified"],
        note: "A script inside FreeCAD on Linux imported both IGES files as faces. We checked that those surfaces could move and survive a save. We didn’t get solid parts.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_IGES_Files_igs_iges.htm?id=18.16.16",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [2],
      },
      {
        id: "mesh-import",
        name: "STL and OBJ models",
        values: ["verified", "verified", "verified"],
        note: "We moved STL meshes by hand in FreeCAD on Linux. OBJ support comes from the file guides.",
        sources: [
          "https://help.solidworks.com/2026/English/SolidWorks/sldworks/t_importing_mesh_file.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [2],
      },
      {
        id: "3mf-printing",
        name: "3MF for 3D printing",
        values: ["verified", "verified", "verified"],
        note: "SolidCraft’s web version saved a 3MF. In FreeCAD on Linux, we opened a 3MF and moved the mesh. We didn’t slice the SolidCraft enclosure, check slicer settings or print either model.",
        sources: [
          "https://help.solidworks.com/2025/english/solidworks/sldworks/t_exporting_3D_print_files.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [1, 2],
      },
    ],
  },
  gridIntro:
    "**The biggest differences come after you draw a part.** SolidCraft’s web version can save it for a 3D printer. FreeCAD on Linux can also plan cuts for a mill. If the next person needs your original SOLIDWORKS sketches or mates, a STEP export won’t carry them. We graded SOLIDWORKS on its Standard plan, so product renders, which need a higher plan, count as unavailable.",
  feedback: [
    {
      name: "SOLIDWORKS",
      love: "A carefully built SOLIDWORKS model can follow a single change in a sketch.",
      miss: "Users describe crashes, lost work and trouble keeping versions straight.",
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
        },
        {
          text: "I've used both FreeCad and solidworks for hobby stuff. Solidworks will take you perhaps only one quarter of the time to produce parts of similar complexity.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40433035",
        },
        {
          text: "Solidworks crashing and losing my work or fiddling with file versioning with coworkers is super annoying.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40436417",
        },
        {
          text: "Solidworks (3D CAD) will crash on you in a heartbeat.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/jleep86.blacksky.app/post/3mit5fzuc522d",
        },
      ],
    },
    {
      name: "SolidCraft",
      love: "Users describe modeling from a pencil sketch with an AI assistant and designing parts to print at home.",
      miss: "One user who tried SolidCraft preferred FreeCAD after running into bugs and slowdowns.",
      quotes: [
        {
          text: "I gave it a photo of a pencil sketch and a paragraph; a few minutes later I had a 3D model.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50420951",
        },
        {
          text: "SolidCraft was a godsend for my use case - mostly 3D printed solutions for problems around the house.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50793363",
        },
        {
          text: "I've also tried out Solidcraft recently, it is impressive software but very slow and I keep running into bugs, so FreeCAD still wins for now.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50571969",
        },
      ],
    },
    {
      name: "FreeCAD",
      love: "**Changing a design got easier.** One user found the interface easier to use after the 1.0 release. Another liked being able to adjust shapes without running code again.",
      miss: "**Tools can be hard to find.** Even a regular user struggles to discover what the interface can do.",
      quotes: [
        {
          text: "Have you tried FreeCAD since release 1.0 came out? It has a much improved user interface.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45262339",
        },
        {
          text: "OpenSCAD is great when you want to script everything, but FreeCAD's workflow for tweaking geometry beats re-running code.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/hansreloaded.bsky.social/post/3mgp7bozeny2y",
        },
        {
          text: 'I use FreeCAD a lot, and the word I would use last to describe the UI is "discoverable".',
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47501144",
        },
        {
          text: "I use FreeCAD, but it definitely leaves some UX refinement to be desired.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43888444",
        },
      ],
    },
  ],
  questions: [
    [
      "Can SolidCraft or FreeCAD open SLDPRT and SLDASM files?",
      "SolidCraft’s documentation excludes both. FreeCAD on Linux rejected our SLDPRT part, and its format list doesn’t include SLDASM. We didn’t try opening an SLDASM assembly in FreeCAD. Ask for a STEP copy while you still have access to SOLIDWORKS.",
      "FreeCAD’s file formats",
      "https://wiki.freecad.org/Import_Export",
    ],
    [
      "Can I run desktop SOLIDWORKS on a Mac?",
      "SOLIDWORKS lists Parallels as a way to run it under Windows. FreeCAD and SolidCraft both offer Mac apps. SolidCraft also runs in a browser.",
      "SOLIDWORKS system requirements",
      "https://www.solidworks.com/support/system-requirements",
    ],
    [
      "Can SolidCraft keep my FreeCAD sketches editable?",
      "SolidCraft’s file guide lists sketches, pads, pockets and other features it can read from FCStd files. Some parts come through as solids and sketches instead. Check that you can still change a dimension you use before moving the project.",
      "SolidCraft’s file guide",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Can I make a sheet metal flat pattern for free?",
      "Yes. We exported a DXF in FreeCAD on Linux after installing SheetMetal manually. SolidCraft’s guide also describes unfolding a part and exporting a DXF. We didn’t verify the bends on a physical part.",
      "SolidCraft’s sheet metal guide",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/sheet-metal.md",
    ],
    [
      "Can I trust the length on a drawing of a rounded part?",
      "Check which edges the dimension covers. In SolidCraft’s web version, clicking the straight edge left out both rounded corners. Select “Overall size of the part” for the full length.",
      "SolidCraft’s drawing tools",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/features.md#drawing",
    ],
  ],
  takeaway:
    "**Stay with SOLIDWORKS** if a customer expects an editable SOLIDWORKS assembly back, or if a change to one sketch needs to carry through your existing designs.\n\n**Try SolidCraft** for new parts you’ll 3D print. Start with a part whose dimensions you know and check how the drawing measures rounded edges.\n\n**Try FreeCAD** if you want to model a part and plan the machining in one free desktop app. Test your sheet metal setup before promising a flat pattern.",
  method:
    "We compared 19 features. Each counts for one point, or half for partial support. Source access counts under Customization. We used the maker’s documentation for SOLIDWORKS Design Standard and didn’t run it.\n\nIn SolidCraft 0.69.1’s web version we checked assembly motion, interference, drawings, STEP and 3MF export. We changed a sample enclosure and opened a robotic hand. We didn’t design a part from scratch or try desktop AI chat. We haven’t tried connecting to SolidCraft through MCP either. The remaining SolidCraft rows come from its documentation.\n\nIn FreeCAD 26.3.0 on Linux (Debian 13), nine checks worked by hand. We built and resized a carrier, modeled a thread, moved and separated pins, checked an overlap, made a drawing, switched thicknesses, simulated cuts and ran a stress analysis. Mesh warnings limit what the analysis tells us. SheetMetal earned partial credit because the add-on and a dependency required manual installation. Opening a SOLIDWORKS part failed.\n\nA script inside FreeCAD on Linux edited files, saved FCStd copies and reopened them in FreeCAD. It also read back exported STEP files. **17 of 20 files passed the geometry checks.** We repeated a subset by hand, reopening the FCStd copies in FreeCAD. **11 of 12 passed.** An imported motor had an invalid component, and two native FreeCAD files failed to rebuild after scripted edits. The motor mount also failed by hand. The other file also failed during migration, before an edit. The set included STEP, FCStd, IGES, STL, 3MF and DXF. IGES checks covered surfaces only. For STL and 3MF we moved meshes by hand and checked their geometry with a script. Together the hands-on checks and file checks cover 14 FreeCAD feature rows. We relied on documentation for OBJ import, AI, rendering, GLB export, lofts and sweeps, and thickening surfaces.\n\nSOLIDWORKS sets the standard for its own formats. Its Compatibility A is an unmeasured reference grade. Compatibility isn’t graded, because we had no way to run SOLIDWORKS. It needs a Windows computer that we don’t have. So we couldn’t check for repairs, visual changes or lost edits there. We have no matched speed runs, so Performance isn’t graded.\n\nDevelopment measures the share of full months with a dated public release since launch, up to the last 12. We couldn’t verify enough of the SOLIDWORKS release calendar. SolidCraft’s first full month was November 2026. FreeCAD had releases in four of the last 12 full months. Last updated December 2026.",
};
