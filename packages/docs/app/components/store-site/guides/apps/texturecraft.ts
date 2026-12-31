import { texturecraftBudgetMaps, workflowImage } from "../../workflow-clips";
import { texturecraftPaint } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const texturecraft: AppGuide = {
  id: "texturecraft",
  name: "TextureCraft",
  path: "/apps/reviews/texturecraft/",
  title:
    "TextureCraft review: A free app for painting 3D models, compared with Substance 3D Painter",
  description:
    "TextureCraft is a free, open-source app for painting 3D models, with Painter’s layout: materials on the left, your model in the middle, layers on the right. It has no SPP reader, so shared Painter projects stay in Painter.",
  edition: "Reviewed December 2026",
  choice: "A free, open-source Substance 3D Painter alternative",
  reason:
    "TextureCraft puts the tools for painting a new prop in familiar places. **Projects that need their original Painter layers stay in Painter.**",
  verdict: {
    intro:
      "**TextureCraft** can use textures exported from Painter. To touch up the original layers, you’ll still need Painter.",
    good: [
      "**You can check your painting as you go.** On Mac, a stroke on the flat texture shows up on the 3D model, so you can catch a misplaced mark early.",
      "**You can build a finish without a brush.** Stack fill layers, masks and edge wear to combine leather, metal and glass across one model.",
      "**Try it in a browser first.** That’s the edition Get installs, and the separate desktop apps are free too.",
    ],
    bad: [
      "**Earlier Windows releases hit startup crashes.** A Windows user reported crashes at launch before the makers disabled a memory check they suspected.",
      "**Keep Painter for your material library.** We found no documented way to import Adobe’s adjustable SBSAR materials.",
      "**Its own project files may change.** TextureCraft’s makers call it an alpha and haven’t settled the format, so saved projects aren’t guaranteed to stay readable.",
    ],
  },
  window: {
    src: "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
    width: 1600,
    height: 1000,
    alt: "A cream 1970s portable TV with a crayon flower on its side in TextureCraft, with materials on the left, the flat texture beside the model, and layers on the right",
  },
  hideOriginalGallery: true,
  slides: [
    {
      src: "/store-preview/guides/substance-3d-painter/camera-texturecraft.webp",
      alt: "A vintage camera with a tan strap in TextureCraft, with materials on the left, its flat layout beside it, and layers on the right",
    },
    {
      src: "/store-preview/guides/texturecraft-review/workspace-texturecraft.webp",
      width: 1600,
      height: 1000,
      alt: "A portable TV in TextureCraft, with its flat texture beside it and crayon layers on the right",
      credit: { text: "Early version" },
      source:
        "https://github.com/storytold/texturecraft/tree/v0.7.4/docs/images",
    },
    {
      src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
      width: 1600,
      height: 1000,
      alt: "A vintage camera with black leather, satin metal and a tan strap, rendered in TextureCraft",
    },
    {
      src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
      alt: "The camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
    },
  ],
  originalLead:
    "/store-preview/guides/substance-3d-painter/paint-machine-painter.webp",
  headline: "What feels familiar in TextureCraft?",
  body: "**Painter users will recognize the layer stack and the flat texture beside the model.** Drop a material on the model to create a fill layer, then mask it to cover just the leather on a camera body.",
  result:
    "You can import OBJ, FBX, glTF and USD files. If an OBJ won’t open directly, create a new project first and bring the mesh in there.",
  snag: "In a desktop browser, you lose pen pressure and can’t adjust materials linked from MaterialCraft, a separate app for building materials.",
  comparison: "Features",
  tradeoff:
    "**Keep Painter if your studio shares SPP projects or adjustable SBSAR materials from Designer.** TextureCraft uses its own project format.\n\nPainter also supports OpenColorIO color settings. TextureCraft shows the setting but leaves it disabled.",
  performance:
    "This grade is for TextureCraft’s web version, which is what Get installs. It was slower than the maker’s Mac app at all three jobs on the same Mac. For heavy work, use the maker’s Mac app. That’s the one we timed against Substance Painter. On Linux, an earlier web build took about 47 minutes to bake the 4096 ambient occlusion map; ArmorPaint needed 2 seconds.",
  compatibility: {
    heading: "Can I carry on with my Painter projects?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the SPP file and a copy of Painter for anything that needs its original layers.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Painter project (.spp)",
          cells: [
            { status: "missing", text: "No SPP reader" },
            "**All 12 Painter projects were rejected**, and TextureCraft’s roadmap says it has no SPP reader.",
          ],
        },
        {
          app: "Exported texture maps + model with original UVs",
          cells: [
            { status: "partial", text: "One fill layer, per its makers" },
            "TextureCraft says a folder of maps becomes one fill layer **without the individual masks or layers**. We haven’t tried this with a Painter export.",
          ],
        },
        {
          app: "OBJ model that won’t open directly",
          cells: [
            { status: "partial", text: "Works via New Project" },
            "Start from File > New Project instead, which opened an OBJ that direct open rejected.",
          ],
        },
      ],
    },
    body: "**If you only need the finished surface**, export the texture maps from Painter and keep the model with its original UV layout.",
    evidence: {
      label: "TextureCraft’s roadmap at the 0.7.3 release",
      href: "https://github.com/storytold/texturecraft/blob/v0.7.3/ROADMAP.md?plain=1#L17-L21",
    },
  },
  stories: [
    {
      kind: "images",
      id: "wear-and-scratches",
      heading: "Can I give painted edges a worn finish?",
      body: "**The edge wear generator can expose metal under paint without you tracing each edge.** Here it reveals bright nickel along the lens rims once the surface maps are baked.\n\nBake the model first and check the bake again if the model changes. Look for a clock beside maps that need updating.\n\nAdobe’s Metal Edge Wear tool also uses baked maps to locate edges.",
      images: [
        {
          label: "TextureCraft, command-line render",
          src: "/store-preview/guides/substance-3d-painter/camera-render-texturecraft.webp",
          alt: "A camera with bright metal along the rims of its lens and black leather below a metal top, rendered in TextureCraft",
          width: 1600,
          height: 1000,
        },
        {
          label: "TextureCraft on Mac, camera in the baking view",
          src: "/store-preview/guides/substance-3d-painter/camera-baking-texturecraft.webp",
          alt: "The camera in gray in TextureCraft’s baking mode, with a list of maps to bake on the left",
        },
      ],
    },
    {
      kind: "images",
      id: "painting-by-hand",
      heading: "Can I paint on the model by hand?",
      body: "**Good for placing marks on the flat texture, though we haven’t tested a pen tablet.** You can paint on the flat texture and see where the stroke lands on the model. It works the other way too. This stroke on a ball appears on its flat texture.\n\nA mark we painted on the flat texture carried through to exported color and roughness maps. TextureCraft also describes painting across seams directly on the model without marking the back.\n\n**Pen support is newer than Painter’s.** TextureCraft’s release notes describe pressure support on Mac and Linux, but its guide rules it out in desktop browsers.\n\nOne person says it’s hard to change brush size with a pen without also changing hardness. Adobe documents pressure for size and flow in Painter.\n\nWe haven’t tested a tablet in either app.",
      images: [],
      clip: texturecraftPaint,
    },
    {
      kind: "images",
      id: "game-textures",
      heading: "Can I estimate how much memory my game textures need?",
      body: "**The free Budget maps mod estimates the memory needed for the textures in your project.** In the still picture, halving the width and height cuts the estimate from 9.33 MB to 2.33 MB.\n\nThere’s another way to cut memory use. For the vase and stand in the clip, choosing compressed formats and turning off mip levels lowers the estimate from 29.33 MB to 7 MB.\n\nTextureCraft lists export presets for Unreal, Unity, Godot and Roblox. Adobe lists Unreal, Unity and Roblox for Painter.\n\nBoth describe custom templates for studios that pack the maps differently. We haven’t tried the exports in a game engine.",
      images: [
        {
          label: "TextureCraft with the Budget maps mod",
          src: "/store-preview/guides/texturecraft-review/budget-maps-texturecraft.webp",
          alt: "The Budget maps window in TextureCraft, showing 9.33 MB at full resolution and 2.33 MB at half",
          width: 960,
          height: 600,
        },
      ],
      clip: workflowImage(texturecraftBudgetMaps).clip,
      credit: [
        {
          text: "The Budget maps mod",
          href: "https://github.com/BuilderIO/agent-native/tree/main/mods/texturecraft/texturecraft-budget-maps",
        },
      ],
    },
  ],
  takeaway:
    "**TextureCraft fits new props** when you want familiar layers and masks for free. It’s still in alpha and its project format may change, so finished textures are safer than relying on saved projects alone.\n\n**Stay with Painter** if your team exchanges SPP files, adjusts SBSAR materials or relies on OpenColorIO. A folder of exported images can’t give you those editing controls.",
  feedback: "We checked the same 16 features for Painter and TextureCraft.",
  gradeNote: "TextureCraft is just over a C overall.",
  method: [
    [
      "We used TextureCraft 0.7.4’s command-line tool for layers and masks, edge wear, baking and rendering, then opened the finished camera on Mac. We also painted and exported textures in TextureCraft 0.7.3 on Mac.",
    ],
    [
      "We used the makers’ documentation, release notes and public code for the other rows. We took Painter’s features from Adobe’s documentation.",
    ],
    [
      "We checked the OBJ workaround with TextureCraft 0.7.3 on Mac. Its release notes also describe the addition of pen pressure on Mac and Linux and the removal of a memory check after startup problems reported on Windows 11 in 0.7.0 through 0.7.2.",
    ],
    [
      "TextureCraft offers desktop apps for Windows, Mac and Linux. Get installs the web edition of 0.7.3.",
    ],
    ["Full support earns one point and partial support earns half."],
    [
      "We count unknowns as missing and again with those rows omitted. We show the lower score only if the letter stays the same and no more than one in five rows is unknown.",
    ],
    [
      "SPP is Painter’s own format, so its Compatibility says Native. Overall leaves it out. We tested opening 12 published projects with TextureCraft’s 0.7.3 command-line tool on Linux.",
    ],
    ["It rejected all 12. We didn’t repeat this test in the web edition."],
    [
      "We timed TextureCraft 0.7.4 against Substance 3D Painter 12.2.1 on a Mac. A separate Linux test with an NVIDIA L4 graphics card compared its web edition with ArmorPaint 1.1 and Material Maker 1.8.",
    ],
    [
      "Bug reports illustrate problems and don’t count toward user feedback grades.",
    ],
    [
      {
        text: "TextureCraft’s file and painting tools",
        href: "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md",
      },
      " · ",
      {
        text: "Mac field notes",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/cad/README.md",
      },
    ],
    [
      {
        text: "Windows startup report",
        href: "https://github.com/storytold/texturecraft/issues/1048",
      },
      " · ",
      {
        text: "The memory check change",
        href: "https://github.com/storytold/texturecraft/pull/1040",
      },
    ],
    [
      {
        text: "Painter on Steam",
        href: "https://store.steampowered.com/app/4329260/",
      },
      " · ",
      {
        text: "Designer material parameters",
        href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/manage-parameters/parameter-presets",
      },
    ],
  ],
  original: "substance-3d-painter",
  studies: {},
  notes: {
    "painter-projects":
      "TextureCraft’s roadmap for version 0.6.1 says it has no reader for Painter’s .spp files.",
    "studio-color":
      "TextureCraft shows the OpenColorIO setting but doesn’t let you use it.",
    "pen-pressure":
      "Adobe documents pressure for brush size and flow. In TextureCraft, desktop browsers lack pen pressure. The Mac and Linux apps support it. We haven’t tried a pen.",
    "alembic-models":
      "Adobe documents Alembic mesh import. Painter and TextureCraft bring in a single frame. TextureCraft rules out older HDF5 files. Whether Painter opens that older format is unknown.",
    "layer-masks":
      "Use a mask to limit a layer to part of the model. On our camera, a mask kept the leather below the metal top.",
    "smart-materials":
      "Painter offers Metal Edge Wear. In TextureCraft, an edge wear mask exposed nickel around the lens.",
    "mesh-map-baking":
      "Baking records details such as the curvature of a surface so a mask can follow its edges. We baked the camera before adding wear to the rims.",
    "export-presets":
      "Adobe and TextureCraft list presets for Unreal, Unity and Roblox. TextureCraft also lists Godot 4.",
    "udim-tiles":
      "Painter and TextureCraft let you set the resolution separately for each UV tile.",
    "auto-unwrap":
      "TextureCraft creates a flat layout if the model has none. Adobe also documents automatic unwrapping.",
    "path-tracing":
      "Adobe documents the Iray renderer. TextureCraft’s command-line tool rendered the camera.",
    "channel-blending":
      "Painter and TextureCraft let you blend color, roughness and height separately.",
    "island-fill":
      "Fill a single UV island, such as one panel of a jacket, without painting the neighboring pieces.",
    "warp-projection": "Useful for logos and labels on curved parts.",
    "camera-rotation":
      "Painter and TextureCraft let you switch between free rotation and a camera that stays level.",
    "flat-view":
      "Painter and TextureCraft let you rotate, pan and zoom the flat layout.",
  },
  questions: [
    [
      "Is TextureCraft really free?",
      "**Yes.** TextureCraft is free under the MIT or Apache 2.0 license. Adobe lists Painter in its US$59.99 monthly Substance 3D Collection. Steam lists the Indie plan at US$24.99 a month or Painter 2026 at US$199.99 once, with feature updates until March 2027.",
      "Adobe's Substance 3D prices",
      "https://www.adobe.com/products/substance3d/apps/painter.html",
    ],
    [
      "Will I lose my work if TextureCraft crashes?",
      "**Crash recovery isn’t verified here.** The recovery options described in the 0.7.4 release notes are newer than the edition Get installs, and we haven’t tested them.",
      "TextureCraft 0.7.4 release notes",
      "https://github.com/storytold/texturecraft/releases/tag/v0.7.4",
    ],
    [
      "Can I use my SBSAR materials in TextureCraft?",
      "**Keep Painter for adjustable SBSAR files.** TextureCraft doesn’t list an SBSAR importer. Exporting a material as images leaves its sliders behind. On desktop, materials made in MaterialCraft can keep their controls if you install both apps.",
      "What TextureCraft can import",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/features.md",
    ],
    [
      "Can Claude or another AI agent do the texturing?",
      "**An agent can bake maps, add layers, paint and export.** We textured the camera without an agent, so we haven’t checked how well one handles that job. Adobe documents Python scripting for Painter.",
      "How agents control TextureCraft",
      "https://github.com/storytold/texturecraft/blob/v0.7.4/docs/control-protocol.md",
    ],
    [
      "How big do TextureCraft projects get?",
      "**Project files can exceed 1 GB.** One user reported a project with four large texture tiles and a couple of layers exceeding 1 GB in TextureCraft 0.3, and we haven’t measured project sizes in the current version.",
      "The report about file size",
      "https://github.com/storytold/texturecraft/issues/200",
    ],
  ],
  reports: [
    {
      name: "TextureCraft",
      miss: "**Easier brush control with a pen.** Early Windows versions also drew reports of startup failures.",
      quotes: [
        {
          emphasis: "close at startup",
          text: "TextureCraft 0.7.0, 0.7.1 and 0.7.2 close at startup on my Windows 11 PC",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/texturecraft/issues/1048",
        },
        {
          emphasis: "difficult to perform a perfectly horizontal drag",
          text: "For pen users it is difficult to perform a perfectly horizontal drag.",
          source: "GitHub, 2026, on changing the brush size",
          href: "https://github.com/storytold/texturecraft/issues/545",
        },
      ],
    },
    {
      name: "Substance 3D Painter",
      quotes: [
        {
          emphasis: "easily run out of VRAM",
          text: "With 16GB I can easily run out of VRAM and encounter serious slow downs when working with multiple 4K texture sets in Substance Painter.",
          source: "Hacker News, September 21, 2022",
          href: "https://news.ycombinator.com/item?id=32924959",
        },
      ],
    },
  ],
};
