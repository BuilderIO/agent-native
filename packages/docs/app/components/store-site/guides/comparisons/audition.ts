import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const audition: GuideData = {
  slug: "audition",
  grid: {
    apps: ["Adobe Audition", "Audacity", "SoundCraft"],
    rows: [
      {
        id: "noise-reduction",
        name: "Removing steady noise",
        values: ["verified", "verified", "missing"],
        note: "SoundCraft has gates and a de-esser, but nothing that learns a fan or a hum and removes it. Clean the recording in Audacity first.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/noise-reduction-restoration-effects.html",
          "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction",
          "https://github.com/storytold/soundcraft/blob/v0.21.0/docs/plugin-parity.md",
        ],
      },
      {
        id: "spectral-selection",
        name: "Selecting a sound by pitch",
        values: ["verified", "verified", "missing"],
        note: "We selected a beep by time and frequency in both Audition and Audacity. We didn’t test removing it. SoundCraft selects a stretch of time across tracks.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/editing-audio-files/selecting-audio.html",
          "https://www.audacityteam.org/manual/effects/spectral-tools/spectral-delete",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/crates/engine/src/cmd/edit.rs#L499-L535",
        ],
        tested: [0, 1],
      },
      {
        id: "multitrack",
        name: "Mixing several tracks",
        values: ["verified", "verified", "verified"],
        note: "SoundCraft adds sends and buses, so several voices can share one effect.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/multitrack-editor-overview.html",
          "https://www.audacityteam.org/manual/getting-started/where-to-go-next",
          "https://github.com/storytold/soundcraft",
        ],
        tested: [2],
      },
      {
        id: "recording",
        name: "Recording a new take",
        values: ["verified", "verified", "partial"],
        note: "The desktop version of SoundCraft from its own site can record. The Store version can’t use a microphone.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/importing-recording-and-playing/recording-audio.html",
          "https://www.audacityteam.org/manual/getting-started/make-your-first-recording",
          "https://github.com/RustAudio/cpal/blob/e1612d5d98152f8dc2a62e1b51ef7cbf4f7f26b7/src/host/webaudio/mod.rs#L195-L200",
        ],
      },
      {
        id: "volume-automation",
        name: "Volume that changes over time",
        values: ["verified", "verified", "verified"],
        note: "In Audacity 4, turn on Clip gain and draw the level. In SoundCraft, ride the fader while the show plays.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/automating-mixes-envelopes1.html",
          "https://www.audacityteam.org/manual/clips/clip-gain",
          "https://github.com/storytold/soundcraft",
        ],
        tested: [1, 2],
      },
      {
        id: "wav-mix",
        name: "Exporting a WAV mix",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://www.audacityteam.org/manual/getting-started/export-your-audio",
          "https://github.com/storytold/soundcraft",
        ],
        note: "In our Linux test, SoundCraft’s mix export turned mono recordings into stereo files, with each side 3 dB lower. With mono export selected, Audacity kept the original level outside our edit.",
        tested: [1, 2],
      },
      {
        id: "dynamics",
        name: "Compressor and limiter",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/amplitude-compression-effects.html",
          "https://www.audacityteam.org/manual/effects/volume-and-compression",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L124",
        ],
        tested: [2],
      },
      {
        id: "reverb",
        name: "Reverb",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/reverb-effects.html",
          "https://www.audacityteam.org/manual/effects/delay-and-reverb/reverb",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L125",
        ],
        tested: [2],
      },
      {
        id: "mp3",
        name: "MP3",
        values: ["verified", "verified", "partial"],
        note: "SoundCraft opens an MP3 but can’t save one. Export WAV and turn it into an MP3 in Audacity.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://www.audacityteam.org/manual/getting-started/export-your-audio",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/docs/file-format-parity.md?plain=1#L41",
        ],
      },
      {
        id: "omf",
        name: "Sending a session to another studio (OMF)",
        values: ["verified", "missing", "missing"],
        note: "Neither Audacity nor SoundCraft can package a session as an OMF file. Send separate WAV files that start at the same moment.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://www.audacityteam.org/manual/getting-started/export-your-audio",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/docs/file-format-parity.md?plain=1#L23",
        ],
      },
      {
        id: "macros",
        name: "Batch macros",
        values: ["verified", "missing", "unknown"],
        note: "Audition can run one job over a whole folder of files. Audacity 4.0 doesn’t have macros. They’re in a test version of 4.1, which won’t import your old ones, so stay on version 3 for now if you depend on them.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://github.com/audacity/audacity/releases/tag/Audacity-4.0.0",
          "",
        ],
      },
      {
        id: "sibilance",
        name: "Softens harsh S sounds",
        values: ["verified", "mod", "verified"],
        note: "Audition and SoundCraft have a de-esser built in. Audacity gets one from the Tame sibilance mod.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/amplitude-compression-effects.html",
          "https://www.agent-native.com/apps/store/audacity/",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L124",
        ],
        mod: "audacity-tame-sibilance",
        tested: [2],
      },
    ],
  },
  feedback: [
    {
      name: "Adobe Audition",
      love: "**People love how well Audition repairs sound**, with the waveform and the spectral view side by side. Some have relied on it for years and find it quick to work in.",
      miss: "**They miss owning it.** The subscription is the most common complaint by far, with crashes and a steep learning curve some way behind.",
      quotes: [
        {
          text: "the Spectral Analysis + Waveform combo of editing in Audition had yet to be matched by a FOSS alternative",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/kentbye.com/post/3mnfgvnpgps25",
        },
        {
          text: "I love Audition (mostly), I find it easy to use, and I'm gently dreading learning a new DAW",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/benpaddon.net/post/3miw64rpdj22o",
        },
        {
          text: "I love Audition, don’t love paying monthly for it",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/machiela.bsky.social/post/3m2mer65xdc25",
        },
      ],
    },
    {
      name: "Audacity",
      love: "**People love that Audacity is quick, free and always there.** It’s what many reach for to trim, clean up or record something, and plenty have used it for ten years or more.",
      miss: "**They miss stability and a clearer layout.** People describe crashes and lost recordings, and some who tried Audacity 4 went back to version 3.",
      quotes: [
        {
          text: "I already ditched Audition for Audacity, which is *much* simpler to use honestly, and I find I haven't lost anything",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/chrislaumanson.bsky.social/post/3n54wcqp64k2p",
        },
        {
          text: "It's probably the oldest piece of software I still use at least weekly. It's simple and just works, plus I can use on my Mac, Linux and Windows machines",
          source: "Hacker News, 2025, before Audacity 4",
          href: "https://news.ycombinator.com/item?id=44500040",
        },
        {
          text: "#Podcasters: Have you tried #Audacity 4 yet? I tried editing an episode yesterday in it (v4.0.2) and it was sooo slow",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/longboxreview.bsky.social/post/3n22at3fpdc2d",
        },
        {
          text: "Audacity 4 started crashing on boot as early as the second time I tried to use it, nothing (not even reinstalling) could fix it, I reverted to 3, that version works as it always has",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/josephgd.bsky.social/post/3n3f4fsl5gc2z",
        },
      ],
    },
    {
      name: "SoundCraft",
      love: "**One person says its link to AI agents works smoothly.**",
      miss: "**People miss polish and stability.** SoundCraft is still early, and its makers call it pre-alpha.",
      quotes: [
        {
          text: "the MCP integration works remarkably smooth in real-world workflows",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/soundcraft/issues/1345",
        },
        {
          text: "I spent some time with Soundcraft. It is no way a clone, or even a blurry reflection of any of the leading DAWs like Ableton, FL Studio, Logic, etc. It has some passing resemblance to Reaper, but Soundcraft isn't even close in usability and cohesiveness",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50441208",
        },
        {
          text: "I tried Soundcraft and disliked it for the exact same reasons, plus it wasn't very stable",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/ibrokebatman.bsky.social/post/3my7ohszeds25",
        },
      ],
    },
  ],
  questions: [
    [
      "How much does Audition cost?",
      "**It comes with an Adobe subscription, and there’s no one-time price.** Adobe changes its plans and offers often, so check its page before you decide. Audacity and SoundCraft are free.",
      "Audition on Adobe’s site",
      "https://www.adobe.com/products/audition.html",
    ],
    [
      "Can Audacity remove fan noise without hurting the voice?",
      "**Steady fan noise is the best case.** Audacity’s guide recommends taking a noise profile from a stretch with just the fan. Listen to what the filter would remove. If you hear words, reduce the strength.",
      "Audacity’s noise reduction guide",
      "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction",
    ],
    [
      "Can I use my VST plug-ins?",
      "**In Audacity from its own site, yes, if they’re VST3.** SoundCraft from its own site can load them too. SoundCraft users have reported very quiet playback on Mac and silent exports on Windows. Try a short export before mixing a whole show. The Store versions of both don’t load outside plug-ins.",
      "What Audacity 4 supports",
      "https://github.com/audacity/audacity/releases/tag/Audacity-4.0.0",
    ],
    [
      "Can I use Audacity and SoundCraft together?",
      "**Yes, and it’s a good pairing.** Clean each voice in Audacity, export it as WAV, then mix in SoundCraft.",
      "What SoundCraft can open",
      "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
    ],
    [
      "What should I send someone who has to change the music later?",
      "**Separate files for voice and music that start at the same moment.** That way the editor can replace or lower the music without changing the voice.",
      "Exporting from Audacity",
      "https://www.audacityteam.org/manual/getting-started/export-your-audio",
    ],
  ],
  takeaway:
    "**Choose Audacity** if you record and clean up voices: podcasts, narration, lectures, interviews. For most of that work you won’t miss Audition.\n\n**Choose SoundCraft** if your recordings are already clean and you want to mix them properly with music.\n\n**Stay with Audition** if you rescue difficult recordings for a living, rely on particular plug-ins, or trade projects with a team that uses Adobe’s apps.",
  method:
    "Audition, Audacity and SoundCraft were compared on what each can do, what people say about them, what they cost and how actively they’re developed. Feature marks come from using the apps, from their source code and from the makers’ own help pages. We combine firsthand opinions across sources. Bug trackers and support forums help us identify problems but don’t count toward a feedback grade.\n\nPerformance has no grade because the demanding jobs haven’t been timed on one Mac: opening an hour-long recording, limiting it and mixing twelve tracks. Audition sets the standard for its own .sesx files. Neither alternative has a compatibility grade yet because we haven’t tested moving separate WAV tracks from Audition. In SoundCraft, we mixed six voice clips and three pieces of music. We exported SoundCraft’s separate voice and music files from the command line.",
};
