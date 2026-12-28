import { clipSlide, opendawPlay } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLiveAlternatives: AlternativesGuide = {
  slug: "ableton-live",
  credits: [
    {
      text: "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
    },
  ],
  lead: "**Starting a track from loops is easier than moving a Live set with its instruments and plug-ins intact.**",
  quickTake:
    "Keep **Ableton Live** for VST plug-ins.\nTry **Helio** for writing melodies.\nChoose **openDAW** for its built-in instruments. To record vocals, use the website. The Get edition lacks microphone recording.",
  overview:
    "openDAW is the closer match, with a timeline, a mixer, a loop launcher and its own instruments, but **it can’t load your VST plug-ins**. Helio is for melodies and chords, and can’t record a voice or guitar. To move a song to either one, export its parts from Live as audio or MIDI.",
  original: {
    intro:
      "Ableton Live is a music studio for Mac and Windows that doubles as a stage instrument. **Its famous trick is Session View**, a grid of loops you can fire off in any order without ever stopping the beat.",
    unique:
      "Ableton Live lets you write, perform and record in the same place. **Play with the grid until something clicks, then record the performance straight into a finished arrangement.**",
    good: "Ableton Live lets you try new combinations of clips while the beat keeps going. Recording, instruments, effects and automation are all here, and **you can buy it once instead of renting it**. You can use VST plug-ins too.",
    bad: "**Live Intro stops at 16 tracks.** Separate tracks for drums, backing vocals and synths fill that limit quickly.",
    slides: [
      {
        src: "/store-preview/guides/ableton-live/ableton-live-main.webp",
        alt: "Session View in Ableton Live 12, with a grid of colored clips above a chain of devices",
        caption:
          "Session View: a grid of clips you can trigger live above a track’s instruments and effects.",
        source: "https://www.ableton.com/en/press/",
      },
    ],
    review: {
      intro:
        "**Live combines a timeline, a loop grid, recording and VST plug-ins** in one studio you can buy outright rather than rent.",
      good: [
        "**Arrangement can wait until the parts click.** In Session View you can fire off a new bass line while the drums keep playing, and one group says they leave the song’s order until mixdown.",
        "**Take comping is built in.** Live has tools for piecing a vocal or performance together from several recordings.",
        "**Your VST instruments come along.** Unlike openDAW, Live hosts standard VST synths and effects you already own.",
      ],
      bad: [
        "**The entry edition has a low track limit.** Live Intro stops at 16 tracks, which fills up fast if you mix drums and voices separately.",
        "**Live latency can catch performers out.** One guitarist heard enough delay through Live to go back to pedals.",
      ],
      quotes: [
        {
          text: "I recently bought an Akai MPK Mini IV and that's how I got into Ableton, which I really enjoy for its simplicity.",
          emphasis: "really enjoy for its simplicity",
          source: "HomeRecording, 2026",
          url: "https://homerecording.com/bbs/threads/studio-instruments-collection-and-ableton.431439/#post-4988249",
          kind: "good",
        },
        {
          text: "I love Ableton and use it a ton, but man does it crash almost every session for me.",
          emphasis: "man does it crash almost every session",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35538063",
          kind: "bad",
        },
      ],
      link: ["Visit Ableton Live", "https://www.ableton.com/en/live/"],
      questions: [
        {
          q: "Does Ableton Live crash a lot?",
          a: "**One report can’t tell you how often Live crashes.** One musician reports crashes in almost every session, though we haven’t run a stability test on Live.",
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
          a: "**Yes, for Suite.** With Ableton’s rent-to-own plan you can use Suite while you pay.\n\nYou own it after the last payment.",
          sources: [
            [
              "Ableton’s prices and rent-to-own",
              "https://www.ableton.com/en/shop/live/",
            ],
          ],
        },
        {
          q: "Does Ableton offer Live for Linux?",
          a: "**No, only for Mac and Windows.** One musician who tried running it on Linux through Wine gave up before finishing a piece.",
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
        "openDAW is a free music studio with a timeline, a mixer, a loop launcher and its own instruments. **It suits people who make beats and don’t own many plug-ins.**",
      unique:
        "**Two people can work on the same song.** In a live room, you share a project as you work. Live rooms are only on openDAW’s website, and we haven’t tried one.",
      good: "openDAW gives you a proper timeline, a mixer, a generous set of instruments and effects, loop launching and automation that reaches even the tempo. You can **save a finished mix as audio**.",
      bad: "**openDAW uses WebCLAP plug-ins instead of VSTs.** Export parts that rely on a VST synth as audio before moving them. You also need its website to record a microphone or a MIDI keyboard.",
      slides: [clipSlide(opendawPlay)],
      review: {
        intro:
          "**openDAW is the closer free match** if you launch clips in Live and mix on a timeline. Use its website to record or work with someone else, because the edition Get installs needs developer tools and leaves both out.",
        good: [
          "**Its built-in sounds are a real starting point.** One user praised its instruments, especially the physical modelling synthesis, so you can build a drum pattern and bass line without hunting for extras.",
          "**You can sketch and mix in the same project.** Launch clips until the parts work together, arrange them on the timeline and save the mix as audio.",
          "**Tempo isn’t locked.** openDAW documents tempo automation to speed up a chorus or slow down an ending.",
        ],
        bad: [
          "**The website and the edition you install with Get keep separate libraries.** To move a project between Macs, save an .odb bundle. On the website, all 16 audio tracks played on a second Mac. We haven’t tried moving a bundle between editions.",
          "**Your VST synths stay in Live.** openDAW uses browser WebCLAP plug-ins instead of VSTs, so parts that depend on a VST need exporting as audio first.",
          "**Heavy modulation gets cluttered.** One contributor noted that its global modulation page becomes hard to sort through once you have 20 modulators.",
        ],
        quotes: [
          {
            text: "The interface looks excellent, and I'm particularly impressed by the instruments, especially the physical modelling synthesis.",
            emphasis: "The interface looks excellent",
            source: "GitHub, 2026",
            url: "https://github.com/andremichelle/openDAW/issues/589",
            kind: "good",
          },
          {
            text: "It's a neat idea although I don't see anything indicating it supports VST and I'm not sure if it is even possible in a browser app. I'd need that for it to be useful.",
            emphasis: "I don't see anything indicating it supports VST",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45271311",
            kind: "bad",
          },
          {
            text: "Since it's a global page, there's a lot of visual clutter to sort through once you have 20 modulators.",
            emphasis: "a lot of visual clutter to sort through",
            source:
              "GitHub, 2026, from a contributor, on its page of automatic controls",
            url: "https://github.com/andremichelle/openDAW/issues/604",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I start a song in openDAW and finish it in Ableton Live?",
            a: "**Bring a mix into Live as audio.** You can record a vocal over it in Live.\n\nAudio exports lock in the mix, so note edits and rebalancing stay in the openDAW project.",
            sources: [["openDAW’s manual", "https://opendaw.studio/manuals/"]],
          },
          {
            q: "Does openDAW work on a phone?",
            a: "**No, you’ll need a computer.** openDAW needs a bigger screen than a phone’s.",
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
        "**You can go back to an earlier version of the song.** Save one before you try a bolder ending, and yesterday’s is still there if you liked it better.",
      good: "Helio shows you the notes in your scale and lets you save versions as you write. **You can also start on a phone**, though you’ll have to move the file to your computer yourself.",
      bad: "**Helio can’t record a voice or guitar.** It can repeat a passage while you write, but you can’t launch groups of clips as you can in Live.",
      slides: [
        {
          src: "/store-preview/guides/ableton-live/helio-main.webp",
          alt: "Four parts in different colors in Helio’s note editor, with A Dorian and A Ionian named along the top",
        },
        {
          src: "/store-preview/guides/ableton-live/helio-versions.webp?v=f8442c49af",
          alt: "Helio’s Versions page, with a Revision tree where Base arrangement branches into Alternate ending and Strings variation above Project start",
        },
      ],
      review: {
        intro:
          "**Helio is a focused MIDI sketchpad** for writing melodies and chords, not a full recording studio.",
        good: [
          "**Trying a risky chorus is painless.** Helio keeps a version history inside the project, so you can save a section, try another ending and go back if the first was better.",
          "**Ideas can start away from your desk.** One musician likes sketching on the go, and you can export the notes as MIDI to finish in another studio.",
          "**Chords can become patterns quickly.** The Arpeggio patterns mod turns a selected chord of at least three notes into five arpeggio choices in Helio’s Arpeggiate menu.",
        ],
        bad: [
          "**There are no audio tracks.** Helio records MIDI notes, not a singer or guitar, and it can’t launch groups of clips like Live.",
          "**The layout takes getting used to.** Even fans say the controls aren’t self-explanatory at first, and musicians who read standard notation won’t find a staff.",
          "**VST plug-ins can be shaky.** One musician reported that opening the VST version of the Vital synth crashed Helio.",
        ],
        quotes: [
          {
            text: "Been enjoying Helio sequencer a lot, and love it for sketching ideas on the go.",
            emphasis: "love it for sketching ideas on the go",
            source: "GitHub, 2025",
            url: "https://github.com/helio-fm/helio-sequencer/issues/342",
            kind: "good",
          },
          {
            text: "I really liked the UI of this app. It feels very smooth and looks amazing.",
            emphasis: "feels very smooth and looks amazing",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=28384515",
            kind: "good",
          },
          {
            text: "Thank you for Helio, it really is wonderful and in a class of its own.",
            emphasis: "it really is wonderful",
            source: "GitHub, 2026",
            url: "https://github.com/helio-fm/helio-sequencer/issues/394",
            kind: "good",
          },
          {
            text: "This is a neat tool for playing around with scales and tunings, but it seems like absolute hell to try and write music this way.",
            emphasis: "absolute hell to try and write music",
            source:
              "Hacker News, 2024, from someone who missed written notation",
            url: "https://news.ycombinator.com/item?id=38946459",
            kind: "bad",
          },
          {
            text: "I'm trying to get Vital to work with Helio, but this seems to crash the application when I try to run the VST version of the plugin from the app",
            emphasis: "this seems to crash the application",
            source: "GitHub, 2025",
            url: "https://github.com/helio-fm/helio-sequencer/issues/352",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Do I need to read music to use Helio?",
            a: "**No.** You draw notes as bars on a grid, much like Live’s own note editor.\n\nIf you do read music, you may miss the staff, because there isn’t one.",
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
            a: "**Move the file yourself.** Helio works offline.\n\nIf you only want the notes on the other device, you can export them as MIDI.",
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
        "**Neither free app opens Live Sets (.als).** Export audio for finished sounds and MIDI for parts you want to rewrite.",
      columns: ["Live Set (.als)", "Exported audio or MIDI", "What to expect"],
      rows: [
        {
          app: "openDAW",
          cells: [
            { status: "missing", text: "Can’t open .als" },
            { status: "verified", text: "Audio clips go on its timeline" },
            "Export each track you want to keep from Live as audio. You can trim and move it in openDAW, but **not change its notes**.",
          ],
        },
        {
          app: "Helio",
          cells: [
            { status: "missing", text: "Can’t open .als" },
            { status: "partial", text: "MIDI for parts to rewrite" },
            "Export the part as MIDI to rewrite the notes in Helio. To keep the synth’s sound, **export audio for a timeline app such as openDAW**.",
          ],
        },
      ],
      caption:
        "Helio let us select an empty Live Set but didn’t open it. A short MIDI melody exported from Live came into Helio with all 8 notes.",
    },
    body: "**Start every audio export at the same bar** so the parts line up. You’ll still need Live to change the original instruments, effects and scenes.",
    evidence: {
      label: "Exporting from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
};
