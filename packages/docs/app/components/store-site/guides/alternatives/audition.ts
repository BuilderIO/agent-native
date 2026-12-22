import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const auditionAlternatives: AlternativesGuide = {
  slug: "audition",
  lead: "Audition lets you clean up a voice and mix it with music in the same app. Audacity has tools for steady background noise and SoundCraft has a full mixer, but **can either take an episode from a noisy recording to a finished show?**",
  overview:
    "Choose Audacity if you record and clean up voices. Choose SoundCraft if your recordings are already clean and you want to mix them properly with music. **Stay with Audition if you rescue difficult recordings for a living or trade projects with a team that uses Adobe’s apps.**",
  original: {
    intro:
      "Audition is Adobe’s audio editor for podcasts, dialogue and broadcast, on Mac and Windows. **Its strength is having the repair bench and the mixing desk side by side**, so you never leave to fix one bad word.",
    unique:
      "Audition repairs and mixes in one app. In its spectral view, you can **select a beep by time and frequency** and work on it separately from the rest of the recording.",
    good: "Audition puts noise cleanup, spectral repair and a full multitrack mixer in one app, and **it supports VST and VST3 effects**. If you edit video in Premiere Pro, it’s the audio tool made to sit beside it.",
    bad: "**Audition requires a subscription**, even if you only need it for occasional repairs. Some longtime users say they preferred earlier versions.",
    slides: [
      {
        src: "/store-preview/guides/audition/audition-main.webp",
        alt: "A narrated episode in Audition’s Multitrack view, with voice clips on one track and music on three others",
        caption:
          "A narrated episode in Audition’s Multitrack view. The pale lines across the music are its volume, dipping under the voice. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
      },
      {
        src: "/store-preview/guides/audition/audition-spectral.webp",
        alt: "Audition’s spectral view of a voice recording, with one of two bright bars selected",
        caption:
          "Audition’s spectral view shows frequency as height. We added two beeps to this narration, and they show up as bright bars you can select on their own, apart from the voice. Narration: Farthest North, LibriVox, public domain.",
      },
      {
        src: "/store-preview/guides/audition/audition-mixer.webp",
        alt: "Audition’s mixer while an episode plays, with the narrator’s meter high and the music lower",
        caption:
          "The same episode playing in Audition’s mixer, with a fader, an EQ and effects for every track. The underscore is almost silent here. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
      },
    ],
    review: {
      intro:
        "Audition lets you see a recording as well as hear it. Coughs, clicks and hums show up as marks on a picture of the sound, and you can brush them away. When it’s clean, you move to a second view and mix it with everything else.",
      good: [
        "**It can rescue a take.** The picture of the sound is hard to replace. One person swapped Premiere for a free editor, but hasn’t found a free, open-source match for Audition’s mix of views.",
        "**It can do the dull edits for you.** One podcaster who was trying to leave Adobe said this is what had kept them: it runs their effects on a whole batch of files and shortens the silences by itself.",
        "**It’s easier to justify with Premiere.** Another podcaster uses both and says the Adobe bundle is worth it for the pair.",
      ],
      bad: [
        "**Big sessions can cost you work.** One person’s autosave stops at random on very large projects before a crash. They spent nearly a week with Adobe’s support.",
        "**Not much has changed in years.** A former beta tester compared it with a version almost ten years older in 2022 and counted three differences and some bug fixes.",
        "**An update can get between you and your mic.** After one in 2026, someone couldn’t record through their USB audio interface.",
      ],
      quotes: [
        {
          text: "Astonishing piece of kit.",
          source: "Bluesky, 2026, after removing a crackle",
          url: "https://bsky.app/profile/rdjarchive.bsky.social/post/3mjf533gth223",
          kind: "good",
        },
        {
          text: "The audio software I use most is Adobe Audition because it cleans, edits, and mixes audio quickly and easily.",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/audiobag.bsky.social/post/3l3dislrwrl2l",
          kind: "good",
        },
        {
          text: "Editing very large projects, autosave just randomly stops working. Then it crashes and you lose work.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/srslywrong.bsky.social/post/3n554jse2js2c",
          kind: "bad",
        },
        {
          text: "Anyone who has been paying a subscription for this has been getting ripped off wholesale.",
          source: "Hacker News, 2022, from a former beta tester",
          url: "https://news.ycombinator.com/item?id=32856021",
          kind: "bad",
        },
      ],
      link: [
        "Visit Adobe Audition",
        "https://www.adobe.com/products/audition.html",
      ],
      questions: [
        {
          q: "Can DaVinci Resolve replace Audition?",
          a: "**It depends on how much repair you do.** Resolve’s free version has an audio section called Fairlight. One person moved there with their VST3 plug-ins and only misses Audition for fixing damaged recordings. Another found it cramped and clumsy.",
          sources: [
            [
              "A user on moving to Resolve",
              "https://news.ycombinator.com/item?id=38710290",
            ],
            [
              "A user on Resolve’s audio section",
              "https://news.ycombinator.com/item?id=41965058",
            ],
          ],
        },
        {
          q: "Can I keep using an old copy of Audition?",
          a: "**It depends on your computer.** One former tester still worked in the CS6 version in 2022. Someone else’s old copy stopped running. Have a second app ready before you change computers.",
          sources: [
            [
              "A former beta tester on Audition",
              "https://news.ycombinator.com/item?id=32856021",
            ],
            [
              "A user on losing an old copy",
              "https://bsky.app/profile/libbyheeren.bsky.social/post/3lb6dkgpjth2o",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    audacity: {
      intro:
        "Audacity is the free audio editor that has taught a generation to record and trim sound. **It’s the one to pick if your day is mostly voices**: record, clean, cut, export.",
      unique:
        "**Audacity can learn the sound of steady hiss for free.** Its manual recommends selecting a stretch of noise without speech to build a noise profile, then applying noise reduction to the recording. Loud or changing noise won’t come out as cleanly.",
      good: "In Audacity’s spectrogram we could select a beep separately from the voice, just as in Audition. We didn’t try removing it. **Audacity 4 lets you select several clips and move, trim or stretch them together**, which helps when you’re arranging a whole show.",
      bad: "**Audacity’s big redesign left some things behind.** Batch macros, the mixer panel and MIDI tracks aren’t in version 4.0, so if you process a folder of files every week, check before you upgrade. The version in our Store also leaves out outside plug-ins.",
      slides: [
        {
          src: "/store-preview/guides/audacity/main-audacity.webp",
          alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
          caption:
            "We joined the voice clips into one file before importing the episode into Audacity 4. The green line on the theme is its volume, pulled down while the narrator speaks. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
        },
      ],
      review: {
        intro:
          "Audacity is the app many people reach for when they just need to record something and tidy it up. You see the sound, select the bad part and fix it. Version 4 has a new look, and a few old tools haven’t come back yet.",
        good: [
          "**A cheap mic can sound a lot better.** In 2012, one person removed the hiss from a $9 microphone and couldn’t believe the result.",
          "**It’s the same on every computer.** Another uses it on Mac, Windows and Linux, and has for about two decades.",
          "**There’s always another trick to learn.** A game maker found a new way to remove mouth noises in late 2026, and now wants to redo the voices in all of their games.",
        ],
        bad: [
          "**Version 4 can slow you down.** One podcaster found an episode took twice as long to edit in 4.0.2. After an hour they started again in 3.7.9.",
          "**Something you rely on may be missing.** A teacher who used the tape-style speed change in class couldn’t find it in version 4. Check your own list before you update.",
          "**Test unusual microphones.** One person with an 8-channel mic could only choose one or two channels in version 4.",
        ],
        quotes: [
          {
            text: "I already ditched Audition for Audacity, which is *much* simpler to use honestly, and I find I haven't lost anything.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/chrislaumanson.bsky.social/post/3n54wcqp64k2p",
            kind: "good",
          },
          {
            text: "I know DaVinci Resolve has a good built in editor but man, it's hard to beat how straight forward and intuitive Audacity is.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/mistakrabs.bsky.social/post/3lqqak7rvzs2b",
            kind: "good",
          },
          {
            text: "I use REAPER for most things, but audacity has found a nice little niche when it comes to recording voice clips because it just does it with less hassle.",
            source: "Hacker News, 2026, from a REAPER user",
            url: "https://news.ycombinator.com/item?id=49549562",
            kind: "good",
          },
          {
            text: "I tried editing an episode yesterday in it (v4.0.2) and it was sooo slow.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/longboxreview.bsky.social/post/3n22at3fpdc2d",
            kind: "bad",
          },
          {
            text: "I hope aup4 is smaller than aup3, because my number one headache with Audacity is file size bloat.",
            source: "Hacker News, 2026, on version 3 projects",
            url: "https://news.ycombinator.com/item?id=49549764",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is Audacity easier than Audition?",
            a: "**Yes, for simple jobs.** One person who switched calls it much simpler. If you repair a lot of difficult recordings, try a bad one in both first.",
            sources: [
              [
                "A user on switching to Audacity",
                "https://bsky.app/profile/chrislaumanson.bsky.social/post/3n54wcqp64k2p",
              ],
              [
                "A user on what Audition still does best",
                "https://bsky.app/profile/kentbye.com/post/3mnfgvnpgps25",
              ],
            ],
          },
          {
            q: "Should I get Audacity 4 or stay on version 3?",
            a: "**It depends on the tools you use.** Version 4 is fine to start with. If you already have a routine that works in 3.7.9, keep it for now. A test version of 4.1, released on December 18, 2026, brings back some of the missing tools, though its makers say to open only copies of your projects in it.",
            sources: [
              [
                "A podcaster on Audacity 4.0.2",
                "https://bsky.app/profile/longboxreview.bsky.social/post/3n22at3fpdc2d",
              ],
              [
                "Audacity’s release notes",
                "https://github.com/audacity/audacity/releases",
              ],
            ],
          },
        ],
      },
    },
    soundcraft: {
      intro:
        "SoundCraft is a new open-source studio for mixing music and spoken shows, laid out like Pro Tools. **It’s for the second half of the job**: once the voices are clean, this is where a show or a song comes together.",
      unique:
        "**SoundCraft has a real mixing desk.** Send three voices to one shared reverb, group them on a single fader, and ride the level by hand while the app remembers every move.",
      good: "Each SoundCraft track takes a chain of effects, with a compressor, limiter, de-esser and reverb included. After each export it tells you how loud the show came out, and **software instruments can play along beside the narration**.",
      bad: "**Match the session’s sample rate to long recordings.** SoundCraft cut the end off our 44.1 kHz recording in a 48 kHz session but kept it at 44.1 kHz. It lacks noise profiles, and the Store version can’t record from a microphone. Mixes come out as WAV, AIFF or FLAC, not MP3, and **a mono recording comes back as stereo, with each side 3 dB lower**.",
      slides: [
        {
          src: "/store-preview/guides/audition/soundcraft-main.webp",
          alt: "A narrated episode in SoundCraft, with voice clips and music on separate tracks",
          caption:
            "A narrated episode in SoundCraft, with the voice clips on one track and each piece of music on its own. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
        },
        {
          src: "/store-preview/guides/audition/soundcraft-mixer.webp",
          alt: "The mixer in SoundCraft with a fader and an effects chain for each track",
          caption:
            "The same episode in SoundCraft’s mixer. The voice has its own EQ, de-esser and compressor, and a maximizer controls the level of the whole show. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
        },
      ],
      review: {
        intro:
          "SoundCraft is a mixing desk more than a repair shop. If you know Pro Tools you’ll recognize the layout: a timeline to arrange things and a mixer to balance them. If you’ve only used Audacity, all those buttons may be a shock.",
        good: [
          "**A whole episode can come together in it.** We mixed six voice clips and three pieces of music, and got the show to a normal podcast loudness.",
          "**The voice and music can leave separately.** We exported them as their own files from the command line, and together they matched the full mix as it was before we made it louder.",
          "**An AI agent can work the controls.** One audio engineer found that this ran smoothly in real work.",
        ],
        bad: [
          "**It can drop the end of a long recording.** In version 0.21.0, our file of almost two hours lost its last 22 minutes, with no warning. Compare the length as soon as you import.",
          "**Look at what’s selected before you export.** We left one clip selected and got 20 seconds of a four-minute show.",
          "**You find out the loudness last.** It shows the number only after you export, so expect to go around a few times.",
        ],
        quotes: [
          {
            text: "…the MCP integration works remarkably smooth in real-world workflows.",
            source: "GitHub, 2026, on using it with an AI agent",
            url: "https://github.com/storytold/soundcraft/issues/1345",
            kind: "good",
          },
          {
            text: "Nothing is intuitive to me.",
            source: "GitHub, 2026, from an Audacity user",
            url: "https://github.com/storytold/soundcraft/issues/1228",
            kind: "bad",
          },
          {
            text: "I saw no warning that audio had been omitted.",
            source: "GitHub, 2026, on a long recording",
            url: "https://github.com/storytold/soundcraft/issues/2466",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is SoundCraft good for a first podcast?",
            a: "**No, start with Audacity.** SoundCraft’s menus and buttons left one Audacity user with no idea what to do. Come back to it when you have several voices and music to balance.",
            sources: [
              [
                "An Audacity user on SoundCraft",
                "https://github.com/storytold/soundcraft/issues/1228",
              ],
            ],
          },
          {
            q: "Can SoundCraft handle a two-hour interview?",
            a: "**It depends on the file.** Ours lost its ending because the recording and the session used different sample rates. When we made them match, all of it came in.",
            sources: [
              [
                "The bug with long recordings",
                "https://github.com/storytold/soundcraft/issues/2466",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I keep working on my Audition sessions?",
    body: "**Keep the Audition session if you need editable cuts, fades or effects.** For Audacity or SoundCraft, export a WAV for each track from the same starting point and place them all at the start of the new project. Check the timing against a reference mix. We haven’t tried this transfer from Audition.",
    evidence: {
      label: "Exporting from Audition",
      href: "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
    },
  },
};
