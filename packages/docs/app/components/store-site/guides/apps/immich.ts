import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const immich: AppGuide = {
  id: "immich",
  name: "Immich",
  path: "/apps/reviews/immich/",
  title: "Immich review: Can it replace Google Photos in 2027?",
  description:
    "Immich suits families who want their own photo library and don't mind running a small server. Keep Google Photos if you'd rather not look after one.",
  edition: "Checked December 2026 · Immich 4.0.1, from its own guides",
  choice: "A free, open-source photo library that runs on your own computer",
  reason:
    "Immich is built to work like Google Photos, while your originals stay on your own drive. It suits people with a big library and the patience to look after a small server.",
  window: {
    src: "/store-preview/guides/google-photos/photo-immich.webp",
    width: 2200,
    height: 1375,
    alt: "A bridge photo open in Immich, with its date, camera and a small map on the right",
  },
  verdict: {
    intro:
      "Immich is for people who want their whole photo history at home but don't want to give up the search, faces and phone backup they're used to in Google Photos. The photo side is familiar. The real question is whether you want to run a small server, because your photos are only as safe as the care you give it.",
    good: [
      "**You choose where to keep your photos.** Phone backup, face groups and search by description all run on your server. Your library doesn't depend on one company's account rules or prices.",
      "**There's no monthly bill for space.** A bigger library means a bigger drive, not a bigger plan. Immich's makers also promise that no feature will ever go behind a payment.",
      "**The whole family can have an account.** Each person gets their own library on the same server, and partners can share theirs with each other automatically.",
    ],
    bad: [
      "**You become the one who fixes it.** Updates, backups and safe access from outside are your job. Version 4 came with a list of breaking changes to check before you update.",
      "**Your backup is a separate project.** If the drive fails, the photos go with it. Immich 4 has a cloud backup built in, but it's a public beta. The online space is free for now, then at least $3 a month from early 2027.",
      "**Editing is bare.** You can crop, rotate and flip. For light, color or removing something from the background you'll need another app, and one user keeps Google Photos just for that.",
    ],
  },
  slides: [
    {
      src: "/store-preview/guides/google-photos/photo-immich.webp",
      alt: "A bridge photo open in Immich, with its date, camera and a small map on the right",
      caption:
        "Open a photo in Immich to see when and where it was taken, and with which camera.",
      credit: {
        text: "Photo: Wilfredo Rodríguez, CC0. Map: OpenStreetMap",
        href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
      },
    },
    {
      src: "/store-preview/guides/google-photos/edit-immich.webp",
      alt: "Immich's photo editor with buttons to rotate and flip, and a list of crop shapes",
      caption: "Immich's editor can crop, rotate and flip, and that's all.",
      credit: {
        text: "Photo: Wilfredo Rodríguez, CC0",
        href: "https://commons.wikimedia.org/wiki/File:General_Rafael_Urdaneta_Bridge_view_from_the_lake_to_Cabimas_side.jpg",
      },
    },
  ],
  headline: "How does Immich compare with Google Photos on screen?",
  body: "On screen, the layout is close. Photos run by date, and albums, favorites, the map and sharing are down the side. **The unfamiliar part is behind the scenes.** Someone has to set up the server, add an account for each person and keep an eye on the drive. This review is about that full version. The Immich in our Store is a smaller one, for browsing copies of your photos on one Linux computer.",
  result:
    "Immich has no monthly fee and no storage limit except the size of your drive. Google gives you 15 GB free, shared with Gmail and Drive.",
  snag: "With Immich, you look after the server, the updates and a second copy of everything.",
  comparison: "Features",
  tradeoff:
    "Immich covers phone backup, search by description, faces, maps, memories and shared albums. **It only crops, rotates and flips photos, and it can't answer a full question about them.** Google Photos has light, color and object-removal tools, and its Ask Photos answers questions on phones where it's available.",
  compatibility: {
    heading: "Can you move your Google Photos library to Immich?",
    body: "Yes, with a helper. Google's export puts some details, such as comments, in separate files beside your pictures. **Immich's makers recommend a free importer called immich-go.** Compare the number of photos before you delete anything from Google. Leaving Immich takes planning too. Your originals are on your drive, but Immich gives them random names unless you turn on its Storage Template, ideally before you upload. Albums and people's names don't come with the files.",
    evidence: {
      label: "Immich's advice on Google exports",
      href: "https://docs.immich.app/features/command-line-interface",
    },
  },
  takeaway:
    "**Choose Immich if you have a big library, a computer to run it on and a plan for backups.** Stay with Google Photos if you never want to think about any of that. Running both for a few months is a sensible way to find out.",
  feedback:
    "Compatibility isn't graded yet, so Immich's overall score says “so far”. Speed isn't graded either. The feature list comes from each app's own documentation. Many of the people quoted here enjoy running a server, so a beginner may find it harder. We opened version 4.0.1 only to take pictures of its screens and didn't test it, so this review draws on Immich's guides, its release notes and what users say.",
  method: [
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Photos.",
    ],
    [
      "Google Photos is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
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
            'Yes, both, according to Immich\'s guides. Name a face once and Immich gathers that person\'s photos. You can also type a short description, like "sunrise on the beach", or search for words inside a picture. **All of it happens on your own computer.** What you can\'t do is ask a real question, like "where did we eat in Lisbon?", which Google Photos can answer on phones in some countries.',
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
      credit: [
        "Picture: ",
        {
          text: "Immich",
          href: "https://immich.app/",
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
            "Yes, on iPhone and Android, according to Immich's backup guide. Pick the albums you want, leave out the ones you don’t and turn on backup. New photos go up when you open the app and now and then in the background, over Wi-Fi unless you change it. **iPhones decide when background apps may run**, and some Android phones stop them to save battery, so open Immich every so often, especially after a trip.",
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
      credit: [
        "Picture: ",
        {
          text: "Immich",
          href: "https://immich.app/",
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
            "Yes, according to Immich's sharing guide. People with an account on your server can add their own photos to an album. For everyone else, make a link with a password and an end date. You can let guests upload through it, which is off unless you allow it. **The catch is that everyone opening the link needs a way to reach your server**, and setting that up safely takes some know-how. If grandparents just want to tap a link, Google Photos is less work.",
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
      "Yes. Its makers say every feature is free and always will be, and they ask for an optional contribution. You supply the computer, the drives and the electricity. **For comparison, Google charges $1.99 a month for 100 GB and $19.99 for 5 TB in the US.**",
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
      "They can. Immich's makers try to keep breaking changes to major versions, but one user says a smaller update corrupted their database. **Read the release notes and back up the database first.** Version 4 arrived on December 18, 2026 with several breaking changes and a guide to follow. Going back to an older version isn't supported.",
      "Immich's upgrade guide",
      "https://docs.immich.app/install/upgrading",
    ],
    [
      "What happens to my Immich photos if the computer dies?",
      "You lose anything that exists only there. Keep one copy on another drive and one away from home, and **back up Immich's database along with the photos**. Immich 4 also has a cloud backup called FUTO Backups. It's in public beta and free for now, then at least $3 a month with 500 GB included.",
      "What's in Immich 4",
      "https://github.com/immich-app/immich/releases/tag/v4.0.0",
    ],
    [
      "Can I use Immich when I'm away from home?",
      "Yes. For your own phone and computer, a private network app such as Tailscale is a safe way in. **For someone to open your link, they need access to your server.** You can give them a private connection or set up a secure public web address. Don't open the server straight to the internet without that.",
      "Reaching Immich away from home",
      "https://docs.immich.app/guides/remote-access",
    ],
    [
      "Is the Immich in the Agent-Native Store the full version?",
      "No. It runs on Linux and is for browsing copies of your photos on that one computer. **Phone backup, face groups, search by description and sharing need your own Immich server.**",
      "How the Store version differs",
      "https://www.agent-native.com/apps/alternatives/google-photos/",
    ],
  ],
  reports: [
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
      love: "**Owning their photos without giving up search.** One now uses Google Photos only for editing.",
      miss: "**Updates they can trust and an easier way to share with friends.** Both ask for some know-how.",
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
