import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const svgedit: AppGuide = {
  id: "svgedit",
  name: "SVG-Edit",
  path: "/apps/reviews/svgedit/",
  title: "SVG-Edit review: A quick, free fix for SVG files in 2027",
  description:
    "SVG-Edit suits small fixes to an icon or logo, such as a color, a curve or a typo. Use VectorCraft or Illustrator for new artwork, .ai files and print.",
  edition: "Tested December 2026 · SVG-Edit 7.5.0",
  choice: "A small, free SVG editor that runs in your browser",
  reason:
    "SVG-Edit is all you need to put a wrong color right. Open it in your browser, fix the icon and save. There's nothing to install and no account to make.",
  window: {
    src: "/store-preview/guides/illustrator/denali-map-window-svgedit.webp",
    width: 2200,
    height: 1375,
    alt: "A map of the Denali visitor area open in SVG-Edit, with a short column of tools on the left and colors along the bottom",
  },
  slides: [
    {
      src: "/store-preview/guides/illustrator/icon-svgedit.webp",
      alt: "A campground icon in SVG-Edit with its three tents in different greens",
      caption: "Click a tent in SVG-Edit, then a color along the bottom.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Icon: U.S. National Park Service",
        href: "https://github.com/nationalparkservice/symbol-library",
      },
    },
    {
      src: "/store-preview/guides/illustrator/code-svgedit.webp",
      alt: "The code of the campground icon open in SVG-Edit",
      caption:
        "SVG-Edit also shows the code behind the icon, and you can type changes into it.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Icon: U.S. National Park Service",
        href: "https://github.com/nationalparkservice/symbol-library",
      },
    },
    {
      src: "/store-preview/guides/illustrator/denali-map-window-svgedit.webp",
      alt: "A map of the Denali visitor area open in SVG-Edit",
      caption:
        "SVG-Edit can't open the Illustrator original, so this is an SVG copy that VectorCraft made.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/text-svgedit.webp",
      alt: "The Denali Visitor Center label selected in SVG-Edit",
      caption:
        "Once a label is ungrouped in SVG-Edit, you can click it and change its size at the top or its color at the bottom.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/layers-svgedit.webp",
      alt: "SVG-Edit's Layers panel open beside the Denali map",
      caption:
        "SVG-Edit's Layers panel opens on the right. The map's 24 layers arrived as one.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
  ],
  verdict: {
    intro:
      "SVG-Edit is a free editor that runs in your browser and changes SVG files, the kind often used for icons and logos on websites. **It’s made for small repairs**: a wrong color, a wobbly curve, a typo. You’ll learn it quickly, but you’ll also reach the end of it quickly.",
    good: [
      "**Recoloring an icon is two clicks.** We opened a National Park Service campground icon, clicked one of its tents and picked a different green from the strip along the bottom. Use Open for this. One person found that a drawing they brought in with Import couldn’t be recolored.",
      "**You can correct a word where it sits.** If the lettering is still text, double-click it and type. On our park map the labels came in groups, so we had to choose Ungroup before we could get at one.",
      "**The code is one button away.** Press SVG at the top, change a number or a color, choose Apply Changes and look at the result. If a developer has given you an exact brand color, you can paste it straight in.",
    ],
    bad: [
      "**It’s the wrong place to start a logo.** You can’t cut one shape out of another, turn a picture into shapes or keep several artboards in a file. Its PDFs hold a flat picture of the drawing too, so print work belongs in Illustrator or VectorCraft.",
      "**Illustrator files need a detour, and big ones suffer.** You have to export an SVG first, because SVG-Edit can’t open .ai. When we opened a park map as an SVG made by VectorCraft, its 24 layers had become one. You couldn’t hide the trails or lock the rivers.",
      "**Nobody knows who’ll look after it next.** The maintainer said in December 2026 that they’re stepping down and would like someone to take over. That doesn’t matter much for a quick fix. It does if you’re building it into your own website or business.",
    ],
  },
  headline: "How does SVG-Edit feel next to Illustrator?",
  body: "Small, plain and quick to learn. SVG-Edit has one column of tools, a strip of colors and settings that change with whatever you click. **To recolor an icon, click a shape and pick a color from the strip.** Its look is dated, and a few buttons only make sense after you've tried them.",
  result:
    "SVG-Edit opened a National Park Service icon and a detailed park map. Click any part of the icon and you can change it. The map's labels come in groups, so choose Ungroup first.",
  snag: "Large drawings are harder. SVG-Edit showed all 24 layers of the map as one, and its lettering switched to another font.",
  comparison: "Features",
  tradeoff:
    "SVG-Edit covers shapes, curves, text, layers and gradients. It can't cut one shape out of another, trace a picture or work on several artboards. For a new logo, use VectorCraft or Illustrator.",
  compatibility: {
    heading: "Can SVG-Edit open an Illustrator file?",
    body: "Not an .ai file. Export an SVG from Illustrator first. **If the font matters, convert the text into shapes before you export**, because SVG-Edit uses whatever fonts it can find. Going back is easier, because Illustrator opens SVG files. For print, start somewhere else, since SVG-Edit's PDF is only a picture of your drawing.",
    evidence: {
      label: "The code SVG-Edit uses to open files",
      href: "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
    },
  },
  takeaway:
    "**Use SVG-Edit for the odd repair: a color, a curve, a word in an icon.** Its maintainer is stepping down and looking for someone to take over, so don't build a business on it. Pick VectorCraft for new artwork you'll keep working on, and stay with Illustrator for client files and print.",
  feedback:
    "Opinions of SVG-Edit run from 2010 to 2024, and most are about older versions. People call it handy for the occasional drawing. Some find it awkward to use, and one missed tools for combining shapes.",
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "recolor-icon",
      heading: "Can SVG-Edit recolor an icon?",
      body: "Yes, and it's the best reason to use it. Click a part, then click a color along the bottom. **Use Open for your file, not Import.** One person found that imported drawings couldn't be recolored.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/icon-svgedit.webp",
          alt: "A campground icon in SVG-Edit with one tent selected and the colors along the bottom",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Icon: ",
        {
          text: "U.S. National Park Service",
          href: "https://github.com/nationalparkservice/symbol-library",
        },
      ],
    },
    {
      kind: "images",
      id: "edit-code",
      heading: "Can you edit the SVG code in SVG-Edit?",
      body: "Yes. Press the SVG button at the top, change the code and choose Apply Changes. **The drawing on the page changes to match**, so it's handy for an exact brand color or size.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/code-svgedit.webp",
          alt: "The code window in SVG-Edit with Apply Changes and Cancel buttons",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Icon: ",
        {
          text: "U.S. National Park Service",
          href: "https://github.com/nationalparkservice/symbol-library",
        },
      ],
    },
    {
      kind: "images",
      id: "change-label",
      heading: "Can SVG-Edit fix a typo?",
      body: "Yes, if the words are still text. Double-click them and type. If a whole group gets selected instead, as on this map, choose Ungroup first. **Check the lettering afterwards.** If the original font isn't on your computer, SVG-Edit shows another one.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/text-svgedit.webp",
          alt: "The words Denali Visitor Center selected in SVG-Edit, with font and size controls above",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
    {
      kind: "images",
      id: "big-drawing",
      heading: "Can SVG-Edit handle a big drawing?",
      body: "It can open one, but it's awkward to work on. SVG-Edit only recognizes its own kind of layer, so this map arrived as one. You can't hide the trails or lock the rivers. **VectorCraft opened the Illustrator original with all 24 layers.** The SVG shown here was saved from VectorCraft.",
      images: [
        {
          label: "SVG-Edit",
          src: "/store-preview/guides/illustrator/layers-svgedit.webp",
          alt: "SVG-Edit showing the Denali map as a single layer",
          width: 2200,
          height: 1375,
        },
        {
          label: "VectorCraft",
          src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
          alt: "VectorCraft showing the same map with 24 named layers",
          width: 2200,
          height: 1375,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      ],
    },
  ],
  questions: [
    [
      "Will my text look the same in SVG-Edit?",
      "It depends on the font. If it isn’t there, you’ll see another one, which is what happened to our map. For a logo, turn the letters into outlines in Illustrator before you save the SVG. You won’t be able to retype them, so keep a copy with live text.",
      "Adobe on outlining text",
      "https://helpx.adobe.com/illustrator/desktop/design-with-text/edit-format-text/convert-type-to-outlines-and-set-anti-aliasing.html",
    ],
    [
      "Can SVG-Edit make a PDF for a printer?",
      "No, not one a printer will want. Its PDF holds a flat picture of your drawing, so edges can go soft when it’s enlarged. Send the SVG, or make the PDF in VectorCraft or Illustrator.",
      "SVG-Edit’s PDF code",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
    ],
    [
      "Is SVG-Edit good enough to design a logo?",
      "No, not from scratch. You can’t cut one shape out of another, and most logos need that sooner or later. It’s better for fixing a logo you already have. VectorCraft is free too and has the tools.",
      "SVG-Edit’s list of tools",
      "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
    ],
  ],
};
