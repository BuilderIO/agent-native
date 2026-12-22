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
    "Open PhotoCraft and you might reach for your favorite Photoshop shortcut without thinking. The panels are where you left them, and your PSDs open with their layers intact. So what would you miss if you cancelled Photoshop?",
  verdict: {
    intro:
      "If you’ve spent years in Photoshop, PhotoCraft won’t ask you to start again. The tools and layers are where you expect them, and every PSD we tried opened with its layers. **It’s enough for a lot of everyday editing, but not if you rely on Photoshop plug-ins or Generative Fill.** Its makers call it early alpha and say it isn’t ready to replace Photoshop for daily professional work.",
    good: [
      "**You can share PSDs with people who use Photoshop.** Every sample file we saved opened in Photoshop with its layers, and text we changed could still be edited there. When a PSD comes to you, check masks, pattern fills, Hue/Saturation layers, artboards, 32-bit color and clipped layers with blend modes. PhotoCraft may show them differently.",
      "**It costs nothing, and you don’t need an account.** With a year’s commitment, Photoshop is $22.99 a month in the US, or $19.99 in a plan with Lightroom. PhotoCraft is open source, with versions for Mac, Windows and Linux. Its documentation says it works offline too.",
      "**A large, simple PSD opens and saves about as fast as in Photoshop.** That was one file in the Mac app on a fast Mac, so try one of your own. PNG export took nearly twice as long, which adds up if you do it all day.",
    ],
    bad: [
      "**Crashes and slowdowns still happen.** People report it closing while they work, including one on Windows who was merging layers in version 0.24.6. Save often and keep the original file. If it feels slow, check that it’s using your graphics card and has enough memory. That fixed it for one person.",
      "**Cutouts and big removals take handwork.** In PhotoCraft’s Mac app, one click left most of the background around an owl, while Photoshop’s cutout came out clean. Removing a bus left a rough patch you’d have to rebuild with the Clone Stamp. A small star on a soft background disappeared cleanly.",
      "**Fast lines with a small, hard brush can look jagged.** A quick mouse stroke that was smooth in Photoshop came out as short, straight pieces in PhotoCraft. Big soft brushes were fine. We haven’t tested a pen, so try yours first if you draw for a living.",
    ],
  },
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
        src: "/store-preview/guides/photocraft/curves-photoshop-window.webp",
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
    "**Switch if you edit photos for yourself and can live with an early alpha.** Save often, because people still report crashes. PhotoCraft is also a good second editor for opening and fixing PSDs.\n\n**Stay with Photoshop if you depend on plug-ins, clean cutouts, Generative Fill or warped Smart Objects.** PhotoCraft can flatten a warped mockup when you swap the picture inside. A free editor gets expensive quickly if you have to redo that work by hand.",
  method: [
    [
      "Performance covers opening, saving and exporting one 340 MB PSD, plus a blur on a separate 4K PNG, all in the Mac apps on one M4 Max. We take the median of at least three runs per task. The apps ran one after another, not in alternating rounds.",
    ],
    [
      "PSD compatibility counts 22 of our 26 small sample files. We opened and saved them all in the Mac app, and every one looked the same as in our earlier web test. To pass, a file has to look right in PhotoCraft, then open in Photoshop from a saved copy with our edit in place and still look right. The edit was only an empty layer, so this doesn’t test changing a mask, text or a filter. ",
      {
        text: "All 26 results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
      },
    ],
    [
      "The mountain landscape and most of our own checks in the feature table ran in PhotoCraft’s web version. The camera RAW check used its command-line tool. The other features in the table come mostly from PhotoCraft’s documentation.",
    ],
    [
      "The timings and the editing examples ran in the Mac app, including the cutouts, object removal and Smart Object swaps. We kept PhotoCraft’s default settings for those three. ",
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
        text: "slow editing fixed by changing settings",
        href: "https://github.com/storytold/photocraft/issues/24688",
      },
      ". We haven’t reproduced them ourselves.",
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
      id: "brush-strokes",
      heading: "Are the brush strokes smooth?",
      blocks: [
        {
          text: [
            "With a big soft brush, yes. **A small hard brush can leave corners on quick curves.** In our test, the same fast mouse drag gave smooth loops in Photoshop and short straight segments in PhotoCraft, all three times. We didn’t test a pen, but ",
            {
              text: "one person using a pen",
              href: "https://www.reddit.com/r/ArtCraftAI/comments/1ymbwk8/issue_with_pen_strokes_in_photocraft/",
            },
            " reported jagged strokes too. If you draw or letter by hand, try that first.",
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
            "This is the feature we’d miss most. Photoshop’s one click separates the owl from the background and keeps the wispy feathers. **PhotoCraft leaves much of it attached.** Drawing a box around the owl helps, but it trims the fine feathers along the face, and you’d still have to erase what’s behind the head and between the ears. For hair, fur or feathers, expect to paint the mask by hand. If you mostly need cutouts and have a recent Mac, try ",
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
            "A bright star on a soft background disappears cleanly in both.",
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
            ", a free add-on in beta, does both on a recent graphics card or an Apple silicon Mac. We haven’t tried it, and its notes only list PhotoCraft versions up to 0.23.",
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
      body: "Hiding a single Hue/Saturation layer turns the gold clouds in this Hubble photograph turquoise. The two results are hard to tell apart by eye. In another test file, though, a Hue/Saturation layer came out noticeably different, so check those layers when you open an existing PSD.",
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
