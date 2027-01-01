import { clipSlide, materialcraftAtomic } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dDesignerAlternatives: AlternativesGuide = {
  slug: "substance-3d-designer",
  lead: "Does the next artist need to **adjust the material**, or just use the finished textures?",
  quickTake:
    "Keep **Substance 3D Designer** if artists need your sliders in Painter.\nTry **MaterialCraft** for familiar controls and finished images. Keep your original SBS files safe because edits can disappear.\nChoose **Material Maker** for new game materials. It can’t open Designer projects.",
  overview:
    "Material Maker has published versions since 2018. MaterialCraft looks more like Designer, but it first shipped in November 2026 and some detailed materials stop with an error.",
  original: {
    intro:
      "Adobe’s app for **building materials you can keep adjusting**, from cobblestones to fabric.",
    good: "**You can hand someone a material with sliders on it.** They change the wear or color in Substance 3D Painter and other apps without seeing how it was built.",
    bad: "**It takes real time to learn, and buying it from Adobe means a bundle.** The Substance 3D Collection costs $59.99 a month. On Steam, the Indie plan with Designer and Painter is $24.99 a month, or you can buy the 2026 version for $199.99, with updates until March 2027.",
    slides: [
      {
        src: "/store-preview/guides/substance-3d-designer/stone-designer.webp",
        alt: "A stone material in Substance 3D Designer, shown as connected blocks, on a cylinder and as a flat image",
        source:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/home",
      },
    ],
    review: {
      intro:
        "Substance 3D Designer builds materials from connected blocks instead of brush strokes, so **changing a step near the start updates everything after it**. Complex graphs take discipline to keep readable.",
      good: [
        "**Change the pattern later.** You can resize it without redoing the wear you added on top.",
        "**Your materials keep their controls in Painter.** Whoever paints with your material can still move the sliders you chose to share.",
      ],
      bad: [
        "**Name and group your blocks** as you go. Complex materials take time to build, and it’s easy to lose track of the connections.",
        "**Adobe sells it only as part of a subscription.** Steam still sells a one-time version.",
      ],
      quotes: [
        {
          emphasis: "really liked the approach",
          text: "I've done a bit of texturing with Substance Designer and really liked the approach, just not been doing this kind of 3D work lately.",
          source: "Hacker News, July 4, 2021",
          url: "https://news.ycombinator.com/item?id=27733108",
          kind: "good",
        },
        {
          emphasis: "A LOT of effort",
          text: "Truthfully it takes A LOT of effort to create complex materials in SD.",
          source: "Blender Artists, 2017",
          url: "https://blenderartists.org/t/substance-designer-fall-update-is-out-tons-of-new-texture-making-features/697659/6",
          kind: "bad",
        },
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
        "A free app where you connect building blocks to make a material and **see it on a model as you work**.",
      good: "**You can start with patterns and noises instead of making your own.** Its library lists them beside your blocks, and the previews show the result flat and on a model. It exports for Unity, Unreal and Godot, and can paint your material onto a 3D model.",
      bad: "**Plan to rebuild Designer materials.** Material Maker opens only its own project formats. For Blender, export the images and connect them yourself.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
        },
        {
          src: "/store-preview/guides/substance-3d-designer/material-maker-wood.webp",
          alt: "Material Maker 1.8 building a wood material, with Warp and Blend blocks connected in the middle, the block library on the left, and the wood grain on a rounded cube in the 3D preview at the bottom right",
        },
      ],
      review: {
        intro:
          "Material Maker is built on the same idea as Designer: connect a pattern to a color or a noise and watch the result on a model. It’s built with the Godot game engine. One person found it easier and more enjoyable than Designer.",
        good: [
          "**See the pattern on a model as you work.** Material Maker shows the flat image alongside it, so you can spot a repeat that looks odd around a corner.",
        ],
        bad: [
          "**Painter won’t get your sliders.** Material Maker doesn’t make the SBSAR files Designer hands over, so whoever paints with your material gets finished images.",
          "**Its painting is basic.** You can paint on a model, but a fan says it’s not a full painting app. Plan on a second app for detailed work.",
        ],
        quotes: [
          {
            emphasis: "much easier and enjoyable to use",
            text: "Surprisingly I found it much easier and enjoyable to use.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36614669",
            kind: "good",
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
            q: "Can I use Material Maker in my game workflow?",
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
    materialcraft: {
      intro:
        "MaterialCraft suits Designer users who want **familiar controls and a library of patterns to adapt**.",
      good: "**Your Designer habits carry over.** MaterialCraft’s guide describes how to search for a block, connect it and adjust it in a panel on the right.",
      bad: "**Some blocks fail at higher resolutions.** A pattern that previews well at a small size can stop with an error when you raise the resolution.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
          alt: "A glazed green tile in MaterialCraft, with its connected blocks at the top, the tile on a rounded cube and one of its images below",
        },
        clipSlide(materialcraftAtomic),
        {
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "A glazed green tile material on a preview ball, rendered in MaterialCraft",
        },
      ],
      review: {
        intro:
          "Even a Designer project that opens in MaterialCraft can lose your edits and block connections on the way back.",
        good: [
          "**Find a block quickly.** MaterialCraft’s guide says you can press the space bar to search for a block, connect it and adjust it in the panel on the right.",
          "**Start with a library pattern.** Most patterns rendered cleanly, though some failed when we asked for a more detailed image.",
          "**An AI agent can build a material for you.** Its commands are open to an agent, so describe a surface and then change the blocks yourself.",
        ],
        bad: [
          "**Some ready-made noises break at larger sizes.** A pattern that looks right in a small preview can fail when you increase the resolution.",
          "**The project page shows an earlier library.** Its listing hasn’t kept up with the current set of materials.",
        ],
        quotes: [
          {
            emphasis: "fail at higher scales",
            text: "…some library noises fail at higher scales",
            source: "GitHub, 2026, on version 0.5",
            url: "https://github.com/storytold/materialcraft/issues/548",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is a bright pink block in MaterialCraft my mistake?",
            a: "**Probably not.** You may have hit a built-in limit. One user reported that Dirt 4 worked at 512 pixels and failed at 1024. Try lowering the resolution or switching noises. A smaller size doesn’t always fix it.",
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
            q: "Can I share the sliders without MaterialCraft?",
            a: "**Your teammate needs both desktop apps** to adjust a linked material in TextureCraft. MaterialCraft has to be installed on the same computer. Painter can’t read the file, so send finished images to anyone who doesn’t have both apps.",
            sources: [
              [
                "MaterialCraft’s documentation",
                "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
              ],
              [
                "TextureCraft’s guide to linked materials",
                "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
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
    table: {
      takeaway:
        "**Keep your original SBS files.** MaterialCraft opened every project we tried, but nearly half lost our edit and their block connections back in Designer. Material Maker can’t open SBS files.",
      columns: ["Designer SBS in", "Back into Designer", "What to expect"],
      rows: [
        {
          app: "Substance 3D Designer",
          cells: [
            { status: "verified", text: "Native SBS" },
            { status: "verified", text: "Nothing to convert" },
            "SBSAR files carry sliders into other apps, not the building steps. **Ask for the SBS project** when the build itself must change.",
          ],
        },
        {
          app: "MaterialCraft",
          cells: [
            { status: "verified", text: "12 of 12 opened" },
            { status: "partial", text: "7 of 12 kept edits" },
            "The files that lost our edit and their block connections were metals built from the same blocks. Even when an edit survived, the material could look different in Designer.",
          ],
        },
        {
          app: "Material Maker",
          cells: [
            { status: "missing", text: "SBS not listed" },
            { status: "missing", text: "No SBS files to send back" },
            "Its code loads only its own two project types. Rebuild materials there; exports for Unity, Unreal and Godot are listed in its manual.",
          ],
        },
      ],
    },
    body: "If a material looks different in Designer, **check its resolution**. When the original left the size blank, MaterialCraft saved a larger size than Designer uses by default. Our stone and rust came back with finer detail.",
    evidence: {
      label: "Adobe on SBSAR files",
      href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    },
  },
};
