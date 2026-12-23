import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLiveAlternatives: AlternativesGuide = {
  slug: "ableton-live",
  lead: "In Ableton Live you can try a dozen bass lines against the same drum loop before you decide which one belongs in the song. **How much of that freedom do you get for free** with openDAW in a browser or Helio on a grid of notes?",
  overview:
    "Choose openDAW to build a beat with the instruments it comes with. Choose Helio to write a melody and see which notes fit the chords. **Keep Ableton Live if you piece together a vocal from several takes or play a set built around VST plug-ins.**",
  original: {
    intro:
      "Ableton Live is a music studio for Mac and Windows that doubles as a stage instrument. **Its famous trick is Session View**, a grid of loops you can fire off in any order without ever stopping the beat.",
    unique:
      "Ableton Live lets you write, perform and record in the same place. **Play with the grid until something clicks, then record the performance straight into a finished arrangement.**",
    good: "Ableton Live lets you try new combinations of clips while the beat keeps going. Recording, instruments, effects and automation are all here, and **you buy it once instead of renting it**. You can use VST plug-ins too.",
    bad: "**Live Intro stops at 16 tracks.** Count the drums, backing vocals and other parts you want to mix separately before you buy it.",
    slides: [
      {
        src: "/store-preview/guides/ableton-live/ableton-live-main.webp",
        alt: "Session View in Ableton Live 12, with a grid of colored clips above a chain of devices",
        caption:
          "Session View in Ableton Live 12.4. This is Ableton’s own picture. Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
        source: "https://www.ableton.com/en/press/",
      },
    ],
    review: {
      intro:
        "Live gives you two ways to look at a song. One is the usual timeline. The other is a grid of short clips you can start in any order, so you can hear which ideas belong together before you decide how long the song is.",
      good: [
        "**Try a different chorus without stopping the beat.** In Session View you can start a new bass line while the drums keep playing. One group says they leave the order of the song until mixdown.",
        "**You can keep the best line from each take.** Ableton’s edition guide lists the tools for piecing a performance together from several recordings.",
        "**You can keep your VST instruments.** That matters if the sound of the song depends on a synth you already own.",
      ],
      bad: [
        "**The entry edition has a ceiling.** Live Intro limits you to 16 tracks. If you want to mix each drum and voice separately, count them before you buy.",
        "**Check your setup before a show.** One guitarist heard enough delay through Live to go back to pedals. Try your own interface and effects together.",
      ],
      quotes: [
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
      ],
      link: ["Visit Ableton Live", "https://www.ableton.com/en/live/"],
      questions: [
        {
          q: "Does Ableton Live crash a lot?",
          a: "**One report can’t tell you how often Live crashes.** A musician reports crashes in almost every session. Try a demanding set with your own plug-ins before you rely on Live on stage.",
          sources: [
            [
              "A user on Live crashing",
              "https://news.ycombinator.com/item?id=35538063",
            ],
            ["Ableton’s free trial", "https://www.ableton.com/en/trial/"],
          ],
        },
        {
          q: "Can I pay for Ableton Live monthly?",
          a: "**Yes, for Suite.** With Ableton’s rent-to-own plan you can use Suite while you pay. You own it after the last payment.",
          sources: [
            [
              "Ableton’s prices and rent-to-own",
              "https://www.ableton.com/en/shop/live/",
            ],
          ],
        },
        {
          q: "Does Ableton offer Live for Linux?",
          a: "**Ableton offers Live for Mac and Windows.** One musician who tried running it on Linux through Wine gave up before finishing a piece.",
          sources: [
            [
              "One musician’s experience with Wine",
              "https://news.ycombinator.com/item?id=49517274",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    opendaw: {
      intro:
        "openDAW puts a timeline, mixer and instruments in a browser tab. **You can launch groups of clips while the song plays.** For microphone or MIDI keyboard input, use the website. The Store edition blocks both.",
      unique:
        "**Two people can work on the same song.** The openDAW manual describes live rooms on the website. The Store edition keeps projects on your computer and leaves out live rooms.",
      good: "openDAW gives you a proper timeline, a mixer, a generous set of instruments and effects, loop launching and automation that reaches even the tempo. Your finished mix can go out as **one file or a separate file for every track**.",
      bad: "**openDAW uses WebCLAP plug-ins instead of VSTs.** Export any part that depends on a VST synth as audio before you move it. The Store edition can’t use a microphone or a MIDI keyboard.",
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
          "You can draw a drum pattern below the timeline in openDAW and see where it fits against the bass. If you’d rather play those notes on a MIDI keyboard, the edition you choose matters.",
        good: [
          "**The sounds for a first beat are here.** We used openDAW’s drums, bass and keys together. Select a block in the timeline to change the notes underneath it.",
          "**You can work with a friend.** The openDAW manual describes live rooms where two people can edit the same song on the website.",
          "**You can hand the mix to someone else.** openDAW offers a separate audio file for each track, so a friend can balance the drums and bass in another studio.",
        ],
        bad: [
          "**Check the end of a loop.** In the web version, a short WAV we exported had about a quarter of a second of silence at the end. Trim any gap before repeating the beat.",
          "**Use the website to record.** The Store edition blocks microphones and MIDI keyboards. It also leaves out live rooms.",
          "**Your VST synths stay in Live.** openDAW uses WebCLAP plug-ins for browsers. Save an audio copy of any part whose sound you want to keep.",
        ],
        quotes: [
          {
            text: "The interface looks excellent, and I'm particularly impressed by the instruments, especially the physical modelling synthesis.",
            source: "GitHub, 2026",
            url: "https://github.com/andremichelle/openDAW/issues/589",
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
            a: "**Take the tracks over as audio.** Export each track from the same starting point, then line the files up in Live. Keep the openDAW project too, so you can still change the notes and instrument settings.",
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
        "Helio puts the melody, bass and chords on one grid. **The notes in your scale light up**, so you can see where the parts fit together.",
      unique:
        "**Try two endings without losing the first.** Save a version in Helio before you change the last few bars. You can return to it later.",
      good: "Helio shows you the notes in your scale and lets you save versions as you write. **You can start on a phone** and move the file to a computer yourself.",
      bad: "**Helio can’t record a voice or guitar.** It can repeat a passage while you write, but you can’t launch groups of clips as you can in Live.",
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
          "Helio gives each part its own color on the same grid. Change the scale halfway through a piece and you can see which notes the next passage has in common with the last.",
        good: [
          "**You can try a bold idea and take it back.** Its documentation describes a version history. Save the chorus you have, write a different one, and return to the first if it was better.",
          "**It’s ready when an idea turns up.** One musician likes sketching on the go. Save the notes as MIDI to work on them at your desk.",
          "**A chord can become a pattern.** The Arpeggio patterns mod adds five choices to Helio’s Arpeggiate menu. Select at least three notes and press A to try them.",
        ],
        bad: [
          "**You’ll need another app for vocals.** Helio records notes from a MIDI keyboard, but it has no audio tracks for a singer or a guitar.",
          "**Try your plug-ins first.** One musician reported that opening the VST version of the Vital synth crashed Helio.",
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
            text: "I'm trying to get Vital to work with Helio, but this seems to crash the application when I try to run the VST version of the plugin from the app",
            source: "GitHub, 2025",
            url: "https://github.com/helio-fm/helio-sequencer/issues/352",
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
            a: "**Move the file yourself.** Helio’s guide describes working offline. If you only want the notes on the other device, you can export them as MIDI.",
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
    body: "**Keep the Live Set.** Neither openDAW nor Helio opens an .als file. For a synth part you want to rewrite, export the clip from Live as MIDI. For a sound you want to keep in openDAW, export the track as audio. Start every audio export at the same bar so the parts line up. You’ll still need Live to change the original instruments, effects and scenes.",
    evidence: {
      label: "Exporting from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
};
