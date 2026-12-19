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
    heading: "Try a scan with no searchable text", // i18n-ignore: English editorial exercise
    samples: [["Download the scanned invoice (PDF)", "invoice-scan.pdf"]],
    image: "/store-preview/samples/duplicate-invoices.webp",
    width: 476,
    height: 624,
    alt: "Harbor Press invoice HP-0462 for $1,405",
    instructions:
      "Search for 0462 before running text recognition. The invoice is a single image. Run Recognize text in PdfCraft and search again. Check the match against HP-0462 on the page.",
    check:
      "Now try changing the visible number to 0463 on a copy. Compare correcting the search layer in OCR Verify with editing the printed number in Acrobat Pro. Zoom in on the saved page to see which number a customer would read.",
  },
  {
    slug: "photoshop",
    heading: "Try a layered PSD before handing off a design", // i18n-ignore: English editorial exercise
    samples: [["Download Riviera (PSD, 3.1 MB)", "riviera.psd"]],
    image: "/store-preview/samples/riviera-layers.webp",
    width: 1140,
    height: 970,
    alt: "Riviera’s five layers with Spring / Sun between Coast and Sky",
    instructions:
      "Our Riviera poster opened in PhotoCraft 0.24.6 with all five raster layers. Hide “Spring / Sun” and check that the coastline stays put. Move the sun, save a copy and reopen it in your next editor.",
    check:
      "The lettering here is painted on. For a client handoff, take a copy of your own Photoshop file, edit a headline and a mask in PhotoCraft, then reopen it in Photoshop. Check line breaks, edit the type and disable the mask. We haven’t verified that return trip.",
  },
  {
    slug: "illustrator",
    heading: "Will your SVG stay editable?", // i18n-ignore: English editorial exercise
    samples: [["Download the sailboat (SVG, under 1 KB)", "regatta.svg"]],
    image: "/store-preview/samples/regatta.svg",
    width: 560,
    height: 420,
    alt: "Regatta badge with a teal sail and an orange sail above a navy hull",
    instructions:
      "Open the same badge in Illustrator and VectorCraft. Move the two sails together, change just the orange sail to blue, then replace “Regatta” with “Marina”. Save each version as an SVG.",
    check:
      "Reopen both files. Which one still lets you type in the label and move the sails as a pair without moving the hull? Check the lettering too, since fonts can vary by device.",
  },
  {
    slug: "figma",
    image: "/store-preview/samples/fieldwork.webp",
    width: 1800,
    height: 1072,
    heading: "Put the cover first without moving frames", // i18n-ignore: English editorial exercise
    instructions:
      "Figma already exports multiple frames to one PDF. In this FigCraft brand guide, the cover comes second and a page of sketches is still unfinished. How would you send the client just the five finished pages?",
    check:
      "Compare the PDFs. In the client copy, the green cover comes first and Studies is gone. The printed frame numbers read 02, 01, 03, 04, 06. Open the FigCraft file to see all six frames in their original positions.",
    alt: "FigCraft’s PDF page order dialog with Cover above Brand story and Exploration unchecked",
    caption: // i18n-ignore: English editorial exercise
      "We used a test build of the PDF page order mod for FigCraft. It lists visible top-level frames on one page. You can compare both exports without installing the mod.",
    samples: [
      ["Six-page PDF", "fieldwork-original.pdf"],
      ["Client PDF", "fieldwork-ordered.pdf"],
      ["FigCraft file", "fieldwork.figcraft"],
    ] as const,
  },
  {
    slug: "lightroom",
    heading: "Pick one frame and export just that photo", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/lightcraft-compare.png",
    width: 1440,
    height: 960,
    alt: "LightCraft shows the same lunar bootprint upright in frame 5877 and at an angle in 5878.",
    instructions:
      "Import both photos in LightCraft. Select 5877 beside 5878 in the filmstrip and press Shift+C. Compare the angle of the heel. To alternate the frames in one pane, install the optional Blink Compare mod and choose View → Before/After → Blink Compare. Press Esc before rating so you can see which frame is active.",
    check:
      "With 5878 active, press 5 to give it five stars and P to pick it. File → Export still includes both photos. Cancel, press D and click just the 5878 thumbnail. Reopen Export and check that the button says “Export 1 Photo”.",
    caption: // i18n-ignore: English editorial exercise
      "NASA / Buzz Aldrin, Apollo 11. In our LightCraft 0.22.0 test the exported JPEG kept the five-star rating. Its metadata didn’t include the Pick flag.",
    samples: [
      ["Frame 5877 (JPEG, 5.2 MB)", "AS11-40-5877.jpg"],
      ["Frame 5878 (JPEG, 5.1 MB)", "AS11-40-5878.jpg"],
    ] as const,
  },
  {
    slug: "word",
    heading: "Check that a reviewer can reject both edits", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/review.webp",
    width: 780,
    height: 568,
    alt: "Print order with two rows for Postcards and Flyers",
    instructions:
      "Open the print order in WordCraft and turn on Track Changes. Delete the entire Flyers row and insert a new row for Posters. Save a separate DOCX and open it in Word.",
    check:
      "In Word, show All Markup and look for both row changes. Reject them one at a time. You should get back 250 Postcards and 500 Flyers. A missing revision matters even if the final table looks correct.",
    samples: [["Download the print order (DOCX)", "review.docx"]],
  },
] as const;
export function comparisonTrial(slug: string) {
  const trial = trials.find((trial) => trial.slug === slug);
  return trial ? { caption: undefined, ...trial } : undefined;
}
