import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotosAlternatives: AlternativesGuide = {
  slug: "google-photos",
  lead: "Every birthday, every trip and every blurry dinner is probably sitting in one Google account. Immich can hold all of it on a computer you own, and it looks so familiar you may forget which app you opened. The difference is who looks after it. **With Google, someone else keeps the lights on. With Immich, that someone is you.**",
  heroNote:
    "The Store edition is a private library on this computer. It needs Docker and Linux on an Intel or AMD computer. It leaves out phone backup, face and object search, map backgrounds and sharing links. Get the full version from immich.app for those.",
  overview:
    "Google Photos and Immich both put your newest pictures first and bring back memories from past years. Google Photos shows those memories above your photos on the phone. **In Immich’s browser window, the years down the right let you jump straight back.**",
  original: {
    intro:
      "Google's photo library for your phone and the web, with search that can find a picture from a half-remembered detail.",
    slides: [
      {
        src: "/store-preview/guides/google-photos/home-google-photos.webp",
        alt: "The Google Photos home screen on a phone, with memories above recent photos",
        caption:
          "Google Photos puts **memories at the top and your newest photos below**. This is Google's own picture.",
        source: "https://www.google.com/photos/about/",
        width: 1800,
        height: 993,
      },
      {
        src: "/store-preview/guides/google-photos/documents-google-photos.webp",
        alt: "The Documents page in Google Photos, with groups for receipts, notes and recipes",
        caption:
          "Google Photos **gathers screenshots, receipts and recipes** so they don't crowd your albums. This is Google's own picture.",
        source: "https://www.google.com/photos/about/",
        width: 1168,
        height: 1000,
      },
    ],
    review: {
      intro:
        "Google Photos is one long scroll of your life, newest at the top. Once backup is on, you can take a picture, forget about it, and find it years later by typing “beach” or “red car”. **Most of the time you don’t manage it at all, and that’s the appeal.**",
      good: [
        "**You can find a photo you barely remember.** Type a thing or a place, and you don’t need to have sorted anything first. In most places, you can also put a name to a face once and search for that.",
        "**Old holidays come back on their own.** Open the app and it may show you what you were doing this same week years ago.",
        "**Family will actually use it.** One parent has an album that adds photos of their daughter on its own and sends them to the grandparents’ picture frames.",
      ],
      bad: [
        "**A full account can stop your email.** Photos share 15 free gigabytes with Gmail and Drive. Fill it and backups stop, and Gmail can too.",
        "**Getting everything out is a chore.** A big library arrives as a stack of zip files, with anything you added in Google Photos in separate files. One person says 20 to 30% of their photos were missing. Another got everything, but called it a mess.",
        "**It all hangs on one account.** If you’re ever locked out of Google, you’re locked out of your photos too. Keep a second copy somewhere else.",
      ],
      quotes: [
        {
          kind: "good",
          text: "…on google photos I can scroll back all the way to 2007 when my digital photo collection started (I uploaded everything I had manually), and it's as if all those photos are local on my device.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47224765",
        },
        {
          kind: "good",
          text: "I have a Google Photos album (shared with a few close family members) that automatically adds photos of my daughter and syncs them with the Aura frames her grandparents have. We've had this setup for the last two years and it works really well.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=38931775",
        },
        {
          kind: "good",
          text: "But for images I have yet to find a service that lets me search the heap better than Google Photos.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=38435310",
        },
        {
          kind: "bad",
          text: "I've been trying to get my photos off Google Photos to backup elsewhere, but takeout misses something like 20%-30% of them.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46860470",
        },
        {
          kind: "bad",
          text: "I hate how Google Photos seems to no longer have the ability to auto sync to your computer.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35181633",
        },
      ],
      link: ["Visit Google Photos", "https://www.google.com/photos/about/"],
      questions: [
        {
          q: "If I delete a photo from my phone, is it still in Google Photos?",
          a: "It depends where you delete it. Delete it in the Google Photos app and it goes from your phone and your account. It stays in the trash for 30 days in case you change your mind. To clear space on your phone and keep the photos in your account, use “Free up space on this device” in the app.",
          sources: [
            [
              "Google on deleting photos",
              "https://support.google.com/photos/answer/6128858?hl=en",
            ],
            [
              "Google on freeing up space",
              "https://support.google.com/photos/answer/6128843?hl=en",
            ],
          ],
        },
        {
          q: "Will Google delete my photos if I stop paying for storage?",
          a: "It depends how much you’ve stored. If you’re over the free 15 GB, new photos stop backing up. Stay over for two years and Google may remove what’s there. It says it’ll warn you at least three months before.",
          sources: [
            [
              "Google on storage",
              "https://support.google.com/googleone/answer/9312312?hl=en",
            ],
          ],
        },
        {
          q: "Can I download everything from Google Photos at once?",
          a: "Yes, with Google Takeout. You choose Google Photos and Google sends you the files. Check that the number of photos matches before you delete anything.",
          sources: [
            [
              "Google on downloading your data",
              "https://support.google.com/accounts/answer/3024190?hl=en",
            ],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=46860470",
            ],
            [
              "Another Hacker News post",
              "https://news.ycombinator.com/item?id=50758105",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    immich: {
      intro:
        "A free photo library with phone apps, face search and shared albums that runs on your own computer.",
      slides: [
        {
          src: "/store-preview/guides/immich/timeline-immich.webp",
          alt: "Immich's photo timeline in a browser, with rows of bird photos and a list of years on the right",
          caption:
            "Immich runs from your newest photos to your oldest, and **the years on the right take you straight back**.",
          credit: {
            text: "Photos: NASA",
            href: "https://images.nasa.gov/",
          },
        },
        {
          src: "/store-preview/guides/google-photos/photo-immich.webp",
          alt: "A bridge photo open in Immich, with its date, camera and a small map on the right",
          caption:
            "Open a photo in Immich to see **when and where it was taken**, and with which camera.",
          credit: {
            text: "Photo: Wilfredo Rodríguez, CC0. Map: OpenStreetMap",
            href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
          },
        },
        {
          src: "/store-preview/guides/immich/share-link-immich.webp",
          alt: "Immich's window for sharing an album by link, with fields for a password and an end date",
          caption:
            "An Immich album link **can have a password and an end date**. Guests can add photos only if you allow it.",
          credit: {
            text: "Photos: NASA",
            href: "https://images.nasa.gov/",
          },
        },
        {
          src: "/store-preview/guides/google-photos/edit-immich.webp",
          alt: "Immich's photo editor with buttons to rotate and flip, and a list of crop shapes",
          caption:
            "Immich's editor can **crop, rotate and flip**, and that's all.",
          credit: {
            text: "Photo: Wilfredo Rodríguez, CC0",
            href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
          },
        },
      ],
      review: {
        intro:
          "Immich looks so much like Google Photos that you may tap the wrong one. There’s the same endless timeline, the same row of faces and the same memories from years ago. **The difference is that you run the server it lives on.**",
        good: [
          "**It covers most of what you’d miss.** Phone backup, faces, a map and search all work on your own computer. One recent convert says they only open Google’s app to edit.",
          "**Your storage is a drive you bought once.** Need more room? Add a bigger drive. There’s no monthly bill and no email to clog up.",
          "**Friends can add their photos without joining.** Send an album link after a party and people can upload and download from it. They don’t need an account, but they need a way to reach your server. Turn on guest uploads if you want them to add photos.",
        ],
        bad: [
          "**Setting it up is a project.** You’ll install server software, usually on Linux, and learn a little about networks. If those words worry you, find a patient friend first.",
          "**Nobody rescues you if a drive fails.** Back up the photos and Immich’s database, and keep one copy away from home.",
          "**Sharing can take extra setup.** Friends need a secure way to reach your server, either through a web address or a private connection. Get advice on doing that safely.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The peace of mind of backing up to my NAS and not having to juggle my 15GB of free storage (or pay Google for more) is amazing.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50959244",
          },
          {
            kind: "good",
            text: "One of the coolest things I've discovered with Immich is you can share an album link with a group of friends and they can all upload and download photos to/from that album without creating an account.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49539188",
          },
          {
            kind: "good",
            text: "When I first switched to Immich the mobile apps were kind of janky, but they recently improved them and now they're great.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50958468",
          },
          {
            kind: "bad",
            text: "Yeah, sharing is one of the big problems with Immich.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49538919",
          },
          {
            kind: "bad",
            text: "Synology Photos completed the initial sync in a few hours, while Immich took several days.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46170594",
          },
        ],
        questions: [
          {
            q: "Can I move my Google Photos library into Immich?",
            a: "Yes. Download it with Google Takeout, then use a free helper called immich-go. It reads the zip files and puts the albums and other details back. You run it by typing commands, and it isn’t made by the Immich team. Its makers say it’s “not yet extensively tested”, so keep the Google copy until you’ve checked.",
            sources: [["immich-go", "https://github.com/simulot/immich-go"]],
          },
          {
            q: "Do I need an expensive computer for Immich?",
            a: "No. The makers recommend 8 GB of memory. They ask for at least 6 GB, though 4 GB can work with some features turned off. One person with about 200,000 photos and videos says a used mini PC will do just fine.",
            sources: [
              [
                "Immich’s requirements",
                "https://docs.immich.app/install/requirements",
              ],
              [
                "A Hacker News post",
                "https://news.ycombinator.com/item?id=50217316",
              ],
            ],
          },
          {
            q: "Does the Immich in your Store back up my phone?",
            a: "No. The Store edition is for browsing a photo library on one computer. For phone backup, run the full version on your own server. In Immich’s phone app, choose the albums you want to back up and turn on backup.",
            sources: [
              [
                "Immich in our Store",
                "https://www.agent-native.com/apps/store/immich/",
              ],
              [
                "Immich on phone backup",
                "https://docs.immich.app/features/mobile-backup",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your Google Photos library with you?",
    body: "Yes, and it's the hardest day of the whole move. Google hands you your library as a set of zip files. The original date stays inside each photo, but **anything you added in Google Photos comes in separate files.** The files themselves can also get today's date when you download them, so don't rely on that to sort them.\n\n**Get it all out first.** Ask Google Takeout for the whole library, and check every zip before you delete anything. People with big libraries describe failed downloads and missing photos, so compare the totals.\n\n**Use an importer that reads Google's extra files.** Immich's own uploader doesn't. Its documentation recommends a community tool called immich-go. Check your albums afterwards.\n\n**Keep Google going for a month.** Let both apps back up your phone until you trust the new one. **Don't cancel the old plan on the day you switch.**\n\n**Leaving Immich takes planning too.** Your originals are already on your drive, but Immich gives the files random names unless you turn on its Storage Template, ideally before you upload. **Albums and people's names stay in Immich's database,** so another app won't see them.",
    evidence: {
      label: "Immich on importing with immich-go",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  credits: [
    {
      text: "Earth, birds and other photos in Immich: NASA",
      href: "https://images.nasa.gov/",
    },
    {
      text: "General Rafael Urdaneta Bridge: Wilfredo Rodríguez, CC0",
      href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
    },
    {
      text: "Map: © OpenStreetMap contributors",
      href: "https://www.openstreetmap.org/copyright",
    },
  ],
};
