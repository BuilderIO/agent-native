import { capRecordingTrial } from "../loom-cap";
import { linuxTrial } from "../loom-linux";
import { videoTrial, recordingTrial, localRecordingTrial } from "../loom-video";
import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loom: GuideData = {
  trial: {
    ...videoTrial,
    separateGradeSources: {
      shared: "Loom",
      other: "Agent-Native Clips",
      extra: "Cap",
      sentence:
        "Loom’s table grade covers recording against Clips. Cap recorded locally, while Loom uploaded the video. Their head-to-head results appear separately.",
    },
  },
  additionalTrials: [
    linuxTrial,
    recordingTrial,
    capRecordingTrial,
    localRecordingTrial,
  ],
  slug: "loom",
  grid: {
    apps: ["Loom", "Agent-Native Clips", "Cap"],
    rows: [
      {
        id: "record",
        name: "Record your screen and camera",
        values: ["verified", "verified", "verified"],
        note: "Clips and Cap can both show your webcam picture over the screen you’re recording. Cap lets you put it in any corner.",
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
        note: "Loom needs its Business plan. Clips and Cap let you trim on a timeline for free.",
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
        note: "Loom writes transcripts on every plan. Clips tries to transcribe on your device first. If that fails, it can use AI credits. Cap can make captions on your computer in Studio Mode, but that tool is in beta.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/docs/recording/studio-mode",
        ],
      },
      {
        id: "ai",
        name: "Automatic titles, summaries and chapters",
        values: ["partial", "partial", "partial"],
        note: "Loom’s summaries and chapters need its Business + AI plan. In Clips they use AI credits, and Builder.io includes some for free. In Cap they need Cap Pro.",
        sources: [
          "https://www.loom.com/pricing",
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
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-developers",
          "https://cap.so/docs/sharing/comments",
        ],
      },
      {
        id: "viewers",
        name: "See who watched",
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Clips counts views by AI apps separately from views by people. Cap needs Cap Pro and shows total views, not the name of every viewer.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/pricing",
        ],
      },
      {
        id: "download",
        name: "Download a video",
        values: ["partial", "partial", "verified"],
        note: "Loom’s free Starter plan doesn’t include downloads. Clips makes the MP4 in your browser, which may run out of memory if the edited video is longer than ten minutes. Cap’s free plan exports files up to 4K.",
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
        note: "Loom needs its Business plan. Clips joins recordings into one video of up to 2 GB, though we haven’t tried it with long ones. In Cap’s Studio editor, you add another recording or MP4 to the project and put the pieces in order.",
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
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/content/changelog/desktop/106.mdx",
        ],
      },
      {
        id: "hide",
        name: "Blur private details",
        values: ["partial", "partial", "verified"],
        note: "Loom’s Chrome extension lets creators and admins on Business, Business + AI or Enterprise blur parts of a website before or during recording. It can’t blur Google Docs, Notion or Figma. In Clips you draw a box after recording, but nothing is hidden until you choose Burn in, which deletes the original for good. Cap’s mask can blur or pixelate, but it stays in one place, so cover everywhere a moving window goes. Watch the whole video before you share it.",
        sources: [
          "https://support.atlassian.com/loom/docs/blur-sensitive-information/",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://cap.so/docs/recording/studio-mode",
        ],
      },
      {
        id: "password",
        name: "Put a password on a video",
        values: ["partial", "verified", "partial"],
        note: "Loom needs a paid plan. In Agent-Native Clips you add one when you share. Cap needs Cap Pro.",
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
        note: "Loom keeps your videos for you. In Agent-Native Clips you connect Builder.io, which has a free tier, or storage of your own. Cap keeps recordings on your computer or in Cap Cloud. Using Google Drive or your own storage needs Cap Pro.",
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
        note: "Loom’s free plan stops at 25 videos of up to five minutes each. Clips has no fixed limit that we could find, though your storage may. Cap says free recordings on your computer have no time limit, but free share links stop at 25 a month and five minutes each. We haven’t tried a long recording in either.",
        sources: [
          "https://www.loom.com/pricing",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-11-04-a-pause-or-long-recording-no-longer-loses-minutes-when-saving.md",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/components/pages/pricing/ComparePlans.tsx",
        ],
      },
      {
        id: "logs",
        name: "Attach browser logs to a bug report",
        values: ["partial", "verified", "missing"],
        note: "Loom needs its Business + AI or Enterprise plan and its Chrome extension. Agent-Native Clips needs its free Chrome extension. We found no way to do it in Cap.",
        sources: [
          "https://support.atlassian.com/loom/docs/capture-console-and-network-logs/",
          "https://www.agent-native.com/docs/template-clips-features",
          "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/chrome-extension/public/manifest.json",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "missing", "partial"],
        note: "Loom has iPhone and Android apps. We couldn’t find a phone app to install for Clips or Cap, though Cap’s code includes one for iPhone.",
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
        note: "Loom only has its Chrome extension there. Clips has an app, but it can’t record the computer’s own sound on Linux. Cap has a Linux app you can download.",
        sources: [
          "https://screenotter.com/blog/loom-review",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
          "https://cap.so/docs/installation",
        ],
      },
    ],
  },
  gridIntro:
    "**Loom keeps storage, phone recording and transcripts under one roof.** Agent-Native Clips and Cap unlock free timeline trimming, though Clips asks you to connect your own storage and Cap’s free plan is for personal use only.\n\nIf you record on a phone, stay with Loom. Neither free option has a phone screen recorder to download.",
  links: [
    {
      label: "Clips trim action in code",
      href: "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/trim-recording.ts",
    },
    {
      label: "Clips share password handling",
      href: "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/update-recording.ts",
    },
    {
      label: "Clips default recording visibility",
      href: "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/shared/clips-ai-prefs.ts",
    },
  ],
  feedback: [
    {
      name: "Loom",
      love: "**Explaining something without a meeting.** People like that Loom’s link is ready as soon as they stop recording.",
      quotes: [
        {
          text: "I cannot count the number of meetings I’ve been able to skip because I could just send a video out for comments.",
          emphasis: "meetings I’ve been able to skip",
          source: "Hacker News, October 2023",
          href: "https://news.ycombinator.com/item?id=37858318",
        },
        {
          text: "The beauty of Loom is that once you have it installed, either Desktop or Chrome, its one button - record a video, auto-generates the link, and you can immediately send off.",
          emphasis: "you can immediately send off",
          source: "Hacker News, December 2025",
          href: "https://news.ycombinator.com/item?id=46332712",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I bring my Loom videos to Agent-Native Clips?",
      "**Yes, one public link at a time.** Clips copies the video when Loom makes the file available, along with any public transcript.\n\nWhen Loom doesn’t, the video still plays from Loom and can’t be edited in Clips. We haven’t tried this ourselves.",
      "How Clips imports from Loom",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/.agents/skills/recording/SKILL.md",
    ],
    [
      "Is Agent-Native Clips really free?",
      "**The app is, but storage and AI may not be.** You connect Builder.io, which has a free tier, or your own storage, and storage charges grow with the library you move.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Who can watch what I record in Agent-Native Clips?",
      "**Anyone with the link, unless you or your team’s admin change that.** You can limit a video to your team or yourself, or add a password.",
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
    "**Try Cap if you want to record and edit on your own computer.** For work, the desktop app you download from Cap requires a paid license or Cap Pro. You can also build it from source.\n\n**Try Agent-Native Clips if you’ve hit Loom’s 25-video limit or don’t want to pay to trim.** It’s still in beta, and you connect the storage yourself.\n\n**Stay with Loom if you record on your phone** or want Loom to look after your videos.",
  method:
    "We haven’t graded Loom on Customization.\n\nOn December 28, 2026, we checked Loom’s prices and recording limits on its pricing page. We used Atlassian’s help pages for blur and browser logs. We didn’t try those two features in a signed-in account. Other feature notes draw on a December 10, 2026 review by ScreenOtter, which makes a competing recorder.\n\nFor Agent-Native Clips and Cap we used their public documentation and code, including Cap’s pricing code. Cap’s price table lists unlimited local recordings only for paid plans, although the same page says free ones have no time limit.\n\nClips’ release notes mention recordings longer than five minutes, and an Agent-Native phone app that records camera video. Cap’s desktop app runs natively and uses Rust and GPUI. Its code is available under AGPLv3 and MIT. Cap’s commercial license applies to the apps it distributes, not copies you build from source.\n\nWe opened the same 10 MP4 recordings from Microsoft’s VS Code documentation in Cap 0.7.1 on a Mac and the Clips beta file reader in Chrome 159 on Ubuntu 24.04. Both kept the original dimensions. We allowed a tenth of a second for duration and compared three frames per video. All 10 passed in both apps.\n\nWe also exported all 10 from Cap without signing in. The default MP4 settings resized every recording. For example, a 668 × 146 recording became 1280 × 280. Only opening counted toward the grade. We didn’t test audio, uploads or Loom links.\n\nFor the picture, we recorded a made-up web page in Cap 0.7.1 on a Mac on December 24, 2026, without signing in. For the speed tests, we recorded in Chrome on a Loom trial account.\n\nWe left sharing a video by link out of the feature table, because we couldn’t check it in Loom. We make Agent-Native Clips.",
};
