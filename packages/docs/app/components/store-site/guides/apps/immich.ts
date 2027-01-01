import { immichShareAlbum } from "../clips";
import { googlePhotosPerformance } from "../google-photos-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const immich: AppGuide = {
  id: "immich",
  name: "Immich",
  path: "/apps/reviews/immich/",
  title: "Immich review: Can it replace Google Photos in 2027?",
  intro:
    "You can move your family’s photos to a server you own. If the drive fails, can you get back **your albums and the people you’ve named** too?",
  description:
    "The full version of Immich backs up phone photos to a server you run and lets you find them by face or description.",
  edition: "Reviewed December 2026 · Self-hosted Immich",
  choice:
    "A free, open-source Google Photos alternative that runs on your own computer",
  reason:
    "The full version puts your originals on a drive you own. You can give each family member a separate library on the same server.",
  verdict: {
    intro:
      "Choose **Immich** if you’re ready to run a server and back up the photos and database. For phone backups and face search, install the full server from Immich’s website.",
    good: [
      "**You can find a photo without remembering the date.** On your own server, name a face or search for a scene.",
      "**Add storage without a subscription.** You still pay for the computer, drives and electricity.",
      "You can give each family member **a separate library** on the same server. If you turn on partner sharing, your partner sees your whole library. Google Photos lets you limit sharing by date or person.",
    ],
    bad: [
      "**You look after updates.** One user could see their photos again only after restoring a database backup and going back to an older version of Immich.",
      "**Back up the database along with the files.** It holds your albums and people’s names.",
      "**Editing is limited to cropping, rotating and flipping in the web editor.** Google Photos also adjusts light and color.",
    ],
  },
  window: {
    src: "/store-preview/apps/immich.webp?v=fa76fa589052",
    width: 2880,
    height: 1800,
    alt: "Immich with landscape photos grouped by day, and albums, favorites and the archive in the sidebar",
  },
  slides: [
    {
      src: "/store-preview/apps/immich.webp?v=fa76fa589052",
      width: 2880,
      height: 1800,
      alt: "Immich with landscape photos grouped by day, and albums, favorites and the archive in the sidebar",
    },
    {
      src: "/store-preview/apps/immich-3.webp?v=ceb7399d2be9",
      width: 2880,
      height: 1800,
      alt: "A lighthouse on a wooded headland open in Immich’s photo viewer",
    },
  ],
  headline: "What do you need to run Immich?",
  body: "**The timeline and albums look familiar, but you run the server yourself.** The Agent-Native version keeps things simpler by limiting you to copies on one Linux computer.",
  result:
    "Immich lets you store originals on your own drives. Google gives you 15 GB free, shared with Gmail and Drive.",
  snag: "With Immich, you look after the server, the updates and a second copy of everything.",
  comparison: "Features",
  tradeoff:
    "**Google Photos gives you more editing tools**, including object removal, and lets you ask questions about pictures on supported phones. With your own Immich server, you get phone backups, search by description, face groups and shared albums.",
  performance: googlePhotosPerformance.summary,
  compatibility: {
    heading: "Can you move your Google Photos library to Immich?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Keep your Google library** until you’ve checked the photos, albums and captions in Immich. We tried a simulated Takeout folder, so we can’t say how a real export will transfer.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Google Photos library (Takeout)",
          cells: [
            {
              status: "verified",
              text: "immich-go imports Takeout",
              source:
                "https://github.com/simulot/immich-go/blob/main/docs/commands/upload.md",
            },
            "Keep the extra files beside your photos because Google Takeout can put comments there. The separate importer immich-go reads those files.",
          ],
        },
        {
          app: "Albums and people's names",
          cells: [
            {
              status: "verified",
              text: "immich-go lists both",
              source:
                "https://github.com/simulot/immich-go/blob/main/docs/commands/upload.md",
            },
            "The importer lists support for both. We didn’t check people’s names. Albums and names you make in Immich live in its database, so **back that up along with the photos**.",
          ],
        },
      ],
    },
    body: "**Check for missing edits** before relying on a library download. In our simulated import, immich-go grouped an edited photo with its original in a stack. The browser’s full-library download included only the original from that pair. Downloading the album gave us both.",
    evidence: {
      label: "Immich's advice on Google exports",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  takeaway:
    "**Choose Immich if you can host and back up your library.** For phone backups and face search, run the full server.\n\nThe version here lets you browse on one Linux computer. Keep Google Photos if you’d rather leave server maintenance to someone else, or run both for a few months before deciding.",
  feedback:
    "This review draws on Immich’s guides, release notes and user reports. The phone, face and shared album pictures come from Immich. We took the timeline, album and lighthouse pictures on our own test server.",
  method: [
    [
      "For the file grade, we imported 13 public CC0 JPEGs from Wikimedia Commons and PIXLS.US through the Immich 4.0.1 web app on our server. Our first attempt stopped while reading the album, and we couldn’t tell why. In a fresh library, we used the local API to find the photos by metadata and download each original. 13 of 13 matched byte for byte, in dimensions and in every pixel at full size. This grade covers opening photos only. It excludes Takeout, album transfers and sending edits back to Google Photos.\n\nOn an emulated Android 14 phone, the Immich app backed up new photos to a standard Immich server even with the app closed. We didn’t try a physical phone, an iPhone, a screen-off backup or a backup after restarting the phone.\n\nWe imported a simulated Google Takeout folder with immich-go into Immich 4.0.1. The browser’s full download returned 20 of 21 distinct originals byte for byte. The edited copy was stacked with its original. Only the original came back in that download, but the album download included both. We didn’t try separating the stack. The source photos had no embedded dates or locations.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Photos.",
    ],
    [
      "Google Photos is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
  credits: [
    {
      text: "Immich photos: Library of Congress",
      href: "/store-preview/apps/immich-photo-credits.txt",
    },
  ],
  original: "google-photos",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "find-a-photo",
      heading: "Can you search by person or scene?",
      blocks: [
        {
          text: [
            "**The full version can find people and scenes.** You can name a face or search for a scene like “sunrise on the beach”.",
          ],
        },
        {
          text: [
            "Both searches are off in the version available here. On supported phones, Google’s Ask Photos can also answer questions like “Where did we eat in Lisbon?”",
          ],
        },
        {
          images: [
            {
              label: "Immich",
              src: "/store-preview/guides/immich/faces-immich.webp",
              alt: "A group photo in Immich with one face outlined and the names of three people listed beside it",
              width: 2200,
              height: 1349,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "phone-backup",
      heading: "Does phone backup run automatically?",
      blocks: [
        {
          text: [
            "**Automatic phone backup needs the full Immich server.** Your phone can’t connect to the copy you get here.",
          ],
        },
        {
          text: [
            "Choose the albums to back up. We saw new photos upload with the app closed on an Android emulator. Real phones can limit background uploads to save power.",
          ],
        },
        {
          text: [
            "After a trip, open Immich and check that the latest photos arrived before clearing your phone.",
          ],
        },
        {
          images: [
            {
              label: "Immich",
              src: "/store-preview/guides/immich/phone-backup-immich.webp",
              alt: "Three Immich phone screens: the photo timeline, one photo and the backup page with every photo backed up",
              width: 1929,
              height: 1430,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "share-an-album",
      heading: "Can I share an album with family who don’t use Immich?",
      blocks: [
        {
          text: [
            "**Guests don’t need an account** to open a shared link, but they do need a secure way to reach your server. On the full server, you can invite people with accounts to add photos as editors.",
          ],
        },
        {
          text: [
            "You can set a password and an expiry date on the link and decide whether guests can upload photos. Google Photos is simpler if you often send albums to relatives.",
          ],
        },
        {
          images: [
            {
              label: "Immich",
              src: "/store-preview/guides/immich/shared-album-immich.webp",
              alt: "A shared Immich album with an arrow pointing to the Share button at the top",
              width: 1636,
              height: 1908,
            },
          ],
        },
      ],
      clip: immichShareAlbum,
      credit: [
        { text: "Immich", href: "https://docs.immich.app/features/sharing" },
      ],
    },
  ],
  notes: {
    "automatic-phone-backup":
      "For automatic backup, use Google Photos or connect the Immich phone app to a standard Immich server. Your phone can’t reach the version you install here.",
    timeline:
      "Use Immich’s timeline to jump to a month or year, or search Google Photos by date. A scan may show the date you scanned it.",
    "search-by-what-s-in-the-photo":
      "Try “beach” or “red car” in Google Photos. This search is off here, so you need the full version of Immich.",
    "group-photos-by-face":
      "Google doesn’t offer this in every region. The Agent-Native version of Immich has this turned off, so you need the full version.",
    "albums-that-several-people-add-to":
      "In the full version of Immich, invited editors can add photos and guests can upload through a link. The copy available here doesn’t accept connections from other devices.",
    editing:
      "Google has light, color and object-removal tools. Immich can crop, rotate and flip.",
    "share-an-album-with-someone-who-has-no-account":
      "Immich can protect a link with a password and an end date, but anyone opening the link must be able to reach your server. We haven’t tried this in the Agent-Native version of Immich.",
    "memories-from-past-years":
      "Google Photos and Immich bring back photos from earlier years.",
    "map-of-where-photos-were-taken":
      "Google’s map is in the phone app, not on the website. The Agent-Native version of Immich has its map turned off, so you need the full version.",
    "share-automatically-with-a-partner":
      "Google lets you choose people or a starting date, while Immich shares the whole library. We haven’t tried partner sharing in the copy of Immich available here.",
    "question-in-own-words":
      "Google’s Ask Photos answers full questions on phones, where it’s available. Immich needs a short description instead.",
    "locked-folder":
      "Google opens it with your phone’s lock or your password. Immich uses a PIN.",
    "photos-stay-on-your-own-drive":
      "Immich keeps your originals unchanged, but gives the files random names unless you turn on its Storage Template.",
    "no-monthly-storage-limit":
      "With Immich, the limit is the size of your drive.",
    "easy-to-take-everything-with-you":
      "Google sends zip files, with extras such as comments in separate files. Immich’s originals are already on your drive, but albums and people’s names stay in its database.",
    "works-without-looking-after-a-server":
      "With Immich, you or someone you trust installs updates and makes backups.",
  },
  questions: [
    [
      "Is Immich really free?",
      "**The software is free**, and contributions are optional. You supply the computer, drives and electricity.",
      "Immich's promise to stay free",
      "https://docs.immich.app/overview/support-the-project",
    ],
    [
      "What kind of computer does Immich need?",
      "Immich recommends **Linux with 8 GB of memory** and asks for at least 6 GB, though 4 GB can work without features such as face recognition. Docker on Mac or Windows is possible, but the makers discourage it and offer limited help.",
      "Immich's requirements",
      "https://docs.immich.app/install/requirements",
    ],
    [
      "Do Immich updates break things?",
      "One user had to restore a database backup and go back to an older version to see their pictures again. **Read the release notes and back up your photos and database before updating.**",
      "Immich's upgrade guide",
      "https://docs.immich.app/install/upgrading",
    ],
    [
      "What happens to my Immich photos if the computer dies?",
      "Keep another copy away from home because you lose anything stored only on that computer. **Back up the database too** so you can restore albums and names.",
      "Immich’s backup and restore guide",
      "https://docs.immich.app/administration/backup-and-restore",
    ],
    [
      "Can I use Immich when I'm away from home?",
      "You can set up remote access through a private network such as Tailscale. **Friends also need a way to reach your server** to open a shared album.",
      "Reaching Immich away from home",
      "https://docs.immich.app/guides/remote-access",
    ],
    [
      "Is the Agent-Native version of Immich the full version?",
      "**No, it needs Docker on an Intel or AMD Linux computer and doesn’t accept connections from other devices.** It can’t back up your phone. Search by description, face groups and the map are disabled. We haven’t tried shared albums in this edition.",
      "How the Agent-Native version differs",
      "https://www.agent-native.com/apps/alternatives/google-photos/",
    ],
  ],
  reports: [
    {
      name: "Google Photos",
      love: "**Finding old photos** and sharing family albums that update automatically.",
      miss: "**A simpler way to export a whole library.** Takeout can split the download into archives and reports mention missing photos.",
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
      love: "**Owning their photos** without giving up search.",
      miss: "**Easier upgrades** and simpler sharing with friends while keeping the server private.",
      quotes: [
        {
          text: "I still keep the Google Photos app around for it's editing features but other than that, the Immich app does everything I need.",
          emphasis: "the Immich app does everything I need",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50959244",
        },
        {
          text: "No cloud connection, and let's you search for pictures in your library by describing it i.e. a kid with a red jacket on a bicycle... And you get the picture you made",
          emphasis: "search for pictures in your library",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41237576",
        },
        {
          text: "the data migration corrupted my database such that no images would be served. Fortunately I had the old database backed up, so I restored it, rolled back to the older version of Immich, and things were back to normal.",
          emphasis: "the data migration corrupted my database",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48767492",
        },
        {
          text: "sharing is one of the big problems with Immich. You either need to expose your whole instance to make share links publicly accessible … or create user accounts for the people you want to share with",
          emphasis: "sharing is one of the big problems",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49538919",
        },
      ],
    },
  ],
};
