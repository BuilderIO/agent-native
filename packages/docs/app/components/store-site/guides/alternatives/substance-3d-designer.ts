import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const substance3dDesignerAlternatives: AlternativesGuide = {
  slug: "substance-3d-designer",
  lead: "Substance 3D Designer lets you build a brick wall from math, then change your mind about the bricks. That freedom comes from its huge set of ready-made parts, and the free apps have libraries of their own.",
  overview:
    "Material Maker has the longer track record, with public versions since 2018. MaterialCraft looks more like Designer and lists more ready-made blocks, but **it first came out in November 2026, and some detailed materials stop with an error**.",
  original: {
    intro:
      "Adobe’s app for building materials you can keep adjusting, from cobblestones to fabric.",
    good: "**You can hand someone a material with sliders on it.** They change the wear or color in Substance 3D Painter and other apps without seeing how it was built.",
    bad: "**It takes real time to learn, and buying it from Adobe means a bundle.** The Substance 3D Collection costs $59.99 a month. On Steam, the Indie plan with Designer and Painter is $24.99 a month, or you can buy the 2026 version for $199.99, with updates until March 2027.",
    slides: [
      {
        src: "/store-preview/guides/substance-3d-designer/stone-designer.webp",
        alt: "A stone material in Substance 3D Designer, shown as connected blocks, on a cylinder and as a flat image",
        caption:
          "A stone wall in Substance 3D Designer: the blocks that build it, the result on a model, and the flat image. Adobe’s own picture.",
        source:
          "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/home",
      },
    ],
    review: {
      intro:
        "In Substance 3D Designer you never paint a brick wall. You connect blocks: one makes the brick pattern, another chips the edges, another adds dirt. Change a block near the start and everything after it follows. It’s satisfying when it works and bewildering when the web of lines gets big.",
      good: [
        "**Nothing you make is final.** Change the size of the pattern a week later, and the wear you added on top stays.",
        "**It’s hard to outgrow.** One artist uses it for seamless materials of just about any complexity. Another makes whole sets of leaf shapes in it without sculpting one.",
        "**Your materials keep their controls in Painter.** Whoever paints with your material can still move the sliders you chose to share.",
      ],
      bad: [
        "**Big materials turn into noodle soup.** That’s one person’s name for the tangle of lines, and the reason they never got on with it. Name and group your blocks from the start.",
        "**Simple things can take several steps.** One person needed three blocks to draw a rectangle with rounded corners.",
        "**Buying it doesn’t always feel like owning it.** People complain most about it belonging to Adobe. One says they bought a lifetime license before Adobe took over and then saw the app go subscription-only.",
      ],
      quotes: [
        {
          text: "Personally I use substance designer since its ideal for making seamless materials of just about every complexity",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/7hrone.bsky.social/post/3lmdflvtaoc2q",
          kind: "good",
        },
        {
          text: "Oh substance designer, I forgot about your learning curve but love the results you give back",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/cryptidmutt.bsky.social/post/3lco452ftp22a",
          kind: "good",
        },
        {
          text: "The problem is that I'm a bear of little brain and once it gets to noodle soup territory, my synapses go on strike.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/owenrichardscgi.bsky.social/post/3ltr62xnans2w",
          kind: "bad",
        },
        {
          text: "Is it weird to anyone else that, in Substance Designer, to make something as simple as a rectangle shape with rounded corners, I need to use 3 different nodes?",
          source: "Bluesky, 2023",
          url: "https://bsky.app/profile/viridianth.bsky.social/post/3kbb77mu6js2x",
          kind: "bad",
        },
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
          q: "Is Substance 3D Designer hard to learn?",
          a: "**It depends on what you want to make.** One person made several usable textures for their models after a single day. On day two, another was enjoying it but lost among too many blocks.",
          sources: [
            [
              "One user on learning Designer in a day",
              "https://bsky.app/profile/met4l-h4ven.bsky.social/post/3mgmgnov53c2i",
            ],
            [
              "A user on Designer",
              "https://bsky.app/profile/alveria.bsky.social/post/3lggqqgstx22v",
            ],
          ],
        },
        {
          q: "Does Substance 3D Designer work on Linux?",
          a: "**Yes, but one person found it mostly unusable.** Steam lists a Linux version. Theirs started fine, then crashed at random when they used certain blocks.",
          sources: [
            [
              "Designer on Steam",
              "https://store.steampowered.com/app/4329280/",
            ],
            [
              "Another user on Designer",
              "https://bsky.app/profile/haffisnatten.bsky.social/post/3lw2b7ckkdc26",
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
      good: "**You can start with patterns and noises instead of making your own.** Its library lists them beside your blocks, and the previews show the result flat and on a model. Its manual says it exports for Unity, Unreal and Godot, and can paint your material onto a 3D model.",
      bad: "**You’d start your Designer materials again.** Its documentation doesn’t list Designer’s files among those it opens. For Blender, its manual says it exports the images and you connect them yourself.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/medieval-wall-material-maker.webp",
          alt: "A brick and timber wall in Material Maker, with connected blocks in the middle, the pattern as a flat image and the finished wall on a cube",
          caption:
            "A timbered brick wall in Material Maker 1.8. It’s one of the sample materials that come with the app.",
        },
      ],
      review: {
        intro:
          "Material Maker is built on the same idea as Designer. You drop in a pattern, connect it to a color or a noise, and watch the result on a model. It’s built with the Godot game engine.",
        good: [
          "**One person likes it better than Designer.** They tried it after Adobe’s takeover, found it easier and more enjoyable, and called Designer clumsy.",
          "**You can end up making textures for fun.** One game maker only wanted help with bumpy surfaces, then found that making whole textures from scratch was fun.",
          "**You can change a pattern without starting over.** One person liked how quickly they could adjust shapes and textures.",
        ],
        bad: [
          "**Painter won’t get your sliders.** Material Maker doesn’t make the SBSAR files Designer hands over, so whoever paints with your material gets finished images.",
          "**Its painting is basic.** You can paint on a model, but a fan says it’s not a full painting app. Plan on a second app for detailed work.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Surprisingly I found it much easier and enjoyable to use.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36614669",
          },
          {
            kind: "good",
            text: "I honestly only got Material Maker to help me out with making some normal maps but it turns out making your own textures from scratch is actually pretty fun",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/youmegravity.itch.io/post/3myhiq3lzws2m",
          },
          {
            kind: "bad",
            text: "It also crashes or bugs out and needs restarting too often.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/ninealex.bsky.social/post/3mqjktlizks2y",
          },
          {
            kind: "bad",
            text: "materials in Material Maker always feel flat and muted due to their default lighting for the preview mesh.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/alapidis.bsky.social/post/3mcuup64e3k2y",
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
            a: "**It depends on the engine.** Its manual says Unity and Godot get a finished material. For Unreal Engine 5 you change one setting first, and then a script builds the material for you. In Unreal Engine 4 you connect it by hand.",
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
      good: "**It can rebuild a Designer project from its SBS file.** More than half of the shared materials we opened gave usable images. The window is laid out like Designer’s too.",
      bad: "**Detailed materials can stop with an error.** A bark and a stone floor did, and some wood planks were still running after seven minutes. Colors from a Designer project can also come out pale until you change one export setting.",
      slides: [
        {
          src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp",
          alt: "A glazed green tile in MaterialCraft, with its connected blocks at the top, the tile on a rounded cube and one of its images below",
          caption:
            "A glazed tile in MaterialCraft 0.5.0, with its connected blocks at the top.",
        },
        {
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "A glazed green tile material on a preview ball, rendered in MaterialCraft",
          caption:
            "A glazed tile built from connected blocks in MaterialCraft.",
        },
      ],
      review: {
        intro:
          "MaterialCraft puts things where Designer users expect them: a library on the left, connected blocks in the middle and the model beside them. It’s only weeks old. You’ll recognize how it works long before you can rely on it.",
        good: [
          "**Your habits carry over.** Its documentation describes the same way of working: search for a block with the space bar, connect it, and adjust it in a panel on the right.",
          "**Most of its library works.** We tried the ready-made patterns, noises and materials at a common texture size. Some gave errors or were still running after a minute.",
          "**An AI agent can build a material for you.** The makers say an agent can use every command in the app, so you can describe a surface and then change the blocks yourself.",
        ],
        bad: [
          "**Bought SBS files are still hit and miss.** In version 0.5, one owner’s test material worked at 512 pixels, though too bright, and failed at 1024.",
          "**Some ready-made noises break at larger sizes.** Dirt 4, for example, shows an error above 512 pixels, and most game textures are larger than that.",
          "**Its future shape isn’t settled.** The makers have already replaced the whole library once. The materials pictured on its project page came from the old one.",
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
            a: "**No, it means the block failed.** Some noises hit a built-in limit. Dirt 4 works at 512 pixels and fails at 1024, so try a smaller size or a different noise.",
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
            a: "**Yes, but only in TextureCraft’s desktop app.** The makers say your sliders stay live there. Painter can’t read the file, so send finished images to anyone who uses it.",
            sources: [
              [
                "MaterialCraft’s documentation",
                "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
              ],
              [
                "TextureCraft’s roadmap",
                "https://github.com/storytold/texturecraft/blob/v0.7.4/ROADMAP.md",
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
    body: "**Open a copy, and trust your eyes more than the file name.** A material can open and still look different. More than half of the shared SBS projects we opened in MaterialCraft gave usable images, while others failed or stalled. Its makers don’t promise that a project survives the trip there and back, so don’t delete the original. Material Maker doesn’t list SBS projects among the files it opens, so you’d rebuild them.\n\nA published SBSAR is different. It holds the sliders, not the steps, so ask for the SBS project if you need to change how a material was built.",
    evidence: {
      label: "Adobe on SBSAR files",
      href: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    },
  },
};
