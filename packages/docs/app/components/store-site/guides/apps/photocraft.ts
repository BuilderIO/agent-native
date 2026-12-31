import { photocraftBrushStrokes, photocraftRemovingObjects } from "../clips";
import { photocraftCompositorPerformance } from "../photocraft-compositor-performance";
import { posterWindows } from "../photocraft-poster";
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
    "PhotoCraft lets you edit layered Photoshop files for free with familiar tools and shortcuts. It’s still in alpha, so work on a copy.",
  verdict: {
    intro:
      "**PhotoCraft** is a good fit for personal photo edits. Keep Photoshop if you rely on its plug-ins or need a client’s PSD to look exactly right.",
    good: [
      "**A teammate can still edit simple text in Photoshop.** A headline can keep its font and spacing even if its position shifts.",
      "**PhotoCraft is free and open source, with no account required.** You can work offline on Mac, Windows and Linux.",
    ],
    bad: [
      "**Brush size and hardness did nothing in the version you install here.** A quick curve still looked smooth. In the Mac app, a small hard brush left corners in tight loops.",
      "**Users report crashes while editing**, including when merging layers. Some also report slow menus and adjustments.",
      "**Cutouts and big removals take handwork.** A small star disappeared cleanly, but removing a bus left a rough patch to repair with the Clone Stamp.",
    ],
  },
  edition: "Reviewed December 2026 · Early alpha",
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
    {
      src: "/store-preview/guides/photocraft/photocraft-blend-clip.webp?v=74cbb22b28",
      width: 1280,
      height: 800,
      alt: "A mountain photo open in PhotoCraft’s Layers panel.",
    },
  ],
  pairs: {
    windows: posterWindows,
    slides: [
      {
        src: "/store-preview/guides/photocraft/photocraft-cutout.webp",
        width: 2000,
        height: 1250,
        alt: "PhotoCraft kept much of the background around the owl after one click",
        credit: works.owl,
      },
      {
        src: "/store-preview/guides/photocraft/photoshop-cutout.webp",
        width: 2000,
        height: 1250,
        alt: "Photoshop removed the background around the owl in one click",
        credit: works.owl,
      },
    ],
  },
  compatibility: {
    heading: "Will my PSD look the same in PhotoCraft?",
    body: "**Check textures, shadows and highlights before you make changes.** Some looked flatter in PhotoCraft, even though they looked right again when we reopened the saved file in Photoshop.\n\n**If you’re sending the file back, check the text too.** A headline can stay editable but move out of place.",
    warning: "Very large PSDs may not open in the web app.",
    sampleDetails:
      "**Text, Levels and Curves looked right in our small Mac samples.** Masks, patterns, Hue/Saturation and clipping with blend modes showed differences.\n\n**A large PSD can exceed the web app’s memory limit.** PhotoCraft’s 0.24.6 web release opened our 604 MB file but refused our 708 MB file. It estimated that the pixels alone needed 2.84 GB of memory, above its 2.15 GB limit. On December 30, 2026, release 0.25.0 opened the larger file, and so did the version our Store installs, 0.24.6 with our changes for large files.",
    evidence: {
      label: "See all 26 results",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    },
    samples: "psd",
  },
  headline: "How much Photoshop muscle memory carries over?",
  body: "**The brush and move shortcuts are the same as Photoshop’s, and each layer sits beside its mask.** You can start editing without relearning the basics.",
  result:
    "In the version you install here, the mask and the Curves adjustment layer stayed editable after we saved and reopened the PSD.",
  snag: "**Reopen the project if a disabled mask still looks active.** That cleared the problem for us on the Mac, and the export was correct.",
  proof: "painting-on-a-saved-photocraft-mask",
  comparison: "Features",
  tradeoff:
    "**An unsupported command can stop a Photoshop action.** PhotoCraft covers everyday color work with Curves, masks and blend modes, but Photoshop plug-ins won’t load.",
  takeaway:
    "**PhotoCraft works well as a second PSD editor for personal projects.** It’s in early alpha, and users report crashes while editing.\n\n**Keep Photoshop for plug-ins, clean cutouts, Generative Fill or warped Smart Objects.** Our replacement picture lost the warp and came out flat.",
  method: [
    [
      "On a yearly US plan, Photoshop costs $22.99 a month on its own or $19.99 a month with Lightroom.",
    ],
    [
      "Photoshop is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "In a separate check in Chrome on a Mac, we tried to open two layered PSDs with Command-O in PhotoCraft web 0.24.6. The 8,192 × 6,144 file opened after a memory warning. The app refused the 10,240 × 7,680 file. Neither result counts toward the compatibility grade. On December 30, 2026, the 0.25.0 web release opened that larger file, which has two layers, and so did the version our Store installs, 0.24.6 with our changes for large files.\n\nWe used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We planned to use 20 templates, but only 19 qualified for the test. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop.",
    ],
    [
      "We also tried 26 small sample files. They don’t count toward a grade. We used scripts to open and save all 26 in the Mac app and reopen the copies in Photoshop. Of the 22 files we could compare, 17 passed. We left out three 32-bit files and an artboard we couldn’t compare at the same size. To pass, a file has to look right in PhotoCraft, then open in Photoshop from a saved copy with our edit in place and still look right. The edit was only an empty layer, so this doesn’t test changing a mask, text or a filter. ",
      {
        text: "All 26 results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
      },
    ],
    [
      "Get installs the web edition packaged by Agent-Native. We opened the Photoshop templates in the web edition, and the small sample files and posters in PhotoCraft’s Mac app. We developed one RAW photo in the web edition and ten with the Mac app’s command-line tool. We opened huesaturation_rgb.psd in PhotoCraft 0.24.6 installed through Get in Agent-Native Desktop 0.2.2425 and exported it without changing layer visibility. We compared the same area with the composite Photoshop saved in the PSD. The feature table links to our tests and to the makers’ documentation.",
    ],
    [
      "We compared brush strokes with Photoshop using PhotoCraft’s Mac app. We also drew a quick curve in the web edition, where the size and hardness controls didn’t change the stroke. We used the Mac app for cutouts, object removal and Smart Object swaps. We kept the default settings for cutouts, object removal and swaps. ",
      {
        text: "Steps and results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/cutouts-and-removal.md",
      },
    ],
    [
      "The features grade counts whether cutouts, object removal, Generative Fill and brushes work fully or only partly. Smart Object swaps don’t count. If you rely on them, weigh them yourself.",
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
    ["PhotoCraft’s Compatibility grade covers 19 published templates."],
    [
      "In PhotoCraft for Mac, one click left much of the background around the owl. Drawing a box helped, but we still had to clean up the edges.",
    ],
    [
      "Photoshop picture: The title is an image in this file, so changing the wording means replacing the lettering.",
    ],
  ],
  activity: "**It doesn’t tell you how many new features shipped.**",
  original: "photoshop",
  reports: [photoshopReports],
  stories: [
    {
      kind: "story",
      id: "brush-strokes",
      heading: "How smooth are curves drawn with a mouse?",
      blocks: [
        {
          text: [
            "**In PhotoCraft for Mac, a big soft brush gave us smooth curves.** With a small hard brush, tight loops drawn quickly with a mouse came out angular. Photoshop kept those loops smooth.",
          ],
        },
        {
          text: [
            "In the version you install here, a fast mouse stroke looked smooth, but **changing the brush size or hardness didn’t change the line**.",
          ],
        },
      ],
      clip: photocraftBrushStrokes,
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
          text: [
            "In PhotoCraft’s web edition, Object Selection kept the owl’s eye and beak but missed both ear tufts and the body. Applying a layer mask hides everything outside that selection.",
          ],
        },
        {
          images: [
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
        {
          text: [
            {
              text: "Check fringes",
              href: "/apps/mods/photocraft-check-fringes/",
            },
            " flags light or dark halos along a mask so you can see where to brush. It leaves the pixels unchanged.",
          ],
        },
      ],
      credit: [...creditParts([works.owl])],
    },
    {
      kind: "story",
      id: "removing-objects",
      heading:
        "How well does PhotoCraft fill the gap after removing an object?",
      blocks: [
        {
          text: [
            "**Small spots are easy, but larger objects can leave a visible outline.** Photoshop filled the gap with convincing ground while PhotoCraft repeated the same texture.",
          ],
        },
        {
          singleRow: true,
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
          singleRow: true,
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
            "**PhotoCraft has no Generative Fill of its own**, so you can’t type a prompt to add an object or extend a scene. The ",
            {
              text: "request for it",
              href: "https://github.com/storytold/photocraft/issues/41",
            },
            " was still open in December 2026.",
          ],
        },
        {
          text: [
            {
              text: "OpenFill",
              href: "https://github.com/beckettharriman/openfill",
            },
            ", a free add-on in beta, says it can do both on a recent graphics card or an Apple silicon Mac. We haven’t tried it, and its guide only lists PhotoCraft versions up to 0.23.",
          ],
        },
        {
          text: [
            {
              text: "History wipe",
              href: "/apps/mods/photocraft-history-wipe/",
            },
            " lets you drag a divider across your photo to compare the original with your retouch. Look for repeated patterns where the object used to be.",
          ],
        },
      ],
      clip: photocraftRemovingObjects,
      credit: [...creditParts([works.desertBus, works.omegaNebula])],
    },
  ],
  studies: {
    "color-adjustments": {
      clipFirst: true,
      heading: "Will a color adjustment look the same in Photoshop?",
      body: "**The green band is back.** The pictures below show our earlier Hue/Saturation test. PhotoCraft turned most of the band gray. When we tried the same PSD again in Agent-Native Desktop 0.2.2541, the green returned, but colors on the left still differed from Photoshop’s saved image.",
      images: [
        {
          label: "Photoshop",
          detail: "(matches the original)",
          src: "/store-preview/guides/photocraft/hue-band-photoshop.png",
          alt: "Bright green band in the image Photoshop saved in the PSD",
          width: 360,
          height: 336,
        },
        {
          label: "PhotoCraft",
          src: "/store-preview/guides/photocraft/hue-band-photocraft.png",
          alt: "Most of the band is gray in the PhotoCraft export, with a narrow green strip on the right",
          width: 360,
          height: 336,
        },
      ],
      credit: [
        {
          text: "psd-tools © 2019 Kota Yamaguchi",
          href: "https://github.com/psd-tools/psd-tools/blob/b42318a729167e87fb24e5d0007fb2954bd0fe76/tests/psd_files/adjustments/huesaturation_rgb.psd",
        },
        ", ",
        {
          text: "MIT",
          href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/fixture-license.txt",
        },
      ],
      clip: {
        src: "/store-preview/guides/photocraft/photocraft-hue-clip.mp4?v=6af4c685a1",
        poster:
          "/store-preview/guides/photocraft/photocraft-hue-clip.webp?v=cbf3c61189",
        width: 1280,
        height: 800,
        caption:
          "In the video, PhotoCraft turns orange snapdragons purple. Below, compare how Photoshop and PhotoCraft show the green band from another PSD.",
        alt: "Snapdragon flowers and leaves in a photo editor; rotating hue by -90 turns orange and yellow flowers violet and pink and browns the green leaves, then returns to the original colors.",
      },
    },
    "template-test": {
      taskGuide: {
        path: "/apps/guides/edit-text-in-a-psd/",
        task: "editing text in a PSD",
      },
      heading: "Could a teammate pick up the PSD in Photoshop?",
      result:
        "**Yes for simple text.** The headline remained editable in Photoshop with the same font, size and letter spacing. Check the alignment before printing, as the text shifted slightly to the left.",
      advice:
        "A shift that’s hard to see on a poster can stand out on a business card. Editing the type in Photoshop settled it into place, so proof the final layout in the app you’ll print from.",
      evidence: {
        label: "See the typography comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
