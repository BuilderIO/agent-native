import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pixelmatorAlternatives: AlternativesGuide = {
  slug: "pixelmator",
  lead: "Pixelmator Pro is the Mac editor many people chose so they could stop paying for Photoshop. Now its newest tools come with a monthly subscription of their own. Compositor keeps things simple and Mac-only for free, and PhotoCraft feels much closer to Photoshop itself. **What would you give up by moving to one of them?**",
  overview:
    "If the Pixelmator Pro you own still does the job, you don't need to go anywhere. Look at Compositor for posters, covers and touch-ups on a recent Mac. Look at PhotoCraft if you trade Photoshop files or also work on Windows or Linux. **Neither one opens Pixelmator Pro's own files**, so keep a PSD copy of anything you may want to edit later.",
  original: {
    intro:
      "Pixelmator Pro is Apple's photo and graphics editor for the Mac, and many people pick it to replace Photoshop without a subscription.",
    unique:
      "Photo editing, vector drawing, ready-made templates and light video work all live in one Mac app. **Few editors at this price cover so much.**",
    good: "People say it's quick to pick up for everyday work. Apple's guide covers tools for cutting out a background, enlarging a small photo and wiping away an object. **For many people who edit now and then, it has replaced Photoshop altogether.**",
    bad: "**Paying once no longer gets you everything.** The $49.99 Mac app is separate from the one in Apple Creator Studio, which costs $12.99 a month or $129 a year. Warp, the newest AI image tools and the iPad app come only with the subscription. People also say the tools hide behind small icons without labels.",
    slides: [
      {
        src: "/store-preview/guides/pixelmator/layers-pixelmator.webp",
        alt: "Interlocking colorful 3D shapes in Pixelmator Pro with its layers on the left and Arrange controls on the right",
        caption:
          "Pixelmator Pro keeps layers on the left and the selected tool's settings on the right. The tools themselves are a column of icons with no names. Picture: Apple.",
        source:
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
      },
      {
        src: "/store-preview/guides/pixelmator/cutout-pixelmator.webp",
        alt: "A portrait in Pixelmator Pro with half of the background removed around curly hair",
        caption:
          "Apple's own example of background removal in Pixelmator Pro, with the loose curls kept. Expect simpler backgrounds to work best. Picture: Apple.",
        source:
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
      },
      {
        src: "/store-preview/guides/pixelmator/color-pixelmator.webp",
        alt: "A photo of a person in a red jacket in Pixelmator Pro with the Color Adjustments panel open",
        caption:
          "Color controls in Pixelmator Pro sit in one long panel, with ready-made looks at the top. Picture: Apple.",
        source:
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
      },
      {
        src: "/store-preview/guides/pixelmator/type-pixelmator.webp",
        alt: "A Golden Gate Bridge badge in Pixelmator Pro with curved lettering selected",
        caption:
          "Pixelmator Pro can run text along a curve, handy for badges and logos. Picture: Apple.",
        source:
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
      },
      {
        src: "/store-preview/guides/pixelmator/templates-pixelmator.webp",
        alt: "The template browser in Pixelmator Pro with posters and social media posts",
        caption:
          "Pixelmator Pro starts you off with posters, social posts and product mockups. Neither free app has a gallery like this. Picture: Apple.",
        source:
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
        width: 1435,
        height: 866,
      },
    ],
  },
  apps: {
    compositor: {
      intro:
        "Compositor is a free Mac editor for combining photos, text and effects, with a small set of tools and a lot of room for the picture.",
      unique:
        "Compositor is **the closest of the two to a simple Mac app**. The options above the canvas change with the tool, so there are few panels to hunt through.",
      good: "You get layers, masks, live text and color adjustments. Its documentation also lists background removal, a tool for bending a layer and light and color controls for RAW photos. **It says Compositor's own projects keep your text and images editable.**",
      bad: "**You need an Apple silicon Mac with macOS 26 or later.** There are no templates and no pen tool for drawing logos. When you save a PSD for someone else, text turns into pixels and adjustment layers are left out. Check PSDs you open, too. In our tests of an earlier version, edited text lost its last letter and one photo's colors changed.",
      slides: [
        {
          src: "/store-preview/samples/lake-compositor.webp",
          alt: "An alpine lake photo open in Compositor with one layer listed on the right",
          caption:
            "Compositor gives most of the window to the photo. Tools run down the left, layers down the right.",
        },
        {
          src: "/store-preview/samples/riviera-compositor.webp",
          alt: "A Riviera travel poster in Compositor with five layers",
          caption:
            "This poster opened in Compositor with its five layers intact, so you can move the sun without touching the hills.",
        },
        {
          src: "/store-preview/samples/compositor-portrait.webp",
          alt: "A dark studio portrait in Compositor with Levels and Curves above the photo in the layer list",
          caption:
            "Levels and Curves sit above the photo in Compositor, so you can change your mind later. Picture: Compositor.",
          source: "https://github.com/robbietilton/Compositor#readme",
          width: 2000,
          height: 1191,
        },
      ],
    },
    photocraft: {
      intro:
        "PhotoCraft is a free editor for Mac, Windows and Linux, laid out so a Photoshop user can sit down and start.",
      unique:
        "PhotoCraft **opens and saves layered Photoshop files** with their text and most adjustments still editable. That makes it the better choice when files go back and forth with other people.",
      good: "Its documentation covers some professional jobs that Pixelmator Pro handles less directly, such as editing in CMYK for print and running recorded steps over a folder of images. **It also lists a pen tool for logos and a version for older Intel Macs.**",
      bad: "**Its makers call it early alpha, so save often and keep copies.** The one-click cutout can leave much of the background attached, and there's no AI enlarging. If you never learned Photoshop, all those panels can feel like more than you asked for.",
      slides: [
        {
          src: "/store-preview/samples/lake-photocraft.webp",
          alt: "The same alpine lake photo open in PhotoCraft with color, properties and layers panels",
          caption:
            "The same photo in PhotoCraft. More panels stay open, which is familiar from Photoshop and busier than Pixelmator Pro.",
          width: 1560,
          height: 1020,
        },
        {
          src: "/store-preview/samples/riviera-editor.webp",
          alt: "The Riviera poster in PhotoCraft with its layers listed",
          caption:
            "The poster in PhotoCraft, with every layer named and separate.",
          width: 2000,
          height: 1660,
        },
        {
          src: "/store-preview/samples/curves-photocraft.webp",
          alt: "A sunset over the sea in PhotoCraft with the Curves graph open",
          caption:
            "Curves gets a tall graph in PhotoCraft, though it leaves less room for the layer list.",
          width: 1560,
          height: 1020,
        },
      ],
    },
  },
};
