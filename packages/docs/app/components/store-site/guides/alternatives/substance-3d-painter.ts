import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dPainterAlternatives: AlternativesGuide = {
  slug: "substance-3d-painter",
  lead: "You can paint a new model without paying for Substance 3D Painter. What happens when a teammate sends you a Painter project and asks you to **change just one layer**?",
  quickTake:
    "Keep **Substance 3D Painter** to edit existing SPP projects.\nTry **TextureCraft** for familiar layers and masks on new props. Export your textures as you go because the project format may change.\nChoose **ArmorPaint** to paint directly on a model for $19 once, or build it yourself for free.\nTry **Material Maker** if you want to design repeating surfaces and paint with them.",
  overview:
    "If you only need the finished surface, export the texture maps while you still have Painter. Keep the model with its original UV layout so the textures line up.",
  original: {
    intro:
      "Adobe’s app for **painting materials onto 3D models**, widely used for games and film.",
    good: "**Your layers stay editable, and so do the ones colleagues send you.** Materials made in Substance 3D Designer keep their sliders here.",
    bad: "**Buying it from Adobe means a bundle.** The Substance 3D Collection includes Painter and costs $59.99 a month. Steam is cheaper: $24.99 a month for the Indie plan, or $199.99 once for the 2026 version, with updates until March 2027. On Linux, buy it from Steam. Adobe lists Linux only for Steam and enterprise customers.",
    slides: [
      {
        src: "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
        alt: "A green painting machine with jars of color in Substance 3D Painter, with materials on the left and layers on the right",
        source:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
        width: 1300,
        height: 697,
      },
    ],
    review: {
      intro:
        "Substance 3D Painter lets you **paint straight onto a 3D model** in layers that control color, roughness, shine and height. Edge wear and dirt masks adapt automatically to each prop.",
      good: [
        "**Reuse a finish across props.** A mask can follow the edges of each model so you don’t have to paint every scratch.",
        "**Adjust materials from Designer.** The sliders the author shares stay available in Painter.",
      ],
      bad: [
        "**The one-time purchase has an update cutoff.** Steam lists feature updates for Painter 2026 through March 2027.",
      ],
      quotes: [
        {
          emphasis: "just so good",
          text: "Substance Painter is just so good.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44888987",
          kind: "good",
        },
        {
          emphasis: "easily run out of VRAM",
          text: "With 16GB I can easily run out of VRAM and encounter serious slow downs when working with multiple 4K texture sets in Substance Painter.",
          source: "Hacker News, September 21, 2022",
          url: "https://news.ycombinator.com/item?id=32924959",
          kind: "bad",
        },
      ],
      link: [
        "Visit Substance 3D Painter",
        "https://www.adobe.com/products/substance3d/apps/painter.html",
      ],
      questions: [
        {
          q: "Can I buy Substance 3D Painter once and skip the subscription?",
          a: "**Yes, on Steam.** The 2026 version is $199.99 in the US. Steam lists feature updates through March 2027.",
          sources: [
            ["Painter on Steam", "https://store.steampowered.com/app/4329260/"],
          ],
        },
        {
          q: "Can I run Substance 3D Painter on Linux?",
          a: "**Yes, through Steam.** Steam lists a Linux version.",
          sources: [
            ["Painter on Steam", "https://store.steampowered.com/app/4329260/"],
          ],
        },
      ],
    },
  },
  apps: {
    texturecraft: {
      intro:
        "A free app for painting 3D models, with **layers, masks and materials that wear at the edges**.",
      good: "**If you know Painter, the ideas carry over.** You work with layers and masks, and a generator can add wear along a model’s edges.",
      bad: "**It’s an early version.** Its makers call it an alpha and say the project format may change, so saved projects aren’t guaranteed to stay readable.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/camera-texturecraft.webp",
          alt: "A vintage camera with a tan strap in TextureCraft, with materials on the left, its flat layout beside it, and layers on the right",
        },
        {
          src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
          alt: "The camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
        },
        {
          src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
          alt: "A vintage camera with black leather, satin metal and a tan strap, rendered in TextureCraft",
        },
      ],
      review: {
        intro: "",
        good: [
          "**Wear can follow the edges.** Bake the model and let the edge-wear generator expose metal along sharp rims instead of painting each scratch by hand.",
          "**Paint across a seam in one stroke.** TextureCraft says the brush follows the surface across cuts in the flat texture without marking the far side of the model.",
          "**An agent can repeat a finish across several props.** TextureCraft lists baking maps, adding layers, painting and exporting as jobs for an agent. We finished the camera without one.",
        ],
        bad: [
          "**If an OBJ won’t open**, try File > New Project. That worked for us on Mac.",
          "**Project files can grow past 1 GB.** One user reported that a TextureCraft project with four large texture tiles and a couple of layers exceeded 1 GB.",
        ],
        quotes: [
          {
            emphasis: "difficult to discover and difficult to adjust precisely",
            text: "TextureCraft already provides several powerful brush adjustment workflows, but some of the most useful controls are difficult to discover and difficult to adjust precisely.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/texturecraft/issues/545",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is TextureCraft ready for paid work?",
            a: "**No, not as your only app.** Its makers call it an alpha and say the project format may change, so export your textures as you go.",
            sources: [
              [
                "TextureCraft’s roadmap",
                "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md",
              ],
            ],
          },
          {
            q: "Does TextureCraft need my model to be unwrapped first?",
            a: "**No.** It lays the model out flat for you if that hasn’t been done. For anything people will see up close, your own layout is still the safer choice.",
            sources: [
              [
                "TextureCraft’s documentation",
                "https://github.com/storytold/texturecraft/blob/v0.7.4/README.md",
              ],
            ],
          },
        ],
      },
    },
    armorpaint: {
      intro:
        "ArmorPaint lets you **paint directly on a model for a one-time $19 purchase**, or for free if you build it yourself.",
      good: "**You pay once.** Its manual covers layers, masks, pen pressure and Blender files. It also describes baking the maps that drive wear and dirt, and exporting for Unreal and Unity.",
      bad: "**The free route is for people who can build software.** The code is open, but the ready-made app costs $19.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/dragon-ship-armorpaint.webp",
          alt: "A carved dragon ship holding paintbrushes in ArmorPaint, with layers and materials on the right",
          source: "https://armorpaint.org/",
          width: 1920,
          height: 1080,
        },
        {
          src: "/store-preview/guides/substance-3d-painter/pilot-suit-armorpaint.webp",
          alt: "A blue pilot suit in ArmorPaint beside the connected blocks that make up its fabric",
          source: "https://armorpaint.org/",
          width: 1586,
          height: 900,
        },
      ],
      review: {
        intro:
          "ArmorPaint opens a model and you paint straight onto it. You can also build your own materials from connected blocks.",
        good: [
          "**You can paint in layers.** Use a mask to hide part of a finish without erasing it.",
          "**Bring in a Blender model.** Blender files sit alongside OBJ and FBX.",
          "**You can start without a flat layout.** ArmorPaint offers to unwrap the model for you.",
        ],
        bad: [
          "**Texture tiles share one resolution.** You can’t give a face more detail than the rest of a character by raising the resolution for just that tile.",
          "**Edge wear takes an extra step.** Bake a surface map and use it as a mask instead of picking a built-in wear generator.",
        ],
        quotes: [
          {
            emphasis: "a beautiful UI",
            text: "ArmorPaint, and it has a beautiful UI",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=26084254",
            kind: "good",
          },
          {
            emphasis: "feels pre pre alpha",
            text: "ArmorPaint feels pre pre alpha.",
            source: "Hacker News, 2023, before version 1.0",
            url: "https://news.ycombinator.com/item?id=35509621",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I get ArmorPaint for free?",
            a: "**Yes, if you build it from the source code.** You’ll need some comfort with developer tools. Otherwise it’s $19 once.",
            sources: [
              [
                "ArmorPaint’s download page",
                "https://armorpaint.org/download.html",
              ],
            ],
          },
        ],
      },
    },
    "material-maker": {
      intro:
        "A free app for **building materials from connected blocks**, which can also paint them onto a model.",
      good: "**Design a material and paint with it in one app.** Its previews show the material flat and on a model. It lists exports for Unity, Unreal and Godot.",
      bad: "**Building materials comes first.** If all you want is a brush and some layers, there’s more to learn before you start.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
        },
        {
          src: "/store-preview/guides/substance-3d-designer/material-maker-wood.webp",
          alt: "Material Maker 1.8 building a wood material, with Warp and Blend blocks connected in the middle, the block library on the left, and the wood grain on a rounded cube in the 3D preview at the bottom right",
        },
      ],
      review: {
        intro:
          "In Material Maker, you connect blocks to build a material, then paint with it. The app is built with Godot.\n\n**Check your bake on Mac.** Material Maker quit during a 4K ambient occlusion bake at default settings on both Macs we tried, leaving us without a map.",
        good: [
          "**You’re never short of a material.** If you can’t find the right mossy stone, you make one, change its color for the next level and keep going.",
          "**It costs nothing to find out.** It’s free from itch.io, so you can try it next to whichever painting app you choose.",
        ],
        bad: [
          "**It isn’t a full painting app.** Even a fan who prefers it to Substance 3D Designer says so. Use it for surfaces that repeat, and another app for a character’s face.",
          "**Blender users have a little more to do.** For Blender you get images only; a free add-on connects them in a few clicks.",
        ],
        quotes: [
          {
            emphasis: "it's not a full-fledged painting app",
            text: "MM has some manual painting capabilities, but it's not a full-fledged painting app.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36614669",
            kind: "bad",
          },
          {
            emphasis: "free and fabulous",
            text: "It's free and fabulous.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44663316",
            kind: "good",
          },
        ],
        questions: [
          {
            q: "Can Material Maker replace Substance 3D Painter by itself?",
            a: "**It depends on what you make.** For walls, floors and props with one repeating surface, it may be enough. For a model with many painted details, pair it with ArmorPaint or TextureCraft.",
            sources: [
              [
                "A user on Material Maker",
                "https://news.ycombinator.com/item?id=36614669",
              ],
              [
                "Material Maker’s manual",
                "https://rodzill4.github.io/material-maker/doc/",
              ],
            ],
          },
          {
            q: "Will a Material Maker material work straight away in my game engine?",
            a: "**It depends on the engine.** Unity and Godot take a finished material. For Unreal Engine 5, change one setting first, and then a script builds the material for you. In Unreal Engine 4 you connect it by hand.",
            sources: [
              [
                "Material Maker on exporting",
                "https://rodzill4.github.io/material-maker/doc/export.html",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "armorpaint",
      name: "ArmorPaint",
      icon: "armorpaint.png",
      href: "https://armorpaint.org/",
      action: "Visit ArmorPaint",
    },
    {
      id: "material-maker",
      name: "Material Maker",
      icon: "material-maker.png",
      href: "https://www.materialmaker.org/",
      action: "Visit Material Maker",
    },
  ],
  compatibility: {
    heading: "Can I keep working on my Painter projects?",
    table: {
      takeaway:
        "**Finish SPP projects in Painter** and keep the SPP files as the editable originals.",
      columns: ["Painter .spp in", "Layers after the move", "What to expect"],
      rows: [
        {
          app: "Substance 3D Painter",
          cells: [
            { status: "verified", text: "Native SPP" },
            { status: "verified", text: "Layers editable" },
            "Designer materials keep their sliders here. Adobe sells the Substance 3D Collection; Steam lists a one-time 2026 purchase with updates through March 2027.",
          ],
        },
        {
          app: "TextureCraft",
          cells: [
            { status: "missing", text: "0 of 12 opened" },
            {
              status: "missing",
              text: "Layers not kept, per its makers",
              source:
                "https://github.com/storytold/texturecraft/blob/v0.7.3/ROADMAP.md?plain=1#L17-L21",
            },
            "Its makers say a folder of texture maps imports as one fill layer, **leaving the original layers and masks behind**. We haven’t tried this with a Painter export.",
          ],
        },
        {
          app: "ArmorPaint",
          cells: [
            { status: "missing", text: "0 of 12 opened" },
            { status: "missing", text: "Model only" },
            "Opens the model from OBJ, FBX, Blender or glTF files instead of the Painter project. The ready-made app costs $19 once.",
          ],
        },
        {
          app: "Material Maker",
          cells: [
            { status: "missing", text: "0 of 12 opened" },
            { status: "missing", text: "Start again" },
            "Start with an unwrapped model. Material Maker opens only its own project formats, so you’ll have to recreate the layers.",
          ],
        },
      ],
    },
    body: "**Keep a copy of your finished textures** if you switch to TextureCraft. Its makers say the alpha’s project format may change, so a future release might not read your saved project.",
    evidence: {
      label: "TextureCraft’s plans for Painter files",
      href: "https://github.com/storytold/texturecraft/blob/v0.7.3/ROADMAP.md?plain=1#L17-L21",
    },
  },
};
