import { clipSlide, photocraftBrightness } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photocraft: AppGuide = {
  id: "photocraft",
  name: "PhotoCraft",
  path: "/apps/reviews/photocraft/",
  title: "PhotoCraft review 2027: Can it replace Photoshop?",
  description:
    "PhotoCraft suits everyday photo editing with familiar Photoshop tools. Keep Photoshop if you rely on plug-ins or Generative Fill, or edit for a living.",
  intro:
    "Open PhotoCraft and you might reach for your favorite Photoshop shortcut without thinking. The panels are where you left them. What happens to your layered files if you cancel Photoshop?",
  verdict: {
    intro:
      "If you’ve spent years in Photoshop, PhotoCraft won’t ask you to start again. **It covers everyday edits, but Photoshop plug-ins and Generative Fill are missing.** Its makers call it early alpha. Get installs PhotoCraft’s web edition, while most of our editing examples come from the Mac app.",
    good: [
      "**You can share PSDs with people who use Photoshop.** Photoshop reopened all 26 small sample PSDs we saved in PhotoCraft’s Mac app. On a poster we edited in the Mac app, a teammate could still change the text in Photoshop. When a PSD comes to you, check masks, pattern fills, Hue/Saturation layers, artboards, 32-bit color and clipped layers with blend modes. PhotoCraft may show them differently.",
      "**It costs nothing, and you don’t need an account.** With a year’s commitment, Photoshop is $22.99 a month in the US, or $19.99 in a plan with Lightroom. PhotoCraft is open source, with versions for Mac, Windows and Linux. Its documentation says it works offline too.",
    ],
    bad: [
      "**Crashes and slowdowns still happen.** People report it closing while they work, including one on Windows who was merging layers in version 0.24.6. Save often and keep the original file. If it feels slow, check that it’s using your graphics card and has enough memory.",
      "**Cutouts and big removals take handwork.** In PhotoCraft’s Mac app, one click left most of the background around an owl, while Photoshop’s cutout came out clean. Removing a bus left a rough patch you’d have to rebuild with the Clone Stamp. A small star on a soft background disappeared cleanly.",
      "**Fast lines with a small, hard brush can look jagged.** A quick mouse stroke that was smooth in Photoshop came out as short, straight pieces in PhotoCraft’s Mac app. Big soft brushes were fine. We haven’t tested a pen, so try yours first if you draw for a living.",
    ],
  },
  edition:
    "Tested December 2026 · PhotoCraft 0.24.6 (web and Mac) · Early alpha",
  choice: "A free, open-source alternative to Photoshop",
  reason:
    "PhotoCraft will feel familiar if you spend your day in Photoshop. Its tools, keyboard shortcuts and layer controls cover much of the same ground. Photoshop plug-ins are the biggest exception.",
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
      caption:
        "A hard brush left corners in the loops we drew quickly. With a soft brush the stroke looked smooth.",
    },
    {
      src: "/store-preview/guides/photocraft/photocraft-cutout.webp",
      alt: "An owl with much of its background still visible in PhotoCraft",
      caption:
        "One click left much of the background around the owl. Drawing a box helped, but we still had to clean up the edges.",
    },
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
        caption:
          "A hard brush left corners in the loops we drew quickly. With a soft brush the stroke looked smooth.",
      },
      {
        src: "/store-preview/guides/photocraft/photoshop-brush.webp",
        width: 2000,
        height: 1250,
        alt: "Smooth loops above a soft wave in Photoshop",
        caption:
          "Photoshop kept the loops smooth even when we drew quickly with a small hard brush.",
      },
    ],
  },
  compatibility: {
    heading: "Will your old PSDs look the same?",
    body: "Not always. In small sample files, text, Levels and Curves looked right in PhotoCraft’s Mac app. Check pattern fills, Hue/Saturation layers, masks, and layers that combine blend modes with clipping, along with 32-bit files and artboards. Try a few of your own files before you switch.",
    evidence: {
      label: "See all 26 results",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    },
    samples: "psd",
  },
  headline: "How much Photoshop muscle memory carries over?",
  body: "Enough that you can get straight to work. The toolbar runs down the left, the layer stack sits on the right, and the **familiar shortcuts for the brush and move tools** carry over. The Layers panel keeps the image and its mask side by side. Click the mask thumbnail to paint on it.",
  result:
    "In the Mac app, we could still paint on a mask after reopening a PhotoCraft project. If you cut away too much hair today, you can bring it back tomorrow without starting over.",
  snag: "In the Mac app, the canvas still showed the cutout after we disabled the mask. The exported picture was right, and reopening the project refreshed the view.",
  proof: "painting-on-a-saved-photocraft-mask",
  comparison: "Features",
  tradeoff:
    "Curves, masks and blend modes cover most everyday color work. **Automation is where the switch gets harder.** PhotoCraft’s documentation says Photoshop plug-ins won’t load and an action can stop at a command it doesn’t support. If you mostly open a photo, adjust it and export it, you may never run into either. If your week depends on a retouching panel or a batch action, check that first.",
  takeaway:
    "**Switch if you edit photos for yourself and can live with an early alpha.** Save often, because people still report crashes. PhotoCraft can also be a second editor for PSDs. Keep the original and check how each one looks first.\n\n**Stay with Photoshop if you depend on plug-ins, clean cutouts, Generative Fill or warped Smart Objects.** When we swapped a picture in a warped Smart Object in PhotoCraft’s Mac app, the new picture came out flat. A free editor gets expensive quickly if you have to redo that work by hand.",
  method: [
    [
      "Photoshop sets the standard for its own files, so we didn't measure its A for compatibility.",
    ],
    [
      "We used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We’d planned 20 templates, but only 19 passed our checks. A grade needs 20, so this is only a count. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop.",
    ],
    [
      "We also tried 26 small sample files. They don’t count toward a grade. We used scripts to open and save all 26 in the Mac app and reopen the copies in Photoshop. Of the 22 files we could compare, 17 passed. We left out three 32-bit files and an artboard we couldn’t compare at the same size. To pass, a file has to look right in PhotoCraft, then open in Photoshop from a saved copy with our edit in place and still look right. The edit was only an empty layer, so this doesn’t test changing a mask, text or a filter. ",
      {
        text: "All 26 results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
      },
    ],
    [
      "Get installs the web edition packaged by Agent-Native. We opened the Photoshop templates in the web edition, and the small sample files and posters in PhotoCraft’s Mac app. We developed one RAW photo in the web edition and ten with the Mac app’s command-line tool. The feature table links to our tests and to the makers’ documentation.",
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
    [
      "PhotoCraft’s Overall no longer has a letter. Its B for compatibility came from small sample files. A count of 19 templates replaced it, and that’s too few for a grade. The app itself didn’t get worse.",
    ],
    [
      "Pictures: A hard brush left corners in the loops we drew quickly; with a soft brush the stroke looked smooth. One click left much of the background around the owl; drawing a box helped, but we still had to clean up the edges. Photoshop kept the loops smooth even when we drew quickly with a small hard brush.",
    ],
    [
      "Photoshop picture: The title is an image in this file, so changing the wording means replacing the lettering.",
    ],
  ],
  credits: [
    {
      text: "The hue and brightness clips are PhotoCraft’s web edition.",
    },
  ],
  activity:
    "The activity chart includes automated code changes. It doesn’t tell you how many new features shipped.",
  original: "photoshop",
  stories: [
    {
      kind: "story",
      id: "brush-strokes",
      heading: "Are the brush strokes smooth?",
      blocks: [
        {
          text: [
            "With a big soft brush, yes. **A small hard brush can leave corners on quick curves.** On fast curves drawn with a mouse in both Mac apps, Photoshop drew smooth loops while PhotoCraft broke them into short straight segments. We didn’t test a pen, so try yours first if you draw or letter by hand.",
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
        "40-pixel hard brush and 300-pixel soft brush, with default smoothing and 60 mouse positions a second in both apps. A mouse or pen that sends more positions may draw smoother curves.",
      ],
    },
    {
      kind: "story",
      id: "cutouts",
      heading: "How clean are the cutouts?",
      blocks: [
        {
          text: [
            "This is the feature we’d miss most. Photoshop’s one click separates the owl from the background and keeps the wispy feathers. **PhotoCraft’s Mac app left much of the background attached.** Drawing a box around the owl helps, but it trims the fine feathers along the face, and you’d still have to erase what’s behind the head and between the ears. For hair, fur or feathers, expect to paint the mask by hand. If you mostly need cutouts and have a recent Mac, try ",
            {
              text: "Compositor",
              href: "/apps/reviews/compositor/#cutouts",
            },
            ", which is also free. It took away nearly all of the background behind the same owl.",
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
      credit: [
        "Photo: ",
        {
          text: "Bubo bubo portrait",
          href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
        },
        " by indygnome, ",
        {
          text: "CC BY 2.0",
          href: "https://creativecommons.org/licenses/by/2.0/",
        },
        ". Background removed.",
      ],
    },
    {
      kind: "story",
      id: "removing-objects",
      heading: "Can it remove an object from a photo?",
      blocks: [
        {
          text: [
            "Small ones, yes. **Large objects are another story.** We outlined this bus and ran Content-Aware Fill in both Mac apps. Photoshop replaces it with mostly believable desert. PhotoCraft covers it with a mound of rough, repeated rock and leaves a visible outline, so you’d be rebuilding that area with the Clone Stamp.",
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
            "Both Mac apps removed a bright star cleanly against a soft background.",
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
      credit: [
        "Desert photo: ",
        {
          text: "Abandoned bus in San Pedro de Atacama",
          href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
        },
        " by Pablo Garcia Saldaña, CC0, cropped and retouched. Star image: ",
        {
          text: "European Space Agency, NASA, J. Hester (Arizona State University)",
          href: "https://esahubble.org/images/heic0305a/",
        },
        ", ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        ", cropped and retouched.",
      ],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Color adjustments",
      body: "In the Mac versions of PhotoCraft and Photoshop, hiding a single Hue/Saturation layer turned the gold clouds in this Hubble photograph turquoise. The two results are hard to tell apart by eye. In another test file, though, a Hue/Saturation layer came out noticeably different, so check those layers when you open an existing PSD.",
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
      clip: {
        src: "/store-preview/guides/photocraft/photocraft-hue-clip.mp4?v=6af4c685a1",
        poster:
          "/store-preview/guides/photocraft/photocraft-hue-clip.webp?v=cbf3c61189",
        width: 1280,
        height: 800,
        alt: "Snapdragon flowers and leaves in a photo editor; rotating hue by -90 turns orange and yellow flowers violet and pink and browns the green leaves, then returns to the original colors.",
        caption: "This is PhotoCraft’s web edition.",
      },
    },
    "template-test": {
      heading: "Could a teammate pick up the PSD in Photoshop?",
      result:
        "Yes. We changed this poster’s city from Nice to Lyon in both Mac apps. In PhotoCraft’s PSD, the new name is still editable in Photoshop, with its font, size and letter spacing intact. Look closely at Lyon, though. The whole word sits a hair farther left in PhotoCraft.",
      advice:
        "You’d never notice on a travel poster, but you might on a business card. Editing the type in Photoshop settles it into place. For a print job, proof the final layout in the app that will produce it.",
      evidence: {
        label: "See the typography comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
