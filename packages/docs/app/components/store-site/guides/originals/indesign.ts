import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesign: OriginalGuide = {
  slug: "indesign",
  name: "Adobe InDesign",
  icon: "/store-preview/brands/indesign.png",
  window: {
    src: "/store-preview/guides/indesign/pages-indesign.webp",
    width: 2200,
    height: 1375,
    alt: "InDesign's Pages panel beside a spread from the booklet",
  },
  slides: [
    {
      src: "/store-preview/guides/indesign/pages-indesign.webp",
      alt: "InDesign's Pages panel beside a spread from the booklet",
      caption:
        "Two facing pages of a 28-page booklet in InDesign. **The Pages panel on the right takes you to any spread.**",
      credit: {
        text: "Booklet: Connected Interaction Kit, TU Delft",
        href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
      },
    },
    {
      src: "/store-preview/guides/indesign/text-indesign.webp",
      alt: "A paragraph selected in InDesign with its paragraph styles open",
      caption:
        "Select a paragraph in InDesign and **its style, font and spacing appear on the right**.",
      credit: {
        text: "Booklet: Connected Interaction Kit, TU Delft",
        href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
      },
    },
    {
      src: "/store-preview/guides/indesign/export-indesign.webp",
      alt: "InDesign's Export Adobe PDF window over the booklet",
      caption:
        "InDesign gives you **fine control over the PDF you hand over**, from picture quality to crop marks.",
      credit: {
        text: "Booklet: Connected Interaction Kit, TU Delft",
        href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
      },
    },
  ],
  plans:
    "InDesign costs $22.99 a month on a yearly plan in the US, with a 7-day free trial. Checked December 2026.",
  choices: [
    [
      "Scribus",
      "https://www.scribus.net/",
      "for a long-established free layout program with its own way of working",
    ],
  ],
  guideLink: "Compare the free InDesign alternative",
  studies: [
    {
      kind: "images",
      id: "booklet-page",
      heading: "The same InDesign page, opened in DesignCraft",
      body: "Most of the text came through in DesignCraft. **The labels inside the text pushed the lines apart, so the last line fell off the page.** The rule under the heading is missing too. We made the DesignCraft copy with its command-line tool.",
      images: [
        {
          label: "Adobe InDesign",
          src: "/store-preview/guides/indesign/component-page-original.webp",
          alt: "A component list from the Connected Interaction Kit booklet in InDesign's own PDF",
          width: 1250,
          height: 2000,
        },
        {
          label: "DesignCraft",
          src: "/store-preview/guides/indesign/component-page-designcraft.webp",
          alt: "The same page exported from DesignCraft, with wider gaps between lines",
          width: 1250,
          height: 2000,
        },
        {
          label: "What changed",
          src: "/store-preview/guides/indesign/component-page-difference.webp",
          alt: "The differences between the two pages marked in red",
          width: 1250,
          height: 2000,
        },
      ],
      credit: [
        "Booklet: ",
        {
          text: "Connected Interaction Kit, TU Delft",
          href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
        },
        ". Design by Adriaan Bernstein, Frederik Ueberschär and Yeun Kim.",
      ],
    },
  ],
};
