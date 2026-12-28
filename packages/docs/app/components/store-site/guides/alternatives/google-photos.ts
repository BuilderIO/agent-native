import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotosAlternatives: AlternativesGuide = {
  slug: "google-photos",
  lead: "**Who will keep your photos backed up?** Running your own library gives you control and makes you responsible for a second copy.",
  quickTake:
    "Choose **Google Photos** for automatic family backups.\nPick **Ente Photos** for encrypted hosted storage.\nFor face search on your own hardware, use the full **Immich** server. The Get edition omits it.",
  overview:
    "Ente hosts up to 10 GB for free. Immich’s full version needs someone to run the server and keep a second copy of the library.",
  original: {
    intro:
      "Google's photo library for your phone and the web, with **search that can find a picture from a half-remembered detail**.",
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
        "Once you turn on backup, Google Photos uploads new pictures automatically. **Search lets you find them without sorting a single album.**",
      good: [
        "**Search by place, subject or person.** Type “beach” to find a trip, or name a face where face groups are available.",
        "**Old moments come back on their own.** Open the app and it may show you what you were doing this same week years ago.",
        "**Family sharing can run itself.** One parent shares an album that adds pictures of their daughter automatically and sends them to her grandparents’ picture frames.",
      ],
      bad: [
        "**Running out of space can stop your email.** Fill the free 15 GB shared with Gmail and Drive and photo backups stop, and Gmail can too.",
        "**Leaving is harder than arriving.** Google Takeout can split your library across several downloads and put comments in separate files, and one person found photos missing.",
        "**Your library hangs on one account.** If you lose access to your Google account, you’ll want a copy of your photos you can open without signing in.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I’ve been syncing my photos to both Apple Photos and Google Photos for years. Google has better search but each has its strengths.",
          emphasis: "Google has better search",
          source: "Mac Power Users, 2023",
          url: "https://talk.macpowerusers.com/t/macos-photo-library-software/34963/2",
        },
        {
          kind: "good",
          text: "…on google photos I can scroll back all the way to 2007 when my digital photo collection started (I uploaded everything I had manually), and it's as if all those photos are local on my device.",
          emphasis: "as if all those photos are local on my device",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47224765",
        },
        {
          kind: "good",
          text: "I have a Google Photos album (shared with a few close family members) that automatically adds photos of my daughter and syncs them with the Aura frames her grandparents have. We've had this setup for the last two years and it works really well.",
          emphasis: "it works really well",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=38931775",
        },
        {
          kind: "bad",
          text: "I've been trying to get my photos off Google Photos to backup elsewhere, but takeout misses something like 20%-30% of them.",
          emphasis: "takeout misses something like 20%-30% of them",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46860470",
        },
        {
          kind: "bad",
          text: "I hate how Google Photos seems to no longer have the ability to auto sync to your computer.",
          emphasis: "no longer have the ability to auto sync",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35181633",
        },
      ],
      link: ["Visit Google Photos", "https://www.google.com/photos/about/"],
      questions: [
        {
          q: "If I delete a photo from my phone, is it still in Google Photos?",
          a: "**Use “Free up space on this device” after checking backup finished.** Deleting a picture inside Google Photos can remove it from both your phone and your account.",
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
          a: "**New photos stop backing up once you pass 15 GB.** After two years over the limit, Google may remove existing files and says it will give at least three months’ warning.",
          sources: [
            [
              "Google on storage",
              "https://support.google.com/googleone/answer/9312312?hl=en",
            ],
          ],
        },
        {
          q: "Can I download everything from Google Photos at once?",
          a: "**Use Google Takeout and check the totals afterward.** One person got everything back, while another reported missing pictures.",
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
        "**An encrypted photo library with phone backup**, face groups and shared albums, hosted by Ente or run on your own server.",
      slides: [
        {
          src: "/store-preview/guides/google-photos/timeline-ente.webp",
          width: 1440,
          height: 900,
          alt: "The photo library in Ente Photos in a web browser, with 18 photos of animals, landscapes, plants and nebulas sorted by date",
          credit: [works.owl, works.omegaNebula, works.bugNebula],
        },
        {
          src: "/store-preview/guides/google-photos/album-ente.webp",
          width: 1920,
          height: 1200,
          alt: "An open album in Ente Photos in a web browser, with five photos of a fox, an owl, an old bus and two nebulas",
          credit: [works.owl, works.omegaNebula, works.bugNebula],
        },
      ],
      review: {
        intro:
          "Ente Photos comes closest to Google Photos’ hands-off feel, because **Ente can host your library for you and keep it encrypted.**",
        good: [
          "**Choose which albums to back up.** Ente uploads the originals in the background, but uploads can be inconsistent on iPhones and some Android phones.",
          "**Find a picture by person, object, scene or color.** Enable face groups and Magic search in the phone or desktop app first.",
          "**Family can add to an album.** People with Ente accounts can contribute their own photos to a shared album as collaborators, and anyone else can view it from a link.",
        ],
        bad: [
          "**The free plan holds 10 GB.** Beyond that, pay for storage or supply your own server and drive.",
          "**The web app does less.** Face groups and Magic search run in the phone and desktop apps, not on the hosted web app.",
          "**Basic edits save as a copy.** You can crop, straighten, adjust light and color and add drawings, text or stickers, but you can’t blur just one area.",
        ],
        questions: [
          {
            q: "Can I share a photo with someone who has no Ente account?",
            a: "**Yes, anyone with a link can view it in a browser without signing in.** You can add a password and an expiration date.",
            sources: [
              [
                "Ente Photos on public links",
                "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/sharing-and-collaboration/public-links.md",
              ],
            ],
          },
          {
            q: "Can I search Ente by description in a web browser?",
            a: "**No.** Magic search and face groups run in the phone and desktop apps, not on the hosted web app, once you enable them in settings and let indexing finish.",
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
            a: "**Magic search and face recognition run locally on your device.** Ente says your photos and search terms never leave the device unencrypted.",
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
            a: "**Use Ente’s desktop app or website**, because the phone apps can’t import Takeout. Unzip all parts into one folder with subfolders intact so each photo stays beside its detail file.",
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
        "The full version from immich.app offers **phone backup, face search and shared albums on your own server**. The Agent-Native edition works on one Intel or AMD Linux computer with Docker and has no face groups, map or search by description. Finding a photo by hand means browsing: open the Landscapes album, open a photo, step through the album, then return to the grid.",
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
          "Immich gives you Google Photos’ comforts on a drive you control, but **you become the person who keeps the server running.**",
        good: [
          "**On your own server, you can search by face or subject.** You can also browse a map of your pictures. One user still keeps Google Photos for editing.",
          "**There’s no monthly storage fee for your own drives.** Budget for a computer, electricity and a second copy of the library.",
          "**Friends can add photos to your server without joining.** Turn on guest uploads for an album link.",
        ],
        bad: [
          "**You handle updates, which several users found tricky.** Immich recommends Linux and asks you to read the release notes before updating.",
          "**A failed drive can take your library with it.** Unlike Google Photos, nobody keeps a second copy for you, and Immich recommends backing up the database as well as the photos.",
          "**Sharing outside your home takes setup.** Anyone opening your link needs a way to reach your server, even if they don’t have an Immich account.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The peace of mind of backing up to my NAS and not having to juggle my 15GB of free storage (or pay Google for more) is amazing.",
            emphasis: "peace of mind of backing up",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50959244",
          },
          {
            kind: "good",
            text: "One of the coolest things I've discovered with Immich is you can share an album link with a group of friends and they can all upload and download photos to/from that album without creating an account.",
            emphasis: "One of the coolest things",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49539188",
          },
          {
            kind: "good",
            text: "Immich native app is syncing my pictures without a hitch.",
            emphasis: "syncing my pictures without a hitch",
            source: "Level1Techs, 2025",
            url: "https://forum.level1techs.com/t/biting-more-than-a-regular-eel-can-chew-a-blog/223379/77",
          },
          {
            kind: "bad",
            text: "Yeah, sharing is one of the big problems with Immich.",
            emphasis: "sharing is one of the big problems",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49538919",
          },
          {
            kind: "bad",
            text: "Synology Photos completed the initial sync in a few hours, while Immich took several days.",
            emphasis: "Immich took several days",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46170594",
          },
        ],
        questions: [
          {
            q: "Can I move my Google Photos library into Immich?",
            a: "**Use immich-go for Google Takeout downloads.** It runs from the command line and reads the extra detail files Google puts beside the photos.",
            sources: [["immich-go", "https://github.com/simulot/immich-go"]],
          },
          {
            q: "Do I need an expensive computer for Immich?",
            a: "**Immich recommends 8 GB of memory and asks for at least 6 GB**, though 4 GB can work if you turn off features like face recognition. Allow room for a backup too.",
            sources: [
              [
                "Immich’s requirements",
                "https://docs.immich.app/install/requirements",
              ],
            ],
          },
          {
            q: "Does the Agent-Native version of Immich back up my phone?",
            a: "**No. Your phone can’t reach the version Get installs.** Use the full Immich server for phone backup. On an emulated Android 14 phone, new photos backed up even with the app closed.",
            sources: [
              [
                "Network settings for the bundled server",
                "https://github.com/BuilderIO/agent-native-desktop/blob/6a3da671917451a01d24a8990c904030bb3c219a/apps/desktop/src/electron/ImmichRuntime.ts#L19-L96",
              ],
              [
                "Immich’s phone backup code",
                "https://github.com/immich-app/immich/blob/v4.0.1/mobile/lib/providers/backup/backup.provider.dart#L259-L301",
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
        "**Keep the Google copy until dates, captions and albums check out** in the new library.",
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
            "Use immich-go and **back up the database with the photos**. If a picture and its edit are stacked, check both copies. Our album download included both, but the full browser download included only the original.",
          ],
        },
        {
          app: "Ente Photos",
          cells: [
            { status: "verified", text: "Desktop or website import" },
            "Desktop exports albums as folders",
            "In Ente’s desktop app, choose **Separate albums**. All four sample albums came through from a ZIP or folder. Keep each photo beside its detail file. The website can’t export albums.",
          ],
        },
      ],
      caption:
        "We used a simulated Takeout library, not an export from a Google account.",
    },
    body: "**Ente is the easier move**, since its desktop app or website imports a Takeout download itself. Immich needs a separate command-line tool, which suits people already comfortable running a server.",
    evidence: {
      label: "Immich on importing with immich-go",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  credits: [
    {
      text: "Immich photos: Library of Congress",
      href: "/store-preview/apps/immich-photo-credits.txt",
    },
  ],
};
