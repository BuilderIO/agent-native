import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const materialcraft: AppGuide = {
  id: "materialcraft",
  name: "MaterialCraft",
  path: "/apps/reviews/materialcraft/",
  title:
    "MaterialCraft review: A free app for making 3D materials, compared with Substance 3D Designer",
  description:
    "MaterialCraft looks like Substance 3D Designer, opens its SBS projects and costs nothing. See which projects survive the move, why colors can turn pale, and who should stay with Adobe.",
  edition:
    "Tested December 2026 · MaterialCraft 0.5.0 in a browser and with its command-line tool on a Mac",
  choice: "A free, open-source Substance 3D Designer alternative",
  reason:
    "MaterialCraft is laid out like Designer and **can rebuild a real Designer project from its SBS file**. It’s also very new, and some detailed materials stop with an error.",
  verdict: {
    intro:
      "MaterialCraft is **the one to try when you have Designer projects and don’t want to keep paying Adobe**. Simple materials can come across almost unchanged. Detailed ones are a gamble, so keep Designer until yours have made the trip.",
    good: [
      "**You’ll know where everything is.** The blocks sit in the middle, the 3D and flat previews below them and the settings on the right, just as they do in Designer.",
      "**Your old projects may still work.** A painted wood material made in Designer opened with its connections, its slider and its pattern intact.",
      "**You can share a material without paying for the app.** Anyone can open your project on Windows, Mac, Linux or in a browser, with no account.",
    ],
    bad: [
      "**Detailed materials can stop with an error.** Some blocks give up when a pattern gets too fine, and one person who went through the code found no setting to raise the limit.",
      "**Colors can come out pale.** A project from Designer may need one export setting changed before its colors match.",
      "**It can’t make an SBSAR.** If your team opens those in Painter or a game engine’s Substance plug-in, MaterialCraft can’t replace Designer.",
    ],
  },
  window: {
    src: "/store-preview/guides/materialcraft/stone-wall-materialcraft.webp",
    width: 1600,
    height: 1000,
    alt: "A stone wall material in MaterialCraft, with connected blocks at the top, the stone on a rounded cylinder and as a flat image below, and three sliders on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/materialcraft/stone-wall-materialcraft.webp",
      alt: "A stone wall material in MaterialCraft with its blocks grouped in colored frames",
      caption:
        "A stone wall in MaterialCraft. Colored frames keep the stones, their shape and their color apart, and the sliders on the right change the wall.",
    },
    {
      src: "/store-preview/guides/materialcraft/stone-wall-designer.webp",
      width: 1920,
      height: 1049,
      alt: "A stone wall material in Substance 3D Designer",
      caption:
        "A stone wall in Substance 3D Designer. It’s a different project, but the window is arranged the same way. Adobe’s own picture.",
      source:
        "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/home",
    },
    {
      src: "/store-preview/guides/materialcraft/painted-wood-materialcraft.webp",
      alt: "A painted wood project made in Designer, open in MaterialCraft with all its blocks connected",
      caption:
        "A painted wood project made in Designer, open in MaterialCraft. Every block and connection came across. The 3D preview is paler than Designer’s.",
      source:
        "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/tree/main/docs/showcase/painted-wood",
    },
    {
      src: "/store-preview/guides/materialcraft/painted-wood-designer.webp",
      width: 1568,
      height: 931,
      alt: "The painted wood project in Substance 3D Designer, with menus in Chinese",
      caption:
        "The painted wood project where it was made, in the Chinese version of Substance 3D Designer. Picture by the project’s author, Long Hao.",
      source:
        "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/tree/main/docs/showcase/painted-wood",
    },
    {
      src: "/store-preview/guides/materialcraft/export-materialcraft.webp",
      alt: "MaterialCraft’s Export window with Raw chosen for the first image",
      caption:
        "MaterialCraft’s Export window. Choosing Raw for the base color is what brings this Designer project’s colors back.",
      source:
        "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/tree/main/docs/showcase/painted-wood",
    },
  ],
  headline: "How does it feel next to Designer?",
  body: "Familiar, right down to the names. **Flood fill, Edge detect, Tile sampler and the rest go by the names you already know in MaterialCraft**, and you connect them from left to right. You can group blocks in colored frames and turn a setting into a slider. MaterialCraft shows only one material’s blocks at a time, so you can’t keep two open in tabs.",
  result:
    "For a simple wall or painted surface, MaterialCraft covers the whole job. You can build the pattern, see it on a model, adjust it with sliders and save the images a game or 3D app needs.",
  snag: "**The preview can fool you.** MaterialCraft starts with a small preview while you work, and fine detail can vanish from it. Our stone wall lost the gaps between its stones and looked like plain rock. Set the size above the flat preview to match your material before you judge it.",
  comparison: "Features",
  tradeoff:
    "**MaterialCraft has the basic tools and a big library of ready-made parts.** Designer still wins on what happens afterward. Its SBSAR files carry your sliders into other apps. It also gives you more freedom with fonts. If a project’s font is missing, MaterialCraft swaps in a plain one without telling you.",
  compatibility: {
    heading: "Can it open my Designer projects?",
    body: "Often, but test yours first. We opened eight finished materials that people had shared as SBS files. **Five came through, including rusted steel and a painted crate.** A bark material and a stone floor stopped with an error, and some aged wood planks hadn’t finished after seven minutes. Those three are samples from Allegorithmic, the company that created Designer.\n\nWe had Designer’s own images for three of the five, all by the same person, and MaterialCraft’s patterns lined up with them. The owner of about 4,100 purchased projects had less luck at first. After an update, they tried one again and wrote “Most of this is fixed now,” though it still failed at 1024 pixels, a normal size for that material.\n\nWe haven’t opened a MaterialCraft file in Designer, and its makers don’t promise the trip back works. Keep your original SBS files.",
    evidence: {
      label: "Read that owner’s before and after",
      href: "https://github.com/storytold/materialcraft/issues/376#issuecomment-7606990116",
    },
  },
  stories: [
    {
      kind: "images",
      id: "matching-colors",
      heading: "Why do my colors look washed out?",
      body: "MaterialCraft brightens the base color when it exports, and a project from Designer may not expect that. **In the Export window, change that image’s color space from Automatic to Raw.** With this painted wood, that one change made MaterialCraft’s image match Designer’s.\n\nLeave it on Automatic for materials you start in MaterialCraft. Our stone wall came out in the colors we picked. **It’s MaterialCraft’s flat preview that shows those too dark**, so judge the image you export.",
      images: [
        {
          label: "Substance 3D Designer",
          src: "/store-preview/guides/materialcraft/wood-colors-designer.webp",
          alt: "Olive paint worn away to brown wood, exported from Substance 3D Designer",
        },
        {
          label: "MaterialCraft, Automatic",
          src: "/store-preview/guides/materialcraft/wood-colors-automatic-materialcraft.webp",
          alt: "The same worn paint exported from MaterialCraft, much paler",
        },
        {
          label: "MaterialCraft, Raw",
          src: "/store-preview/guides/materialcraft/wood-colors-raw-materialcraft.webp",
          alt: "The same worn paint exported from MaterialCraft with Raw chosen, matching Designer",
        },
      ],
      credit: [
        {
          text: "Painted wood project and Designer pictures by Long Hao, from DCC-MCP",
          href: "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/tree/main/docs/showcase/painted-wood",
        },
        ", ",
        {
          text: "MIT license",
          href: "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/blob/main/LICENSE",
        },
      ],
    },
    {
      kind: "images",
      id: "sliders",
      heading: "Can I give someone sliders to adjust?",
      body: "Yes, if they use MaterialCraft too. Right-click a setting, expose it, and it becomes a slider anyone can move. **These two walls are the same MaterialCraft project with two sliders changed.**\n\nTo pass those sliders to another app, MaterialCraft saves its own MCMAT file. According to its makers, that works in TextureCraft’s desktop app. Painter and other apps with Substance support need an SBSAR, and MaterialCraft can’t make one.",
      images: [
        {
          label: "MaterialCraft, large stones",
          src: "/store-preview/guides/materialcraft/large-stones-materialcraft.webp",
          alt: "A stone cylinder with a few large stones, made in MaterialCraft",
        },
        {
          label: "MaterialCraft, small stones",
          src: "/store-preview/guides/materialcraft/small-stones-materialcraft.webp",
          alt: "The same stone cylinder with many small stones, made in MaterialCraft",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "ready-made-parts",
      heading: "Can I start from something ready-made?",
      body: "Yes. MaterialCraft comes with brick, tile and fiber patterns, dozens of noises, and finished materials such as concrete, metal and old painted planks. **Most of them work, but not all.** At 1024 pixels, Dirt 4, Paper 005 and a few others gave us an error instead. Some work at a smaller size, or until you make them very fine.\n\nYou’ll be choosing by name. In the browser, MaterialCraft’s library shows a simple icon for each kind of part, not a picture of what it makes.",
      images: [
        {
          label: "MaterialCraft",
          src: "/store-preview/guides/materialcraft/library-materialcraft.webp",
          alt: "MaterialCraft’s library open at its finished materials, including bricks, concrete, fabric, metal and tiles",
        },
      ],
      credit: [
        {
          text: "Painted wood project in the background by Long Hao, from DCC-MCP",
          href: "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/tree/main/docs/showcase/painted-wood",
        },
        ", ",
        {
          text: "MIT license",
          href: "https://github.com/dcc-mcp/dcc-mcp-substance3d-designer/blob/main/LICENSE",
        },
      ],
    },
  ],
  takeaway:
    "**Switch if you make your own materials and only need the finished images.** MaterialCraft suits game projects, 3D scenes and anyone learning how materials are built. If you already have Designer projects, open copies of the ones you care about most before you cancel anything.\n\n**Stay with Designer if other people adjust your materials.** The same goes if you sell them, or if a deadline depends on a detailed one. When MaterialCraft stops on a block, you’ll have to simplify it or make the material smaller, and even that doesn’t always help.",
  feedback:
    "The features grade checks Designer and MaterialCraft against the same 18 tools. We tried 14 of them in MaterialCraft ourselves, in a browser or with its command-line tool on a Mac, but didn’t open its desktop app. The other four MaterialCraft rows come from its makers’ documentation and source code, and every Designer row comes from Adobe’s documentation. We didn’t run Designer. MaterialCraft’s user feedback isn’t graded, because every report we found is on its bug tracker, and those never count. Designer’s has enough reports, but its score isn’t settled yet. Compatibility isn’t graded, because eight shared projects are too few and we haven’t opened a MaterialCraft file in Designer. Speed hasn’t been measured for either app, so neither has an overall grade. MaterialCraft is too new for a development grade.",
  original: "substance-3d-designer",
  studies: {},
  notes: {},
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
      "**Yes, with mods, small add-ons from the Store.** “Find dead ends” points out blocks that don’t lead anywhere, and “Trace impact” shows what a change will affect. Neither one edits your material.",
      "Browse the mods",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "MaterialCraft",
      miss: "**Room for detail.** People report noises and patterns that stop with an error once they get fine or large. One also got base colors that were too bright.",
      quotes: [
        {
          text: "some library noises fail at higher scales",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/548",
        },
        {
          text: "Base color comes out too bright.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/376#issuecomment-7606990116",
        },
      ],
    },
    {
      name: "Substance 3D Designer",
      love: "**The materials it makes, and the way you build them.** People enjoy working from connected blocks and say it suits almost any surface.",
      miss: "**A way out of Adobe.** The subscription comes up most. Others lose track of large projects or find there are too many blocks to learn.",
      quotes: [
        {
          text: "Substance Designer is so cool... it makes texturing and environment art so much more fun.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/nibs-deluxe.bsky.social/post/3n3wwj77or22g",
        },
        {
          text: "Personally I use substance designer since its ideal for making seamless materials of just about every complexity",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/7hrone.bsky.social/post/3lmdflvtaoc2q",
        },
        {
          text: "they bought the company that created them when I thought I was finally free of adobe products so now I STILL have to give them money",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/runzi333.bsky.social/post/3kvjdaz6w2627",
        },
        {
          text: "The problem is that I'm a bear of little brain and once it gets to noodle soup territory, my synapses go on strike. It's why I never got on with substance designer.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/owenrichardscgi.bsky.social/post/3ltr62xnans2w",
        },
      ],
    },
  ],
};
