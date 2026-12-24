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
      "**A design is easy to rework.** We brought in a layered travel poster and slid the sun behind the hills, and the lettering and coastline stayed put. You could keep one project for a series of shows and export a new picture for each.",
      "**The controls you need are close by.** Pick a headline and its size and alignment appear in the bar above the canvas. There are far fewer panels than in Photoshop, so the photo gets most of the window.",
      "**It left less background than PhotoCraft did.** Remove Background took away nearly all of the background behind an owl, while PhotoCraft’s Mac app left much of it attached. Photoshop still keeps wispy feathers better.",
    ],
    bad: [
      "**Colors and letters can go wrong on the way in.** All 12 layers of a space photo arrived, but its green shadows turned mustard yellow. On a poster we changed the city to LYON, and both the screen and the exported picture showed LYO.",
      "**Sending a PSD back loses the parts people edit.** Photoshop opened a poster we sent back from version 1.9.5, but the city name was now a picture, so fixing it meant setting the type again. In a separate template, Compositor turned Smart Objects into ordinary images on import. You’d have to replace a repeated logo by hand.",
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
      caption:
        "All five layers remain separate. The sun can slide behind the hills without moving the lettering or the coast.",
    },
    {
      src: "/store-preview/samples/riviera-compositor-sun.webp",
      alt: "Compositor with the sun moved to the left behind the Riviera coastline",
      caption: "With the sun selected, the handles outline just that layer.",
    },
    {
      src: "/store-preview/samples/compositor-portrait.webp",
      alt: "A portrait in Compositor with Levels and Curves above the photo",
      caption:
        "Compositor keeps the tools and layer stack in view and gives the rest of the window to the photo.",
      source:
        "https://github.com/robbietilton/Compositor/blob/v1.9.5/README.md",
    },
  ],
  originalLead: "/store-preview/samples/riviera-photoshop.webp",
  compatibility: {
    heading: "Sharing files with Photoshop",
    body: "**Check every PSD you bring in or send back.** More than half of the small samples we compared looked wrong in Compositor or after we sent them back to Photoshop. Even a file that looked right could lose a color adjustment or turn a shape into pixels.\n\nColor adjustments caused most of the misses. Compositor skipped Brightness/Contrast, Exposure, Invert and Threshold layers, and Curves made no visible difference. Before it imports most of these files, it lists what it will change or leave out. It gave no warning for one that mixes blend modes with clipping, though, and that one looked clearly different.\n\nWe tried Compositor on 22 small sample files from an open-source test set. They show whether individual Photoshop features look right, not how large real projects open. We added only an empty layer to them, so check your own edits too. Keep a Compositor project for revisions and send a PNG when the client only needs the finished design.",
    evidence: {
      label: "See all 26 results",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
    },
  },
  headline: "How does Compositor feel next to Photoshop?",
  body: "Compositor gives **the photo more room**. There’s a familiar strip of tools on the left and a layer stack on the right, but far fewer panels competing for space. The **options above the canvas change with the tool**, so type size and alignment are right above a selected headline.",
  result:
    "Moving artwork around a poster feels much like working in Photoshop. It’s easy to pick out the sun in the Layers panel. Just remember to use Import for a PSD. Open Project wouldn’t let us choose one.",
  snag: "In a more complex template, Compositor turned all 12 Smart Objects into ordinary image layers. It told us so first. You can reposition the artwork, but replacing a logo across a set of mockups becomes a manual job.",
  proof: "changing-a-word-in-a-saved-compositor-project",
  comparison: "Features",
  tradeoff:
    "Compositor covers type, layers, masks and color adjustments. **The file format matters when you share the design.** A Photoshop copy turns text into pixels and leaves out adjustment layers, including Curves.",
  takeaway:
    "**Compositor makes sense for Mac users who design their own graphics.** For a podcast cover or tour poster, you can keep one editable project and export a fresh image for each release. Check every client PSD before you send it back. Text turns into pixels, and colors or lettering can change.",
  method: [
    [
      "Photoshop sets the standard for its own files, so we didn't measure its A for compatibility.",
    ],
    [
      "We used Compositor 2.1.1 for the sample PSDs and their saved copies, cutouts, object removal, the space photo, the city name and the Smart Object template. Our copy ran offline, with update checks and access to ChatGPT’s and Claude’s settings turned off. We used version 1.9.5 without those limits to move the sun, send the poster back to Photoshop and reopen a saved project. We also used 1.9.5 for the Photoshop templates and the interface pictures. We kept the earlier pictures of the space photo and city name because 2.1.1 had the same problems.",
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
            "Good enough for a small picture, but check the edges before you print one. **Remove Background took away nearly all of the background** behind this owl. It missed a patch between the feathers of the left ear and left a thin, slightly jagged rim around the face. Photoshop keeps more of the wispy feathers. This is the Basic setting. Advanced gives a softer outline but keeps the same patch.",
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
            "Small ones, yes. Two bright stars against a soft nebula disappeared cleanly. **Large objects need touching up.** We outlined this bus and ran Content-Aware Fill. Compositor put believable ground where the bus stood, but it cut the hill off sharply and left a pale patch of sky with two smudges in it. Photoshop’s version is closer to finished.",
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
      heading: "Connecting ChatGPT or Claude",
      blocks: [
        {
          text: [
            "Compositor’s guide says you can ask ChatGPT or Claude to edit your open project. The standard Mac app has ",
            {
              text: "permission to change ChatGPT’s settings folder and read some of Claude’s settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/Config/Compositor.entitlements",
            },
            ". That’s for the ",
            {
              text: "Connect buttons in Settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/docs/mcp.md",
            },
            ". We haven’t tried connecting either one.",
          ],
        },
      ],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Color adjustments",
      body: "See the green shadows around the bright clouds? They turned mustard yellow in Compositor. All 12 layers were there, but the exported image had no blue at all. Compositor did warn us before importing that its color adjustments may not match Photoshop’s. For color work, compare the image with the original before you start editing.",
    },
    "template-test": {
      heading: "Text and fonts",
      result:
        "We changed NICE to LYON on this travel poster. Compositor stored the full name, but the canvas and export both read LYO. Even the original NICE came through as NIC.",
      advice:
        "Arial Bold was installed, and Photoshop showed all four letters on the same Mac. If this happens to you, drag the text box wider. That brought back the N in LYON, though the name then needed centering again.",
      evidence: {
        label: "Compare the type layers and exports",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
