import {
  substance3dPainterLinuxTrial,
  substance3dPainterTrial,
  textureWebTrial,
} from "../substance-3d-painter-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dPainter: GuideData = {
  slug: "substance-3d-painter",
  trial: substance3dPainterTrial,
  additionalTrials: [substance3dPainterLinuxTrial, textureWebTrial],
  feedback: [
    {
      name: "Substance 3D Painter",
      love: "Artists still treat Painter as **the benchmark for 3D texturing**.",
      miss: "Heavy 4K projects can **run out of graphics memory and slow down**.",
      quotes: [
        {
          emphasis: "just so good",
          text: "Substance Painter is just so good.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44888987",
        },
        {
          emphasis: "easily run out of VRAM",
          text: "With 16GB I can easily run out of VRAM and encounter serious slow downs when working with multiple 4K texture sets in Substance Painter.",
          source: "Hacker News, September 21, 2022",
          href: "https://news.ycombinator.com/item?id=32924959",
        },
      ],
    },
    {
      name: "TextureCraft",
      miss: "**Early-version rough edges.** One user found key brush controls hard to discover, and another hit startup crashes on Windows before a later update removed a suspected memory check.",
      quotes: [
        {
          emphasis: "difficult to discover and difficult to adjust precisely",
          text: "TextureCraft already provides several powerful brush adjustment workflows, but some of the most useful controls are difficult to discover and difficult to adjust precisely.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/texturecraft/issues/545",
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
        note: "TextureCraft’s roadmap says it has no reader for Painter’s .spp files. ArmorPaint doesn’t list .spp files. Material Maker’s Load window offers only its own project formats.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-dev/painter-python/api/substancepainter-package/project",
          "https://github.com/storytold/texturecraft/blob/v0.7.3/ROADMAP.md?plain=1#L17-L21",
          "https://armorpaint.org/manual",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/main_window.gd#L820-L835",
        ],
      },
      {
        id: "layer-masks",
        name: "Layers and masks",
        values: ["verified", "verified", "verified", "verified"],
        note: "Use a mask to limit a layer to part of the model. In TextureCraft, a mask kept the leather below the camera’s metal top. On Linux a mask hid the gold fasteners on a shoe in ArmorPaint, and mask layers were added in Material Maker.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/layer-stack",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/tab_layers.c#L998-L1017",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_layers_panel.rst#L15-L21",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "mesh-map-baking",
        name: "Baking maps from the model",
        values: ["verified", "verified", "verified", "verified"],
        note: "Baking records details such as the curvature of a surface so a mask can follow its edges. TextureCraft baked our camera model, and ArmorPaint’s included plug-in baked three maps of a shoe on Linux. In Material Maker on Mac, one test model baked cleanly while another gave a blank map without a warning, so check the result before you paint.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#bake-and-export",
          "https://armorpaint.org/manual",
          "",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "export-presets",
        name: "Presets for game engines",
        values: ["verified", "verified", "verified", "verified"],
        note: "Adobe and TextureCraft list presets for Unreal, Unity and Roblox. TextureCraft also lists Godot 4. Exports with ArmorPaint’s Unreal and Unity presets on Linux kept the metal and roughness information in the expected channels. We didn’t run either engine. Material Maker lists Unreal, Unity and Godot.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/export/output-templates/default-output-templates/default-presets",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/formats/src/presets.rs",
          "https://armorpaint.org/manual",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/export.rst#L7-L42",
        ],
        tested: [2],
      },
      {
        id: "pen-pressure",
        name: "Pen pressure",
        values: ["verified", "partial", "verified", "verified"],
        note: "Adobe documents pressure for brush size and flow. TextureCraft’s release notes list Mac and Linux support, while its guide still lists desktop browsers as unsupported. ArmorPaint and Material Maker can use pressure for size, opacity and hardness. We haven’t tried a pen.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/paint-tools/paint-brush",
          "https://github.com/storytold/texturecraft/releases/tag/v0.7.3",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/ui/box_preferences.c#L537-L544",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/panels/paint/paint.gd#L361-L394",
        ],
      },
      {
        id: "smart-materials",
        name: "Materials that wear at the edges",
        values: ["verified", "verified", "partial", "partial"],
        note: "Adobe documents a Metal Edge Wear generator. TextureCraft’s edge wear mask can expose metal along sharp edges. ArmorPaint gets bright edges by using a baked map as a mask, a workaround. Material Maker needs a hand-made mask connected outside the app.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/effects/generators/metal-edge-wear",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
          "https://armorpaint.org/manual",
          "",
        ],
        tested: [1, 2, 3],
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
        id: "warp-projection",
        name: "Bending an image to fit the surface",
        values: ["verified", "verified", "missing", "missing"],
        note: "Useful for logos and labels on curved parts. On Linux, no way to bend an image to a surface was found in ArmorPaint or Material Maker.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/painting/fill-projections/warp-projection",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/engine/src/warp_cmds.rs",
          "https://github.com/armory3d/armory/blob/4ee0896ae5956deac93aa6d83cb805dee9454953/paint/sources/render/render_gizmo.c#L436-L482",
          "https://github.com/RodZill4/material-maker/blob/7d6daae3c74c09720afe4138ce09699ab3591ce1/material_maker/doc/user_interface_paint_panel.rst#L68-L87",
        ],
        tested: [2, 3],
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
        id: "path-tracing",
        name: "Realistic preview",
        values: ["verified", "verified", "verified", "missing"],
        note: "Adobe documents the Iray renderer. TextureCraft rendered the camera cleanly. ArmorPaint’s renderer needs a ray-tracing graphics card or Apple silicon and we haven’t run it. No path-traced preview was found in Material Maker on Mac.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/iray-renderer/iray-renderer",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#the-viewport",
          "https://armorpaint.org/manual",
          "",
        ],
        tested: [1, 3],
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
        id: "studio-color",
        name: "Studio color settings",
        values: ["verified", "missing", "missing", "missing"],
        note: "TextureCraft shows the OpenColorIO setting but doesn’t let you use it. ArmorPaint can apply a .cube lookup table to the preview, but it can’t load a studio’s OpenColorIO configuration. No OpenColorIO settings were found in Material Maker on Mac.",
        sources: [
          "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/color-management/color-management-with-opencolorio",
          "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#files-and-texture-sets",
          "https://github.com/armory3d/armory/issues/206#issuecomment-4495368652",
          "",
        ],
        tested: [3],
      },
    ],
  },
  questions: [
    [
      "Does TextureCraft support pen pressure?",
      "**On Mac and Linux desktop apps, not in desktop browsers**, according to TextureCraft’s release notes and guide. We haven’t tested a pen tablet.",
      "TextureCraft 0.7.3 release notes",
      "https://github.com/storytold/texturecraft/releases/tag/v0.7.3",
    ],
    [
      "Can I open an SPP file without Painter?",
      "**No, none of the alternatives opened our SPP files.** Export the texture maps while you still have Painter and keep the model with its original UV layout.",
      "ArmorPaint’s manual",
      "https://armorpaint.org/manual",
    ],
    [
      "Do I need Designer as well as Painter?",
      "**Only if you want to build materials from scratch.** Adobe’s $59.99 Substance 3D Collection includes both, and so does the $24.99 Indie plan on Steam.",
      "Substance 3D Designer alternatives",
      "/apps/alternatives/substance-3d-designer/",
    ],
    [
      "How do I send a painted model to someone without TextureCraft?",
      "**Export a GLB file**, which bundles the model and its textures together.",
      "TextureCraft on GitHub",
      "https://github.com/storytold/texturecraft",
    ],
    [
      "Can I change a MaterialCraft material inside TextureCraft?",
      "**In the desktop app if MaterialCraft is installed too**, TextureCraft says. In a browser the controls are read-only.",
      "TextureCraft’s guide to linked materials",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md#layers-masks-and-smart-materials",
    ],
    [
      "Will it look right in my game?",
      "**Export presets match each engine’s channel packing.** Engines pack shine and metal into different color channels, so the wrong preset can turn a prop to chrome.\n\nTextureCraft and Material Maker list exports for Unreal, Unity and Godot, and ArmorPaint for Unreal and Unity, though we didn’t test them inside a game engine.",
      "TextureCraft’s export presets",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/crates/formats/src/presets.rs",
    ],
    [
      "Can I change how it works?",
      "**Yes, in all three alternatives.** They’re open source, and TextureCraft also has mods in Apps & Mods to estimate texture memory or check tiling edges.",
      "Browse the mods",
      "/apps/mods",
    ],
  ],
  gridIntro:
    "**TextureCraft lists most of a painter’s daily tools.** ArmorPaint has the basics, from masks to baking and game exports. Material Maker lets you build a repeating pattern and paint with it in the same app.",
  takeaway:
    "**Stay with Substance 3D Painter if you share projects with a team** or have old projects to finish. None of these alternatives opened our SPP projects.\n\n**Try TextureCraft for familiar layers and masks** on new props if you can live with an early version. Its project format is still in alpha and may change.\n\n**Look at ArmorPaint if you’d rather pay once** for an app past 1.0, or **choose Material Maker** if you enjoy building materials and only sometimes paint.",
  method:
    "We gave Material Maker a D for Features after checking four more tools on a Mac, including map baking and edge wear.\n\nWe took Substance 3D Painter’s features from Adobe’s documentation. SPP is Painter’s own format, so its Compatibility says Native. Overall leaves it out.\n\nWe tried the same 12 published projects on Linux in TextureCraft’s 0.7.3 command-line tool, ArmorPaint built from source at tag 26.11 and Material Maker 1.8. None opened.\n\nWe didn’t test SPP files in TextureCraft’s web edition. Get installs TextureCraft’s web edition (0.7.3).\n\nWe used TextureCraft 0.7.4 to bring in a camera model, bake it, add leather, metal and glass with masks and edge wear, and render it, all with its command-line tool. That covers four of the 16 rows: layers and masks, materials that wear at the edges, baking maps from the model, and the realistic preview. The other 12 come from its makers’ documentation and source code. We also opened the finished camera in the Mac app. We used TextureCraft 0.7.3 on Mac for the OBJ workaround. TextureCraft’s 0.7.3 release notes added Mac and Linux pen pressure support and disabled a memory check suspected in Windows startup crashes reported on versions 0.7.0 to 0.7.2. The user report of a project exceeding 1 GB with four large texture tiles came from TextureCraft 0.3.\n\nArmorPaint reached 1.0 in 2026. We built ArmorPaint 1.1 from its source code on Linux and tried its layers, masks, baking, edge wear from a baked map on a shoe, exports and texture tiles. We haven’t bought the $19 app.\n\nWe checked Material Maker 1.8 on Linux and on a Mac. On Linux we tried masks, filling one piece of the flat layout and bending an image to fit a surface. On the Mac we checked baking, edge wear, studio color settings and the realistic preview. Its Load window and project reader accept only .ptex and .mmpp files. Each row says what we tried, and the rest comes from each app’s manual and source code.\n\nWe calculate the feature score twice, first skipping unknowns and then counting them as missing. If the letters match, we use the lower score. We give no grade if the letters differ or more than one in five features is unknown. The features grade covers 16 tools: full support counts as one point, partial support as half, and every tool counts the same. We left painting straight on the model out of the feature table, because we couldn’t try it in Substance 3D Painter. We timed TextureCraft 0.7.4 and Material Maker 1.8 (five rounds) and our own Linux source build of ArmorPaint 1.1 at tag 26.11 with no code changes (three rounds on a second Linux machine of the same type, verified within 0.7% on Material Maker) on the same 65,536-triangle mesh and 4K jobs with an NVIDIA L4 GPU; Substance 3D Painter needs an Adobe sign-in, so it wasn’t in this Linux test. The camera is Camera 01 by Rajil Jose Macatangay, from Poly Haven. Last updated December 2026.",
};
