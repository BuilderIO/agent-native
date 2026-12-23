import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dPainterAlternatives: AlternativesGuide = {
  slug: "substance-3d-painter",
  lead: "Painting rust, scratches and worn leather straight onto a 3D model is a joy, and Substance 3D Painter made it normal. The price is what sends people looking.",
  overview:
    "TextureCraft follows Painter’s way of working closely, though it’s still an early version. ArmorPaint is past version 1.0 and costs $19 once, and Material Maker adds painting to a tool for building materials. **None of the three lists Painter projects among the files it opens**, so finish old work where you started it.",
  original: {
    intro:
      "Adobe’s app for painting materials onto 3D models, widely used for games and film.",
    good: "**Your layers stay editable, and so do the ones colleagues send you.** Materials made in Substance 3D Designer keep their sliders here.",
    bad: "**Buying it from Adobe means a bundle.** The Substance 3D Collection includes Painter and costs $59.99 a month. Steam is cheaper: $24.99 a month for the Indie plan, or $199.99 once for the 2026 version, with updates until March 2027. On Linux, buy it from Steam. Adobe lists Linux only for Steam and enterprise customers.",
    slides: [
      {
        src: "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
        alt: "A green painting machine with jars of color in Substance 3D Painter, with materials on the left and layers on the right",
        caption:
          "A painted machine in Substance 3D Painter, with its materials and layers. Adobe’s own picture.",
        source:
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
        width: 1300,
        height: 697,
      },
    ],
    review: {
      intro:
        "With Substance 3D Painter you turn your model around and paint straight onto it. Drop a rusty metal on a robot, and the rust finds the edges by itself. You build up layers much as you would in Photoshop, except that each one can also be shiny, rough or raised.",
      good: [
        "**You see the finished thing while you work.** People love painting on the model itself. One had spent years lining up flat images by trial and error before this.",
        "**There’s a lot of help around.** One person picks it because it has the most documentation.",
      ],
      bad: [
        "**It crashes, and people lose work.** One person has lost so many hours that they’re looking for another app.",
        "**Buying once can leave you behind.** Someone who owns the 2024 version couldn’t open a file that needed the 2025 version.",
        "**It can use a lot of memory.** One artist saw 31 of 32 GB in use with the 2023 version.",
      ],
      quotes: [
        {
          text: "Substance Painter is just so good.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44888987",
          kind: "good",
        },
        {
          text: "I bought Substance Painter 2024 two years ago and have been very happy with that purchase.",
          source: "Bluesky, 2025, on the Steam version",
          url: "https://bsky.app/profile/luridcodex.bsky.social/post/3m5yydjpr5c2t",
          kind: "good",
        },
        {
          text: "I love substance painter for a lot of convenience but learning the way it works has been a rollercoaster of twisted madman logic.",
          source: "Bluesky, 2023",
          url: "https://bsky.app/profile/ropnolc.bsky.social/post/3k54sxa533p2q",
          kind: "bad",
        },
        {
          text: "I kinda hate the brushes in substance painter. They dont blend properly and the stabilizer feels awful.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/feralfacade.bsky.social/post/3mb6uawz6i22y",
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
          a: "**Yes, on Steam.** The 2026 version is $199.99 in the US. You stay on that year’s version, so check which one your team uses before you buy.",
          sources: [
            ["Painter on Steam", "https://store.steampowered.com/app/4329260/"],
            [
              "One user on Painter",
              "https://bsky.app/profile/bnuy.ie/post/3lmtzeeld7c26",
            ],
          ],
        },
        {
          q: "Can I run Substance 3D Painter on Linux?",
          a: "**Yes, through Steam.** One person had to choose Steam’s older Linux setup and install a missing piece first, and then it ran fine.",
          sources: [
            ["Painter on Steam", "https://store.steampowered.com/app/4329260/"],
            [
              "Another user on Painter",
              "https://bsky.app/profile/voyvivika.com/post/3n4g5i5qdbk2g",
            ],
          ],
        },
        {
          q: "Is Substance 3D Painter good for painting by hand?",
          a: "**It depends how much of the look comes from your brush.** It’s at its best with materials and masks. One person dislikes how its brushes blend, and another got a fantastic result but called the process torture. Both mention 3DCoat for hand painting.",
          sources: [
            [
              "A user on Painter’s brushes",
              "https://bsky.app/profile/feralfacade.bsky.social/post/3mb6uawz6i22y",
            ],
            [
              "A user on hand painting in Painter",
              "https://bsky.app/profile/dcartcorner.bsky.social/post/3mkeizd5jkk2c",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    texturecraft: {
      intro:
        "A free app for painting 3D models, with layers, masks and materials that wear at the edges.",
      good: "**If you know Painter, the ideas carry over.** We imported a camera and used a mask to expose nickel along the lens rims. When we opened the finished project on Mac, the materials were on the left and the layers on the right, as in Painter.",
      bad: "**It’s an early version.** Its makers call it an alpha and say the project format may change. Keep a separate copy of your finished textures.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/camera-texturecraft.webp",
          alt: "A vintage camera with a tan strap in TextureCraft, with materials on the left, its flat layout beside it, and layers on the right",
          caption:
            "The camera in TextureCraft 0.7.4, with its materials, flat layout and layers.",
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
            "A gray camera in TextureCraft, with options for adding surface details on the left.",
          credit: {
            text: "Camera 01 by Rajil Jose Macatangay, Poly Haven, CC0",
            href: "https://polyhaven.com/a/Camera_01",
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
          },
        },
        {
          src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
          alt: "A vintage camera with black leather, satin metal and a tan strap, rendered in TextureCraft",
          caption:
            "The finished camera in TextureCraft, with a brown leather strap, black enamel and worn metal.",
        },
      ],
      review: {
        intro:
          "TextureCraft will look familiar if you’ve used Painter: materials on one side, your model in the middle, and layers on the other. You can open it in a browser before you install anything. It’s a few months old, and the rough spots are easy to find.",
        good: [
          "**Wear and scratches land where they should.** We gave it a camera with four parts. Each came in ready to paint, and the worn paint found the edges by itself.",
          "**Strokes don’t stop at the seams.** Its documentation says a stroke carries on across the places where the flat texture is cut, and won’t mark the far side of your model.",
          "**An AI agent can paint too.** The makers say it can use every menu item and tool, which helps if you have thirty crates to finish the same way.",
        ],
        bad: [
          "**It may crash on your computer.** One person says 0.7.3 crashes when they bring in a model. Try your own model before you plan around it.",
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
            a: "**No.** Its documentation says it lays the model out flat for you if that hasn’t been done. For anything people will see up close, your own layout is still the safer choice.",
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
          caption:
            "A brush holder shaped like a dragon ship in ArmorPaint, with its layers and materials. The maker’s own picture.",
          source: "https://armorpaint.org/",
          width: 1920,
          height: 1080,
        },
        {
          src: "/store-preview/guides/substance-3d-painter/pilot-suit-armorpaint.webp",
          alt: "A blue pilot suit in ArmorPaint beside the connected blocks that make up its fabric",
          caption:
            "A fabric in ArmorPaint, with the images that make it up. The maker’s own picture.",
          source: "https://armorpaint.org/",
          width: 1586,
          height: 900,
        },
      ],
      review: {
        intro:
          "ArmorPaint is tiny: a download of a few megabytes that you unpack and run. You drag in a model and start painting. Its manual says you can also build your own materials from connected blocks.",
        good: [
          "**$19 covers the updates too.** Its maker includes every update for free, so there’s no version to fall behind on.",
          "**It fits in with Blender.** Its manual says it opens Blender files and has a Blender set of shortcuts, so your hands don’t have to switch.",
          "**You can change how the model sits flat.** The manual describes an automatic layout and a basic editor for fixing it, all without leaving the app.",
        ],
        bad: [
          "**Its maker tells you to read the manual before you buy,** to learn which parts still need work. That’s fair warning, and good advice.",
          "**Layers confused one experienced user.** In 2023 they called ArmorPaint’s layers baffling and preferred an add-on they found for Blender. That was before version 1.0, so see for yourself.",
          "**One beginner wanted more tutorials.** They were struggling to learn the basics.",
        ],
        quotes: [
          {
            kind: "good",
            text: "All I wanted to do was drag and drop in 3D objects and color them and the software does that perfectly.",
            source: "Bluesky, 2024",
            url: "https://bsky.app/profile/miithrii.vtubers.social/post/3larkw5vurc2t",
          },
          {
            kind: "good",
            text: "In the end I was able to create a satisfactory fur brush that can be used for layering much like in other digital painting programs.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/hexacyclus.bsky.social/post/3motdmcgmbc2p",
          },
          {
            kind: "bad",
            text: "There needs to be more YouTube tutorials.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/ohmdragonlightning.bsky.social/post/3mkbmebik4s24",
          },
          {
            kind: "bad",
            text: "Tried ArmorPaint but it feels like my hands are tied with that software, so would love to see other alternatives pop up.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/nostalgianinja.com/post/3mdwcq6elnk2s",
          },
        ],
        questions: [
          {
            q: "Can I get ArmorPaint for free?",
            a: "**Yes, if you build it from the source code.** The ready-made download costs $19 once.",
            sources: [
              [
                "ArmorPaint’s download page",
                "https://armorpaint.org/download.html",
              ],
            ],
          },
          {
            q: "Does ArmorPaint run on an iPad?",
            a: "**Yes, but it’s experimental.** There’s an iOS version and an Android one, and the manual recommends a computer.",
            sources: [["ArmorPaint’s manual", "https://armorpaint.org/manual"]],
          },
        ],
      },
    },
    "material-maker": {
      intro:
        "A free app for building materials from connected blocks, which can also paint them onto a model.",
      good: "**Its manual says you can design a material and paint with it in one app.** Its previews show the material flat and on a model. It lists exports for Unity, Unreal and Godot.",
      bad: "**Building materials comes first.** If all you want is a brush and some layers, there’s more to learn before you start.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-painter/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
          caption:
            "A timbered brick wall in Material Maker 1.8. It’s one of the sample materials that come with the app.",
        },
      ],
      review: {
        intro:
          "Material Maker comes at texturing from the other end. You build a material by connecting blocks, then paint with it. It’s built with the Godot game engine.",
        good: [
          "**You’re never short of a material.** If you can’t find the right mossy stone, you make one, change its color for the next level and keep going.",
          "**Making textures can be fun.** One game maker only wanted help with bumpy surfaces, then found that making whole textures from scratch was fun.",
          "**It costs nothing to find out.** It’s free from itch.io, so you can try it next to whichever painting app you choose.",
        ],
        bad: [
          "**It isn’t a full painting app.** Even a fan who prefers it to Substance 3D Designer says so. Use it for surfaces that repeat, and another app for a character’s face.",
          "**Blender users have a little more to do.** Its manual says you get images only, and a free Blender add-on can connect them in a few clicks.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Surprisingly I found it much easier and enjoyable to use.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36614669",
          },
          {
            kind: "good",
            text: "I honestly only got Material Maker to help me out with making some normal maps but it turns out making your own textures from scratch is actually pretty fun",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/youmegravity.itch.io/post/3myhiq3lzws2m",
          },
          {
            kind: "bad",
            text: "It also crashes or bugs out and needs restarting too often.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/ninealex.bsky.social/post/3mqjktlizks2y",
          },
          {
            kind: "bad",
            text: "materials in Material Maker always feel flat and muted due to their default lighting for the preview mesh.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/alapidis.bsky.social/post/3mcuup64e3k2y",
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
            a: "**It depends on the engine.** Its manual says Unity and Godot get a finished material. For Unreal Engine 5 you change one setting first, and then a script builds the material for you. In Unreal Engine 4 you connect it by hand.",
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
    body: "**Plan to finish them in Painter.** TextureCraft’s makers say it can’t open or save SPP files. ArmorPaint and Material Maker open only their own projects.\n\nSubstance 3D Painter keeps your layers editable. Hold on to the SPP and a compatible version of Painter. TextureCraft can import a folder of texture maps as a single fill layer, according to its makers. That leaves the original layers and masks behind. We haven’t tried this with a Painter export. ArmorPaint opens the model itself, from OBJ, FBX, Blender or glTF files. Material Maker keeps its own kind of project, so you’d start again from the model.\n\nA newer Painter file may not open in an older Painter either. Keep that in mind before a subscription ends.",
    evidence: {
      label: "TextureCraft’s plans for Painter files",
      href: "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md",
    },
  },
  credits: [
    {
      text: "Camera 01 by Rajil Jose Macatangay, Poly Haven",
      href: "https://polyhaven.com/a/Camera_01",
      license: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  ],
};
