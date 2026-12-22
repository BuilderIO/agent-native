import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photocraft: AppGuide = {
  id: "photocraft",
  name: "PhotoCraft",
  path: "/apps/reviews/photocraft/",
  title: "PhotoCraft review 2027: Can it replace Photoshop?",
  description:
    "What PhotoCraft does well, where Photoshop still wins, and who should switch.",
  intro:
    "Open PhotoCraft and you might reach for your favorite Photoshop shortcut without thinking. The panels are where you left them, and your PSDs open with their layers intact. So what would you miss if you cancelled Photoshop?",
  edition:
    "Tested December 2026 · PhotoCraft 0.24.6 for Mac and web · Early alpha",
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
        "Curves opens above the layers. The tall graph is easy to drag, but it pushes the layer list down.",
    },
    {
      src: "/store-preview/samples/riviera-editor.webp",
      alt: "Riviera poster with five layers visible in PhotoCraft",
      caption:
        "The title, coastline, sun and sky sit on separate layers. Select the sun to move it without disturbing the lettering.",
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
        src: "/store-preview/guides/photocraft/curves-photocraft.webp",
        width: 1600,
        height: 972,
        alt: "A sunset in PhotoCraft with the Curves adjustment expanded",
        caption:
          "Curves opens above the layers. The tall graph is easy to drag, but it pushes the layer list down.",
      },
      {
        src: "/store-preview/guides/photocraft/curves-photoshop.webp",
        width: 1600,
        height: 972,
        alt: "The same sunset in Photoshop with the Curves properties open",
        caption:
          "Photoshop puts Curves in the same spot with a shorter graph, so more of the layer list stays in view.",
      },
    ],
  },
  compatibility: {
    heading: "Will your old PSDs look the same?",
    body: "Usually, and the layers come with them. Text, levels and curves came through in our sample files. Check pattern fills, Hue/Saturation layers, masks, and layers that combine blend modes with clipping, along with 32-bit files and artboards. Try a few of your own files before you switch.",
    evidence: {
      label: "See all 26 results",
      href: "/store-preview/samples/psd/results.csv",
    },
    samples: "psd",
  },
  headline: "How much Photoshop muscle memory carries over?",
  body: "Enough that you can get straight to work. The toolbar runs down the left, the layer stack sits on the right, and the **familiar shortcuts for the brush and move tools** carry over. Even **Curves opens where you’d look for it**, in the Properties panel above the layers. PhotoCraft draws a taller graph, which leaves less room to see a long stack of adjustments on a laptop.",
  result:
    "Masks stay editable in a saved PhotoCraft project. If you cut away too much hair today, you can bring it back tomorrow without starting over.",
  snag: "One snag to know about is the preview. After you hide a mask, the canvas can keep showing the cut-out version. Your export will still be right, and reopening the project refreshes the view.",
  proof: "painting-on-a-saved-photocraft-mask",
  comparison: "Features",
  tradeoff:
    "Curves, masks and blend modes cover most everyday color work. **Automation is where the switch gets harder.** Photoshop plug-ins won’t load, and an action can stop partway through if it calls a command PhotoCraft doesn’t support. If you mostly open a photo, adjust it and export it, you may never run into either. If your week depends on a retouching panel or a batch action, check that first.",
  takeaway:
    "**Switch if you mostly edit photos.** Color work, layers, masks and type all feel familiar, files open quickly and there’s no subscription. It’s also a good second editor for opening and fixing PSDs. PhotoCraft is still in early alpha, so keep backups.\n\n**Stay with Photoshop if you depend on clean cutouts, Generative Fill or warped Smart Objects.** PhotoCraft leaves background around fur and feathers, has no Generative Fill, and can flatten a warped mockup when you swap the picture inside. A free editor gets expensive quickly if you have to redo that work by hand.",
  feedback:
    "The user feedback grade uses 77 Reddit reports, 66 of them from r/ArtCraftAI. We also read 28 Hacker News reports. That sample falls below our minimum of 40 per source.",
  method: [
    [
      "Performance covers opening, saving and exporting one 340 MB PSD, plus a blur on a separate 4K PNG, all in the Mac apps on one M4 Max. We take the median of at least three runs per task. The apps ran one after another, not in alternating rounds.",
    ],
    [
      "PSD compatibility uses 22 exports from a set of 26 small sample files. Those files, the mountain landscape and our own checks in the feature table ran in PhotoCraft’s web version. We haven’t repeated the full set in the Mac app. The other features in the table come mostly from PhotoCraft’s documentation.",
    ],
    [
      "The timings and the editing examples ran in the Mac app. The Smart Object, cutout and object removal examples used the command-line tool that ships inside it.",
    ],
    [
      "Those three examples, along with Generative Fill, don’t count toward the features grade. If you rely on them, weigh them yourself.",
    ],
    [
      "Development is the share of full calendar months with a public release since the first one, counting at most the last 12. ",
      {
        text: "Data and method",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/activity/README.md",
      },
    ],
  ],
  activity:
    "**PhotoCraft is changing quickly.** Nearly all of this work landed in October and November. The count includes automated changes, so it doesn’t tell you how many new features shipped.",
  original: "photoshop",
  performance:
    "**On a large, simple PSD, most waits feel the same.** A 340 MB file opens in about four tenths of a second in either editor, and saving it back is slightly quicker in PhotoCraft. A blur on a separate 4K image lands almost instantly in both. PNG export is the exception. It takes about 1.9 times as long as in Photoshop, which adds up if you export large files all day.",
  performanceText: {
    scope:
      "Opening, saving and exporting a 340 MB PSD, plus blurring a separate 4K PNG, in the Mac apps on one M4 Max",
    method:
      "All four tasks count toward the grade. For each task we take the median of at least three runs and divide it by the faster editor’s median. We combine the four ratios with a geometric mean, so one slow task can’t decide the grade alone. The score is 100 divided by that mean. Each small chart compares speed within one task.",
    limits:
      "We tested on one M4 Max with warm caches. The apps ran one after another, not in alternating rounds. That order, different zoom levels and low scratch space may have affected the results. PNG timing starts at the final Save confirmation, so it excludes earlier preparation. The linked notes explain an earlier grade based on two tasks. The download has every run behind the current one.",
    evidence: "How we timed the 340 MB PSD",
  },
  stories: [
    {
      kind: "story",
      id: "smart-objects",
      heading: "Can you reuse one design with a new picture?",
      blocks: [
        {
          text: [
            "Yes, for most layouts. Put the picture in a Smart Object and you can replace it without rebuilding anything around it. This nebula appears twice, once in the circle and once as the soft glow behind it. **One swap updates both**, and the mask, blur and lettering stay as they were. The PSD stays editable in Photoshop too.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/photocraft/swap-before.webp",
              alt: "Deep Sky poster with an orange nebula inside a circle",
              width: 900,
              height: 1125,
            },
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/swap-photoshop.webp",
              alt: "The poster after the swap in Photoshop, with a teal and gold nebula in the circle and glow",
              width: 900,
              height: 1125,
            },
            {
              label: "PhotoCraft",
              src: "/store-preview/guides/photocraft/swap-photocraft.webp",
              alt: "The poster after the swap in PhotoCraft, matching the Photoshop version",
              width: 900,
              height: 1125,
            },
          ],
        },
        {
          text: [
            "**Curved artwork is where it can break.** Bend a picture into a waving flag, swap it in PhotoCraft, and the new one comes back flat with no warning. A picture with different proportions can also land off-center. If you sell mockups with bent artwork, keep Photoshop for those files.",
          ],
        },
        {
          square: true,
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/photocraft/warp-before.webp",
              alt: "The nebula picture bent into a wave",
              width: 900,
              height: 1125,
            },
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/warp-photoshop.webp",
              alt: "The new picture keeps the wave shape in Photoshop",
              width: 900,
              height: 1125,
            },
            {
              label: "PhotoCraft",
              src: "/store-preview/guides/photocraft/warp-photocraft.webp",
              alt: "The new picture is a flat rectangle in PhotoCraft",
              width: 900,
              height: 1125,
            },
          ],
        },
      ],
      credit: [
        "Images: ",
        {
          text: "ESA/NASA & Albert Zijlstra",
          href: "https://esahubble.org/images/heic0407a/",
        },
        " and ",
        {
          text: "European Space Agency, NASA, J. Hester (Arizona State University)",
          href: "https://esahubble.org/images/heic0305a/",
        },
        ", ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        ". Cropped, color adjusted and set in a poster.",
      ],
    },
    {
      kind: "story",
      id: "cutouts",
      heading: "How clean are the cutouts?",
      blocks: [
        {
          text: [
            "This is the feature we’d miss most. Photoshop’s one-click selection separates the owl from the trees and keeps the wispy feathers. **PhotoCraft leaves much of the background attached.**",
          ],
        },
        {
          text: [
            "Drawing a box around the owl with the Object Selection tool helps. It clears everything in front of the owl, but the blurred background behind the head and between the ears stays, the edge is harder and the finest feathers are gone. You’d still have to erase the rest. For hair, fur or a stack of product photos, expect to paint the mask by hand.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/photocraft/owl-photo.webp",
              alt: "Portrait of an eagle owl in front of blurred trees",
              width: 1400,
              height: 933,
            },
            {
              label: "Photoshop",
              detail: "one click",
              src: "/store-preview/guides/photocraft/owl-photoshop.webp",
              alt: "The owl cut out cleanly in Photoshop with fine feathers intact",
              width: 1400,
              height: 933,
            },
            {
              label: "PhotoCraft",
              detail: "one click",
              src: "/store-preview/guides/photocraft/owl-photocraft.webp",
              alt: "PhotoCraft’s one-click cutout with most of the background still attached",
              width: 1400,
              height: 933,
            },
            {
              label: "PhotoCraft",
              detail: "with a box",
              src: "/store-preview/guides/photocraft/owl-photocraft-box.webp",
              alt: "The owl in PhotoCraft after drawing a box around it, with background still showing behind the head and between the ears",
              width: 1400,
              height: 933,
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
      heading: "Can it remove something from a photo?",
      blocks: [
        {
          text: [
            "Small distractions, yes. A bright star on a soft background disappears cleanly in both editors.",
          ],
        },
        {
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
            "**Large objects are another story.** Photoshop replaces this bus with mostly believable desert. PhotoCraft gives you two ways to try, and neither gets there. Edit > Fill, set to Content-Aware, leaves a sky-colored hole in the ground. Edit > Content-Aware Fill covers the bus, but with rough, repeated rock and a visible outline. Either way, you’d be rebuilding that area with the Clone Stamp.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/photocraft/bus-photo.webp",
              alt: "An abandoned bus in the desert",
              width: 1400,
              height: 934,
            },
            {
              label: "Photoshop",
              src: "/store-preview/guides/photocraft/bus-photoshop.webp",
              alt: "The bus replaced with desert ground in Photoshop",
              width: 1400,
              height: 934,
            },
            {
              label: "PhotoCraft",
              detail: "Fill",
              src: "/store-preview/guides/photocraft/bus-photocraft.webp",
              alt: "A sky-colored hole in the ground where the bus was, after Edit then Fill in PhotoCraft",
              width: 1400,
              height: 934,
            },
            {
              label: "PhotoCraft",
              detail: "Content-Aware Fill",
              src: "/store-preview/guides/photocraft/bus-photocraft-caf.webp",
              alt: "The bus covered with rough, repeated rock and a visible outline, after Edit then Content-Aware Fill in PhotoCraft",
              width: 1400,
              height: 934,
            },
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
    {
      kind: "story",
      id: "generative-fill",
      heading: "What about Generative Fill?",
      blocks: [
        {
          text: [
            "PhotoCraft doesn’t have it. You can’t type a prompt to add an object or extend a scene, and the ",
            {
              text: "request for generative tools",
              href: "https://github.com/storytold/photocraft/issues/41",
            },
            " was still open in December 2026. If that’s part of your week, stay with Photoshop.",
          ],
        },
      ],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Color adjustments",
      body: "Hiding a single Hue/Saturation layer turns the gold clouds in this Hubble photograph turquoise. The two results are hard to tell apart by eye. Check Hue/Saturation layers when you open an existing PSD, because they can look different in PhotoCraft.",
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
        "Yes. We changed this poster’s city from Nice to Lyon in both editors. In PhotoCraft’s PSD, the new name is still editable in Photoshop, with its font, size and letter spacing intact. Look closely at Lyon, though. The whole word sits a hair farther left in PhotoCraft.",
      advice:
        "You’d never notice on a travel poster, but you might on a business card. Editing the type in Photoshop settles it into place. For a print job, proof the final layout in the app that will produce it.",
      evidence: {
        label: "See the typography comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
