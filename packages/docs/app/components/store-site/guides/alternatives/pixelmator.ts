import { clipSlide, photocraftBrightness } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pixelmatorAlternatives: AlternativesGuide = {
  slug: "pixelmator",
  lead: "**Both free editors can warp a picture. Neither can open your Pixelmator Pro project directly.** How often do you need to go back and change a layer?",
  quickTake:
    "Choose **Compositor** for quick touch-ups on an Apple silicon Mac. Try **PhotoCraft** if you also work on Windows or Linux. Keep **Pixelmator Pro** for your .pxd archive.",
  overview:
    "Compositor keeps the simple Mac feel for touch-ups and posters, while PhotoCraft brings Photoshop-style panels to Mac, Windows and Linux.",
  original: {
    intro:
      "Pixelmator Pro combines photo editing, cutouts and poster design in a **simple Mac workspace**.",
    unique:
      "**You can start a poster from a template.** In the subscription app we could select a title and see the font, size and spacing beside the poster.",
    good: "The subscription app kept most of the owl’s fine feathers, but removing a bus left a second pile of rocks. **You can still buy the Mac app outright.**",
    bad: "**Small, unlabeled icons make some tools hard to find.** Warp requires Apple Creator Studio, which costs $12.99 a month or $129 a year, separate from the $49.99 Mac app.",
    slides: [
      {
        src: "/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
        alt: "The Deep Sky poster in Pixelmator Pro 5.0, from Apple Creator Studio, with seven layers listed on the left and Arrange controls on the right",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/owl-pixelmator-5.webp",
        alt: "An eagle owl in Pixelmator Pro 5.0 with the background removed and a checkerboard showing behind its feathers",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/curves-pixelmator-5.webp",
        alt: "The Deep Sky poster in Pixelmator Pro 5.0 with the Curves graph open under two rows of color looks",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/type-pixelmator-5.webp",
        alt: "The Deep Sky title selected in Pixelmator Pro 5.0 with its font, size and line height on the right",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/butterfly-pixelmator.webp",
        alt: "A butterfly photo in Pixelmator Pro 5.0 with Hue, Saturation and Vibrance controls open on the right",
        width: 2880,
        height: 1800,
      },
    ],
    review: {
      intro:
        "**Pixelmator Pro blends photo editing, cutouts and poster templates** in one Mac app you can buy once or rent through Apple Creator Studio.",
      good: [
        "**Cutouts and cleanup hold up well.** The subscription app kept most of an owl’s fine feathers and came closest to removing a bus cleanly, though it left a second pile of rocks.",
        "**Start with a poster or social media template.** Selecting a title brings up its font, size and spacing.",
        "**Enlarge a photo before printing.** In the subscription app, Super Resolution tripled the width and height of a small photo, sharpening branches but smoothing the rock.",
        "**You can still pay once.** The $49.99 Mac app has no monthly fee, so you can keep editing without a subscription.",
      ],
      bad: [
        "**Warp requires Apple Creator Studio.** It costs $12.99 a month or $129 a year.",
        "**Tools can be hard to find.** The icons have no labels, so you may have to hunt for a tool you rarely use.",
        "**It stays with Apple.** There's no Windows version, so a shared project can leave a coworker out.",
      ],
      quotes: [
        {
          kind: "bad",
          text: "But I do wish their UI had more labeling, especially in the right-hand menu, which is just a giant column of icons.",
          emphasis: "I do wish their UI had more labeling",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35993214",
        },
        {
          kind: "good",
          text: "Another happy Pixelmator user, migrated across from Photoshop and Illustrator.",
          emphasis: "Another happy Pixelmator user",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40594669",
        },
      ],
      link: ["Visit Pixelmator Pro", "https://www.apple.com/pixelmator-pro/"],
      questions: [
        {
          q: "Is the $49.99 Pixelmator Pro still getting updates?",
          a: "**Yes, Apple released version 3.8 of the one-time Mac app in April 2026.** The subscription app reached version 5.0 in November.",
          sources: [
            [
              "Pixelmator Pro on the Mac App Store",
              "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
            ],
            [
              "The subscription version on the App Store",
              "https://apps.apple.com/us/app/id6746662575",
            ],
          ],
        },
        {
          q: "Can Pixelmator Pro open a layered Photoshop file?",
          a: "**Yes, the text, mask and Curves adjustment stayed separate.** We opened one seven-layer poster in the subscription app without editing it or sending it back to Photoshop.",
          sources: [
            [
              "Our poster in Pixelmator Pro",
              "https://www.agent-native.com/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    compositor: {
      intro:
        "**Compositor combines photos, text and effects** on a Mac. Its optional MCP connection lets an AI assistant edit layers in the project you have open.",
      unique:
        "Compositor is **the closest of the two to a simple Mac app**. The options above the canvas change with the tool, so there are few panels to hunt through.",
      good: "Compositor projects keep text and images editable alongside masks and color adjustments. You also get background removal, Warp and RAW controls.",
      bad: "**You need an Apple silicon Mac with macOS 26 or later.** There are no templates or pen tool for logos, and PSD export turns text into pixels and drops adjustment layers.\n\n**Imports can change colors and clip letters.** Our nebula turned yellow and a word lost its last letter until we widened the text box.",
      slides: [
        {
          src: "/store-preview/samples/lake-compositor.webp",
          alt: "An alpine lake photo open in Compositor with one layer listed on the right",
        },
        {
          src: "/store-preview/samples/riviera-compositor.webp",
          alt: "A Riviera travel poster in Compositor with five layers",
        },
      ],
      review: {
        intro:
          "**If you liked Pixelmator Pro because it left you alone with the picture, Compositor is the closer feel.**",
        good: [
          "**There's little to learn.** The options above the canvas change with the tool, so you aren't digging through panels.",
          "Use Warp to **bend a layer for free**.",
          "**RAW photos have their own controls.** You can adjust light and color before the photo goes into your design.",
        ],
        bad: [
          "**It needs a recent Mac.** Compositor runs only on Apple silicon with macOS 26 or later.",
          "**Imports can change colors and clip letters.** Our nebula turned yellow, and a word lost its last letter until we widened the text box.",
          "**Logo work is limited.** Compositor offers rectangles, ellipses and lines, but we couldn’t confirm a pen tool for custom shapes.",
        ],
        quotes: [
          {
            kind: "good",
            text: "In an amazing example of the power of modern open source development, I requested the addition of Filter Layers, (like adjustment layers but for blurs and sharpening) and it was added to the app within a day.",
            emphasis: "added to the app within a day",
            source: "ProVideo Coalition, 2026",
            url: "https://www.provideocoalition.com/roundup-new-software-for-video-editors/",
          },
          {
            kind: "bad",
            text: "I keep trying it out (because it starts fast and looks clean) yet always stumble upon workflow issues.",
            emphasis: "always stumble upon workflow issues",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/362",
          },
        ],
        questions: [
          {
            q: "Will someone with Photoshop be able to edit what I made in Compositor?",
            a: "**The PSD keeps layers and masks, but text, shapes and effects become pixels.** Compositor leaves out adjustment layers, so keep the project for later edits.",
            sources: [
              [
                "Compositor’s PSD export code",
                "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/IO/PSD/PSDWriter.swift",
              ],
            ],
          },
          {
            q: "Can Compositor remove a background?",
            a: "**Yes, but fine feathers can disappear with the background.** Compositor left a small patch behind one ear of our owl and trimmed the finest feathers.\n\nPixelmator Pro’s subscription app kept more fine feathers on that photo. It also left some see-through background in the same spot and faded the pale tip of the other ear.",
            sources: [
              [
                "Compositor’s documentation",
                "https://github.com/robbietilton/Compositor#readme",
              ],
              [
                "Compositor’s filter code",
                "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/UI/FilterSheet.swift#L69-L77",
              ],
              [
                "Compositor’s menu code",
                "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/CompositorApp.swift#L379-L389",
              ],
            ],
          },
          {
            q: "Is there a Windows version of Compositor?",
            a: "**Not from its maker.** Other people have made Windows and Linux versions, but the maker doesn't support them.",
            sources: [
              [
                "Compositor’s documentation",
                "https://github.com/robbietilton/Compositor#readme",
              ],
            ],
          },
        ],
      },
    },
    photocraft: {
      intro:
        "**PhotoCraft’s Photoshop-style panels suit layered work.** Developers can inspect documents over MCP using its separate command-line app.",
      unique:
        "In **PhotoCraft’s Mac app**, we changed the city name on a poster and saved a PSD. The text was still editable in Photoshop.",
      good: "PhotoCraft can edit in CMYK for print and run recorded steps over a folder of images. It also has a pen tool for logos and **runs on older Intel Macs**.",
      bad: "**Users report crashes in PhotoCraft, which is still in early alpha.** Cutouts needed cleanup on the Mac, and there’s no AI enlargement tool.",
      slides: [
        clipSlide(photocraftBrightness),
        {
          src: "/store-preview/guides/photocraft/photocraft-cutout-box.webp",
          alt: "The owl in PhotoCraft after drawing a box around it, with background left behind the head and between the ears",
          width: 2000,
          height: 1250,
        },
      ],
      review: {
        intro:
          "**PhotoCraft’s panels will look familiar if you use Photoshop.** Poster edits and cutouts were checked in the Mac app, while Get installs the web edition.",
        good: [
          "**You can send editable type back to Photoshop.** We changed a city name in PhotoCraft and could still edit it in the PSD in Photoshop.",
          "You can **edit in CMYK for print** and record steps to run on a folder. Some Photoshop actions won’t load fully.",
          "**It runs almost anywhere.** There are versions for Windows, Linux and both Intel and Apple silicon Macs.",
        ],
        bad: [
          "**Users report crashes while editing**, including when merging layers. The makers describe PhotoCraft as early alpha.",
          "**Cutouts can leave patches of background.** PhotoCraft left much of the background around our owl, and even a tighter selection left patches behind its head and between the ear tufts.",
          "**It can feel crowded.** If you never learned Photoshop, all those panels are a lot to take in.",
        ],
        clip: {
          src: "/store-preview/guides/photocraft/photocraft-black-white-clip.mp4?v=b680f686d4",
          poster:
            "/store-preview/guides/photocraft/photocraft-black-white-clip.webp?v=ae3e0dea08",
          width: 1280,
          height: 800,
          alt: "Snapdragon flowers in PhotoCraft turn black and white with a Black & White adjustment layer, then return to color.",
        },
        quotes: [
          {
            kind: "good",
            text: "…I downloaded PhotoCraft… and haven’t looked back. It’s free, it’s familiar, and it does everything I need.",
            emphasis: "it does everything I need",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50709710",
          },
          {
            kind: "bad",
            text: "PhotoCraft is very unstable and closes unexpectedly while I work. It happens most often when I select two layers and merge them.",
            emphasis: "closes unexpectedly while I work",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/24150",
          },
        ],
        questions: [
          {
            q: "Do I need to know Photoshop to use PhotoCraft?",
            a: "**No, but the panels and menus follow Photoshop’s layout.** If you’re coming from Pixelmator Pro, allow time to find the tools.",
            sources: [
              [
                "PhotoCraft’s documentation",
                "https://github.com/storytold/photocraft#readme",
              ],
            ],
          },
          {
            q: "Can PhotoCraft enlarge a small photo with AI?",
            a: "**No.** You can resize a photo, but there's no AI tool that adds detail.",
            sources: [
              [
                "PhotoCraft’s list of gaps",
                "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can PhotoCraft open RAW photos from my camera?",
            a: "**Yes, but the RAW preview stayed blank.** With our one Canon CR2 in the version you get here, we saw the brighter exposure only in the editor, where we saved it as a PSD.\n\nThe separate Mac command-line tool handled all ten RAW files, including a Canon CR3, but lacked a color profile for one camera.",
            sources: [
              [
                "Our RAW test in the web edition",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/camera-raw-web.md",
              ],
              [
                "Our RAW tests with the command-line tool",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/camera-raw.md",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can the free apps open your Pixelmator files?",
    table: {
      takeaway:
        "**Neither editor opened our Pixelmator projects.** A PSD copy can preserve the look of a design while losing editable layers.",
      columns: ["Pixelmator file (.pxd)", "Layered PSD", "What to expect"],
      rows: [
        {
          app: "Compositor",
          cells: [
            { status: "missing", text: "0 of 10 opened" },
            { status: "partial", text: "10 of 19 passed in 1.9.5" },
            "**None of our ten PXD files opened.** All ten PSDs that passed in Compositor 1.9.5 came back less editable, and we haven’t repeated the full comparison in 2.1.1.",
          ],
        },
        {
          app: "PhotoCraft",
          cells: [
            { status: "missing", text: "0 of 10 opened" },
            { status: "partial", text: "16 of 19 passed" },
            "**A layered PSD is the better starting point.** Most Photoshop templates kept both their appearance and our edit.",
          ],
        },
      ],
      caption:
        "The PSD counts cover Photoshop templates. Pixelmator Pro kept the text, mask and Curves adjustment separate when we opened one poster. We didn’t edit it or send it back to Photoshop.",
    },
    body: "**Keep Pixelmator Pro around for old .pxd projects**, since neither free app opens them. Read Compositor’s import list before opening a PSD, because Smart Objects become ordinary pictures and lose their link to the originals.",
    evidence: {
      label: "Our poster in Pixelmator Pro",
      href: "https://www.agent-native.com/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
    },
  },
  credits: [
    works.bugNebula,
    works.owl,
    {
      text: "The black-and-white and brightness clips show PhotoCraft’s web edition.",
    },
  ],
};
