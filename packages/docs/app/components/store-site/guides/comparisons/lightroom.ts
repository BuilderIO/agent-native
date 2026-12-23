import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightroom: GuideData = {
  slug: "lightroom",
  grid: {
    apps: ["Adobe Lightroom", "LightCraft"],
    rows: [
      {
        id: "edit-on-a-phone",
        name: "Edit on your phone",
        values: ["verified", "missing"],
        note: "Lightroom has apps for iPhone, iPad and Android. LightCraft is for computers.",
        sources: [
          "https://www.adobe.com/products/photoshop-lightroom.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "cloud-sync",
        name: "Keep photos in sync across devices",
        values: ["verified", "missing"],
        note: "Lightroom stores originals online and shows them on every device. LightCraft keeps its library on one computer, so you need your own backup.",
        sources: [
          "https://helpx.adobe.com/lightroom/mobile/get-started/manage-cloud-storage-and-sync.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "open-raw-photos",
        name: "Open RAW photos from your camera",
        values: ["verified", "partial"],
        note: "LightCraft handles most Canon, Nikon, Sony, Fujifilm and Panasonic files. Compressed Olympus and OM System files, Nikon's High Efficiency files and uncompressed files from a few Nikons open only as the JPEG preview saved inside, so you can't edit the full RAW.",
        sources: [
          "https://helpx.adobe.com/camera-raw/desktop/dng-and-file-formats/camera-raw-plug-supported-cameras.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/raw-parity.md",
        ],
      },
      {
        id: "share-web-galleries",
        name: "Share an album as a web page",
        values: ["verified", "missing"],
        note: "Lightroom can give friends or clients a link to an album. With LightCraft, you export the photos and share them another way.",
        sources: [
          "https://helpx.adobe.com/lightroom/web/share-your-work/share-and-invite/share-photos-and-albums-for-review.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L427",
        ],
      },
      {
        id: "select-sky-or-subject",
        name: "Select the sky or subject in one click",
        values: ["verified", "partial"],
        note: "For most photos, LightCraft's Sky and Subject buttons follow simple rules instead of using an AI model. Its desktop app can also select what you click or describe, but you have to get and set up a large AI model yourself first.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L302",
        ],
      },
      {
        id: "select-parts-of-a-person",
        name: "Select just hair, skin or teeth",
        values: ["verified", "missing"],
        note: "Lightroom finds each person and lets you pick what to adjust. In LightCraft, you'd brush over that part by hand.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L306",
        ],
      },
      {
        id: "hand-drawn-masks",
        name: "Brighten or darken one area by hand",
        values: ["verified", "verified"],
        note: "Both have a brush, a straight gradient for skies and a round one for faces or light.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
        tested: [0, 1],
      },
      {
        id: "clean-up-noise",
        name: "Rescue very grainy photos",
        values: ["verified", "partial"],
        note: "LightCraft's desktop app has a one-switch cleanup for RAW files from most cameras, but not Fujifilm X-Trans files or JPEGs. It doesn't use an AI model unless you add one. Both apps also have noise sliders for any photo.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/enhance-details.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/denoise.md",
        ],
      },
      {
        id: "enlarge-with-ai",
        name: "Enlarge a photo with AI",
        values: ["verified", "missing"],
        note: "Lightroom's Super Resolution doubles a photo's width and height. LightCraft has no match for it.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/enhance-details.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L219",
        ],
      },
      {
        id: "remove-objects",
        name: "Remove distractions",
        values: ["verified", "partial"],
        note: "LightCraft fills the spot from nearby parts of the photo, which suits dust and small marks. Lightroom can also create new detail to fill a bigger gap.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L276",
        ],
      },
      {
        id: "bring-lightroom-presets",
        name: "Use your Lightroom presets",
        values: ["verified", "partial"],
        note: "LightCraft's makers say its desktop app imports them, but can't read Adobe's own color profile files. Check a few before you rely on them.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/kb/faq-install-presets-profiles.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L86",
        ],
      },
      {
        id: "move-a-classic-catalog",
        name: "Bring in a Lightroom Classic catalog",
        values: ["partial", "partial"],
        note: "Neither brings everything. Lightroom leaves behind smart collections, folder structure and edit history. LightCraft's desktop app turns smart collections into ordinary albums, and edited photos can look different.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/migrate-photos/migrate-to-lightroom-cc.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
        ],
      },
      {
        id: "help-picking-the-best",
        name: "Help picking the best shots",
        values: ["verified", "partial"],
        note: "Both can group similar shots and spot blurry ones. LightCraft can't tell when someone's eyes are closed.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L123",
        ],
      },
      {
        id: "find-people",
        name: "Find photos of one person",
        values: ["verified", "partial"],
        note: "LightCraft's desktop app needs extra downloads before it can find faces and suggest names.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/organize-photos.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L113",
        ],
      },
      {
        id: "shoot-while-connected",
        name: "Shoot with your camera plugged in",
        values: ["verified", "missing"],
        note: "Lightroom can save each shot straight to your computer as you take it. With LightCraft, you import the card afterward.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L708",
        ],
      },
      {
        id: "merge-photos",
        name: "Merge photos into an HDR or panorama",
        values: ["verified", "partial"],
        note: "LightCraft does both. Its one-switch noise cleanup won't run on the merged photo, so clean up grain with the ordinary sliders.",
        sources: [
          "https://helpx.adobe.com/lightroom-cc/using/hdr-panorama.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L364",
        ],
      },
      {
        id: "edit-video",
        name: "Trim and color video clips",
        values: ["verified", "missing"],
        note: "LightCraft can list your clips but can't play or edit them.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-videos/edit-videos.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L390",
        ],
      },
      {
        id: "print-photos",
        name: "Print photos and contact sheets",
        values: ["partial", "partial"],
        note: "Lightroom Classic, included when you buy from Adobe, prints directly. LightCraft's desktop app lays out the page and saves a PDF for you to print.",
        sources: [
          "https://helpx.adobe.com/lightroom-classic/desktop/help/printing-photos-basic-workflow.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "use-without-an-account",
        name: "Use it without an account",
        values: ["missing", "verified"],
        note: "Lightroom needs an Adobe plan after the free week. LightCraft never asks you to sign in.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified"],
        note: "Both run on Mac and Windows. Only LightCraft has a Linux version.",
        sources: [
          "https://www.adobe.com/products/photoshop-lightroom/plans.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "ratings-and-flags",
        name: "Star ratings and flags",
        values: ["verified", "verified"],
        note: "Rate your favorites and reject the misses in either app. Some shortcut keys differ.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/organize-photos.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
        tested: [0, 1],
      },
      {
        id: "compare-two-photos",
        name: "Compare two photos side by side",
        values: ["verified", "verified"],
        note: "Both can zoom the two photos together, which helps when you're checking focus.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/compare-photos.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
        tested: [0, 1],
      },
      {
        id: "albums",
        name: "Albums and smart albums",
        values: ["verified", "verified"],
        note: "Both can fill an album for you from rules such as a rating or camera.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "copy-edits",
        name: "Copy edits across a shoot",
        values: ["verified", "verified"],
        note: "Fix one photo, then paste its settings onto the rest.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/presets.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
        ],
      },
      {
        id: "straighten",
        name: "Crop and straighten leaning buildings",
        values: ["verified", "partial"],
        note: "Both have cropping and sliders for tilted walls. LightCraft's makers say its automatic straightening can miss on real buildings, so you may need the sliders.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/crop-rotate-geometry.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L227",
        ],
      },
    ],
  },
  gridIntro:
    "Both cover the everyday jobs: ratings, albums, comparing shots, hand-drawn masks and copying edits across a shoot. **Lightroom pulls ahead when you edit on a phone, share albums online or want it to pick out a person's hair or skin.** LightCraft works without an account and also runs on Linux.",
  feedback: [
    {
      name: "Adobe Lightroom",
      love: "People love **how easy it is to get great-looking photos**. Many also like starting on one device and finishing on another.",
      miss: "People who edit only occasionally question **the monthly price**. Others report slowdowns and missing features.",
      quotes: [
        {
          text: "Being able to combine Macbook and iPad in one workflow make me a lot more productive.",
          source: "Mac App Store, 2024",
          href: "https://apps.apple.com/gb/app/id1451544217?see-all=reviews",
        },
        {
          text: "This software makes your life so much easier without the huge learning curve.",
          source: "Mac App Store, 2026",
          href: "https://apps.apple.com/gb/app/id1451544217?see-all=reviews",
        },
        {
          text: "I always used Lightroom with photoshop but moving it to a subscription stinks and I don’t use it enough to justify paying for that forever.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/chrishouston.bsky.social/post/3mvq5z5eftk2t",
        },
        {
          text: "At this point I don't know why Adobe aren't embarrassed by how slow Lightroom is to operate nowadays.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/nezza.net/post/3lh4vzyqvxk2a",
        },
      ],
    },
    {
      name: "LightCraft",
      love: "Lightroom users say it **feels familiar right away**, and they like that their presets come with them.",
      miss: "Others were let down by **rough masking and healing tools** and by RAW photos that didn't look as good.",
      quotes: [
        {
          text: "Overall, it's similar but still a long way from Lightroom. I was able to import all my presets from Lightroom Classic.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/theauricle.bsky.social/post/3mxz7albge22x",
        },
        {
          text: "LightCraft is basically a Lightroom clone, so everything feels familiar and standard. The problem is that a bunch of stuff is still missing and/or buggy.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50050879",
        },
        {
          text: "I thought LightCraft was cool until I tried masking. It was really bad.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802368",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I move my Lightroom library to LightCraft?",
      "**Yes, if it's a Lightroom Classic catalog.** Get LightCraft's desktop app from its makers, because the one in our Store imports photos only. Presets, printing and the grain cleanup need the desktop app too. Your original files stay in place. LightCraft can't bring in a library from Adobe's cloud. You can download those photos, but plan to rebuild albums and check your edits.",
      "What LightCraft imports from Lightroom Classic",
      "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
    ],
    [
      "What happens to my photos if I cancel Lightroom?",
      "**Adobe says it keeps your originals online for about a year.** You can still open Lightroom and download them during that time. Do it before you cancel, and check that the download is complete.",
      "Adobe on what you keep after canceling",
      "https://helpx.adobe.com/creative-cloud/faq/CCPp.html",
    ],
    [
      "Will my photos look the same in LightCraft?",
      "**Probably not at first.** The two apps read RAW files differently, so the same settings can give you different color and contrast. Export a finished photo from Lightroom and keep it beside LightCraft while you match it.",
      "A photographer's side-by-side test",
      "https://phlearn.com/magazine/lightcraft-vs-lightroom/",
    ],
    [
      "Can I use LightCraft for client work?",
      "**Its license allows it, but don't make it your only tool yet.** Its makers call it alpha software. Finish a past job in it first, and keep backups of your photos and library.",
      "LightCraft's current status",
      "https://github.com/storytold/lightcraft/tree/v0.23.0#feature-status",
    ],
    [
      "Is there a free Lightroom?",
      "**On your phone, partly.** The mobile app is free to download, and some tools need a paid plan. The full desktop app needs a plan after a free week.",
      "Lightroom in the App Store",
      "https://apps.apple.com/us/app/id878783582",
    ],
  ],
  takeaway:
    "**Yes, for sorting and editing on one computer.** LightCraft feels familiar straight away, costs nothing and keeps your photos with you. Start with a copy of a shoot you've already finished, keep a backup, and leave your old library where it is until you trust the results.\n\n**Stay with Lightroom if your photos need to follow you.** LightCraft has no phone app, online storage or shared albums. Stay too if you rely on one-click selections or have years of edits that must keep looking the same.\n\n**Compare the color before you cancel.** The same settings can look different in each app, and LightCraft is still alpha software. Edit that shoot in both, then decide.",
  method:
    "Most of the feature list comes from what the makers publish: LightCraft's own documentation, and Adobe's help pages, product pages and Mac App Store listing for Lightroom. We haven't tested those rows. We tried three rows ourselves in both apps: adjusting one area by hand, using a gradient; star ratings and flags; and comparing two photos side by side. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more, and anything lower is D.\n\nWe used Lightroom 10.1 and LightCraft 0.23.0 for Mac in December 2026. In both, we opened the same Canon RAW photos, compared two side by side, set the same light and color sliders, and darkened a sky with a gradient. Those are our pictures on this page. The other two Lightroom pictures are Adobe's. We checked ratings and flags separately, using LightCraft 0.22.0. The gradients cover slightly different areas, so don't use them to judge color. The version of LightCraft in our Store is older, runs in the browser and can't import catalogs or presets.\n\nThe color tests we mention are by two photographers, PHLEARN and Manuel Rossi. They used earlier versions of LightCraft, and we haven't repeated them.\n\nCompatibility and performance aren't graded. We timed only rating and flagging a photo, and checked one exported JPEG, which is too little to grade.\n\nThe development score is the share of full months with a public release, over the last 12 months or since the first release if that's more recent.\n\nUser feedback comes from firsthand reports on the Mac App Store, Hacker News, Bluesky and a personal blog. We also count Linux app store reviews of LightCraft. The grade is the share that are positive, with mixed reports counting as half, and an app needs at least 40 reports in total to get one. We leave out reviews of Lightroom's iPhone and iPad app, bug trackers, and the community run by LightCraft's own project.",
};
