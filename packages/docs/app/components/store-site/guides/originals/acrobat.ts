import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobat: OriginalGuide = {
  slug: "acrobat",
  name: "Adobe Acrobat",
  icon: "/store-preview/brands/acrobat.png",
  window: {
    src: "/store-preview/guides/acrobat/document-acrobat.webp",
    width: 2000,
    height: 1538,
    alt: "A sample survey report open in Acrobat Pro for Mac",
  },
  slides: [
    {
      src: "/store-preview/guides/acrobat/document-acrobat.webp",
      alt: "A sample survey report open in Acrobat Pro for Mac.",
      caption:
        "Acrobat Pro puts the page in the middle, with a short tool strip and an AI Assistant button.",
    },
  ],
  plans:
    "Acrobat Pro is **$19.99 a month in the US** on a yearly plan, billed monthly. Standard is $14.99, and Studio, which adds the AI Assistant to Pro, is $24.99. Cancel after the first 14 days and you can owe up to half of what’s left of the year. Prices checked in December 2026. Acrobat Reader is free for reading, commenting and filling in many forms.",
  choices: [
    [
      "Preview",
      "https://support.apple.com/guide/preview/welcome/mac",
      "for signing, marking up and combining PDFs on a Mac you already own",
    ],
    [
      "Stirling PDF",
      "https://github.com/Stirling-Tools/Stirling-PDF",
      "for running PDF tools on your own server",
    ],
  ],
  guideLink: "Compare Acrobat alternatives",
  studies: [
    {
      kind: "images",
      id: "redacting-a-page-with-a-photo",
      heading: "What disappears when you redact a page?",
      body: "In our test, a word redacted in PdfCraft was gone from the page and from the file. **But if it sits on top of a photo, the whole photo goes too**, without a warning. Acrobat removed the same word and kept the photo, though it also took a little neighboring text on two other pages. Color scans are at risk in PdfCraft as well, because the page is one big picture. People have also reported leftovers in unusual files, so don’t rely on PdfCraft for anything truly sensitive.",
      images: [
        {
          label: "Original page",
          src: "/store-preview/guides/acrobat/redaction-original.webp",
          alt: "A page about Mount Etna with a night photo of lava and city lights",
        },
        {
          label: "PdfCraft, after redacting one word",
          src: "/store-preview/guides/acrobat/redaction-pdfcraft.webp",
          alt: "The same page after redaction in PdfCraft. The name is blacked out and the photo is missing",
        },
      ],
      credit: [
        {
          text: "“Earth at Night”, NASA",
          href: "https://www.nasa.gov/ebooks/earth-at-night/",
        },
        " · ",
        {
          text: "PdfCraft’s open issue about pictures",
          href: "https://github.com/storytold/pdfcraft/issues/283",
        },
      ],
    },
  ],
};
