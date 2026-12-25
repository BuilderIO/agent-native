import { auditionPerformance } from "../audition-performance";
import { clipSlide, soundcraftZoom } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const soundcraft: AppGuide = {
  id: "soundcraft",
  name: "SoundCraft",
  path: "/apps/reviews/soundcraft/",
  title: "SoundCraft review: Can it replace Audition in 2027?",
  description:
    "SoundCraft is a free, open-source mixing studio for finishing a show from clean voices and music. Rescuing noisy recordings and shared team sessions are where Audition differs.",
  edition: "December 2026 · SoundCraft 0.21.0 · Get installs the web edition",
  choice:
    "A free, open-source mixing studio for people whose recordings are already clean",
  reason:
    "SoundCraft is for finishing a show: balancing voices, fading music under them and getting the whole thing to the right loudness.",
  window: {
    src: "/store-preview/apps/soundcraft-clip.webp",
    width: 1280,
    height: 744,
    alt: "SoundCraft with six tracks of drums, bass, keys, pads, lead and arp on the timeline",
  },
  slides: [
    clipSlide(soundcraftZoom),
    {
      src: "/store-preview/guides/audition/soundcraft-mixer.webp",
      alt: "The SoundCraft mixer with EQ, compressor and maximizer windows open",
      credit: {
        text: "SoundCraft on a Mac. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
      },
    },
  ],
  headline: "Can SoundCraft replace Audition?",
  body: "**SoundCraft fits mixing a podcast with music, provided you check your work.** It is laid out like Pro Tools, with a timeline for arranging and a separate mixer for balancing. It looks intimidating until you notice that every voice and every piece of music has the same strip with the same few controls.",
  result:
    "The maximizer can bring a quiet episode up to a set loudness. On a Mac, it took ours from −21.5 to −16 LUFS. Check the loudness after export to see if you need another adjustment.",
  snag: "On the Mac, SoundCraft cut about 22 minutes from our 115-minute recording when converting from 44.1 to 48 kHz. At 44.1 kHz it kept the full recording. Check the length before editing.",
  comparison: "Features",
  tradeoff:
    "SoundCraft mixes better than it repairs. **It has a de-esser and a noise gate, but nothing that learns a fan or a hum and takes it out.** The Agent-Native version can’t record from a microphone either, so do your recording and cleanup somewhere else.",
  performance: auditionPerformance.summary,
  compatibility: {
    heading: "Can I bring in my Audition sessions?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the Audition session and originals; check timing and length after every move.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Audition session into SoundCraft",
          cells: [
            { status: "unknown", text: "Transfer untested" },
            "Keep the Audition session for editable cuts, fades and effects. Export each track as WAV from the same starting point and check timing in SoundCraft. That transfer is untested here.",
          ],
        },
        {
          app: "SoundCraft edits out to Audition (WAV)",
          cells: [
            { status: "verified", text: "20 of 20 intact" },
            "All 20 short mono WAV recordings we edited in SoundCraft opened in Audition with edits intact. SoundCraft saves 16-bit recordings as 24-bit files, so copies are larger.",
          ],
        },
        {
          app: "Final MP3 out",
          cells: [
            { status: "missing", text: "Can’t save MP3" },
            "SoundCraft opens MP3 and saves WAV, AIFF or FLAC. Another app makes the final MP3.",
          ],
        },
        {
          app: "Long recording, 44.1 kHz source into a 48 kHz session",
          cells: [
            { status: "partial", text: "Last ~22 min cut on the Mac" },
            "This was our 115-minute recording. In a 44.1 kHz session it kept its full length, so match the session to the recording.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "See which files SoundCraft opens and saves",
      href: "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose SoundCraft if your voices are already clean and you want real control over the mix without paying every month.** Keep the original recordings, because its makers still call it pre-alpha. Stay with Audition if you rescue noisy recordings or hand sessions to a team that uses Adobe’s apps.",
  method: [
    [
      "The 20 recordings are five-second excerpts from a public collection made for sound recognition research. All 20 recordings we edited in its web edition opened in Audition with the edits intact.",
    ],
    [
      "On a Mac we mixed six clips of one narrator’s voice with three pieces of music. We made the separate voice and music files with SoundCraft’s command-line tool. On Linux, we tried Bounce Mix on 20 mono field recordings.",
    ],
    [
      "In SoundCraft’s web edition (0.21.0), we made one second of each of 20 short mono recordings 3 dB quieter. We used Export Clips as Files and opened the WAV copies in Audition. We didn’t judge the sound by ear.",
    ],
    [
      "In Audition itself, we made the same change to the same 20 recordings: one second lowered by 3 dB, saved as WAV, closed and reopened. All 20 kept the 3 dB edit, and nothing outside the edited second changed. This is one kind of edit on short mono recordings, so it says nothing about multitrack projects, effects, stereo or long files. AI models judged pictures of the waveform, not sound, and nobody listened to the files. One file passed with two of three votes.",
    ],
  ],
  credits: [
    {
      text: "Test recordings: ESC-50 (ESC-10 subset) by Karol J. Piczak, CC BY 3.0, clips from Freesound. We changed the volume.",
      href: "https://github.com/karolpiczak/ESC-50",
      license: "https://creativecommons.org/licenses/by/3.0/",
    },
    {
      text: "Speed test: “Frost Waltz” and “Reawakening” by Kevin MacLeod (incompetech.com), CC BY 4.0, cut and mixed by us. The LibriVox reading of “Farthest North” by Charles Lanman.",
      href: "https://incompetech.com",
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
  ],
  original: "audition",
  stories: [
    {
      kind: "images",
      id: "music-under-voice",
      heading: "Can SoundCraft fade music under a voice?",
      body: "**Yes, and you can see every fade in the show at once.** The music’s volume is drawn as a line, and moving a dot on it moves the fade. **Clear your selection before you export the whole show.** If one clip is still selected on the Mac, SoundCraft exports only that clip.",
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
      body: "**Yes, but you’ll have to check it yourself.** Put the maximizer on the master track and lower its threshold to make the episode louder. SoundCraft shows the loudness after export, so check the finished mix and adjust again if needed.",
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
      body: "**Yes, if the session matches the recording’s sample rate.** On a Mac, a 44.1 kHz recording of nearly two hours lost its last 22 minutes in a 48 kHz session, with no warning. The app and the command-line tool both cut it short. In a 44.1 kHz session it kept its full length. Check the rate before you import a long interview, then check the length.",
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
      "SoundCraft suits mixing voices and music after recording. If you’ve used Pro Tools, you’ll probably feel at home. Coming from Audacity, expect a learning curve.",
    good: [
      "**You get a whole mixing desk for free.** Each voice can have its own EQ, de-esser and compressor, and voices can share one reverb so they sound like they’re in the same room. On the Mac, we used the mixer to balance the narrator’s voice against the music.",
      "**Nothing is locked in when the mix is done.** You can also export the voice and the music as separate files, so someone can swap a song later. The tracks we exported with the Mac command-line tool added up to the mix as it was before we raised the loudness. In the app, turn off the maximizer (the loudness control), solo one track at a time and export the same stretch of time for each.",
      "**You can hand the tedious parts to an AI agent.** SoundCraft can be controlled by the agent you already use. On GitHub, a Linux audio engineer says this runs remarkably smoothly in real work.",
    ],
    bad: [
      "**Check that long recordings are all there.** On a Mac with version 0.21.0, our recording of nearly two hours came in 22 minutes short and nothing told us. We saw this with a 44.1 kHz recording in a 48 kHz session. Choose the recording’s rate, often 44.1 kHz, when you create the session.",
      "**One long export ran out of memory.** In a browser session we’d already used for other rehearsals, one untimed export of a 30-minute recording stopped with “audio I/O failed: out of memory” on December 24, but it worked in a fresh session and in all five timed rounds. We don’t know why.",
      "**Check the level of a mono voice.** In our Linux test, Bounce Mix turned mono recordings into stereo, with each side 3 dB lower. If you want the clips without mixer effects, use Export Clips as Files instead.",
      "**You’ll need a second app for rescue work.** A noise gate can hush the gaps between words, but nothing here learns a fan or a hum and takes it out. Clean the voice in Audacity, then bring it over as WAV.",
      "**You’re left to work it out yourself.** On GitHub in October 2026, a newcomer who knew Audacity couldn’t find any help files and found the menus confusing. Its makers call it pre-alpha, so keep your original recordings.",
    ],
  },
  notes: {
    "noise-reduction":
      "SoundCraft’s noise gate can quiet the gaps between words. It can’t learn a fan’s hum and remove it from speech.",
    "spectral-selection":
      "Audition lets you select a beep by time and frequency. SoundCraft selects a stretch of time across tracks.",
    "volume-automation":
      "In SoundCraft, move the fader as the show plays to record changes in volume.",
    "wav-mix":
      "In our Linux test, SoundCraft’s Bounce Mix turned mono recordings into stereo, with each side 3 dB lower.",
    mp3: "SoundCraft opens MP3 files. To make one, export a WAV and convert it in another app.",
    omf: "SoundCraft can’t package a session as an OMF file. Send separate WAV files that start at the same moment.",
    macros:
      "Audition can process a folder of recordings at once. Whether SoundCraft can do the same is unconfirmed.",
    sibilance: "Both apps have a de-esser built in.",
  },
  studies: {},
  questions: [
    [
      "Is SoundCraft free?",
      "**Yes.** SoundCraft is open source, and you can mix a show for free.",
      "SoundCraft on GitHub",
      "https://github.com/storytold/soundcraft",
    ],
    [
      "Can SoundCraft record my podcast?",
      "**The Agent-Native version can’t use a microphone.** The desktop version from its own site can. Or record in Audacity, which is also free, and bring the file over.",
      "SoundCraft on GitHub",
      "https://github.com/storytold/soundcraft",
    ],
    [
      "Can SoundCraft run my plug-ins?",
      "**Plug-ins are unverified in the Agent-Native version.** No VST3 or CLAP plug-ins were installed on the test Mac, so whether they load is unknown. Support for VST3, CLAP and Audio Units is documented in its desktop app. Check both playback and a short export before you count on a plug-in.",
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
