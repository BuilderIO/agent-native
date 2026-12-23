import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const audacity: AppGuide = {
  id: "audacity",
  name: "Audacity",
  path: "/apps/reviews/audacity/",
  title: "Audacity review: Is it a good free alternative to Audition in 2027?",
  description:
    "Audacity suits people who record and clean up speech and want to stop paying. Keep Audition if you process files by the folder or trade sessions.",
  edition: "December 2026 · Audacity 4.0.2 for Mac, Windows and Linux",
  choice: "A free audio editor for recording, cleaning up and cutting speech",
  reason:
    "Audacity gets a voice recording from microphone to finished MP3 without a subscription. Version 4 is a big, recent rewrite, so keep copies of anything that matters.",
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
      caption:
        "A podcast episode in Audacity 4. The green line on the theme is its volume, pulled down while the narrator speaks. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
    },
  ],
  verdict: {
    intro:
      "Audacity shows your recording as one long waveform that you cut, slide and trim like a strip of tape. It suits one or two voices that need recording, cleaning up and sending out. Version 4 changed the look and some old habits, so even longtime users have a little relearning to do.",
    good: [
      "**It can take out a steady noise.** Show Audacity a few seconds of a fan, a hum or tape hiss, and it removes that sound from the rest of the recording. Audition’s noise reduction works on the same idea.",
      "**Everyone you work with can have it.** Audacity is free on Windows, Mac and Linux, so a co-host or a whole class can use the same program without anyone paying for Audition.",
      "**You can change your mind about an effect.** Add a compressor or reverb to a track and it stays adjustable, so you can ease it off a week later.",
    ],
    bad: [
      "**Version 4 is missing some tools for now.** It has no macros for running the same effects on many files, and no time tracks or MIDI tracks. If you depend on those, stay on version 3.",
      "**There’s no mixer window.** Each track has its own volume and effects. That’s enough for an interview, but Audition is the better place for a show with twenty tracks.",
      "**People still report losing work after a crash.** Audacity 4.0.2 brought back automatic saving while you record, but automatic recovery after a crash is only in the test version of 4.1. Export a WAV of anything you couldn’t do again.",
    ],
  },
  headline: "Can Audacity replace Adobe Audition?",
  body: "**For podcasts, voice-overs and interviews, yes.** Audacity records, removes steady noise, cuts mistakes and saves an MP3. Editing is hands-on: pick up a piece of audio, drag it, shorten it from the edge and pull it back out later if you cut too much. Effects can run while the track plays, so you can change your mind about them. Version 4 also lets you move and trim several pieces at once.",
  result:
    "**Audacity can do part of the repair work people praise Audition for.** Both can show a recording as a picture of its pitches, where a steady whistle or beep stands out as its own shape. In Audacity you draw a box around it and choose Delete selection. Anything else at that pitch goes too, so it works best where the sound sits apart from the voice. Audition’s healing brush goes further with crackles and other messy noises.",
  snag: "**Audacity 4 is still settling in.** The latest update, 4.0.2, fixed crashes and bugs that damaged projects. Trying it is low risk: version 4 makes a new copy of an older project and leaves yours alone. **Work you do in version 4 can’t go back to version 3**, though, so don’t move a project you’re in the middle of.",
  comparison: "Features",
  tradeoff:
    "Audacity covers the cleaning and cutting that most voice work needs. **Audition is still the better place for a big batch or a complicated mix.** It can run the same set of effects over a folder of files, and Audacity 4 has no macros yet. Audacity 4 also has no mixer window, so you balance tracks one at a time beside the timeline.",
  compatibility: {
    heading: "Can I open my Audition sessions in Audacity?",
    body: "**No. You can bring the sound, but not the session.** When you export the mix from Audition, choose to save the tracks as separate files. Then drop them all at the start of a new Audacity project. Your cuts, fades and effects will be fixed in place, so keep the Audition session for anything you might need to change. Projects from Audacity 3 open in version 4, but it doesn’t have time tracks or MIDI tracks yet.",
    evidence: {
      label: "What changes between Audacity 3 and 4",
      href: "https://www.audacityteam.org/manual/audacity-3-to-4-transition-guide/",
    },
  },
  takeaway:
    "**Choose Audacity if you record people talking and want to stop paying for Audition.** Clean and cut one real episode in it before you cancel. **Stay with Audition if you process files by the folder**, build long shows from many tracks in a full mixer, or trade sessions with other people who use it. Already happy in Audacity 3? There’s no rush. Version 4.1 is on its way and brings macros back, though you’ll have to rebuild your own.",
  original: "audition",
  method: [
    [
      "On Linux we opened 20 five-second recordings in Audacity 4.0.2 and tried to turn down one second of each. One was already silent in that second. We exported all 20 as WAVs and opened them again in Audacity. All 19 edits were kept.",
    ],
  ],
  stories: [
    {
      kind: "images",
      id: "sibilance",
      heading: "Can Audacity soften harsh S sounds?",
      body: "**Yes, with the Tame sibilance mod from our Store.** Some voices and microphones make every S hiss. Select the voice, open Tame sibilance and choose Apply. It turns down only the high part of the sound, and only when it gets too loud, so the rest of the voice is left alone. Listen, and use Undo if it went too far. **It opens at full strength, as shown here, so turn Reduction down first.** The mod runs in the Store version of Audacity, which is for Macs with Apple silicon and only opens files from its own folder. Audition has a de-esser built in.",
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
      "Audacity removes a steady whistle or beep. Audition also has a healing brush for messier noises.",
    multitrack:
      "Audacity 4 has no mixer window. Each track has its own volume and effects.",
    recording:
      "Audacity keeps a new take as its own clip and can play you in before it starts.",
    "volume-automation": "",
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
      "Yes, if the noise is steady, like a fan, a hum or tape hiss. Select a few seconds of only the noise so Audacity can learn it, then apply it to the whole recording. Go gently, because too much makes a voice sound watery. It won’t take out a door slam or a barking dog.",
      "How noise reduction works in Audacity",
      "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction/",
    ],
    [
      "Can Audacity record from a microphone or an old tape?",
      "Yes. Pick your microphone in Audio setup and press R. For a tape, plug the player into your computer’s sound input or a small USB adapter and record that the same way. Get Audacity from its own site for this. We haven’t checked recording in the Store version.",
      "Recording in Audacity",
      "https://www.audacityteam.org/manual/menu-bar/record/",
    ],
    [
      "Will Audacity keep my recording safe?",
      "Mostly, but don’t rely on it alone. Update to 4.0.2 first, because it brought back automatic saving while you record. Automatic recovery after a crash is only in the test version of 4.1 so far. People still report losing work after a crash, so save as soon as you stop, then export a WAV of anything you can’t record again and play it back. Our edits survived when we reopened the WAV files on Linux.",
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
      "Should I get Audacity from our Store or its own site?",
      "Its own site, if you want to record, if your recordings are already on your computer, if you use Windows or Linux, or if you want to add your own plug-ins. The Store version is for Macs with Apple silicon and adds our mods. It’s sealed off from the rest of your Mac, so it can’t open files outside its own folder, load outside plug-ins or save to the cloud. We haven’t checked recording in it.",
      "How the Store version of Audacity differs",
      "https://github.com/BuilderIO/agent-native/blob/main/mods/audacity/README.md",
    ],
  ],
  reports: [
    {
      name: "Adobe Audition",
      love: "**People rate Audition as a serious editor that cleans up sound well.** A few single out seeing a noise on the screen and removing it.",
      miss: "**They miss owning it.** The monthly payment is what makes people who like Audition look for something else. A few also describe crashes and bugs.",
      quotes: [
        {
          text: "Had to used the Spectrogram in Audition and then hit the noise with the magic removal tool. Astonishing piece of kit",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/rdjarchive.bsky.social/post/3mjf533gth223",
        },
        {
          text: "Audition in particular is fantastic",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/gil.hova.net/post/3lu2oasyzd62f",
        },
        {
          text: "switched to Logic because I was tired of giving Adobe money for Audition",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/swizzlevixen.bsky.social/post/3n24yfi3m522u",
        },
        {
          text: "My Adobe Audition decided to reset itself to factory deleting every setting, shortcut, and preset",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/kinglowtier.bsky.social/post/3l6psg2bt2b2u",
        },
      ],
    },
    {
      name: "Audacity",
      love: "**People love how quickly they can get in, make a cut and get out.** Some keep Audacity for exactly that beside a bigger program.",
      miss: "**They miss being able to count on it.** Lost recordings hurt most, and version 4 has put off some people who were happy with version 3. Others have long found Audacity awkward to use.",
      quotes: [
        {
          text: "I already ditched Audition for Audacity, which is *much* simpler to use honestly, and I find I haven't lost anything",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/chrislaumanson.bsky.social/post/3n54wcqp64k2p",
        },
        {
          text: "Just discovered an incredible new Audacity technique to remove gross mouth noises",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/wadjeteyegames.com/post/3n5bfnqejpc22",
        },
        {
          text: "Edits on E70 a bit delayed by an Audacity crash where a big chunk of my audio for the episode was straight-up lost",
          source: "Bluesky, 2025, before Audacity 4",
          href: "https://bsky.app/profile/tieadullknot.bsky.social/post/3lqj3vslc4k2z",
        },
      ],
    },
  ],
};
