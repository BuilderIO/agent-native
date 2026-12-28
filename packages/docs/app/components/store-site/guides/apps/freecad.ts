import { clipSlide, freecadBracket, freecadExploded } from "../clips";
import { solidworksPerformance } from "../solidworks-performance";
import type { AppGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const freecad: AppGuide = {
  id: "freecad",
  name: "FreeCAD",
  path: "/apps/reviews/freecad/",
  quickTake:
    "Choose **FreeCAD** for parts you make in several sizes. A spreadsheet can set the thickness for each version.",
  title: "FreeCAD review: Can it replace SOLIDWORKS?",
  description:
    "FreeCAD is a free, open-source CAD app for new parts, assemblies and milling jobs. Opening a customer’s SOLIDWORKS part is the harder side, so ask for STEP first.",
  edition: "Tested December 2026",
  choice: "A free, open-source alternative to SOLIDWORKS for mechanical design",
  reason:
    "FreeCAD is a good fit for designing parts you expect to resize. The harder question is whether your next revision starts from a FreeCAD sketch or a customer’s SOLIDWORKS file.",
  verdict: {
    intro:
      "If your supplier uses SOLIDWORKS, ask for a STEP file. **FreeCAD** may be unable to open the original part.",
    good: [
      "**Make several sizes from one design.** A spreadsheet can control a part’s thickness while its recess and threaded holes stay in place.",
      "**Show someone how it goes together.** Save a view with the parts pulled clear, and you can bring it back after closing the assembly.",
      "**Spot uncut stock before milling.** The milling simulation can reveal stock the cutter will leave behind.",
    ],
    bad: [
      "**Native SOLIDWORKS parts didn’t open, and STEP geometry can break silently.** None of our 10 SOLIDWORKS parts opened, and a reopened STEP assembly passed FreeCAD’s validity check while reporting an impossible negative volume.",
      "**A change can break downstream features.** Resizing a part can drop a rounded edge’s reference, and older FreeCAD files can fail to convert.",
      "**Sheet metal takes extra setup.** You need the SheetMetal add-on and a Python dependency, which had to be installed by hand when FreeCAD’s built-in catalog wouldn’t load.",
      "**FreeCAD crashed while scaling a large model.** It crashed once in our four timed runs and again in an earlier try, though retrying succeeded.",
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
  body: "**You can still build a part from a sketch, but the tools change with the job.** In FreeCAD you model in Part Design, make a drawing in TechDraw and plan cuts in CAM.\n\nWhat you select matters too. If a sheet metal tool stays gray, try selecting an edge instead of a face.",
  result:
    "For a shop drawing, start with a page template, add your views and dimensions, then export a PDF.",
  snag: "A sheet can look finished before it is. The template comes with example material and tolerance values, and you still have to specify the hole threads and pocket depth.",
  comparison: "Features",
  tradeoff:
    "**FreeCAD can take a new design well beyond the sketch.** You can make moving joints, draw the part and plan milling cuts.\n\nSOLIDWORKS documents basic milling with a subscription. For existing work, the bigger difference is whether you can go back to the sketch that put a hole in the wrong place.",
  performance: solidworksPerformance.summary,
  compatibility: {
    heading: "Can I return an edited part to SOLIDWORKS?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Native SOLIDWORKS parts didn’t open (0 of 10), and we haven’t tested returning a FreeCAD STEP copy to SOLIDWORKS.** STEP brings in the solid shape without sketches or mates.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "SOLIDWORKS part (.sldprt) in",
          cells: [
            { status: "missing", text: "Refused all 10 tried, opening only" },
            "**None of our 10 native parts opened**, and we didn’t try a native assembly. A STEP copy is required instead.",
          ],
        },
        {
          app: "STEP part in, edited, saved, reopened",
          cells: [
            { status: "partial", text: "Editable, but colors can change" },
            "**Specify finishes on a drawing.** Rounding edges on an imported STEP part can drop face colors on save (two of three parts changed color on reopen). We haven’t tested whether sketches or assembly mates transfer.",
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
            "Unfolding a bent part can export a flat DXF with its hole cutouts intact (ours kept all five), though we haven’t bent a physical part to verify the bend allowance.",
          ],
        },
      ],
    },
    body: "**Round-tripping back to SOLIDWORKS is untested.** We reopened FreeCAD’s saved copies in FreeCAD only, not in SOLIDWORKS.",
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
      body: "**One sketch can drive a whole family of parts.** Link its dimensions to spreadsheet cells and change the values there.\n\nChanging which spreadsheet cell controls a part’s thickness can resize the body while keeping recesses and through-holes aligned.\n\nIf the next revision depends on a SOLIDWORKS sketch, keep the original. We couldn’t open the native parts we tried, and we haven’t verified that sketches or assembly mates transfer.",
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
      body: "**You can check how parts move and where they overlap.** A joint can let a pin slide along its axis, and an exploded view shows where each part goes. Watch how the two screws lift out of the plate along their axes.\n\nFor a clearance check, select two parts at a particular position. We haven’t verified automatic collision detection throughout the motion.",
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
      body: "**Yes, with the free SheetMetal add-on.** You can unfold a bent part and send a flat DXF to the shop.\n\nOur bracket’s flat DXF kept all five holes, though we haven’t bent a physical part to verify the bend allowance.",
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
      body: "**FreeCAD is useful for spotting problems before you cut.** The simulation showed two slivers of stock left in the corners.\n\nOur GRBL program covered the pocket and outside profile only, leaving the threaded holes for a separate operation, and FreeCAD warned that the machine was missing. We haven’t verified FreeCAD’s G-code on a physical mill.",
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
    "**We’d switch for new parts we make ourselves.** FreeCAD let us revise the same part, put it on a sheet and see what the cutter would leave behind, though resizing broke a rounded edge on one older design and another failed to convert.\n\n**We’d keep SOLIDWORKS for customers who send native parts back for revisions.** Ask whether a STEP solid is enough. If the next person needs to move a hole by editing your sketch, keep the original design in SOLIDWORKS.",
  feedback:
    "An AI agent worked in FreeCAD 26.3.0’s own window on Linux (Debian 13.7) for the carrier, threads, assembly, intersection, drawing, sheet metal and milling. A script inside FreeCAD edited and reopened 20 files in six formats.",
  method: [
    [
      "In a separate opening check on Linux, FreeCAD 26.3.0 without plugins opened the STEP control file but none of 10 verified SOLIDWORKS parts.",
    ],
    ["Seventeen passed the geometry checks."],
    [
      "The agent repeated 12 of those checks in the app’s own window and 11 passed. The valve and printer toolhead were separate checks. On three STEP parts with rounded edges (including a motor horn and a bearing insert), two lost face colors on reopen. In a separate scripted check on a motor assembly with an invalid component, two cut attempts failed and reading the saved STEP copy back twice produced a negative volume even though FreeCAD called the shape valid. On a resized motor mount, a fillet lost its edge reference; a bracket DXF kept its five hole circles; and a GRBL toolpath covered the pocket and outside profile only.",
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
      "**A formula or spreadsheet cell may override the direct value.** When two direct edits to a pad length reverted in our check, editing the linked spreadsheet cell stuck after reopening.",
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
      "**Select the pair and choose Part, then Intersection.** When we shifted a cylinder sideways in a hole, the result showed a crescent of shared material. This checks one position at a time.",
      "How Intersection works",
      "https://wiki.freecad.org/Part_Common",
    ],
    [
      "Can I use an existing STL or 3MF in FreeCAD?",
      "**Yes, if you need to reposition a mesh.** We moved both kinds and reopened the saved FreeCAD copies.\n\nA script checked the coordinates and facet counts. We didn’t check whether a slicer would keep its print settings.",
      "FreeCAD’s file formats",
      "https://wiki.freecad.org/Import_Export",
    ],
  ],
  notes: {
    "solidworks-files":
      "FreeCAD rejected all 10 published SOLIDWORKS parts we tried. We didn’t try a SOLIDWORKS assembly.",
    "ai-assistant":
      "SOLIDWORKS documents adding holes from a prompt. We couldn’t confirm building a whole part. FreeCAD’s Robust MCP Bridge needs a separate server. We haven’t tried either assistant.",
    machining:
      "SOLIDWORKS documents basic milling with a subscription. We planned two cuts in FreeCAD and simulated them. We didn’t run a mill.",
    "product-renders":
      "SOLIDWORKS includes photorealistic rendering with Professional and Premium. FreeCAD’s Render add-on needs a separate rendering program.",
    interference:
      "We used Intersection in FreeCAD to see exactly where two selected parts overlapped. We didn’t check for collisions automatically while parts moved.",
    "glb-export":
      "Our red box and blue cylinder kept their colors when we opened FreeCAD’s GLB file in Preview on a Mac. We didn’t test textures or GLB export from SOLIDWORKS.",
    "flat-pattern":
      "FreeCAD’s free SheetMetal add-on needed manual installation and a separate Python package. We folded a bracket and exported its flat shape as DXF.",
    "constrained-sketches":
      "Changing a sketch dimension in FreeCAD rebuilt the part. A script checked its shape and volume.",
    "assembly-motion":
      "SOLIDWORKS calls the connections mates. We made cylindrical joints in FreeCAD and slid four pins through a bracket.",
    "dimensioned-drawings":
      "We placed four views and six dimensions on a FreeCAD sheet. The PDF still needed hole callouts and pocket depth.",
    "step-files":
      "Rounding edges on imported STEP solids worked, though two of three parts lost face colors on reopen.",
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
      miss: "One user reports **crashes, lost work** and trouble keeping file versions straight.",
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
      love: "One user found FreeCAD **easier to use** after the 1.0 update. Another found editing as reliable as in SOLIDWORKS or Onshape.",
      miss: "One user preferred working in SOLIDWORKS. Another reported **unexpected crashes** in FreeCAD.",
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
