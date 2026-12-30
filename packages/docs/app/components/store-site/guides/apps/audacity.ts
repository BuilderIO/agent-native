import { auditionPerformance } from "../audition-performance";
import { auditionQuote } from "../review-quotes";
import type { AppGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const audacity: AppGuide = {
  id: "audacity",
  name: "Audacity",
  path: "/apps/reviews/audacity/",
  title: "Audacity review: Is it a good free alternative to Audition in 2027?",
  description:
    "Audacity suits people who record and clean up speech and want to stop paying. Keep Audition if you process files by the folder or trade sessions.",
  edition:
    "December 2026 · Audacity 4.0.2 for Mac, Windows and Linux · The Agent-Native version requires a Mac with Apple silicon",
  choice: "A free Adobe Audition alternative for voice recordings",
  reason:
    "Audacity handles recording, cleaning up steady noise and exporting MP3s for free. Opening an Audacity 3 project in version 4 converts it into a format version 3 can’t read.",
  window: {
    src: "/store-preview/guides/audacity/main-audacity.webp",
    width: 2200,
    height: 1380,
    alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
  },
  slides: [
    {
      src: "/store-preview/guides/audacity/main-audacity.webp",
      alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
      credit: works.macleod,
      width: 2200,
      height: 1380,
    },
  ],
  verdict: {
    intro:
      "**Audacity** lets you edit interviews and clean up background noise for free. Audition saves time if you need to apply the same effects to a whole folder.",
    good: [
      "**You can reduce steady noise.** Give Audacity a few seconds of fan noise or tape hiss on its own, and it cleans the rest of the recording with it.",
      "**Everyone you work with can have it.** Audacity is free on Windows, Mac and Linux, so a co-host or a whole class can use the same program without anyone paying for Audition.",
      "**You can move several clips together.** That helps when an interview and the music under it have to shift at the same time.",
    ],
    bad: [
      "**Version 4 is missing some tools for now.** It has no macros for running the same effects on many files, and no time tracks or MIDI tracks. If you depend on those, stay on version 3.",
      "**There’s no mixer window.** Each track has its own volume and effects. That’s enough for an interview, but Audition is the better place for a show with twenty tracks.",
      "**People still report crashes and lost work.** Audacity saves while you record, but automatic crash recovery isn’t in version 4.0 yet.",
    ],
  },
  headline: "How does Audacity feel next to Adobe Audition?",
  body: "**The everyday jobs for podcasts, voice-overs and interviews carry over.** You record a voice, reduce steady noise, dip a music bed under narration directly on the clip and export an MP3.\n\nThe biggest change is that there’s no mixer window. Version 4 also has a new look, and one person couldn’t get used to its waveform colors.",
  result:
    "**You can spot a stray tone in the spectrogram and select it**, in either app. In Audacity we cut a high beep over speech without shortening the recording. A beep at the same pitch as the voice is harder to separate.",
  snag: "**Version 4 converts an older project into a copy that version 3 can’t open.** Finish any project you need to share with a version 3 user before moving it to version 4.",
  comparison: "Features",
  tradeoff:
    "**Audacity covers the cleaning and cutting that most voice work needs.** Audition is still the better place for a big batch or a complicated mix. It can run the same set of effects over a folder of files, and Audacity 4 has no macros yet.",
  performance: auditionPerformance.summary,
  compatibility: {
    heading: "Can I open my Audition sessions in Audacity?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Audition’s cuts and effects don’t stay editable in Audacity.** Moving a project takes exporting each track as audio, while edited WAV files came back intact in Audition.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Audition session",
          cells: [
            {
              status: "missing",
              text: "No session import listed",
              source:
                "https://manual.audacityteam.org/man/importing_audio.html",
            },
            "We haven’t tested this transfer from Audition; export each track as its own audio file.",
          ],
        },
        {
          app: "WAV edits back to Audition",
          cells: [
            { status: "verified", text: "20 of 20 passed" },
            "Short mono WAV edits came back intact in Audition, though Audacity can add very faint noise outside the edited part, too small to see in Audition’s normal view.",
          ],
        },
        {
          app: "Audacity 3 project",
          cells: [
            { status: "partial", text: "Opens in 4 (one-way)" },
            "Version 4 makes **a copy that version 3 can’t open**, and doesn’t have time tracks or MIDI tracks yet.",
          ],
        },
      ],
      caption:
        "This result covers how short mono WAV files looked in Audition’s waveform display. We didn’t compare the sound.",
    },
    body: "**Drop exported Audition tracks at the start of a new Audacity project** to line them up.",
    evidence: {
      label: "What changes between Audacity 3 and 4",
      href: "https://www.audacityteam.org/manual/audacity-3-to-4-transition-guide/",
    },
  },
  takeaway:
    "**Choose Audacity if you record people talking and want to stop paying for Audition.**\n\n**Stay with Audition if you process files by the folder**, build long shows from many tracks in a full mixer, or trade sessions with other people who use it.\n\n**Already happy in Audacity 3? There’s no rush.** Version 4.1 is on its way and brings macros back, though you’ll have to rebuild your own.",
  method: [
    [
      "The 20 recordings are five-second excerpts from a public collection made for sound recognition research. All 20 recordings we edited opened in Audition with the edits intact.",
    ],
    [
      "On Linux, we used Audacity 4.0.2 to make one second of each of 20 five-second mono recordings 3 dB quieter, then opened the WAV copies in Audition.",
    ],
    [
      "In Audition itself, we made the same change to the same 20 recordings: one second lowered by 3 dB, saved as WAV, closed and reopened. 20 of the 20 came back right.",
    ],
    [
      "Nothing outside the edited second changed in any file, and the edit measures 3 dB in all 20. This is one kind of edit on short mono recordings, so it says nothing about multitrack projects, effects, stereo or long files.",
    ],
    [
      "AI models judged pictures of the waveform, not sound, and nobody listened to the files. One file passed with two of three votes. The faint noise Audacity added didn’t appear in copies edited the same way in SoundCraft.",
    ],
    [
      "The noise reduction, bleep and beep pictures show Audacity 4.0.2 for Mac. The sentence we bleeped was read by a computer voice. In a separate test, we selected a 4,000 Hz tone over synthetic speech from 1.82 to 4.08 seconds. Between 2.2 and 3.8 seconds, the level from 3,900 to 4,100 Hz fell by 125 dB. The level from 150 to 2,500 Hz changed by less than 0.001 dB. Both files had 396,042 samples. We didn’t judge the sound by ear.",
    ],
  ],
  credits: [works.esc50, works.macleod],
  original: "audition",
  stories: [
    {
      kind: "story",
      id: "steady-noise",
      taskGuide: {
        path: "/apps/guides/remove-background-noise-audacity/",
        task: "removing background noise in Audacity",
      },
      heading: "Can Audacity clean up a noisy recording?",
      blocks: [
        {
          text: [
            "**Yes, if the noise is steady, such as a fan or a hum.** It learns the sound from a moment when nobody is talking, then takes it out of the rest.",
          ],
        },
        {
          text: [
            "You can listen to what it’s about to remove, so you’ll notice if it’s cutting into someone’s voice.",
          ],
        },
        {
          images: [
            {
              label: "Audacity",
              src: "/store-preview/guides/audacity/audacity-noise-reduction.webp?v=3dae2225df",
              alt: "The Noise reduction window in Audacity, with a button to learn the noise and sliders for how much to take out",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "**Audition works the same way.** We haven’t compared how clean the two apps sound.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "how noise reduction works in Audacity",
          href: "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "voice-and-music",
      heading: "Can you mix a voice with music in Audacity?",
      blocks: [
        {
          text: [
            "Our podcast has four color-coded tracks. The narrator, opening theme, background music and closing music each have their own volume control.",
          ],
        },
        {
          text: [
            "**You can turn the music down under the voice right on the clip**, then bring it back up when the talking stops.",
          ],
        },
        {
          images: [
            {
              label: "Audacity",
              detail: "Volume envelope",
              src: "/store-preview/guides/audacity/audacity-voice-music-envelope.webp?v=9362b7757b",
              alt: "Audacity narrator waveform above the green Theme track volume envelope dipping down under the voice and rising again afterward, with track labels visible inside the clips",
              width: 440,
              height: 355,
            },
          ],
        },
        {
          text: [
            "There’s no mixer window, so you set the volume and effects one track at a time. That’s fine for an interview. For a show with twenty tracks, Audition is easier to manage.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "bleep-word",
      heading: "Can you bleep out a word in Audacity?",
      blocks: [
        {
          text: [
            "Select the word and choose Generate > Tone. **The bleep replaces the word without shifting the rest of the sentence.**",
          ],
        },
        {
          images: [
            {
              label: "Before",
              detail: "Audacity",
              src: "/store-preview/guides/audacity/audacity-bleep-before.webp?v=14edb04ac7",
              alt: "The waveform of a spoken sentence in Audacity 4, with the word audio selected",
              width: 1280,
              height: 800,
            },
            {
              label: "After",
              detail: "Audacity",
              src: "/store-preview/guides/audacity/audacity-bleep-after.webp?v=3d4f2c6fda",
              alt: "The same sentence with a solid block of tone where the word was and the speech on either side unchanged",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "**At 0.8 amplitude, the bleep came out taller than the speech around it**, so lowering the amplitude keeps it closer to voice level. Undo brings the word back.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "beep",
      heading: "Can you remove a beep that overlaps speech?",
      blocks: [
        {
          text: [
            "**You can select a sound by its pitch as well as its time**, so one stray beep doesn’t have to cost you the whole moment. Both Audacity and Audition let you box a tone this way.",
          ],
        },
        {
          images: [
            {
              label: "Audacity",
              src: "/store-preview/guides/audacity/audacity-spectrogram.webp?v=4e15dfa1e7",
              alt: "Five beeps shown as bright bars in Audacity’s spectrogram, with the third one selected",
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "Audacity’s ",
            {
              text: "Spectral Delete tool",
              href: "https://www.audacityteam.org/manual/effects/spectral-tools/spectral-delete",
            },
            " targets the frequencies you select. In Audacity 4.0.2 for Mac, we selected a high beep in the spectrogram and chose Edit > Delete (Leave gap). The beep dropped sharply while the lower speech frequencies barely changed. If a beep covers part of a word at the same pitch, you may lose some of the word too.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "sibilance",
      heading: "Can Audacity soften harsh S sounds?",
      body: "**Yes, with the Tame sibilance mod from Apps & Mods.** Some voices and microphones make every S hiss.\n\nThe mod lowers only the harsh high frequencies when they spike, leaving the rest of the voice intact.\n\n**It starts at full strength, as shown here, so lower Reduction before applying it.** The mod runs in the Agent-Native version of Audacity, which requires an Apple silicon Mac and only opens files inside its own folder.\n\nAudition includes a de-esser out of the box.",
      images: [
        {
          label: "Audacity with the Tame sibilance mod",
          src: "/store-preview/guides/audacity/sibilance-audacity.webp",
          alt: "Tame sibilance in Audacity, set to start at 5,500 hertz",
        },
      ],
    },
  ],
  notes: {
    "cut-clips": "You can cut, trim and move parts of a recording in both.",
    fades:
      "Both fade a clip in and out and crossfade two clips where they meet.",
    loudness:
      "Audition matches loudness across several clips at once. Audacity sets the audio you select to one loudness target, so you match clips one at a time.",
    "noise-reduction":
      "Both learn the noise from a quiet moment, then take it out of the rest.",
    "spectral-selection":
      "Both apps let you select a beep by time and frequency. We reduced it in Audacity and didn’t test removal in Audition.",
    multitrack:
      "Audacity 4 has no mixer window. Each track has its own volume and effects.",
    recording:
      "The standard app records from a microphone. We haven’t checked recording in the Agent-Native version.",
    "volume-automation": "",
    "wav-mix":
      "Choose mono in Audacity’s export settings for a single voice recorded in mono.",
    mp3: "",
    omf: "Audacity can export each track as its own audio file instead, but your cuts and fades won’t stay editable.",
    macros:
      "Audacity 3 calls these macros. They’re back in the test version of Audacity 4.1.",
    sibilance:
      "Audition has a de-esser built in. Audacity gets one from the Tame sibilance mod.",
  },
  studies: {},
  questions: [
    [
      "Can Audacity record from a microphone or an old tape?",
      "**Yes.** Audacity records from any microphone your computer recognizes, and you can digitize tapes through your computer’s audio input or a USB audio adapter.\n\nGet Audacity from its own site for recording; we haven’t checked microphone recording in the Agent-Native version.",
      "Recording in Audacity",
      "https://www.audacityteam.org/manual/menu-bar/record/",
    ],
    [
      "Can Audacity record computer audio from a browser or app?",
      "**Yes, using BlackHole 2ch on a Mac or Windows WASAPI loopback on Windows.** Windows captures computer playback without extra drivers once audio is playing, while macOS needs a free virtual loopback driver and a Multi-Output Device.",
      "How to Record System Audio in Audacity on Mac and Windows",
      "/apps/guides/record-system-audio-audacity/",
    ],
    [
      "Will Audacity keep my recording safe?",
      "**Automatic saving is back, but crash recovery isn’t.** Version 4.0.2 restored automatic saving while you record.\n\nAutomatic recovery after a crash is only in the test version of 4.1 so far, and users still report crashes and lost work in 4.0.",
      "What Audacity 4.0.2 fixed",
      "https://github.com/audacity/audacity/releases/tag/Audacity-4.0.2",
    ],
    [
      "Can Audacity change the speed without changing the voice?",
      "**Yes.** You can stretch a clip on the timeline or enter an exact speed percentage while keeping pitch separate.\n\nAudacity 4.0 can’t play a file faster just for listening; that returns in 4.1.",
      "Changing speed in Audacity",
      "https://www.audacityteam.org/manual/clips/trim-and-stretch/",
    ],
    [
      "Should I get Audacity from Apps & Mods or its own site?",
      "**Get it from its own site if you want to record**, if your recordings are already on your computer, if you use Windows or Linux, or if you want to add your own plug-ins. The Agent-Native version is for Macs with Apple silicon and adds our mods.\n\nIt’s sealed off from the rest of your Mac, so it can’t open files outside its own folder, load outside plug-ins or save to the cloud. We haven’t checked recording in it.",
      "How the Agent-Native version of Audacity differs",
      "https://github.com/BuilderIO/agent-native/blob/main/mods/audacity/README.md",
    ],
  ],
  reports: [
    {
      name: "Adobe Audition",
      quotes: [auditionQuote],
      love: "**Repairing damaged recordings.**",
      miss: "**A one-time purchase** for people still using an older edition.",
    },
    {
      name: "Audacity",
      quotes: [
        {
          text: "Then I used Audacity to turn the terrible recording into a passable sound effect for the video games I was making.",
          emphasis: "terrible recording into a passable sound effect",
          source: "Hacker News, November 27, 2024",
          href: "https://news.ycombinator.com/item?id=42260335",
        },
      ],
      love: "**Quick cuts and simple audio cleanup** without a subscription.",
      miss: "**They miss being able to count on it.** Some report lost recordings, and version 4 has put off some people who were happy with version 3. Others have long found Audacity awkward to use.",
    },
  ],
};
