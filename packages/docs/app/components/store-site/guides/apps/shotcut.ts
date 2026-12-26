import { clipSlide, shotcutBars } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const shotcut: AppGuide = {
  id: "shotcut",
  name: "Shotcut",
  path: "/apps/reviews/shotcut/",
  title: "Shotcut review: Is it a good free Premiere Pro alternative in 2027?",
  description:
    "Shotcut suits people who make their own tutorials, talking heads and family films. Keep Premiere Pro if people send you its projects or you use several cameras.",
  intro:
    "Not every video needs Premiere Pro. If yours are mostly one person talking, a screen recording or a family trip, Shotcut might be all the editor you need. The question is how much you’d miss on the days when a project gets bigger.",
  edition: "December 2026 · Shotcut 26.11.15 for Mac, Windows and Linux",
  choice: "A free, open-source Premiere Pro alternative for simple videos",
  reason:
    "Shotcut covers cutting, titles, captions and color without a subscription. It suits people who finish their own videos and don’t trade projects with other editors.",
  window: {
    src: "/store-preview/guides/premiere-pro/main-shotcut.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in Shotcut, with a contrast filter on the left, a snowy fjord with the title Arctic Norway in the preview, and titles, footage and music on the timeline",
  },
  slides: [
    {
      src: "/store-preview/guides/capcut/color-shotcut.webp",
      alt: "Shotcut with its color tools beside a frozen waterfall",
      credit: {
        text: "Footage by anotherview, CC BY 3.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    clipSlide(shotcutBars),
  ],
  verdict: {
    intro:
      "Shotcut suits tutorials, interviews and family films you’ll finish yourself. Sharing an editable project with someone who uses another editor is harder.",
    good: [
      "**You can open a clip and start cutting.** Shotcut’s feature list describes editing without an import step and mixing sizes and frame rates on one timeline.",
      "**Captions are included.** Its makers say Shotcut can listen to your video and write them on your own computer, once you’ve downloaded a speech file. You can fix the words, then burn them into the picture or save them as a separate file.",
      "**It helps you balance the sound.** Two tools added in late 2026 do some of the work, according to Shotcut’s makers. One lowers the music when the tracks above it get loud, such as when someone speaks. The other suggests levels for each track, and you choose which suggestions to accept.",
    ],
    bad: [
      "**Your Premiere Pro projects won’t open.** We found no way to import an editable timeline from Premiere either. Finish the work you’ve started in Premiere before you move.",
      "**Close your project before you quit.** On our Mac, Shotcut crashed every time we quit with a project open, though our saved work was intact. It didn’t crash when we closed the project first. Other people’s reports are mixed: one reviewer had frequent freezes and crashes, while another described a stable edit at 1080p and 60 frames per second. Save often.",
      "**The first day can be confusing.** Text, size, position and color are all filters, so you have to know what to look for. One reviewer suggested looking up a tutorial for the task at hand. Ready-made titles are thin too. In 2024, before Shotcut added its small library, someone who came from Final Cut Pro was making theirs elsewhere.",
    ],
  },
  headline: "What does Shotcut feel like after Premiere Pro?",
  body: "**You’ll know the timeline, but you’ll miss some of the tools around it.** Shotcut has stacked tracks, trimming, markers and many of the usual keys, including J, K and L to play and I and O to mark a clip. **Shotcut uses filters for everything from zooming in to correcting color and cleaning up a voice.** A title can be a filter on a clip or a text clip of its own, and version 26.8 added a small library with some animated text.",
  result:
    "Premiere Pro can show the original clip and the finished edit side by side. In Shotcut you have to switch between them. You can save your own workspace layout.",
  snag: "Slip and slide tools are still on the makers’ to-do list, so changing which part of a shot plays without moving it takes extra steps. You can still drag a cut between two clips, and close the gap as you trim.",
  comparison: "Features",
  tradeoff:
    "**On paper, Shotcut covers most of a simple edit:** captions, color wheels, steadying shaky shots, animated zooms and loudness meters. **Its gaps show up on bigger jobs.** It has no multicam editing and can’t cut a person out without a green screen. Each track has a volume slider, but we found no way to record the moves you make on it. For color, there are wheels and scopes, but curves are still on the makers’ to-do list.",
  notes: {
    prproj:
      "None of the three Premiere Pro projects we tried on Linux opened in Shotcut. Its code has no importer for them.",
    exchange:
      "Shotcut can export a basic list of cuts as an EDL. The EDL, OpenTimelineIO and two XML files we tried on Linux didn’t open as edits.",
    captions:
      "Premiere Pro transcribed speech, with some corrections needed. Shotcut’s release notes describe downloading a speech model in the app. We didn’t try transcription in Shotcut.",
    steady:
      "Shotcut lists a stabilization filter. We didn’t test it on shaky footage.",
    cutout:
      "Premiere Pro outlined a person on one frame. We didn’t test tracking. We found no automatic cutout filter in Shotcut.",
    mixer:
      "Shotcut has a volume slider for each track. Its guide describes setting volume changes point by point. We found no way to record fader moves.",
    loudness:
      "Shotcut lists an audio loudness scope. We found the loudness controls in Premiere Pro but didn’t measure a mix.",
    srt: "We imported and exported SRT files in Premiere Pro. Shotcut lists SRT support in its documentation.",
  },
  compatibility: {
    heading: "Can I bring my Premiere Pro projects with me?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Before you leave Premiere, export a high-quality movie of every project and keep the original footage beside it.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Premiere Pro project",
          cells: [
            { status: "missing", text: "Not supported on Linux" },
            "Shotcut’s code has no importer for them, and the public sample projects we tried didn’t open.",
          ],
        },
        {
          app: "Final Cut Pro 7 XML, FCPXML, OpenTimelineIO or EDL",
          cells: [
            { status: "missing", text: "None opened as an edit" },
            "We tried one of each in Shotcut 26.11.15 on Linux. Shotcut’s maker lists EDL and OpenTimelineIO import as future work. For now, plan on bringing only your footage and finished videos.",
          ],
        },
        {
          app: "Shotcut EDL into Premiere",
          cells: [
            { status: "unknown", text: "Limits reported by its makers" },
            "Shotcut’s makers say Premiere can read it, with limits. It covers one video track and usually leaves out titles, effects, color and speed changes. We haven’t tried one in Premiere, so check it against a reference movie.",
          ],
        },
      ],
    },
    body: "**Keep everything in one folder.** A Shotcut project only points to your clips and does not contain them, so moving the project alone leaves the footage behind.",
    evidence: {
      label: "The file types Shotcut’s video engine recognizes",
      href: "https://github.com/mltframework/mlt/blob/2a51ed9cca0b7edca5f1c34749bad67b76b0051a/src/modules/core/loader.dict",
    },
  },
  takeaway:
    "**Choose Shotcut if you make your own videos from start to finish.** It’s a good fit for tutorials, talking heads, school projects and family films. Make one short video in it, watch the whole export, and only then cancel anything.\n\n**Stay with Premiere Pro if other people send you projects**, if you film with several cameras, or if your titles and graphics come from After Effects. **Stay with Final Cut Pro if you rely on its magnetic timeline**, its multicam or its footage search. If you want a free editor with multicam, Kdenlive’s manual describes switching angles during playback, but we haven’t tried it.",
  feedback:
    "Most of Shotcut’s user feedback comes from Linux app store reviews and Hacker News.",
  method: [
    [
      "Premiere Pro is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We opened three finished projects in Shotcut’s window on a Mac and looked through its menus, tools and filters. We haven’t edited a whole film in it by hand. We tried the seven files in Shotcut 26.11.15 on Linux, and the Final Cut Pro 7 XML again on Windows. Open File turns that one away, because ",
      {
        text: "Shotcut’s code accepts only its own kind of XML",
        href: "https://github.com/mltframework/shotcut/blob/a95318e778bb1552118c0e7087012b24cae7bddc/src/mltxmlchecker.cpp#L131-L166",
      },
      ". The rest comes from Shotcut’s ",
      {
        text: "feature list",
        href: "https://www.shotcut.org/features/",
      },
      ", its documentation and its ",
      {
        text: "road map",
        href: "https://github.com/mltframework/shotcut_web/blob/d6d4f478fa59abfd8ca727f6bd737f58280228c4/roadmap.md",
      },
      ". That includes captions, automatic ducking, the Audio Mixing Assistant, Reframe and the list of cuts, none of which we ran ourselves. We ran Motion Tracker on one clip, but didn’t attach any text to it.",
    ],
    [
      "We saw the scopes and track volume controls in Shotcut on a Mac. We checked the color wheels in the documentation.",
    ],
    [
      "We timed exports in Shotcut 26.11.15 and Final Cut Pro 13.0.1 on one M5 Pro MacBook Pro in December 2026, three rounds each. We prepared the test projects beforehand. These projects are for speed only. They say nothing about how well files move between apps. ",
      {
        text: "See how we timed them",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/video-speed.md",
      },
      ".",
    ],
    [
      "Other people’s crash reports come from public posts and reviews. One group of them only covers Linux, so Linux may look worse than it is.",
    ],
    [
      "In Premiere Pro 27.0.1, we made captions from speech, imported and exported a caption file, used the color wheels, set a keyframe on a clip’s size and cut out a person on one frame. We found its multicam, trimming, nesting, proxy, stabilizing, loudness and recording mixer tools, but didn’t run them. Each row links to a public source, mostly Adobe or Frame.io, which Adobe owns.",
    ],
  ],
  original: "premiere-pro",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "can-you-trust-shotcut-with-a-long-project",
      heading: "Can you trust Shotcut with a long project?",
      blocks: [
        {
          text: [
            "**Try a short project first.** We haven’t edited a full film by hand in Shotcut. One reviewer reported stuttering when playing a clip with text or an effect.",
          ],
        },
        {
          text: [
            "Shotcut’s public code shows it keeps a recovery copy as you work and offers it when you reopen a project after a crash. It also keeps an older copy about once a day, **but only when you save.** Change Backup to Hourly in the settings and save often, so you have something recent to go back to.",
          ],
        },
        {
          text: [
            "**Close your project before quitting.** On a Mac mini M4 running macOS 26.6.2, Shotcut 26.11.15 crashed all 13 times we quit with a clip project open. Our saved work was intact. When we closed the project first, it crashed in none of 11 tries.",
          ],
        },
        {
          text: [
            "Keep a separate copy of your project and its footage. We didn’t test whether Shotcut could recover a long edit after a crash.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "sound",
      heading: "Can Shotcut keep music from drowning out a voice?",
      blocks: [
        {
          text: [
            "Its makers say yes. Put the voice on a track above the music, then switch on automatic ducking for the music track. Shotcut turns the music down when the tracks above it get loud and brings it back afterwards. Keep noisy clips off those tracks, or they’ll lower the music too. If you’re not sure about the levels, the Audio Mixing Assistant asks what each track is for and lists the changes it suggests. We haven’t tried either one.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail:
                "a volume slider on each track, with a peak meter at the right",
              src: "/store-preview/guides/premiere-pro/audio-shotcut.webp",
              alt: "Shotcut with its audio layout open",
              width: 3200,
              height: 2000,
            },
            {
              label: "Premiere Pro",
              detail: "track mixer, with ducking on the right",
              src: "/store-preview/guides/shotcut/audio-premiere-pro.webp",
              alt: "Premiere Pro with its track mixer open and ducking controls for the music",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "**You stay in charge of the mix.** Uncheck any suggestion you don’t like before Shotcut changes anything.",
          ],
        },
        {
          text: [
            "**Premiere Pro still gives you more control.** Adobe describes recording fader moves during playback, and we found no way to do that in Shotcut. For detailed repairs to a recording, Shotcut’s own makers send you to Audacity, a free sound editor.",
          ],
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0. Music: ",
        {
          text: "Frost Waltz",
          href: "https://incompetech.com/music/royalty-free/licenses/",
        },
        " by Kevin MacLeod, CC BY 4.0.",
      ],
    },
    {
      kind: "story",
      id: "vertical",
      heading: "Can Shotcut turn a wide video into one for TikTok or Reels?",
      blocks: [
        {
          text: [
            "Yes, according to ",
            {
              text: "its documentation",
              href: "https://forum.shotcut.org/t/reframe-output-video-filter/45832",
            },
            ", with one tall frame over the whole video. Choose Reframe when you export, pick the 9:16 shape and slide the frame over the part you want to keep. You can also move it as the film plays.",
          ],
        },
        {
          text: [
            "**Your wide version stays as it was.** Switch Reframe off and you can export that too.",
          ],
        },
        {
          text: [
            "**Shotcut won’t find the subject for you.** Check every shot yourself, or have the frame follow something you’ve tracked. The frame stays one size for the whole video. Shotcut’s guide says Reframe is unavailable in Linear 10-bit GPU/CPU mode. If you only need a vertical version, start with a vertical project instead.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail:
                "a vertical project, with a wide clip enlarged to fill it",
              src: "/store-preview/guides/shotcut/vertical-shotcut.webp",
              alt: "A tall video of an aurora in Shotcut, with the words This is what aurora looks like from above",
              width: 3200,
              height: 2000,
            },
          ],
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Alexander Gerst’s Earth timelapses",
          href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
        },
        ", European Space Agency, CC BY-SA 3.0 IGO. Music: ",
        {
          text: "Frost Waltz",
          href: "https://incompetech.com/music/royalty-free/licenses/",
        },
        " by Kevin MacLeod, CC BY 4.0.",
      ],
    },
    {
      kind: "story",
      id: "tracking",
      heading: "Can text follow something moving in Shotcut?",
      blocks: [
        {
          text: [
            "Yes, according to ",
            {
              text: "its documentation",
              href: "https://forum.shotcut.org/t/motion-tracker-video-filter/40784",
            },
            ". Draw a box around the thing you want to follow and let Shotcut study the clip. We ran Motion Tracker on one clip. The guide says you can load that movement into a text filter so the words travel with it. We didn’t try that step. The same movement can guide a mask or a picture you’ve placed on top.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail: "the green box is following the cabin",
              src: "/store-preview/guides/shotcut/tracking-shotcut.webp",
              alt: "Shotcut’s Motion Tracker, with a green box over a red cabin beside a snowy stream",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "**You only track once.** Several things can use the same movement, so a name and an arrow can follow the same person.",
          ],
        },
        {
          text: [
            "**Leave the small fixes for last.** If you adjust the movement by hand and then load the track again, your adjustments are lost.",
          ],
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0. Music: ",
        {
          text: "Frost Waltz",
          href: "https://incompetech.com/music/royalty-free/licenses/",
        },
        " by Kevin MacLeod, CC BY 4.0.",
      ],
    },
    {
      kind: "story",
      id: "multicam",
      heading: "Can Shotcut edit an interview filmed with two cameras?",
      blocks: [
        {
          text: [
            "Not the way Premiere Pro does. Shotcut’s feature list describes aligning clips by sound. We found no multicam switcher, so you cut between angles by hand on separate tracks. That’s fine for a short interview. If you film with several cameras every week, stay with Premiere Pro. Kdenlive’s manual describes switching between angles during playback, but we haven’t tried it.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Can Shotcut add captions automatically?",
      "Its documentation says yes. Open Subtitles on the timeline and choose Speech to Text. Since July 2025, the speech model has been a separate download. You can get it from the Speech to Text dialog. Check the words and timing before you export. You can also bring in a caption file you already have.",
      "Shotcut’s speech model download",
      "https://www.shotcut.org/blog/new-release-250726/",
    ],
    [
      "Is Shotcut really free, even for paid work?",
      "Yes. Shotcut is open source, and its makers say you can use it for any purpose, including commercial work. It doesn’t need to go online to activate or check a subscription. Premiere Pro costs $22.99 a month in the US on a yearly plan.",
      "Shotcut’s answers on cost and privacy",
      "https://www.shotcut.org/FAQ/",
    ],
    [
      "What kind of computer does Shotcut need?",
      "Shotcut runs on Windows 10 or 11, macOS 12 or later, and most recent versions of Linux. Its makers list 8 GB of memory and four processor cores as the minimum for HD video, or 16 GB and eight cores for 4K. If your Mac is stuck on macOS 11, get version 24.11.17 instead.",
      "Shotcut’s system requirements",
      "https://www.shotcut.org/FAQ/",
    ],
    [
      "Should I choose Shotcut or Kdenlive?",
      "Start with Shotcut if your videos are short and simple. If you film with several cameras, Kdenlive’s manual describes switching angles during playback, but we haven’t tried it. If you move timelines between editors, check every shot, title and color. None of the 12 timelines we exported from Premiere came back right after a small edit in Kdenlive. When FilmCraft’s command-line tool opened one OpenTimelineIO export from Kdenlive, the titles were empty and the file lacked the color adjustments. One person who has used both finds Shotcut simpler and Kdenlive better equipped, and suggests trying each.",
      "Someone who has used Premiere Pro, Kdenlive and Shotcut",
      "https://news.ycombinator.com/item?id=47816252",
    ],
    [
      "Is Shotcut a good replacement for Final Cut Pro?",
      "For simple videos, yes, and it runs on Windows and Linux too. You’d lose the magnetic timeline, multicam, searching your footage by what’s in it, and cutting out a person without a green screen. Final Cut Pro can also reframe a wide shot for a phone by itself. On our Mac, exporting a five-minute film took 186 seconds in Shotcut and 43 in Final Cut Pro. The sample FCPXML file we tried on Linux didn’t open as an edit, so keep the original project.",
      "What Shotcut includes",
      "https://www.shotcut.org/features/",
    ],
    [
      "Is Shotcut safe to install?",
      "Get it from shotcut.org and stay up to date. Version 26.9 fixed security problems in the way Shotcut downloads files, and its makers want everyone to upgrade. They also say Shotcut doesn’t collect any personal information or track how you use it. The Microsoft Store version follows Microsoft’s privacy terms.",
      "The security notice for version 26.9",
      "https://www.shotcut.org/blog/new-release-26.9.27/",
    ],
  ],
};
