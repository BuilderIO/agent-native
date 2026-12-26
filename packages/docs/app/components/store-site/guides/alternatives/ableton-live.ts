import { clipSlide, opendawPlay } from "../clips";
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
  lead: "**Ableton Live is still the studio to keep if you piece vocals together from multiple takes or rely on VST instruments on stage.** For free beat-making or sketching melodies, **openDAW** and **Helio** each replace part of it, though openDAW can’t open a Live Set and we haven’t confirmed whether Helio can.",
  overview:
    "**openDAW** puts a timeline, mixer and loop launcher in a browser tab with built-in instruments. **Helio** focuses on writing melodies and chords on a scale-lit grid. Moving parts out of a Live Set means exporting audio clips for openDAW or MIDI notes to rewrite in Helio.",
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
        "Live combines a timeline and a loop grid with recording and VST plug-ins in one studio you can buy outright, rather than rent.",
      good: [
        "**Arrangement can wait until the parts click.** In Session View you can fire off a new bass line while the drums keep playing, and one group says they leave the song’s order until mixdown.",
        "**Take comping is built in.** Ableton’s edition guide lists tools for piecing a vocal or performance together from several recordings.",
        "**Your VST instruments come along.** Unlike openDAW, Live hosts standard VST synths and effects you already own.",
      ],
      bad: [
        "**The entry edition has a low track limit.** Live Intro stops at 16 tracks, which fills up fast if you mix drums and voices separately.",
        "**Live latency can catch performers out.** One guitarist heard enough delay through Live to go back to pedals, so test your interface before a show.",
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
        "openDAW puts a timeline, mixer, loop launcher and built-in instruments in a browser tab.",
      unique:
        "**Two people can work on the same song.** The openDAW manual describes live rooms on the website. The Agent-Native version keeps projects on your computer and leaves out live rooms.",
      good: "openDAW gives you a proper timeline, a mixer, a generous set of instruments and effects, loop launching and automation that reaches even the tempo. You can **save a finished mix as audio**.",
      bad: "**openDAW uses WebCLAP plug-ins instead of VSTs.** Export parts that rely on a VST synth as audio before moving them. The Agent-Native version can’t use a microphone or a MIDI keyboard.",
      slides: [clipSlide(opendawPlay)],
      review: {
        intro:
          "openDAW is the closer free match to Live’s beat-making and mixing workflow, though the Agent-Native version leaves out microphones, MIDI keyboards and live rooms that the website version offers.",
        good: [
          "**Its built-in sounds are a real starting point.** One user praised its instruments, especially the physical modelling synthesis, so you can build a drum pattern and bass line without hunting for extras.",
          "**Two people can edit one song on the website.** openDAW’s manual describes live rooms for collaborating in the browser.",
          "**Tempo isn’t locked.** Its manual covers tempo automation to speed up a chorus or slow down an ending.",
        ],
        bad: [
          "**The website and Agent-Native editions keep separate copies.** You can save a song as an .odb bundle in both, but we haven’t checked whether it opens with its sounds on another Mac. The Agent-Native version blocks microphones, MIDI keyboards and live rooms.",
          "**Your VST synths stay in Live.** openDAW uses browser WebCLAP plug-ins instead of VSTs, so parts that depend on a VST need exporting as audio first.",
          "**Heavy modulation gets cluttered.** One contributor noted that its global modulation page becomes hard to sort through once you have 20 modulators.",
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
          "Helio is a focused MIDI sketchpad for writing melodies and chords, not a full recording studio.",
        good: [
          "**Trying a risky chorus is painless.** Its documentation describes built-in version history, so you can save a section, try another ending and go back if the first was better.",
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
            "We haven’t confirmed whether Helio can open a Live Set. Export the part as MIDI to rewrite the notes in Helio. To keep the synth’s sound, export audio for use in an app such as openDAW.",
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
