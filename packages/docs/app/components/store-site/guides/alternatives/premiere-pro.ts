import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premiereProAlternatives: AlternativesGuide = {
  slug: "premiere-pro",
  lead: "Premiere Pro is where a lot of editors grew up. Your habits live there, your clients send projects from there, and your After Effects work is tied to it. So is a subscription, whether you cut a film this month or not.",
  overview:
    "These three editors are free, open source and run on Windows, Mac and Linux. **The real question isn’t whether they can cut a video. It’s how much of your current work comes with you.**",
  original: {
    intro:
      "Premiere Pro, which Adobe now simply calls Premiere, is a professional video editor.",
    unique:
      "Premiere Pro’s biggest pull is **how it works with Adobe’s other apps**, especially After Effects.",
    good: "You can **link Premiere directly to After Effects**. One freelancer says nothing else shares projects between apps like Adobe does, though others found the link unreliable. Premiere also gives you a way out, because it can send a timeline to other editors as Final Cut Pro XML, AAF or OpenTimelineIO.",
    bad: "**Premiere Pro is a subscription, and that’s a big reason people leave.** Crashes and lost work are the complaints that sting most.",
    slides: [
      {
        src: "/store-preview/guides/premiere-pro/premiere-pro-window.webp",
        alt: "A short test video open in Premiere Pro, with the project panel at the lower left and the timeline at the bottom",
        caption: "Premiere Pro with a short test video open.",
        width: 1800,
        height: 1103,
      },
    ],
    review: {
      intro:
        "Premiere fills the screen with panels, and at first it’s a bit of a beast. Then you arrange it around the way you work. If you spend your day moving between Photoshop, After Effects and a timeline, Premiere is built to sit between them.",
      good: [
        "**Your Adobe files talk to each other.** One freelancer who uses seven Adobe apps says nothing else does this. Another, who makes university videos, dislikes the subscription but says Premiere fits well with Photoshop and After Effects.",
        "**It can carry a weekly workload.** One person edits several webinars and interviews a week from their own templates, and says it runs with zero issues on their MacBook Pro.",
        "**You can learn it as you go.** One first-timer had never opened it, asked ChatGPT how to do everything, and finished a demo video in a couple of days.",
      ],
      bad: [
        "**You can lose work.** One editor opened a short film after a crash and three months of edits were gone. Save copies under new names, and don’t rely on autosave alone.",
        "**You’re renting it.** It’s $22.99 a month on a yearly plan in the US. One person found their costs far too high for the quality, and was asked for a cancellation fee, which Adobe waived when they pushed back.",
        "**Your computer makes a big difference.** One person had no end of trouble on an older Intel Mac, then not a single crash in a year on a newer one.",
      ],
      quotes: [
        {
          text: "No, there is no competition if you need compatible project between different programs (dynamic link).",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=34721721",
          kind: "good",
        },
        {
          text: "I cut out Adobe to cut costs and I miss it.",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=25029091",
          kind: "good",
        },
        {
          text: "The frustration of Premiere's instability was the main thing that drove me to open-source software.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47816252",
          kind: "bad",
        },
        {
          text: "…Premiere Pro kept crashing frequently and was a bit tedious to use for simple tasks.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49508384",
          kind: "bad",
        },
      ],
      link: [
        "Visit Adobe Premiere",
        "https://www.adobe.com/products/premiere.html",
      ],
      questions: [
        {
          q: "Can I try Premiere for free?",
          a: "**Yes, for seven days.** The trial is the full app. It turns into a paid plan unless you cancel, so set a reminder.",
          sources: [
            [
              "Adobe’s Premiere plans",
              "https://www.adobe.com/products/premiere/plans.html",
            ],
          ],
        },
        {
          q: "Is Premiere too much for simple videos?",
          a: "**It depends on where you’re headed.** One person who used it for simple summer camp videos compared it to shooting a mouse with a bazooka. If you want jobs that use Premiere, it’s worth learning. If not, start with Shotcut.",
          sources: [
            [
              "Someone who made camp videos",
              "https://news.ycombinator.com/item?id=11071484",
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
        "Kdenlive is **the most settled of the three**, and it covers most of what an everyday edit needs.",
      good: "Kdenlive has the tools a working editor reaches for: multicam, slip edits, proxies, nested sequences, **color wheels with live scopes, and captions made from speech**, once you’ve installed Python and downloaded a speech file. Separate workspaces for editing, color and sound will feel familiar.",
      bad: "**Kdenlive can’t open a Premiere project, so expect to rebuild titles and effects.** We haven’t tried a Premiere timeline in it yet. We found no live link to After Effects either. Playback can stutter once you stack effects, so plan on proxies for heavy footage.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          caption: "Kdenlive. A travel film with titles, crossfades and music.",
        },
        {
          src: "/store-preview/guides/premiere-pro/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          caption: "Kdenlive. Color controls and scopes beside the shot.",
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          caption: "Kdenlive. Captions beside the picture and on the timeline.",
        },
      ],
      review: {
        intro:
          "Kdenlive is where a Premiere editor can settle in. The bins, the tracks and the two monitors are where you’d look for them, and there are separate layouts for cutting, color and sound. It’s rougher around the edges, and it’s free.",
        good: [
          "**The basics aren’t locked.** Someone who learned on Premiere says it does everything they need for free, including 4K exports.",
          "**It’s fit for long work.** Another has cut a handful of documentaries a year with it for seven years.",
          "**You can leave Windows too.** It runs on Linux, and one person there says it made them love editing again.",
        ],
        bad: [
          "**Effects can make it stutter.** One Linux user found that even basic ones turned playback into a slideshow, on a computer that ran Windows editors smoothly. Lighter copies of your clips, called proxies, are the usual fix.",
          "**Exporting can take a while.** One person’s 10-minute video took almost 20 minutes on Linux, and under a minute and a half in DaVinci Resolve.",
          "**It still crashes for some people.** The same person who learned on Premiere ran into crashes and damaged backups while making one video. Keep a second copy of your project.",
        ],
        quotes: [
          {
            text: "…I've had significantly fewer lost-work incidents with kdenlive than I did with Premiere Pro.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47816252",
            kind: "good",
          },
          {
            text: "it's actually pretty livable once you set it up properly",
            source: "Bluesky, 2026, on leaving Premiere",
            url: "https://bsky.app/profile/aftii.gay/post/3mvtdx4al6c2a",
            kind: "good",
          },
          {
            text: "Kdenlive hits the perfect sweet spot for me.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47815642",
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
            q: "Is Kdenlive more stable than Premiere?",
            a: "**It depends who you ask.** One person has lost far less work since switching. Another found the two about the same in 2022: usable, as long as you save often.",
            sources: [
              [
                "Someone who’s used Premiere, Kdenlive and Shotcut",
                "https://news.ycombinator.com/item?id=47816252",
              ],
              [
                "A user on Kdenlive and Premiere",
                "https://news.ycombinator.com/item?id=31703007",
              ],
            ],
          },
          {
            q: "Can I send a Kdenlive timeline to someone who uses Premiere?",
            a: "**It depends, so test one first.** Kdenlive saves OpenTimelineIO. Adobe’s page says Premiere can export it, but we haven’t confirmed that Premiere opens it. In our test the cuts and crossfades survived, the effects were dropped and the titles came through empty. We opened it with FilmCraft’s command-line tool, not in Premiere.",
            sources: [
              [
                "Kdenlive on its file menu",
                "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
              ],
              [
                "Adobe on exporting timelines",
                "https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/projectconverter",
              ],
            ],
          },
        ],
      },
    },
    filmcraft: {
      intro:
        "FilmCraft is a new desktop editor built to feel like Premiere, down to the panels, tools and shortcuts.",
      unique:
        "FilmCraft is **the easiest place for your hands to land**, and the least finished.",
      good: "In FilmCraft, ripple, roll, slip and slide all work the way you expect, along with multicam, nesting, a complete color panel and **a mixer that records your fader moves**. It also reads the three timeline formats Premiere can send.",
      bad: "**FilmCraft’s makers call it an alpha and put it at about 56 percent ready for real work.** The current release can’t open Premiere projects, host audio plug-ins or caption speech. Newer test builds add captions and list a partial project import, which we haven’t tried. Color grading and export still run mostly on the processor, so long timelines and big footage slow it down.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/maker-filmcraft.webp",
          alt: "FilmCraft editing an Apollo 11 documentary, with keyframes, a preview, color controls and a timeline",
          caption:
            "FilmCraft. An Apollo 11 film with captions, keyframes and color controls. Picture by FilmCraft, footage by NASA.",
          source:
            "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md",
        },
      ],
      review: {
        intro:
          "FilmCraft copies Premiere’s panels, tools and shortcuts. The surprise comes later, when a button does nothing or a long clip brings it down. It’s only a few months old.",
        good: [
          "**The controls feel familiar.** One person who finished a group video said they felt like Premiere’s. Another, who lost Adobe at work, found it easy to move over.",
          "**It suits short, simple jobs.** One person had no trouble with simple cuts, and another replaced and synced the sound, then finished a simple export.",
          "**An AI assistant can run it.** One person films their phone screen, then has Claude Code put the product video together in FilmCraft.",
        ],
        bad: [
          "**Long or heavy clips can crash it.** A two-hour clip did it for one person, and 4K HDR footage for another.",
          "**Exports can crawl.** Several people complain about this. Its makers say color and export rendering still run on the processor.",
          "**Your plug-ins won’t come with you.** It can’t load audio or effects plug-ins yet, so check which ones your usual look and sound depend on.",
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
            q: "Is FilmCraft ready to replace Premiere?",
            a: "**No, not for everything.** Its makers call it an alpha and say it’s about 56% ready for real work. One person has finished professional jobs with it despite the bugs, but another decided to keep paying for a different editor.",
            sources: [
              [
                "FilmCraft on what works today",
                "https://github.com/storytold/filmcraft#status",
              ],
              [
                "Someone who finished paid work in FilmCraft",
                "https://www.reddit.com/r/ArtCraftAI/comments/1xodxz0/comment/19s6vmn93g7hf/",
              ],
              [
                "Someone who kept their old editor",
                "https://www.reddit.com/r/nairobitechies/comments/1x4g1fz/comment/pgw2kha/",
              ],
            ],
          },
          {
            q: "Which file should I export from Premiere for FilmCraft?",
            a: "**It depends on what you need to keep, but start with Final Cut Pro XML.** In our command-line test it kept cuts, crossfades, speed and sound levels, while AAF lost the speed change and the color. Both lost the title. That was FilmCraft’s own file. We haven’t tried one from Premiere.",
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
      unique:
        "Shotcut is for people who want to **cut and deliver**, without a studio’s worth of panels.",
      good: "Shotcut opens almost any file with no import step, and mixes sizes and frame rates on one timeline. **Speech to text, stabilizing, object tracking, color wheels and scopes are all built in**, and it handles 10-bit video from start to finish.",
      bad: "**Shotcut is an island.** It can send another editor a basic list of cuts, but can’t open a timeline from anywhere else. Text, size and position are all filters, which feels slow if you’re used to an effect controls panel.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/maker-shotcut.webp",
          alt: "Shotcut 26.9.27 with a mosaic filter, a preview and a four-track timeline",
          caption:
            "Shotcut. Filters on the left, the preview in the middle and the timeline below. Picture by Shotcut.",
          source: "https://www.shotcut.org/blog/new-release-26.9.27/",
        },
      ],
      review: {
        intro:
          "Shotcut strips editing back to clips, cuts and a list of filters. After Premiere it can feel like you’ve lost half the buttons. For a talking head, a tutorial or a family video, you may not need them.",
        good: [
          "**You can run a channel on it.** One person has made more than 150 YouTube videos with it. They said in 2022, on an older version, that crashes were extremely rare.",
          "**It’s kind to old computers.** Another edits full HD video on a laptop that’s more than ten years old, after moving from professional software that needed far more power.",
          "**It’s simpler than Kdenlive.** Someone who left Premiere and has used both prefers Shotcut, though it does less.",
        ],
        bad: [
          "**It takes some getting used to.** That YouTuber says the layout isn’t intuitive and the basics took quite a while.",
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
            q: "Can Shotcut handle paid work?",
            a: "**It depends on the job.** One person uses it every day for work and calls it rock solid. But if a client wants to open your timeline in Premiere, all you can send is a simple list of cuts.",
            sources: [
              [
                "Shotcut reviews in the Linux app store",
                "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
              ],
              ["Shotcut’s feature list", "https://www.shotcut.org/features/"],
            ],
          },
          {
            q: "Should I choose Shotcut or Kdenlive after Premiere?",
            a: "**It depends on what you’ll miss.** Choose Kdenlive if you use multicam or put one sequence inside another. Choose Shotcut if you mostly cut, add a title and export.",
            sources: [
              [
                "Someone who’s used Premiere, Kdenlive and Shotcut",
                "https://news.ycombinator.com/item?id=47816252",
              ],
              ["Kdenlive", "https://kdenlive.org/"],
              ["Shotcut’s feature list", "https://www.shotcut.org/features/"],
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
    heading: "Will my Premiere Pro projects open anywhere else?",
    body: "**No current release of the three opens a Premiere project file.** Newer test builds of FilmCraft list a partial import, which we haven’t tried. What moves is one timeline at a time, exported from Premiere in a format other editors read, plus your original footage.\n\nFilmCraft’s makers list Final Cut Pro XML, AAF and OpenTimelineIO. Kdenlive lists OpenTimelineIO only, and Shotcut doesn’t list opening timelines from other editors. We haven’t moved a Premiere project yet. When we opened a Kdenlive timeline with FilmCraft’s command-line tool, the cuts and crossfades came through, and the titles were empty.\n\nExpect to redo titles, motion graphics, color and effects. **Finish the jobs you have in Premiere, and start the next one somewhere new.**",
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
