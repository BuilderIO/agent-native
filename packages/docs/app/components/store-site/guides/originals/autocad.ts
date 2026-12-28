import { autocadPerformance } from "../autocad-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const autocad: OriginalGuide = {
  slug: "autocad",
  name: "AutoCAD",
  icon: "/store-preview/brands/autocad.png",
  window: {
    src: "/store-preview/guides/autocad/autocad-original.png",
    width: 3180,
    height: 1828,
    alt: "A floor plan in AutoCAD for Mac with room labels and dimensions",
  },
  plans:
    "AutoCAD costs **$2,095 a year or $260 a month** for one US seat, with a 15-day trial. Checked December 2026.",
  guideLink: "See free AutoCAD alternatives",
  performance: autocadPerformance,
  slides: [
    {
      src: "/store-preview/guides/autocad/office-plan-autocad.webp",
      alt: "An office floor plan in AutoCAD for Mac with rows of desks, green chairs selected, and a palette of repeated shapes",
      source:
        "https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-WhatsNew/files/GUID-81FF4C76-6077-4D2B-9081-250BDBEA645D.htm",
      width: 1186,
      height: 668,
    },
  ],
  studies: [
    {
      kind: "images",
      id: "librecad-stretch-dimensions",
      heading: "Does a new measurement mean the part still fits?",
      body: "**The dimension updated, but the part changed shape.** Our first stretch in LibreCAD left the old measurement in place.\n\nWhen we included the dimension points, the measurement changed from 37 to 47, but the upright edges started to slope.",
      images: [
        {
          label: "LibreCAD, before stretching",
          src: "/store-preview/guides/librecad-review/hub.webp",
          alt: "The section on the right in LibreCAD has an upright step and a dimension of 37",
        },
        {
          label: "LibreCAD, after stretching",
          src: "/store-preview/guides/librecad-review/recovery.webp",
          alt: "The section in LibreCAD now reads 47, with sloping shoulders where the step used to be square",
        },
      ],
    },
  ],
  choices: [],
};
