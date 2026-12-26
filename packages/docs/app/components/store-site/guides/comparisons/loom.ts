import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loom: GuideData = {
  slug: "loom",
  grid: {
    apps: ["Loom", "Agent-Native Clips", "Cap"],
    rows: [
      {
        id: "record",
        name: "Record your screen and camera",
        values: ["verified", "verified", "verified"],
        note: "Clips can show your webcam picture over the screen you’re recording. Cap shows your webcam picture over the screen you’re recording, in any corner.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/docs/recording/camera-and-mic",
        ],
      },
      {
        id: "trim",
        name: "Trim a recording",
        values: ["partial", "verified", "verified"],
        note: "Loom needs its Business plan. In Clips you can trim a recording on the timeline for free. In Cap you can trim in the free Studio editor. You don’t need a paid plan just to trim.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features#non-destructive-editing",
          "https://cap.so/docs/recording/studio-mode",
        ],
      },
      {
        id: "transcripts",
        name: "Transcripts",
        values: ["verified", "partial", "partial"],
        note: "Loom writes transcripts on every plan. Clips tries to transcribe on your device first. If that fails, it can use AI credits. Cap’s beta Captions tool makes captions from a Studio recording’s audio on your computer in Studio Mode. The caption text stays in the local project.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/docs/recording/studio-mode",
        ],
      },
      {
        id: "ai",
        name: "Automatic titles, summaries and chapters",
        values: ["partial", "partial", "partial"],
        note: "Loom’s summaries and chapters need its Business + AI plan. Clips can make a basic title from the transcript without AI credits. Its AI titles, summaries and chapters use credits by default. Builder.io includes some for free. Automatic titles, summaries and chapters are on Cap Pro. The free plan doesn’t include them.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/components/pages/pricing/ComparePlans.tsx",
        ],
      },
      {
        id: "comments",
        name: "Comments and reactions",
        values: ["verified", "verified", "verified"],
        note: "All three let people comment at a moment in the video. In Cap, a signed-in viewer can comment at a timestamp, reply and react.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-developers",
          "https://cap.so/docs/sharing/comments",
        ],
      },
      {
        id: "viewers",
        name: "See who watched",
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Clips counts views by AI apps separately from views by people. Viewer analytics need Cap Pro, and Cap counts views in aggregate rather than naming every watcher.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/pricing",
        ],
      },
      {
        id: "download",
        name: "Download a video",
        values: ["partial", "partial", "verified"],
        note: "Loom’s free Starter plan doesn’t include downloads. Clips exports an MP4 in your browser. If the edited video runs longer than ten minutes, the browser may run out of memory. Cap’s free plan includes a 4K export at 60 frames a second to a file on your computer.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/.agents/skills/video-editing/SKILL.md#export",
          "https://cap.so/pricing",
        ],
      },
      {
        id: "join",
        name: "Join videos together",
        values: ["partial", "partial", "verified"],
        note: "Loom needs its Business plan. Agent-Native Clips joins the recordings you pick into one video of up to 2 GB. We haven’t tried it with longer recordings. In Cap’s Studio editor you can split and reorder clips and import another recording or MP4 into the same project to join them.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "",
          "https://cap.so/docs/recording/studio-mode",
        ],
      },
      {
        id: "cleanup",
        name: "Cut silences and filler words",
        values: ["partial", "partial", "verified"],
        note: "Loom needs its Business + AI plan. In Agent-Native Clips an AI assistant does it, so you need an AI account. Cap’s transcript Clean up removes filler words and shortens pauses. You can listen to each one and keep or remove it.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/content/changelog/desktop/106.mdx",
        ],
      },
      {
        id: "hide",
        name: "Blur private details",
        values: ["partial", "partial", "verified"],
        note: "Loom can blur parts of a web page before you record, on a paid plan and only with its Chrome extension. In Clips you draw a box over the area after recording. Nothing is hidden until you choose Burn in, which deletes the original for good. In Cap you add a Sensitive mask after recording and choose blur or pixelate. The mask stays in one place, so if the window moves, cover every position it visits or use a separate mask for each section. Watch the whole clip before sharing.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/docs/recording/studio-mode",
        ],
      },
      {
        id: "password",
        name: "Put a password on a video",
        values: ["partial", "verified", "partial"],
        note: "Loom needs a paid plan. In Agent-Native Clips you add one when you share. Cap puts password-protected shares on Cap Pro. The free plan doesn’t include them.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/components/pages/pricing/ComparePlans.tsx",
        ],
      },
      {
        id: "storage",
        name: "Storage for your videos",
        values: ["verified", "partial", "partial"],
        note: "Loom keeps your videos for you. In Agent-Native Clips you connect Builder.io, which has a free tier, or storage of your own. Cap can keep a Studio recording on your computer, share through Cap Cloud, or use storage you rent yourself or Google Drive, but storage of your own needs Cap Pro.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-developers",
          "https://cap.so/pricing",
        ],
      },
      {
        id: "length",
        name: "More than 25 videos, or longer than five minutes",
        values: ["partial", "verified", "verified"],
        note: "Loom’s free plan stops at 25 videos of up to five minutes each. Clips’ release notes mention recordings longer than five minutes, and we found no limit on how many you can keep once you connect storage, though the storage may have its own. Cap says its free plan has no time limit on local recordings, although its price table lists unlimited ones only for paid plans. Its free cloud share links stop at 25 a month and five minutes each, and unlimited links need Cap Pro. We haven’t tried a long recording in either.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-11-04-a-pause-or-long-recording-no-longer-loses-minutes-when-saving.md",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/components/pages/pricing/ComparePlans.tsx",
        ],
      },
      {
        id: "logs",
        name: "Attach browser logs to a bug report",
        values: ["partial", "verified", "missing"],
        note: "Loom needs its Business + AI or Enterprise plan and its Chrome extension. Agent-Native Clips needs its free Chrome extension. We found no way to attach browser console or network logs in Cap. Its Chrome extension is a screen recorder, and we found no log capture in its code or its docs.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/chrome-extension/public/manifest.json",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "missing", "partial"],
        note: "Loom has iPhone and Android apps. Clips’ release notes mention an Agent-Native phone app that records camera videos, but we couldn’t find one to install. Cap’s code includes an iPhone app that records camera and screen. We found no phone download to install.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-07-17-capture-dictation-background-meeting-audio-and-camera-videos.md",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/mobile-ios/README.md",
        ],
      },
      {
        id: "linux",
        name: "Linux app",
        values: ["missing", "partial", "verified"],
        note: "Loom has apps for Mac, Windows, iPhone, iPad and Android, and a Chrome extension, but none for Linux. The Agent-Native Clips app does run on Linux, with fewer features than on a Mac. It can’t record the computer’s own sound there, for example. Cap has a Linux app you can download, as well as Mac and Windows apps.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
          "https://cap.so/docs/installation",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Loom",
      love: "**Explaining something without a meeting.** People like that Loom’s link is ready as soon as they stop recording.",
      quotes: [
        {
          text: "I cannot count the number of meetings I’ve been able to skip because I could just send a video out for comments.",
          source: "Hacker News, October 2023",
          href: "https://news.ycombinator.com/item?id=37858318",
        },
        {
          text: "The beauty of Loom is that once you have it installed, either Desktop or Chrome, its one button - record a video, auto-generates the link, and you can immediately send off.",
          source: "Hacker News, December 2025",
          href: "https://news.ycombinator.com/item?id=46332712",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I bring my Loom videos to Agent-Native Clips?",
      "**Yes, one public link at a time.** Clips copies the video when Loom makes the file available, along with any public transcript.\n\nWhen Loom doesn’t, the video still plays from Loom but can’t be edited in Clips, so keep the original there. We haven’t tried this ourselves.",
      "How Clips imports from Loom",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/.agents/skills/recording/SKILL.md",
    ],
    [
      "Is Agent-Native Clips really free?",
      "**The app is, but storage and AI may not be.** You connect Builder.io, which has a free tier, or your own storage. Check what your storage charges before you move a big library.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Who can watch what I record in Agent-Native Clips?",
      "**Anyone with the link, unless you or your team’s admin change that.** You can limit a video to your team or yourself, or add a password. Do that before you send the link.",
      "Sharing in Clips",
      "https://www.agent-native.com/docs/template-clips-features#share",
    ],
    [
      "Can I download my videos from Loom’s free plan?",
      "**No.** Loom’s free Starter plan doesn’t include downloads, so check that before you plan a move.",
      "ScreenOtter’s Loom review, December 10, 2026. ScreenOtter makes a rival recorder",
      "https://screenotter.com/blog/loom-review",
    ],
    [
      "Is Agent-Native Clips finished?",
      "**Not yet. It’s in beta**, so expect some rough edges. Record something short first and check the result before you rely on it.",
      "Clips’ status in its public code",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/core/src/shared/app-status.ts",
    ],
    [
      "Can I record on my phone with Agent-Native Clips?",
      "**Not your phone’s screen.** On a phone, Clips’ website leaves out screen recording, and we couldn’t find a Clips phone app to install.\n\nWe haven’t tried recording on a phone. If you do that often, stay with Loom.",
      "Recording options on a phone in Clips",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-06-27-recorder-setup-mobile-capture-options.md",
    ],
  ],
  takeaway:
    "**Try Cap if you want a native recorder with a full local editor, or Agent-Native Clips if you want to connect your own storage.** Stay with Loom if you record on your phone or want Loom to look after the videos.\n\nCap’s free plan is for personal use, so work recordings follow its paid desktop license or Cap Pro.",
  method:
    "We gave Loom a D for Development. Its release list, which we read on December 22, 2026, showed web or Mac updates in only three of the 12 months from December 2025 to November 2026.\n\nWe haven’t graded Loom on Customization.\n\nWhat we say about Loom’s features, plans and prices comes from ScreenOtter’s review of December 10, 2026. Its author tried Loom on a trial and took the plan details from Loom’s price list and help pages.\n\nScreenOtter makes a rival recorder. We didn’t check Loom’s price list ourselves, so look at it before you pay.\n\nFor Agent-Native Clips and Cap we used their public documentation and code, including Cap’s pricing code. For the 10 published recordings, we opened each MP4 in the Clips beta file reader in Chrome 159 on Ubuntu 24.04.\n\nThe picture width and height, the duration and three preview frames matched in every file. We didn’t test audio, uploads or Loom links.\n\nFor the picture, we recorded a made-up web page in Cap 0.7.1 on a Mac on December 24, 2026, without signing in. We haven’t used a Loom or Cap account.\n\nWe left sharing a video by link out of the feature table, because we couldn’t check it in Loom. We make Agent-Native Clips.",
};
