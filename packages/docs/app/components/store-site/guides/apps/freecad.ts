import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const freecad: AppGuide = {
  id: "freecad",
  name: "FreeCAD",
  path: "/apps/reviews/freecad/",
  title: "FreeCAD review: Can it replace SOLIDWORKS?",
  description:
    "FreeCAD is a free, open-source CAD app for new parts, assemblies and milling jobs. Opening a customer’s SOLIDWORKS part is the harder side, so ask for STEP first.",
  edition: "Tested December 2026 · FreeCAD 26.3.0 on Linux (Debian 13.7)",
  choice: "A free, open-source alternative to SOLIDWORKS for mechanical design",
  reason:
    "A supplier wants the same part in three thicknesses. **FreeCAD let us change one measurement and keep the pocket and threaded holes**, but it refused the part we tried to open in SOLIDWORKS format.",
  verdict: {
    intro:
      "Where you start matters. A new part can go from a sketch to a drawing with simulated cuts in FreeCAD. With an existing SOLIDWORKS design, the first job may be getting a copy you can open.",
    good: [
      "**One part can cover several sizes.** We linked the thickness to a spreadsheet. The holes went through the plate at every size, and the recess stayed in place.",
      "**Show someone how it goes together.** We slid four pins through a bracket, then saved a view with the pins pulled clear. We could bring that view back after closing the assembly.",
      "**See where the cutter will leave material.** FreeCAD’s milling simulation left two thin pieces at the corners. That’s a reason to revisit the cut before using any stock.",
    ],
    bad: [
      "**Ask for STEP, then check the shape.** FreeCAD refused our SOLIDWORKS valve twice. In a separate scripted check, FreeCAD called a motor’s shape valid but gave it a negative volume when we reopened the STEP copy.",
      "**Check the part as well as the number.** When we reopened a motor mount we’d changed, the new dimension was still there but a rounded edge had lost its reference. When we opened an older FreeCAD part, the conversion failed before we could edit it.",
      "**Sheet metal took extra setup.** FreeCAD’s Addon Manager couldn’t load its catalog on our machine. We had to install the free SheetMetal add-on and a Python package separately.",
    ],
  },
  window: {
    src: "/store-preview/guides/freecad-review/extruder.webp",
    width: 2880,
    height: 1800,
    alt: "A red and black 3D printer toolhead on a rail in FreeCAD, with its parts listed on the left",
  },
  slides: [
    {
      src: "/store-preview/guides/freecad-review/extruder.webp",
      alt: "A red and black 3D printer toolhead on a rail in FreeCAD, with its parts listed on the left",
      credit: {
        text: "Stealthburner CW2.5 by Voron Design contributors, GPL v3",
        href: "https://github.com/VoronDesign/Voron-Stealthburner/blob/1572a42e6df5d2f0ddf04a2145be4dc9c3693723/CAD/Stealthburner_CW2.5_Assembly.step",
        license: "https://www.gnu.org/licenses/gpl-3.0.html",
      },
    },
    {
      src: "/store-preview/guides/freecad-review/carrier.webp",
      alt: "A gray carrier plate with a central pocket and two threaded holes in FreeCAD",
    },
    {
      src: "/store-preview/guides/freecad-review/drawing.webp",
      alt: "An A3 sheet in FreeCAD showing four views of the carrier and six dimensions",
      credit: {
        text: "A3 template by Benjamin May, CC0",
        href: "https://github.com/FreeCAD/FreeCAD/blob/26.3/src/Mod/TechDraw/Templates/ISO/A3_Landscape_ISO5457_minimal.svg",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
    },
  ],
  originalLead:
    "/store-preview/guides/solidworks/control-panel-solidworks.webp",
  headline: "Where are the tools I know from SOLIDWORKS?",
  body: "The tree on the left will look familiar. Open a sketch there to change the outline, or edit the step called Pad to change how thick the part is. **The workbench you pick at the top determines which tools you see.** We used Part Design for the solid, TechDraw for the sheet and CAM for the cuts.\n\nWhat you select matters too. On our bent bracket the wall tool stayed gray when we picked the narrow face. Selecting the edge brought it to life.",
  result:
    "For a shop drawing, start with a page template. We placed four views and six dimensions on an A3 sheet, and all of them appeared when we rendered the PDF from the command line.",
  snag: "The sheet looked finished before it was. We still needed to specify the hole threads and pocket depth, and the template came with example material and tolerance values.",
  comparison: "Features",
  tradeoff:
    "**FreeCAD can take a new design well beyond the sketch.** We made moving joints, drew the part and planned milling cuts. SOLIDWORKS documents basic milling with a subscription. For existing work, the bigger difference is whether you can go back to the sketch that put a hole in the wrong place.",
  compatibility: {
    heading: "Can I send an edited part back to someone using SOLIDWORKS?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Ask for STEP, keep the SOLIDWORKS original, and check a known dimension before sending a STEP file on.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "SOLIDWORKS part (.sldprt) in",
          cells: [
            { status: "missing", text: "Refused twice" },
            "FreeCAD wouldn’t open our valve. We didn’t try a native SOLIDWORKS assembly.",
          ],
        },
        {
          app: "STEP part in, edited, saved, reopened",
          cells: [
            { status: "partial", text: "Editable, but colors can change" },
            "We rounded edges on three STEP parts and reopened the FreeCAD copies. A motor horn lost its gold finish and a bearing insert turned gray. If color identifies a finish, include a drawing that spells it out. We didn’t test transferring sketches or assembly mates.",
          ],
        },
        {
          app: "Motor assembly saved as STEP and reopened",
          cells: [
            { status: "missing", text: "Negative volume on reopen" },
            "A script found an invalid component before we edited it, and neither attempt to cut the motor gave a valid model. We read the STEP copy back twice. FreeCAD called the shape valid, but its dimensions were impossible both times.",
          ],
        },
        {
          app: "Sheet-metal DXF (flat pattern)",
          cells: [
            { status: "verified", text: "5 hole circles exported" },
            "We exported the DXF in the app and counted the holes with a command-line check. We didn’t bend a physical part, so confirm the bend allowance with your shop.",
          ],
        },
      ],
    },
    body: "We haven’t opened a copy saved in FreeCAD in SOLIDWORKS, so ask the other person to check theirs before you rely on it.",
    evidence: {
      label: "See the file formats FreeCAD supports",
      href: "https://wiki.freecad.org/Import_Export",
    },
  },
  stories: [
    {
      kind: "images",
      id: "resize-a-part",
      heading: "Can I change the thickness without redrawing the holes?",
      body: "Yes. We built this carrier and linked its thickness to a cell in FreeCAD’s spreadsheet. **At 14, 16 and 22 mm, the pocket and both threaded holes stayed in place.** We had to edit the cell reference each time we wanted a different size.",
      images: [
        {
          label: "FreeCAD, constrained outline",
          src: "/store-preview/guides/freecad-review/sketch.webp",
          alt: "FreeCAD’s sketch shows the plate’s width and depth in red",
        },
        {
          label: "FreeCAD, thickness from a cell",
          src: "/store-preview/guides/freecad-review/sizes.webp",
          alt: "The carrier beside the FreeCAD spreadsheet with the 22 mm cell selected",
        },
        {
          label: "FreeCAD, inside a hole",
          src: "/store-preview/guides/freecad-review/thread.webp",
          alt: "Close view of the helical thread inside the bore in FreeCAD",
        },
      ],
      credit: ["Our own part, modeled in FreeCAD."],
    },
    {
      kind: "images",
      id: "moving-assembly",
      heading: "Can I check how the parts fit together?",
      body: "We fixed a bracket in place and joined each pin to a hole. We could drag the pins along their axes and save an exploded view for assembly instructions. **To see a clash, we had to pick the two parts to check.** The blue crescent shows where a separate test cylinder cuts into the bracket. We didn’t test automatic collision detection during motion.",
      images: [
        {
          label: "FreeCAD, sliding pins",
          src: "/store-preview/guides/freecad-review/joint.webp",
          alt: "Four pins joined to the holes of a bent bracket in FreeCAD",
        },
        {
          label: "FreeCAD, exploded view",
          src: "/store-preview/guides/freecad-review/exploded.webp",
          alt: "Four pins pulled away from the bracket along dotted lines in FreeCAD",
        },
        {
          label: "FreeCAD, overlap",
          src: "/store-preview/guides/freecad-review/overlap.webp",
          alt: "A blue crescent beside the central hole highlights shared material in FreeCAD",
        },
      ],
      credit: ["Our own part, modeled in FreeCAD."],
    },
    {
      kind: "images",
      id: "flat-pattern",
      heading: "Can I get a flat pattern for a sheet metal shop?",
      body: "Yes, once we got the free SheetMetal add-on running. **We installed it and NetworkX separately** after the catalog failed to load. We then bent the bracket, unfolded it and exported a DXF in the app. A command-line check found all five circles. Check the bend allowance with your shop before cutting. We didn’t bend a physical part.",
      images: [
        {
          label: "FreeCAD, folded and flat",
          src: "/store-preview/guides/freecad-review/sheet.webp",
          alt: "FreeCAD shows the bent bracket next to the flat outline with five holes and a bend line",
        },
      ],
      credit: ["Our own part, modeled in FreeCAD."],
    },
    {
      kind: "images",
      id: "milling",
      heading: "Can I plan the cuts for a CNC mill?",
      body: "We set up a pocket cut and an outside profile in FreeCAD, then played them back with a virtual cutter. **Two slivers remained at the corners.** FreeCAD also warned that the machine was missing. The GRBL program covered only the pocket and profile. It left the threaded holes for another operation. We haven’t verified the cutting settings or run it on a mill.",
      images: [
        {
          label: "FreeCAD, cutter paths",
          src: "/store-preview/guides/freecad-review/toolpath.webp",
          alt: "Green paths spiral inside the pocket and follow the outside of the carrier in FreeCAD",
        },
        {
          label: "FreeCAD, after the cuts",
          src: "/store-preview/guides/freecad-review/simulation.webp",
          alt: "FreeCAD’s simulation with the tool lifted above the pocket and narrow strips at the corners",
        },
      ],
      credit: ["Our own part, modeled in FreeCAD."],
    },
  ],
  takeaway:
    "**We’d switch for new parts we make ourselves.** FreeCAD let us revise the same part, put it on a sheet and see what the cutter would leave behind. Before moving older FreeCAD designs, try changing a dimension and checking every feature that depends on it.\n\n**We’d keep SOLIDWORKS for customers who send native parts back for revisions.** Ask whether a STEP solid is enough. If the next person needs to move a hole by editing your sketch, keep the original design in SOLIDWORKS.",
  feedback:
    "An AI agent worked in FreeCAD 26.3.0’s own window on Linux for the carrier, threads, assembly, intersection, drawing, sheet metal and milling. A script inside FreeCAD edited and reopened 20 files in six formats. Seventeen passed the geometry checks. The agent repeated 12 of those checks in the app’s own window and 11 passed. The valve and printer toolhead were separate checks. A script checked IGES surfaces. OBJ, GLB, lofts, sweeps, surface thickness, rendering, AI and all SOLIDWORKS Design Standard features come from documentation.\n\nWe checked FreeCAD’s saved copies in FreeCAD itself. Those checks don’t tell us whether SOLIDWORKS would keep the edits. Each app’s user feedback sources are listed with its reports. Most of the Linux app store reviews we counted for FreeCAD were positive. Most of the Hacker News comments were negative. Last updated December 2026.",
  method: [
    [
      "SOLIDWORKS sets the standard for its own files, so we didn’t measure its A for compatibility.",
    ],
  ],
  credits: [
    {
      text: "SOLIDWORKS picture: This needs the Premium plan, $4,716 a year.",
    },
  ],
  original: "solidworks",
  studies: {},
  questions: [
    [
      "Why does a threaded hole look smooth in FreeCAD?",
      "**Choose Threaded, then check Model Thread.** Picking an M12 size alone first gave us a plain clearance hole. Once we changed both settings, the spiral was visible inside the bore.",
      "FreeCAD’s Hole tool",
      "https://wiki.freecad.org/PartDesign_Hole",
    ],
    [
      "Why does a dimension change back when I edit it?",
      "**Look for a formula driving it.** On a shaft support, a direct change to the pad length reverted twice in a script. We edited the spreadsheet cell instead. The part reopened at the new length.",
      "How FreeCAD expressions work",
      "https://wiki.freecad.org/Expressions",
    ],
    [
      "Can I give a shop a drawing from FreeCAD?",
      "**Use a TechDraw template with a title block.** We placed views and dimensions in the app, then exported a PDF. Check the template’s sample material and tolerance values and add any missing dimensions before sending it.",
      "FreeCAD’s drawing tools",
      "https://wiki.freecad.org/TechDraw_Workbench",
    ],
    [
      "Can FreeCAD show where two parts overlap?",
      "**Select the pair and choose Part, then Intersection.** When we shifted a cylinder sideways in a hole, the result showed a crescent of shared material. This checks one position at a time.",
      "How Intersection works",
      "https://wiki.freecad.org/Part_Common",
    ],
    [
      "Can I use an existing STL or 3MF in FreeCAD?",
      "**Yes, for moving a mesh.** We repositioned both kinds, saved FreeCAD copies and reopened them. A script checked coordinates and facet counts. We didn’t check whether a slicer would keep its print settings.",
      "FreeCAD’s file formats",
      "https://wiki.freecad.org/Import_Export",
    ],
  ],
  notes: {
    "solidworks-files":
      "FreeCAD rejected a pneumatic valve saved as SLDPRT. We didn’t try a SOLIDWORKS assembly.",
    "ai-assistant":
      "SOLIDWORKS documents adding holes from a prompt. We couldn’t confirm building a whole part. FreeCAD’s Robust MCP Bridge needs a separate server. We haven’t tried either assistant.",
    machining:
      "SOLIDWORKS documents basic milling with a subscription. We planned two cuts in FreeCAD and simulated them. We didn’t run a mill.",
    "product-renders":
      "SOLIDWORKS includes photorealistic rendering with Professional and Premium. FreeCAD’s Render add-on needs a separate rendering program.",
    interference:
      "We used Intersection in FreeCAD to see exactly where two selected parts overlapped. We didn’t check for collisions automatically while parts moved.",
    "glb-export":
      "Both file guides list GLB export. We haven’t checked how materials or textures transfer.",
    "flat-pattern":
      "FreeCAD’s free SheetMetal add-on needed manual installation and a separate Python package. We folded a bracket and exported its flat shape as DXF.",
    "constrained-sketches":
      "Changing a sketch dimension in FreeCAD rebuilt the part. A script checked its shape and volume.",
    "assembly-motion":
      "SOLIDWORKS calls the connections mates. We made cylindrical joints in FreeCAD and slid four pins through a bracket.",
    "dimensioned-drawings":
      "We placed four views and six dimensions on a FreeCAD sheet. The PDF still needed hole callouts and pocket depth.",
    "step-files":
      "We rounded edges on imported STEP solids in FreeCAD. Two parts changed color.",
    configurations:
      "We changed which spreadsheet cell controlled the thickness in FreeCAD. Its documentation also describes configuration tables.",
    "lofts-and-sweeps":
      "Both document how to blend between profiles or carry a profile along a path.",
    thickening: "Both document how to give a surface thickness.",
    threads:
      "In FreeCAD we chose Threaded and checked Model Thread to put a spiral inside the hole.",
    "exploded-views":
      "We reopened the assembly with both source documents open. The saved exploded view separated the pins again.",
    "iges-files":
      "A script in FreeCAD moved and saved surfaces from both IGES files. Neither came in as a solid.",
    "mesh-import":
      "We moved STL meshes in FreeCAD. OBJ support comes from the file guides.",
    "3mf-printing":
      "We opened a 3MF in FreeCAD and moved the mesh. A script checked the geometry. We didn’t check slicer settings or print it.",
  },
  reports: [
    {
      name: "SOLIDWORKS",
      love: "A carefully built SOLIDWORKS model can follow a single change in a sketch.",
      miss: "One user reports **crashes, lost work** and trouble keeping file versions straight.",
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
        },
        {
          text: "Solidworks crashing and losing my work or fiddling with file versioning with coworkers is super annoying.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40436417",
        },
      ],
    },
    {
      name: "FreeCAD",
      love: "One user found FreeCAD **easier to use** after the 1.0 update. Another found editing as reliable as in SOLIDWORKS or Onshape.",
      miss: "One user preferred working in SOLIDWORKS. Another reported **unexpected crashes** in FreeCAD.",
      quotes: [
        {
          text: "It so far has suited all my needs as well as being significantly easier to use than the pre 1.0 versions.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46341391",
        },
        {
          text: "It now seems to be as robust in editing as solidworks or onshape is.. and is now quite usable.",
          source: "Hacker News, 2025, on version 1.0",
          href: "https://news.ycombinator.com/item?id=43174928",
        },
        {
          text: "For [non-EDA] CAD, I use SolidWorks, as I find FreeCAD (and OpenSCAD) is not in the same quality and user-experience tier.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47093023",
        },
        {
          text: "Now, if the random crashing were fixed, that would make a real difference for me...",
          source: "Hacker News, 2025, on version 1.0",
          href: "https://news.ycombinator.com/item?id=46344879",
        },
      ],
    },
  ],
};
