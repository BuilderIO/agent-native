import { clipSlide, photocraftBrightness, photocraftBrushClip } from "../clips";
import { photocraftCompositorPerformance } from "../photocraft-compositor-performance";
import { photoshopReports } from "../review-quotes";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photocraft: AppGuide = {
  id: "photocraft",
  name: "PhotoCraft",
  path: "/apps/reviews/photocraft/",
  title: "PhotoCraft review 2027: Can it replace Photoshop?",
  description:
    "PhotoCraft brings Photoshop’s layout, shortcuts and PSD workflow to a free early-alpha editor, without Photoshop plug-ins, Generative Fill or clean one-click cutouts.",
  intro:
    "PhotoCraft is a free editor for layered photos and graphics. It suits personal projects where you have time to check a PSD before sharing it.",
  verdict: {
    intro:
      "PhotoCraft is a free editor for retouching photos and combining pictures and text in layers. **It’s a good fit for personal projects** if you can work without Photoshop plug-ins and Generative Fill.",
    good: [
      "**A teammate can still edit simple text in Photoshop.** The city name we changed on a poster stayed editable when we sent the PSD back.",
      "**PhotoCraft is free and open source, with no account required.** Its makers offer Mac, Windows and Linux versions and say you can work offline.",
    ],
    bad: [
      "**Save often and keep the original.** People report crashes while editing, including when merging layers, and slowdowns in menus and adjustments.",
      "**Cutouts and big removals take handwork.** A small star disappeared cleanly, but removing a bus left a rough patch to repair with the Clone Stamp.",
      "**Quick curves can look jagged.** A small hard brush left corners where Photoshop drew a smooth line, though big soft brushes were fine.",
    ],
  },
  edition:
    "Tested December 2026 · PhotoCraft 0.24.6 (web and Mac) · Early alpha",
  performance: photocraftCompositorPerformance.summary,
  choice: "A free, open-source alternative to Photoshop",
  reason:
    "PhotoCraft keeps familiar Photoshop shortcuts and layer controls, but Photoshop plug-ins won’t run.",
  window: {
    src: "/store-preview/guides/photocraft/photocraft-color-off.webp",
    width: 2000,
    height: 1250,
    alt: "The Bug Nebula in PhotoCraft with the red adjustment hidden",
  },
  slides: [
    clipSlide(photocraftBrightness),
    {
      src: "/store-preview/guides/photocraft/photocraft-brush.webp",
      alt: "Loops with visible corners above a smooth wave in PhotoCraft",
    },
    {
      src: "/store-preview/guides/photocraft/photocraft-cutout.webp",
      alt: "An owl with much of its background still visible in PhotoCraft",
    },
    clipSlide(photocraftBrushClip),
  ],
  pairs: {
    windows: [
      {
        src: "/store-preview/guides/photocraft/window-photocraft.webp",
        width: 2000,
        height: 1208,
        alt: "A layered space poster open in PhotoCraft with the Layers panel visible",
      },
      {
        src: "/store-preview/guides/photocraft/window-photoshop.webp",
        width: 2000,
        height: 1208,
        alt: "The same layered space poster open in Photoshop",
      },
    ],
    slides: [
      {
        src: "/store-preview/guides/photocraft/photocraft-brush.webp",
        width: 2000,
        height: 1250,
        alt: "Loops with visible corners above a smooth wave in PhotoCraft",
      },
      {
        src: "/store-preview/guides/photocraft/photoshop-brush.webp",
        width: 2000,
        height: 1250,
        alt: "Smooth loops above a soft wave in Photoshop",
      },
    ],
  },
  compatibility: {
    heading: "Will your old PSDs look the same?",
    body: "**Text, Levels and Curves looked right in our small Mac samples.** Check masks, pattern fills, Hue/Saturation layers, clipping with blend modes, 32-bit files and artboards before switching.",
    evidence: {
      label: "See all 26 results",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    },
    samples: "psd",
  },
  headline: "How much Photoshop muscle memory carries over?",
  body: "**The brush and move shortcuts are the same as Photoshop’s, and each layer sits beside its mask.** You can start editing without relearning the basics.",
  result:
    "Get installs the web app, where we checked Photoshop templates. We used the Mac app for the poster, brushes, masks and cutouts.",
  snag: "We could reopen a project and paint on the same mask again. A mask we turned off still looked active until we reopened the project, though the export was right.",
  proof: "painting-on-a-saved-photocraft-mask",
  comparison: "Features",
  tradeoff:
    "Curves, masks and blend modes cover everyday color work. **Batch retouching is harder to move** because Photoshop plug-ins won’t load and actions can stop at an unsupported command.",
  takeaway:
    "**Try PhotoCraft for personal projects or as a second PSD editor.** It’s in early alpha, so save often, keep your originals and check the results before sharing.\n\n**Keep Photoshop for plug-ins, clean cutouts, Generative Fill or warped Smart Objects.** When we swapped a picture in a warped Smart Object, the new picture came out flat.",
  method: [
    [
      "On a yearly US plan, Photoshop costs $22.99 a month on its own or $19.99 a month with Lightroom. If PhotoCraft feels slow, check its graphics card and memory settings.",
    ],
    [
      "Photoshop is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We planned to use 20 templates, but only 19 qualified for the test. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop.",
    ],
    [
      "We also tried 26 small sample files. They don’t count toward a grade. We used scripts to open and save all 26 in the Mac app and reopen the copies in Photoshop. Of the 22 files we could compare, 17 passed. We left out three 32-bit files and an artboard we couldn’t compare at the same size. To pass, a file has to look right in PhotoCraft, then open in Photoshop from a saved copy with our edit in place and still look right. The edit was only an empty layer, so this doesn’t test changing a mask, text or a filter. ",
      {
        text: "All 26 results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
      },
    ],
    [
      "Get installs the web edition packaged by Agent-Native. We opened the Photoshop templates in the web edition, and the small sample files and posters in PhotoCraft’s Mac app. We developed one RAW photo in the web edition and ten with the Mac app’s command-line tool. For the color check, we switched off one Hue/Saturation layer in a layered Hubble photo in both Mac apps and compared the two pictures. The feature table links to our tests and to the makers’ documentation.",
    ],
    [
      "We used the Mac app for the brush strokes, cutouts, object removal and Smart Object swaps. We kept the default settings for cutouts, object removal and swaps. ",
      {
        text: "Steps and results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/cutouts-and-removal.md",
      },
    ],
    [
      "Cutouts, object removal, Smart Object swaps, brush strokes and Generative Fill don’t count toward the features grade. If you rely on them, weigh them yourself.",
    ],
    [
      "The crash and slowdown reports are on GitHub: ",
      {
        text: "merging layers on Windows",
        href: "https://github.com/storytold/photocraft/issues/24150",
      },
      ", ",
      {
        text: "clicking one of two selected text fields",
        href: "https://github.com/storytold/photocraft/issues/24025",
      },
      " and ",
      {
        text: "slow menus and level adjustments in version 0.24.6",
        href: "https://github.com/storytold/photocraft/issues/24688",
      },
      ". We haven’t reproduced them ourselves.",
    ],
    [
      "We count months with a dated release over the past 12 full months, starting with the first full month the app was available. PhotoCraft has had only one so far, November 2026. An app with fewer than six also needs two public updates after its first release, at least two weeks apart. ",
      {
        text: "PhotoCraft releases",
        href: "https://github.com/storytold/photocraft/releases",
      },
    ],
    ["PhotoCraft’s Compatibility grade covers 19 published templates."],
    [
      "Pictures: A hard brush left corners in the loops we drew quickly; with a soft brush the stroke looked smooth. One click left much of the background around the owl; drawing a box helped, but we still had to clean up the edges. Photoshop kept the loops smooth even when we drew quickly with a small hard brush.",
    ],
    [
      "Photoshop picture: The title is an image in this file, so changing the wording means replacing the lettering.",
    ],
  ],
  credits: [
    { text: "The hue and brightness clips show PhotoCraft’s web edition." },
  ],
  activity:
    "The activity chart includes automated code changes. **It doesn’t tell you how many new features shipped.**",
  original: "photoshop",
  reports: [photoshopReports],
  stories: [
    {
      kind: "story",
      id: "brush-strokes",
      heading: "Are the brush strokes smooth?",
      blocks: [
        {
          text: [
            "**Big soft brushes gave us smooth strokes, but quick curves with a small hard brush came out angular.** If you ink or letter by hand, try your pen first because we only used a mouse.",
          ],
        },
        {
          images: [
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/photoshop-brush.webp",
              alt: "A smooth stroke with three loops above a soft wave in Photoshop",
              width: 2000,
              height: 1250,
            },
            {
              label: "PhotoCraft",
              src: "/store-preview/guides/photocraft/photocraft-brush.webp",
              alt: "The same loops with visible corners above an equally soft wave in PhotoCraft",
              width: 2000,
              height: 1250,
            },
            {
              label: "PhotoCraft",
              detail: "up close",
              src: "/store-preview/guides/photocraft/photocraft-brush-close.webp",
              alt: "A close view of the PhotoCraft loops, made of short straight segments",
              width: 1280,
              height: 800,
            },
          ],
        },
      ],
      credit: [
        "A mouse or pen that sends more positions may draw smoother curves.",
      ],
    },
    {
      kind: "story",
      id: "cutouts",
      heading: "How clean are the cutouts?",
      blocks: [
        {
          text: [
            "**Expect to paint around hair, fur and feathers by hand.** Photoshop kept the wispy feathers in one click, while PhotoCraft left much of the background attached.",
          ],
        },
        {
          text: [
            "Drawing a box around the owl helped, but it trimmed the feathers along the face and left patches behind the head and between the ears. On a recent Mac, try ",
            {
              text: "Compositor",
              href: "/apps/reviews/compositor/#cutouts",
            },
            ", a free editor that removed nearly all the background behind the same owl.",
          ],
        },
        {
          images: [
            {
              label: "Photoshop",
              detail: "one click",
              src: "/store-preview/guides/photocraft/photoshop-cutout.webp",
              alt: "An owl cut out cleanly in Photoshop, with its layer mask showing in the Properties panel",
              width: 2000,
              height: 1250,
            },
            {
              label: "PhotoCraft",
              detail: "one click",
              src: "/store-preview/guides/photocraft/photocraft-cutout.webp",
              alt: "The same owl in PhotoCraft after one click, with most of the background still attached",
              width: 2000,
              height: 1250,
            },
            {
              label: "PhotoCraft",
              detail: "with a box",
              src: "/store-preview/guides/photocraft/photocraft-cutout-box.webp",
              alt: "The owl in PhotoCraft after drawing a box around it, with background left behind the head and between the ears",
              width: 2000,
              height: 1250,
            },
          ],
        },
      ],
      credit: [...creditParts([works.owl])],
    },
    {
      kind: "story",
      id: "removing-objects",
      heading: "Can it remove an object from a photo?",
      blocks: [
        {
          text: [
            "**Small spots are easy, but larger objects can leave a visible outline.** Photoshop filled the gap with convincing ground while PhotoCraft repeated the same texture.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/photocraft/photocraft-remove-before.webp",
              alt: "An abandoned bus in the desert, outlined with the Lasso in PhotoCraft",
              width: 2000,
              height: 1250,
            },
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/photoshop-remove-after.webp",
              alt: "The bus replaced with desert ground in Photoshop",
              width: 2000,
              height: 1250,
            },
            {
              label: "PhotoCraft",
              src: "/store-preview/guides/photocraft/photocraft-remove-after.webp",
              alt: "The bus covered with rough, repeated rock in PhotoCraft",
              width: 2000,
              height: 1250,
            },
          ],
        },
        {
          text: [
            "A small spot on a plain background is much easier. In both Mac apps, a bright star against a soft nebula disappears cleanly.",
          ],
        },
        {
          wide: true,
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/photocraft/star-photo.webp",
              alt: "A bright star against a soft nebula",
              width: 900,
              height: 600,
            },
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/star-photoshop.webp",
              alt: "The star removed in Photoshop",
              width: 900,
              height: 600,
            },
            {
              label: "PhotoCraft",
              src: "/store-preview/guides/photocraft/star-photocraft.webp",
              alt: "The star removed in PhotoCraft",
              width: 900,
              height: 600,
            },
          ],
        },
        {
          text: [
            "PhotoCraft has no Generative Fill of its own, so you can’t type a prompt to add an object or extend a scene. The ",
            {
              text: "request for it",
              href: "https://github.com/storytold/photocraft/issues/41",
            },
            " was still open in December 2026. ",
            {
              text: "OpenFill",
              href: "https://github.com/beckettharriman/openfill",
            },
            ", a free add-on in beta, says it can do both on a recent graphics card or an Apple silicon Mac. We haven’t tried it, and its guide only lists PhotoCraft versions up to 0.23.",
          ],
        },
      ],
      credit: [...creditParts([works.omegaNebula])],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Will a color adjustment look the same in Photoshop?",
      body: "**Check adjustment layers before handing a PSD back.** In the Mac apps, one Hue/Saturation adjustment looked nearly identical, but another file showed a visible color difference.",
      images: [
        {
          label: "Original",
          src: "/store-preview/guides/photocraft/photocraft-color-on.webp",
          alt: "The Bug Nebula with gold clouds in PhotoCraft, before switching off the Hue/Saturation layer",
          width: 2000,
          height: 1250,
        },
        {
          label: "Photoshop",
          src: "/store-preview/guides/photocraft/photoshop-color-off.webp",
          alt: "The Bug Nebula in turquoise in Photoshop, with one Hue/Saturation layer switched off",
          width: 2000,
          height: 1250,
        },
        {
          label: "PhotoCraft",
          src: "/store-preview/guides/photocraft/photocraft-color-off.webp",
          alt: "The same turquoise nebula in PhotoCraft, with the same layer switched off",
          width: 2000,
          height: 1250,
        },
      ],
      credit: [
        ...creditParts([works.bugNebulaFiles]),
        " · ",
        {
          text: "See both color tests",
          href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#color-adjustments",
        },
      ],
      clip: {
        src: "/store-preview/guides/photocraft/photocraft-hue-clip.mp4?v=6af4c685a1",
        poster:
          "/store-preview/guides/photocraft/photocraft-hue-clip.webp?v=cbf3c61189",
        width: 1280,
        height: 800,
        alt: "Snapdragon flowers and leaves in a photo editor; rotating hue by -90 turns orange and yellow flowers violet and pink and browns the green leaves, then returns to the original colors.",
      },
    },
    "template-test": {
      heading: "Could a teammate pick up the PSD in Photoshop?",
      result:
        "**Yes for simple text.** The word we changed on a poster stayed editable in Photoshop with the same font, size and letter spacing, though it sat a little farther left.",
      advice:
        "A shift that’s hard to see on a poster can stand out on a business card. Editing the type in Photoshop settled it into place, so proof the final layout in the app you’ll print from.",
      evidence: {
        label: "See the typography comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
