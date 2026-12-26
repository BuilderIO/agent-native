import { autocadPerformance } from "../autocad-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const autocad: OriginalGuide = {
  slug: "autocad",
  name: "AutoCAD",
  icon: "/store-preview/brands/autocad.png",
  plans:
    "Autodesk lists AutoCAD at $2,095 a year or $260 a month for one US seat, with a 15-day trial. Checked December 2026.",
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
      body: "**Check the outline as well as the number.** Our first stretch in LibreCAD left the old measurement in place. The next changed 37 to 47, but the upright edges now sloped. Include the points that define the dimension when selecting what to stretch.",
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
      credit: ["Our own drawing, CC0."],
    },
  ],
  choices: [],
};
