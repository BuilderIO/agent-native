import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pixelmator: GuideData = {
  slug: "pixelmator",
  grid: {
    apps: ["Pixelmator Pro", "Compositor", "PhotoCraft"],
    rows: [
      {
        id: "remove-a-background",
        name: "Remove a background",
        values: ["verified", "verified", "partial"],
        note: "Apple says Pixelmator Pro works best on plain backgrounds. We tried each app's automatic tool on one photo of an owl. Pixelmator Pro's subscription version kept most of the fine feathers, but left some see-through background between the feathers of one ear and faded the pale tip of the other. Compositor's Remove Background took away nearly all of the background, but left a small patch between the feathers of one ear and trimmed the wispiest ones. One click in PhotoCraft's Mac app left most of the background attached. Drawing a box around the owl still left some behind its head and between its ear tufts.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/remove-or-hide-an-image-background-pix9c48d501c/mac",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/Document/SubjectRemoval.swift",
          "https://www.agent-native.com/apps/reviews/photocraft/",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "remove-an-object",
        name: "Remove an object from a photo",
        values: ["partial", "partial", "partial"],
        note: "Expect some cleanup after removing something large in any of the three. We drew the same outline around a bus in each app and ran its automatic fill once. Pixelmator Pro's subscription version came closest, but left a copied piece of hill and a doubled pile of rocks. Compositor left a gap in the horizon, and PhotoCraft's Mac app left a mound of repeated rock with a visible outline. Both free apps removed a small star, which we didn't try in Pixelmator Pro.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/repair-remove-and-clone-objects-in-images-pixc5f9d789e/mac",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/Document/ContentFill.swift",
          "https://www.agent-native.com/apps/reviews/photocraft/",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "enlarge-a-photo-with-ai",
        name: "Enlarge a photo and keep it sharp",
        values: ["verified", "missing", "missing"],
        note: "Pixelmator Pro calls this Super Resolution. The free apps can resize a photo, but neither uses AI to add detail.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/automatically-increase-image-resolution-pix1d6f0eac3/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/gaps.md",
        ],
      },
      {
        id: "templates-and-mockups",
        name: "Ready-made templates and mockups",
        values: ["verified", "missing", "missing"],
        note: "Pixelmator Pro includes posters, social posts and product mockups. Some of the newest ones need the subscription. In the free apps you start from a blank page or a PSD you already have.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/create-from-templates-and-mockups-pix2f1795569/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "warp-a-layer",
        name: "Bend or warp a layer",
        values: ["partial", "verified", "verified"],
        note: "Pixelmator Pro's Warp tool needs the Apple Creator Studio subscription. Both free apps include one.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/warp-a-layer-md49514rvgv2/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "make-images-from-text",
        name: "Create images from a description",
        values: ["partial", "missing", "missing"],
        note: "Pixelmator Pro's Generate Image, Generate Shape and Generate Fill tools need the subscription and an Apple silicon Mac, with a monthly allowance. Neither free app has a match.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/use-intelligence-features-9l8y9d1owwoy/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/gaps.md",
        ],
      },
      {
        id: "open-layered-psd-files",
        name: "Open layered PSD files",
        values: ["verified", "partial", "verified"],
        note: "Pixelmator Pro's subscription version opened a layered Photoshop poster with its text, mask and color curve as separate layers. Compositor keeps layers, masks and simple text. It turns vertical text into pixels and lists adjustments that may look different. Check the result, because in our tests a word lost its last letter until we widened its text box, and a photo of a nebula turned yellow.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/supported-media-formats-a7veyq8q24zq/mac",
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
        id: "cmyk-for-print",
        name: "Work in CMYK for print",
        values: ["partial", "partial", "verified"],
        note: "Pixelmator Pro works in RGB and can convert to CMYK when you export. Compositor also edits in RGB and can export CMYK. PhotoCraft edits CMYK documents directly.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/about-color-management-pix91010c515/mac",
          "https://github.com/robbietilton/Compositor/releases/tag/v1.5",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "develop-raw-photos",
        name: "Develop RAW photos",
        values: ["verified", "verified", "verified"],
        note: "In its command-line tool for Mac, PhotoCraft 0.24.6 developed every camera RAW sample we tried, including DNG, CR2, CR3, NEF and ARW. It had no color profile for one of the cameras, so try one of your own files first.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/open-a-document-pix3732b64d7/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/camera-raw.md",
        ],
        tested: [2],
      },
      {
        id: "draw-vector-shapes",
        name: "Draw logos and icons with a pen tool",
        values: ["verified", "partial", "verified"],
        note: "Compositor has editable rectangles, ellipses and lines, but no pen tool for drawing your own shapes.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/draw-shapes-with-the-pen-tool-pix772c60322/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "edit-svg-files",
        name: "Edit the shapes in an SVG",
        values: ["verified", "missing", "partial"],
        note: "PhotoCraft opens an SVG as editable shapes but can't save one. Compositor imports it as a picture, so its shapes can't be changed.",
        sources: [
          "https://www.apple.com/pixelmator-pro/",
          "https://github.com/robbietilton/Compositor/blob/56447ac7a2b1fee9630e6649072bd8844dd5869a/Compositor/IO/ImageImporter.swift#L89-L104",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/file-format-parity.md",
        ],
      },
      {
        id: "work-with-video",
        name: "Trim and color a video clip",
        values: ["verified", "partial", "missing"],
        note: "Compositor can place and play MP4 and MOV clips in a design, but it doesn't list video among its export formats. PhotoCraft reads animated GIF and WebP files, not video.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/work-with-video-layers-pix7fee5c66d/mac",
          "https://github.com/robbietilton/Compositor/releases/tag/v1.7.2",
          "https://github.com/storytold/photocraft/blob/e843793ed899253194a5a771b2064d0d8d70d59e/docs/file-format-parity.md",
        ],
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
        id: "ipad",
        name: "Edit on an iPad",
        values: ["partial", "missing", "missing"],
        note: "Pixelmator Pro for iPad comes only with the subscription. The older Pixelmator Classic for iPhone and iPad is no longer updated.",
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
        note: "Pixelmator Pro is made for Mac and iPad, and Compositor for Mac. Other people make unofficial Windows and Linux versions of Compositor, which its maker doesn't support.",
        sources: [
          "https://www.apple.com/pixelmator-pro/",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "layers-and-groups",
        name: "Layers and groups",
        values: ["verified", "verified", "verified"],
        note: "All three let you group layers and move them together.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/intro-to-layers-pixea4964220/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "layer-masks",
        name: "Layer masks",
        values: ["verified", "verified", "verified"],
        note: "Hide part of a layer in any of the three and bring it back later.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/add-and-edit-bitmap-masks-pix9feaf6a04/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [1, 2],
      },
      {
        id: "editable-text",
        name: "Text you can edit later",
        values: ["verified", "verified", "verified"],
        note: "Keep a copy in the app's own format. An exported PNG or JPEG turns text into pixels.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/add-basic-text-pix41ee61ea3/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [1],
      },
      {
        id: "adjustment-layers",
        name: "Color changes you can undo later",
        values: ["verified", "verified", "verified"],
        note: "All three offer adjustment layers, so the original photo stays untouched underneath.",
        sources: [
          "https://www.apple.com/pixelmator-pro/",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "clone-stamp",
        name: "Clone over blemishes",
        values: ["verified", "verified", "verified"],
        note: "Copy a clean patch of a photo over dust, wires or a spot on skin.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/repair-remove-and-clone-objects-in-images-pixc5f9d789e/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
      },
      {
        id: "web-formats",
        name: "Export PNG, JPEG and WebP",
        values: ["verified", "verified", "verified"],
        note: "Any of the three will do for pictures headed to a website or social post.",
        sources: [
          "https://support.apple.com/guide/pixelmator-pro/export-photos-videos-and-documents-pixa7f02d291/mac",
          "https://github.com/robbietilton/Compositor#readme",
          "https://github.com/storytold/photocraft#readme",
        ],
        tested: [1, 2],
      },
    ],
  },
  feedback: [
    {
      name: "Pixelmator Pro",
      love: "People love **leaving Photoshop behind without a monthly bill**. They praise how quick and pleasant it is for everyday photos and graphics.",
      miss: "**A clearer interface** comes up often, including tools that are easier to find. People who paid once are also unhappy that newer features went to the subscription.",
      quotes: [
        {
          text: "I used Photoshop for years, then transitioned to this, and oh my goodness, it’s snappy, lightweight and super pretty.",
          source: "Mac App Store, 2026",
          href: "https://apps.apple.com/gb/app/id1289583905?see-all=reviews",
        },
        {
          text: "One time payment and you’re done. Less capable in some ways, more capable in others. I love it",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/eebik.xyz/post/3m3xvl56vwk2a",
        },
        {
          text: "But I do wish their UI had more labeling, especially in the right-hand menu, which is just a giant column of icons.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35993214",
        },
        {
          text: "I recently bought one shot Apple Pixelmator Pro to just discover that that the subscription paid version is more advanced and updated.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/lcwarm.bsky.social/post/3mq5l7w6vak2g",
        },
      ],
    },
    {
      name: "Compositor",
      love: "Early users call it **light, quick to start and easy to pick up** if they know Photoshop.",
      miss: "They ask for **smoother saving and undo**, more editing tools and support for older versions of macOS.",
      quotes: [
        {
          text: "I especially like the native Apple Silicon experience, non-destructive workflow, layer-based editing, and the overall Photoshop-like approach.",
          source: "GitHub, 2026",
          href: "https://github.com/robbietilton/Compositor/issues/225",
        },
        {
          text: "I keep trying it out (because it starts fast and looks clean) yet always stumble upon workflow issues.",
          source: "GitHub, 2026",
          href: "https://github.com/robbietilton/Compositor/issues/362",
        },
      ],
    },
    {
      name: "PhotoCraft",
      love: "People like how **familiar and light** it feels, and that everyday edits cost nothing.",
      miss: "Others ran into **rough brushes, clumsy text editing** and missing features.",
      quotes: [
        {
          text: "I've swapped Affinity for the open-source PhotoCraft to add logos and captions to my astrophotos. No subscription, no account, runs across platforms.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/astrocamp.bsky.social/post/3n4ntshqcnn2p",
        },
        {
          text: "I downloaded PhotoCraft… and haven’t looked back. It’s free, it’s familiar, and it does everything I need.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50709710",
        },
        {
          text: "I just tried PhotoCraft in the ways that I usually use Photoshop. Conclusion: I can't say too much about other features, but brushes come out pretty pixelized and for my purposes, unusable.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/nariwalsh.bsky.social/post/3mxffxut52c27",
        },
      ],
    },
  ],
  questions: [
    [
      "Do I have to subscribe to get Pixelmator Pro?",
      "**No. Apple still sells the Mac app for $49.99 once.** It leaves out Warp, the newer Generate Image, Shape and Fill tools, and the iPad app, which come with Apple Creator Studio. You can keep both versions on the same Mac.",
      "Apple's comparison of the two versions",
      "https://www.apple.com/pixelmator-pro/",
    ],
    [
      "Will my old Pixelmator Pro files open in the free apps?",
      "**Not directly.** Export a PSD from Pixelmator Pro while you still have it, and check the text and effects in the new app. Keep the original .pxd file in case you go back.",
      "How to export from Pixelmator Pro",
      "https://support.apple.com/guide/pixelmator-pro/export-photos-videos-and-documents-pixa7f02d291/mac",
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
      "**Look at LightCraft instead.** It's a free app for sorting and developing whole shoots, while the editors here are built for working on single pictures.",
      "Compare free Lightroom alternatives",
      "https://www.agent-native.com/apps/alternatives/lightroom/",
    ],
  ],
  gridIntro:
    "All three cover the everyday jobs: layers, masks, text, color changes and export. **Only Pixelmator Pro lists AI photo enlarging and ready-made templates**, while PhotoCraft goes further with CMYK and is the only one here for Windows and Linux.",
  takeaway:
    "**Not if you already own Pixelmator Pro and it does the job.** You paid once, and neither free app matches its enlarging or templates. If you're only tempted by the subscription for Warp, Compositor and PhotoCraft both list a free version.\n\n**Pick Compositor for simple posters, covers and touch-ups.** It has fewer panels to learn than PhotoCraft, but you need an Apple silicon Mac with macOS 26 or later. Keep the Compositor project, because text turns into pixels when you save a PSD.\n\n**Pick PhotoCraft if you trade Photoshop files or also use Windows or Linux.** On a poster we edited in PhotoCraft’s Mac app, the new text stayed editable in Photoshop. Check cutouts closely, too. The Mac app left background around an owl’s feathers. It's still early alpha, so keep backups.",
  method:
    "Features come from each app's documentation and from using the apps. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more, and anything lower is D.\n\nPixelmator Pro was version 5.0, the subscription version from Apple Creator Studio. We haven't run the $49.99 app, so its results may differ. In 5.0 we opened one layered PSD without editing it, used Remove Background once on a photo of an owl, and used Repair Selection once on a photo of a bus. The outline around the bus was the same one we used in the free apps. We don't count an earlier try with a wide brush, which covered much more of the photo and did worse. Two AI reviewers judged the three bus pictures without knowing which app made each. Both said partly for Compositor. They disagreed about Pixelmator Pro: one said yes and one said partly. We had decided beforehand to use partly if that happened. They also disagreed about PhotoCraft: one said partly and one said no. We used partly there too. Neither choice changes a Features letter grade. The rest of Pixelmator Pro's column comes from Apple's user guide, product page and App Store listings, checked in December 2026. The template picture is Apple's.\n\nPhotoCraft was version 0.24.6. We edited layered PSDs and ran the cutout and object removal checks in its Mac app. Its command-line tool for Mac developed all ten camera RAW files we tried, including DNG, CR2, CR3, NEF and ARW. It lacked a color profile for one camera. Its other features come from its documentation. Compositor was version 2.1.1. In its Mac app, we ran the cutout and object removal checks on the same photos. We ran our PSD checks in version 1.9.5. Two came out wrong, so we repeated them in 2.1.1. Both still came out wrong. In our 2.1.1 test copy, we turned off internet access, update checks and access to folders used by AI coding tools, and changed no other settings. Compositor's other features come from its documentation and code.\n\nPixelmator Pro sets the standard for its own PXD files, so its A for compatibility isn't something we measured. We haven't tested the two free apps on a set of files exported from Pixelmator Pro, so they have no compatibility grade here, and their overall scores say “so far”. Any compatibility grade in their own reviews is for PSD files, compared with Photoshop.\n\nThe development score is the share of full months with a public release, over the last 12 months or since the first release if that's more recent. For Pixelmator Pro, that counts releases of both the one-time and subscription versions.\n\nUser feedback comes from firsthand reports on the Mac App Store, Hacker News, Bluesky, OSXDaily and ProVideo Coalition. We also count Linux app store reviews of PhotoCraft. The grade is the share that are positive, with mixed reports counting as half, and an app needs at least 40 reports in total to get one. Comments from GitHub never count, because people go there to report problems.",
};
