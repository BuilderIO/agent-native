import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const immich: AppGuide = {
  id: "immich",
  name: "Immich",
  path: "/apps/reviews/immich/",
  title: "Immich review: Can it replace Google Photos in 2027?",
  description:
    "The full version of Immich backs up phone photos to a server you run and lets you find them by face or description.",
  edition: "December 2026 · Immich 4.0.1 · Full version, from its guides",
  choice:
    "A free, open-source Google Photos alternative that runs on your own computer",
  reason:
    "The full version puts your originals on a drive you own. You can give each family member a separate library on the same server.",
  verdict: {
    intro:
      "**Immich suits a family with a large photo collection and someone willing to look after it.** You supply the storage, install updates and keep backups. For phone backup and search by face or description, choose the full version. The Agent-Native edition is for browsing on one Linux computer.",
    good: [
      "**You can find a photo without remembering the date.** Immich’s guides describe how to name a face or search for a scene on your own server.",
      "**There’s no subscription for storage on your own drive.** As your library grows, you can add more space. Allow for the cost of the computer, the drives and the electricity.",
      "**Give each person a library.** Each family member can have an account on the same server. If you turn on partner sharing in Immich, you share your whole library. Google Photos also lets you limit what a partner sees by date or by who’s in the picture.",
    ],
    bad: [
      "**You look after updates.** One user could see their photos again only after restoring a database backup and going back to an older version of Immich.",
      "**Back up the albums, too.** Immich keeps albums and people’s names in a database. Back that up as well as the files on your drive.",
      "**Editing is limited.** The web editor has crop, rotate and flip controls. Google Photos also lets you adjust light and color.",
    ],
  },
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
  headline: "What do you need to run Immich?",
  body: "**The full version of Immich runs on a server you manage.** The Agent-Native version is for browsing copies of your pictures on one Linux computer.",
  result:
    "Immich lets you store originals on your own drives. Google gives you 15 GB free, shared with Gmail and Drive.",
  snag: "With Immich, you look after the server, the updates and a second copy of everything.",
  comparison: "Features",
  tradeoff:
    "Immich’s guides cover phone backup, search by description, face groups and shared albums. **Google Photos goes further with editing and search.** You can remove objects from a photo or ask a question about your pictures on phones where Ask Photos is available.",
  compatibility: {
    heading: "Can you move your Google Photos library to Immich?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep Google Photos until you’ve checked that your pictures, albums and captions made the trip. We haven’t tested the move.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Google Photos library (Takeout)",
          cells: [
            { status: "unknown", text: "Migration not tested" },
            "We haven’t tested moving photos from Google Photos to Immich. Google Takeout can put comments in files beside your pictures. Immich recommends a separate tool, immich-go, to read the export. It runs from the command line.",
          ],
        },
        {
          app: "Albums and people's names",
          cells: [
            { status: "unknown", text: "Not tested" },
            "We haven’t checked whether these come across. Albums and names you make in Immich live in its database, so back that up along with the photos.",
          ],
        },
      ],
    },
    body: "**Check every download before you delete anything.** Takeout can split a large library into several files. Compare dates and captions on photos you edited, and look for a few older pictures you’d hate to lose.",
    evidence: {
      label: "Immich's advice on Google exports",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  takeaway:
    "**Choose Immich if you have a big library, a computer to run it on and a plan for backups.** Stay with Google Photos if you never want to think about any of that. Running both for a few months is a sensible way to find out.",
  feedback:
    "This review draws on Immich’s guides, release notes and user reports. The phone, face and shared album pictures come from Immich. We took the timeline, album and lighthouse pictures on our own test server.",
  method: [
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Photos.",
    ],
    [
      "Google Photos is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
  credits: [
    {
      text: "Timeline, album and lighthouse pictures: These show the full Immich 4.0.1 server, which we set up for testing with a sample library. The dates beside the photos (“Sun, Sep 20”, “Sun, Sep 6”) and the end of the album’s date range (“Sep 20, 2026”) are made up. “Not backed up” and the storage numbers are what Immich shows for this test server.",
    },
    {
      text: "Timeline, album and lighthouse pictures: Full photo list",
      href: "/store-preview/apps/immich-photo-credits.txt",
    },
  ],
  original: "google-photos",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "find-a-photo",
      heading: "Can Immich find a photo by face or description?",
      blocks: [
        {
          text: [
            "**The full version can find people and scenes.** Immich’s guides say you can name a face or search for a scene like “sunrise on the beach”. The Agent-Native edition has both features turned off. On supported phones, Google’s Ask Photos can also answer questions like “Where did we eat in Lisbon?”",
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
      heading: "Does Immich back up phone photos automatically?",
      blocks: [
        {
          text: [
            "**Yes, but don’t assume last night’s photos are safe.** Immich’s backup guide says new photos go up when you open the app and now and then in the background, over Wi-Fi unless you change it. iPhones decide when background apps may run, and some Android phones stop them to save battery. Open Immich every so often, especially after a trip and before you clear space on your phone. You choose which albums to back up.",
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
      heading: "Can you share an Immich album with friends and family?",
      blocks: [
        {
          text: [
            "**Easy with people on your server, harder with everyone else.** Immich’s sharing guide says people with an account can add their own photos to an album. For anyone else, you make a link with a password and an end date, and you can let them upload through it. They still need a way to reach your server, and setting that up safely takes some know-how. If you mostly send albums to relatives, Google Photos is simpler, because there’s no server to run.",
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
      credit: [
        "Picture: ",
        {
          text: "Immich's sharing guide",
          href: "https://docs.immich.app/features/sharing",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Immich really free?",
      "Yes. Immich’s makers say the software is free and contributions are optional. You supply the computer, the drives and the electricity.",
      "Immich's promise to stay free",
      "https://docs.immich.app/overview/support-the-project",
    ],
    [
      "What kind of computer does Immich need?",
      "Immich’s makers recommend a Linux computer with 8 GB of memory. They ask for at least 6 GB, though 4 GB can work if you turn off features such as face recognition. A Mac or Windows PC can run Immich through Docker, but its makers advise against it and offer little help there.",
      "Immich's requirements",
      "https://docs.immich.app/install/requirements",
    ],
    [
      "Do Immich updates break things?",
      "They can. One user says an update left them unable to view photos. They restored a database backup and went back to the older version of Immich to get the library working again. **Read the release notes and back up your photos and database before updating.**",
      "Immich's upgrade guide",
      "https://docs.immich.app/install/upgrading",
    ],
    [
      "What happens to my Immich photos if the computer dies?",
      "You lose anything stored only on that computer. Keep another copy away from home. **Back up the database along with your photos** so that you can restore albums and people’s names, too.",
      "Immich’s backup and restore guide",
      "https://docs.immich.app/administration/backup-and-restore",
    ],
    [
      "Can I use Immich when I'm away from home?",
      "Yes, if you set up remote access. Immich’s guide describes using a private network such as Tailscale. **Friends also need a way to reach your server** before they can open a shared album.",
      "Reaching Immich away from home",
      "https://docs.immich.app/guides/remote-access",
    ],
    [
      "Is the Agent-Native version of Immich the full version?",
      "No. The Agent-Native version needs Docker on an Intel or AMD Linux computer. Photo search by description, face groups and the map are turned off. It isn’t set up for other devices to connect. **We haven’t tried phone backup or shared albums in this edition.**",
      "How the Agent-Native version differs",
      "https://www.agent-native.com/apps/alternatives/google-photos/",
    ],
  ],
  reports: [
    {
      name: "Google Photos",
      love: "**Finding old photos and sharing with family.** One parent’s album adds pictures of their daughter automatically.",
      miss: "**Getting a whole library out.** Google Takeout can split it across several downloads. One person reported missing photos.",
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
      love: "**Owning their photos without giving up search.** One now uses Google Photos only for editing.",
      miss: "**Updates people can trust.** Upgrades can take some know-how. One person also found it tricky to share photos with friends while keeping their server private.",
      quotes: [
        {
          text: "I still keep the Google Photos app around for it's editing features but other than that, the Immich app does everything I need.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50959244",
        },
        {
          text: "No cloud connection, and let's you search for pictures in your library by describing it i.e. a kid with a red jacket on a bicycle... And you get the picture you made",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41237576",
        },
        {
          text: "the data migration corrupted my database such that no images would be served. Fortunately I had the old database backed up, so I restored it, rolled back to the older version of Immich, and things were back to normal.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48767492",
        },
        {
          text: "sharing is one of the big problems with Immich. You either need to expose your whole instance to make share links publicly accessible … or create user accounts for the people you want to share with",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49538919",
        },
      ],
    },
  ],
};
