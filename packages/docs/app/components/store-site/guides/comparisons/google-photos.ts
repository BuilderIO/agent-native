import {
  googlePhotosTrial,
  localPhotosTrial,
} from "../google-photos-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotos: GuideData = {
  slug: "google-photos",
  trial: googlePhotosTrial,
  additionalTrials: [{ ...localPhotosTrial, apart: true, graded: true }],
  grid: {
    apps: ["Google Photos", "Immich", "Ente Photos"],
    rows: [
      {
        id: "automatic-phone-backup",
        name: "Automatic phone backup",
        values: ["verified", "missing", "partial"],
        note: "Turn on backup in Google Photos or choose albums in Immich’s phone app. On an emulated Android 14 phone, new photos reached a standard Immich server even with the app closed. Your phone can’t reach the version Get installs. Ente Photos backs up selected phone albums in the background in original quality, but Ente says background sync is not currently consistent on iOS and some Android phones, and a large first iPhone backup may need the app kept open.",
        sources: [
          "https://support.google.com/photos/answer/6193313?hl=en",
          "https://github.com/immich-app/immich/blob/v4.0.1/mobile/lib/providers/backup/backup.provider.dart#L259-L301",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/backup-and-sync/index.md",
        ],
      },
      {
        id: "timeline",
        name: "Find photos by date",
        values: ["verified", "verified", "verified"],
        note: "Immich groups photos by month and day in date order, and its scrubber jumps to a month or year. In Google Photos, search for the date the picture was taken. A scan may have the date it was scanned instead. In Ente Photos, type a date, month or year in the search bar.",
        sources: [
          "https://support.google.com/photos/answer/6306652?co=GENIE.Platform%3DDesktop&hl=en",
          "https://github.com/immich-app/immich/blob/v3.4.3/web/src/lib/components/timeline/Scrubber.svelte#L336-L341",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/index.md",
        ],
      },
      {
        id: "search-by-what-s-in-the-photo",
        name: "Search by what’s in the photo",
        values: ["verified", "missing", "verified"],
        note: "Type “beach” or “red car” in Google Photos or in Ente Photos. The Agent-Native version of Immich has this turned off, so you need the full version. Typing works in Ente Photos Magic search in the phone and desktop apps, once you turn on its recognition features in Settings and let them finish going through your photos. It is not in the web app.",
        sources: [
          "https://support.google.com/photos/answer/15235862?hl=en",
          "https://github.com/BuilderIO/agent-native-desktop/blob/ad343464c579460e274c62ea9778f323d40d0807/apps/desktop/src/electron/ImmichRuntime.ts#L33-L34",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/magic-search.md",
        ],
      },
      {
        id: "group-photos-by-face",
        name: "Group photos by face",
        values: ["verified", "missing", "verified"],
        note: "Google doesn’t offer this in every region. The Agent-Native version of Immich has this turned off, so you need the full version. Ente Photos groups similar faces in its phone and desktop apps once you turn on its recognition features and let them finish going through your photos, then lets you name each person. It is not in the web app.",
        sources: [
          "https://support.google.com/photos/answer/6128838?hl=en",
          "https://github.com/BuilderIO/agent-native-desktop/blob/ad343464c579460e274c62ea9778f323d40d0807/apps/desktop/src/electron/ImmichRuntime.ts#L33-L34",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/face-recognition.md",
        ],
      },
      {
        id: "albums-that-several-people-add-to",
        name: "Albums that several people add to",
        values: ["verified", "missing", "verified"],
        note: "In the full version of Immich, people you invite as editors can add photos. You can also let guests upload through a link. The copy that Get installs doesn’t accept connections from other devices. Ente Photos lets collaborators add photos to a shared album, and a public link can allow adding photos too.",
        sources: [
          "https://support.google.com/photos/answer/6131416?hl=en",
          "https://github.com/immich-app/immich/blob/v4.0.1/server/src/utils/access.ts#L165-L281",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/sharing-and-collaboration/collaboration.md",
        ],
      },
      {
        id: "editing",
        name: "Editing",
        values: ["verified", "partial", "partial"],
        note: "Google has light, color and object-removal tools. Immich can crop, rotate and flip. Ente Photos crops, straightens, rotates, flips, filters, adjusts light and color and adds drawings, text or stickers, and saves the edit as a copy. It has no tool to blur part of a photo.",
        sources: [
          "https://blog.google/products-and-platforms/products/photos/google-photos-editing-features-availability/",
          "https://docs.immich.app/features/editing",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/faq/metadata-and-editing.md",
        ],
      },
      {
        id: "share-an-album-with-someone-who-has-no-account",
        name: "Share an album with someone who has no account",
        values: ["verified", "partial", "verified"],
        note: "Immich can protect a link with a password and an end date, but anyone opening the link must be able to reach your server. We haven’t tried this in the Agent-Native version of Immich. Ente Photos public links open in a browser without an Ente account, with an optional password and end date.",
        sources: [
          "https://support.google.com/photos/answer/6131416?hl=en",
          "https://docs.immich.app/features/sharing",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/sharing-and-collaboration/public-links.md",
        ],
      },
      {
        id: "memories-from-past-years",
        name: "Memories from past years",
        values: ["verified", "verified", "verified"],
        note: "Google Photos and Immich bring back photos from earlier years. Ente Photos shows collections from past years on the same date.",
        sources: [
          "https://blog.google/products-and-platforms/products/photos/relive-your-best-memories-new-features-google-photos/",
          "https://github.com/immich-app/immich/blob/v4.0.1/server/src/services/memory.service.ts",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/index.md",
        ],
      },
      {
        id: "map-of-where-photos-were-taken",
        name: "Map of where photos were taken",
        values: ["verified", "missing", "verified"],
        note: "Google’s map is in the phone app, not on the website. The Agent-Native version of Immich has its map turned off, so you need the full version. Ente Photos shows photos with location data on a map in its phone, desktop and web apps.",
        sources: [
          "https://support.google.com/photos/answer/6153599?hl=en&co=GENIE.Platform%3DAndroid",
          "https://github.com/BuilderIO/agent-native-desktop/blob/ad343464c579460e274c62ea9778f323d40d0807/apps/desktop/src/electron/ImmichRuntime.ts#L33-L34",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/map-and-location.md",
        ],
      },
      {
        id: "share-automatically-with-a-partner",
        name: "Share automatically with a partner",
        values: ["verified", "partial", "partial"],
        note: "Google lets you limit sharing to certain people, or to photos from a certain date on. Immich shares the whole library. We haven’t tried this in the Agent-Native version of Immich. Ente Photos can share your albums with a family plan member in its phone apps and share new albums automatically. We found no start-date choice for sharing.",
        sources: [
          "https://support.google.com/photos/answer/7378858?hl=en",
          "https://docs.immich.app/features/partner-sharing",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/sharing-and-collaboration/library-sharing.md",
        ],
      },
      {
        id: "question-in-own-words",
        name: "Ask a question in your own words",
        values: ["verified", "missing", "partial"],
        note: "Google’s Ask Photos answers full questions on phones, where it’s available. Immich needs a short description instead. Ente Photos can search by a description you type, such as a red car, in its phone and desktop apps once you turn on its on-device recognition. It does not answer questions the way Ask Photos does.",
        sources: [
          "https://support.google.com/photos/answer/15318661?hl=en&co=GENIE.Platform%3DAndroid",
          "https://docs.immich.app/features/searching",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/search-and-discovery/magic-search.md",
        ],
      },
      {
        id: "locked-folder",
        name: "Locked folder",
        values: ["verified", "verified", "verified"],
        note: "Google opens it with your phone’s lock or your password. Immich uses a PIN. Ente Photos hides photos and albums behind a face or fingerprint check or a passcode on mobile, or your Ente password on the web.",
        sources: [
          "https://support.google.com/photos/answer/10694388?hl=en",
          "https://docs.immich.app/features/locked-folder",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/albums-and-organization/hide.md",
        ],
      },
      {
        id: "photos-stay-on-your-own-drive",
        name: "Photos stay on your own drive",
        values: ["missing", "verified", "partial"],
        note: "Immich keeps your originals unchanged, but gives the files random names unless you turn on its Storage Template. Ente Photos keeps originals on your own server only if you self-host.",
        sources: [
          "https://support.google.com/photos/answer/6193313?hl=en",
          "https://docs.immich.app/FAQ",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/self-hosting/index.md",
        ],
      },
      {
        id: "no-monthly-storage-limit",
        name: "No monthly storage limit",
        values: ["missing", "verified", "partial"],
        note: "With Immich, the limit is the size of your drive. Self-hosted Ente Photos has no subscription limit beyond your own drive. Hosted plans are sold in fixed sizes.",
        sources: [
          "https://one.google.com/about/plans",
          "https://docs.immich.app/administration/user-management",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/self-hosting/index.md",
        ],
      },
      {
        id: "easy-to-take-everything-with-you",
        name: "Easy to take everything with you",
        values: ["partial", "partial", "partial"],
        note: "Google sends zip files, with extras such as comments in separate files. Immich’s originals are already on your drive, but albums and people’s names stay in its database. Ente Photos exports whole albums as folders from its desktop app, with photo details in separate files. The web app cannot export.",
        sources: [
          "https://support.google.com/accounts/answer/3024190?hl=en",
          "https://docs.immich.app/administration/backup-and-restore",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/backup-and-sync/export.md",
        ],
      },
      {
        id: "works-without-looking-after-a-server",
        name: "Works without looking after a server",
        values: ["verified", "missing", "verified"],
        note: "With Immich, you or someone you trust installs updates and makes backups. Ente Photos also runs as a hosted service with 10 GB free, so you can skip looking after a server. Self-hosting is the other choice.",
        sources: [
          "https://support.google.com/photos/answer/6193313?hl=en",
          "https://docs.immich.app/install/requirements",
          "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**Searching by face or subject depends on the app you install.** The version of Immich here disables face search and searches like “red car”.\n\nEnte Photos offers both in its phone and desktop apps once you enable recognition. Google Photos doesn’t offer face grouping in every region.",
  feedback: [
    {
      name: "Google Photos",
      love: "**Finding old photos and sharing with family.** One parent’s album adds pictures of their daughter automatically.",
      miss: "**A clean way out.** Large libraries leave as piles of zip files, sometimes with photos missing.",
      quotes: [
        {
          text: "I have a Google Photos album (shared with a few close family members) that automatically adds photos of my daughter and syncs them with the Aura frames her grandparents have.",
          emphasis: "automatically adds photos of my daughter",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38931775",
        },
        {
          text: "I’ve been syncing my photos to both Apple Photos and Google Photos for years. Google has better search but each has its strengths.",
          emphasis: "Google has better search",
          source: "Mac Power Users, 2023",
          href: "https://talk.macpowerusers.com/t/macos-photo-library-software/34963/2",
        },
        {
          text: "I've been trying to get my photos off Google Photos to backup elsewhere, but takeout misses something like 20%-30% of them.",
          emphasis: "takeout misses something like 20%-30% of them",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46860470",
        },
      ],
    },
    {
      name: "Immich",
      love: "**Owning their files without losing the comforts of Google Photos.** One user says the phone apps have improved.",
      miss: "**Sharing with friends took some know-how for one person.** Several found updates tricky, and some were wary of upgrading again.",
      quotes: [
        {
          text: "I still keep the Google Photos app around for it's editing features but other than that, the Immich app does everything I need.",
          emphasis: "the Immich app does everything I need",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50959244",
        },
        {
          text: "Immich native app is syncing my pictures without a hitch.",
          emphasis: "syncing my pictures without a hitch",
          source: "Level1Techs, 2025",
          href: "https://forum.level1techs.com/t/biting-more-than-a-regular-eel-can-chew-a-blog/223379/77",
        },
        {
          text: "sharing is one of the big problems with Immich.",
          emphasis: "sharing is one of the big problems",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49538919",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Immich really free?",
      "**Yes, every feature works without paying.** You supply the computer, the drives and the electricity.",
      "What Immich costs",
      "https://immich.app/",
    ],
    [
      "Can I use Immich on my iPhone and my partner's Android?",
      "**Yes, with the full version on a server both phones can reach.** The version Get installs accepts connections only from the same computer.",
      "Immich’s phone backup code",
      "https://github.com/immich-app/immich/blob/v4.0.1/mobile/lib/providers/backup/backup.provider.dart#L259-L301",
    ],
    [
      "What happens if my Immich computer dies?",
      "**You lose anything that exists only there.** Keep one copy on another drive and one away from home, and back up Immich's database along with the photos.",
      "Backing up Immich",
      "https://docs.immich.app/administration/backup-and-restore",
    ],
    [
      "Does Immich work when I'm out of the house?",
      "**Yes, once you set up remote access such as Tailscale.** If your server is only on your home network, new photos wait until you reconnect.",
      "Reaching Immich away from home",
      "https://docs.immich.app/guides/remote-access",
    ],
    [
      "Can I run Immich on my Mac?",
      "**You can try it, though Immich recommends Linux** and offers limited help with Macs. Your server needs to stay running when someone wants to reach it.",
      "Immich's requirements",
      "https://docs.immich.app/install/requirements",
    ],
    [
      "Do I need my own server for Ente Photos?",
      "**No, Ente runs a hosted service with 10 GB free** and paid plans above that. You can also run the same server yourself for free.",
      "Ente Photos storage plans",
      "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/faq/storage-and-plans.md",
    ],
    [
      "Will Ente Photos back up a new phone for me?",
      "**Yes, though background sync can be inconsistent on iOS and some Android phones.** Ente says a large first iPhone backup may need the app kept open in Backup mode.",
      "Ente Photos on backup",
      "https://github.com/ente/ente/blob/b3d918e84e2dce4bfe25fff319807313a273a2d1/docs/docs/photos/features/backup-and-sync/index.md",
    ],
  ],
  takeaway:
    "**Keep Google Photos for automatic family backups** if you’re happy paying for storage and want someone else to keep things running.\n\n**Choose Ente Photos for encrypted backups without managing a server.** Its hosted plan starts with 10 GB free, and you can move to your own server later.\n\n**Choose Immich to store a large library on your own drives.** Plan for a second copy somewhere else from day one.\n\nBoth full apps offer familiar timelines, albums and face groups. Run your pick alongside Google Photos for a few months before deciding.",
  method:
    "We compared Immich and Ente Photos with Google Photos using the makers’ guides, public code and plan details. Ente Photos is not offered in Agent-Native, so its full hosted and self-hosted versions count in full where they do the job. Immich is graded on the version you install here, which accepts connections only from the same computer. Phone backup and shared albums earned no points. We checked the local server settings without inviting anyone. On an emulated Android 14 phone, the Immich app backed up new photos to a standard Immich server even with the app closed. We didn’t try a physical phone, an iPhone, a screen-off backup or a backup after restarting the phone.\n\nWe imported a simulated Google Takeout folder with immich-go into Immich 4.0.1. The browser’s full download returned 20 of 21 distinct originals byte for byte. The edited copy was stacked with its original. Only the original came back in that download, but the album download included both. We didn’t try separating the stack. The source photos had no embedded dates or locations. Ente Photos desktop 2.0.1 on a local server restored all four albums from a ZIP or folder with Separate albums selected. Its export preserved all 22 files byte for byte, including a duplicate, with album folders and JSON sidecars.\n\nThe Google Photos pictures are Google’s own, from its Google Photos page. We cropped the main one. We took both pictures of Ente Photos on December 24, 2026, in its web app, connected to a copy of Ente’s server that we ran ourselves. The photos in them have open licenses.\n\nFor features, a full yes counts as one, partly as half and no as nothing. Google Photos scores 13.5 of 16. Immich scores 7 of 16. Ente Photos scores 12.5 of 16.\n\nEach app’s user feedback sources are listed with its reports. A product needs at least 3 reports to get a grade. We don't turn public bug lists into scores, because people go there to report problems.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Photos.\n\nGoogle Photos is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.\n\nFor the feature list on this page, we confirmed 13 of 16 features in full for Google Photos, five in full and four in part for Immich, and nine in full and seven in part for Ente Photos.",
};
