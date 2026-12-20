export const drawings = [
  "bug-triage.excalidraw",
  "bug-triage.tldr",
  "bug-triage-palette.excalidraw",
  "bug-triage-palette.tldr",
] as const;
export const palettes = [
  ["#D0EBFF", "#E5DBFF", "#C3FAE8"],
  ["#A5D8FF", "#EEBEFA", "#B2F2BB"],
] as const;

// Original exercises for the English edition of each comparison.
const trials = [
  {
    slug: "acrobat",
    heading: "What does a correction change on a scan?", // i18n-ignore: English editorial exercise
    samples: [["Download the scanned invoice (PDF)", "invoice-scan.pdf"]],
    image: "/store-preview/samples/duplicate-invoices.webp",
    width: 476,
    height: 624,
    alt: "Harbor Press invoice HP-0462 for $1,405",
    instructions:
      "This invoice is a single image. PdfCraft’s Recognize text adds a layer you can search for the invoice number. OCR Verify lets you correct a mistake in that layer.",
    check:
      "The customer still sees the original image. If the invoice itself is wrong, Acrobat Pro can edit the visible text on the scanned page.",
  },
  {
    slug: "photoshop",
    heading: "Which parts of a layered PSD can you still edit?", // i18n-ignore: English editorial exercise
    samples: [["Download Riviera (PSD, 3.1 MB)", "riviera.psd"]],
    image: "/store-preview/samples/riviera-layers.webp",
    width: 1140,
    height: 970,
    alt: "Riviera’s five layers with Spring / Sun between Coast and Sky",
    instructions:
      "PhotoCraft 0.24.6 opened all five raster layers in this poster. The sun sits on its own layer, so you can move it without shifting the coastline.",
    check:
      "The lettering is painted into the artwork. This sample can’t tell you whether a client could edit a headline or adjust a mask in Photoshop after you save. We haven’t verified that handoff.",
  },
  {
    slug: "illustrator",
    heading: "Will the next designer be able to edit the logo?", // i18n-ignore: English editorial exercise
    samples: [["Download the sailboat (SVG, under 1 KB)", "regatta.svg"]],
    image: "/store-preview/samples/regatta.svg",
    width: 560,
    height: 420,
    alt: "Regatta badge with a teal sail and an orange sail above a navy hull",
    instructions:
      "In this SVG, the sails form a group, the hull is separate and the club name is editable text. That makes it easy to move the sails together or rename the club.",
    check:
      "If you’re sending an editable logo, reopen the saved SVG in the recipient’s editor. Can you still select the sails together and type a new name? The font can also change between devices.",
  },
  {
    slug: "figma",
    image: "/store-preview/samples/fieldwork.webp",
    width: 1800,
    height: 1072,
    heading: "Put the cover first without moving frames", // i18n-ignore: English editorial exercise
    instructions:
      "Figma can export multiple frames as a single PDF. In this FigCraft brand guide, the brand story comes before the cover, and the sketches are still in progress.",
    check:
      "With FigCraft’s PDF page order mod, we put the cover first and left the sketches out of the client PDF. The original FigCraft file keeps every frame in place.",
    alt: "FigCraft’s PDF page order dialog with Cover above Brand story and Exploration unchecked",
    caption: // i18n-ignore: English editorial exercise
      "This test build of the mod lists visible top-level frames on a single page. Both PDFs are available without the mod.",
    samples: [
      ["Original PDF", "fieldwork-original.pdf"],
      ["Client PDF", "fieldwork-ordered.pdf"],
      ["FigCraft file", "fieldwork.figcraft"],
    ] as const,
  },
  {
    slug: "lightroom",
    heading: "Which shot would you keep?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/lightcraft-compare.png",
    width: 1440,
    height: 960,
    alt: "LightCraft shows the upright bootprint on the left and the angled shot on the right. The angled shot has five stars and a pick flag.",
    instructions:
      "Download both JPEGs and import them into LightCraft. Select the pair, open Compare and zoom in on the tread. Both views move together. Which angle makes the ridges easier to see?",
    check:
      "Flagging your favorite leaves both photos selected. To export just your pick, click its thumbnail first.",
    caption: // i18n-ignore: English editorial exercise
      "Buzz Aldrin photographed the same bootprint from two angles during Apollo 11. Photos courtesy of NASA.",
    samples: [
      ["Upright shot (JPEG)", "AS11-40-5877.jpg"],
      ["Angled shot (JPEG)", "AS11-40-5878.jpg"],
    ] as const,
  },
  {
    slug: "word",
    heading: "Can the reviewer undo a change to the order?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/review.webp",
    width: 780,
    height: 568,
    alt: "Print order with two rows for Postcards and Flyers",
    instructions:
      "Suppose the customer wants posters instead of flyers. A revised table can look right even if Word no longer lets the reviewer reject the change.",
    check:
      "Turn on Track Changes in WordCraft, delete the Flyers row and add a Posters row. Save a DOCX copy and open it in Word with All Markup visible. Rejecting both edits should restore the original order for postcards and flyers.",
    samples: [["Download the print order (DOCX)", "review.docx"]],
  },
] as const;
export function comparisonTrial(slug: string) {
  const trial = trials.find((trial) => trial.slug === slug);
  return trial ? { caption: undefined, ...trial } : undefined;
}
