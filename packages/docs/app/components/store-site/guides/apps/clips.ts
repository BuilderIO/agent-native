import { clipsTimedComment } from "../clips";
import { videoPerformance } from "../loom-video";
import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const clips: AppGuide = {
  performance: videoPerformance.summary,
  id: "clips",
  name: "Agent-Native Clips",
  path: "/apps/reviews/clips/",
  title: "Agent-Native Clips review 2027: Can it replace Loom?",
  description:
    "Agent-Native Clips lets you trim screen recordings for free. See when it’s worth setting up your own storage and when to stick with Loom.",
  edition:
    "Reviewed December 2026 · Beta · Based on documentation and public code",
  choice: "A free, open-source Loom alternative with share links",
  reason:
    "Agent-Native Clips suits people who’ve hit Loom’s 25-video limit or only pay Loom to trim. **You connect storage for your videos yourself.**",
  verdict: {
    intro:
      "Record your screen, trim off the fumbling at the start and send a link. Agent-Native Clips, which we make, doesn’t charge for trimming or passwords as Loom does, so **what do you have to take care of yourself instead?**",
    good: [
      "**You can undo a cut.** The timeline lets you adjust either end of a cut or redo an edit.",
      "**You choose where to keep your recordings.** Connect Builder.io, which has a free tier, or use your own storage, such as Amazon S3.",
      "**Feedback stays next to the video.** People can comment at a particular moment, and you can mark each comment as resolved.",
    ],
    bad: [
      "**New recordings are public by default** unless an admin changes the setting. You can limit a video to your team or make it private.",
      "**You can’t record your phone’s screen.** We found no Clips phone app for that, so keep Loom for phone demos.",
      "**Transcripts aren’t as simple as in Loom.** Clips tries to make them on your device and may need AI credits when that fails.",
    ],
  },
  window: {
    src: "/store-preview/guides/loom-alternatives/clips-recording.png",
    width: 2880,
    height: 1800,
    alt: "A checkout walkthrough playing in Agent-Native Clips, with a list of chapters below the video and two comments beside it",
  },
  slides: [],
  headline: "Does Agent-Native Clips feel like Loom?",
  body: "**You record your screen, stop and send a link**, just as in Loom. Each recording has its own page where people can react or leave a comment at a particular moment in the video.",
  result:
    "**You can trim and split recordings on the timeline for free.** Storage and AI features can cost extra.",
  snag: "**You have to switch the editor on first**, because it’s still a preview.",
  comparison: "Features",
  tradeoff:
    "**Clips lets you trim recordings and add passwords for free.** Its free Chrome extension can include browser logs in bug reports. Loom charges for those features.\n\n**Loom stores your videos for you** and writes transcripts on every plan. Clips tries to transcribe on your device first and can use AI credits as a backup.",
  compatibility: {
    heading: "Can I move my Loom videos to Agent-Native Clips?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**An imported Loom link may only embed a player, without copying the MP4 into your storage.**",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Public Loom video (MP4 available)",
          cells: [
            {
              status: "verified",
              text: "Copies the public MP4",
              source:
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/import-loom-recording.ts",
            },
            "Pasting a public Loom URL copies a downloadable MP4 into your connected storage.",
          ],
        },
        {
          app: "Public Loom video (no MP4)",
          cells: [
            { status: "partial", text: "Embeds only (not tested)" },
            "Plays the video from Loom instead of copying it, so **you can’t edit it in Clips**.",
          ],
        },
        {
          app: "Public Loom transcript",
          cells: [
            {
              status: "verified",
              text: "Imports public transcripts",
              source:
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/import-loom-recording.ts",
            },
            "Imports a public transcript alongside the video.",
          ],
        },
      ],
      caption:
        "Clips opened the ordinary MP4 screen recordings we tried, but none came from Loom. We haven’t tried the Loom options above.",
    },
    body: "**Clips can embed a Loom video without copying its MP4 into your storage.**",
    evidence: {
      label: "Importing from Loom",
      href: "https://www.agent-native.com/docs/template-clips-features#create-a-clip",
    },
  },
  takeaway:
    "**Try Agent-Native Clips if you’ve hit Loom’s 25-video limit or only pay to trim or add passwords.** You connect storage for your videos yourself, and it’s still in beta.\n\nRecord a typical walkthrough and check that you can download it before moving your library.\n\n**Stay with Loom if you record on your phone or want storage taken care of.** If your team relies on transcripts, check a recording of your own voice in Clips before you switch.",
  feedback:
    "One person who keeps recordings in their own Amazon S3 storage reported that none of them would play. If you plan to use your own storage, test playback before you share a link.",
  method: [
    [
      "This review covers the beta, based on its public documentation and code. We make Agent-Native Clips.",
    ],
    [
      "What we say about Loom’s features and plans comes from ScreenOtter’s review of December 10, 2026. ScreenOtter makes a rival recorder, and its author tried Loom on a trial. We haven’t used a Loom account or checked its price list ourselves.",
    ],
    [
      "Clips’ release notes describe recording camera video in the Agent-Native mobile app, but we found no Clips phone app for screen recording.",
    ],
    [
      "We gave Loom a D for Development. Its release list, which we read on December 22, 2026, showed web or Mac updates in only three of the 12 months from December 2025 to November 2026.",
    ],
    ["We haven’t graded Loom on Customization."],
    [
      "We opened 10 MP4s published in Microsoft’s VS Code documentation in the Clips beta file reader in Chrome 159 on Ubuntu 24.04. The picture width and height, the duration and three preview frames matched in every file.",
    ],
    ["We didn’t test audio, uploads or Loom links."],
  ],
  original: "loom",
  reports: [
    {
      name: "Agent-Native Clips",
      miss: "**Playback from your own storage failed for one person.** This is a bug report on GitHub, now closed, and we don’t count those as reviews.",
      quotes: [
        {
          text: "On clips.agent-native.com, playback fails for every clip in my workspace, which uses bring-your-own S3 storage (workspace S3_* keys).",
          emphasis: "playback fails for every clip",
          source: "GitHub issue, September 26, 2026",
          href: "https://github.com/BuilderIO/agent-native/issues/6031",
        },
      ],
    },
  ],
  notes: {
    trim: "Loom needs its Business plan. Clips lets you trim on a timeline for free.",
    transcripts:
      "Loom writes transcripts on every plan. Clips tries to transcribe on your device first. If that fails, it can use AI credits.",
    ai: "Loom’s summaries and chapters need its Business + AI plan. In Clips they use AI credits, and Builder.io includes some for free.",
    download:
      "Loom’s free Starter plan doesn’t include downloads. Clips makes the MP4 in your browser, which may run out of memory if the edited video is longer than ten minutes.",
    join: "Loom needs its Business plan. Clips joins recordings into one video of up to 2 GB, though we haven’t tried it with long ones.",
    cleanup:
      "Loom needs its Business + AI plan. In Clips an AI assistant does it, so you need an AI account.",
    hide: "Loom can blur parts of a web page before you record, on a paid plan and only with its Chrome extension. In Clips you draw a box after recording, but nothing is hidden until you choose Burn in, which deletes the original for good. Watch the whole video before you share it.",
    password: "Loom needs a paid plan. In Clips you add one when you share.",
    storage:
      "Loom keeps your videos for you. In Clips you connect Builder.io, which has a free tier, or storage of your own.",
    logs: "Loom needs its Business + AI or Enterprise plan and its Chrome extension. Clips needs its free Chrome extension.",
    phone:
      "Loom has iPhone and Android apps. We couldn’t find a phone app to install for Clips.",
    length:
      "Loom’s free plan allows 25 videos of up to five minutes each. Clips lets you record for longer, and we found no 25-video limit with connected storage. We haven’t tried a long recording.",
    record:
      "Clips can show your webcam picture over the screen you’re recording.",
    comments:
      "In both apps you can leave a comment at a particular moment in the video. Clicking a comment’s timestamp in Clips jumps straight to that frame.",
    viewers: "Clips counts views by AI apps separately from views by people.",
    linux:
      "Loom has a Chrome extension but no Linux app. On Linux, Clips records your microphone but can’t capture the computer’s own sound.",
  },
  stories: [
    {
      kind: "story",
      id: "fix-a-mistake",
      heading: "Can I cut a mistake off the start or end?",
      blocks: [
        {
          text: [
            "Trimming is free in Clips, unlike in Loom. The parts you cut stay on the timeline in gray, so you can bring them back.",
          ],
        },
        {
          text: [
            "**Trimming leaves the original footage in the file.** If you cut something private, export the edited video, check it and share only the new upload.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Clips",
              src: "/store-preview/guides/clips/clips-cut.webp",
              alt: "The Agent-Native Clips editor with the first and last parts of a recording grayed out on the timeline",
              width: 2880,
              height: 1800,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "hide-private-details",
      heading: "Can I hide an email address in a recording?",
      blocks: [
        {
          text: [
            "**You can draw a blurred box over it, but that alone isn’t enough.** Until you burn the box in, the video still shows everything, and Clips warns you about that.",
          ],
        },
        {
          text: [
            "Burning it in makes a new video and deletes the original for good, so check that the box covers every address first. Watch the finished video before you share it. If you can, hide private details before you record.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Clips",
              src: "/store-preview/guides/clips/clips-cover-emails.webp",
              alt: "The Agent-Native Clips editor with a blurred box over three email addresses, and a warning that the video still shows everything until the box is burned in",
              width: 2880,
              height: 1800,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "who-can-watch",
      heading: "Who can watch my recording?",
      blocks: [
        {
          text: [
            "**Anyone with the link, unless you or an admin change the setting.** Open Share before you send it.",
          ],
        },
        {
          text: [
            "There you can invite people by email, limit the video to your team or add a password for free.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Clips",
              src: "/store-preview/guides/clips/clips-share-options.webp",
              alt: "The sharing options in Agent-Native Clips, set to anyone with the link, with a switch for a password",
              width: 1280,
              height: 800,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "comments",
      heading: "Can a reviewer point to a moment in the recording?",
      blocks: [
        {
          text: [
            "**Each comment is tied to a point on the timeline.** A reviewer can flag a mistake without writing down the time.",
          ],
        },
        {
          text: [
            "Markers on the timeline show where the comments are, and you can mark each one as resolved.",
          ],
        },
      ],
      clip: clipsTimedComment,
    },
  ],
  studies: {},
  questions: [
    [
      "Is Agent-Native Clips free?",
      "**The app is, but storage and AI may not be.** You connect Builder.io, which has a free tier, or storage of your own.\n\nTranscripts and summaries can use AI credits.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Is Agent-Native Clips finished?",
      "**Not yet. It’s in beta**, so expect some rough edges.\n\nRecord something short first and check the result before you rely on it.",
      "Clips’ status in its public code",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/core/src/shared/app-status.ts",
    ],
    [
      "Can I use Agent-Native Clips on Linux?",
      "**Yes, there’s a desktop app, as there is for Windows.** The Linux app can record your microphone but can’t capture the computer’s own sound.",
      "What the Linux app can’t do yet",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
    ],
    [
      "Can people watch without an account?",
      "**Yes.** New recordings are public by default unless an admin changes the setting.\n\nCheck the Share panel before sending. You can add a password or limit access to your team.",
      "Sharing in Clips",
      "https://www.agent-native.com/docs/template-clips-features#share",
    ],
    [
      "Is there a limit on how long I can record?",
      "**We found no fixed limit, but your storage may have one.** Clips can record for longer than the five minutes on Loom’s free plan.\n\nWe haven’t tried a long one, so test a full-length recording and download before you rely on it.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Can I change how Agent-Native Clips works?",
      "**Yes.** For example, the Copy chapters mod puts chapter times and names on your clipboard.",
      "Copy chapters for Clips",
      "https://www.agent-native.com/apps/mods/clips-copy-chapters/",
    ],
  ],
};
