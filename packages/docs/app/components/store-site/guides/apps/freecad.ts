import { clipSlide, freecadBracket, freecadExploded } from "../clips";
import { solidworksPerformance } from "../solidworks-performance";
import type { AppGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const freecad: AppGuide = {
  id: "freecad",
  name: "FreeCAD",
  path: "/apps/reviews/freecad/",
  title: "FreeCAD review: Can it replace SOLIDWORKS?",
  description:
    "FreeCAD is free, open-source CAD software for designing parts, building assemblies and planning milling jobs. Can you also revise a customer’s SOLIDWORKS part?",
  edition: "Tested December 2026",
  choice: "A free, open-source alternative to SOLIDWORKS for mechanical design",
  reason:
    "We’d use FreeCAD for new parts we expect to resize. We’d keep SOLIDWORKS if a customer needs changes to the original sketch.",
  verdict: {
    intro:
      "FreeCAD lets you design a part for free. What happens when a customer sends you **a SOLIDWORKS file** and asks you to move a hole?",
    good: [
      "**Make several sizes from one design.** A spreadsheet can control a part’s thickness while its recess and threaded holes stay in place.",
      "**Show how parts fit together.** You can save an exploded view and use it again after reopening the assembly. We had both source documents open.",
      "**Check the corners before milling.** The simulation showed where our cutter would leave material behind.",
    ],
    bad: [
      "**Keep SOLIDWORKS for native parts.** FreeCAD couldn’t open any of the SOLIDWORKS parts we tried. Ask for STEP and check the result. FreeCAD marked a reopened assembly as valid even though its volume was negative.",
      "**Check rounded edges after resizing.** On one older design, FreeCAD lost track of which edge to round. Another older file failed to convert.",
      "**Sheet metal takes extra setup.** You need the SheetMetal add-on and a Python dependency, which had to be installed by hand when FreeCAD’s built-in catalog wouldn’t load.",
      "**Save before resizing large models.** FreeCAD crashed on both Mac and Windows when we tried to double the size of a very large model. Our test script may have contributed to the Mac crash.",
    ],
  },
  window: {
    src: "/store-preview/guides/freecad-review/extruder.webp",
    width: 2880,
    height: 1800,
    alt: "A red and black 3D printer toolhead on a rail in FreeCAD, with its parts listed on the left",
  },
  slides: [
    clipSlide(freecadExploded),
    {
      src: "/store-preview/guides/freecad-review/extruder.webp",
      alt: "A red and black 3D printer toolhead on a rail in FreeCAD, with its parts listed on the left",
      credit: works.stealthburner,
    },
    {
      src: "/store-preview/guides/freecad-review/carrier.webp",
      alt: "A gray carrier plate with a central pocket and two threaded holes in FreeCAD",
    },
    {
      src: "/store-preview/guides/freecad-review/drawing.webp",
      alt: "An A3 sheet in FreeCAD showing four views of the carrier and six dimensions",
    },
    clipSlide(freecadBracket),
  ],
  originalLead:
    "/store-preview/guides/solidworks/control-panel-solidworks.webp",
  headline: "How familiar is FreeCAD after SOLIDWORKS?",
  body: "**Start with a sketch**, just as you would in SOLIDWORKS. In FreeCAD, switch to Part Design to model the part, TechDraw to make a drawing and CAM to plan cuts.\n\nIf a sheet metal tool stays gray, try selecting an edge instead of a face.",
  result:
    "For a shop drawing, start with a page template, add your views and dimensions, then export a PDF.",
  snag: "Replace the template’s sample material and tolerances before sending the PDF to a shop. Add the hole threads and pocket depth by hand.",
  comparison: "Features",
  tradeoff:
    "FreeCAD lets you design a part, see how it moves in an assembly and plan milling cuts. SOLIDWORKS documents basic milling with a subscription.\n\nFor revisions, ask **who needs the sketch**. Rounding an edge on a STEP solid is one thing. Can your customer still edit the sketch that locates a hole?",
  performance: solidworksPerformance.summary,
  compatibility: {
    heading: "Can I return an edited part to SOLIDWORKS?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Ask for a STEP copy** if you only need the solid. We couldn’t open any of the native SOLIDWORKS parts we tried, and we haven’t tested whether SOLIDWORKS can read our edits to a STEP file.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "SOLIDWORKS part (.sldprt) in",
          cells: [
            { status: "missing", text: "None opened" },
            "Keep SOLIDWORKS if you need the original sketch. We haven’t tried opening a native assembly.",
          ],
        },
        {
          app: "STEP part in, edited, saved, reopened",
          cells: [
            { status: "partial", text: "Editable, but colors can change" },
            "**Specify finishes on a drawing.** Face colors can disappear after you round an edge and save the STEP part. We haven’t verified whether sketches or assembly mates transfer.",
          ],
        },
        {
          app: "Complex STEP assembly saved and reopened",
          cells: [
            { status: "missing", text: "Negative volume on reopen" },
            "An imported assembly with a flawed component can fail boolean cuts and reopen with an impossible negative volume, even when FreeCAD reports the shape as valid.",
          ],
        },
        {
          app: "Sheet-metal DXF (flat pattern)",
          cells: [
            { status: "verified", text: "Flat pattern and holes exported" },
            "The flat DXF kept every hole in our bracket. We haven’t bent a physical part to verify the bend allowance.",
          ],
        },
      ],
    },
    body: "Before promising an editable file, ask your customer to open a sample in SOLIDWORKS and try the next change. We reopened our copies only in FreeCAD.",
    evidence: {
      label: "See the file formats FreeCAD supports",
      href: "https://wiki.freecad.org/Import_Export",
    },
  },
  stories: [
    {
      kind: "images",
      id: "resize-a-part",
      heading: "Can I resize a part without redrawing the holes?",
      body: "**Yes. Link the sketch dimensions to spreadsheet cells.** You can change the values there or choose a different cell to control thickness. Our plate’s recess and through-holes stayed aligned as the thickness changed.\n\nKeep the original SOLIDWORKS file if you need its sketch. We couldn’t open the native parts we tried, and we haven’t verified whether sketches or assembly mates transfer via STEP.",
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
    },
    {
      kind: "images",
      id: "moving-assembly",
      clip: freecadExploded,
      heading: "Can I check how the parts fit together?",
      body: "Yes. A joint can let a pin slide along its axis, and an exploded view shows how the assembly comes apart.\n\n**Check clearance one position at a time.** Select two parts and use Part, then Intersection to see where they overlap. We haven’t verified automatic collision detection throughout the motion.",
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
    },
    {
      kind: "images",
      id: "flat-pattern",
      heading: "Can I get a flat pattern for a sheet metal shop?",
      body: "**Yes, with the free SheetMetal add-on.** Unfold the bent part and export a flat DXF for the shop. Our bracket kept all its holes. Check the bend allowance with the shop before cutting. We haven’t verified it on a physical bend.",
      images: [
        {
          label: "FreeCAD, folded and flat",
          src: "/store-preview/guides/freecad-review/sheet.webp",
          alt: "FreeCAD shows the bent bracket next to the flat outline with five holes and a bend line",
        },
      ],
    },
    {
      kind: "images",
      id: "milling",
      heading: "Can I plan the cuts for a CNC mill?",
      body: "**Yes, and you can see what the cutter misses.** The simulation showed thin strips of stock left in the corners. Our GRBL program covered only the pocket and outside profile, so the threaded holes needed a separate operation.\n\nFreeCAD warned that the machine was missing. We haven’t run the G-code on a physical mill.",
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
    },
  ],
  takeaway:
    "We’d switch to FreeCAD for **new parts we design ourselves**. We could revise a part, make a shop drawing and see where the cutter would leave stock. Try older designs on copies first. Resizing broke a rounded edge on one, and another failed to convert.\n\nFor customer work, ask whether a STEP solid is enough. If the next person needs to move a hole by editing the original sketch, **keep SOLIDWORKS**.",
  feedback:
    "An AI agent worked in FreeCAD 26.3.0’s own window on Linux (Debian 13.7) for the carrier, threads, assembly, intersection, drawing, sheet metal and milling. A script inside FreeCAD edited and reopened 20 files in six formats.",
  method: [
    [
      "In a separate opening check on Linux, FreeCAD 26.3.0 without plugins opened the STEP control file but none of 10 verified SOLIDWORKS parts.",
    ],
    [
      "In all, 17 of 20 files passed the geometry checks after the script edited and reopened them.",
    ],
    [
      "The agent repeated 12 of those checks in the app’s own window and 11 passed. The valve and printer toolhead were separate checks. On three STEP parts with rounded edges (including a motor horn and a bearing insert), two lost face colors on reopen. In a separate scripted check on a motor assembly with an invalid component, two cut attempts failed and reading the saved STEP copy back twice produced a negative volume even though FreeCAD called the shape valid. On a resized motor mount, a fillet lost its edge reference; a bracket DXF kept its five hole circles; and a GRBL toolpath covered the pocket and outside profile only. In the app, we slid four pins through a bracket, reopened the exploded view with both source documents open and placed four views and six dimensions on the drawing. Two direct pad length edits reverted. The linked spreadsheet edit survived reopening. The milling simulation showed two slivers of stock in the corners.",
    ],
    [
      "A script checked IGES surfaces. In FreeCAD 26.3.0 on a Mac, we ran a macro that called ImportGui.export to save a red box and a blue cylinder as one GLB file. We checked the two base colors in the file and opened it in Preview. OBJ, lofts, sweeps, surface thickness, rendering, AI and all SOLIDWORKS Design Standard features come from documentation.",
    ],
    [
      "We checked FreeCAD’s saved copies in FreeCAD itself. Those checks don’t tell us whether SOLIDWORKS would keep the edits.",
    ],
    ["Each app’s user feedback sources are listed with its reports."],
    [
      "Most of the Linux app store reviews we counted for FreeCAD were positive. Most of the Hacker News comments were negative.",
    ],
    ["Last updated December 2026."],
    [
      "SOLIDWORKS is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
  ],
  credits: [{ text: "SOLIDWORKS picture: needs the Premium plan." }],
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
      "**Check for a formula first.** If a spreadsheet controls the pad length, edit the linked cell. Our direct edits reverted, but the cell change stuck after reopening.",
      "How FreeCAD expressions work",
      "https://wiki.freecad.org/Expressions",
    ],
    [
      "Can I give a shop a drawing from FreeCAD?",
      "**Use a TechDraw template with a title block.** Templates come with sample material and tolerance values, and hole threads and pocket depths still have to be added manually.",
      "FreeCAD’s drawing tools",
      "https://wiki.freecad.org/TechDraw_Workbench",
    ],
    [
      "Can FreeCAD show where two parts overlap?",
      "Yes. Select the pair and choose **Part, then Intersection**. The result shows the material the parts share at that position. Check again after moving them.",
      "How Intersection works",
      "https://wiki.freecad.org/Part_Common",
    ],
    [
      "Can I use an existing STL or 3MF in FreeCAD?",
      "**Yes, you can reposition an STL or 3MF mesh.** Both meshes stayed in place when we reopened the saved FreeCAD files. We didn’t check whether a slicer would keep the print settings.",
      "FreeCAD’s file formats",
      "https://wiki.freecad.org/Import_Export",
    ],
  ],
  notes: {
    "solidworks-files":
      "FreeCAD couldn’t open any of the published SOLIDWORKS parts we tried. We didn’t test native assemblies.",
    "ai-assistant":
      "SOLIDWORKS documents adding holes from a prompt. We couldn’t confirm building a whole part. FreeCAD’s Robust MCP Bridge needs a separate server. We haven’t tried either assistant.",
    machining:
      "SOLIDWORKS documents basic milling with a subscription. We simulated the pocket and outside profile in FreeCAD. We didn’t run a mill.",
    "product-renders":
      "SOLIDWORKS includes photorealistic rendering with Professional and Premium. FreeCAD’s Render add-on needs a separate rendering program.",
    interference:
      "We used Intersection in FreeCAD to see exactly where two selected parts overlapped. We didn’t check for collisions automatically while parts moved.",
    "glb-export":
      "The objects in our GLB export kept their colors in Preview on a Mac. We didn’t test textures or GLB export from SOLIDWORKS.",
    "flat-pattern":
      "FreeCAD’s free SheetMetal add-on needed manual installation and a separate Python package. We folded a bracket and exported its flat shape as DXF.",
    "constrained-sketches":
      "Changing a sketch dimension in FreeCAD rebuilt the part. A script checked its shape and volume.",
    "assembly-motion":
      "SOLIDWORKS calls the connections mates. In FreeCAD, cylindrical joints let the pins slide through the bracket.",
    "dimensioned-drawings":
      "You can put several dimensioned views on a FreeCAD sheet. We still had to add hole callouts and pocket depth to the drawing.",
    "step-files":
      "We could round edges on imported STEP solids, but some faces lost their colors when we reopened the files.",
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
      "A script in FreeCAD moved and saved surfaces from both IGES files we tried. Neither came in as a solid.",
    "mesh-import":
      "We moved STL meshes in FreeCAD. OBJ support comes from the file guides.",
    "3mf-printing":
      "We opened a 3MF in FreeCAD and moved the mesh. A script checked the geometry. We didn’t check slicer settings or print it.",
  },
  reports: [
    {
      name: "SOLIDWORKS",
      love: "A carefully built SOLIDWORKS model can follow a single change in a sketch.",
      miss: "**Fewer crashes and better file version management** to prevent lost work.",
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          emphasis: "everything regenerates fairly reliably",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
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
      name: "FreeCAD",
      love: "**Easier, more reliable editing** after updates.",
      miss: "**More stable editing** and a workflow closer to SOLIDWORKS.",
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
};
