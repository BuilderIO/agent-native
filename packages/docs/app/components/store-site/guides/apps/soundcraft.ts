import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const soundcraft: AppGuide = {
  id: "soundcraft",
  name: "SoundCraft",
  path: "/apps/reviews/soundcraft/",
  title:
    "SoundCraft review: A free mixing studio compared with Audition in 2027",
  description:
    "SoundCraft suits mixing voices that are already clean with music. Keep Audition if you rescue noisy recordings or share sessions with a team.",
  edition:
    "Tested December 2026 · SoundCraft 0.21.0 on a Mac with Apple silicon",
  choice:
    "A free, open-source mixing studio for people whose recordings are already clean",
  reason:
    "SoundCraft is for finishing a show: balancing voices, fading music under them and getting the whole thing to the right loudness.",
  window: {
    src: "/store-preview/guides/audition/soundcraft-main.webp",
    width: 3200,
    height: 2000,
    alt: "A four-minute narrated episode in SoundCraft, with voice clips on top and music fading in and out on the tracks below",
  },
  slides: [
    {
      src: "/store-preview/guides/audition/soundcraft-mixer.webp",
      alt: "The SoundCraft mixer with EQ, compressor and maximizer windows open",
      caption:
        "The episode in SoundCraft’s mixer. The voice has its own EQ, de-esser and compressor, and a maximizer sets the loudness of the whole show.",
    },
    {
      src: "/store-preview/guides/audition/soundcraft-long-recording-cut.webp",
      alt: "A long recording that stops at 93 minutes, well before a marker showing where it should end",
      caption:
        "A recording of 1 hour 55 minutes after SoundCraft imported it. The last 22 minutes are missing.",
    },
  ],
  headline: "Can SoundCraft replace Audition?",
  body: "**For mixing a podcast with music, yes, if you check your work.** SoundCraft is laid out like Pro Tools, with a timeline for arranging and a separate mixer for balancing. It looks intimidating until you notice that every voice and every piece of music has the same strip with the same few controls.",
  result:
    "We adjusted the master maximizer and measured the exported episode at -16 LUFS with FFmpeg.",
  snag: "SoundCraft cut about 22 minutes from our 115-minute recording when converting from 44.1 to 48 kHz. At 44.1 kHz it kept the full recording. Check the length before editing.",
  comparison: "Features",
  tradeoff:
    "SoundCraft mixes better than it repairs. **It has a de-esser and a noise gate, but nothing that learns a fan or a hum and takes it out.** The Store version can’t record from a microphone either, so do your recording and cleanup somewhere else.",
  compatibility: {
    heading: "Can I bring in my Audition sessions?",
    body: "**Keep your Audition session for future edits.** To move the audio, export each track as a WAV from the same starting point and check the timing in SoundCraft. We haven’t tested that transfer. SoundCraft opens MP3 and saves WAV, AIFF or FLAC, so you’ll need another app for the final MP3.",
    evidence: {
      label: "See which files SoundCraft opens and saves",
      href: "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose SoundCraft if your voices are already clean and you want real control over the mix without paying every month.** Keep the original recordings, because its makers still call it pre-alpha. Stay with Audition if you rescue noisy recordings or hand sessions to a team that uses Adobe’s apps.",
  original: "audition",
  stories: [
    {
      kind: "images",
      id: "music-under-voice",
      heading: "Can SoundCraft fade music under a voice?",
      body: "**Yes, and you can see every fade in the show at once.** The white lines are the music’s volume, and moving a dot moves the fade. What doesn’t work so well: if a clip is still selected when you export, SoundCraft saves only that clip. The export window says so, but in small type, so clear the selection first.",
      images: [
        {
          label: "SoundCraft",
          src: "/store-preview/guides/audition/soundcraft-main.webp",
          alt: "Volume lines dipping under the narrator’s voice on two music tracks in SoundCraft",
        },
      ],
      credit: [
        "Narration: ",
        {
          text: "Farthest North",
          href: "https://archive.org/details/farthestnorth_2506_librivox",
        },
        ", LibriVox, public domain.",
        " Music: Frost Waltz, Reawakening and Ascending the Vale by ",
        {
          text: "Kevin MacLeod",
          href: "https://incompetech.com",
        },
        ", CC BY 4.0.",
      ],
    },
    {
      kind: "images",
      id: "podcast-loudness",
      heading: "Can SoundCraft get a podcast to the right loudness?",
      body: "**Use the maximizer on the master track.** Lowering the threshold raised the level of our episode. SoundCraft shows loudness after export, so check the finished mix and adjust again if needed.",
      images: [
        {
          label: "SoundCraft",
          src: "/store-preview/guides/audition/soundcraft-mixer.webp",
          alt: "The maximizer on SoundCraft’s master track, set to a threshold of -5.5 dB",
        },
      ],
      credit: [
        "Narration: ",
        {
          text: "Farthest North",
          href: "https://archive.org/details/farthestnorth_2506_librivox",
        },
        ", LibriVox, public domain.",
        " Music: Frost Waltz, Reawakening and Ascending the Vale by ",
        {
          text: "Kevin MacLeod",
          href: "https://incompetech.com",
        },
        ", CC BY 4.0.",
      ],
    },
    {
      kind: "images",
      id: "long-recording",
      heading: "Can SoundCraft handle a long recording?",
      body: "**Check the sample rate before importing a long interview.** We marked where the same 44.1 kHz recording should end in both pictures. In a 48 kHz session it stopped about 22 minutes early without warning. Both the app and the command-line tool cut it short. In a 44.1 kHz session the recording reached the marker.",
      images: [
        {
          label: "48 kHz session",
          src: "/store-preview/guides/audition/soundcraft-long-recording-cut.webp",
          alt: "The recording stops at 93 minutes, 22 minutes before the marker",
        },
        {
          label: "44.1 kHz session",
          src: "/store-preview/guides/audition/soundcraft-long-recording-whole.webp",
          alt: "The same recording reaches the marker at 115 minutes",
        },
      ],
      credit: [
        "Narration: ",
        {
          text: "Farthest North",
          href: "https://archive.org/details/farthestnorth_2506_librivox",
        },
        ", LibriVox, public domain.",
      ],
    },
  ],
  verdict: {
    intro:
      "SoundCraft is where a show comes together once the recording is done. You line up voices and music on a timeline, then switch to a mixer to set how loud each one sits. If you’ve used Pro Tools, you’ll know your way around. If you’ve only used Audacity, set aside an evening to get your bearings.",
    good: [
      "**You get a whole mixing desk for free.** Each voice can have its own EQ, de-esser and compressor, and voices can share one reverb so they sound like they’re in the same room. We used the mixer to balance one narrator, in six clips, with three pieces of music.",
      "**Nothing is locked in when the mix is done.** You can also export the voice and the music as separate files, so someone can swap a song later. Ours, made with the command line tool, added up to the mix as it was before we raised the loudness. In the app, turn off the maximizer (the loudness control), solo one track at a time and export the same stretch of time for each.",
      "**You can hand the tedious parts to an AI agent.** SoundCraft can be controlled by the agent you already use. On GitHub, a Linux audio engineer says this runs remarkably smoothly in real work.",
    ],
    bad: [
      "**Check that long recordings are all there.** In version 0.21.0, our recording of nearly two hours came in 22 minutes short and nothing told us. It happens when a long file’s sample rate doesn’t match the session’s. Choose the recording’s rate, often 44.1 kHz, when you create the session.",
      "**A mono voice comes out in stereo, with each side 3 dB lower.** On Linux, Bounce Mix in version 0.21.0 did this to all 20 of our mono field recordings, so check the level before you send a file on. To keep a recording mono at its original level, select the clips you want, press Cmd+Shift+K on Mac or Ctrl+Shift+K on Windows and Linux, and choose a folder. You’ll get a separate WAV for each clip, without anything you did in the mixer. If you need the mixer, raise the voice’s track by 3 dB. The file will still be stereo.",
      "**You’ll need a second app for rescue work.** A noise gate can hush the gaps between words, but nothing here learns a fan or a hum and takes it out. Clean the voice in Audacity, then bring it over as WAV.",
      "**You’re left to work it out yourself.** On GitHub in October 2026, a newcomer who knew Audacity couldn’t find any help files and found the menus confusing. Its makers call it pre-alpha, so keep your original recordings.",
    ],
  },
  notes: {},
  studies: {},
  questions: [
    [
      "Is SoundCraft free?",
      "**Yes, and it’s open source.** Its makers sell credits for AI tools, and you never need those to mix.",
      "SoundCraft on GitHub",
      "https://github.com/storytold/soundcraft",
    ],
    [
      "Can SoundCraft record my podcast?",
      "**The Store version can’t use a microphone.** The desktop version from its own site can. Or record in Audacity, which is also free, and bring the file over.",
      "SoundCraft on GitHub",
      "https://github.com/storytold/soundcraft",
    ],
    [
      "Can SoundCraft run my plug-ins?",
      "**Not in the Store version.** The desktop version from its own site can load VST3, CLAP and Audio Units. Users reported nearly silent playback on a Mac and a silent exported track on Windows. Check both playback and a short export before you count on a plug-in.",
      "What SoundCraft doesn’t do yet",
      "https://github.com/storytold/soundcraft/blob/main/docs/gaps.md",
    ],
    [
      "Does SoundCraft work with my audio interface?",
      "**The desktop version lets you pick one to play and record through.** What it can’t do yet is send each input to its own track, so it isn’t ready for recording a whole band.",
      "SoundCraft and audio interfaces",
      "https://github.com/storytold/soundcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can I make music in SoundCraft too?",
      "**Yes.** It comes with two synths and a sampler. The Strum chords mod makes stiff chords sound played by hand, and Select alternates picks every other note so you can soften it.",
      "Mods for SoundCraft",
      "https://www.agent-native.com/apps/store/soundcraft/",
    ],
  ],
};
