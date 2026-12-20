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
    heading: "Download the layered poster", // i18n-ignore: English editorial exercise
    samples: [["Download Riviera (PSD, 3.1 MB)", "riviera.psd"]],
    image: "/store-preview/samples/riviera-layers.webp",
    width: 1140,
    height: 970,
    alt: "Riviera’s five layers with Spring / Sun between Coast and Sky",
    instructions:
      "The sun in this poster sits on its own layer. You can move it closer to the horizon without shifting the coastline or repainting the sky.",
    check:
      "The title is on a separate layer too, but its letters are pixels. You can move the word “Riviera” as a whole. Changing the name means replacing the lettering.",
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
    heading: "What changes when you export a PDF?", // i18n-ignore: English editorial exercise
    instructions:
      "Both editors can turn frames into a multipage PDF. Keep the design file if someone needs to edit the frames. A PDF is for sharing the finished pages.",
    check:
      "We used FigCraft’s PDF page order mod to move the cover and omit a draft. All five pages matched the originals visually, right down to the printed page numbers. Those still need updating by hand.",
    alt: "FigCraft’s PDF page order dialog with Cover above Brand story and Exploration unchecked",
    // i18n-ignore: English editorial exercise
    caption: // i18n-ignore: English editorial edition only.
      "PDF page order works with visible top-level frames on one page. The two PDFs below show the original and the client version.",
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
    // i18n-ignore: English editorial exercise
    caption: // i18n-ignore: English editorial edition only.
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
