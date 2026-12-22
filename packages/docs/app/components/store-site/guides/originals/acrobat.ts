import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobat: OriginalGuide = {
  slug: "acrobat",
  name: "Adobe Acrobat",
  icon: "/store-preview/brands/acrobat.png",
  window: {
    src: "/store-preview/guides/acrobat/document-acrobat.webp",
    width: 2000,
    height: 1202,
    alt: "Two pages of NASA’s Earth at Night open in Acrobat Pro for Mac, with bookmarks on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/acrobat/document-acrobat.webp",
      alt: "Two pages about Naples at night from NASA’s Earth at Night in Acrobat Pro for Mac, with bookmarks on the right.",
      caption:
        "Acrobat Pro puts the page in the middle, with a short tool strip on the left and bookmarks on the right.",
    },
    {
      src: "/store-preview/guides/acrobat/cover-acrobat.webp",
      alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
      caption:
        "Acrobat Pro opens NASA’s 200-page book with its bookmarks ready to use.",
    },
    {
      src: "/store-preview/guides/acrobat/edit-acrobat.webp",
      alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
      caption:
        "Acrobat Pro draws a box around text you can change, including labels on top of a photo.",
    },
    {
      src: "/store-preview/guides/acrobat/organize-acrobat.webp",
      alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
      caption:
        "Acrobat Pro’s Organize pages lets you insert, replace, split, turn or delete pages.",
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
      body: "In our test, PdfCraft took a word off every page instead of just covering it. **But if the word sits on top of a photo, the whole photo goes too**, without a warning. Acrobat removed the same word and kept the photo, though it also took a little neighboring text on two other pages. Color scans are at risk in PdfCraft as well, because the page is one big picture. In both files the word was still in bookmark titles and in hidden picture descriptions. PdfCraft’s cleanup command didn’t clear those descriptions. That was with Acrobat’s own cleanup switched off. We ran it once more on the same 200-page book with the cleanup on, as it normally is. The word and every hidden copy we could find were gone, but so were all the bookmarks. We could no longer search or select text on 128 of the pages, and the file grew from 41 MB to 296 MB. Other files may come out differently. Don’t rely on PdfCraft for anything truly sensitive.",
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
        {
          label: "Acrobat, after redacting one word",
          src: "/store-preview/guides/acrobat/redaction-acrobat.webp",
          alt: "The same page after redaction in Acrobat Pro. The name is blacked out and the photo is still there",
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
