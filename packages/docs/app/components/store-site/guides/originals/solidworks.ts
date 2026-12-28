import { solidworksPerformance } from "../solidworks-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidworks: OriginalGuide = {
  slug: "solidworks",
  name: "SOLIDWORKS",
  icon: "/store-preview/brands/solidworks.png",
  plans:
    "**Commercial SOLIDWORKS starts at $2,820 a year** for one US user on Design Standard, before local tax.\n\nProfessional adds photorealistic rendering at $3,456 a year. Premium adds cable routing at $4,716 a year.\n\nFor personal projects, SOLIDWORKS for Makers costs $48 a year. Commercial SOLIDWORKS can’t open native Makers files.\n\nPrices checked December 2026.",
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
      caption: "Needs the Premium plan.",
      source:
        "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
      width: 800,
      height: 450,
    },
  ],
  choices: [
    {
      name: "Onshape",
      href: "https://www.onshape.com/en/pricing",
      fit: "for opening SOLIDWORKS parts in a browser; the free plan is for non-commercial work and documents are public",
    },
  ],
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
    },
    {
      kind: "images",
      id: "shop-drawing-and-overlaps",
      heading: "What does a FreeCAD shop drawing still need?",
      body: "**FreeCAD’s drawing template ships with placeholder material and tolerance values in its title block.** Our exported PDF kept all four views and six dimensions, but still needed hole callouts and pocket depth.\n\nFreeCAD can also highlight where two selected parts overlap in a fixed position, shown by the blue crescent here. We didn’t test collision detection across a full range of motion.",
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
    },
  ],
};
