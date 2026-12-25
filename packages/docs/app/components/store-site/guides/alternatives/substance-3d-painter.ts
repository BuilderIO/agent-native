import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dPainterAlternatives: AlternativesGuide = {
  slug: "substance-3d-painter",
  lead: "Painting rust, scratches and worn leather straight onto a 3D model is a joy, and Substance 3D Painter made it normal. The price is what sends people looking.",
  overview:
    "TextureCraft puts materials, model and layers where Painter users expect them, but it is still early and its file format may change. ArmorPaint costs $19 once and is past 1.0. Material Maker builds the material first and paints second. Existing Painter projects stay editable only in Painter, because none of the three alternatives lists its SPP files.",
  original: {
    intro:
      "Adobe’s app for painting materials onto 3D models, widely used for games and film.",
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
        "With Substance 3D Painter you turn your model around and paint straight onto it. Drop a rusty metal on a robot, and the rust finds the edges by itself. You build up layers much as you would in Photoshop, except that each one can also be shiny, rough or raised. The one-time purchase on Steam covers Painter 2026.",
      good: [
        "**Reuse a finish across props.** A mask can follow the edges of each model so you don’t have to paint every scratch.",
        "**Adjust materials from Designer.** The sliders the author shares stay available in Painter.",
      ],
      bad: [
        "**The one-time purchase has an update cutoff.** Steam lists feature updates for Painter 2026 through March 2027.",
      ],
      quotes: [
        {
          text: "Substance Painter is just so good.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44888987",
          kind: "good",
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
        "A free app for painting 3D models, with layers, masks and materials that wear at the edges.",
      good: "**If you know Painter, the ideas carry over.** With TextureCraft’s command-line tool, we used a mask to show nickel along a camera’s lens rims. When we opened the finished project on Mac, the materials were on the left and the layers on the right, as in Painter.",
      bad: "**It’s an early version.** Its makers call it an alpha and say the project format may change. Keep a separate copy of your finished textures.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/camera-texturecraft.webp",
          alt: "A vintage camera with a tan strap in TextureCraft, with materials on the left, its flat layout beside it, and layers on the right",
          caption: "This is TextureCraft 0.7.4 on Mac.",
          credit: {
            text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
            href: "https://polyhaven.com/a/Camera_01",
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
          },
        },
        {
          src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
          alt: "The camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
          caption: "This is TextureCraft on Mac.",
          credit: {
            text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
            href: "https://polyhaven.com/a/Camera_01",
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
          },
        },
        {
          src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
          alt: "A vintage camera with black leather, satin metal and a tan strap, rendered in TextureCraft",
          caption: "Rendered with TextureCraft’s command-line tool.",
          credit: {
            text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
            href: "https://polyhaven.com/a/Camera_01",
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
          },
        },
      ],
      review: {
        intro:
          "TextureCraft will look familiar if you’ve used Painter: materials on one side, your model in the middle, and layers on the other. Get installs the web edition.",
        good: [
          "**Wear and scratches land where they should.** In TextureCraft’s command-line tool, we used a mask to show metal around a camera lens.",
          "**Strokes don’t stop at the seams.** A stroke carries on across the places where the flat texture is cut, and won’t mark the far side of your model.",
          "**An AI agent can paint too.** It can use every menu item and tool, which helps if you have thirty crates to finish the same way.",
        ],
        bad: [
          "**Check that your model opens.** On our Mac, opening an OBJ file directly failed in TextureCraft 0.7.3. Choosing it from File > New Project worked.",
          "**Projects can get huge.** In version 0.3, one model with a couple of layers made a file of more than 1 GB.",
        ],
        quotes: [
          {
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
        "An open source painting app that reached version 1.0 in 2026 after eight years in the making.",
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
          "Drag a model into ArmorPaint and start painting. You can also build your own materials from connected blocks.",
        good: [
          "**You can paint in layers.** Use a mask to hide part of a finish without erasing it.",
          "**Bring in a Blender model.** Blender files sit alongside OBJ and FBX.",
          "**You can start without a flat layout.** ArmorPaint offers to unwrap the model for you.",
        ],
        bad: [
          "**Texture tiles share one resolution.** You can’t give a face more detail than the rest of a character by raising the resolution for just that tile.",
          "**Edge wear takes extra work.** To brighten just the edges, bake a map of the surface and use it as a mask. That worked on a shoe in ArmorPaint on Linux.",
        ],
        quotes: [
          {
            text: "ArmorPaint, and it has a beautiful UI",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=26084254",
            kind: "good",
          },
          {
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
        "A free app for building materials from connected blocks, which can also paint them onto a model.",
      good: "**Design a material and paint with it in one app.** Its previews show the material flat and on a model. It lists exports for Unity, Unreal and Godot.",
      bad: "**Building materials comes first.** If all you want is a brush and some layers, there’s more to learn before you start.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
          caption:
            "This is one of the sample materials that come with Material Maker 1.8.",
        },
      ],
      review: {
        intro:
          "Material Maker comes at texturing from the other end. You build a material by connecting blocks, then paint with it. It’s built with the Godot game engine.",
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
            text: "MM has some manual painting capabilities, but it's not a full-fledged painting app.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36614669",
            kind: "bad",
          },
          {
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
        "Finish SPP projects in Painter and keep the SPP files as the editable originals.",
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
            { status: "missing", text: "Can’t read .spp" },
            { status: "unknown", text: "Fill-layer import untried" },
            "Its makers say a folder of texture maps imports as one fill layer, leaving the original layers and masks behind. We haven’t tried this with a Painter export.",
          ],
        },
        {
          app: "ArmorPaint",
          cells: [
            { status: "missing", text: ".spp not listed" },
            { status: "missing", text: "Model only" },
            "Opens the model from OBJ, FBX, Blender or glTF files instead of the Painter project. The ready-made app costs $19 once.",
          ],
        },
        {
          app: "Material Maker",
          cells: [
            { status: "missing", text: "Own formats only" },
            { status: "missing", text: "Start again" },
            "Its code loads only its own two project types, so a Painter project starts again from the model in its own format.",
          ],
        },
      ],
    },
    body: "**Keep exporting textures as you go** with TextureCraft, and keep a separate copy of finished work while its format may still change. Hold on to the SPP and a copy of Painter.",
    evidence: {
      label: "TextureCraft’s plans for Painter files",
      href: "https://github.com/storytold/texturecraft/blob/v0.7.3/ROADMAP.md?plain=1#L17-L21",
    },
  },
  credits: [
    {
      text: "Camera 01 by Rajil Jose Macatangay, Poly Haven",
      href: "https://polyhaven.com/a/Camera_01",
      license: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
    {
      text: "TextureCraft pictures: This is TextureCraft 0.7.4 on Mac, and Mac pictures rendered and baked with its command-line tool.",
    },
    {
      text: "Material Maker picture: This is one of the sample materials that come with Material Maker 1.8.",
    },
  ],
};
