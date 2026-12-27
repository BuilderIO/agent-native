import { pixelmatorTrial } from "../pixelmator-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pixelmator: GuideData = {
  slug: "pixelmator",
  trial: pixelmatorTrial,
  grid: {
    apps: ["Pixelmator Pro", "Compositor", "PhotoCraft"],
    rows: [
      {
        id: "layers-and-groups",
        name: "Layers and groups",
        values: ["verified", "verified", "verified"],
        note: "All three let you group layers and move them together.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "crop",
        name: "Crop and straighten",
        values: ["unknown", "verified", "verified"],
        note: "PhotoCraft can crop a photo and turn it by a small angle. In Compositor, you turn the photo with Transform, then crop it. We had to stop the Mac session before we could check whether Pixelmator Pro can crop and straighten the same photo.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor/blob/v1.9.5/README.md?plain=1#L41-L47",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/crates/engine/tests/it/canvas_artboard_crop.rs#L127",
        ],
      },
      {
        id: "adjustment-layers",
        name: "Color changes you can undo later",
        values: ["verified", "verified", "verified"],
        note: "All three offer adjustment layers, so the original photo stays untouched underneath.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "remove-an-object",
        name: "Remove an object from a photo",
        values: ["partial", "partial", "partial"],
        note: "Expect some cleanup after removing something large in any of the three. On the same bus photo, with an outline drawn and the automatic fill run once in each app, Pixelmator Pro's subscription version came closest but left a copied piece of hill and a doubled pile of rocks. Compositor left a gap in the horizon, and PhotoCraft's Mac app left a mound of repeated rock with a visible outline. Both free apps removed a small star, which we didn't try in Pixelmator Pro.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/repair-remove-and-clone-objects-in-images-pixc5f9d789e/mac",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/Document/ContentFill.swift",
          "https://www.agent-native.com/apps/reviews/photocraft/",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "remove-a-background",
        name: "Remove a background",
        values: ["verified", "verified", "partial"],
        note: "We tried each app's automatic tool on one photo of an owl. Pixelmator Pro's subscription version kept most of the fine feathers, but left some see-through background between the feathers of one ear and faded the pale tip of the other. Compositor's Remove Background took away nearly all of the background, but left a small patch between the feathers of one ear and trimmed the wispiest ones. One click in PhotoCraft's Mac app left most of the background attached. Drawing a box around the owl still left some behind its head and between its ear tufts.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/Document/SubjectRemoval.swift",
          "https://www.agent-native.com/apps/reviews/photocraft/",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "editable-text",
        name: "Text you can edit later",
        values: ["verified", "verified", "verified"],
        note: "Keep a copy in the app's own format. An exported PNG or JPEG turns text into pixels.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [1],
      },
      {
        id: "layer-masks",
        name: "Layer masks",
        values: ["verified", "verified", "verified"],
        note: "Hide part of a layer in any of the three and bring it back later.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/pixea4964220/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [1, 2],
      },
      {
        id: "web-formats",
        name: "Export PNG, JPEG and WebP",
        values: ["verified", "verified", "verified"],
        note: "Any of the three will do for pictures headed to a website or social post. Pixelmator Pro's subscription version exported all three formats in one go.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "develop-raw-photos",
        name: "Develop RAW photos",
        values: ["verified", "verified", "partial"],
        note: "PhotoCraft’s web edition, which is the one Get installs, opened a Canon CR2 photo, brightened it and saved it as a PSD. Its RAW preview stayed blank, so we couldn’t see the change until we opened the photo in the editor. We tried one photo. The command-line tool in its Mac app developed all ten camera RAW files we tried, including DNG, CR2, CR3, NEF and ARW. It lacked a color profile for one of the cameras.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/open-a-document-pix3732b64d7/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/camera-raw-web.md",
        ],
        tested: [2],
      },
      {
        id: "clone-stamp",
        name: "Clone over blemishes",
        values: ["verified", "verified", "verified"],
        note: "Copy a clean patch of a photo over dust, wires or a spot on skin. In Pixelmator Pro's subscription version, we covered a dark spot in water. Faint traces stayed at the edge when we zoomed in.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [0],
      },
      {
        id: "draw-vector-shapes",
        name: "Draw logos and icons with a pen tool",
        values: ["verified", "partial", "verified"],
        note: "In Pixelmator Pro's subscription version, we drew an outline with the pen tool and could still edit it. Compositor has editable rectangles, ellipses and lines, but no pen tool for drawing your own shapes.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [0],
      },
      {
        id: "open-layered-psd-files",
        name: "Open layered PSD files",
        values: ["verified", "partial", "verified"],
        note: "Pixelmator Pro's subscription version opened a layered Photoshop poster with its text, mask and color curve as separate layers. Compositor keeps layers, masks and simple text. It turns vertical text into pixels and lists adjustments that may look different. Check the result, because in our tests a word lost its last letter until we widened its text box, and a photo of a nebula turned yellow.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/file-format-parity.md",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "save-layered-psd-files",
        name: "Save a PSD with its layers",
        values: ["verified", "partial", "verified"],
        note: "Apple says Pixelmator Pro exports PSDs with layers, but not whether text stays editable. Compositor's PSD keeps layers and masks, turns text and effects into pixels and leaves out adjustment layers.",
        sources: [
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/IO/PSD/PSDWriter.swift",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [1, 2],
      },
      {
        id: "edit-many-photos-at-once",
        name: "Repeat the same edit on many photos",
        values: ["partial", "missing", "partial"],
        note: "PhotoCraft can record steps and run them over a folder, though some Photoshop actions won't load fully. In Pixelmator Pro you'd build that with Apple's Shortcuts app.",
        sources: [
          "https://apps.apple.com/us/story/id1583073216",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/gaps.md",
        ],
      },
      {
        id: "enlarge-a-photo-with-ai",
        name: "Enlarge a photo and keep it sharp",
        values: ["verified", "missing", "missing"],
        note: "Super Resolution in Pixelmator Pro's subscription version took a photo from 600 × 338 to 1800 × 1014 pixels. Snow edges and branches looked crisper, but fine rock texture looked smoothed. The free apps can resize a photo, but neither uses AI to add detail.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/gaps.md",
        ],
        tested: [0],
      },
      {
        id: "make-images-from-text",
        name: "Create images from a description",
        values: ["unknown", "missing", "missing"],
        note: "We only checked the description box in Pixelmator Pro’s subscription version, so we can’t say whether it produces an image. Neither free app can do this.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/gaps.md",
        ],
      },
      {
        id: "templates-and-mockups",
        name: "Ready-made templates",
        values: ["verified", "missing", "missing"],
        note: "Pixelmator Pro includes posters and social posts. In the free apps you start from a blank page or a PSD you already have.",
        sources: [
          "https://apps.apple.com/us/app/pixelmator-pro/id1289583905?mt=12",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "warp-a-layer",
        name: "Bend or warp a layer",
        values: ["verified", "verified", "verified"],
        note: "In Pixelmator Pro's subscription version, we bent a mountain layer and the other layers didn't change. We haven't confirmed Warp in the $49.99 one-time app. Both free apps list a warp tool.",
        sources: [
          "https://www.apple.com/pixelmator-pro/",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [0],
      },
      {
        id: "edit-svg-files",
        name: "Edit the shapes in an SVG",
        values: ["verified", "missing", "partial"],
        note: "Pixelmator Pro's subscription version opened an SVG as five separate shapes, and we could move a single point. The SVG we exported kept its separate shapes and the moved point. PhotoCraft opens an SVG as editable shapes but can't save one. Compositor imports it as a picture, so its shapes can't be changed.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/IO/ImageImporter.swift#L89-L104",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/file-format-parity.md",
        ],
        tested: [0],
      },
      {
        id: "cmyk-for-print",
        name: "Work in CMYK for print",
        values: ["partial", "partial", "verified"],
        note: "Pixelmator Pro's subscription version saved a CMYK TIFF, but we saw no way to edit in CMYK. Compositor edits in RGB and can export CMYK. PhotoCraft edits CMYK documents directly.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor/releases/tag/v1.5",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [0],
      },
      {
        id: "work-with-video",
        name: "Trim and color a video clip",
        values: ["verified", "partial", "missing"],
        note: "In Pixelmator Pro's subscription version, we trimmed a 10-second clip to 6 seconds, turned it gray and played it back. We didn't export it or check the sound. Compositor can place and play MP4 and MOV clips in a design. According to its release notes, version 2.2 can also export them as a MOV with your color adjustments and sound. We found nothing in its notes about shortening a clip, and we haven’t tried this ourselves. PhotoCraft reads animated GIF and WebP files, not video.",
        sources: [
          "",
          "https://github.com/robbietilton/Compositor/releases/tag/v2.2",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/file-format-parity.md",
        ],
        tested: [0],
      },
      {
        id: "ipad",
        name: "Edit on an iPad",
        values: ["unknown", "missing", "missing"],
        note: "We only used Pixelmator Pro on a Mac. The information we found about the iPad app didn’t say whether the subscription covers editing on an iPad.",
        sources: [
          "https://www.apple.com/pixelmator-pro/",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "windows-or-linux",
        name: "Runs on Windows or Linux",
        values: ["missing", "missing", "verified"],
        note: "Apple lists Pixelmator Pro only for Mac and iPad, and Compositor is Mac-only. Other people make unofficial Windows and Linux versions of Compositor, which its maker doesn’t support.",
        sources: [
          "https://www.apple.com/pixelmator-pro/",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Pixelmator Pro",
      love: "One person is **happy to have left Photoshop** and Illustrator for it.",
      miss: "**Clearer labels.** One person says the right-hand menu is “just a giant column of icons”.",
      quotes: [
        {
          text: "But I do wish their UI had more labeling, especially in the right-hand menu, which is just a giant column of icons.",
          emphasis: "I do wish their UI had more labeling",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35993214",
        },
        {
          text: "Another happy Pixelmator user, migrated across from Photoshop and Illustrator.",
          emphasis: "Another happy Pixelmator user",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40594669",
        },
      ],
    },
    {
      name: "Compositor",
      love: "Early users call it **light, quick to start and straightforward to use**.",
      miss: "They ask for **smoother saving and undo**, more editing tools and support for older versions of macOS.",
      quotes: [
        {
          text: "In an amazing example of the power of modern open source development, I requested the addition of Filter Layers, (like adjustment layers but for blurs and sharpening) and it was added to the app within a day.",
          emphasis: "added to the app within a day",
          source: "ProVideo Coalition, 2026",
          href: "https://www.provideocoalition.com/roundup-new-software-for-video-editors/",
        },
        {
          text: "I keep trying it out (because it starts fast and looks clean) yet always stumble upon workflow issues.",
          emphasis: "always stumble upon workflow issues",
          source: "GitHub, 2026",
          href: "https://github.com/robbietilton/Compositor/issues/362",
        },
      ],
    },
    {
      name: "PhotoCraft",
      love: "People like how **familiar and light** it feels, and that everyday edits cost nothing.",
      miss: "Others ran into **crashes, rough brushes, clumsy text editing** and missing features.",
      quotes: [
        {
          text: "…I downloaded PhotoCraft… and haven’t looked back. It’s free, it’s familiar, and it does everything I need.",
          emphasis: "it does everything I need",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50709710",
        },
        {
          text: "PhotoCraft is very unstable and closes unexpectedly while I work. It happens most often when I select two layers and merge them.",
          emphasis: "closes unexpectedly while I work",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/photocraft/issues/24150",
        },
      ],
    },
  ],
  questions: [
    [
      "Do I have to subscribe to get Pixelmator Pro?",
      "**No. Apple sells Pixelmator Pro for Mac for $49.99 once.** It’s also part of the Apple Creator Studio subscription, which includes the Warp tool.",
      "Apple's Pixelmator Pro page",
      "https://www.apple.com/pixelmator-pro/",
    ],
    [
      "Which one runs on Windows or Linux?",
      "**PhotoCraft has official versions for both.** Compositor’s maker supports only the Mac app. Other developers offer unofficial versions for Windows and Linux.",
      "PhotoCraft's documentation",
      "https://github.com/storytold/photocraft#readme",
    ],
    [
      "Which one works on an older Mac?",
      "**PhotoCraft runs on Intel and Apple silicon Macs.** Compositor needs Apple silicon and macOS 26 or later. The one-time Pixelmator Pro accepts macOS 12 or later, while the subscription version needs macOS 26.",
      "Install PhotoCraft on a Mac",
      "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/user/getting-started/install.md",
    ],
    [
      "Can I use the free apps for paid work?",
      "**Yes, their licenses allow it.** Both are young, so keep backups and check the finished file before you send it. PhotoCraft's makers still label it early alpha.",
      "PhotoCraft's current status",
      "https://github.com/storytold/photocraft#readme",
    ],
    [
      "What if I mostly edit RAW photos?",
      "**Look at LightCraft’s Mac app instead.** It's a free app for sorting and editing photos, while the editors here are built for single pictures.\n\nIn LightCraft’s web edition, 6 of 8 batches with a 42-megapixel RAW photo crashed, along with every export at 45 megapixels or more.",
      "Compare free Lightroom alternatives",
      "https://www.agent-native.com/apps/alternatives/lightroom/",
    ],
  ],
  gridIntro:
    "**Only Pixelmator Pro has ready-made templates** and, in the subscription version, AI enlarging. All three handle layers, masks, text, color changes and PNG export.\n\nPhotoCraft edits CMYK files directly and is the only one here with official Windows and Linux versions.",
  takeaway:
    "**Keep Pixelmator Pro if you still need to reopen old .pxd projects** or rely on its ready-made templates. Neither free editor opens Pixelmator Pro files directly.\n\nIf you already paid once and the app does what you need, keep it. For Warp alone, both free apps offer a free option.\n\n**Pick Compositor for quick touch-ups, posters and covers** on an Apple silicon Mac with macOS 26 or later. It has fewer panels to learn, though you should keep the original project because text turns into pixels in a PSD.\n\n**Pick PhotoCraft if you trade Photoshop files** or also use Windows or Linux. Editable text survived in PhotoCraft’s Mac app, though cutouts needed cleanup and its makers still call it early alpha, so keep backups.",
  method:
    "Features come from each app's documentation and from using the apps. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more, and anything lower is D.\n\nWe graded Pixelmator Pro 5.0, the subscription version from Apple Creator Studio. We haven't run the $49.99 one-time app, so it may lack some of these features. In 5.0 we opened one layered PSD without editing it, used Remove Background once on a photo of an owl, and used Repair Selection once on a photo of a bus. The outline around the bus was the same one we used in the free apps. We don't count an earlier try with a wide brush, which covered much more of the photo and did worse. Two AI reviewers judged the three bus pictures without knowing which app made each. Both said partly for Compositor. They disagreed about Pixelmator Pro: one said yes and one said partly. We had decided beforehand to use partly if that happened. They also disagreed about PhotoCraft: one said partly and one said no. We used partly there too. We also tried nine more features in 5.0 with sample files: drawing with the pen tool, editing an SVG, trimming a video, exporting for the web, saving in CMYK, Warp, the clone tool, Super Resolution and making an image from a description. For the last one, we only opened the box for the description. The rest of Pixelmator Pro's column comes from Apple's user guide, product page and App Store listings. We marked a feature unknown where we couldn’t confirm it. We opened a butterfly photo in Pixelmator Pro 5.0 to show the color controls.\n\nWe couldn’t confirm three of the 23 features for Pixelmator Pro: cropping and straightening, making images from a description, and editing on an iPad. We counted all three as missing in its Features grade. PhotoCraft gets half credit for RAW photos. Its web edition, which is the one Get installs, developed and saved the one we tried, but the preview stayed blank.\n\nPhotoCraft was version 0.24.6. We edited layered PSDs and ran the cutout and object removal checks in its Mac app. We developed ten RAW files with its command-line tool and one in the web edition. Get installs the web edition, also version 0.24.6. PhotoCraft's other features come from its documentation. Compositor was version 2.1.1. In its Mac app, we ran the cutout and object removal checks on the same photos. We ran our PSD checks in version 1.9.5. Two came out wrong, so we repeated them in 2.1.1. Both still came out wrong. In our 2.1.1 test copy, we turned off internet access, update checks and access to folders used by AI coding tools, and changed no other settings. Compositor's other features come from its documentation and code.\n\nPixelmator Pro is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall. We tried the same 10 published .pxd files on a Mac in Compositor 2.1.1 and PhotoCraft’s web edition 0.24.6. Neither opened one. The PSD file counts in their own reviews are for Photoshop, not Pixelmator Pro.\n\nWe count months with a dated release over the last 12 full months or, for a newer app, over the full months since it came out. An app with fewer than six also needs two public updates after its first release, at least two weeks apart. For Pixelmator Pro we count both Mac editions.\n\nEach app’s user feedback sources are listed with its reports. The grade is the share that are positive, with mixed reports counting as half, and an app needs at least 10 reports in total to get one. Comments from GitHub never count, because people go there to report problems.",
};
