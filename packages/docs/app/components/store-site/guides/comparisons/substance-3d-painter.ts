import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dPainter: GuideData = {
  slug: "substance-3d-painter",
  feedback: [
    {
      name: "Substance 3D Painter",
      love: "Painting on the model itself. One game artist says it changed everything after years of lining up flat images by hand.",
      miss: "Fewer crashes. One person has lost hours to them. Another couldn’t open a model because it needed a newer version than the one they’d bought.",
      quotes: [
        {
          text: "when substance painter finally allowed me to paint directly on-model rather than manually lining up unwraps by trial & error it changed everything",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/pupperpotamus.northsky.social/post/3msdaewmmtk25",
        },
        {
          text: "Blah I hate how much substance painter crashes.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/mewssnep.bsky.social/post/3llm5s7ivdc2y",
        },
        {
          text: "Was going to work on a new model but it needs Substance Painter 2025",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/bnuy.ie/post/3lmtzeeld7c26",
        },
      ],
    },
    {
      name: "TextureCraft",
      miss: "One person said versions 0.7.0 to 0.7.2 closed at startup on their PC. Version 0.7.3 disabled a memory check suspected in those crashes. Another user reported a crash importing a model in 0.7.3.",
    },
  ],
  grid: {
    apps: ["Substance 3D Painter", "TextureCraft"],
    rows: [
      {
        id: "painter-projects",
        name: "Painter projects",
        values: ["verified", "missing"],
        note: "TextureCraft’s file guide lists its own .tcraft projects. Its makers confirm there’s no reader for Painter’s .spp files.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-dev/painter-python/api/substancepainter-package/project",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md?plain=1#L14-L20",
        ],
      },
      {
        id: "studio-color",
        name: "Studio color settings",
        values: ["verified", "missing"],
        note: "TextureCraft shows the OpenColorIO setting but doesn’t let you use it.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/color-management/color-management-with-opencolorio",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
        ],
      },
      {
        id: "pen-pressure",
        name: "Pen pressure",
        values: ["verified", "partial"],
        note: "Adobe documents pressure for brush size and flow. TextureCraft’s release notes add Mac and Linux support in 0.7.3. Its guide still lists desktop browsers as unsupported. We haven’t tried a pen.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/paint-brush",
          "https://github.com/storytold/texturecraft/releases/tag/v0.7.3",
        ],
      },
      {
        id: "alembic-models",
        name: "Alembic models",
        values: ["verified", "partial"],
        note: "Adobe documents Alembic mesh import. Both apps bring in a single frame. TextureCraft rules out older HDF5 files. Whether Painter opens that older format is unknown.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/release-notes/old-versions/version-2018-2",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/README.md?plain=1#L203-L205",
        ],
      },
      {
        id: "layer-masks",
        name: "Layers and masks",
        values: ["verified", "verified"],
        note: "Use a mask to limit a layer to part of the model. We used TextureCraft’s command-line tool to keep leather below the camera’s metal top.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/layer-stack",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
        ],
        tested: [1],
      },
      {
        id: "smart-materials",
        name: "Materials that wear at the edges",
        values: ["verified", "verified"],
        note: "Adobe documents a Metal Edge Wear generator. In TextureCraft’s command-line tool, we used an edge wear mask to expose nickel around the lens.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/effects/generators/metal-edge-wear",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
        ],
        tested: [1],
      },
      {
        id: "mesh-map-baking",
        name: "Baking maps from the model",
        values: ["verified", "verified"],
        note: "Baking records details such as the curvature of a surface so a mask can follow its edges. We baked the camera with TextureCraft’s command-line tool.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#bake-and-export",
        ],
        tested: [1],
      },
      {
        id: "export-presets",
        name: "Presets for game engines",
        values: ["verified", "verified"],
        note: "Adobe and TextureCraft list presets for Unreal, Unity and Roblox. TextureCraft also lists Godot 4. Check how the maps look in your engine.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/export/output-templates/default-output-templates/default-presets",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/formats/src/presets.rs",
        ],
      },
      {
        id: "udim-tiles",
        name: "Models with many texture tiles",
        values: ["verified", "verified"],
        note: "Painter and TextureCraft let you set the resolution separately for each UV tile.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/uv-tiles/uv-tiles",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
        ],
      },
      {
        id: "auto-unwrap",
        name: "Automatic unwrapping",
        values: ["verified", "verified"],
        note: "TextureCraft’s guide says it creates a flat layout if the model has none. Adobe also documents automatic unwrapping.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/automatic-uv-unwrapping",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
        ],
      },
      {
        id: "path-tracing",
        name: "Realistic preview",
        values: ["verified", "verified"],
        note: "Adobe documents the Iray renderer. We rendered the camera with TextureCraft’s command-line tool.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/iray-renderer/iray-renderer",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#the-viewport",
        ],
        tested: [1],
      },
      {
        id: "channel-blending",
        name: "Different blending for each channel",
        values: ["verified", "verified"],
        note: "Painter and TextureCraft let you blend color, roughness and height separately.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/blending-modes",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
        ],
      },
      {
        id: "island-fill",
        name: "Filling one piece of the flat layout",
        values: ["verified", "verified"],
        note: "Fill a single UV island, such as one panel of a jacket, without painting the neighboring pieces.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/polygon-fill",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#paint-in-3d",
        ],
      },
      {
        id: "warp-projection",
        name: "Bending an image to fit the surface",
        values: ["verified", "verified"],
        note: "Useful for logos and labels on curved parts.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/fill-projections/warp-projection",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/engine/src/warp_cmds.rs",
        ],
      },
      {
        id: "camera-rotation",
        name: "Free camera rotation",
        values: ["verified", "verified"],
        note: "Painter and TextureCraft let you switch between free rotation and a camera that stays level.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/viewport/viewport",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/ui-parity.md?plain=1#L231-L235",
        ],
      },
      {
        id: "flat-view",
        name: "Moving around the flat view",
        values: ["verified", "verified"],
        note: "Painter and TextureCraft let you rotate, pan and zoom the flat layout.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/viewport/viewport",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/ui-parity.md?plain=1#L236-L244",
        ],
      },
    ],
  },
  questions: [
    [
      "Does TextureCraft support pen pressure?",
      "The desktop app does, though it’s new on Mac and Linux and we haven’t tried it. Desktop browsers don’t have it. If pressure matters to you, test your own pen first.",
      "TextureCraft 0.7.3 release notes",
      "https://github.com/storytold/texturecraft/releases/tag/v0.7.3",
    ],
    [
      "Can I open an SPP file without Painter?",
      "None of these three apps says it can. Export your textures from Painter while you still have it, and keep the model too.",
      "ArmorPaint’s manual",
      "https://armorpaint.org/manual",
    ],
    [
      "Do I need Designer as well as Painter?",
      "Only if you want to build materials from scratch. Adobe’s $59.99 Substance 3D Collection includes both, and so does the $24.99 Indie plan on Steam.",
      "Substance 3D Designer alternatives",
      "/apps/alternatives/substance-3d-designer/",
    ],
    [
      "How do I send a painted model to someone without TextureCraft?",
      "Export a GLB file, which holds the model and its textures together. Check it in the viewer they’ll use.",
      "TextureCraft on GitHub",
      "https://github.com/storytold/texturecraft",
    ],
    [
      "Can I change a MaterialCraft material inside TextureCraft?",
      "TextureCraft’s guide says you can adjust a linked material in the desktop app if MaterialCraft is installed too. In a browser the controls are read-only.",
      "TextureCraft’s guide to linked materials",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
    ],
    [
      "Will it look right in my game?",
      "**Check the texture settings before you blame the paint.** Engines pack shine and metal into different color channels, and one wrong choice can turn a whole prop to chrome. TextureCraft and Material Maker list exports for Unreal, Unity and Godot, and ArmorPaint for Unreal and Unity. Painter lets a studio save its own export template. Look at the result in the engine before you texture the rest.",
      "TextureCraft’s export presets",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/formats/src/presets.rs",
    ],
    [
      "Can I change how it works?",
      "**Yes, in all three alternatives.** They’re open source, so anyone can change the apps themselves. In the Store, TextureCraft also has mods, small additions that estimate how much memory your textures will use or check that a tiling texture’s edges match.",
      "Browse the mods",
      "/apps/mods",
    ],
  ],
  gridIntro:
    "**TextureCraft lists most of a painter’s daily tools.** We haven’t compared ArmorPaint and Material Maker tool by tool yet, so they aren’t in this table.",
  takeaway:
    "**Stay with Substance 3D Painter** if you share projects with a team or have old projects to finish.\n\n**Try TextureCraft** for new props of your own, if you can live with an early version. Keep copies of your work, because its file format may still change.\n\n**Look at ArmorPaint** if you’d rather pay a little once for an app that’s past 1.0. We’re going by its manual.\n\n**Look at Material Maker** if you enjoy building materials and only sometimes paint. We haven’t tried its painting.",
  method:
    "We checked Substance 3D Painter against Adobe’s documentation and didn’t run it. We used TextureCraft 0.7.4 to bring in a camera model, bake it, add leather, metal and glass with masks and edge wear, and render it, all with its command-line tool. That covers four of the 16 rows: layers and masks, materials that wear at the edges, baking maps from the model, and the realistic preview. The other 12 come from its makers’ documentation and source code. We also opened the finished camera in the desktop app, but didn’t paint in it. We opened one of Material Maker 1.8’s sample materials and read the rest. ArmorPaint is described from its manual. We haven’t bought it, so we can’t say how it feels to use. The features grade covers 16 tools: full support counts as one point, partial support as half, and every tool counts the same. Performance isn’t graded because we haven’t timed any of these apps yet. The camera is Camera 01 by Rajil Jose Macatangay, from Poly Haven. Last updated December 2026.",
};
