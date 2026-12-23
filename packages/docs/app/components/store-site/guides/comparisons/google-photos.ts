import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotos: GuideData = {
  slug: "google-photos",
  grid: {
    apps: ["Google Photos", "Immich"],
    rows: [
      {
        id: "question-in-own-words",
        name: "Ask a question in your own words",
        values: ["verified", "missing"],
        note: "Google’s Ask Photos answers full questions on phones, where it’s available. Immich needs a short description instead.",
        sources: [
          "https://support.google.com/photos/answer/15318661?hl=en&co=GENIE.Platform%3DAndroid",
          "https://docs.immich.app/features/searching",
        ],
      },
      {
        id: "share-an-album-with-someone-who-has-no-account",
        name: "Share an album with someone who has no account",
        values: ["verified", "partial"],
        note: "Immich can protect a link with a password and an end date, but anyone opening the link must be able to reach your server. Not in the Immich from our Store.",
        sources: [
          "https://support.google.com/photos/answer/6131416?hl=en",
          "https://docs.immich.app/features/sharing",
        ],
      },
      {
        id: "share-automatically-with-a-partner",
        name: "Share automatically with a partner",
        values: ["verified", "partial"],
        note: "Google lets you limit sharing to certain people, or to photos from a certain date on. Immich shares the whole library. Not in the Immich from our Store.",
        sources: [
          "https://support.google.com/photos/answer/7378858?hl=en",
          "https://docs.immich.app/features/partner-sharing",
        ],
      },
      {
        id: "editing",
        name: "Editing",
        values: ["verified", "partial"],
        note: "Google has light, color and object-removal tools. Immich can crop, rotate and flip.",
        sources: [
          "https://blog.google/products-and-platforms/products/photos/google-photos-editing-features-availability/",
          "https://docs.immich.app/features/editing",
        ],
      },
      {
        id: "works-without-looking-after-a-server",
        name: "Works without looking after a server",
        values: ["verified", "missing"],
        note: "With Immich, you or someone you trust installs updates and makes backups.",
        sources: [
          "https://support.google.com/photos/answer/6193313?hl=en",
          "https://docs.immich.app/install/requirements",
        ],
      },
      {
        id: "photos-stay-on-your-own-drive",
        name: "Photos stay on your own drive",
        values: ["missing", "verified"],
        note: "Immich keeps your originals unchanged, but gives the files random names unless you turn on its Storage Template.",
        sources: [
          "https://support.google.com/photos/answer/6193313?hl=en",
          "https://docs.immich.app/FAQ",
        ],
      },
      {
        id: "easy-to-take-everything-with-you",
        name: "Easy to take everything with you",
        values: ["partial", "partial"],
        note: "Google sends zip files, with extras such as comments in separate files. Immich’s originals are already on your drive, but albums and people’s names stay in its database.",
        sources: [
          "https://support.google.com/accounts/answer/3024190?hl=en",
          "https://docs.immich.app/administration/backup-and-restore",
        ],
      },
      {
        id: "no-monthly-storage-limit",
        name: "No monthly storage limit",
        values: ["missing", "verified"],
        note: "With Immich, the limit is the size of your drive.",
        sources: [
          "https://one.google.com/about/plans",
          "https://docs.immich.app/administration/user-management",
        ],
      },
      {
        id: "automatic-phone-backup",
        name: "Automatic phone backup",
        values: ["verified", "verified"],
        note: "Both can back up photos automatically on iPhone and Android once you turn on backup. In Immich, you choose which albums to include. The Store edition of Immich leaves this out.",
        sources: [
          "https://support.google.com/photos/answer/6193313?hl=en",
          "https://docs.immich.app/features/mobile-backup",
        ],
      },
      {
        id: "search-by-what-s-in-the-photo",
        name: "Search by what’s in the photo",
        values: ["verified", "verified"],
        note: 'Type "beach" or "red car" in either one. Not in the Immich from our Store.',
        sources: [
          "https://support.google.com/photos/answer/15235862?hl=en",
          "https://docs.immich.app/features/searching",
        ],
      },
      {
        id: "group-photos-by-face",
        name: "Group photos by face",
        values: ["verified", "verified"],
        note: "Google doesn’t offer this in every region. Not in the Immich from our Store.",
        sources: [
          "https://support.google.com/photos/answer/6128838?hl=en",
          "https://docs.immich.app/features/facial-recognition",
        ],
      },
      {
        id: "albums-that-several-people-add-to",
        name: "Albums that several people add to",
        values: ["verified", "verified"],
        note: "In Immich, people with an account on your server can add photos. You can also let guests upload through a link. Not in the Immich from our Store.",
        sources: [
          "https://support.google.com/photos/answer/6131416?hl=en",
          "https://docs.immich.app/features/sharing",
        ],
      },
      {
        id: "memories-from-past-years",
        name: "Memories from past years",
        values: ["verified", "verified"],
        note: "Both bring back photos from earlier years.",
        sources: [
          "https://blog.google/products-and-platforms/products/photos/relive-your-best-memories-new-features-google-photos/",
          "https://github.com/immich-app/immich/blob/v4.0.1/server/src/services/memory.service.ts",
        ],
      },
      {
        id: "map-of-where-photos-were-taken",
        name: "Map of where photos were taken",
        values: ["verified", "verified"],
        note: "Google’s map is in the phone app, not on the website.",
        sources: [
          "https://support.google.com/photos/answer/6153599?hl=en&co=GENIE.Platform%3DAndroid",
          "https://github.com/immich-app/immich/blob/v4.0.1/server/src/services/map.service.ts",
        ],
      },
      {
        id: "locked-folder",
        name: "Locked folder",
        values: ["verified", "verified"],
        note: "Google opens it with your phone’s lock or your password. Immich uses a PIN.",
        sources: [
          "https://support.google.com/photos/answer/10694388?hl=en",
          "https://docs.immich.app/features/locked-folder",
        ],
      },
    ],
  },
  gridIntro:
    "For everyday use, the two are remarkably close. **Google wins on search by question, editing and not needing care. Immich wins on space and ownership.**",
  feedback: [
    {
      name: "Google Photos",
      love: "**Finding an old photo in seconds**, and sharing with family without any setup.",
      miss: "**A clean way out.** Large libraries leave as piles of zip files, sometimes with photos missing.",
      quotes: [
        {
          text: "I have a Google Photos album (shared with a few close family members) that automatically adds photos of my daughter and syncs them with the Aura frames her grandparents have.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38931775",
        },
        {
          text: "on google photos I can scroll back all the way to 2007 when my digital photo collection started",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47224765",
        },
        {
          text: "I've been trying to get my photos off Google Photos to backup elsewhere, but takeout misses something like 20%-30% of them.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46860470",
        },
      ],
    },
    {
      name: "Immich",
      love: "**Owning their files without losing the comforts of Google Photos.** The phone apps get a lot of praise.",
      miss: "**An easier way to share with friends and updates they can trust.** Both ask for some know-how.",
      quotes: [
        {
          text: "I still keep the Google Photos app around for it's editing features but other than that, the Immich app does everything I need.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50959244",
        },
        {
          text: "When I first switched to Immich the mobile apps were kind of janky, but they recently improved them and now they're great.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50958468",
        },
        {
          text: "sharing is one of the big problems with Immich.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49538919",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Immich really free?",
      "Yes. Every feature works without paying. You supply the computer, the drives and the electricity.",
      "What Immich costs",
      "https://immich.app/",
    ],
    [
      "Can I use it on my iPhone and my partner's Android?",
      "Yes. Both have an app, and each person gets their own account and library.",
      "Immich's phone apps",
      "https://docs.immich.app/features/mobile-backup",
    ],
    [
      "What happens if my computer dies?",
      "You lose anything that exists only there. Keep one copy on another drive and one away from home, and back up Immich's database along with the photos. Immich 4 can also send a copy to FUTO Backups, an online service that is free for now and will cost from $3 a month in 2027.",
      "Backing up Immich",
      "https://docs.immich.app/administration/backup-and-restore",
    ],
    [
      "Does it work when I'm out of the house?",
      "Yes, once you've set up a safe way in. If your server is only available on your home network, new photos can wait until you reconnect. A private connection such as Tailscale lets you reach it while you’re away.",
      "Reaching Immich away from home",
      "https://docs.immich.app/guides/remote-access",
    ],
    [
      "Can I run it on my Mac?",
      "You can try it there. Immich’s makers recommend Linux and offer limited help with Macs. Your server needs to be running when someone wants to reach it.",
      "Immich's requirements",
      "https://docs.immich.app/install/requirements",
    ],
  ],
  takeaway:
    "**Stay with Google Photos if you want to forget about it.** If the family relies on you and you don't want to be the one who fixes things at night, a couple of dollars a month is a fair trade.\n\n**Choose Immich if you have a lot of photos and you're comfortable with computers.** Large libraries, many videos or a wish to own your memories all point here. Plan for a second copy in another place from day one.\n\n**Use both for a while.** Plenty of people keep Google for convenience and Immich as the copy nobody can lock them out of. **Start there, and let the app you open most make the decision.**",
  method:
    "We compared what each product offers from its own documentation and plans, and read firsthand reports from people who use them. We opened Immich 4.0.1 only to take its pictures. We didn't test its phone backup, search or face groups. We describe the full version of Immich, not the smaller Store edition.\n\nThe Google Photos pictures are Google's own. They aren't from our own test. The Immich pictures are ours. The photos in them come from NASA and from Wilfredo Rodríguez on Wikimedia Commons (CC0), and the map is from OpenStreetMap.\n\nSpeed isn't graded for either app.\n\nThe development grade is the share of full months, over the last year, with a dated public release. Immich had releases in 9 of the last 12 months. Google Photos isn't graded yet.\n\nFor features, a full yes counts as one, partly as half and no as nothing. Google Photos scores 12.5 of 15. Immich scores 11 of 15.\n\nFor user feedback, we read firsthand accounts on Hacker News, Bluesky, Lemmy, DEV Community and personal blogs. A product only gets a grade when we have at least 40 of them in total. We don't turn public bug lists into scores, because people go there to report problems.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Photos.\n\nGoogle Photos is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
