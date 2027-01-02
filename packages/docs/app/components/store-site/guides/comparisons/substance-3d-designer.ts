import {
  webMaterialTrial,
  substance3dDesignerTrial,
} from "../substance-3d-designer-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dDesigner: GuideData = {
  slug: "substance-3d-designer",
  trial: substance3dDesignerTrial,
  additionalTrials: [webMaterialTrial],
  feedback: [
    {
      name: "Substance 3D Designer",
      love: "Artists who use Designer like **its node-based approach to building materials**.",
      miss: "**Less effort** to build complex materials.",
      quotes: [
        {
          emphasis: "really liked the approach",
          text: "I've done a bit of texturing with Substance Designer and really liked the approach, just not been doing this kind of 3D work lately.",
          source: "Hacker News, July 4, 2021",
          href: "https://news.ycombinator.com/item?id=27733108",
        },
        {
          emphasis: "A LOT of effort",
          text: "Truthfully it takes A LOT of effort to create complex materials in SD.",
          source: "Blender Artists, 2017",
          href: "https://blenderartists.org/t/substance-designer-fall-update-is-out-tons-of-new-texture-making-features/697659/6",
        },
      ],
    },
    {
      name: "MaterialCraft",
      miss: "**Noise patterns that work at larger scales.**",
      quotes: [
        {
          emphasis: "fail at higher scales",
          text: "some library noises fail at higher scales",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/548",
        },
      ],
    },
  ],
  grid: {
    apps: ["Substance 3D Designer", "MaterialCraft", "Material Maker"],
    rows: [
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
        note: "All three show the material on a model as you work. Reopening one Material Maker project on Linux turned the model pink while the flat image stayed right. We don’t know why.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/workspace/3d-view/3d-view",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_3d_preview_panel.rst#L4-L39",
        ],
        tested: [1, 2],
      },
      {
        id: "sbs-projects",
        name: "Opening SBS projects",
        values: ["verified", "partial", "missing"],
        note: "MaterialCraft opened every SBS project we tried, but nearly half lost our edit and their block connections back in Designer. Its makers don’t guarantee every change will carry over. Material Maker opens only its own project formats.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
          "https://github.com/storytold/materialcraft/issues/376#issuecomment-7606990116",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/main_window.gd#L820-L835",
        ],
        tested: [1],
      },
      {
        id: "ready-made-blocks",
        name: "Ready-made patterns and noises",
        values: ["verified", "partial", "verified"],
        note: "Try MaterialCraft’s library patterns at your final resolution. Most rendered on the Mac, but some failed. In Material Maker on Linux, we could customize the built-in brick pattern.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/node-library/texture-generators/texture-generators",
          "https://github.com/storytold/materialcraft/issues/548",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_pattern_bricks.rst#L4-L26",
        ],
        tested: [1, 2],
      },
      {
        id: "image-export",
        name: "Exporting finished images",
        values: ["verified", "verified", "verified"],
        note: "Designer and MaterialCraft save PNG, TGA, EXR and more. In the Mac app, we exported a height map as a 16-bit PNG. Material Maker’s Blender export gave us PNG and EXR images on Linux.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/exporting-bitmaps",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/export.rst#L13-L18",
        ],
        tested: [1, 2],
      },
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
        tested: [2],
      },
      {
        id: "frames-and-comments",
        name: "Frames and comments",
        values: ["verified", "verified", "verified"],
        note: "Label parts of a large project. MaterialCraft’s guide describes frames and comments. Material Maker’s manual describes a comment box that frames the blocks you’ve selected.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_miscellaneous_comment.rst#L4-L14",
        ],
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
        tested: [2],
      },
      {
        id: "adjust-in-painter",
        name: "Adjusting a material in a painting app",
        values: ["verified", "missing", "partial"],
        note: "Designer’s sliders work in Painter. To adjust a linked material in TextureCraft, install both MaterialCraft and TextureCraft on the same computer. TextureCraft’s web edition only shows the controls. We could change the brick color inside Material Maker after a crash and retry on Linux. We haven’t verified that those controls work in another app.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/exposing-a-parameter",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/engine/tests/it/materialcraft_link.rs",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_paint_panel.rst#L135-L145",
        ],
        tested: [2],
      },
      {
        id: "blur",
        name: "Blur",
        values: ["verified", "verified", "verified"],
        note: "Soften an image or a mask. We used it in MaterialCraft’s web version.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/atomic-nodes/blur",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-parity-improvements.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_filter_blur.rst#L1-L25",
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
      },
      {
        id: "outside-fonts",
        name: "Your own fonts",
        values: ["verified", "partial", "verified"],
        note: "MaterialCraft uses a font saved with the project. If the font is missing, it substitutes another without warning. No command to add a font was found. Material Maker opens TTF and OTF fonts.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/resources/font-resource",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/crates/formats/tests/font_fallback.rs",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_simple_text.rst#L23-L41",
        ],
      },
      {
        id: "navigation-pins",
        name: "Bookmarks in a large project",
        values: ["verified", "verified", "missing"],
        note: "Jump between marked spots. No way to bookmark a spot was found in a Material Maker graph on Mac.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/learning-tutorials/essentials/best-practices/graph-creation-etiquette",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "",
        ],
        tested: [2],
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
      },
      {
        id: "fx-maps",
        name: "FX-Maps",
        values: ["verified", "verified", "partial"],
        note: "Scatter and repeat shapes by rule. We ran two FX-Maps in MaterialCraft. Material Maker can use an image to vary each copy’s place, size and angle, but we couldn’t confirm rules that run separately for each copy.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-function-graphs/fx-maps/how-it-works",
          "https://github.com/storytold/materialcraft/blob/v0.5.0/docs/atomic-workflow.md",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/node_transform_tiler_advanced.rst#L4-L27",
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
    ],
  },
  questions: [
    [
      "Can someone else adjust the material I make?",
      "Keep **Designer** if your team needs SBSAR files. You choose which controls the next artist can adjust.\n\nTeammates can edit a MaterialCraft project in a browser. To adjust a linked material in TextureCraft, they need both desktop apps installed on the same computer.\n\nMaterial Maker exports finished images and live shaders. In Godot and Unity the shader sliders keep their exported values, so you can’t adjust them there.",
      "Material Maker’s live shaders",
      "https://rodzill4.github.io/material-maker/doc/node_material_dynamic.html",
    ],
    [
      "Which free app is closest to Designer?",
      "**MaterialCraft** looks the most like Designer. Try it on a copy of your SBS project because edits can disappear when you return to Designer. Material Maker also uses connected blocks and has been around longer, but you’d need to rebuild the material.",
      "MaterialCraft on GitHub",
      "https://github.com/storytold/materialcraft",
    ],
    [
      "Can I edit an SBSAR in a free app?",
      "No. An SBSAR leaves out the blocks you’d need to edit. **Ask for the SBS project** if you need to change the pattern. An SBSAR exposes only the controls its author chose.",
      "Adobe on SBSAR files",
      "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    ],
    [
      "Can I use these materials in Blender?",
      "**Yes.** Export the finished images and connect them in Blender’s shader editor.",
      "Material Maker’s export guide",
      "https://rodzill4.github.io/material-maker/doc/export.html",
    ],
    [
      "Do I need Painter as well as Designer?",
      "**Only if you want to paint on models by hand.** Adobe’s $59.99 Substance 3D Collection includes both, and so does the $24.99 Indie plan on Steam.",
      "Substance 3D Painter alternatives",
      "/apps/alternatives/substance-3d-painter/",
    ],
    [
      "Why did my MaterialCraft project lose its images on another computer?",
      "**Send the SBS file and its “resources” folder together**, or save an MCRAFT project instead, which packs everything into one file.",
      "MaterialCraft on GitHub",
      "https://github.com/storytold/materialcraft",
    ],
  ],
  gridIntro:
    "MaterialCraft has most of the everyday tools and a big library. **Designer’s SBSAR files carry your sliders into other apps.** Material Maker has most of the building tools too, but SBS isn’t one of the project types it lists.",
  takeaway:
    "Keep **Substance 3D Designer** if you depend on its library or need to send adjustable SBSAR materials to Painter.\n\nChoose **Material Maker** for new game materials in Unity, Unreal or Godot. You’ll have to rebuild existing Designer projects. It crashed once on Linux when we reconnected a color control, then worked on a retry.\n\nTry **MaterialCraft** if you like Designer’s layout and only need finished textures. Check that the pattern renders at your final size before you commit to it.",
  method:
    "We took Substance 3D Designer’s features from Adobe’s documentation. SBS is Designer’s own format, so its Compatibility says Native. Overall leaves it out.\n\nGet installs MaterialCraft’s web edition. We used the Mac app and command-line tool for the tile, image export and FX-Map checks. We also checked the makers’ documentation and source code.\n\nWe tried 12 Designer projects in MaterialCraft’s web edition (0.5.0) and Designer 16.1.2, both on Mac. Other people made and published all 12. Five are metals built from the same six blocks with different values.\n\nWe opened each one in MaterialCraft within 15 minutes, changed one value, saved it as SBS and opened the copy in Designer next to the original with the same change. Partway through, we set a 30-minute limit for recalculating after the change.\n\nTwo projects got a second try because the first ended without a result, and only the second counts. All 12 opened in MaterialCraft, 7 of the 12 saved copies opened in Designer with our change in place and no repair, and 4 of those 7 looked right to both of our AI readers (two AI models judged the saved copies rather than a person). Two of the 7, a stone and a rust, showed finer detail than the originals. MaterialCraft saves a picture size of 1024 px into the copy. Those originals set none, so Designer draws them at 256 px. The readers disagreed about the last one, a set of wood planks. The other five copies are the metals. They opened in Designer without the connections between their blocks, and our change wasn’t in place there. In MaterialCraft, their specular and gloss pictures were black, though the originals show colors in Designer. We didn’t score how the other seven looked inside MaterialCraft, because we hadn’t set the two apps to the same picture size or the same 3D light. That was our mistake, and we decided to leave that comparison out after seeing the readers’ answers.\n\nOn a Mac, MaterialCraft’s command-line tool rendered 163 of 180 patterns, noises and materials at 1024 pixels. The other 17 failed, including Dirt 4.\n\nWe checked Material Maker 1.8 on Linux and on a Mac. All six images from its Blender export opened. On Linux we checked connected blocks, the library, the 3D preview, SVG artwork, exports, SBSAR publishing and adjustable materials; Material Maker crashed once on Linux while reconnecting a color control, then worked on a retry.\n\nOn the Mac we looked for graph bookmarks. We also tried to open one SBS file there, which we’d made ourselves with MaterialCraft, and nothing opened. Material Maker’s code only loads its own two project file types, so its compatibility score is 0. Each row says what we tried, and the rest comes from its documentation and source code.\n\nWe calculate the feature score twice, first skipping unknowns and then counting them as missing. If the letters match, we use the lower score. We give no grade if the letters differ or more than one in five features is unknown.\n\nWe timed Designer, MaterialCraft and Material Maker on one Mac at 4,096 × 4,096 pixels. We also ran a new test of MaterialCraft’s web edition and Material Maker 1.8 on a Mac mini with an M1 chip on December 30, 2026, five rounds.",
};
