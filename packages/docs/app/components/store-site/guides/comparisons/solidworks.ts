import { solidworksMacTrial, solidworksTrial } from "../solidworks-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworks: GuideData = {
  slug: "solidworks",
  trial: solidworksTrial,
  additionalTrials: [
    solidworksMacTrial,
    {
      platform: "mac",
      metric: "Doubling the size of 4,000 parts on a Mac",
      scope: "Not graded · Three rounds on one Mac · December 25, 2026",
      summary:
        "**Not graded.** FreeCAD doubled the size of all the parts a little sooner than SolidCraft.",
      method:
        "December 25, 2026 · We used FreeCAD 26.3.0 and the SolidCraft 0.71.0 Mac app on one Mac mini with an M4 chip and macOS 26.6.2, and used the middle of three times. FreeCAD crashed once in four timed attempts, so we left that attempt out and repeated the round. The current test leaves this job out because, in practice, SOLIDWORKS didn’t finish it within our 10-minute limit and FreeCAD crashed twice.",
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/solidcraft-freecad/README.md",
      images: [],
      runs: [
        {
          app: "SolidCraft",
          tasks: [
            {
              task: "Double the size of all 4,000 parts (not graded)",
              ms: [5151.6, 5126.8, 5123.7],
              rounds: [1, 2, 3],
            },
          ],
        },
        {
          app: "FreeCAD",
          tasks: [
            {
              task: "Double the size of all 4,000 parts (not graded)",
              ms: [4669.1, 4648.3, 4387.8],
              rounds: [1, 2, 3],
            },
          ],
        },
      ],
    },
  ],
  grid: {
    apps: ["SOLIDWORKS", "SolidCraft", "FreeCAD"],
    rows: [
      {
        id: "constrained-sketches",
        name: "Sketches driven by dimensions",
        values: ["verified", "verified", "verified"],
        note: "In SolidCraft, double-click a sketch dimension to change it. After extrusion, a size change in Parameters survived reopening. In FreeCAD on Linux, changing the sketch width rebuilt the part.",
        sources: [
          "https://help.solidworks.com/2025/english/Solidworks/sldworks/c_FAQ_Sketch_Relations.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/sketching.md",
          "https://wiki.freecad.org/Sketcher_Workbench",
        ],
        tested: [1, 2],
      },
      {
        id: "solidworks-files",
        name: "Part files (.SLDPRT)",
        values: ["verified", "missing", "missing"],
        note: "Ask for STEP. Neither built-in importer opened our SLDPRT parts. SolidCraft excludes SLDASM assemblies, and we didn’t test them in FreeCAD.",
        sources: [
          "https://help.solidworks.com/2026/english/solidworks/acadhelp/c_moving2d3d_types_files.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/step-import.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [2],
      },
      {
        id: "assembly-motion",
        name: "Assemblies with moving parts",
        values: ["verified", "verified", "verified"],
        note: "SOLIDWORKS calls the connections mates. We used SolidCraft’s commands to join parts in an assembly. In FreeCAD on Linux we slid pins through a bracket.",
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
        values: ["verified", "partial", "verified"],
        note: "SolidCraft placed front and projected views. Model dimensions came through, but lines overlapped and automatic suggestions were unavailable. FreeCAD on Linux exported a dimensioned PDF that still needed hole callouts and pocket depth.",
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
        note: "SolidCraft opened our STEP file. The original sketches and mates stay behind. In FreeCAD on Linux, we could round edges on imported solids, though some colors changed.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/Sldworks/c_Step_Files.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [2],
      },
      {
        id: "configurations",
        name: "Several sizes of one part",
        values: ["verified", "verified", "verified"],
        note: "SolidCraft kept several sizes in one design. In FreeCAD on Linux we switched thicknesses by changing which spreadsheet cell the part used.",
        sources: [
          "https://help.solidworks.com/2012/english/solidworks/sldworks/configurations_overview.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/parameters.md",
          "https://wiki.freecad.org/Configuration_Tables",
        ],
        tested: [1, 2],
      },
      {
        id: "interference",
        name: "Checks for parts that collide",
        values: ["verified", "verified", "partial"],
        note: "SolidCraft found the overlap between two solids. Its STEP guide says the check skips open surfaces. FreeCAD’s Intersection tool showed the overlap on Linux.",
        sources: [
          "https://help.solidworks.com/2025/english/SolidWorks/sldworks/c_Interference_Detection.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/assemblies.md",
          "https://wiki.freecad.org/Part_Common",
        ],
        tested: [1, 2],
      },
      {
        id: "threads",
        name: "Threads",
        values: ["verified", "verified", "verified"],
        note: "We added an M5 tapped hole in SolidCraft. In FreeCAD on Linux, choosing Threaded and Model Thread put the spiral into the geometry.",
        sources: [
          "https://help.solidworks.com/2025/english/SolidWorks/sldworks/c_thread_wizard.htm?id=23.6.39",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
          "https://wiki.freecad.org/PartDesign_Hole",
        ],
        tested: [1, 2],
      },
      {
        id: "flat-pattern",
        name: "Sheet metal and flat patterns",
        values: ["verified", "verified", "partial"],
        note: "We unfolded a sheet metal part in SolidCraft. FreeCAD needed the separate SheetMetal add-on on Linux.",
        sources: [
          "https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_Exporting_to_DXF_or_DWG_Files.htm?format=P",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/sheet-metal.md",
          "https://wiki.freecad.org/SheetMetal_Workbench",
        ],
        tested: [1, 2],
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
        id: "lofts-and-sweeps",
        name: "Lofts and sweeps",
        values: ["verified", "verified", "verified"],
        note: "SolidCraft joined outlines with a loft and carried a profile along a path with a sweep.",
        tested: [1],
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
        note: "SolidCraft turned a surface into a solid by adding thickness.",
        tested: [1],
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/t_thicken_feature.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
          "https://wiki.freecad.org/Part_Offset",
        ],
      },
      {
        id: "mesh-files",
        name: "Mesh files (STL, OBJ, 3MF, GLB)",
        values: ["verified", "verified", "verified"],
        note: "SolidCraft reopened its OBJ and 3MF exports. We didn’t check GLB in that edition. SolidCraft warns that transparent parts and image textures can stop GLB export. In FreeCAD on Linux we moved STL meshes and a 3MF mesh.",
        sources: [
          "https://help.solidworks.com/2026/English/SolidWorks/sldworks/t_importing_mesh_file.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [1, 2],
      },
      {
        id: "iges-files",
        name: "IGES files",
        values: ["verified", "verified", "verified"],
        note: "SolidCraft reopened its IGES export. FreeCAD on Linux opened both of our IGES files as faces. They stayed editable after saving but didn’t become solids.",
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_IGES_Files_igs_iges.htm?id=18.16.16",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
          "https://wiki.freecad.org/Import_Export",
        ],
        tested: [1, 2],
      },
      {
        id: "stress-analysis",
        name: "Stress analysis",
        values: ["verified", "missing", "verified"],
        note: "SOLIDWORKS includes a basic single-part check. SolidCraft’s command list has no stress analysis.",
        sources: [
          "https://help.solidworks.com/2020/english/SolidWorks/cosmosxpresshelp/c_Overview_of_SOLIDWORKS_SimulationXpress.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/features.md",
          "https://wiki.freecad.org/FEM_Workbench",
        ],
        tested: [2],
      },
      {
        id: "bill-of-materials",
        name: "Bill of materials",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://help.solidworks.com/2024/english/SolidWorks/sldworks/c_Bill_of_Materials1.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/features.md",
          "https://wiki.freecad.org/Assembly_CreateBom",
        ],
      },
      {
        id: "patterns-mirrors",
        name: "Patterns and mirrors",
        values: ["verified", "verified", "verified"],
        tested: [1],
        note: "In SolidCraft we made rectangular and circular patterns and used Mirror.",
        sources: [
          "https://help.solidworks.com/2026/English/SolidWorks/sldworks/c_Patterns_and_Mirroring_top.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/features.md",
          "https://wiki.freecad.org/PartDesign_LinearPattern",
        ],
      },
      {
        id: "hole-tables",
        name: "Hole tables on drawings",
        values: ["verified", "missing", "partial"],
        tested: [2],
        note: "Check the hole table against the model before sending a drawing to the shop. FreeCAD needs an add-on. When we ran HoleTool’s locator from a script, positions and diameters were right, but it marked plain holes as threaded, gave one wrong depth and left holes unlabeled on the drawing.",
        sources: [
          "https://help.solidworks.com/2020/english/SolidWorks/sldworks/HIDD_Options_Hole_tables.htm",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/features.md",
          "https://github.com/moltco/holetool",
        ],
      },
      {
        id: "product-renders",
        name: "Product renders",
        values: ["partial", "verified", "partial"],
        note: "SOLIDWORKS lists photorealistic rendering with Professional and Premium, not with Standard. SolidCraft documents a built-in Render workspace. FreeCAD’s Render add-on needs a separate rendering program.",
        sources: [
          "https://www.solidworks.com/how-to-buy/solidworks-design-plans-pricing",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/render-workspace.md",
          "https://wiki.freecad.org/Render_Workbench",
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
        id: "ai-assistant",
        name: "An AI assistant can build parts",
        values: ["partial", "missing", "partial"],
        tested: [1],
        note: "Agent-Native’s chat could see our design but couldn’t build a part. SolidCraft’s own assistant requires its separate desktop app. SOLIDWORKS documents adding holes from a description, but we couldn’t confirm a whole part from a prompt. FreeCAD’s Robust MCP Bridge needs a separate server.",
        sources: [
          "https://blogs.solidworks.com/products/solidworks/ai-purpose-built-for-the-way-engineers-work-whats-new-in-solidworks-ai-r2026x-fd04/",
          "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/agent-chat.md",
          "https://github.com/spkane/freecad-addon-robust-mcp-server/blob/main/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**SolidCraft covers the basics of designing a part for 3D printing.** FreeCAD also lets you plan cuts for a mill.\n\nKeep the original SOLIDWORKS files if you need to edit sketches or assembly mates. A STEP copy leaves both behind.",
  feedback: [
    {
      name: "SOLIDWORKS",
      love: "A carefully built SOLIDWORKS model can follow a single change in a sketch.",
      miss: "**Fewer crashes and better version management** to prevent lost work.",
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          emphasis: "everything regenerates fairly reliably",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
        },
        {
          text: "SolidWorks can be very handy if you need to flatten shapes for cutting with a CNC.",
          emphasis: "flatten shapes for cutting with a CNC",
          source: "Graphic Design Forum, March 14, 2026",
          href: "https://www.graphicdesignforum.com/t/bim-vs-traditional-cad-which-is-better/34261/4",
        },
        {
          text: "Solidworks is an extremely difficult CAD system to learn.",
          emphasis: "extremely difficult CAD system to learn",
          source: "Family Woodworking, March 13, 2026",
          href: "https://familywoodworking.org/forums/index.php?threads/f-360-paid-version.47182/post-568761",
        },
      ],
    },
    {
      name: "SolidCraft",
      love: "**Designing parts for 3D printing.** The separate desktop app also supports drawing from sketches with an AI assistant.",
      miss: "**Fewer bugs and slowdowns** while modeling.",
      quotes: [
        {
          text: "I gave it a photo of a pencil sketch and a paragraph; a few minutes later I had a 3D model.",
          emphasis: "a few minutes later I had a 3D model",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50420951",
        },
        {
          text: "Editing stl files isn’t easy from most cad programs, but the convert options in solidcraft are the first that have made it somewhat easy.",
          emphasis: "the first that have made it somewhat easy",
          source: "Family Woodworking, November 29, 2026",
          href: "https://familywoodworking.org/forums/index.php?threads/solidcraft.47694/post-573939",
        },
        {
          text: "I've also tried out Solidcraft recently, it is impressive software but very slow and I keep running into bugs, so FreeCAD still wins for now.",
          emphasis: "very slow and I keep running into bugs",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50571969",
        },
      ],
    },
    {
      name: "FreeCAD",
      love: "Two users found that FreeCAD had become easier to use or more reliable for editing.",
      miss: "**More reliable editing** and a workflow closer to SOLIDWORKS.",
      quotes: [
        {
          text: "It so far has suited all my needs as well as being significantly easier to use than the pre 1.0 versions.",
          emphasis: "significantly easier to use",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46341391",
        },
        {
          text: "It now seems to be as robust in editing as solidworks or onshape is.. and is now quite usable.",
          emphasis: "as robust in editing",
          source: "Hacker News, 2025, on version 1.0",
          href: "https://news.ycombinator.com/item?id=43174928",
        },
        {
          text: "For [non-EDA] CAD, I use SolidWorks, as I find FreeCAD (and OpenSCAD) is not in the same quality and user-experience tier.",
          emphasis: "not in the same quality and user-experience tier",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47093023",
        },
        {
          text: "Now, if the random crashing were fixed, that would make a real difference for me...",
          emphasis: "random crashing",
          source: "Hacker News, 2025, on version 1.0",
          href: "https://news.ycombinator.com/item?id=46344879",
        },
      ],
    },
  ],
  questions: [
    [
      "Can SolidCraft or FreeCAD open SLDPRT and SLDASM files?",
      "Neither app opened our SLDPRT parts, so ask for a STEP copy while you still have SOLIDWORKS. SolidCraft excludes SLDASM and FreeCAD doesn’t list it, though we didn’t try opening an assembly in FreeCAD.",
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
      "SolidCraft’s file guide lists sketches, pads, pockets and other features it can read from FCStd files. Some parts come through as solids and sketches only, without full feature history.",
      "SolidCraft’s file guide",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Can I make a sheet metal flat pattern for free?",
      "Yes. We exported a DXF in FreeCAD on Linux after installing SheetMetal manually. We made a flat pattern in SolidCraft. Its guide describes exporting it as DXF. We didn’t verify the bends on a physical part.",
      "SolidCraft’s sheet metal guide",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/sheet-metal.md",
    ],
    [
      "Will an interference check catch every overlap in a STEP assembly?",
      "**No.** SolidCraft’s STEP guide says interference checks skip open surfaces, so only closed solids are compared.",
      "SolidCraft’s STEP import guide",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/step-import.md",
    ],
  ],
  takeaway:
    "Keep **SOLIDWORKS** if customers need to revise your original sketches or assembly mates. A STEP copy leaves both behind.\n\nTry **SolidCraft** for new parts you’ll 3D print. The holes in our STL and web 3MF exports stayed open in PrusaSlicer. We didn’t print either part.\n\nChoose **FreeCAD** to model a part and plan cuts in one free desktop app. For sheet metal you’ll need the separate SheetMetal add-on and a Python dependency.",
  method:
    "We compared 21 features. Each counts for one point, or half for partial support. Source access counts under Customization. We used the maker’s documentation for SOLIDWORKS Design Standard and didn’t run it. We left turning sketches into solids out of the feature table, because we couldn’t try it in SOLIDWORKS.\n\nOn a Mac, we tried building a part with Codex in Agent-Native 0.2.2439 and SolidCraft 0.62.0. The chat could see the design but had no tools to change it. We used SolidCraft’s 0.69.1 documentation for differences between editions.\n\nOn a Mac in SolidCraft 0.62.0, the web edition installed by Agent-Native, we double-clicked a sketch dimension and changed it to 80 mm. We placed front and projected views with the pointer. After extrusion, we changed 80 to 60 mm in Parameters, saved the part and reopened it. The dimension still read 60 mm. We used SolidCraft’s commands for the assembly joints, overlap check, part sizes, patterns, mirror, loft, sweep, flat pattern, surface thickening and OBJ, 3MF and IGES exports. We opened the results in the app.\n\nIn our repeat check on Linux, neither FreeCAD 26.3.0 nor SolidCraft 0.73.0 opened any of the 10 verified SLDPRT parts. Both opened the STEP control file. We tested opening only, with built-in importers and no plugins.\n\nFreeCAD showed the robotic hand’s part names on Mac. On Linux we changed the carrier thickness to 14, 16 and 22 mm by switching spreadsheet references. The pocket and both threaded holes stayed in place. The drawing PDF kept all four views and six dimensions. The two STEP parts that lost colors were edited on Linux.\n\nAn AI agent worked in FreeCAD 26.3.0’s own window on Linux (Debian 13), and nine checks worked. It built and resized a carrier, modeled a thread, moved and separated pins, checked an overlap, made a drawing, switched thicknesses, simulated cuts and ran a stress analysis. Mesh warnings limit what the analysis tells us. SheetMetal earned partial credit because the add-on and a dependency required manual installation. Opening a SOLIDWORKS part failed.\n\nA script inside FreeCAD on Linux edited files, saved FCStd copies and reopened them in FreeCAD. It also read back exported STEP files. **17 of 20 files passed the geometry checks.** The agent repeated a subset in the app’s own window, reopening the FCStd copies in FreeCAD. **11 of 12 passed.** An imported motor had an invalid component, and two native FreeCAD files failed to rebuild after scripted edits. The motor mount also failed when the agent repeated it in the window. The other file also failed during migration, before an edit. The set included STEP, FCStd, IGES, STL, 3MF and DXF. IGES checks covered surfaces only. For STL and 3MF the agent moved meshes in the window and checked their geometry with a script. Those checks covered 14 FreeCAD feature rows. Separately, a macro in FreeCAD 26.3.0 for Mac exported a red box and a blue cylinder as a GLB file. Both kept their colors in Preview. We didn’t test textures. For FreeCAD, we relied on documentation for OBJ import, AI, rendering, lofts and sweeps, and thickening surfaces.\n\nFor the printing checks, PrusaSlicer 2.7.2 sliced standard and finest STL exports from SolidCraft 0.75.0’s Mac command-line tool and a separate 3MF from the web app on Linux at 0.2 mm per layer. Both holes stayed open through all 40 layers in each STL and the single hole through all 20 layers in the 3MF. We didn’t print either part.\n\nSOLIDWORKS is the reference for its own format, so its Compatibility says Native. Overall leaves it out. We checked FreeCAD’s saved copies in FreeCAD itself. Those checks don’t tell us whether SOLIDWORKS would keep the edits.\n\nMost of the Linux app store reviews we counted for FreeCAD were positive. Most of the Hacker News comments were negative. Last updated December 2026.",
};
