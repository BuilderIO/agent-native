import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLiveAlternatives: AlternativesGuide = {
  slug: "ableton-live",
  credits: [
    {
      text: "Helio picture: This short tune comes with Helio.",
    },
    {
      text: "Picture: Ableton",
      href: "https://www.ableton.com/en/press/",
    },
    {
      text: "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
    },
  ],
  lead: "In Ableton Live you can try a dozen bass lines against the same drum loop before you decide which one belongs in the song. **How much of that freedom do you get for free** with openDAW in a browser or Helio on a grid of notes?",
  overview:
    "openDAW builds beats with the instruments it comes with, in a browser. Helio writes melodies on a grid of notes, with the notes in your scale lit up. openDAW can’t open a Live Set, and we haven’t confirmed whether Helio can, so plan to export the parts you want to keep. **Live is the one for piecing a vocal together from several takes** or playing a set built around VST plug-ins.",
  original: {
    intro:
      "Ableton Live is a music studio for Mac and Windows that doubles as a stage instrument. **Its famous trick is Session View**, a grid of loops you can fire off in any order without ever stopping the beat.",
    unique:
      "Ableton Live lets you write, perform and record in the same place. **Play with the grid until something clicks, then record the performance straight into a finished arrangement.**",
    good: "Ableton Live lets you try new combinations of clips while the beat keeps going. Recording, instruments, effects and automation are all here, and **you can buy it once instead of renting it**. You can use VST plug-ins too.",
    bad: "**Live Intro stops at 16 tracks.** Count the drums, backing vocals and other parts you want to mix separately before you buy it.",
    slides: [
      {
        src: "/store-preview/guides/ableton-live/ableton-live-main.webp",
        alt: "Session View in Ableton Live 12, with a grid of colored clips above a chain of devices",
        caption:
          "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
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
        "openDAW puts a timeline, mixer and instruments in a browser tab. **You can launch a group of clips together.** Recording a microphone or a MIDI keyboard needs the website version; the Agent-Native version blocks both. It can’t open Ableton Live Sets, so export the parts you want to keep as audio.",
      unique:
        "**Two people can work on the same song.** The openDAW manual describes live rooms on the website. The Agent-Native version keeps projects on your computer and leaves out live rooms.",
      good: "openDAW gives you a proper timeline, a mixer, a generous set of instruments and effects, loop launching and automation that reaches even the tempo. You can **save a finished mix as audio**.",
      bad: "**openDAW uses WebCLAP plug-ins instead of VSTs.** Export parts that rely on a VST synth as audio before moving them. The Agent-Native version can’t use a microphone or a MIDI keyboard.",
      slides: [],
      review: {
        intro:
          "You can write a drum pattern one note at a time in openDAW, or play it on a MIDI keyboard in the website version; the Agent-Native version blocks MIDI keyboards.",
        good: [
          "**You can start with the built-in instruments.** Try a drum pattern and a bass line before you go looking for extra sounds.",
          "**You can work with a friend.** The openDAW manual describes live rooms where two people can edit the same song on the website.",
          "**You can change the pace of a song.** Use tempo automation to speed up the last chorus or slow down the ending.",
        ],
        bad: [
          "**The two editions save songs separately.** The Agent-Native Mac app can’t save a song as a project bundle (.odb) yet.",
          "**Recording needs the website.** The Agent-Native version blocks microphones and MIDI keyboards. It also leaves out live rooms.",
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
            a: "**Bring a mix into Live as audio.** You can record a vocal over it in Live. Keep the openDAW project if you want to change the notes or rebalance the instruments.",
            sources: [["openDAW’s manual", "https://opendaw.studio/manuals/"]],
          },
          {
            q: "Does openDAW work on a phone?",
            a: "**No, you’ll need a computer.** The phone warning in openDAW’s code says the studio needs a bigger screen.",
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
        "**A saved version keeps the first ending.** Versions save as you write, so a changed ending can be revisited later.",
      good: "Helio shows you the notes in your scale and lets you save versions as you write. **You can start on a phone** and move the file to a computer yourself.",
      bad: "**Helio can’t record a voice or guitar.** It can repeat a passage while you write, but you can’t launch groups of clips as you can in Live.",
      slides: [
        {
          src: "/store-preview/guides/ableton-live/helio-main.webp",
          alt: "Four parts in different colors in Helio’s note editor, with A Dorian and A Ionian named along the top",
          caption: "This short tune comes with Helio.",
        },
        {
          src: "/store-preview/guides/ableton-live/helio-versions.webp",
          alt: "Helio’s Versions page, with a list of changed tracks on the left and the project’s start on the right",
        },
      ],
      review: {
        intro:
          "Helio gives each part its own color on the same grid. Change the scale halfway through a piece and you can see which notes the next passage has in common with the last.",
        good: [
          "**You can try a bold idea and take it back.** Its documentation describes a version history. Save the chorus you have, write a different one, and return to the first if it was better.",
          "**It’s ready when an idea turns up.** One musician likes sketching on the go. Save the notes as MIDI to work on them at your desk.",
          "**A chord can become a pattern.** The Arpeggio patterns mod turns a selected chord of at least three notes into five arpeggio choices in Helio’s Arpeggiate menu.",
        ],
        bad: [
          "**You’ll need another app for vocals.** Helio records notes from a MIDI keyboard, but it has no audio tracks for a singer or a guitar.",
          "**Plug-ins can crash it.** One musician reported that opening the VST version of the Vital synth crashed Helio.",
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
    table: {
      takeaway:
        "Keep the Live Set until exported audio and MIDI line up bar for bar.",
      columns: ["Live Set (.als)", "Exported audio or MIDI", "What to expect"],
      rows: [
        {
          app: "openDAW",
          cells: [
            { status: "missing", text: "Can’t open .als" },
            { status: "verified", text: "Audio clips go on its timeline" },
            "Export each track you want to keep from Live as audio. You can trim and move it in openDAW, but not change its notes.",
          ],
        },
        {
          app: "Helio",
          cells: [
            { status: "unknown", text: "Not confirmed" },
            { status: "partial", text: "MIDI for parts to rewrite" },
            "We haven’t confirmed whether Helio can open a Live Set. A synth part to rewrite travels as exported MIDI; a sound to keep travels as audio exported from Live.",
          ],
        },
      ],
      caption: "We haven’t tested taking a Live Set apart in either app.",
    },
    body: "**Start every audio export at the same bar** so the parts line up. You’ll still need Live to change the original instruments, effects and scenes.",
    evidence: {
      label: "Exporting from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
};
