import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const compositor: AppGuide = {
  id: "compositor",
  name: "Compositor",
  path: "/apps/reviews/compositor/",
  title: "Compositor review: A free Mac photo editor compared with Photoshop",
  description:
    "Compositor suits people with a newer Mac who want a simple photo editor and mostly share finished images. Keep Photoshop if you trade layered PSDs.",
  verdict: {
    intro:
      "Compositor is a free photo editor for people who like how Photoshop works but not how crowded it gets. It suits posters, podcast covers and other graphics you make yourself on a recent Mac. **Keep the whole project in Compositor and it’s a pleasant place to work.** When you send a layered file back to Photoshop, some parts can’t be edited anymore.",
    good: [
      "**A design is easy to rework.** Headlines and layers stay editable after you close and reopen a Compositor project. You can keep one project for a series of posters and export a fresh image for each.",
      "**The controls you need are close by.** Pick a headline and its size and alignment appear in the bar above the canvas. There are far fewer panels than in Photoshop, so the photo gets most of the window.",
      "**It left less background than PhotoCraft did.** Remove Background took away nearly all of the background behind an owl, while PhotoCraft’s Mac app left much of it attached. Photoshop still keeps wispy feathers better.",
    ],
    bad: [
      "**Colors and letters can go wrong on the way in.** In one Photoshop file, green shadows turned mustard yellow. In another, the last letter of a city name was cut off, both on screen and in the exported picture.",
      "**Sending a PSD back loses the parts people edit.** Text on the poster we sent back to Photoshop had turned into pixels, so fixing a typo means setting the type again. Smart Objects come in as ordinary images, so a logo repeated across a mockup has to be replaced by hand.",
      "**Your Mac may be too old for it.** Compositor needs Apple silicon and macOS 26 or later, and there’s no official version for Windows or Linux. If that rules you out, PhotoCraft is free and has a web version.",
    ],
  },
  edition:
    "Tested December 2026 · Compositor 2.1.1, with some checks from 1.9.5 · Apple silicon, macOS 26 or later",
  choice: "A free, open-source Photoshop alternative for Mac",
  reason:
    "Compositor takes a more Mac-like approach. There’s less to learn around the canvas, and its own projects keep text and images easy to revise. You’ll need Apple silicon and macOS 26 or later.",
  window: {
    src: "/store-preview/samples/lake-compositor.webp",
    width: 1300,
    height: 816,
    alt: "The alpine lake photograph open in Compositor with the toolbar and Layers panel visible",
  },
  slides: [
    {
      src: "/store-preview/samples/riviera-compositor.webp",
      alt: "Riviera travel poster imported with five separate layers in Compositor",
      caption: "All five layers remain separate.",
    },
    {
      src: "/store-preview/samples/riviera-compositor-sun.webp",
      alt: "Compositor with the sun moved to the left behind the Riviera coastline",
    },
    {
      src: "/store-preview/samples/compositor-portrait.webp",
      alt: "A portrait in Compositor with Levels and Curves above the photo",
      source:
        "https://github.com/robbietilton/Compositor/blob/v1.9.5/README.md",
    },
  ],
  originalLead: "/store-preview/samples/riviera-photoshop.webp",
  compatibility: {
    heading: "Sharing files with Photoshop",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep a native Compositor project for revisions, send PNGs for finished graphics, and check every PSD you import or send back to Photoshop.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Photoshop templates (19 checked)",
          cells: [
            { status: "partial", text: "10 of 19 passed" },
            "In Compositor 1.9.5, 10 of 19 templates looked right and returned to Photoshop with our edit intact; others lost texture or shading (7) or shifted color (2).",
          ],
        },
        {
          app: "Sample PSDs (22 compared)",
          cells: [
            { status: "partial", text: "10 of 22 looked right" },
            "In 2.1.1, 10 of 22 looked right (three 32-bit files and one artboard excluded); Brightness/Contrast, Exposure, Invert and Threshold layers were skipped, and Curves made no visible difference.",
          ],
        },
        {
          app: "Sample PSDs sent back to Photoshop",
          cells: [
            { status: "partial", text: "9 of 10 looked right" },
            "Of the 10 that looked right in 2.1.1 (with an empty layer added), five came back less editable; a separate 1.9.5 poster flattened its type to pixels.",
          ],
        },
        {
          app: "Native Compositor project",
          cells: [
            { status: "verified", text: "Stays editable" },
            "Headlines and layers stayed editable after closing and reopening in 1.9.5.",
          ],
        },
      ],
      caption:
        "Template check (19 files, below our 20-file threshold for a grade) used Compositor 1.9.5; small-sample PSD checks (22 of 26) used 2.1.1. The small samples show whether single Photoshop features look right, not how large projects open.",
    },
    body: "**Check every PSD warning and watch color and type.** Before importing most sample files, Compositor listed what it would skip, though one file mixing blend modes with clipping changed with no warning. Send a PNG when a client only needs the finished design.",
    evidence: {
      label: "See all 26 results",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    },
  },
  headline: "How does Compositor feel next to Photoshop?",
  body: "**There’s less to learn than in Photoshop.** You get a familiar strip of tools on the left and a layer stack on the right, with far fewer panels in between, so the photo has more room. The options above the canvas change with the tool, so type size and alignment are right there when you select a headline.",
  result:
    "Moving artwork around a poster feels much like Photoshop, and layers are easy to pick out in the panel. Use Import rather than Open Project to open a PSD file.",
  snag: "Smart Objects turn into ordinary image layers, though Compositor warns you first. You can still move the artwork, but replacing a logo across a set of mockups becomes a manual job. PhotoCraft kept them in the two small sample files we tried.",
  proof: "changing-a-word-in-a-saved-compositor-project",
  comparison: "Features",
  tradeoff:
    "Compositor covers type, layers, masks and color adjustments. **The file format matters when you share the design.** A Photoshop copy turns text into pixels and leaves out adjustment layers, including Curves.",
  takeaway:
    "**Compositor makes sense for Mac users who design their own graphics.** For a podcast cover or tour poster, you can keep one editable project and export a fresh image for each release. Check every client PSD before you send it back. Text turns into pixels, and colors or lettering can change.",
  method: [
    [
      "Photoshop is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We used Compositor 2.1.1 for the sample PSDs and their saved copies, cutouts, object removal, the space photo, the city name and the Smart Object template. Our copy ran offline, with update checks and access to ChatGPT’s and Claude’s settings turned off. We used version 1.9.5 without those limits to move the sun, send the poster back to Photoshop and reopen a saved project.",
    ],
    [
      "We used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We’d planned 20 templates, but only 19 passed our checks. A grade needs 20, so this is only a count. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in Compositor: texture, light or shading that was missing or flatter (7) and clearly different colors (2). Compositor’s Overall no longer has a letter. Its D for compatibility came from small sample files. A count of 19 templates replaced it, and that’s too few for a grade.",
    ],
    [
      "The small sample files don’t count toward a grade. Compositor opened 23 of 26 sample PSDs. We excluded the three 32-bit files it refused and one artboard. Of the 22 we compared, ten looked right in Compositor. We added an empty layer to those ten and exported PSDs. A script reopened them in Photoshop. Nine still looked right with the edit in place, though five came back less editable. We allowed a difference of up to eight levels per color channel on a scale of 0 to 255.",
    ],
    [
      "We kept the default settings for the cutout and object removal, then tried Advanced on the cutout too. They don’t count toward the features grade. ",
      {
        text: "Steps and results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/cutouts-and-removal.md#compositor",
      },
    ],
    [
      "Photoshop picture: The title is an image in this file, so changing the wording means replacing the lettering.",
    ],
  ],
  credits: [
    {
      text: "Pictures: We used Compositor 1.9.5 for the Photoshop templates and the interface pictures. We kept the earlier pictures of the space photo and city name because 2.1.1 had the same problems.",
    },
  ],
  original: "photoshop",
  stories: [
    {
      kind: "story",
      id: "cutouts",
      heading: "How clean are the cutouts?",
      blocks: [
        {
          text: [
            "**Good enough for a small picture, but check the edges before you print one.** Remove Background takes away nearly all of the background behind an owl. It misses a patch between the feathers of one ear and leaves a thin, slightly jagged rim around the face. Advanced gives a softer outline but keeps the same patch. Photoshop holds on to more of the wispy feathers, so it’s still the better choice for hair and fur. PhotoCraft’s Mac app did worse on the same photo, leaving much of the background attached.",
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
              label: "Compositor",
              detail: "Remove Background, Basic",
              src: "/store-preview/guides/compositor/cutout.webp",
              alt: "The same owl cut out in Compositor, with a patch of background left between the feathers of the left ear",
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
            "**Yes for a small distraction, but a large object leaves a repair job.** Two bright stars against a soft nebula disappeared cleanly. Take a bus out of a desert photo and the ground looks believable, but the hill is cut off sharply and the sky has a pale, smudged patch. Photoshop’s fill is closer to finished, which matters if you do this often.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/compositor/remove-before.webp",
              alt: "An abandoned bus in the desert, outlined with the Lasso in Compositor",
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
              label: "Compositor",
              src: "/store-preview/guides/compositor/remove-after.webp",
              alt: "The bus replaced with desert ground in Compositor, with a hill cut off sharply and a pale, smudged patch of sky",
              width: 2000,
              height: 1250,
            },
          ],
        },
      ],
      credit: [
        "Photo: ",
        {
          text: "Abandoned bus in San Pedro de Atacama",
          href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
        },
        " by Pablo Garcia Saldaña, CC0, cropped and retouched.",
      ],
    },
    {
      kind: "story",
      id: "connecting-chatgpt-or-claude",
      heading: "Should you connect ChatGPT or Claude?",
      blocks: [
        {
          text: [
            "**You don’t need to, so leave it until you have a reason.** Compositor’s documentation says ChatGPT or Claude can edit an open project for you, but we haven’t tried it. The price is some access to your AI apps: the standard Mac app has ",
            {
              text: "permission to change ChatGPT’s settings folder and read some of Claude’s settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/Config/Compositor.entitlements",
            },
            ". That’s for the ",
            {
              text: "Connect buttons in Settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/docs/mcp.md",
            },
            ". If you’d rather keep those private, you can do everything else in this review without connecting either one.",
          ],
        },
      ],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Color adjustments",
      body: "**Finish color work in the app where you started it.** A layered space photo from Photoshop kept all 12 of its layers in Compositor, but the green shadows around the bright clouds turned mustard yellow, and the exported picture had no blue in it at all. Compositor warns you before importing that its color adjustments may not match. For a photo that’s already graded, bring in a flat copy instead and do the layout in Compositor.",
    },
    "template-test": {
      heading: "Will your lettering come through?",
      result:
        "**Proofread the end of every line before you publish.** On one poster, the last letter of a word vanished from the canvas and from the exported picture, even with the font installed. Photoshop and PhotoCraft showed the whole word, so try PhotoCraft first for a Photoshop poster with a lot of type.",
      advice:
        "**If a letter is missing, drag the text box wider.** That brought ours back, though the word then needed centering again. It’s a quick fix on one poster and a slow one across a set.",
      evidence: {
        label: "Compare the type layers and exports",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
