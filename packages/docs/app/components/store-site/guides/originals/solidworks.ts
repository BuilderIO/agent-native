import { solidworksPerformance } from "../solidworks-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworks: OriginalGuide = {
  slug: "solidworks",
  name: "SOLIDWORKS",
  icon: "/store-preview/brands/solidworks.png",
  plans:
    "SOLIDWORKS lists Design Standard at $2,820 a year for one US user before local tax. Professional adds photorealistic rendering at $3,456 a year. Premium adds cable routing at $4,716 a year. For personal projects, SOLIDWORKS for Makers costs $48 a year. Commercial SOLIDWORKS can’t open native Makers files. Checked December 2026.",
  guideLink: "See free SOLIDWORKS alternatives",
  performance: solidworksPerformance,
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
  choices: [],
  studies: [
    {
      kind: "images",
      id: "resize-a-part",
      heading:
        "Can you resize a part from one dimension without redrawing the holes?",
      body: "In FreeCAD on Linux, yes, once you tie the thickness to a spreadsheet cell. **At 14, 16 and 22 mm, our carrier’s pocket and both threaded holes stayed in place**, though you still edit the cell reference for each size. SolidCraft’s modeling guide describes updating dependent features from a sketch dimension; we haven’t tested that on this part.",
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
          label: "FreeCAD, modeled thread",
          src: "/store-preview/guides/freecad-review/thread.webp",
          alt: "Close view of the helical thread inside the bore in FreeCAD",
        },
      ],
      credit: ["Our own carrier part, modeled in FreeCAD."],
    },
    {
      kind: "images",
      id: "shop-drawing-and-overlaps",
      heading: "What should you check before sending a drawing to the shop?",
      body: "Our FreeCAD drawing kept all four views and six dimensions in the PDF. **Check the title block for sample material and tolerance values** before sending it. Ours still needed hole callouts and the pocket depth. On a separate bracket, we checked two parts for overlap. The blue crescent shows where they would collide in that position. We didn’t test the full range of motion.",
      images: [
        {
          label: "FreeCAD, A3 shop drawing",
          src: "/store-preview/guides/freecad-review/drawing.webp",
          alt: "An A3 sheet in FreeCAD showing four views of the carrier and six dimensions",
        },
        {
          label: "FreeCAD, overlap check",
          src: "/store-preview/guides/freecad-review/overlap.webp",
          alt: "A blue crescent beside the central hole highlights shared material in FreeCAD",
        },
      ],
      credit: [
        "Our own parts, modeled in FreeCAD. ",
        {
          text: "A3 template by Benjamin May, CC0",
          href: "https://github.com/FreeCAD/FreeCAD/blob/26.3/src/Mod/TechDraw/Templates/ISO/A3_Landscape_ISO5457_minimal.svg",
        },
      ],
    },
    {
      kind: "images",
      id: "milling-simulation",
      heading:
        "Can you check what a CNC cutter leaves behind before cutting metal?",
      body: "**The virtual cutter left two slivers in the corners.** FreeCAD let us spot them before cutting metal. The GRBL program covered the pocket and outer edge, leaving the threaded holes for another operation. FreeCAD warned that the machine was missing. We didn’t verify the cutting settings or run the program on a mill. SolidCraft lists machining on its roadmap.",
      images: [
        {
          label: "FreeCAD, cutter simulation",
          src: "/store-preview/guides/freecad-review/simulation.webp",
          alt: "FreeCAD’s simulation with the tool lifted above the pocket and narrow strips at the corners",
        },
      ],
      credit: ["Our own carrier part, simulated in FreeCAD."],
    },
  ],
};
