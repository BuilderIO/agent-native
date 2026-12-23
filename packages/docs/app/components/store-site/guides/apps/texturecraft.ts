import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const texturecraft: AppGuide = {
  id: "texturecraft",
  name: "TextureCraft",
  path: "/apps/reviews/texturecraft/",
  title:
    "TextureCraft review: A free app for painting 3D models, compared with Substance 3D Painter",
  description:
    "TextureCraft is free for new 3D props. Keep Substance 3D Painter for shared SPP projects, adjustable SBSAR materials or a studio color workflow.",
  edition:
    "December 2026 · TextureCraft 0.7.4 on Mac and by command line, 0.7.3 on Mac and in a browser",
  choice: "A free, open-source Substance 3D Painter alternative",
  reason:
    "TextureCraft puts the tools for painting a new prop in familiar places. **Keep Painter for projects that need their original layers.**",
  verdict: {
    intro:
      "**Try TextureCraft on a new prop you can afford to redo.** Its masks can put convincing wear along a metal edge, and you can paint in a browser for free. If a teammate sends you an SPP file to revise, you’ll still need Painter.",
    good: [
      "**You'll find your way around.** Materials are on the left, your model is in the middle, and layers and settings are on the right, just as they are in Painter.",
      "**Build a finish without a brush.** With TextureCraft’s command-line tool we combined library materials, plain fills and masks to give a camera a leather strap, a glass lens and worn metal rims.",
      "**You can try it before you install it.** TextureCraft runs in a browser, and there are free apps for Windows, Mac and Linux.",
    ],
    bad: [
      "**Try importing your own model early.** A Windows user reported startup crashes in 0.7.0 through 0.7.2. Version 0.7.3 disabled a memory check suspected in those crashes. Another user reported a crash importing a model in 0.7.3.",
      "**Keep Painter for your material library.** TextureCraft’s file guide doesn’t list an importer for Adobe’s adjustable SBSAR materials.",
      "**Its own project files may change.** TextureCraft's makers call it an alpha and haven't settled the format. Export your finished textures as well as saving the project.",
    ],
  },
  window: {
    src: "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
    width: 1600,
    height: 1000,
    alt: "A cream 1970s portable TV with a crayon flower on its side in TextureCraft, with materials on the left, the flat texture beside the model, and layers on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/substance-3d-painter/camera-texturecraft.webp",
      alt: "A vintage camera with a tan strap in TextureCraft, with materials on the left, its flat layout beside it, and layers on the right",
      caption:
        "TextureCraft 0.7.4 on Mac, with the model and flat texture side by side. We built the layers with its command-line tool.",
      credit: {
        text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
        href: "https://polyhaven.com/a/Camera_01",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
    },
    {
      src: "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
      width: 1600,
      height: 1000,
      alt: "A portable TV in TextureCraft, with its flat texture beside it and crayon layers on the right",
      caption:
        "An old TV in TextureCraft. The crayon flower has its own layers and shows up on the model and on the flat texture beside it. The makers' own picture, from an early version.",
      source:
        "https://github.com/storytold/texturecraft/tree/v0.7.4/docs/images",
    },
    {
      src: "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
      width: 1300,
      height: 697,
      alt: "A green painting machine with jars of color in Substance 3D Painter, with materials on the left and layers on the right",
      caption:
        "A painting machine in Substance 3D Painter, arranged much the same way. Adobe's own picture, from an older version.",
      source:
        "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
    },
    {
      src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
      width: 1600,
      height: 1000,
      alt: "A vintage camera with black leather, satin metal and a tan strap, rendered in TextureCraft",
      caption:
        "We rendered the leather strap, enamel and worn metal with TextureCraft’s command-line tool.",
      credit: {
        text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
        href: "https://polyhaven.com/a/Camera_01",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
    },
    {
      src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
      alt: "The camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
      caption:
        "The camera in TextureCraft’s desktop baking view. We baked the maps with its command-line tool.",
      credit: {
        text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
        href: "https://polyhaven.com/a/Camera_01",
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
    },
  ],
  originalLead:
    "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
  headline: "What feels familiar in TextureCraft?",
  body: "**Start with the layer stack.** In TextureCraft, as in Painter, you can see a flat texture beside the model. TextureCraft’s guide says dropping a material on the model creates a fill layer. Add a mask to limit the material to one part, such as the leather on a camera body.",
  result:
    "If an OBJ won’t open on your Mac, choose File > New Project and select the model there. That worked in TextureCraft 0.7.3 when opening the same OBJ directly failed. Its file guide also lists FBX, glTF and USD.",
  snag: "In a browser without WebGPU, TextureCraft warns that large textures display at lower resolution. Its guide says desktop browsers also lose pen pressure and can’t adjust materials linked from MaterialCraft, a separate app for building materials.",
  comparison: "Features",
  tradeoff:
    "**The gap is in the files a studio shares.** Adobe documents support for SPP projects, adjustable SBSAR materials from Designer and OpenColorIO color settings. TextureCraft’s guide lists its own project format and shows OpenColorIO as disabled.",
  compatibility: {
    heading: "Can I carry on with my Painter projects?",
    body: "**Keep the SPP file and a compatible copy of Painter.** TextureCraft’s makers say the app has no SPP reader and can’t save work back to SPP. Even within Painter, check versions before buying a permanent license. One Steam owner reported that a project requiring Painter 2025 wouldn’t open in Painter 2024.\n\nIf you only need the finished surface, export the texture maps from Painter and keep the model with its original UV layout. TextureCraft’s makers describe importing a folder of maps as a single fill layer. You could paint over it, but you’d lose access to the individual masks and layers. We haven’t tried that transfer with a Painter export.",
    evidence: {
      label: "TextureCraft's plans for Painter files",
      href: "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md",
    },
  },
  stories: [
    {
      kind: "images",
      id: "wear-and-scratches",
      heading: "Will wear and scratches find the edges by themselves?",
      body: "**You can make metal show through worn paint without tracing each edge.** We used TextureCraft’s command-line tool to bake the camera, then put a black mask on a nickel layer over black enamel. The edge wear generator exposed nickel along the lens rims.\n\nIf the model changes, check the bake before adjusting the mask. TextureCraft’s guide says a clock marks maps that need updating. Adobe’s Metal Edge Wear tool also uses baked maps to locate edges.",
      images: [
        {
          label: "TextureCraft, finished camera",
          src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
          alt: "A camera with bright metal along the rims of its lens and black leather below a metal top, rendered in TextureCraft",
          width: 1600,
          height: 1000,
        },
        {
          label: "TextureCraft, camera in the desktop baking view",
          src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
          alt: "The camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
        },
      ],
      credit: [
        {
          text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
          href: "https://polyhaven.com/a/Camera_01",
        },
      ],
    },
    {
      kind: "images",
      id: "painting-by-hand",
      heading: "Can I paint on the model by hand?",
      body: "TextureCraft’s guide says you can paint directly on the model. **You can also paint on the flat texture and see where the stroke lands.** In TextureCraft 0.7.3 on Mac, we drew a checkmark in the flat view. It appeared on the model and in the exported color and roughness maps. In a scripted browser run, the stroke also appeared in the exported color map. TextureCraft’s guide says strokes cross seams and stay off the back of the model.\n\nTry your own pen before switching. TextureCraft’s release notes say Mac and Linux gained pressure support in 0.7.3, but its guide rules out pressure in desktop browsers. One pen user found it difficult to change size without also changing hardness. Adobe documents pressure for size and flow in Painter. We haven’t tested a tablet in either app.",
      images: [
        {
          label: "TextureCraft, the makers’ example from an early version",
          src: "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
          alt: "A red and green crayon flower painted on the side of a TV in TextureCraft",
          width: 1600,
          height: 1000,
        },
        {
          label: "Substance 3D Painter",
          src: "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
          alt: "Splashes of color on a green painting machine in Substance 3D Painter",
          width: 1300,
          height: 697,
        },
      ],
      credit: [
        {
          text: "TextureCraft pictures by the ArtCraft team, MIT or Apache 2.0 license",
          href: "https://github.com/storytold/texturecraft/tree/v0.7.4/docs/images",
        },
        " · ",
        {
          text: "Substance 3D Painter picture by Adobe",
          href: "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
        },
      ],
    },
    {
      kind: "images",
      id: "game-textures",
      heading: "Will my textures work in a game?",
      body: "**Choose the preset for your engine before exporting.** TextureCraft’s guide lists Unreal, Unity, Godot and Roblox. Adobe lists Unreal, Unity and Roblox for Painter. Both guides describe custom templates for studios that pack the maps differently. We haven’t tried the exports in a game engine, so check one prop there before texturing the rest.\n\nFor a memory estimate, the free Budget maps mod adds up the textures in a TextureCraft project. In the example below, halving the width and height cuts the estimate by three quarters.",
      images: [
        {
          label: "TextureCraft with the Budget maps mod",
          src: "/store-preview/guides/texturecraft-review/budget-maps-texturecraft.webp",
          alt: "The Budget maps window in TextureCraft, showing 9.33 MB at full resolution and 2.33 MB at half",
          width: 960,
          height: 600,
        },
      ],
      credit: [
        {
          text: "The Budget maps mod",
          href: "https://github.com/BuilderIO/agent-native/tree/main/mods/texturecraft/texturecraft-budget-maps",
        },
      ],
    },
  ],
  takeaway:
    "**Try TextureCraft on a new prop** if you want to paint and mask materials for free. Start with a model the size you normally work on. Save the project, reopen it and check an export in the app where you’ll use it.\n\n**Stay with Painter** if your team exchanges SPP files, adjusts SBSAR materials or relies on OpenColorIO. A folder of exported images can’t give you those editing controls.",
  feedback:
    "We checked the same 16 features for Painter and TextureCraft. We used TextureCraft 0.7.4’s command-line tool for layers and masks, edge wear, baking and rendering, then opened the finished camera on Mac. We also painted and exported textures in TextureCraft 0.7.3 on Mac and in a scripted browser run. We used the makers’ documentation, release notes and public code for the other rows. We didn’t run Painter.\n\nFull support earns one point and partial support earns half. We count unknowns as missing and again with those rows omitted. We show the lower score only if the letter stays the same and no more than one in five rows is unknown. Painter sets the compatibility standard because SPP is its own format. We didn’t measure that grade or test file transfers between the apps. Neither app has a performance grade.\n\nDevelopment counts full months with a public release since launch, up to the last 12 full months. Bug reports illustrate problems and don’t count toward user feedback grades.",
  method: [
    [
      {
        text: "TextureCraft’s file and painting tools",
        href: "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md",
      },
      " · ",
      {
        text: "Mac and browser field notes",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/cad/README.md",
      },
    ],
    [
      {
        text: "Startup and import reports",
        href: "https://github.com/storytold/texturecraft/issues/1048",
      },
      " · ",
      {
        text: "The memory check change",
        href: "https://github.com/storytold/texturecraft/pull/1040",
      },
      " · ",
      {
        text: "Command-line baking on Windows",
        href: "https://github.com/storytold/texturecraft/issues/1287",
      },
    ],
    [
      {
        text: "A Painter owner on project versions",
        href: "https://bsky.app/profile/bnuy.ie/post/3lmtzeeld7c26",
      },
      " · ",
      {
        text: "Painter on Steam",
        href: "https://store.steampowered.com/app/4329260/",
      },
      " · ",
      {
        text: "Designer material parameters",
        href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/parameter-presets",
      },
    ],
  ],
  original: "substance-3d-painter",
  studies: {},
  notes: {},
  questions: [
    [
      "Is TextureCraft really free?",
      "**Yes.** TextureCraft is free under the MIT or Apache 2.0 license. Adobe lists Painter in its US$59.99 monthly Substance 3D Collection. Steam lists the Indie plan at US$24.99 a month or Painter 2026 at US$199.99 once, with feature updates until March 2027.",
      "Adobe's Substance 3D prices",
      "https://www.adobe.com/products/substance3d/apps/painter.html",
    ],
    [
      "Will I lose my work if TextureCraft crashes?",
      "**You may be able to get it back.** Its makers say TextureCraft saves copies as you go, and since version 0.7.4 you can choose which copy to open after a crash. We haven't tested that, so save often.",
      "TextureCraft 0.7.4 release notes",
      "https://github.com/storytold/texturecraft/releases/tag/v0.7.4",
    ],
    [
      "Can I use my SBSAR materials in TextureCraft?",
      "**Keep Painter for adjustable SBSAR files.** TextureCraft doesn’t list an SBSAR importer. Exporting a material as images leaves its sliders behind. TextureCraft’s guide says materials made in the separate MaterialCraft app can keep their controls on desktop if you install both apps.",
      "What TextureCraft can import",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md",
    ],
    [
      "Can Claude or another AI agent do the texturing?",
      "**TextureCraft’s documentation says an agent can bake maps, add layers, paint and export.** We used its command-line tool to texture the camera, without handing the job to an agent. One Windows user reported that command-line baking could hang with Vulkan on an RTX 3090. Adobe documents Python scripting for Painter.",
      "How agents control TextureCraft",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/control-protocol.md",
    ],
    [
      "How big do TextureCraft projects get?",
      "**Allow room for project files as well as exported images.** One user reported that a project with four large texture tiles and a couple of layers exceeded 1 GB in TextureCraft 0.3. We haven’t measured the same project in the current version.",
      "The report about file size",
      "https://github.com/storytold/texturecraft/issues/200",
    ],
  ],
  reports: [
    {
      name: "TextureCraft",
      miss: "**More reliable imports and finer brush control.** One user reported a crash when importing a model in 0.7.3. Another found it hard to change brush size with a pen without also changing hardness.",
      quotes: [
        {
          text: "just bombs all the time, no matter what I open",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/texturecraft/issues/1386",
        },
        {
          text: "For pen users it is difficult to perform a perfectly horizontal drag.",
          source: "GitHub, 2026, on changing the brush size",
          href: "https://github.com/storytold/texturecraft/issues/545",
        },
      ],
    },
    {
      name: "Substance 3D Painter",
      love: "**Painting directly on the model.** One artist said painting on the model changed how they worked after years of lining up flat images by hand. Another liked being able to buy Painter once on Steam.",
      miss: "**Fewer crashes.** One artist lost hours of work. Another disliked how the brushes blend.",
      quotes: [
        {
          text: "when substance painter finally allowed me to paint directly on-model rather than manually lining up unwraps by trial & error it changed everything",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/pupperpotamus.northsky.social/post/3msdaewmmtk25",
        },
        {
          text: "I bought Substance Painter 2024 two years ago and have been very happy with that purchase.",
          source: "Bluesky, 2025, on Steam",
          href: "https://bsky.app/profile/luridcodex.bsky.social/post/3m5yydjpr5c2t",
        },
        {
          text: "Blah I hate how much substance painter crashes.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/mewssnep.bsky.social/post/3llm5s7ivdc2y",
        },
        {
          text: "They dont blend properly and the stabilizer feels awful.",
          source: "Bluesky, 2025, on its brushes",
          href: "https://bsky.app/profile/feralfacade.bsky.social/post/3mb6uawz6i22y",
        },
      ],
    },
  ],
};
