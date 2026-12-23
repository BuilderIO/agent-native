import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutProAlternatives: AlternativesGuide = {
  slug: "final-cut-pro",
  lead: "Final Cut Pro is one of the last big creative apps you can still buy once. Editors praise its speed, it’s made for the Mac, and its timeline closes every gap for you. That last part is also why leaving feels strange: **almost no other editor works that way.**",
  overview:
    "So why look elsewhere? Maybe you’re moving to Windows or Linux, sharing work with someone who doesn’t own a Mac, or not ready to spend $299.99. These three editors are free, open source and run on Windows, Linux and the Mac. We opened the same short films in all three. What we say about Final Cut Pro comes from Apple’s pages and from people who use it.",
  original: {
    intro: "Final Cut Pro is Apple’s professional video editor for the Mac.",
    unique:
      "Final Cut Pro’s **Magnetic Timeline keeps everything in sync** as you move clips around, so you spend less time tidying and more time cutting.",
    good: "Final Cut Pro saves you steps. On a Mac with Apple silicon you can **search your footage by what was said or what’s in the picture**. You can also pull a person out of a shot without a green screen and turn speech into captions. Buying it once still includes updates.",
    bad: "**Final Cut Pro only runs on Apple hardware**, and your projects stay in a format few other editors open. Some newer extras, including the MotionVFX effects library, are only for Apple Creator Studio subscribers, even if you paid full price.",
    slides: [
      {
        src: "/store-preview/guides/final-cut-pro/main-final-cut-pro.webp",
        alt: "Final Cut Pro with a music film on its Magnetic Timeline, beside a vectorscope and color waveforms",
        caption:
          "Final Cut Pro. Connected clips and sound roles on the Magnetic Timeline. Picture by Apple.",
        source: "https://www.apple.com/final-cut-pro/",
      },
      {
        src: "/store-preview/guides/final-cut-pro/search-final-cut-pro.webp",
        alt: "Final Cut Pro finding clips that match the words climbing stairs",
        caption:
          "Final Cut Pro. Searching footage by what’s in the shot. Picture by Apple.",
        source: "https://www.apple.com/final-cut-pro/",
      },
      {
        src: "/store-preview/guides/final-cut-pro/color-final-cut-pro.webp",
        alt: "Final Cut Pro with a waveform scope beside a close-up of a tree frog",
        caption:
          "Final Cut Pro. A waveform scope beside the shot. Picture by Apple.",
        source: "https://www.apple.com/final-cut-pro/",
      },
    ],
    review: {
      intro:
        "In Final Cut Pro you don’t look after tracks. You drop a shot in, the others make room, and its titles and music stay with it. Some people fall for that right away. Others fight it.",
      good: [
        "**The timeline does the tidying.** One editor says it lets them fly through a basic edit. An animator who left Premiere says it’s ideal for stringing clips together.",
        "**It can find the shot you remember.** One person searched a 50 GB video by what was said and shown. Another finds clips to reuse across hundreds of hours.",
        "**Paying once really has lasted.** One owner has had every update since about 2013.",
      ],
      bad: [
        "**Version 13 broke multicam for some editors.** Several say syncing their cameras crashed, lagged badly or stopped working. One had to go back to 12.4 from a backup.",
        "**Titles can change when you export.** Several people this year got the wrong font weight, or only the first letter of a title. Watch the finished file before you send it.",
        "**It can feel like less control.** One person coming from Premiere found the timeline counterintuitive, and said the video would’ve been done by now in their old editor.",
      ],
      quotes: [
        {
          text: "Resolve is still best for colorgrading and fine details, but if you just want to get a project released on time, nothing beats FCP.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48395936",
          kind: "good",
        },
        {
          text: "And the other half is because with the magnetic timeline I can absolutely fly through a basic edit.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/cheeduke.bsky.social/post/3n3x4uaxk622n",
          kind: "good",
        },
        {
          text: "The magnetic timeline is almost by accident the best editing workflow for animation, where we mostly string clips together.",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/joelmayerprods.bsky.social/post/3laukswg4422u",
          kind: "good",
        },
        {
          text: "I think I might hate this magnetic timeline, tbh. And it feels like I have way less control.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/scifipainter.bsky.social/post/3lmmt425ogc2d",
          kind: "bad",
        },
      ],
      link: ["Visit Final Cut Pro", "https://www.apple.com/final-cut-pro/"],
      questions: [
        {
          q: "Can I try Final Cut Pro before I buy it?",
          a: "**Yes, through Apple Creator Studio.** The subscription that includes Final Cut Pro is free for 30 days. After that you pay, so cancel in time if you’d rather buy the app once.",
          sources: [
            ["Apple on Final Cut Pro", "https://www.apple.com/final-cut-pro/"],
          ],
        },
        {
          q: "Should I update to Final Cut Pro 13 in the middle of a project?",
          a: "**No.** One person’s projects lost their order after the update. Another had compound clips break on both their Macs. Finish the job, copy your library, then update.",
          sources: [
            [
              "A review on version 13 and project order",
              "https://apps.apple.com/jp/app/id424389933?see-all=reviews&platform=mac&reviewId=14820458286",
            ],
            [
              "A review on version 13 and compound clips",
              "https://apps.apple.com/au/app/id424389933?see-all=reviews&platform=mac&reviewId=14905536849",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    kdenlive: {
      intro:
        "Kdenlive is a full desktop editor from the KDE community, used for everything from quick cuts to documentaries.",
      unique:
        "Kdenlive is **the most rounded choice here if you’re leaving the Mac**.",
      good: "Kdenlive covers the big things Final Cut editors depend on: multicam, nested sequences, **captions made from speech, cutting out a person without a green screen**, and color wheels with live scopes. The captions and the cutout both need Python and an extra download first. Automatic backups keep older versions of your project.",
      bad: "**In Kdenlive you manage the tracks yourself.** Moving a shot won’t carry its titles and sound along unless you select or group them. It also can’t read a Final Cut Pro project, and playback can stutter as effects build up.",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          caption: "Kdenlive. A travel film with titles, crossfades and music.",
        },
        {
          src: "/store-preview/guides/final-cut-pro/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          caption: "Kdenlive. Color controls and scopes beside the shot.",
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          caption: "Kdenlive. Captions beside the picture and on the timeline.",
        },
      ],
      review: {
        intro:
          "Kdenlive works in tracks, so you decide where every shot, title and sound sits. After Final Cut Pro, that feels like extra housekeeping. In return you get a full editor that isn’t tied to a Mac.",
        good: [
          "**It’s fit for long work.** One person has cut a handful of documentaries a year with it for seven years.",
          "**The basics aren’t locked.** Someone who learned on Premiere says it does everything they need for free, including 4K exports.",
          "**Matching shots isn’t guesswork.** The color wheels sit beside live graphs of the picture, so you can see what each change does.",
        ],
        bad: [
          "**Your timeline won’t tidy itself.** Close a gap on one track and the others can slip out of line, unless you group the clips first. Kdenlive’s own manual warns about it.",
          "**Exporting can take a while.** One person’s 10-minute video took almost 20 minutes on Linux, and under a minute and a half in DaVinci Resolve.",
          "**It still crashes for some people.** The person who learned on Premiere ran into crashes and damaged backups while making one video. Keep a second copy of your project.",
        ],
        quotes: [
          {
            text: "Kdenlive hits the perfect sweet spot for me.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47815642",
            kind: "good",
          },
          {
            text: "kdenlive on linux is robust, flexible, fast and optimized enough for me to actually engage with video editing and love it like a kid all over again",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/sheepishvampire.itch.io/post/3myvdhpt7r22a",
            kind: "good",
          },
          {
            text: "Kdenlive on Linux is mostly ok but even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49624068",
            kind: "bad",
          },
          {
            text: "My only issue with the tool right now is crashing and corrupted backups which happened a few times on the video I edited a few weeks ago.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47816492",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can Kdenlive keep a title attached to its shot?",
            a: "**Yes, if you group them.** Grouped clips move together. You have to remember to do it each time, which Final Cut Pro does for you.",
            sources: [
              [
                "Kdenlive on editing",
                "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
              ],
            ],
          },
          {
            q: "Will my footage from Final Cut Pro play in Kdenlive?",
            a: "**It depends on the files.** One Final Cut Pro fan says Kdenlive made them convert everything first. Drop in a clip from each of your cameras before you commit.",
            sources: [
              [
                "A Final Cut Pro fan on Kdenlive",
                "https://bsky.app/profile/cleanycloth.andreva.cc/post/3mrwenalc522u",
              ],
            ],
          },
        ],
      },
    },
    filmcraft: {
      intro:
        "FilmCraft is a new desktop editor with a traditional, track-based layout.",
      unique:
        "FilmCraft is **the only one of the three that lists Final Cut Pro’s own exchange format**.",
      good: "FilmCraft gives you multicam, compound edits through nesting, a complete color panel and **a real audio mixer with recorded fader moves**. If you have to pass timelines between different editors, it speaks more formats than anything else here.",
      bad: "**FilmCraft’s makers call it an alpha and put it at about 56 percent ready for real work.** It can’t host audio plug-ins or isolate a person for you. The current release can’t caption speech either, though newer test builds can. The layout follows Premiere, so expect to relearn your habits.",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/maker-filmcraft.webp",
          alt: "FilmCraft editing an Apollo 11 documentary, with keyframes, a preview, color controls and a timeline",
          caption:
            "FilmCraft. An Apollo 11 film with captions, keyframes and color controls. Picture by FilmCraft, footage by NASA.",
          source:
            "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md",
        },
      ],
      review: {
        intro:
          "FilmCraft follows Premiere, not Final Cut Pro. You get tracks, a toolbar full of trimming tools and panels on every side. If you used Premiere years ago it’ll come back to you. If you’ve only known Final Cut Pro, it’s a fresh start.",
        good: [
          "**It’s made to read and write Final Cut Pro’s XML.** Our only test so far was with its command-line tool, reopening FilmCraft’s own file. Cuts, crossfades, speed and sound levels came back, but the title didn’t.",
          "**There’s a lot here for sound, on paper.** Its makers describe a mixer that remembers how you move the faders, and meters that follow broadcast rules. We haven’t tested them.",
          "**An AI assistant can run it.** One person films their phone screen, then has Claude Code put the product video together in FilmCraft.",
        ],
        bad: [
          "**Heavy footage is a gamble.** A two-hour clip crashed it for one person, and 4K HDR footage from an XML file crashed it for another. Try your longest project first.",
          "**Exports can crawl.** Several people complain about this. For one, a single minute of video with blur and other effects took far longer than they expected.",
          "**Some cameras and computers trip it up.** One person couldn’t bring in files from a Sony FX6. Another couldn’t get sound at all on Linux.",
        ],
        quotes: [
          {
            text: "I've been using filmcraft for video editing and I've had no issues.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50421733",
            kind: "good",
          },
          {
            text: "I tried filmcraft and pdfcraft and it is an amazing job.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50010292",
            kind: "good",
          },
          {
            text: "…I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft…",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50234179",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is FilmCraft a good first stop after Final Cut Pro?",
            a: "**No, not for work you’re paid for.** Its makers still call it an alpha and say it’s about 56% ready for real work. Try one scene in it, and do paid work in something steadier.",
            sources: [
              [
                "FilmCraft on what works today",
                "https://github.com/storytold/filmcraft#status",
              ],
            ],
          },
          {
            q: "Will FilmCraft open the XML from my current Final Cut Pro?",
            a: "**It depends on what’s in it.** FilmCraft was built for older versions and skips the parts it doesn’t know. We tested its command-line tool with files made in FilmCraft, not with one from Final Cut Pro, so send one scene through first.",
            sources: [
              [
                "FilmCraft on file exchange",
                "https://github.com/storytold/filmcraft#interchange",
              ],
            ],
          },
        ],
      },
    },
    shotcut: {
      intro:
        "Shotcut is a straightforward desktop editor from one of the people who created MLT, the engine it shares with Kdenlive.",
      unique: "Shotcut suits **simple edits on ordinary computers**.",
      good: "Shotcut opens almost any file with no import step, and mixes sizes and frame rates on one timeline. **Speech to text, stabilizing, object tracking, color wheels and scopes are all built in.**",
      bad: "**In Shotcut, text, size and position all live in a list of filters**, which takes some getting used to. It can send another editor a basic list of cuts, but we found no way to open a timeline from anywhere else.",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/maker-shotcut.webp",
          alt: "Shotcut 26.9.27 with a mosaic filter, a preview and a four-track timeline",
          caption:
            "Shotcut. Filters on the left, the preview in the middle and the timeline below. Picture by Shotcut.",
          source: "https://www.shotcut.org/blog/new-release-26.9.27/",
        },
      ],
      review: {
        intro:
          "Shotcut is the plain one. You open a clip, cut it, and add whatever it needs from a list of filters. If you mostly make simple videos in Final Cut Pro, you might find you’ve got enough here.",
        good: [
          "**Someone’s already made your move.** One person swapped a Mac and Final Cut Pro for Linux and Shotcut. They make YouTube videos, found it easy to learn, and have every feature they need.",
          "**It’s kind to old computers.** Another person edits full HD video on a laptop that’s more than ten years old, and says it’s stable.",
          "**It’s simpler than Kdenlive.** Someone who’s used both finds it friendlier, though it does less.",
        ],
        bad: [
          "**You’ll make your own titles.** That same former Final Cut Pro user misses the built-in ones, and now designs titles elsewhere and brings them in.",
          "**Text and effects can bog it down.** One person saw blurry, stuttering playback once they added either, and tells others to save every five minutes.",
        ],
        quotes: [
          {
            text: "This video editor is easy to learn coming from FCPX and has every feature I need.",
            source: "Linux app store, 2024",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
            kind: "good",
          },
          {
            text: "More importantly, Shotcut worked well on my 2014 Macbook Pro with 8GB RAM and 128GB storage.",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31684394",
            kind: "good",
          },
          {
            text: "When you try to playback a clip with text or an effect on it, it gets blurry, audio distorts, and it stutters making playback a chore.",
            source: "Linux app store, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
            kind: "bad",
          },
          {
            text: "I have been using Shotcut with 4K footage and it is indeed very slow so I have been using proxy files.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47824750",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I edit footage from several cameras in Shotcut?",
            a: "**No, not the way you do in Final Cut Pro.** You’d stack the angles on tracks, line them up by sound and cut between them by hand. For regular multicam work, choose Kdenlive.",
            sources: [
              ["Shotcut’s feature list", "https://www.shotcut.org/features/"],
            ],
          },
          {
            q: "Will Shotcut run on my old Mac?",
            a: "**It depends on your macOS version.** The current release needs macOS 12 or later. For macOS 11, get version 24.11.17.",
            sources: [
              ["Shotcut downloads", "https://www.shotcut.org/download/"],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "kdenlive",
      name: "Kdenlive",
      icon: "kdenlive.png",
      href: "https://kdenlive.org/",
      action: "Visit Kdenlive",
    },
    {
      id: "shotcut",
      name: "Shotcut",
      icon: "shotcut.png",
      href: "https://www.shotcut.org/",
      action: "Visit Shotcut",
    },
  ],
  compatibility: {
    heading: "Can I open my Final Cut Pro projects somewhere else?",
    body: "**Not directly, and this is the hardest part of leaving.** Final Cut Pro libraries only open in Final Cut Pro. What you can take out is an XML file, which describes the edit but doesn’t include the footage.\n\nFilmCraft is the only one of the three that lists support for that XML. There’s a catch: Final Cut Pro now writes a newer version than FilmCraft was built for, and FilmCraft ignores the parts it doesn’t recognize. Kdenlive and Shotcut don’t list it at all. We haven’t moved a Final Cut Pro project yet.\n\n**Before you leave, finish the projects you have open.** Then export a high-quality master of each one, save its captions as SRT and copy the original footage out of the library. Those three things will open anywhere.",
    evidence: {
      label: "The timeline formats FilmCraft reads and writes",
      href: "https://github.com/storytold/filmcraft#interchange",
    },
  },
  credits: [
    {
      text: "Travel film: “Aerial imagery of fjords and rivers in Arctic Norway” by anotherview",
      href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
      license: "CC BY 3.0",
    },
    {
      text: "Captioned scene: Tears of Steel, (CC) Blender Foundation",
      href: "https://mango.blender.org/",
      license: "CC BY 3.0",
    },
    {
      text: "Music: “Frost Waltz” by Kevin MacLeod",
      href: "https://incompetech.com/music/royalty-free/licenses/",
      license: "CC BY 4.0",
    },
  ],
};
