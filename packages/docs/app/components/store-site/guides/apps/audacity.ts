import { auditionPerformance } from "../audition-performance";
import { audacityNoiseReduction, clipSlide } from "../clips";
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
    "Audacity handles recording, cleaning up steady noise and exporting MP3s for free. Keep a backup of any Audacity 3 project before opening it in version 4.",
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
    clipSlide(audacityNoiseReduction),
  ],
  verdict: {
    intro:
      "Audacity takes a rough voice recording, hushes the fan behind it and hands you an MP3. If you’re paying for Audition every month, **could it handle your longest show and your noisiest recording?**",
    good: [
      "**You can reduce steady noise.** Give Audacity a few seconds of fan noise or tape hiss on its own, and it cleans the rest of the recording with it.",
      "**Everyone you work with can have it.** Audacity is free on Windows, Mac and Linux, so a co-host or a whole class can use the same program without anyone paying for Audition.",
      "**You can move several clips together.** That helps when an interview and the music under it have to shift at the same time.",
    ],
    bad: [
      "**Version 4 is missing some tools for now.** It has no macros for running the same effects on many files, and no time tracks or MIDI tracks. If you depend on those, stay on version 3.",
      "**There’s no mixer window.** Each track has its own volume and effects. That’s enough for an interview, but Audition is the better place for a show with twenty tracks.",
      "**People still report crashes and lost work.** Audacity saves while you record, but it can’t recover a project by itself after a crash yet. Export a WAV of anything you couldn’t do again.",
    ],
  },
  headline: "How does Audacity feel next to Adobe Audition?",
  body: "**The everyday jobs for podcasts, voice-overs and interviews carry over.** You record a voice, reduce steady noise, dip a music bed under narration directly on the clip and export an MP3.\n\nThe biggest change is that there’s no mixer window. Version 4 also has a new look, and one person couldn’t get used to its waveform colors.",
  result:
    "**You can spot a stray tone in the spectrogram and select it**, in either app. Audacity also has a tool for deleting it, which we haven’t tried, and a noise at the same pitch as the voice can still spoil a word.",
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
        "Keep your original Audition session for future edits, because its cuts and effects won’t stay editable in Audacity.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Audition session",
          cells: [
            { status: "unknown", text: "Export tracks as audio" },
            "We haven’t tested this transfer from Audition; export each track as its own audio file.",
          ],
        },
        {
          app: "WAV edits back to Audition",
          cells: [
            { status: "verified", text: "20 of 20 passed" },
            "The edits were intact when Audition opened all 20 short mono WAV files. Audacity added very faint noise outside the edited second, too small to see in Audition’s normal view.",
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
        "The 20 files were five-second mono recordings, edited on Linux. We checked how they looked in Audition, not how they sound.",
    },
    body: "**Drop exported Audition tracks at the start of a new Audacity project** to line them up.",
    evidence: {
      label: "What changes between Audacity 3 and 4",
      href: "https://www.audacityteam.org/manual/audacity-3-to-4-transition-guide/",
    },
  },
  takeaway:
    "**Choose Audacity if you record people talking and want to stop paying for Audition.** Clean and cut one real episode in it before you cancel.\n\n**Stay with Audition if you process files by the folder**, build long shows from many tracks in a full mixer, or trade sessions with other people who use it.\n\n**Already happy in Audacity 3? There’s no rush.** Version 4.1 is on its way and brings macros back, though you’ll have to rebuild your own.",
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
      "The noise reduction, bleep and beep pictures show Audacity 4.0.2 for Mac. The sentence we bleeped was read by a computer voice.",
    ],
  ],
  credits: [works.esc50, works.macleod],
  original: "audition",
  stories: [
    {
      kind: "story",
      id: "steady-noise",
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
              src: "/store-preview/guides/audacity/audacity-noise-reduction.webp",
              alt: "The Noise reduction window in Audacity, with a button to learn the noise and sliders for how much to take out",
              width: 1440,
              height: 900,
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
            "**Yes, with a track for the voice and one for each piece of music.** In the episode pictured under “How does Audacity feel next to Adobe Audition?”, the narrator, theme, background and closing music each have a color.",
          ],
        },
        {
          text: [
            "**You can turn the music down under the voice right on the clip**, then bring it back up when the talking stops.",
          ],
        },
        {
          text: [
            "**There’s no mixer window**, so you set the volume and effects one track at a time. That’s fine for an interview. For a show with twenty tracks, Audition is easier to manage.",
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
            "**Yes. Select the word, then choose Generate > Tone.** The tone fills exactly the part you selected, so the rest of the sentence stays where it was.",
          ],
        },
        {
          images: [
            {
              label: "Before",
              detail: "Audacity",
              src: "/store-preview/guides/audacity/audacity-bleep-before.webp",
              alt: "The waveform of a spoken sentence in Audacity 4, with the word Tuesday selected",
              width: 1280,
              height: 480,
            },
            {
              label: "After",
              detail: "Audacity",
              src: "/store-preview/guides/audacity/audacity-bleep-after.webp",
              alt: "The same sentence with a solid block of tone where the word was and the speech on either side unchanged",
              width: 1280,
              height: 480,
            },
          ],
        },
        {
          text: [
            "At the volume we used (0.8), the tone was taller than the speech around it, so **choose a lower amplitude and listen back** before you publish. Undo brings the word back.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "beep",
      heading: "Can you take a beep out without cutting the words around it?",
      blocks: [
        {
          text: [
            "**You can select a sound by its pitch as well as its time**, so one stray beep doesn’t have to cost you the whole moment. We made that selection in both Audacity and Audition.",
          ],
        },
        {
          images: [
            {
              label: "Audacity",
              src: "/store-preview/guides/audacity/audacity-spectrogram.webp",
              alt: "Five beeps shown as bright bars in Audacity’s spectrogram, with the third one selected",
              width: 1440,
              height: 900,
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
            " takes the sound out. We haven’t tried that step. If a beep covers part of a word at the same pitch, you may lose some of the word too.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "sibilance",
      heading: "Can Audacity soften harsh S sounds?",
      body: "**Yes, with the Tame sibilance mod from Apps & Mods.** Some voices and microphones make every S hiss.\n\nThe mod lowers only the harsh high frequencies when they spike, leaving the rest of the voice intact.\n\n**It starts at full strength, as shown here, so turn Reduction down before applying it** and listen back. The mod runs in the Agent-Native version of Audacity, which requires an Apple silicon Mac and only opens files inside its own folder.\n\nAudition includes a de-esser out of the box.",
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
      "We selected a beep by time and frequency in both apps. We didn’t try removing it.",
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
      "Will Audacity keep my recording safe?",
      "**Mostly, but don’t rely on it alone.** Update to 4.0.2 first, because it brought back automatic saving while you record.\n\nAutomatic recovery after a crash is only in the test version of 4.1 so far. People still report crashes and lost work, so save as soon as you stop, then export a WAV of anything you can’t record again and play it back.",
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
      love: "**One editor still turns to Audition to repair damaged recordings.**",
      miss: "**A former beta tester questioned the subscription.** They were still using CS6 in 2022.",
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
      love: "**People love how quickly they can make a cut.** One person uses Audacity for simple edits after exporting from a bigger program. Another prefers it to REAPER for voice clips.",
      miss: "**They miss being able to count on it.** Some report lost recordings, and version 4 has put off some people who were happy with version 3. Others have long found Audacity awkward to use.",
    },
  ],
};
