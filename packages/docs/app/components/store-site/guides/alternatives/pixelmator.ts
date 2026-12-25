import { clipSlide, photocraftBrightness } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pixelmatorAlternatives: AlternativesGuide = {
  slug: "pixelmator",
  lead: "Pixelmator Pro for Mac can be bought outright or rented with Apple Creator Studio. **Compositor** and **PhotoCraft** are free, but neither lists support for Pixelmator’s PXD files. What happens to the work you already have?",
  overview:
    "**Neither free editor lists PXD support.** Keep your original files. If you already have a Photoshop copy, open it in the free app and check the type and colors before you switch. Compositor suits posters on a recent Mac; PhotoCraft also runs on Windows and Linux.",
  original: {
    intro:
      "Apple sells Pixelmator Pro for Mac on its own and also includes it in Apple Creator Studio.",
    unique:
      "**You can start a poster from a template.** In the subscription app we could select a title and see the font, size and spacing beside the poster.",
    good: "The subscription app kept most of the fine feathers when we cut out an owl. Removing a bus left a second pile of rocks. **You can still buy the Mac app outright.**",
    bad: "**The tools sit behind small icons without labels.** The $49.99 Mac app is separate from the one in Apple Creator Studio, which costs $12.99 a month or $129 a year. Apple Creator Studio includes the Warp tool.",
    slides: [
      {
        src: "/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
        alt: "The Deep Sky poster in Pixelmator Pro 5.0, from Apple Creator Studio, with seven layers listed on the left and Arrange controls on the right",
        caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/owl-pixelmator-5.webp",
        alt: "An eagle owl in Pixelmator Pro 5.0 with the background removed and a checkerboard showing behind its feathers",
        caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/curves-pixelmator-5.webp",
        alt: "The Deep Sky poster in Pixelmator Pro 5.0 with the Curves graph open under two rows of color looks",
        caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/type-pixelmator-5.webp",
        alt: "The Deep Sky title selected in Pixelmator Pro 5.0 with its font, size and line height on the right",
        caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/pixelmator/butterfly-pixelmator.webp",
        alt: "A butterfly photo in Pixelmator Pro 5.0 with Hue, Saturation and Vibrance controls open on the right",
        caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
        width: 2880,
        height: 1800,
      },
    ],
    review: {
      intro:
        "Pixelmator Pro looks like it came with your Mac. You pick a tool from a strip of icons and its settings open beside the picture. That leaves the rest of the window for your work.",
      good: [
        "**It has tools for the fiddly jobs.** On our photo of an owl, Remove Background in the subscription version kept most of the fine feathers. The subscription version also came closest of the three apps at removing a bus from a photo, though the result still needed cleanup. In the subscription version, Super Resolution made a small photo three times as wide and tall, with crisper branches but smoother rock.",
        "**You can start with a template.** The browser includes designs for posters and social posts.",
        "**You can still pay once.** The $49.99 Mac app has no monthly fee, so you can keep editing without a subscription.",
      ],
      bad: [
        "**Apple Creator Studio is a subscription.** It includes the Warp tool. The plan costs $12.99 a month or $129 a year.",
        "**Tools can be hard to find.** The icons have no labels, so you may have to hunt for a tool you rarely use.",
        "**It stays with Apple.** There's no Windows version, so a shared project can leave a coworker out.",
      ],
      quotes: [
        {
          kind: "bad",
          text: "But I do wish their UI had more labeling, especially in the right-hand menu, which is just a giant column of icons.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35993214",
        },
        {
          kind: "good",
          text: "Another happy Pixelmator user, migrated across from Photoshop and Illustrator.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40594669",
        },
      ],
      link: ["Visit Pixelmator Pro", "https://www.apple.com/pixelmator-pro/"],
      questions: [
        {
          q: "Is the $49.99 Pixelmator Pro still getting updates?",
          a: "**Yes.** Apple released version 3.8 of the one-time Mac app in April 2026. The subscription app reached version 5.0 in November.",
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
          a: "**It opened our seven-layer poster.** In the subscription app, we could select the title, mask and Curves adjustment separately. We didn’t edit the poster or save a copy to try in Photoshop.",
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
        "Compositor is a free Mac editor for combining photos, text and effects, with a small set of tools and a lot of room for the picture.",
      unique:
        "Compositor is **the closest of the two to a simple Mac app**. The options above the canvas change with the tool, so there are few panels to hunt through.",
      good: "You get layers, masks, live text and color adjustments. Its documentation also lists background removal, a tool for bending a layer and light and color controls for RAW photos. **It says Compositor's own projects keep your text and images editable.**",
      bad: "**You need an Apple silicon Mac with macOS 26 or later.** There are no templates and no pen tool for drawing logos. When you save a PSD for someone else, text turns into pixels and adjustment layers are left out. Check PSDs you open, too. In our tests, a word lost its last letter until we widened its text box, and a photo of a nebula turned yellow.",
      slides: [
        {
          src: "/store-preview/samples/lake-compositor.webp",
          alt: "An alpine lake photo open in Compositor with one layer listed on the right",
        },
        {
          src: "/store-preview/samples/riviera-compositor.webp",
          alt: "A Riviera travel poster in Compositor with five layers",
        },
        {
          src: "/store-preview/samples/compositor-portrait.webp",
          alt: "A dark studio portrait in Compositor with Levels and Curves above the photo in the layer list",
          source: "https://github.com/robbietilton/Compositor#readme",
          width: 2000,
          height: 1191,
        },
      ],
      review: {
        intro:
          "Compositor gives you a big canvas, a short column of tools and a layer list. If you liked Pixelmator Pro because it left you alone with the picture, start here.",
        good: [
          "**There's little to learn.** The options above the canvas change with the tool, so you aren't digging through panels.",
          "**You can bend a layer for free.** Compositor’s guide lists Warp.",
          "**RAW photos have their own controls.** Its maker says you can adjust light and color before the photo goes into your design.",
        ],
        bad: [
          "**It needs a recent Mac.** Compositor runs only on Apple silicon with macOS 26 or later.",
          "**Photoshop files need checking.** In our tests, a word lost its last letter until we widened its text box, and a photo of a nebula turned yellow.",
          "**Logo work is limited.** Compositor’s guide lists rectangles, ellipses and lines, but no pen tool for drawing your own shapes.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I especially like the native Apple Silicon experience, non-destructive workflow, layer-based editing, and the overall Photoshop-like approach.",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/225",
          },
          {
            kind: "bad",
            text: "I keep trying it out (because it starts fast and looks clean) yet always stumble upon workflow issues.",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/362",
          },
        ],
        questions: [
          {
            q: "Will someone with Photoshop be able to edit what I made in Compositor?",
            a: "**Only partly.** A PSD from Compositor keeps layers and masks. Text, shapes and effects become pixels, and adjustment layers are left out, so keep the Compositor project for later changes.",
            sources: [
              [
                "Compositor’s PSD export code",
                "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/IO/PSD/PSDWriter.swift",
              ],
            ],
          },
          {
            q: "Can Compositor remove a background?",
            a: "**Yes.** Choose Remove Background from the Filter menu. In our test on a photo of an owl, it took away nearly all of the background, but left a small patch between the feathers of one ear and trimmed the wispiest ones. On that one photo, Pixelmator Pro's subscription version kept more of the fine feathers, but also left some see-through background in the same spot and faded the pale tip of the other ear.",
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
        "PhotoCraft is a free editor for Mac, Windows and Linux, laid out so a Photoshop user can sit down and start.",
      unique:
        "In **PhotoCraft’s Mac app**, we changed the city name on a poster and saved a PSD. The text was still editable in Photoshop.",
      good: "PhotoCraft’s documentation describes how to edit in CMYK for print and run recorded steps over a folder of images. **It also lists a pen tool for logos and a version for older Intel Macs.**",
      bad: "**Its makers call it early alpha, so save often and keep copies.** In the Mac app, one click left much of the background around an owl. There's also no AI enlarging. If you never learned Photoshop, all those panels can feel like more than you asked for.",
      slides: [
        clipSlide(photocraftBrightness),
        {
          src: "/store-preview/guides/photocraft/photocraft-cutout-box.webp",
          alt: "The owl in PhotoCraft after drawing a box around it, with background left behind the head and between the ears",
          caption:
            "We drew a box around the owl in PhotoCraft’s Mac app. Some background stayed behind its head and between its ear tufts.",
          width: 2000,
          height: 1250,
        },
      ],
      review: {
        intro:
          "PhotoCraft looks and works a lot like Photoshop, with tools on the left and panels on the right. We tested the Mac app. Get installs the web edition.",
        good: [
          "**You can send editable type back to Photoshop.** We changed a city name in PhotoCraft’s Mac app. Photoshop could still edit the text in the saved PSD.",
          "**It does more for print and repeat work.** Its documentation covers editing in CMYK, and recording a set of steps to run over a folder. Some Photoshop actions won't load fully.",
          "**It runs almost anywhere.** There are versions for Windows, Linux and both Intel and Apple silicon Macs.",
        ],
        bad: [
          "**It's early software.** Its makers call it early alpha, so save often and keep a copy of anything important.",
          "**Cutouts need cleanup.** In PhotoCraft’s Mac app, one click left much of the background around an owl. Drawing a box around the owl still left some behind its head and between its ear tufts.",
          "**It can feel crowded.** If you never learned Photoshop, all those panels are a lot to take in.",
        ],
        clip: {
          src: "/store-preview/guides/photocraft/photocraft-black-white-clip.mp4?v=b680f686d4",
          poster:
            "/store-preview/guides/photocraft/photocraft-black-white-clip.webp?v=ae3e0dea08",
          width: 1280,
          height: 800,
          alt: "Snapdragon flowers in PhotoCraft turn black and white with a Black & White adjustment layer, then return to color.",
          caption: "This is PhotoCraft’s web edition.",
        },
        quotes: [
          {
            kind: "good",
            text: "…I downloaded PhotoCraft… and haven’t looked back. It’s free, it’s familiar, and it does everything I need.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50709710",
          },
        ],
        questions: [
          {
            q: "Do I need to know Photoshop to use PhotoCraft?",
            a: "**No, but it helps.** The tools, panels and menus follow Photoshop's layout. Coming from Pixelmator Pro, expect to spend some time finding things.",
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
            a: "**Partly.** PhotoCraft’s web edition, which is the one Get installs, opened a Canon CR2 photo, brightened it and saved it as a PSD. The RAW preview stayed blank, so we couldn’t see the change until we opened the photo in the editor. We tried one photo, so test one from your camera first. The command-line tool inside PhotoCraft’s Mac app developed all ten RAW files we tried, including Canon CR3. It lacked a color profile for one camera.",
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
        "Keep your Pixelmator files where they are, and move work only through a Photoshop copy you have checked.",
      columns: ["Pixelmator file (.pxd)", "Layered PSD", "What to expect"],
      rows: [
        {
          app: "Compositor",
          cells: [
            { status: "unknown", text: "No PXD support listed" },
            { status: "partial", text: "10 of 19 passed in 1.9.5" },
            "We have not tested opening a .pxd file in Compositor; its documentation lists no PXD support. The PSD count is from version 1.9.5, and we haven’t repeated it in 2.1.1. All 10 came back less editable.",
          ],
        },
        {
          app: "PhotoCraft",
          cells: [
            { status: "unknown", text: "No PXD support listed" },
            { status: "partial", text: "16 of 19 passed (web edition)" },
            "We have not tested opening a .pxd file in PhotoCraft; its documentation lists no PXD support. The count is from the web edition, version 0.24.6. In the Mac app, poster text stayed editable in Photoshop.",
          ],
        },
      ],
      caption:
        "PSD counts are from our Photoshop template test. Pixelmator Pro opened our seven-layer poster with text, mask and Curves separate; we did not edit it or save a copy to try in Photoshop.",
    },
    body: "**Read Compositor’s import list before you open a PSD.** It tells you what will change or be left out. In our template its Smart Objects became ordinary pictures, so you can move them but lose the link to the originals.",
    evidence: {
      label: "Our poster in Pixelmator Pro",
      href: "https://www.agent-native.com/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
    },
  },
  credits: [
    {
      text: "Bug Nebula, on its own and in the Deep Sky poster: ESA/NASA & Albert Zijlstra, CC BY 4.0, cropped and adjusted",
      href: "https://esahubble.org/images/heic0407a/",
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      text: "Bubo bubo portrait (eagle owl): indygnome, CC BY 2.0, background removed",
      href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
      license: "https://creativecommons.org/licenses/by/2.0/",
    },
    {
      text: "Pixelmator pictures: This is Pixelmator Pro 5.0, from Apple Creator Studio.",
    },
    {
      text: "PhotoCraft pictures: We drew a box around the owl in PhotoCraft’s Mac app; some background stayed behind its head and between its ear tufts. The black-and-white and brightness clips are PhotoCraft’s web edition.",
    },
  ],
};
