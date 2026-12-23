import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLiveAlternatives: AlternativesGuide = {
  slug: "ableton-live",
  lead: "Ableton Live turned the studio into an instrument, and a lot of people have never made music any other way. openDAW opens in a browser tab and Helio is smaller than a handful of photos, **so can something that light really hold a song you care about?**",
  overview:
    "Choose openDAW if you make beats and arrangements with built-in sounds, teach music, or want something you can open in a browser on a borrowed laptop. Choose Helio if you write melodies first and worry about production later. **Stay with Ableton Live if you perform, record singers, or have years of sounds tied up in plug-ins.**",
  original: {
    intro:
      "Ableton Live is a music studio for Mac and Windows that doubles as a stage instrument. **Its famous trick is Session View**, a grid of loops you can fire off in any order without ever stopping the beat.",
    unique:
      "Ableton Live lets you write, perform and record in the same place. **Play with the grid until something clicks, then record the performance straight into a finished arrangement.**",
    good: "Ableton Live lets you try new combinations of clips while the beat keeps going. Recording, instruments, effects and automation are all here, and **you buy it once instead of renting it**. You can use VST plug-ins too.",
    bad: "**The price of Ableton Live climbs quickly.** The Intro edition is $99, or $79 until Live 13 arrives, and stops at 16 tracks. The next step up is $349, or $279 for now. Crashes are also among the complaints people raise most, so save often and keep copies of a set before a show.",
    slides: [
      {
        src: "/store-preview/interfaces/ableton-live-12.4-session-view.png",
        alt: "Session View in Ableton Live 12, with a grid of colored clips above a chain of devices",
        caption:
          "In Session View, the scene controls on the right launch a whole row of clips. Image from Ableton’s Live 12.4 press kit. Ableton AG has not authorized, sponsored or approved this independent guide. Ableton and Live are trademarks of Ableton AG.",
        source: "https://www.ableton.com/en/press/",
      },
    ],
    review: {
      intro:
        "Live gives you two ways to look at a song. One is the usual timeline. The other is a grid of short clips you can start in any order, so you can hear which ideas belong together before you decide how long the song is.",
      good: [
        "**The clip grid can change how you write.** Someone who came from Adobe Audition now builds songs by stacking clips. They only open the timeline near the end, to settle the order.",
        "**The effects that come with it are hard to leave.** One person moved to Linux and still misses Live’s delay, reverb, EQ and compressor.",
        "**It gets better as you learn it.** One user says it looks dated at first, and that you come to see how well it’s designed.",
      ],
      bad: [
        "**Very large songs can bog down.** One person can barely finish a song at around 100 tracks, even with 32 GB of memory. They call their own music unusually complex.",
        "**Playing a guitar through it takes some setup.** Someone who tried Live’s effects on a live guitar heard too much delay to play along, and went back to pedals.",
      ],
      quotes: [
        {
          text: "Well, my fear allayed, Live is just better than Pro Tools.",
          source: "Bluesky, 2023, days after switching",
          url: "https://bsky.app/profile/j2ske.bsky.social/post/3kesoc7hxz42f",
          kind: "good",
        },
        {
          text: "I switched from FL to Ableton a few months ago. workflow feels so much better imo.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/divinity808.bsky.social/post/3md4ud3fc6s23",
          kind: "good",
        },
        {
          text: "I think what makes Ableton Live so valuable to me, is that there is no tinker.",
          source: "Hacker News, 2024, after coming back from Bitwig",
          url: "https://news.ycombinator.com/item?id=38894859",
          kind: "good",
        },
        {
          text: "I love Ableton and use it a ton, but man does it crash almost every session for me.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35538063",
          kind: "bad",
        },
        {
          text: "I'd love to use Ableton Live more but it just does not perform as well as Studio One on bigger projects.",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/carlmylo.bsky.social/post/3lbga7bgwfc2u",
          kind: "bad",
        },
      ],
      link: ["Visit Ableton Live", "https://www.ableton.com/en/live/"],
      questions: [
        {
          q: "Does Ableton Live crash a lot?",
          a: "**It depends on whose computer you ask about.** One person sees a crash in almost every session. Another uses it almost daily and hasn’t seen one for years. Use the 30-day trial with your own plug-ins, because one user warns that a crash takes the whole program down.",
          sources: [
            [
              "A user on Live crashing",
              "https://news.ycombinator.com/item?id=35538063",
            ],
            [
              "A daily user on crashes",
              "https://bsky.app/profile/enefkei.bsky.social/post/3maqfgbn5q225",
            ],
            [
              "A user on what a crash takes down",
              "https://bsky.app/profile/netrodex.bsky.social/post/3mkv7rdk4is2p",
            ],
            ["Ableton’s free trial", "https://www.ableton.com/en/trial/"],
          ],
        },
        {
          q: "Can I pay for Ableton Live monthly?",
          a: "**Yes, for the Suite edition.** Ableton calls it rent-to-own: the payments add up to the full price, and then it’s yours. You can use all of Suite in the meantime.",
          sources: [
            [
              "Ableton’s prices and rent-to-own",
              "https://www.ableton.com/en/shop/live/",
            ],
          ],
        },
        {
          q: "Is it worth running Ableton Live on Linux through Wine?",
          a: "**It depends on your plug-ins.** One person says it works quite well but had to give up some, including iZotope’s. Another had a poor time with it and stopped making music on a computer.",
          sources: [
            [
              "A user on Live through Wine",
              "https://bsky.app/profile/cryztl.bsky.social/post/3mqx2llduys2o",
            ],
            [
              "A former user on Live through Wine",
              "https://news.ycombinator.com/item?id=50446167",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    opendaw: {
      intro:
        "openDAW is a full music studio that runs in your browser, with no account needed. **It’s the closer of the two to Live**, down to launching loops while the song plays. Use its website to record or to work with someone else. The Store version is built on your own computer and can’t do either.",
      unique:
        "**In openDAW, a song is just a tab.** Open its website on a school laptop or a borrowed computer and start working, with nothing to install. Two people can even open the same song there and edit it together.",
      good: "openDAW gives you a proper timeline, a mixer, a generous set of instruments and effects, loop launching and automation that reaches even the tempo. Your finished mix can go out as **one file or a separate file for every track**.",
      bad: "**openDAW can’t load VST plug-ins.** It takes WebCLAP plug-ins made for the browser, so export any part that depends on a VST synth as audio before you move it. The version in our Store also can’t hear a microphone or a MIDI keyboard. Our WAV export from the browser ended with a sliver of silence. Check the end before you loop it.",
      slides: [
        {
          src: "/store-preview/guides/ableton-live/opendaw-main.webp",
          alt: "A beat with drums, bass and keys in openDAW, with the drum notes open in the editor below the timeline",
          caption:
            "A beat in openDAW, with drums, bass and keys on the timeline and the drum notes open below.",
        },
      ],
      review: {
        intro:
          "openDAW is a whole music studio in a browser tab. You get tracks, instruments and effects as soon as it opens, so it’s a quick way to find out if an idea is any good. It’s still being built, and you’ll notice.",
        good: [
          "**It doesn’t ask much of your computer.** A DJ uses it on a Dell Latitude laptop to organize samples and make loops longer.",
          "**A friend can join your song.** Its manual says the website lets two people work in the same project from different places.",
          "**An AI agent can work in it too.** The manual explains how to connect a coding agent to the website, so you can ask for a bass line and then change it yourself.",
        ],
        bad: [
          "**Check the end of your loops.** Ours came out with about a quarter of a second of silence after it, so it needed a trim before it would repeat cleanly.",
          "**You may need to be online.** In 2025, someone turned off the internet and got a blank page.",
          "**You can lose a track and not notice.** One person with a small screen keeps losing them, thinks they may be deleting them by accident, and says it can take hours to spot. They’d like a bin to get them back from.",
        ],
        quotes: [
          {
            text: "Only played around for 10 minutes, but OMG!! It's so good! How is this possible in a browser?!",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/mikebrondbjerg.bsky.social/post/3mgrj75ikbk2f",
            kind: "good",
          },
          {
            text: "The interface looks excellent, and I'm particularly impressed by the instruments, especially the physical modelling synthesis.",
            source: "GitHub, 2026",
            url: "https://github.com/andremichelle/openDAW/issues/589",
            kind: "good",
          },
          {
            text: "As a DJ and studio builder, I really appreciate how lightweight and modular it is — perfect for browser-based creativity.",
            source: "GitHub, 2025",
            url: "https://github.com/andremichelle/openDAW/issues/23",
            kind: "good",
          },
          {
            text: "I'd need that for it to be useful.",
            source: "Hacker News, 2025, on VST plug-ins",
            url: "https://news.ycombinator.com/item?id=45271311",
            kind: "bad",
          },
          {
            text: "Since it's a global page, there's a lot of visual clutter to sort through once you have 20 modulators.",
            source:
              "GitHub, 2026, from a contributor, on its page of automatic controls",
            url: "https://github.com/andremichelle/openDAW/issues/604",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I start a song in openDAW and finish it in Ableton Live?",
            a: "**Yes, as separate audio files.** Export each track and line them all up at the start of a Live Set. If you send notes as MIDI instead, write down the tempo first. Our MIDI export left it out.",
            sources: [["openDAW’s manual", "https://opendaw.studio/manuals/"]],
          },
          {
            q: "Does openDAW work on a phone?",
            a: "**No, you’ll need a computer.** If you open it on a phone, a message says openDAW needs a bigger screen and doesn’t run there.",
            sources: [
              [
                "The message in openDAW’s public code",
                "https://github.com/andremichelle/openDAW/blob/main/packages/app/studio/src/main.ts",
              ],
            ],
          },
        ],
      },
    },
    helio: {
      intro:
        "Helio is a tiny, uncluttered app for writing melodies and harmonies. **It’s a sketchbook, not a studio**: open it, choose a scale, and start placing notes.",
      unique:
        "**Helio knows your scale and keeps a history.** The right notes light up as you write, including tunings beyond the usual twelve notes. You can also save a version of your song, try something reckless and step back.",
      good: "Helio’s keyboard shortcuts for shaping notes are quick, its chord tool suggests what fits, and you can save your own arpeggios to use again. It runs on Mac, Windows, Linux, iPhone and Android, so **an idea can start on your phone**. It records a MIDI keyboard too.",
      bad: "**Helio doesn’t record sound.** No vocals, no guitar and no loops to launch, so you’ll finish the song somewhere else. It’s also a small project with long gaps between versions, so fixes can take a while.",
      slides: [
        {
          src: "/store-preview/guides/ableton-live/helio-main.webp",
          alt: "Four parts in different colors in Helio’s note editor, with A Dorian and A Ionian named along the top",
          caption:
            "Helio with the short tune it comes with. The scale is named along the top, and the rows behind the notes change when A Dorian becomes A Ionian.",
        },
        {
          src: "/store-preview/guides/ableton-live/helio-versions.webp",
          alt: "Helio’s Versions page, with a list of changed tracks on the left and the project’s start on the right",
          caption:
            "Helio’s Versions page, with the changed tracks on the left and the start of the project on the right.",
        },
      ],
      review: {
        intro:
          "Helio keeps the screen quiet, so it’s mostly you and your notes. It’s for writing a tune rather than recording one. Its makers have versions for phones as well as computers, and the download is under 10 MB.",
        good: [
          "**You can try a bold idea and take it back.** Its documentation describes a version history. Save the chorus you have, write a different one, and return to the first if it was better.",
          "**It’s ready when an idea turns up.** One person loves it for sketching while they’re out. You can move the tune to a computer as a MIDI file.",
          "**There’s nothing to distract you.** One person had been going back to paper to get that kind of quiet, and then found it here.",
        ],
        bad: [
          "**It has its own names for things.** One musician found the major scale only under “ionian,” and D sharp where they wanted E flat. That was in 2024.",
          "**Too many plug-ins can weigh it down.** Someone who had added all of theirs watched Helio use 12 GB of memory while it opened. Add only the ones you play.",
        ],
        quotes: [
          {
            text: "Been enjoying Helio sequencer a lot, and love it for sketching ideas on the go.",
            source: "GitHub, 2025",
            url: "https://github.com/helio-fm/helio-sequencer/issues/342",
            kind: "good",
          },
          {
            text: "Now Helio is my most booted up music software!",
            source: "GitHub, 2023",
            url: "https://github.com/helio-fm/helio-sequencer/issues/290",
            kind: "good",
          },
          {
            text: "Thank you for Helio, it really is wonderful and in a class of its own.",
            source: "GitHub, 2026",
            url: "https://github.com/helio-fm/helio-sequencer/issues/394",
            kind: "good",
          },
          {
            text: "This is a neat tool for playing around with scales and tunings, but it seems like absolute hell to try and write music this way.",
            source:
              "Hacker News, 2024, from someone who missed written notation",
            url: "https://news.ycombinator.com/item?id=38946459",
            kind: "bad",
          },
          {
            text: "whenever I start up helio it takes like 5 minutes to load up…",
            source: "GitHub, 2026, with every plug-in added",
            url: "https://github.com/helio-fm/helio-sequencer/issues/381",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Do I need to read music to use Helio?",
            a: "**No.** You draw notes as bars on a grid, much like Live’s own note editor. If you do read music, you may miss the staff, because there isn’t one.",
            sources: [
              ["Helio’s documentation", "https://docs.helio.fm/print.html"],
              [
                "A musician on Helio",
                "https://news.ycombinator.com/item?id=38946459",
              ],
            ],
          },
          {
            q: "Will my songs sync between Helio on my phone and my computer?",
            a: "**No.** Its makers took project syncing out, and the app now works offline. Export a MIDI file and open it on the other device.",
            sources: [
              ["Helio’s documentation", "https://docs.helio.fm/print.html"],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I finish my Live projects in another app?",
    body: "**Not as Live Sets.** openDAW and Helio don’t open .als files. Keep the Live Set. For openDAW, export audio tracks with the same starting point. For either app, export editable melodies as MIDI. Neither route preserves Live’s instruments, effects controls or scene grid. We haven’t tried a full move from Live.",
    evidence: {
      label: "Exporting from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
};
