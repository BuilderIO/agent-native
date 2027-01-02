import { materialcraftFinish } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const materialcraft: AppGuide = {
  id: "materialcraft",
  name: "MaterialCraft",
  path: "/apps/reviews/materialcraft/",
  title:
    "MaterialCraft review: A free app for making 3D materials, compared with Substance 3D Designer",
  description:
    "Can you use MaterialCraft for free and still send editable projects back to Substance 3D Designer? See what survives when you save a copy.",
  edition: "Tested December 2026",
  choice: "A free, open-source Substance 3D Designer alternative",
  reason:
    "**Build a surface once and change it with sliders.** Anyone you share the project with can open it in a browser without an account.",
  verdict: {
    intro:
      "MaterialCraft lets you build a stone wall for free and resize the stones with a slider. What happens when the next artist **opens your project in Designer**?",
    good: [
      "Start with **ready-made patterns** from the library and connect them to build your own material.",
      "**A slider can change a whole wall.** Make the stones smaller and the pattern updates on the model.",
      "Teammates can adjust the project **in a browser** without paying or creating an account.",
    ],
    bad: [
      "**Try the final resolution early.** Some patterns fail when you add detail. A user who checked the code found no setting to raise the limit.",
      "**Keep your original SBS file.** Nearly half the projects we tried lost our edit and the connections between blocks when we reopened them in Designer. A few others kept the edit but looked different.",
    ],
  },
  window: {
    src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
    width: 1628,
    height: 1350,
    alt: "Connected blocks and a glazed green tile on a rounded cube in MaterialCraft on Mac",
  },
  slides: [
    {
      src: "/store-preview/guides/materialcraft/stone-wall-materialcraft.webp",
      alt: "Stone wall on a cylinder and in a flat preview beside the graph, with Stones across set to 11, Surface grain to 0.55 and Gap width to 2.50",
    },
  ],
  headline: "Will MaterialCraft feel familiar after Designer?",
  body: "You still **connect blocks** to build a material and see it on a model. You can turn a setting into a slider, but MaterialCraft can’t publish the SBSAR file you’d need to use it in Painter.",
  result:
    "For a simple wall or painted surface, MaterialCraft covers the whole job. You can build the pattern, see it on a model, adjust it with sliders and save the images a game or 3D app needs.",
  snag: "**Check the render before you commit** to a library pattern. Some failed when we rendered them, including Dirt 4. One user got it working at a smaller size.",
  comparison: "Features",
  tradeoff:
    "Choose **Designer** if a teammate needs to adjust wear or color in Painter. An SBSAR file carries the sliders you choose to share.\n\nMaterialCraft has a large library of patterns, but check any lettering. If a project font is missing, MaterialCraft usually swaps in Liberation Mono without warning.",
  gradeNote:
    "MaterialCraft barely earned an overall C (51.5, where C starts at 50). We changed the computer and the tasks in our speed test, so the new grade doesn’t tell us whether the app got faster.",
  performance:
    "The version you install here is the **web edition**. On our test material, we waited several seconds to see a Levels or blend change. The Mac app opened, edited and exported the material faster in a separate test. Both editions earned a D for speed.",
  compatibility: {
    heading: "Can it open my Designer projects?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Work on a copy.** Even if the project opens, check your edits and the connections between blocks in Designer before sending it on. Include the SBS file’s separate resources folder.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Designer projects (.sbs)",
          cells: [
            {
              status: "partial",
              text: "7 of 12 kept edits, 4 looked right",
            },
            "The projects that lost our edit and their block connections were all metals built from the same blocks. Even when our edit survived, the finish could change.",
          ],
        },
        {
          app: "Published SBSAR",
          cells: [
            { status: "missing", text: "Can’t open it" },
            "MaterialCraft can’t open an SBSAR, or make one for Painter or a game engine’s Substance plug-in. If you only have a published SBSAR, **ask for the SBS project** so you can edit the blocks.",
          ],
        },
      ],
    },
    body: "**Check the texture size** if a saved copy looks different in Designer. MaterialCraft can set a resolution where the original left it blank. That made our stone and rust look finer. Its makers don’t guarantee every edit will carry over.",
    evidence: {
      label: "MaterialCraft’s file formats",
      href: "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    },
  },
  stories: [
    {
      kind: "images",
      id: "ready-made-parts",
      heading: "Do I need to draw every tile by hand?",
      body: "**Build one tile** and let the pattern repeat. In this glazed pattern, one block changes the color of every tile and another softens the edges.\n\nYou can also start with a library pattern. Try it at the size you need before building the rest of the material around it.",
      images: [
        {
          label: "MaterialCraft, Mac editor",
          src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
          alt: "Connected blocks above a glazed green tile on a rounded cube in MaterialCraft on Mac",
          width: 1628,
          height: 1350,
        },
        {
          label: "MaterialCraft, Mac command-line render",
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "Green tiles with a glazed finish on a rounded surface",
        },
      ],
    },
    {
      kind: "story",
      id: "check-the-finish",
      heading: "Can I see how glossy a material looks on a 3D object?",
      blocks: [
        {
          text: [
            "**Turn the cube to see where it catches the light.** The highlights move across its corners, making the gloss easier to judge than in the flat view.",
          ],
        },
        {
          text: [
            "The flat view is better for spotting where the pattern repeats. The 3D preview has its own lighting, so the finish can look different in your scene.",
          ],
        },
      ],
      clip: materialcraftFinish,
    },
    {
      kind: "story",
      id: "share-a-material",
      heading: "Can someone else adjust your material later?",
      blocks: [
        {
          text: [
            "**Share the MaterialCraft project** so teammates can adjust it in a browser without an account. To use its sliders in TextureCraft, they need both desktop apps installed.",
          ],
        },
        {
          text: [
            "A teammate can change how many stones fit across the wall, roughen the surface or widen the gaps without rebuilding the pattern.",
          ],
        },
        {
          images: [
            {
              label: "MaterialCraft",
              src: "/store-preview/guides/materialcraft/stone-wall-materialcraft.webp",
              alt: "Stone wall on a cylinder and in a flat preview beside the graph, with Stones across set to 11, Surface grain to 0.55 and Gap width to 2.50",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "MaterialCraft can’t export an SBSAR file, so you can’t pass those sliders on to someone using Substance 3D Painter or a game engine plug-in. You can send finished texture images instead.",
          ],
        },
      ],
    },
  ],
  takeaway:
    "**Choose MaterialCraft if your game or scene needs finished images.** Keep your original SBS projects in Designer because moving them back can change the finish or break connections between blocks.\n\n**Stay with Designer if clients need adjustable SBSAR files.** It’s also safer on a tight deadline, since simplifying a pattern or reducing its size won’t always fix a failed render.",
  feedback:
    "If you send a material to another artist, check which controls they can still use in their app.",
  method: [
    [
      "We used the web edition for Designer projects and the Mac app and its command-line tool for the other feature checks. We also consulted its makers’ documentation and source code. For the web edition’s speed grade, we replaced a three-task Linux test with a four-task Mac test.",
    ],
    [
      "We built and rendered the glazed tile with MaterialCraft’s Mac command-line tool (0.5.0), then opened it in the Mac app. The same tool rendered 163 of 180 library items at 1024 pixels and failed on 17, including Dirt 4.",
    ],
    [
      "The stone wall and rotating preview show MaterialCraft in a browser. MaterialCraft is also available for Windows, Mac and Linux.",
    ],
    ["Every Designer row comes from Adobe’s documentation."],
    [
      "We tried 12 Designer projects in MaterialCraft’s web edition (0.5.0) and Designer 16.1.2, both on Mac.",
    ],
    [
      "Other people made and published all 12. Five are metals built from the same six blocks with different values.",
    ],
    [
      "We opened each one in MaterialCraft within 15 minutes, changed one value, saved it as SBS and opened the copy in Designer next to the original with the same change. Partway through, we set a 30-minute limit for recalculating after the change.",
    ],
    [
      "Two projects got a second try because the first ended without a result, and only the second counts. All 12 opened in MaterialCraft, 7 of the 12 saved copies opened in Designer with our change in place and no repair, and 4 of those 7 looked right to both of our AI readers.",
    ],
    [
      "Two of the 7, a stone and a rust, showed finer detail than the originals.",
    ],
    [
      "MaterialCraft saves a picture size of 1024 px into the copy. Those originals set none, so Designer draws them at 256 px.",
    ],
    ["The readers disagreed about the last one, a set of wood planks."],
    [
      "The other five copies are the metals. They opened in Designer without the connections between their blocks, and our change wasn’t in place there.",
    ],
    [
      "In MaterialCraft, their specular and gloss pictures were black, though the originals show colors in Designer.",
    ],
    [
      "We didn’t score how the other seven looked inside MaterialCraft, because we hadn’t set the two apps to the same picture size or the same 3D light. That was our mistake, and we decided to leave that comparison out after seeing the readers’ answers.",
    ],
    [
      "SBS is Designer’s own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Bug reports illustrate specific problems and don’t count toward user feedback grades.",
    ],
  ],
  original: "substance-3d-designer",
  studies: {},
  notes: {
    "publish-sbsar":
      "MaterialCraft saves its own MCMAT file instead. Its makers list TextureCraft as the app that reads it.",
    "outside-fonts":
      "MaterialCraft uses a font saved with the project, but has no command to add one. If the font is missing, it normally substitutes Liberation Mono without warning.",
    "sbs-projects":
      "All our Designer projects opened in MaterialCraft. Nearly half lost our edit and their block connections back in Designer, and a few others kept the edit but looked different.",
    "adjust-in-painter":
      "Designer’s sliders work in Substance 3D Painter. MaterialCraft’s sliders work in TextureCraft’s desktop app if both apps are installed. Its web edition only displays them.",
    "ready-made-blocks":
      "Most library items rendered on the Mac, but some failed at higher resolution, including Dirt 4. Try your pattern at the size you plan to export.",
    "svg-artwork":
      "Designer and MaterialCraft leave out an SVG’s text unless you turn it into shapes first. Designer also doesn’t support gradients, and MaterialCraft leaves out linked pictures.",
    "image-export":
      "Designer and MaterialCraft save PNG, TGA, EXR and more. In the Mac app, we exported a height map as a 16-bit PNG.",
    "connected-blocks": "In both apps you connect blocks to build a material.",
    "3d-preview": "Both apps show the material on a model as you work.",
    "value-functions": "Calculate a single value and use it anywhere.",
    "fx-maps": "Scatter and repeat shapes by rule.",
    "frames-and-comments":
      "Use frames and comments to label parts of a large project.",
    "navigation-pins": "Jump between marked spots.",
  },
  questions: [
    [
      "Is MaterialCraft really free?",
      "**Yes, and you don’t need an account.** It’s open source under the MIT or Apache 2.0 license. Designer comes in Adobe’s $59.99 a month Substance 3D Collection. Steam also sells it, for $24.99 a month in the Indie plan or $199.99 once for the 2026 version.",
      "Adobe’s Substance 3D prices",
      "https://www.adobe.com/products/substance3d/apps/designer.html",
    ],
    [
      "Can I use MaterialCraft materials in Blender or a game engine?",
      "**Yes, as images.** Export the base color, normal, roughness, metallic and height, then connect them in your 3D app. MaterialCraft can also export MaterialX, for apps that read it.",
      "What MaterialCraft exports",
      "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    ],
    [
      "Can MaterialCraft open an SBSAR?",
      "**No. Ask for the SBS project instead.** An SBSAR holds the finished material and the sliders its author chose, not the blocks behind it.",
      "Adobe on SBSAR files",
      "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    ],
    [
      "Which MaterialCraft file should I send to someone else?",
      "**Send an MCRAFT file if they use MaterialCraft.** It keeps the project and its images together. An SBS project stores its images in a separate folder, so zip the SBS file and that folder together.",
      "How MaterialCraft saves projects",
      "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    ],
    [
      "Can I add features to MaterialCraft?",
      "**Yes, with mods, small add-ons from Apps & Mods.** “Find dead ends” points out blocks that don’t lead anywhere, and “Trace impact” shows what a change will affect. Neither one edits your material.",
      "Browse the mods",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "MaterialCraft",
      miss: "**Noise patterns that work at larger sizes.**",
      quotes: [
        {
          emphasis: "fail at higher scales",
          text: "some library noises fail at higher scales",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/548",
        },
      ],
    },
    {
      name: "Substance 3D Designer",
      quotes: [
        {
          emphasis: "really liked the approach",
          text: "I've done a bit of texturing with Substance Designer and really liked the approach, just not been doing this kind of 3D work lately.",
          source: "Hacker News, July 4, 2021",
          href: "https://news.ycombinator.com/item?id=27733108",
        },
      ],
    },
  ],
};
