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
    {
      name: "ArmorPaint",
      love: "**Painting directly on a model appealed to people.** One user made a brush for painting fur in layers.",
      miss: "**Getting started took time.** One person struggled with the basics and wanted more tutorials. Another found the layer controls confusing.",
      quotes: [
        {
          text: "All I wanted to do was drag and drop in 3D objects and color them and the software does that perfectly.",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/miithrii.vtubers.social/post/3larkw5vurc2t",
        },
        {
          text: "In the end I was able to create a satisfactory fur brush that can be used for layering much like in other digital painting programs.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/hexacyclus.bsky.social/post/3motdmcgmbc2p",
        },
        {
          text: "There needs to be more YouTube tutorials.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/ohmdragonlightning.bsky.social/post/3mkbmebik4s24",
        },
        {
          text: "Tried ArmorPaint but it feels like my hands are tied with that software, so would love to see other alternatives pop up.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/nostalgianinja.com/post/3mdwcq6elnk2s",
        },
      ],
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
    apps: [
      "Substance 3D Painter",
      "TextureCraft",
      "ArmorPaint",
      "Material Maker",
    ],
    rows: [
      {
        id: "painter-projects",
        name: "Painter projects",
        values: ["verified", "missing", "missing", "missing"],
        note: "TextureCraft’s file guide lists its own .tcraft projects. Its makers confirm there’s no reader for Painter’s .spp files. ArmorPaint and Material Maker open only their own projects.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-dev/painter-python/api/substancepainter-package/project",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md?plain=1#L14-L20",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/project.c#L11-L29",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/main_window.gd#L820-L835",
        ],
      },
      {
        id: "studio-color",
        name: "Studio color settings",
        values: ["verified", "missing", "unknown", "unknown"],
        note: "TextureCraft shows the OpenColorIO setting but doesn’t let you use it. On Linux, we found no OpenColorIO setting in ArmorPaint or Material Maker, but we couldn’t rule one out.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/color-management/color-management-with-opencolorio",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
          "",
          "",
        ],
      },
      {
        id: "pen-pressure",
        name: "Pen pressure",
        values: ["verified", "partial", "verified", "verified"],
        note: "Adobe documents pressure for brush size and flow. TextureCraft’s release notes add Mac and Linux support in 0.7.3. Its guide still lists desktop browsers as unsupported. ArmorPaint and Material Maker can use pressure for size, opacity and hardness. We haven’t tried a pen.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/paint-brush",
          "https://github.com/storytold/texturecraft/releases/tag/v0.7.3",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/box_preferences.c#L537-L544",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/panels/paint/paint.gd#L361-L394",
        ],
      },
      {
        id: "alembic-models",
        name: "Alembic models",
        values: ["verified", "partial", "missing", "missing"],
        note: "Adobe documents Alembic mesh import. Painter and TextureCraft bring in a single frame. TextureCraft rules out older HDF5 files. Whether Painter opens that older format is unknown. ArmorPaint rejected an Alembic cube on Linux, and Material Maker’s manual doesn’t list the format.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/release-notes/old-versions/version-2018-2",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/README.md?plain=1#L203-L205",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/io/import_mesh.c#L13-L43",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_paint_panel.rst#L7-L11",
        ],
        tested: [2],
      },
      {
        id: "layer-masks",
        name: "Layers and masks",
        values: ["verified", "verified", "verified", "verified"],
        note: "Use a mask to limit a layer to part of the model. We used TextureCraft’s command-line tool to keep leather below the camera’s metal top. On Linux, a mask hid the gold fasteners on a shoe in ArmorPaint, and we added mask layers in Material Maker.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/layer-stack",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/tab_layers.c#L998-L1017",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_layers_panel.rst#L15-L21",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "smart-materials",
        name: "Materials that wear at the edges",
        values: ["verified", "verified", "partial", "unknown"],
        note: "Adobe documents a Metal Edge Wear generator. In TextureCraft’s command-line tool, we used an edge wear mask to expose nickel around the lens. In ArmorPaint on Linux, we got bright edges by using a baked map as a mask, which is a workaround. We couldn’t confirm edge wear in Material Maker. Our curvature map came out blank, and we don’t know why.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/effects/generators/metal-edge-wear",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
          "https://armorpaint.org/manual",
          "",
        ],
        tested: [1, 2],
      },
      {
        id: "mesh-map-baking",
        name: "Baking maps from the model",
        values: ["verified", "verified", "verified", "unknown"],
        note: "Baking records details such as the curvature of a surface so a mask can follow its edges. We baked the camera with TextureCraft’s command-line tool. ArmorPaint’s included plug-in baked three maps of a shoe on Linux. We couldn’t get a curvature map out of Material Maker there.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#bake-and-export",
          "https://armorpaint.org/manual",
          "",
        ],
        tested: [1, 2],
      },
      {
        id: "export-presets",
        name: "Presets for game engines",
        values: ["verified", "verified", "verified", "verified"],
        note: "Adobe and TextureCraft list presets for Unreal, Unity and Roblox. TextureCraft also lists Godot 4. We exported with ArmorPaint’s Unreal and Unity presets on Linux and found the metal and roughness information in the expected channels. We didn’t run either engine. Material Maker lists Unreal, Unity and Godot.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/export/output-templates/default-output-templates/default-presets",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/formats/src/presets.rs",
          "https://armorpaint.org/manual",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/export.rst#L7-L42",
        ],
        tested: [2],
      },
      {
        id: "udim-tiles",
        name: "Models with many texture tiles",
        values: ["verified", "verified", "partial", "missing"],
        note: "Painter and TextureCraft let you set the resolution separately for each UV tile. ArmorPaint imported a model’s two tiles as separate objects, but it uses one resolution for the whole project. Material Maker paints every layer at one size, and we haven’t tried it with more than one tile.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/uv-tiles/uv-tiles",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/tab_layers.c#L1139-L1164",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/panels/paint/paint_layers.gd#L42-L60",
        ],
        tested: [2],
      },
      {
        id: "auto-unwrap",
        name: "Automatic unwrapping",
        values: ["verified", "verified", "verified", "missing"],
        note: "TextureCraft’s guide says it creates a flat layout if the model has none. Adobe also documents automatic unwrapping. ArmorPaint offers to do it when a model has no flat layout. Material Maker needs a model that already has one.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/automatic-uv-unwrapping",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/io/import_mesh.c#L161-L164",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_paint_panel.rst#L9-L11",
        ],
      },
      {
        id: "path-tracing",
        name: "Realistic preview",
        values: ["verified", "verified", "verified", "unknown"],
        note: "Adobe documents the Iray renderer. We rendered the camera with TextureCraft’s command-line tool. ArmorPaint’s needs a graphics card with ray tracing or Apple silicon, and we haven’t run it. We found no such preview in Material Maker, but we couldn’t rule one out.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/iray-renderer/iray-renderer",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#the-viewport",
          "https://armorpaint.org/manual",
          "",
        ],
        tested: [1],
      },
      {
        id: "channel-blending",
        name: "Different blending for each channel",
        values: ["verified", "verified", "partial", "missing"],
        note: "Painter and TextureCraft let you blend color, roughness and height separately. ArmorPaint has separate switches for height and normal, but roughness only follows the layer’s opacity. Material Maker has an opacity slider for each channel and one way to blend them all.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/blending-modes",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/render/make_mesh.c#L369-L426",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/panels/paint/paint_layers.gd#L294-L360",
        ],
      },
      {
        id: "island-fill",
        name: "Filling one piece of the flat layout",
        values: ["verified", "verified", "verified", "partial"],
        note: "Fill a single UV island, such as one panel of a jacket, without painting the neighboring pieces. ArmorPaint has a fill mode for this. On Linux, Material Maker’s Fill covered every piece. Its code shows a workaround with a color map, which we haven’t tried.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/polygon-fill",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#paint-in-3d",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/ui_header.c#L570-L580",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/panels/paint/paint.gd#L742-L752",
        ],
        tested: [3],
      },
      {
        id: "warp-projection",
        name: "Bending an image to fit the surface",
        values: ["verified", "verified", "missing", "missing"],
        note: "Useful for logos and labels on curved parts. On Linux, we found no way to bend an image to a surface in ArmorPaint or Material Maker.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/fill-projections/warp-projection",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/engine/src/warp_cmds.rs",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/render/render_gizmo.c#L436-L482",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_paint_panel.rst#L68-L87",
        ],
        tested: [2, 3],
      },
      {
        id: "camera-rotation",
        name: "Free camera rotation",
        values: ["verified", "verified", "partial", "missing"],
        note: "Painter and TextureCraft let you switch between free rotation and a camera that stays level. ArmorPaint’s camera can tip upside down but can’t roll. Material Maker has no free mode.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/viewport/viewport",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/ui-parity.md?plain=1#L231-L235",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/camera.c#L61-L91",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/windows/environment_editor/camera_controller.gd#L21-L70",
        ],
      },
      {
        id: "flat-view",
        name: "Moving around the flat view",
        values: ["verified", "verified", "partial", "partial"],
        note: "Painter and TextureCraft let you rotate, pan and zoom the flat layout. You can pan and zoom in ArmorPaint and Material Maker, but we couldn’t confirm that either one rotates it.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/viewport/viewport",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/ui-parity.md?plain=1#L236-L244",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/ui_view2d.c#L421-L450",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/panels/paint/paint.gd#L522-L565",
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
    "**TextureCraft lists most of a painter’s daily tools.** ArmorPaint has the basics, from masks to baking and game exports. Material Maker is a material builder first, and too many of its painting tools are unconfirmed for a grade.",
  takeaway:
    "**Stay with Substance 3D Painter** if you share projects with a team or have old projects to finish.\n\n**Try TextureCraft** for new props of your own, if you can live with an early version. Keep copies of your work, because its file format may still change.\n\n**Look at ArmorPaint** if you’d rather pay a little once for an app that’s past 1.0. It has fewer of Painter’s tools than TextureCraft, and wear at the edges takes more work.\n\n**Look at Material Maker** if you enjoy building materials and only sometimes paint. It has the fewest confirmed painting tools here, and we couldn’t confirm edge wear.",
  method:
    "We checked Substance 3D Painter against Adobe’s documentation and didn’t run it. We used TextureCraft 0.7.4 to bring in a camera model, bake it, add leather, metal and glass with masks and edge wear, and render it, all with its command-line tool. That covers four of the 16 rows: layers and masks, materials that wear at the edges, baking maps from the model, and the realistic preview. The other 12 come from its makers’ documentation and source code. We also opened the finished camera in the desktop app, but didn’t paint in it. We built ArmorPaint 1.1 from its source code on Linux and tried its layers, masks, baking, exports and texture tiles. We haven’t bought the $19 app. We also tried Material Maker 1.8 on Linux. Each row says what we tried, and the rest comes from each app’s manual and source code. An unknown counts as no, and an app with more than one unknown in five gets no features grade. The features grade covers 16 tools: full support counts as one point, partial support as half, and every tool counts the same. Performance isn’t graded because we haven’t timed any of these apps. The camera is Camera 01 by Rajil Jose Macatangay, from Poly Haven. Last updated December 2026.",
};
