// Original exercises for the English edition of each comparison.
const trials = [
  {
    slug: "acrobat",
    heading: "Find two repeated invoices", // i18n-ignore: English editorial exercise
    samples: [["Download six invoices (PDF, 10 KB)", "duplicate-invoices.pdf"]],
    image: "/store-preview/samples/duplicate-invoices.webp",
    width: 476,
    height: 624,
    alt: "Harbor Press invoice HP-0462 for $1,405",
    instructions:
      "Open this fictional print order in PdfCraft. Compare the invoice numbers and totals across all six pages. Remove the later copy of each repeated invoice, then save a copy.",
    check:
      "You should have four invoices, HP-0462 through HP-0465, in order. If you kept the first occurrence of each, you removed pages 3 and 5 from the original packet.",
  },
  {
    slug: "photoshop",
    heading: "Can you edit one layer in a PSD?", // i18n-ignore: English editorial exercise
    samples: [["Download Riviera (PSD, 3.1 MB)", "riviera.psd"]],
    image: "/store-preview/samples/riviera.webp",
    width: 440,
    height: 504,
    alt: "Riviera poster with a golden sun behind a red coastline",
    instructions:
      "Open Riviera in PhotoCraft. Look for five layers. Hide “Spring / Sun” and check that the coastline and sky stay put. Turn the sun back on and move it to the left.",
    check:
      "Save a PSD copy and reopen it in the editor you’ll use next. Can you still move the sun independently? The lettering is painted into a raster layer, so use your own file to test editable type and masks.",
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
      "Open the same badge in SVG-Edit and VectorCraft. Move the two sails together, change just the orange sail to blue, then replace “Regatta” with “Marina”. Save each version as an SVG.",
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
    heading: "Which shot would you keep?", // i18n-ignore: English editorial exercise
    image: "/store-preview/mods/lightcraft-blink-compare.webp",
    width: 1280,
    height: 800,
    alt: "LightCraft comparing two versions of a purple flower at the same zoom",
    instructions:
      "Pick two frames from one burst in LightCraft. In Compare, zoom to 100% on a detail that should be sharp, like the edge of a petal. With the Blink compare mod installed, choose View → Before/After → Blink Compare.",
    check:
      "The two shots alternate in place. Watch the detail and read the Select or Candidate label when it looks sharpest. Press Esc to return to the pair and check the full composition before choosing.",
    caption: // i18n-ignore: English editorial exercise
      "The example uses a simulated flower. Try your own burst to judge focus.",
    samples: [],
  },
  {
    slug: "word",
    heading: "Which acronym needs a definition?", // i18n-ignore: English editorial exercise
    image: "/store-preview/mods/wordcraft-check-acronyms.webp",
    width: 2360,
    height: 1475,
    alt: "WordCraft highlights API at its first use and lists SDK and SSO for review",
    instructions:
      "Paste these two sentences into a blank WordCraft document. With the Check acronyms mod installed, choose Review → Check acronyms.",
    text: "Our service level agreement (SLA) covers the API. The SLA applies on weekdays.",
    check:
      "Look for API. The first sentence already defines SLA. Replace “the API” with “the application programming interface (API)” and check again. Press Esc to return to your selection.",
    samples: [],
  },
] as const;
export function comparisonTrial(slug: string) {
  const trial = trials.find((trial) => trial.slug === slug);
  return trial ? { text: undefined, caption: undefined, ...trial } : undefined;
}
