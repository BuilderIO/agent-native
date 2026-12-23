import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const filmcraft: AppGuide = {
  id: "filmcraft",
  name: "FilmCraft",
  path: "/apps/reviews/filmcraft/",
  title: "FilmCraft review: Can a free editor replace Premiere Pro in 2027?",
  description:
    "FilmCraft suits people who know Premiere Pro and make short videos. Keep Premiere Pro if clients send you its projects or you rely on After Effects.",
  edition:
    "Tested December 2026 · FilmCraft 0.21.1 on a Mac with Apple silicon",
  choice:
    "A free, open-source video editor for people who already know Premiere Pro",
  reason:
    "FilmCraft has the panels, tools and shortcuts you’d look for in Premiere Pro. It’s young, so give it a short video before you give it a client.",
  window: {
    src: "/store-preview/guides/filmcraft/color-filmcraft.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in FilmCraft, with color scopes on the left, a frozen waterfall in the preview and color sliders on the right",
  },
  slides: [],
  verdict: {
    intro:
      "FilmCraft looks enough like Premiere Pro that you won’t have to hunt for the timeline, the scopes or the export window. It covers an ordinary edit, from the first trim to captions you type or import. It’s also only a few months old, so make it your second editor before you make it your only one.",
    good: [
      "**Your habits carry over.** The panels, tools and shortcuts follow Premiere Pro, with separate workspaces for color, sound, captions and vertical video.",
      "**The big tools are there without a subscription.** Multicam, curves and color wheels, a sound mixer and captions burned into the picture all come in the free app.",
      "**It can save your edit for other editors.** FilmCraft saves timelines as XML, AAF or OpenTimelineIO, formats other editors use to swap timelines. We’ve only brought a timeline into FilmCraft so far, never opened one of FilmCraft’s in another editor, so test yours before you count on it.",
    ],
    bad: [
      "**It won’t turn speech into captions.** In FilmCraft 0.21.1 you type captions yourself or import a caption file, while Premiere Pro writes them from the recording.",
      "**It’s picky about footage.** FilmCraft can’t open camera RAW, and 10-bit 4:2:2 video in H.264 or HEVC, which many cameras record, needs a Mac whose chip can play it. Try one clip from every camera you own before you commit.",
      "**It’s still an alpha, and its makers say so.** People have reported crashes, slow exports and previews that freeze. Keep your original footage and a copy of every project.",
    ],
  },
  headline: "Can FilmCraft replace Premiere Pro?",
  body: "**For short, simple videos, it can. For work that pays the rent, not on its own yet.** FilmCraft puts the project bin, source and program monitors, tools and timeline where a Premiere editor expects them. There are ready-made workspaces for color, captions, sound and vertical video, so you’ll know where to look.",
  result:
    "**A saved caption stays editable after you quit, and it reaches the finished video correctly.** We checked that in the Mac app with a short clip, as both MP4 and MOV. The clip had no sound, so listen to your own export all the way through. Use the Mac app to export: MP4 failed when we tried FilmCraft in a browser. **We haven’t edited a whole film by hand in FilmCraft, so we can’t tell you how a long day in it feels.** The films pictured here were put together with its command-line tool, then opened in the app, where every frame we looked at was right.",
  snag: "**FilmCraft first came out in October 2026, and its own makers still call it an alpha.** In October they rated it about 56 percent ready for real work. **Try your own camera’s files before you promise anyone a deadline.** FilmCraft can’t open camera RAW. Many mirrorless cameras record 10-bit 4:2:2 video as H.264 or HEVC. That needs a Mac whose chip can play it, and it won’t open on Windows or Linux. ProRes and DNxHR files should open on all three. One person reported a crash with a two-hour clip, and another while loading 4K HDR footage from an XML file.",
  comparison: "Features",
  tradeoff:
    "FilmCraft covers most of an ordinary edit: trimming, multicam, color, titles, sound mixing and captions. **FilmCraft 0.21.1 can’t turn speech into captions, though, and that’s the gap many people will notice first.** It also can’t cut a person out of a shot without a green screen, which Premiere Pro now does with a click, or load the audio and effects plug-ins you’ve bought.",
  compatibility: {
    heading: "Can I bring my Premiere Pro projects with me?",
    body: "**Not the project files, but you can bring the timeline.** FilmCraft can’t open a Premiere project, so export the sequence from Premiere as XML, AAF or OpenTimelineIO first. **Try XML first, and expect to retype your titles.** In our command-line test of FilmCraft’s own XML files, the cuts, dissolves, speed changes, zooms, music level and basic color survive and titles don’t. AAF loses more. We also brought in a short OpenTimelineIO timeline from the free editor Kdenlive, using FilmCraft’s command-line tool. Every clip, crossfade and the music landed in place, but the titles had to be made again, and Kdenlive had left the color changes out of the file. We haven’t tried a timeline that came from Premiere itself. One person who did, with an early version, reported that all 70 clips of a six-minute video arrived. Finish the jobs you have open in Premiere all the same. Test builds of the next version can already bring in parts of a Premiere project, so look again when it’s out.",
    evidence: {
      label: "The timeline formats FilmCraft reads and writes",
      href: "https://github.com/storytold/filmcraft#interchange",
    },
  },
  takeaway:
    "**Choose FilmCraft if you know Premiere Pro, make short videos and want to stop paying every month.** Make one real video from start to finish, and watch the whole export before you cancel anything. **Stay with Premiere Pro if clients send you its projects**, if you rely on After Effects or plug-ins, or if a missed deadline costs you money. Coming from CapCut? You’ll have more control in FilmCraft and more to learn, and you’ll type your captions yourself or import a caption file.",
  original: "premiere-pro",
  stories: [
    {
      kind: "images",
      id: "captions",
      heading: "Can FilmCraft add captions to a video?",
      body: "**Yes, but you supply the words.** Type them in, or import a caption file, and every line appears in a list beside the picture, where you can fix the text, change the timing and choose a font. You can burn captions into the video or save them as a separate file, and both worked. What it can’t do is listen to a recording and write the captions for you, as Premiere Pro does. The makers have added that to test builds of the next version. **Check the caption setting just before you export.** When we switched formats, FilmCraft set it back to None.",
      images: [
        {
          label: "FilmCraft",
          src: "/store-preview/guides/filmcraft/captions-filmcraft.webp",
          alt: "A caption selected in FilmCraft’s list and shown over a scene of two people on a bridge",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Tears of Steel",
          href: "https://mango.blender.org/",
        },
        ", (CC) Blender Foundation, CC BY 3.0.",
      ],
    },
    {
      kind: "images",
      id: "color",
      heading: "Can FilmCraft do color grading?",
      body: "**Yes, and the tools will look familiar.** Exposure, contrast, temperature and saturation are at the top of the panel. Curves, color wheels, a tool for changing one color at a time and a vignette are below, in the order Premiere Pro uses. Each has its own switch, so you can compare before and after. The scopes sit beside the picture and show when a sky is about to lose its detail. **What you can’t do is add the grading plug-ins you’ve bought.**",
      images: [
        {
          label: "FilmCraft",
          src: "/store-preview/guides/filmcraft/color-filmcraft.webp",
          alt: "The Color workspace in FilmCraft with red, green and blue scopes beside a snowy waterfall",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0.",
      ],
    },
    {
      kind: "images",
      id: "vertical",
      heading: "Can FilmCraft make vertical videos for TikTok and Reels?",
      body: "**Yes, and there’s a workspace made for it.** The preview gets a tall panel of its own, so you can judge how the text will look on a phone. One title can mix colors. **A wide shot has to be enlarged to fill a tall frame, and you lose about two thirds of its width.** Slide each shot sideways to keep the subject in view, as in this aurora film. FilmCraft also has an Auto Reframe effect for this, which its makers call approximate. **If you’re coming from CapCut, you’ll miss its automatic captions and ready-made videos.** FilmCraft’s templates cover titles, callouts and credits.",
      images: [
        {
          label: "FilmCraft",
          src: "/store-preview/guides/filmcraft/vertical-filmcraft.webp",
          alt: "A tall video of an aurora in FilmCraft with the words This is what aurora looks like from above",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Alexander Gerst's Earth timelapses",
          href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
        },
        ", European Space Agency, CC BY-SA 3.0 IGO.",
      ],
    },
  ],
  notes: {
    prproj:
      "Export the timeline from Premiere Pro as XML first, then open that in FilmCraft.",
    exchange:
      "Titles are the first thing to go missing, so keep a list of them. We’ve brought a timeline into FilmCraft from another editor, but haven’t sent one the other way.",
    multicam: "",
    nest: "",
    captions:
      "FilmCraft 0.21.1 can’t caption speech, but test builds of the next version can. You can type captions yourself or open a caption file.",
    srt: "FilmCraft can also save the captions as a separate file beside your video.",
    cutout:
      "In Premiere Pro, click a person or object and Object Mask follows it through the shot.",
    mixer: "",
    loudness: "",
    linux:
      "FilmCraft’s Windows and Linux versions have been tested far less than the Mac one.",
  },
  studies: {},
  questions: [
    [
      "Is FilmCraft really free?",
      "Yes. FilmCraft is open source, with no subscription and no paid version to upgrade to. Premiere Pro costs US$22.99 a month in the United States on a yearly plan, so a year of it comes to about $276.",
      "Adobe’s price for Premiere",
      "https://www.adobe.com/products/premiere/plans.html",
    ],
    [
      "Is FilmCraft easy if I already know Premiere Pro?",
      "Mostly, yes. The panels, tools and workspaces are where you’d look for them, and you can change the keyboard shortcuts. One person who finished a group video in FilmCraft said the controls felt familiar from Premiere Pro. Others hit bugs, so start small.",
      "What people say about FilmCraft",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/filmcraft.md",
    ],
    [
      "Will FilmCraft lose my work if it crashes?",
      "It’s built not to. FilmCraft saves by itself and keeps a record of recent changes for recovering after a crash. We haven’t forced a crash to check, so save often and keep a second copy of anything that matters.",
      "FilmCraft on GitHub",
      "https://github.com/storytold/filmcraft",
    ],
    [
      "Does FilmCraft work on Windows?",
      "Yes, and on Linux and in a web browser too. The Mac app is the best tested of them. On Windows, some people have finished videos without trouble and others couldn’t start FilmCraft at all. Try it before you plan around it.",
      "FilmCraft’s downloads",
      "https://github.com/storytold/filmcraft/releases",
    ],
    [
      "Is FilmCraft a good replacement for Final Cut Pro?",
      "Only if you’re happy to work the way Premiere Pro does. FilmCraft uses numbered tracks, not Final Cut Pro’s magnetic timeline. It can open a timeline saved from Final Cut Pro as FCPXML, but we haven’t tried one made there.",
      "The timeline formats FilmCraft can open",
      "https://github.com/storytold/filmcraft#interchange",
    ],
  ],
  reports: [
    {
      name: "Premiere Pro",
      love: "**People love how well Premiere Pro fits with the rest of their work**, especially when a project passes between several programs.",
      miss: "**They miss being able to trust it with their work.** Crashes and lost edits hurt most, followed by the monthly bill.",
      quotes: [
        {
          text: "no competition if you need compatible project between different programs",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "I've had significantly fewer lost-work incidents with kdenlive than I did with Premiere Pro",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47816252",
        },
      ],
    },
    {
      name: "FilmCraft",
      love: "**People who like FilmCraft say it gets simple edits done.** One said the controls felt familiar from Premiere Pro, and another found it easy to go back to after losing Adobe at work.",
      miss: "**They miss exports and previews they can count on.** Slow exports come up most, then crashes and previews that freeze.",
      quotes: [
        {
          text: "I've been using filmcraft for video editing and I've had no issues",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50421733",
        },
        {
          text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50234179",
        },
      ],
    },
  ],
};
