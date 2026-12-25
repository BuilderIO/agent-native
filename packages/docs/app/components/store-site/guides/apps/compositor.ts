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
      "**Sending a PSD back loses the parts people edit.** Photoshop opened a poster we sent back from version 1.9.5, but the city name was now a picture, so fixing it meant setting the type again. In a separate template, Compositor turned Smart Objects into ordinary images on import, so you’d have to replace a repeated logo by hand.",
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
            "In 2.1.1, 10 of the 22 we compared looked right. We left out three 32-bit files it refused and one file with an artboard. Brightness/Contrast, Exposure, Invert and Threshold layers were skipped, and Curves made no visible difference.",
          ],
        },
        {
          app: "Sample PSDs sent back to Photoshop",
          cells: [
            { status: "partial", text: "9 of 10 looked right" },
            "We added only an empty layer to the 10 that had looked right and saved them from 2.1.1. Five came back less editable. On a separate poster sent from 1.9.5, the text became pixels.",
          ],
        },
        {
          app: "Native Compositor project",
          cells: [
            { status: "verified", text: "Stays editable" },
            "In 1.9.5, we could still edit a headline after closing and reopening a project.",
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
  body: "Compositor gives **the photo more room**. There’s a familiar strip of tools on the left and a layer stack on the right, but far fewer panels competing for space. The **options above the canvas change with the tool**, so type size and alignment are right above a selected headline.",
  result:
    "Moving artwork around a poster feels much like Photoshop, and layers are easy to pick out in the panel. Use Import rather than Open Project to open a PSD file.",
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
