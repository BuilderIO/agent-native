import { clipSlide, materialcraftAtomic } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dDesignerAlternatives: AlternativesGuide = {
  slug: "substance-3d-designer",
  credits: [
    {
      text: "Material Maker picture: This is one of the sample materials that come with Material Maker 1.8.",
    },
    {
      text: "MaterialCraft pictures: This is MaterialCraft 0.5.0 on Mac, rendered with MaterialCraft’s command-line tool on a Mac.",
    },
  ],
  lead: "Substance 3D Designer lets you build a brick wall from math, then change your mind about the bricks. That freedom comes from its huge set of ready-made parts, and the free apps have libraries of their own.",
  overview:
    "Material Maker has the longer track record, with public versions since 2018. MaterialCraft looks more like Designer, but **it is new (first released November 2026) and some detailed materials stop with an error**.",
  original: {
    intro:
      "Adobe’s app for building materials you can keep adjusting, from cobblestones to fabric.",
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
      good: "**You can start with patterns and noises instead of making your own.** Its library lists them beside your blocks, and the previews show the result flat and on a model. It exports for Unity, Unreal and Godot, and can paint your material onto a 3D model.",
      bad: "**You’d start your Designer materials again.** Its documentation doesn’t list Designer’s files among those it opens. For Blender, its manual says it exports the images and you connect them yourself.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
          caption:
            "This is one of the sample materials that come with Material Maker 1.8.",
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
        "A free app laid out like Designer, with a large library and a lot still being finished.",
      good: "**Your Designer habits carry over.** MaterialCraft’s guide describes how to search for a block, connect it and adjust it in a panel on the right.",
      bad: "**Check fine detail at the size you need.** Dirt 4 gave us an error at 1024 pixels in MaterialCraft’s Mac command-line tool. Try a smaller pattern before committing to a large surface.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
          alt: "A glazed green tile in MaterialCraft, with its connected blocks at the top, the tile on a rounded cube and one of its images below",
          caption: "This is MaterialCraft 0.5.0 on Mac.",
        },
        clipSlide(materialcraftAtomic),
        {
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "A glazed green tile material on a preview ball, rendered in MaterialCraft",
          caption: "Rendered with MaterialCraft’s command-line tool on a Mac.",
        },
      ],
      review: {
        intro:
          "MaterialCraft is only weeks old. Keep a backup of your Designer projects.",
        good: [
          "**Your habits carry over.** Its documentation describes the same way of working: search for a block with the space bar, connect it, and adjust it in a panel on the right.",
          "**Most library items rendered at 1024 pixels.** MaterialCraft’s Mac command-line tool rendered 163 of 180 patterns, noises and materials at that size.",
          "**An AI agent can build a material for you.** Its commands are open to an agent, so describe a surface and then change the blocks yourself.",
        ],
        bad: [
          "**Some ready-made noises break at larger sizes.** A pattern that looks right in a small preview can fail when you increase the resolution.",
          "**The project page shows an earlier library.** Check the current list before counting on a particular material.",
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
            a: "**No, it means the block failed.** Some noises hit a built-in limit. One user reported that Dirt 4 worked at 512 pixels and failed at 1024. Try a smaller size or a different noise.",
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
            a: "**No.** TextureCraft’s guide says you can adjust a linked material in its desktop app, but only if MaterialCraft is installed too. Painter can’t read the file, so send finished images to anyone who doesn’t have both apps.",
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
        "Take one copy to the new app and back before you move a library.",
      columns: ["Designer SBS in", "Back into Designer", "What to expect"],
      rows: [
        {
          app: "Substance 3D Designer",
          cells: [
            { status: "verified", text: "Native SBS" },
            { status: "verified", text: "Nothing to convert" },
            "SBSAR files carry sliders into other apps, not the building steps. Ask for the SBS project when the build itself must change.",
          ],
        },
        {
          app: "MaterialCraft",
          cells: [
            { status: "verified", text: "12 of 12 opened" },
            { status: "partial", text: "7 of 12 kept our change" },
            "MaterialCraft’s web edition opened all 12 projects. Seven copies reopened in Designer without repair and kept our change. Both AI readers agreed that four of those seven looked right. The other five projects, all metals built from the same blocks, lost our change and the connections between blocks. MaterialCraft’s makers don’t promise every change will transfer.",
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
    body: "**Work on a copy and keep the original SBS file with its resources folder.** Check the level of detail when you reopen a project. Two copies showed finer detail, and MaterialCraft saved a size of 1024 pixels where the originals specified none.",
    evidence: {
      label: "Adobe on SBSAR files",
      href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    },
  },
};
