import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dDesignerAlternatives: AlternativesGuide = {
  slug: "substance-3d-designer",
  lead: "Substance 3D Designer lets you build a brick wall from math, then change your mind about the bricks. That freedom comes from its huge set of ready-made parts, and the free apps have libraries of their own.",
  overview:
    "Material Maker has the longer track record, with public versions since 2018. MaterialCraft looks more like Designer and lists more ready-made blocks, but **it first came out in November 2026, and some detailed materials stop with an error**.",
  original: {
    intro:
      "Adobe’s app for building materials you can keep adjusting, from cobblestones to fabric.",
    good: "**You can hand someone a material with sliders on it.** They change the wear or color in Substance 3D Painter and other apps without seeing how it was built.",
    bad: "**It takes real time to learn, and buying it from Adobe means a bundle.** The Substance 3D Collection costs $59.99 a month. On Steam, the Indie plan with Designer and Painter is $24.99 a month, or you can buy the 2026 version for $199.99, with updates until March 2027.",
    slides: [
      {
        src: "/store-preview/guides/substance-3d-designer/stone-designer.webp",
        alt: "A stone material in Substance 3D Designer, shown as connected blocks, on a cylinder and as a flat image",
        caption:
          "A stone wall in Substance 3D Designer: the blocks that build it, the result on a model, and the flat image. Adobe’s own picture.",
        source:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/home",
      },
    ],
    review: {
      intro:
        "In Substance 3D Designer you never paint a brick wall. You connect blocks: one makes the brick pattern, another chips the edges, another adds dirt. Change a block near the start and everything after it follows. It’s satisfying when it works and bewildering when the web of lines gets big.",
      good: [
        "**Nothing you make is final.** Change the size of the pattern a week later, and the wear you added on top stays.",
        "**Your materials keep their controls in Painter.** Whoever paints with your material can still move the sliders you chose to share.",
      ],
      bad: [
        "**Big materials take work.** One artist says complex materials take a lot of effort to make. Name and group your blocks from the start.",
        "**Adobe sells it only as part of a subscription.** Steam still sells a one-time version.",
      ],
      link: [
        "Visit Substance 3D Designer",
        "https://www.adobe.com/products/substance3d/apps/designer.html",
      ],
      questions: [
        {
          q: "Can I buy Substance 3D Designer once?",
          a: "**Yes, on Steam.** The 2026 version is $199.99 in the US. Adobe’s own site sells it as part of a subscription.",
          sources: [
            [
              "Designer on Steam",
              "https://store.steampowered.com/app/4329280/",
            ],
            [
              "Adobe on Designer",
              "https://www.adobe.com/products/substance3d/apps/designer.html",
            ],
          ],
        },
        {
          q: "Does Substance 3D Designer work on Linux?",
          a: "**Yes, through Steam.** Steam lists a Linux version.",
          sources: [
            [
              "Designer on Steam",
              "https://store.steampowered.com/app/4329280/",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    "material-maker": {
      intro:
        "A free app where you connect building blocks to make a material and see it on a model as you work.",
      good: "**You can start with patterns and noises instead of making your own.** Its library lists them beside your blocks, and the previews show the result flat and on a model. Its manual says it exports for Unity, Unreal and Godot, and can paint your material onto a 3D model.",
      bad: "**You’d start your Designer materials again.** Its documentation doesn’t list Designer’s files among those it opens. For Blender, its manual says it exports the images and you connect them yourself.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
          caption:
            "A timbered brick wall in Material Maker 1.8. It’s one of the sample materials that come with the app.",
        },
      ],
      review: {
        intro:
          "Material Maker is built on the same idea as Designer. You drop in a pattern, connect it to a color or a noise, and watch the result on a model. It’s built with the Godot game engine. One person found it easier and more enjoyable than Designer.",
        good: [],
        bad: [
          "**Painter won’t get your sliders.** Material Maker doesn’t make the SBSAR files Designer hands over, so whoever paints with your material gets finished images.",
          "**Its painting is basic.** You can paint on a model, but a fan says it’s not a full painting app. Plan on a second app for detailed work.",
        ],
        quotes: [
          {
            text: "Surprisingly I found it much easier and enjoyable to use.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36614669",
            kind: "good",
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
            q: "Is Material Maker free if it costs money on Steam?",
            a: "**Yes.** You can download it free from itch.io or GitHub. The $14.99 Steam version is there if you’d like to support the project.",
            sources: [
              [
                "Material Maker downloads",
                "https://rodzilla.itch.io/material-maker",
              ],
              [
                "Material Maker on Steam",
                "https://store.steampowered.com/app/4110830/",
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
    materialcraft: {
      intro:
        "A free app laid out like Designer, with a large library and a lot still being finished.",
      good: "**It can rebuild a Designer project from its SBS file.** More than half of the shared materials we opened gave usable images. The window is laid out like Designer’s too.",
      bad: "**Detailed materials can stop with an error.** A bark and a stone floor did, and some wood planks were still running after seven minutes. Colors from a Designer project can also come out pale until you change one export setting.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp",
          alt: "A glazed green tile in MaterialCraft, with its connected blocks at the top, the tile on a rounded cube and one of its images below",
          caption:
            "A glazed tile in MaterialCraft 0.5.0, with its connected blocks at the top.",
        },
        {
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "A glazed green tile material on a preview ball, rendered in MaterialCraft",
          caption:
            "A glazed tile built from connected blocks in MaterialCraft.",
        },
      ],
      review: {
        intro:
          "MaterialCraft puts things where Designer users expect them: a library on the left, connected blocks in the middle and the model beside them. It’s only weeks old. You’ll recognize how it works long before you can rely on it.",
        good: [
          "**Your habits carry over.** Its documentation describes the same way of working: search for a block with the space bar, connect it, and adjust it in a panel on the right.",
          "**Most of its library works.** At a common texture size, 163 of its 180 ready-made patterns, noises and materials worked for us.",
          "**An AI agent can build a material for you.** The makers say an agent can use every command in the app, so you can describe a surface and then change the blocks yourself.",
        ],
        bad: [
          "**Bought SBS files are still hit and miss.** In version 0.5, one owner’s test material worked at 512 pixels, though too bright, and failed at 1024.",
          "**Some ready-made noises break at larger sizes.** Dirt 4, for example, shows an error above 512 pixels, and most game textures are larger than that.",
          "**Its future shape isn’t settled.** The makers have already replaced the whole library once. The materials pictured on its project page came from the old one.",
        ],
        quotes: [
          {
            text: "…some library noises fail at higher scales",
            source: "GitHub, 2026, on version 0.5",
            url: "https://github.com/storytold/materialcraft/issues/548",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is a bright pink block in MaterialCraft my mistake?",
            a: "**No, it means the block failed.** Some noises hit a built-in limit. Dirt 4 works at 512 pixels and fails at 1024, so try a smaller size or a different noise.",
            sources: [
              [
                "MaterialCraft issue 409",
                "https://github.com/storytold/materialcraft/issues/409",
              ],
              [
                "MaterialCraft issue 548",
                "https://github.com/storytold/materialcraft/issues/548",
              ],
            ],
          },
          {
            q: "Can someone adjust my MaterialCraft material without MaterialCraft?",
            a: "**Yes, but only in TextureCraft’s desktop app.** The makers say your sliders stay live there. Painter can’t read the file, so send finished images to anyone who uses it.",
            sources: [
              [
                "MaterialCraft’s documentation",
                "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
              ],
              [
                "TextureCraft’s roadmap",
                "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "material-maker",
      name: "Material Maker",
      icon: "material-maker.png",
      href: "https://www.materialmaker.org/",
      action: "Visit Material Maker",
    },
  ],
  compatibility: {
    heading: "Can I bring my Designer projects?",
    body: "**Open a copy, and trust your eyes more than the file name.** A material can open and still look different. MaterialCraft gave us usable images from five of the eight shared SBS projects we tried. Two stopped with an error and one didn’t finish. Its makers don’t promise that a project survives the trip there and back, so don’t delete the original. Material Maker doesn’t list SBS projects among the files it opens, so you’d rebuild them.\n\nA published SBSAR is different. It holds the sliders, not the steps, so ask for the SBS project if you need to change how a material was built.",
    evidence: {
      label: "Adobe on SBSAR files",
      href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    },
  },
};
