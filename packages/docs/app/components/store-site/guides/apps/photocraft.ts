import { photocraftBrushStrokes, photocraftRemovingObjects } from "../clips";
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
    "PhotoCraft is free and feels a lot like Photoshop. See what happens to your files, colors and cutouts before you cancel your subscription.",
  intro:
    "PhotoCraft lets you edit layered Photoshop files for free with familiar tools and shortcuts. It’s still in alpha, so work on a copy.",
  verdict: {
    intro:
      "PhotoCraft feels a lot like Photoshop, and it’s free. **So can you cancel your subscription?**",
    good: [
      "**It feels familiar.** The brush and move shortcuts match Photoshop’s, and you get layers, masks and Curves.",
      "**It’s free, with no account.** You can work offline on Mac, Windows and Linux.",
    ],
    bad: [
      "**The brush is limited.** In the version you install here, changing its size or hardness may not do anything.",
      "**Users report crashes.** PhotoCraft is still in alpha, so work on a copy.",
      "**Clean cutouts take handwork.** So does removing anything big.",
    ],
  },
  edition: "Reviewed December 2026 · Early alpha",
  performance:
    "**Big files take longer.** Photoshop is quicker to open, export and resize them. On a Mac, so is Compositor, which is free.",
  // Draws the test with Photoshop in it.
  performanceText: { chart: ["Photoshop", "Compositor", "PhotoCraft", "GIMP"] },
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
    heading: "Will my Photoshop files look the same?",
    body: "**Most of the Photoshop templates we tried look right.** Watch the shadows, though. One can look too faint in PhotoCraft and look right again in Photoshop. If you’re sending the file back, you could end up “fixing” a shadow that was fine all along.\n\nAsk for a PNG of the approved design along with the Photoshop file. Then you can tell what actually needs fixing.",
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
    "You can save, come back later and still adjust a mask or a Curves layer.",
  snag: "If a mask you turned off still looks active, reopen the project.",
  proof: "painting-on-a-saved-photocraft-mask",
  comparison: "Features",
  tradeoff:
    "**An unsupported command can stop a Photoshop action.** PhotoCraft covers everyday color work with Curves, masks and blend modes, but Photoshop plug-ins won’t load.",
  takeaway:
    "**If you mostly adjust colors and share finished photos, yes.** You’ll find your way around quickly, and it costs nothing to try before you cancel. Work on a copy while it’s in alpha.\n\n**Keep Photoshop** if you do a lot of retouching or cutouts, or if clients expect layered files back. You don’t want to find out what your client sees after you’ve sent it. Its plug-ins and Generative Fill are good reasons to stay, too.\n\nAnd if you pay Adobe for Lightroom, look at your plan. You may already have Photoshop.",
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
      "We compared brush strokes with Photoshop using PhotoCraft’s Mac app. We also drew a quick curve in the web edition, where the size and hardness controls didn’t change the stroke. We used the Mac app for cutouts, object removal and Smart Object swaps. We kept the default settings for cutouts, object removal and swaps. In the web edition, Object Selection kept the owl’s eye and beak but missed both ear tufts and the body. ",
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
      heading: "Can I retouch with it?",
      blocks: [
        {
          text: [
            "**Try the brush before you rely on it.** In the version you install here, changing its size or hardness may not do anything.",
          ],
        },
        {
          text: [
            "The brush does respond in the separate Mac app, but quick, tight loops can come out with corners. Photoshop keeps them smooth.",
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
            "**Plan on cleaning up fine edges by hand.** Photoshop keeps the wispy feathers around this owl’s face in one click. PhotoCraft’s Mac app leaves in much of the background, and a tighter selection loses some feathers. The version you install here can miss whole parts of the subject.",
          ],
        },
        {
          text: [
            "On a recent Mac, try ",
            {
              text: "Compositor",
              href: "/apps/reviews/compositor/#cutouts",
            },
            ". It’s free too, and it does this much better.",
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
            "The ",
            {
              text: "Check fringes",
              href: "/apps/mods/photocraft-check-fringes/",
            },
            " mod shows you where a light or dark outline needs work. It can’t bring back missing feathers.",
          ],
        },
      ],
      credit: [...creditParts([works.owl])],
    },
    {
      kind: "story",
      id: "removing-objects",
      heading: "Can I remove something from a photo?",
      blocks: [
        {
          text: [
            "**Small spots on a plain background, yes.** Take out something bigger and you may still see where it was. Look at the ground where the bus used to be. Photoshop fills it in convincingly, while PhotoCraft repeats the same patch of rock.",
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
            "There’s no built-in ",
            {
              text: "Generative Fill",
              href: "https://github.com/storytold/photocraft/issues/41",
            },
            ". A free add-on called ",
            {
              text: "OpenFill",
              href: "https://github.com/beckettharriman/openfill",
            },
            " promises it, but it’s in beta and may not work with the version here yet.",
          ],
        },
        {
          text: [
            {
              text: "History wipe",
              href: "/apps/mods/photocraft-history-wipe/",
            },
            " lets you drag a divider between the original and your retouch, so a repeated pattern is easier to spot.",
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
      heading: "Can I trust the colors?",
      body: "**Not always.** Hue and saturation changes can look different in the two apps. If a client needs an exact color, check the final image in Photoshop.",
      images: [],
      credit: [],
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
      taskGuide: {
        path: "/apps/guides/edit-text-in-a-psd/",
        task: "editing text in a PSD",
      },
      heading: "Can I fix a typo and send the file back?",
      result:
        "**Yes, for simple text.** Your teammate can still change it in Photoshop. Check the alignment before you print, because a centered word can end up slightly off.",
      advice: "",
      evidence: {
        label: "See the typography comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
