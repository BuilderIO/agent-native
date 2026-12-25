import type { AppGuide } from "../types";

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
  choice: "A free audio editor for recording, cleaning up and cutting speech",
  reason:
    "Audacity’s manual covers the whole job, from recording a voice to exporting an MP3. Keep a copy of your project before moving to version 4.",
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
      credit: {
        text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
      },
    },
  ],
  verdict: {
    intro:
      "Audacity shows your recording as one long waveform that you cut, slide and trim like a strip of tape. It suits one or two voices that need recording, cleaning up and sending out. Version 4 changed the look, and one person couldn’t get used to the new waveform colors.",
    good: [
      "**You can reduce steady noise.** Audacity’s manual recommends selecting a few seconds of fan noise or tape hiss without speech. The filter uses that sample to reduce the noise throughout the recording.",
      "**Everyone you work with can have it.** Audacity is free on Windows, Mac and Linux, so a co-host or a whole class can use the same program without anyone paying for Audition.",
      "**You can move several clips together.** Audacity’s version 4 release notes describe how to select and trim a group of clips. That helps when you need to move an interview and its music together.",
    ],
    bad: [
      "**Version 4 is missing some tools for now.** It has no macros for running the same effects on many files, and no time tracks or MIDI tracks. If you depend on those, stay on version 3.",
      "**There’s no mixer window.** Each track has its own volume and effects. That’s enough for an interview, but Audition is the better place for a show with twenty tracks.",
      "**People still report crashes and lost work.** Audacity 4.0.2 brought back automatic saving while you record, but automatic recovery after a crash is only in the test version of 4.1. Export a WAV of anything you couldn’t do again.",
    ],
  },
  headline: "Can Audacity replace Adobe Audition?",
  body: "**For podcasts, voice-overs and interviews, yes.** Audacity’s manual walks you through recording a voice, reducing steady noise and saving an MP3. For a music bed, draw the volume on the clip. We lowered the theme while the narrator spoke.",
  result:
    "We could pick out a beep in the spectrogram in both apps. Audacity’s source code includes a Spectral Delete tool, but we only tried selecting the beep. If a noise overlaps the voice at the same pitch, removing both can spoil a word.",
  snag: "Audacity’s 4.0.2 release notes list fixes for crashes and damaged projects. Version 4 makes a copy of an older project, but version 3 can’t open the new copy. Finish any project you need to share with a version 3 user before switching.",
  comparison: "Features",
  tradeoff:
    "Audacity covers the cleaning and cutting that most voice work needs. **Audition is still the better place for a big batch or a complicated mix.** It can run the same set of effects over a folder of files, and Audacity 4 has no macros yet. Audacity 4 also has no mixer window, so you balance tracks one at a time beside the timeline.",
  compatibility: {
    heading: "Can I open my Audition sessions in Audacity?",
    body: "**Keep your Audition session for future edits.** We haven’t tried this transfer from Audition. When you export the mix from Audition, choose to save the tracks as separate files. Then drop them all at the start of a new Audacity project. Your cuts, fades and effects will be fixed in place, so keep the Audition session for anything you might need to change.\n\nIn the other direction, **all 20 short mono WAV recordings we edited in Audacity opened in Audition with the edits intact.** Audacity’s copies had very faint noise added outside the part we edited, too small to see in Audition’s normal view. The copies we edited the same way in SoundCraft didn’t have it.\n\nProjects from Audacity 3 open in version 4, but it doesn’t have time tracks or MIDI tracks yet.",
    evidence: {
      label: "What changes between Audacity 3 and 4",
      href: "https://www.audacityteam.org/manual/audacity-3-to-4-transition-guide/",
    },
  },
  takeaway:
    "**Choose Audacity if you record people talking and want to stop paying for Audition.** Clean and cut one real episode in it before you cancel. **Stay with Audition if you process files by the folder**, build long shows from many tracks in a full mixer, or trade sessions with other people who use it. Already happy in Audacity 3? There’s no rush. Version 4.1 is on its way and brings macros back, though you’ll have to rebuild your own.",
  method: [
    [
      "The 20 recordings are five-second excerpts from a public collection made for sound recognition research. All 20 recordings we edited opened in Audition with the edits intact. On Linux, we used Audacity 4.0.2 to make one second of each of 20 five-second mono recordings 3 dB quieter, then opened the WAV copies in Audition.",
    ],
    [
      "In Audition itself, we made the same change to the same 20 recordings: one second lowered by 3 dB, saved as WAV, closed and reopened. 20 of the 20 came back right. Nothing outside the edited second changed in any file, and the edit measures 3 dB in all 20. This is one kind of edit on short mono recordings, so it says nothing about multitrack projects, effects, stereo or long files. AI models judged pictures of the waveform, not sound, and nobody listened to the files. One file passed with two of three votes.",
    ],
  ],
  credits: [
    {
      text: "Test recordings: ESC-50 (ESC-10 subset) by Karol J. Piczak, CC BY 3.0, clips from Freesound. We changed the volume.",
      href: "https://github.com/karolpiczak/ESC-50",
      license: "https://creativecommons.org/licenses/by/3.0/",
    },
  ],
  original: "audition",
  stories: [
    {
      kind: "images",
      id: "sibilance",
      heading: "Can Audacity soften harsh S sounds?",
      body: "**Yes, with the Tame sibilance mod from Apps & Mods.** Some voices and microphones make every S hiss. Select the voice, open Tame sibilance and choose Apply. It turns down only the high part of the sound, and only when it gets too loud, so the rest of the voice is left alone. Listen, and use Undo if it went too far. **It opens at full strength, as shown here, so turn Reduction down first.** The mod runs in the Agent-Native version of Audacity, which is for Macs with Apple silicon and only opens files from its own folder. Audition has a de-esser built in.",
      images: [
        {
          label: "Audacity with the Tame sibilance mod",
          src: "/store-preview/guides/audacity/sibilance-audacity.webp",
          alt: "Tame sibilance in Audacity, set to start at 5,500 hertz",
        },
      ],
      credit: [],
    },
  ],
  notes: {
    "noise-reduction":
      "Both learn the noise from a quiet moment, then take it out of the rest.",
    "spectral-selection":
      "We selected a beep by time and frequency in both apps. We didn’t try removing it.",
    multitrack:
      "Audacity 4 has no mixer window. Each track has its own volume and effects.",
    recording:
      "Audacity’s manual explains how to choose a microphone. We haven’t checked recording in the Agent-Native version.",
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
      "Can Audacity remove background noise?",
      "Yes, if the noise is steady. Audacity’s guide recommends taking a noise profile from a stretch with just the fan or hum. Listen to what the filter would remove. If you hear words, reduce the strength.",
      "How noise reduction works in Audacity",
      "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction/",
    ],
    [
      "Can Audacity record from a microphone or an old tape?",
      "Yes. Audacity’s manual says to select your microphone in Audio setup and press R. For a tape, plug the player into your computer’s sound input or a small USB adapter and record that the same way. Get Audacity from its own site for this. We haven’t checked recording in the Agent-Native version.",
      "Recording in Audacity",
      "https://www.audacityteam.org/manual/menu-bar/record/",
    ],
    [
      "Will Audacity keep my recording safe?",
      "Mostly, but don’t rely on it alone. Update to 4.0.2 first, because it brought back automatic saving while you record. Automatic recovery after a crash is only in the test version of 4.1 so far. People still report crashes and lost work, so save as soon as you stop, then export a WAV of anything you can’t record again and play it back.",
      "What Audacity 4.0.2 fixed",
      "https://github.com/audacity/audacity/releases/tag/Audacity-4.0.2",
    ],
    [
      "Can Audacity change the speed without changing the voice?",
      "Yes. Drag the lower edge handle of a clip to make it slower or faster. A percentage appears on the clip, and you can click it to type an exact number. Pitch has its own setting. What Audacity 4.0 can’t do is just play a file faster while you listen. That returns in 4.1.",
      "Changing speed in Audacity",
      "https://www.audacityteam.org/manual/clips/trim-and-stretch/",
    ],
    [
      "Should I get Audacity from Apps & Mods or its own site?",
      "Its own site, if you want to record, if your recordings are already on your computer, if you use Windows or Linux, or if you want to add your own plug-ins. The Agent-Native version is for Macs with Apple silicon and adds our mods. It’s sealed off from the rest of your Mac, so it can’t open files outside its own folder, load outside plug-ins or save to the cloud. We haven’t checked recording in it.",
      "How the Agent-Native version of Audacity differs",
      "https://github.com/BuilderIO/agent-native/blob/main/mods/audacity/README.md",
    ],
  ],
  reports: [
    {
      name: "Adobe Audition",
      love: "**One editor still turns to Audition to repair damaged recordings.**",
      miss: "**A former beta tester questioned the subscription.** They were still using CS6 in 2022.",
    },
    {
      name: "Audacity",
      love: "**People love how quickly they can make a cut.** One person uses Audacity for simple edits after exporting from a bigger program. Another prefers it to REAPER for voice clips.",
      miss: "**They miss being able to count on it.** Some report lost recordings. Version 4 has put off some people who were happy with version 3. Others have long found Audacity awkward to use.",
    },
  ],
};
