import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotosAlternatives: AlternativesGuide = {
  slug: "google-photos",
  lead: "Google Photos can find an old picture of a friend even if you never sorted your albums. Immich offers face search and phone backup too, but **you decide where the originals live and you look after the server.**",
  heroNote:
    "This guide covers the full version from immich.app. The Store edition runs on one Intel or AMD Linux computer with Docker. Photo search by description, face groups and the map are turned off. It isn’t set up for other devices to connect. We haven’t tried phone backup or shared albums in the Store edition.",
  overview:
    "Google Photos puts memories above your recent pictures on your phone. Open a photo in Immich’s web app and **you can see its date, camera and location together** if the photo includes those details.",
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
          "Google Photos groups **screenshots, receipts and recipes** under Documents. This is Google's own picture.",
        source: "https://www.google.com/photos/about/",
        width: 1168,
        height: 1000,
      },
    ],
    review: {
      intro:
        "Google Photos puts your newest pictures first. Once you turn on backup, your phone sends new photos to your account automatically. **You can search by place or subject without sorting them into albums first.**",
      good: [
        "**Find a photo you barely remember.** Search for a place or a subject like “beach”. Where face groups are available, you can also put a name to a face and search for that.",
        "**Old holidays come back on their own.** Open the app and it may show you what you were doing this same week years ago.",
        "**An album can update itself.** One parent shares an album that adds pictures of their daughter automatically and sends them to her grandparents’ picture frames.",
      ],
      bad: [
        "**A full account can stop your email.** Photos share 15 free gigabytes with Gmail and Drive. Fill it and backups stop, and Gmail can too.",
        "**Getting everything out takes care.** Google Takeout can split your library across several downloads and put comments in separate files. Check the photos and their details before you delete the originals.",
        "**Keep a second copy.** If you lose access to your Google account, you’ll want a copy of your photos you can open without signing in.",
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
          a: "To clear space on your phone and keep the pictures in your account, Google recommends “Free up space on this device”. Check that backup has finished first. Deleting a picture in the Google Photos app can remove it from both places.",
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
          a: "Yes. Select Google Photos in Google Takeout. One reader got their whole library back and another reported missing pictures. Check every download before deleting anything.",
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
        "A free photo library you run on your own server, with phone apps, face search and shared albums.",
      slides: [
        {
          src: "/store-preview/guides/google-photos/photo-immich.webp",
          alt: "A bridge photo open in Immich, with its date, camera and a small map on the right",
          caption:
            "Immich shows **the date, camera and location** beside this bridge photo.",
          credit: {
            text: "Photo: Wilfredo Rodríguez, CC0. Map: OpenStreetMap",
            href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
          },
        },
        {
          src: "/store-preview/guides/google-photos/edit-immich.webp",
          alt: "Immich's photo editor with buttons to rotate and flip, and a list of crop shapes",
          caption:
            "Immich’s web editor puts **crop, rotate and flip** beside the picture.",
          credit: {
            text: "Photo: Wilfredo Rodríguez, CC0",
            href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
          },
        },
      ],
      review: {
        intro:
          "The full version of Immich keeps your originals on a drive you control. **You also look after the server.** That matters when you want your phone to back up on holiday or a friend to open an album from home.",
        good: [
          "**Keep familiar ways to find photos.** Immich’s guides describe searching by face or subject and browsing a map. One user keeps Google Photos around just for editing.",
          "**Add storage on your own terms.** Immich charges no subscription for space on your own drive. Budget for a second copy, too.",
          "**Friends can add their photos without joining.** Immich’s sharing guide says you can turn on guest uploads for an album link. Leave them off if you only want people to look.",
        ],
        bad: [
          "**You look after the software.** Immich recommends Linux. You’ll need to install updates and check the release notes before you do.",
          "**One drive can fail.** Immich recommends backing up both the photos and the database. Keep a copy away from home.",
          "**Sharing can take extra setup.** Anyone opening your link needs a way to reach your server, even if they don’t have an Immich account.",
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
            a: "Immich recommends a separate tool called immich-go for Google Takeout downloads. It runs from the command line and can read the extra files Google puts beside the photos. Keep your Google copy until you’ve checked your dates, captions and albums.",
            sources: [["immich-go", "https://github.com/simulot/immich-go"]],
          },
          {
            q: "Do I need an expensive computer for Immich?",
            a: "Immich’s makers recommend 8 GB of memory. They ask for at least 6 GB, though 4 GB can work with features like face recognition turned off. Allow space for a backup, too.",
            sources: [
              [
                "Immich’s requirements",
                "https://docs.immich.app/install/requirements",
              ],
            ],
          },
          {
            q: "Does the Immich in your Store back up my phone?",
            a: "We haven’t tried phone backup in the Store edition. It runs on one computer and isn’t set up to accept connections from your phone.",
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
    body: "Google Takeout can put details like comments in separate files beside your pictures. **Keep the whole download together.** Immich’s guides recommend a community tool called immich-go that can read those extra files.\n\n**Check more than the photo count.** Pick a few pictures with captions, dates you changed and albums you share. Find them in Immich and check the details before deleting anything in Google Photos.\n\n**Keep a backup of Immich’s database, too.** Your original photos live on your drive, but the albums and names you give people in Immich live in the database.",
    evidence: {
      label: "Immich on importing with immich-go",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  credits: [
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
