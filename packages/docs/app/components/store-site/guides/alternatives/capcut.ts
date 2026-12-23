import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capcutAlternatives: AlternativesGuide = {
  slug: "capcut",
  lead: "CapCut made video editing feel quick. You drop in a clip, tap for captions, borrow a template and post. Then a favorite effect moves behind the Pro plan, or an export asks you to pay, and you start looking around.",
  overview:
    "These four editors are free and open source, and none of them asks for an account. **They don’t all replace the same part of CapCut.** One feels close to it, two are deeper editors built for longer videos, and one works like Premiere.",
  original: {
    intro:
      "CapCut is a video editor for phones, computers and the web, made by the company behind TikTok.",
    unique:
      "People choose CapCut for its **library of templates, effects and one-tap captions**.",
    good: "CapCut takes you from a phone clip to a **captioned vertical video in minutes**, without learning how editing software works. Templates handle the timing, music and text for you, and the same account follows you from phone to computer.",
    bad: "**With CapCut, it’s hard to tell what’s free until you export.** Free and Pro items sit side by side, and a single Pro effect means removing it or paying. Even automatic captions can ask for Pro. We also found no way to pass a CapCut timeline to another editor, or bring one in.",
    slides: [
      {
        src: "/store-preview/guides/capcut/capcut-desktop.webp",
        alt: "A tall test video open in CapCut on a computer, with media on the left, position and size on the right and the timeline below",
        caption: "CapCut on a computer with a tall test video.",
        width: 1423,
        height: 872,
      },
    ],
    review: {
      intro:
        "CapCut takes you from clips on your phone to something you’d post without making you learn editing first. Captions, music and effects are a tap away. You mostly notice the app when it asks you to pay.",
      good: [
        "**You won’t need a lesson.** One person who started in iMovie found it more approachable than DaVinci Resolve. Another makes videos for work with it and likes how little fuss there is.",
        "**The captions and movement save real work.** One person leans on its automatic captions and animations for their regular videos. Another uses them for short vertical clips of a coffee shop.",
        "**The free version goes a long way.** One person used several free features and never saw a watermark. Another was impressed by how much you get, and thought it fair to charge for the AI extras.",
      ],
      bad: [
        "**Tools you count on can move behind the paywall.** Smooth slow motion is the one people bring up again and again in App Store reviews. One freelancer lost effects they’d used for more than a year.",
        "**The bill can turn up at the end.** CapCut’s help page says you can use a paid effect while you edit, and it only asks for money when you export. One person had three videos ready when removing the watermark meant paying.",
        "**Canceling has gone wrong for some people.** One was charged for months after they thought they’d left. Another spent hours trying. Check your bank statement afterwards.",
      ],
      quotes: [
        {
          text: "The editor itself is amazing, IMO it has the best UI of any video editing software I've used.",
          source: "Hacker News, 2025, on the desktop app",
          url: "https://news.ycombinator.com/item?id=44708451",
          kind: "good",
        },
        {
          text: "…I've been blown away by the top quality tool you get for free.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45765152",
          kind: "good",
        },
        {
          text: "Only thing I miss is Capcut as that workflow was pretty ironed out.",
          source: "Hacker News, 2026, after moving to Linux",
          url: "https://news.ycombinator.com/item?id=46458640",
          kind: "good",
        },
        {
          text: "I used to love CapCut for free video editing but now they slap a HUGE watermark right in the middle of all my vids…",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/brucecoffman.bsky.social/post/3lvep7ncjpk2u",
          kind: "bad",
        },
        {
          text: "CapCut's web site sucks, and their desktop app is missing a bunch of features the mobile app has.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45754836",
          kind: "bad",
        },
      ],
      link: ["Visit CapCut", "https://www.capcut.com/"],
      questions: [
        {
          q: "Is CapCut Pro worth paying for?",
          a: "**It depends on what you’d pay for.** CapCut shows different prices for Pro. On December 22, 2026, one visit showed $19.99 a month or $179.99 a year in US dollars, and another showed $17.99 or $149.99. CapCut says to sign in for the final price. If you rely on its templates, none of the four here has a gallery like it.",
          sources: [["CapCut’s prices", "https://www.capcut.com/pricing"]],
        },
        {
          q: "Will CapCut run on an old or basic computer?",
          a: "**Yes, for many videos.** One person edits on a computer from 2011 and says it’s fine at 2K and a little slow at 4K. Another says it ran smoothly on a low-end laptop. A third found it laggy, so try a real project first.",
          sources: [
            [
              "CapCut on a computer from 2011",
              "https://news.ycombinator.com/item?id=40902506",
            ],
            [
              "CapCut on a low-end laptop",
              "https://www.reddit.com/r/CapCut/comments/1vvcjdn/comment/p5w7pn0/",
            ],
            [
              "A user who found CapCut laggy",
              "https://www.reddit.com/r/CapCut/comments/1xgk4hg/comment/19rr0zt6oykmc/",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    concat: {
      intro:
        "Concat is a free editor for Windows, Mac, Linux and Android, built for short videos.",
      unique:
        "Concat is **the closest match to CapCut**, and it makes captions on your own computer.",
      good: "Concat’s automatic captions, voice cleanup, background removal and text to speech **all run on your machine, with nothing uploaded**. Vertical videos are easy: choose the tall shape, then fill the frame or blur the empty space behind a wide shot.",
      bad: "**Concat is a beta, and it shows.** Failed exports, crashes during captioning and black frames between clips all appear in recent reports. Windows and Macs may both stop the app the first time you open it, because its makers haven’t signed it, and there’s no iPhone version.",
      slides: [
        {
          src: "/store-preview/guides/capcut/maker-concat.webp",
          alt: "Concat with a video in its preview, sound controls and a timeline of captions, video and voice",
          caption:
            "Concat. Captions, video and voice on one timeline. Picture by Concat.",
          source: "https://concatapp.com/",
        },
      ],
      review: {
        intro:
          "Concat is the one a CapCut user will recognize. Clips go on a timeline, you pick a tall shape, and captions land on the video. It all happens on your computer. It’s also a beta, so expect a bad day now and then.",
        good: [
          "**One person already likes it better.** They prefer it to CapCut on a computer, even after a long fight with failed exports.",
          "**Your footage stays with you.** Its makers say there’s no account and nothing gets uploaded, which matters when the video is a client’s or your kids are in it.",
          "**You can hand the edit to an AI assistant.** We had one make a travel film, a captioned scene and a vertical short, with the titles, crossfades and color done for us.",
        ],
        bad: [
          "**Exports can fail.** That same person pressed Export 20 to 30 times before it worked. Finish a day early, not an hour early.",
          "**Your style may not survive an update.** Someone who edits for clients lost their brand fonts after one on Android. If a version works for you, keep a copy of its installer.",
          "**Its ready-made animations are still limited.** One fan is asking for a much bigger set of ready-made animations and transitions, the thing CapCut is so good at.",
        ],
        quotes: [
          {
            text: "…super fast, lightweight, and runs smoothly even on older hardware…",
            source: "GitHub, 2026",
            url: "https://github.com/jub0t/Concat/issues/1016",
            kind: "good",
          },
          {
            text: "It's basically a free, open-source CapCut clone. Definitely worth a look.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/hemmons.bsky.social/post/3n3mp7sh6t22u",
            kind: "good",
          },
          {
            text: "I think uploadable fonts and color customization are a must in every Concat update to make it usable professionally.",
            source: "GitHub, 2026",
            url: "https://github.com/jub0t/Concat/discussions/1015",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can Concat make captions without the internet?",
            a: "**Yes, after one download.** You pick a caption tool between 78 and 488 MB, and the bigger ones are more accurate. After that, Concat’s guide says it works offline.",
            sources: [
              [
                "Concat on captions",
                "https://concatapp.com/guides/auto-captions",
              ],
              [
                "Concat on what it needs",
                "https://concatapp.com/guides/system-requirements",
              ],
            ],
          },
          {
            q: "Is Concat ready for client videos?",
            a: "**It depends on your deadline.** One person who edits for clients says it still needs better control of fonts and colors. Use it when there’s time to redo the job somewhere else.",
            sources: [
              [
                "A user on fonts in Concat",
                "https://github.com/jub0t/Concat/discussions/1015",
              ],
              [
                "A user on failed exports",
                "https://github.com/jub0t/Concat/issues/765",
              ],
            ],
          },
          {
            q: "Will Concat open on my Mac?",
            a: "**Yes, but your Mac may refuse the first time.** The app isn’t signed with Apple, and our copy failed the Mac’s own check. Its makers give a one-line command to paste into Terminal if that happens.",
            sources: [
              [
                "Concat’s documentation",
                "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
              ],
            ],
          },
        ],
      },
    },
    kdenlive: {
      intro:
        "Kdenlive is a full desktop editor from the KDE community, used for everything from quick cuts to documentaries.",
      unique:
        "Kdenlive gives you **far more control than CapCut**, and none of it costs extra.",
      good: "Color work is where Kdenlive stands out, with **proper color wheels and live scopes next to the picture**. Captions get their own track, so you can see every line against the sound and fix one without disturbing the rest. It also saves timelines in a format other editors can open.",
      bad: "**Kdenlive takes time to learn.** A CapCut user will miss templates and one-tap styles, and simple jobs can mean hunting through panels. Stability divides people, so keep its automatic backups switched on.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          caption: "Kdenlive. A travel film with titles, crossfades and music.",
        },
        {
          src: "/store-preview/guides/capcut/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          caption: "Kdenlive. Color controls and scopes beside the shot.",
        },
        {
          src: "/store-preview/guides/capcut/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          caption: "Kdenlive. Captions beside the picture and on the timeline.",
        },
      ],
      review: {
        intro:
          "Kdenlive is a proper editing desk, with your clips in one corner, the picture in another and a stack of tracks underneath. It asks more of you than CapCut on day one. Later, that’s what you’ll like about it.",
        good: [
          "**You won’t outgrow it.** One person has cut a handful of documentaries a year with it for seven years.",
          "**Nothing is locked.** One user who learned on Premiere loves that everything they need is free, including the 4K exports some simple editors charge for.",
          "**Late captions are easy to catch.** Your captions sit on their own track, right above the sound.",
        ],
        bad: [
          "**Effects can make it stutter.** One Linux user found that even basic ones turned playback into a slideshow, on a computer that ran Windows editors smoothly. Lighter copies of your clips, called proxies, are the usual fix.",
          "**It still crashes for some people.** The person who learned on Premiere ran into crashes and damaged backups while making one video. Keep a second copy of your project somewhere else.",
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
            text: "My only issue with the tool right now is crashing and corrupted backups which happened a few times on the video I edited a few weeks ago.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47816492",
            kind: "bad",
          },
          {
            text: "Kdenlive on Linux is mostly ok but even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49624068",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is Kdenlive hard to learn after CapCut?",
            a: "**It depends on how much you want to do.** Cutting and moving clips is mostly a piece of cake, one basic user says, but audio glitches made it unusable for them. Someone who came from CapCut missed how smooth it was, but was getting the hang of Kdenlive.",
            sources: [
              [
                "Kdenlive reviews in the Linux app store",
                "https://odrs.gnome.org/1.0/reviews/api/app/org.kde.kdenlive.desktop",
              ],
              [
                "Someone who moved from CapCut",
                "https://news.ycombinator.com/item?id=46458640",
              ],
            ],
          },
          {
            q: "Does Kdenlive export as quickly as other editors?",
            a: "**No, not in one person’s test.** A 10-minute video took them almost 20 minutes in Kdenlive on Linux, and under a minute and a half in DaVinci Resolve. Start your export before dinner, not before a deadline.",
            sources: [
              [
                "One person’s export times",
                "https://bsky.app/profile/baltmatrix.bsky.social/post/3mqikboqn522t",
              ],
            ],
          },
        ],
      },
    },
    shotcut: {
      intro:
        "Shotcut is a straightforward desktop editor from one of the people who created MLT, the engine it shares with Kdenlive.",
      unique:
        "Shotcut is good for **steady, unfussy editing on an older computer**.",
      good: "Shotcut opens almost any file and starts cutting without an import step. **Speech to text, text to speech, stabilizing and object tracking are all built in**, and it can even run from a USB drive.",
      bad: "**Nearly everything in Shotcut is a filter**, including text, size and position, which takes some getting used to after CapCut. It comes with a small library of animated text, transitions and graphics, but no whole-video templates.",
      slides: [
        {
          src: "/store-preview/guides/capcut/maker-shotcut.webp",
          alt: "Shotcut 26.9.27 with a mosaic filter, a preview and a four-track timeline",
          caption:
            "Shotcut. Filters on the left, the preview in the middle and the timeline below. Picture by Shotcut.",
          source: "https://www.shotcut.org/blog/new-release-26.9.27/",
        },
      ],
      review: {
        intro:
          "Shotcut keeps things plain. You open a clip, cut it, and add whatever it needs from a list of filters. Finding your way around takes a while, and then you can get on with your video.",
        good: [
          "**It’s kind to old computers.** One person edits full HD video on a laptop that’s more than ten years old, and says it’s stable. Another used it on a 2014 MacBook Pro.",
          "**You can run a channel on it.** One person has made more than 150 YouTube videos with it. They said in 2022, on an older version, that crashes were extremely rare.",
          "**There’s less to learn than in Kdenlive.** Someone who’s used both finds Shotcut simpler and friendlier, though it does less.",
        ],
        bad: [
          "**Nobody shows you around.** One beginner had no idea what they were looking at. Watch a tutorial before you open your own footage.",
          "**Text and effects can bog it down.** One person saw blurry, stuttering playback once they added either, and tells others to save every five minutes.",
        ],
        quotes: [
          {
            text: "More importantly, Shotcut worked well on my 2014 Macbook Pro with 8GB RAM and 128GB storage.",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31684394",
            kind: "good",
          },
          {
            text: "Shotcut has a simpler, more user-friendly UI than kdenlive and also seems to be a bit more stable/performant.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47816252",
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
            q: "Should I choose Shotcut or Kdenlive?",
            a: "**It depends on how far you want to go.** One person who’s used both calls Shotcut simpler and a bit steadier, and says Kdenlive has more features. They suggest trying both, and so do we.",
            sources: [
              [
                "Someone who’s used Premiere, Kdenlive and Shotcut",
                "https://news.ycombinator.com/item?id=47816252",
              ],
            ],
          },
          {
            q: "Does it matter which Shotcut download I use on Linux?",
            a: "**Yes, it can.** One regular user says the AppImage fixed most of the trouble they had with the Flatpak version.",
            sources: [
              [
                "A regular Shotcut user on Linux",
                "https://news.ycombinator.com/item?id=49509449",
              ],
            ],
          },
        ],
      },
    },
    filmcraft: {
      intro:
        "FilmCraft is a professional desktop editor with the panels and shortcuts of Premiere Pro.",
      unique:
        "FilmCraft is **a step up in control from CapCut**, and it supports more timeline formats than anything else here.",
      good: "Zooms and movement are easy to refine in FilmCraft because **each animation has a speed curve you can shape by hand**. It has a complete color panel, a real audio mixer, and support for the main formats editors use to pass projects around.",
      bad: "**FilmCraft is early software**, and its makers call it an alpha. The current release can’t caption speech for you, though newer test builds can, its templates only cover titles and graphics, and people report slow exports and frozen previews.",
      slides: [
        {
          src: "/store-preview/guides/capcut/maker-filmcraft.webp",
          alt: "FilmCraft editing an Apollo 11 documentary, with keyframes, a preview, color controls and a timeline",
          caption:
            "FilmCraft. An Apollo 11 film with captions, keyframes and color controls. Picture by FilmCraft, footage by NASA.",
          source:
            "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md",
        },
      ],
      review: {
        intro:
          "FilmCraft looks and works like Premiere, with panels on every side and a timeline of tracks below. It’s the biggest jump from CapCut on this page. It’s also very new, and people run into that quickly.",
        good: [
          "**Simple videos do get finished.** One person got through a basic edit on their first try, after trouble with two other editors.",
          "**What you learn carries over.** One person said the controls felt familiar from Premiere, so time spent here isn’t wasted if you move to Premiere one day.",
          "**An AI assistant can run it.** One person films their phone screen, then has Claude Code put the product video together in FilmCraft.",
        ],
        bad: [
          "**Exports can crawl.** Several people complain about this. For one, a single minute of video with blur and other effects took far longer than they expected.",
          "**Long or heavy clips can crash it.** A two-hour clip did it for one person, and 4K HDR footage for another.",
          "**There’s no shortcut to a good-looking post.** It has title templates, but no whole-video ones, and the current release can’t caption speech. Coming from CapCut, that’s a lot of new work at once.",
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
            q: "Should I go straight from CapCut to FilmCraft?",
            a: "**No, not unless you want to learn Premiere’s way of working.** Its makers still call it an alpha and say it’s about 56% ready for real work. Concat is closer to what you know, and Kdenlive is further along.",
            sources: [
              [
                "FilmCraft on what works today",
                "https://github.com/storytold/filmcraft#status",
              ],
            ],
          },
          {
            q: "Does FilmCraft use my graphics card to export?",
            a: "**It depends on your computer.** Its makers say the card can help write the finished file on many computers, but color and export rendering still run on the processor. Time a short clip before you plan your day around it.",
            sources: [
              [
                "FilmCraft on what works today",
                "https://github.com/storytold/filmcraft#status",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "concat",
      name: "Concat",
      icon: "concat.png",
      href: "https://concatapp.com/",
      action: "Visit Concat",
    },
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
    heading: "Can I bring my CapCut projects with me?",
    body: "**Plan on leaving them behind.** None of the four says it can open a CapCut project, and we found no way to export the edit itself. Finish anything in progress there, or export it as a video and carry on from the finished picture. Cuts, text and effects will be baked in.\n\nBring your original clips, photos and music, and keep them in a folder outside CapCut. CapCut’s desktop app can often save the captions it made for you as an SRT file, and all four alternatives can read one. Captions you imported or typed as plain text may be left out.\n\nYou’ll rebuild templates, effects and text animations. Songs from CapCut’s library are licensed for use inside it, so choose new music too.",
    evidence: {
      label: "How CapCut saves captions",
      href: "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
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
