import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photocraft: AppGuide = {
  id: "photocraft",
  name: "PhotoCraft",
  path: "/apps/reviews/photocraft/",
  title: "PhotoCraft review: Can it replace Photoshop?",
  description:
    "Open PhotoCraft and you might reach for your favorite Photoshop shortcut without thinking. How long does that feeling last? We put both editors to work on everything from landscape photos to a layered travel poster.",
  edition: "Tested December 2026 · PhotoCraft 0.24.6 for Mac · Early alpha",
  launch:
    "PhotoCraft reached the Open dialog in about a second. Photoshop took about four seconds, including the time to dismiss a low scratch space warning every time. We’d retest with more free space before calling that gap typical.",
  speed:
    "Both editors took about four tenths of a second to show the image. After the last click on Save, Photoshop wrote the PNG in roughly half the time. All six exports matched the original pixels.",
  choice: "A free, open-source alternative to Photoshop",
  reason:
    "PhotoCraft will feel familiar if you spend your day in Photoshop. Its tools, keyboard shortcuts and layer controls cover much of the same ground. Photoshop plug-ins are the biggest exception.",
  window: {
    src: "/store-preview/samples/lake-photocraft.webp",
    width: 1560,
    height: 1020,
    alt: "An alpine lake photo open in PhotoCraft with the Layers panel visible",
  },
  slides: [
    {
      src: "/store-preview/samples/curves-photocraft.webp",
      alt: "A sunset in PhotoCraft with the Curves adjustment expanded",
      caption:
        "The Curves adjustment sits just above the layers, so you can see which part of the picture you’re changing.",
    },
    {
      src: "/store-preview/samples/riviera-editor.webp",
      alt: "Riviera poster with five layers visible in PhotoCraft",
      caption:
        "The title, coastline, sun and sky sit on separate layers. Select the sun to move it without disturbing the lettering.",
    },
  ],
  compatibility: {
    heading: "PSD compatibility",
    body: "PhotoCraft opened 26 sample PSDs. Of 22 comparable exports, 12 matched Photoshop exactly and five had only small color differences. Three 32-bit images and a different artboard crop were excluded.",
    evidence: {
      label: "See all 26 results",
      href: "/store-preview/samples/psd/results.csv",
    },
    samples: "psd",
  },
  headline: "How much Photoshop muscle memory carries over?",
  body: "Enough that you can get straight to work. The toolbar runs down the left, the layer stack sits on the right, and the **familiar shortcuts for the brush and move tools** carry over. The difference is in the smaller movements. PhotoCraft puts **Curves right above the layers**. On a laptop that saves a little space, though it leaves less room to see a long stack of adjustments.",
  result:
    "Masks stay editable in a saved PhotoCraft project. If you cut away too much hair today, you can bring it back tomorrow without starting over.",
  snag: "The one snag was the preview. Sometimes a hidden mask still appeared to be cutting out part of the picture. The export was correct and reopening the project refreshed the canvas.",
  proof: "painting-on-a-saved-photocraft-mask",
  comparison: "Features",
  tradeoff:
    "Curves, masks and blend modes cover most everyday color work. **Automation is where the switch gets harder.** Photoshop plug-ins won’t load, and an action can stop partway through if it calls a command PhotoCraft doesn’t support.",
  takeaway:
    "We’d switch to **PhotoCraft for everyday photo editing**, especially if the finished image is what you deliver. We’d keep Photoshop for a studio that relies on shared templates, custom actions or plug-ins. A free editor gets expensive quickly if you have to rebuild the same effect on every job.",
  feedback:
    "The sentiment grade uses 77 Reddit reports, most from one community. We also read 28 Hacker News reports. That sample falls below our minimum of 40 per source.",
  original: "photoshop",
  performance:
    "Opening the large PSD took about four tenths of a second in either editor. Photoshop wrote the PNG in about half the time. PhotoCraft saved the layered PSD a little faster, and Gaussian blur was too close to call.",
  studies: {
    "color-adjustments": {
      heading: "Color adjustments",
      body: "Changing a single Hue/Saturation layer turns the gold clouds in this Hubble photograph turquoise. Both editors preserved all 12 layers. The two edits of the Bug Nebula differed by at most one shade per color channel. On a second photograph, the Omega Nebula, the gap reached six shades. Both were hard to spot by eye.",
      images: [
        {
          label: "Original",
          src: "/store-preview/samples/psd/ngc-original.webp",
          alt: "Gold and olive clouds around the bright core of the Bug Nebula",
        },
        {
          label: "Photoshop",
          src: "/store-preview/samples/psd/ngc-photoshop.webp",
          alt: "The golden clouds shift to turquoise in Photoshop",
        },
        {
          label: "PhotoCraft",
          src: "/store-preview/samples/psd/ngc-photocraft.webp",
          alt: "The same turquoise shift in PhotoCraft",
        },
      ],
      credit: [
        {
          text: "Bug Nebula",
          href: "https://esahubble.org/projects/fits_liberator/ngc6302data/",
        },
        " · ",
        {
          text: "ESA",
          href: "https://www.esa.int/",
        },
        "/",
        {
          text: "NASA",
          href: "https://www.nasa.gov/",
        },
        " and Albert Zijlstra · ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        " · Cropped, with one color adjustment hidden in both edits. ",
        {
          text: "See both color tests",
          href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#color-adjustments",
        },
      ],
    },
    "template-test": {
      heading: "Could a teammate pick up the PSD in Photoshop?",
      result:
        "Yes. The city name on this poster stayed editable in Photoshop, with its font, size and letter spacing intact. Look closely at the Y in Lyon. PhotoCraft set the word about three pixels farther left than Photoshop did.",
      advice:
        "That small shift matters more on a business card than on a travel poster. Once Photoshop refreshed the type, the two versions matched pixel for pixel. For a print job, proof the final layout in the app that will produce it.",
      evidence: {
        label: "See the typography comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
      more: {
        heading: "Layers and Smart Objects",
        body: "A Smart Object lets a designer reuse the same artwork at different sizes without losing the original. In a 271-layer illustration, all 14 placements still pointed to the right artwork when we took the PSD back to Photoshop. The groups and vector masks survived too. That’s encouraging if you’re revising a layout around a photo someone else will replace later.",
        label: "See the layer comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#opening-photocrafts-revision-in-photoshop",
      },
    },
  },
};
