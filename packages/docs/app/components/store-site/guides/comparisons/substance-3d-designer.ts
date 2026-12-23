import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dDesigner: GuideData = {
  slug: "substance-3d-designer",
  feedback: [
    {
      name: "Substance 3D Designer",
      love: "Building from connected blocks, and the materials that come out. One person had forgotten how much they love working this way.",
      miss: "A way to own it without Adobe comes up often. One person loves how it works but hates that it’s Adobe. Others find large projects hard to follow, and one found complex ones very slow back in 2017.",
      quotes: [
        {
          text: "forgot how much I love procedural workflows",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/skaldaxe.bsky.social/post/3m5x3nqa6z22n",
        },
        {
          text: "I love how Substance Designer works, but hate that it's Adobe.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/binbun3d.bsky.social/post/3mcxkmvxw4226",
        },
        {
          text: "Truthfully it takes A LOT of effort to create complex materials in SD.",
          source: "Blender Artists, 2017",
          href: "https://blenderartists.org/t/substance-designer-fall-update-is-out-tons-of-new-texture-making-features/697659/6",
        },
      ],
    },
    {
      name: "MaterialCraft",
      miss: "Fewer limits on fine detail. On its bug tracker, someone who retried a purchased Designer project on version 0.5.0 wrote that most of the problems were fixed, and it worked at 512 pixels. It still failed at 1024, a normal size for that material. Another found that some noises fail at higher scales.",
    },
    {
      name: "Material Maker",
      love: "One person who left Designer for it loves the field texture they made, and being a step further from Adobe.",
    },
  ],
  grid: {
    apps: ["Substance 3D Designer", "MaterialCraft"],
    rows: [
      {
        id: "publish-sbsar",
        name: "Publishing SBSAR",
        values: ["verified", "missing"],
        note: "MaterialCraft saves its own MCMAT file instead. Its makers list TextureCraft as the app that reads it.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
        ],
        tested: [1],
      },
      {
        id: "outside-fonts",
        name: "Your own fonts",
        values: ["verified", "partial"],
        note: "MaterialCraft uses a font saved with the project, but has no command to add one. If the font is missing, it uses a plain one and doesn’t warn you.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/resources/font-resource",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/crates/formats/tests/font_fallback.rs",
        ],
        tested: [1],
      },
      {
        id: "sbs-projects",
        name: "Opening SBS projects",
        values: ["verified", "partial"],
        note: "Five of the eight shared projects we opened in MaterialCraft gave usable images. Colors may need a different export setting, and its makers don’t promise that every project survives.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
          "https://github.com/storytold/materialcraft/issues/376#issuecomment-7606990116",
        ],
        tested: [1],
      },
      {
        id: "adjust-in-painter",
        name: "Adjusting a material in a painting app",
        values: ["verified", "partial"],
        note: "Designer’s sliders work in Substance 3D Painter. MaterialCraft’s work in TextureCraft’s desktop app, but the browser edition of TextureCraft only shows them.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/exposing-a-parameter",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/engine/tests/it/materialcraft_link.rs",
        ],
      },
      {
        id: "ready-made-blocks",
        name: "Ready-made patterns and noises",
        values: ["verified", "partial"],
        note: "MaterialCraft has a large library. Of its 180 patterns, noises and finished materials, 163 worked with its command-line tool. The rest showed an error or were still running after a minute.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/node-library/texture-generators/texture-generators",
          "https://github.com/storytold/materialcraft/issues/548",
        ],
        tested: [1],
      },
      {
        id: "svg-artwork",
        name: "SVG artwork",
        values: ["partial", "partial"],
        note: "Both leave out an SVG’s text unless you turn it into shapes first. Designer also doesn’t support gradients, and MaterialCraft leaves out linked pictures.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/resources/vector-graphics-svg-resource/vector-graphics-svg-resource",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
        ],
        tested: [1],
      },
      {
        id: "image-export",
        name: "Exporting finished images",
        values: ["verified", "verified"],
        note: "Both save PNG, TGA, EXR and more. In a browser, MaterialCraft downloads all the images in one ZIP.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/exporting-bitmaps",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
        ],
        tested: [1],
      },
      {
        id: "connected-blocks",
        name: "Building materials from connected blocks",
        values: ["verified", "verified"],
        note: "Both work the same way: connect blocks from left to right.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/substance-compositing-graphs",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
        ],
        tested: [1],
      },
      {
        id: "3d-preview",
        name: "Preview on a 3D model",
        values: ["verified", "verified"],
        note: "Both show the material on a model as you work.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/workspace/3d-view/3d-view",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
        ],
        tested: [1],
      },
      {
        id: "blur",
        name: "Blur",
        values: ["verified", "verified"],
        note: "Soften an image or a mask.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/blur",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
        ],
        tested: [1],
      },
      {
        id: "directional-blur",
        name: "Blur in one direction",
        values: ["verified", "verified"],
        note: "Soften detail along an angle you choose.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/directional-blur",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
        ],
        tested: [1],
      },
      {
        id: "sharpen",
        name: "Sharpen",
        values: ["verified", "verified"],
        note: "Bring out fine detail.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/sharpen",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
        ],
        tested: [1],
      },
      {
        id: "channel-shuffle",
        name: "Rearranging color channels",
        values: ["verified", "verified"],
        note: "Pack several masks into one image.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/channel-shuffle",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
        ],
        tested: [1],
      },
      {
        id: "pixel-functions",
        name: "Writing your own pixel functions",
        values: ["verified", "verified"],
        note: "Calculate every pixel yourself.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/pixel-processor",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
        ],
      },
      {
        id: "value-functions",
        name: "Writing your own value functions",
        values: ["verified", "verified"],
        note: "Calculate a single value and use it anywhere.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/value-processor",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
        ],
      },
      {
        id: "fx-maps",
        name: "FX-Maps",
        values: ["verified", "verified"],
        note: "Scatter and repeat shapes by rule.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-function-graphs/fx-maps/how-it-works",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
        ],
        tested: [1],
      },
      {
        id: "frames-and-comments",
        name: "Frames and comments",
        values: ["verified", "verified"],
        note: "Label parts of a large project. We used the frames in MaterialCraft. Comments are from its documentation.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
        ],
        tested: [1],
      },
      {
        id: "navigation-pins",
        name: "Bookmarks in a large project",
        values: ["verified", "verified"],
        note: "Jump between marked spots.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
        ],
      },
    ],
  },
  questions: [
    [
      "Can someone else adjust the material I make?",
      "**If your team works with SBSAR files, stay with Designer.** It publishes a file with only the controls you choose. Material Maker exports finished images. One of its material types also exports a live shader for Godot, Unity and Unreal, but your own sliders become fixed values in the Godot and Unity versions. MaterialCraft has its own format, and its makers say that keeps the sliders working in TextureCraft’s desktop app.",
      "Material Maker’s live shaders",
      "https://rodzill4.github.io/material-maker/doc/node_material_dynamic.html",
    ],
    [
      "Which free app is closest to Designer?",
      "MaterialCraft looks closest and opens SBS projects. Material Maker works on the same idea and has been around longer.",
      "MaterialCraft on GitHub",
      "https://github.com/storytold/materialcraft",
    ],
    [
      "Can I edit an SBSAR in a free app?",
      "An SBSAR only holds the controls its author chose. To change the pattern itself, ask for the original SBS project.",
      "Adobe on SBSAR files",
      "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    ],
    [
      "Can I use these materials in Blender?",
      "Yes. Export the images and connect them in Blender’s shader editor.",
      "Material Maker’s export guide",
      "https://rodzill4.github.io/material-maker/doc/export.html",
    ],
    [
      "Do I need Painter as well as Designer?",
      "Only if you want to paint on models by hand. Adobe’s $59.99 Substance 3D Collection includes both, and so does the $24.99 Indie plan on Steam.",
      "Substance 3D Painter alternatives",
      "/apps/alternatives/substance-3d-painter/",
    ],
    [
      "Why did my MaterialCraft project lose its images on another computer?",
      "An SBS project keeps its images in a separate “resources” folder beside it. Send the SBS file and that folder together, or save an MCRAFT project instead, which packs everything into one file.",
      "MaterialCraft on GitHub",
      "https://github.com/storytold/materialcraft",
    ],
  ],
  gridIntro:
    "**MaterialCraft has most of the everyday tools and a big library. Designer still wins on what happens afterward**, because its SBSAR files carry your sliders into other apps. We haven’t compared Material Maker tool by tool yet, so it isn’t in this table.",
  takeaway:
    "**Stay with Substance 3D Designer** if other people adjust your materials, or if you rely on its library.\n\n**Look at Material Maker** if you make materials for games or your own 3D work and don’t have Designer projects to bring along. Its manual says it exports for Unity, Unreal and Godot. We’ve only opened one of its sample materials, so try it on something small first.\n\n**Try MaterialCraft** if you have SBS projects or want a layout like Designer’s, and only need the finished images. Open copies of the projects you care about most before you cancel anything.",
  method:
    "We checked Substance 3D Designer against Adobe’s documentation and didn’t run it. We tried 14 of the 18 tools in MaterialCraft 0.5.0, in a browser or with its command-line tool on a Mac, and opened eight shared Designer projects in it. The other four rows come from its makers’ documentation and source code. We also tried its 180 ready-made patterns, noises and materials with its command-line tool. 163 worked, and the rest showed an error or were still running after a minute.\n\nWe opened one of Material Maker 1.8’s own sample materials. The rest of what we say about how it works comes from its documentation and source code. Performance isn’t graded because we haven’t compared these apps on the same material yet.",
};
