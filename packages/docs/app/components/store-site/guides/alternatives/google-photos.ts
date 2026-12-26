import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotosAlternatives: AlternativesGuide = {
  slug: "google-photos",
  lead: "Google Photos can find an old picture of a friend even if you never sorted your albums. **Ente Photos** and **Immich** can do that too. Ente encrypts your library and can store it for you. Immich keeps everything on a server you look after.",
  heroNote:
    "This guide covers the full version from immich.app. The Agent-Native version runs on one Intel or AMD Linux computer with Docker. Photo search by description, face groups and the map are turned off. It isn’t set up for other devices to connect. We haven’t tried phone backup or shared albums in the Agent-Native version.",
  overview:
    "Google Photos puts memories above your recent pictures on your phone. **Ente gives you 10 GB free on its service, or you can run your own server.** Immich always needs your own server, and its guides explain how to find photos there by face or subject.",
  original: {
    intro:
      "Google's photo library for your phone and the web, with search that can find a picture from a half-remembered detail.",
    slides: [
      {
        src: "/store-preview/guides/google-photos/home-google-photos.webp",
        alt: "The Google Photos home screen on a phone, with memories above recent photos",
        source: "https://www.google.com/photos/about/",
        width: 1800,
        height: 993,
      },
      {
        src: "/store-preview/guides/google-photos/documents-google-photos.webp",
        alt: "The Documents page in Google Photos, with groups for receipts, notes and recipes",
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
          a: "Yes. Select Google Photos in Google Takeout. One person got their whole library back and another reported missing pictures. Check every download before deleting anything.",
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
    ente: {
      intro:
        "An encrypted photo library with phone backup, face groups and shared albums, hosted by Ente or run on your own server.",
      slides: [
        {
          src: "/store-preview/guides/google-photos/timeline-ente.webp",
          width: 1440,
          height: 900,
          alt: "The photo library in Ente Photos in a web browser, with 18 photos of animals, landscapes, plants and nebulas sorted by date",
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Bug Nebula: ESA/NASA and Albert Zijlstra, CC BY 4.0. Omega Nebula: ESA, NASA and J. Hester (Arizona State University), CC BY 4.0. All other photos: CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
          },
        },
        {
          src: "/store-preview/guides/google-photos/album-ente.webp",
          width: 1920,
          height: 1200,
          alt: "An open album in Ente Photos in a web browser, with five photos of a fox, an owl, an old bus and two nebulas",
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Bug Nebula: ESA/NASA and Albert Zijlstra, CC BY 4.0. Omega Nebula: ESA, NASA and J. Hester (Arizona State University), CC BY 4.0. Other photos: CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
          },
        },
      ],
      review: {
        intro:
          "Ente Photos asks your phone to send selected albums to your library in the background, in original quality. **You can start on Ente’s hosted service with 10 GB free, or run the same server on your own computer.** The app and server code are open source under a license called AGPL, which lets anyone use and change them.",
        good: [
          "**Day to day, your phone backs up on its own.** Ente’s guides say new photos in the albums you choose are uploaded automatically in the background, in original quality. On iPhone, background sync is not yet consistent, and a large first backup may need the app kept open.",
          "**Finding photos stays familiar.** Magic search looks for objects, scenes and colors from a description you type, and similar faces are grouped so you can name people. Both start with a setting you turn on in the phone or desktop app.",
          "**Sharing works with or without an account.** Anyone can open a public album link in a browser, and people with Ente accounts can add their own photos to a shared album as collaborators.",
        ],
        bad: [
          "**Hosted space fills up.** The free plan holds 10 GB in total. A bigger library needs a paid plan, or your own server and drive.",
          "**Some help is missing on the web.** Face groups and Magic search run in the phone and desktop apps, not on the hosted web app.",
          "**Editing stays basic.** You can crop, straighten, rotate, flip and filter a photo, adjust its light and color, and add drawings, text or stickers. The edit is saved as a copy. There is no tool to blur just part of a photo.",
        ],
        questions: [
          {
            q: "Can I share a photo with someone who has no Ente account?",
            a: "Yes. Ente lets you share photos by a link that anyone can open in a browser, with no app and no account. You can also add a password to the link and set an end date, after which the link stops working.",
            sources: [
              [
                "Ente Photos on public links",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/sharing-and-collaboration/public-links.md",
              ],
            ],
          },
          {
            q: "Can I search Ente by description in a web browser?",
            a: "No. Magic search by description and face groups run in the phone and desktop apps, not in the hosted web app. Both are off until you turn them on in the app’s settings and let them finish going through your photos on the device.",
            sources: [
              [
                "Ente Photos on Magic search",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/magic-search.md",
              ],
              [
                "Ente Photos on face recognition",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/face-recognition.md",
              ],
            ],
          },
          {
            q: "Who sees what I search for, or my face groups?",
            a: "Magic search and face recognition run on your device after you turn on the recognition features in the phone or desktop app and let them finish going through your photos on the device. They are not in the web app. Ente’s guides say your photos and search words never leave your device in unencrypted form.",
            sources: [
              [
                "Ente Photos on Magic search",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/magic-search.md",
              ],
              [
                "Ente Photos on face recognition",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/face-recognition.md",
              ],
            ],
          },
          {
            q: "Can I move my Google Photos library into Ente Photos?",
            a: "Yes, in Ente’s desktop app or on its website, but not in its phone apps. Unzip every part of your Google Takeout download into one folder and keep the subfolders as they are. Ente needs each photo beside the detail file Google made for it. Keep your Google copy until you have checked dates and albums in Ente.",
            sources: [
              [
                "Ente Photos on Google Takeout metadata",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/faq/metadata-and-editing.md",
              ],
            ],
          },
        ],
      },
    },
    immich: {
      intro:
        "A free photo library you run on your own server, with phone apps, face search and shared albums.",
      slides: [
        {
          src: "/store-preview/apps/immich.webp?v=fa76fa589052",
          width: 2880,
          height: 1800,
          alt: "Immich with landscape photos grouped by day, and albums, favorites and the archive in the sidebar",
        },
        {
          src: "/store-preview/apps/immich-2.webp?v=4cdb1fadf4fc",
          width: 2880,
          height: 1800,
          alt: "A Travel highlights album in Immich with lighthouse and desert photos grouped by day",
        },
        {
          src: "/store-preview/apps/immich-3.webp?v=ceb7399d2be9",
          width: 2880,
          height: 1800,
          alt: "A lighthouse on a wooded headland open in Immich’s photo viewer",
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
            q: "Does the Agent-Native version of Immich back up my phone?",
            a: "We haven’t tried phone backup in the Agent-Native version. It runs on one computer and isn’t set up to accept connections from your phone.",
            sources: [
              [
                "Immich in Apps & Mods",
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
  outside: [
    {
      id: "ente",
      name: "Ente Photos",
      icon: "ente.png",
      href: "https://ente.com",
      action: "Visit Ente Photos",
    },
  ],
  compatibility: {
    heading: "Can you bring your Google Photos library with you?",
    table: {
      takeaway:
        "Keep the Google copy until dates, captions and albums check out in the new library.",
      columns: [
        "Google Takeout library",
        "Albums and details",
        "What to expect",
      ],
      rows: [
        {
          app: "Immich",
          cells: [
            { status: "partial", text: "Via immich-go" },
            "Albums live in its database",
            "immich-go is a separate community tool that reads the detail files beside your photos. Back up the database with the photos.",
          ],
        },
        {
          app: "Ente Photos",
          cells: [
            { status: "verified", text: "Desktop or website import" },
            "Desktop exports albums as folders",
            "Each photo needs the detail file Google made for it beside it. The web app can’t export albums.",
          ],
        },
      ],
      caption:
        "Outcomes follow each maker's import guidance. We did not run a full Takeout import in either app for this guide.",
    },
    body: "**Keep the whole download together.** Google Takeout can put details like comments in separate files beside your pictures.\n\n**Check more than the photo count.** Find a few pictures with captions, dates you changed and albums you share in the new library.",
    evidence: {
      label: "Immich on importing with immich-go",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  credits: [
    {
      text: "Immich pictures: These show the full Immich 4.0.1 server, which we set up for testing with a sample library. The dates beside the photos (“Sun, Sep 20”, “Sun, Sep 6”) and the end of the album’s date range (“Sep 20, 2026”) are made up. “Not backed up” and the storage numbers are what Immich shows for this test server.",
    },
    {
      text: "Immich pictures: Full photo list",
      href: "/store-preview/apps/immich-photo-credits.txt",
    },
  ],
};
