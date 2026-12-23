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
      love: "**Making textures from scratch can be fun.** One person came for help with normal maps and stayed to make whole textures. Another found it easier to use than Substance Designer.",
      miss: "**One person had to restart the app often.** Another found that the default lighting made materials look flat in the preview.",
      quotes: [
        {
          text: "Surprisingly I found it much easier and enjoyable to use.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36614669",
        },
        {
          text: "I honestly only got Material Maker to help me out with making some normal maps but it turns out making your own textures from scratch is actually pretty fun",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/youmegravity.itch.io/post/3myhiq3lzws2m",
        },
        {
          text: "It also crashes or bugs out and needs restarting too often.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/ninealex.bsky.social/post/3mqjktlizks2y",
        },
        {
          text: "materials in Material Maker always feel flat and muted due to their default lighting for the preview mesh.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/alapidis.bsky.social/post/3mcuup64e3k2y",
        },
      ],
    },
  ],
  grid: {
    apps: ["Substance 3D Designer", "MaterialCraft", "Material Maker"],
    rows: [
      {
        id: "publish-sbsar",
        name: "Publishing SBSAR",
        values: ["verified", "missing", "missing"],
        note: "MaterialCraft saves its own MCMAT file instead. Its makers list TextureCraft as the app that reads it. Material Maker’s export menu doesn’t list SBSAR either.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/export.rst#L5-L22",
        ],
        tested: [1, 2],
      },
      {
        id: "outside-fonts",
        name: "Your own fonts",
        values: ["verified", "partial", "verified"],
        note: "MaterialCraft uses a font saved with the project, but has no command to add one. If the font is missing, it uses a plain one and doesn’t warn you. Material Maker’s manual says it opens TTF and OTF fonts.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/resources/font-resource",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/crates/formats/tests/font_fallback.rs",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_simple_text.rst#L23-L41",
        ],
        tested: [1],
      },
      {
        id: "sbs-projects",
        name: "Opening SBS projects",
        values: ["verified", "partial", "missing"],
        note: "More than half of the shared projects we opened in MaterialCraft gave usable images, while others failed or stalled. Colors may need a different export setting, and its makers don’t promise that every project survives. Material Maker opens only its own projects.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
          "https://github.com/storytold/materialcraft/issues/376#issuecomment-7606990116",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/main_window.gd#L820-L835",
        ],
        tested: [1],
      },
      {
        id: "adjust-in-painter",
        name: "Adjusting a material in a painting app",
        values: ["verified", "partial", "partial"],
        note: "Designer’s sliders work in Substance 3D Painter. MaterialCraft’s work in TextureCraft’s desktop app, but the browser edition of TextureCraft only shows them. After reconnecting the color control, we changed the bricks from yellow to blue inside Material Maker. It crashed once in our test on Linux, then worked when we ran it again. We haven’t moved an adjustable material from it to another app.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/exposing-a-parameter",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/engine/tests/it/materialcraft_link.rs",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_paint_panel.rst#L135-L145",
        ],
        tested: [2],
      },
      {
        id: "ready-made-blocks",
        name: "Ready-made patterns and noises",
        values: ["verified", "partial", "verified"],
        note: "MaterialCraft has a large library. Most of the patterns, noises and finished materials worked in our check, but some gave an error or were still running after a minute. We changed the brick pattern in Material Maker on Linux.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/node-library/texture-generators/texture-generators",
          "https://github.com/storytold/materialcraft/issues/548",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_pattern_bricks.rst#L4-L26",
        ],
        tested: [1, 2],
      },
      {
        id: "svg-artwork",
        name: "SVG artwork",
        values: ["partial", "partial", "partial"],
        note: "Designer and MaterialCraft leave out an SVG’s text unless you turn it into shapes first. Designer also doesn’t support gradients, and MaterialCraft leaves out linked pictures. On Linux, Material Maker kept our picture’s triangle and gradient but lost its text.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/resources/vector-graphics-svg-resource/vector-graphics-svg-resource",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_simple_image.rst#L21-L34",
        ],
        tested: [1, 2],
      },
      {
        id: "image-export",
        name: "Exporting finished images",
        values: ["verified", "verified", "verified"],
        note: "Designer and MaterialCraft save PNG, TGA, EXR and more. In a browser, MaterialCraft downloads all the images in one ZIP. Material Maker’s Blender export gave us PNG and EXR images on Linux.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/exporting-bitmaps",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/export.rst#L13-L18",
        ],
        tested: [1, 2],
      },
      {
        id: "connected-blocks",
        name: "Building materials from connected blocks",
        values: ["verified", "verified", "verified"],
        note: "All three work this way. You connect one block to the next until the material looks right.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/substance-compositing-graphs",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/intro.rst#L7-L14",
        ],
        tested: [1, 2],
      },
      {
        id: "3d-preview",
        name: "Preview on a 3D model",
        values: ["verified", "verified", "partial"],
        note: "All three show the material on a model as you work. When we reopened one Material Maker project on Linux, the model turned pink while the flat image stayed right. We don’t know why.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/workspace/3d-view/3d-view",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_3d_preview_panel.rst#L4-L39",
        ],
        tested: [1, 2],
      },
      {
        id: "blur",
        name: "Blur",
        values: ["verified", "verified", "verified"],
        note: "Soften an image or a mask.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/blur",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_filter_blur.rst#L1-L25",
        ],
        tested: [1],
      },
      {
        id: "directional-blur",
        name: "Blur in one direction",
        values: ["verified", "verified", "verified"],
        note: "Soften detail along an angle you choose.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/directional-blur",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_filter_blur_directional.rst#L4-L32",
        ],
        tested: [1],
      },
      {
        id: "sharpen",
        name: "Sharpen",
        values: ["verified", "verified", "verified"],
        note: "Bring out fine detail.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/sharpen",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_filter_sharpen.rst#L4-L24",
        ],
        tested: [1],
      },
      {
        id: "channel-shuffle",
        name: "Rearranging color channels",
        values: ["verified", "verified", "verified"],
        note: "Pack several masks into one image.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/channel-shuffle",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_filter_combine.rst#L4-L18",
        ],
        tested: [1],
      },
      {
        id: "pixel-functions",
        name: "Writing your own pixel functions",
        values: ["verified", "verified", "verified"],
        note: "Calculate every pixel yourself.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/pixel-processor",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/shader_nodes.rst#L4-L16",
        ],
      },
      {
        id: "value-functions",
        name: "Writing your own value functions",
        values: ["verified", "verified", "partial"],
        note: "Calculate a single value and use it anywhere. Most decimal-number fields in Material Maker accept formulas. We couldn’t confirm a way to share a calculated result throughout the project.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/value-processor",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/nodes_common.rst#L67-L87",
        ],
      },
      {
        id: "fx-maps",
        name: "FX-Maps",
        values: ["verified", "verified", "partial"],
        note: "Scatter and repeat shapes by rule. Material Maker can use an image to vary each copy’s place, size and angle, but we couldn’t confirm rules that run separately for each copy.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-function-graphs/fx-maps/how-it-works",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_transform_tiler_advanced.rst#L4-L27",
        ],
        tested: [1],
      },
      {
        id: "frames-and-comments",
        name: "Frames and comments",
        values: ["verified", "verified", "verified"],
        note: "Label parts of a large project. We used the frames in MaterialCraft. Comments are from its documentation. Material Maker’s manual describes a comment box that frames the blocks you’ve selected.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_miscellaneous_comment.rst#L4-L14",
        ],
        tested: [1],
      },
      {
        id: "navigation-pins",
        name: "Bookmarks in a large project",
        values: ["verified", "verified", "unknown"],
        note: "Jump between marked spots. We found no bookmarks in Material Maker on Linux, but we couldn’t rule them out.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "",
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
    "**MaterialCraft has most of the everyday tools and a big library. Designer still wins on what happens afterward**, because its SBSAR files carry your sliders into other apps. Material Maker has most of the building tools too, but it can’t open SBS projects.",
  takeaway:
    "**Stay with Substance 3D Designer** if other people adjust your materials, or if you rely on its library.\n\n**Look at Material Maker** if you make materials for games or your own 3D work and don’t have Designer projects to bring along. Its manual says it exports for Unity, Unreal and Godot. On Linux, its Blender export gave us six images that opened. In a separate test there, the app crashed once, then worked when we ran it again. Try it on something small first.\n\n**Try MaterialCraft** if you have SBS projects or want a layout like Designer’s, and only need the finished images. Open copies of the projects you care about most before you cancel anything.",
  method:
    "We checked Substance 3D Designer against Adobe’s documentation and didn’t run it. We tried 14 of the 18 tools in MaterialCraft 0.5.0, in a browser or with its command-line tool on a Mac. The other four rows come from its makers’ documentation and source code. We also opened eight shared Designer projects in MaterialCraft: five gave usable images, two stopped with an error and one didn’t finish. We also tried its 180 ready-made patterns, noises and materials with its command-line tool. 163 worked, and the rest showed an error or were still running after a minute.\n\nWe tried Material Maker 1.8 on Linux. Each row says what we tried, and the rest comes from its documentation and source code. An unknown counts as no. Performance isn’t graded because we haven’t timed these apps on the same material.",
};
