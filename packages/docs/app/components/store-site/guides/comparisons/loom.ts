import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loom: GuideData = {
  slug: "loom",
  grid: {
    apps: ["Loom", "Agent-Native Clips"],
    rows: [
      {
        id: "storage",
        name: "Storage for your videos",
        values: ["verified", "partial"],
        note: "Loom keeps your videos for you. In Agent-Native Clips you connect Builder.io, which has a free tier, or storage of your own.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-developers",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "missing"],
        note: "Loom has iPhone and Android apps. Clips’ release notes mention an Agent-Native phone app that records camera videos, but we couldn’t find one to install.",
        sources: [
          "https://support.atlassian.com/loom/docs/the-loom-recording-platforms/",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-07-17-capture-dictation-background-meeting-audio-and-camera-videos.md",
        ],
      },
      {
        id: "length",
        name: "More than 25 videos, or longer than five minutes",
        values: ["partial", "verified"],
        note: "Loom’s free plan stops at 25 videos, with screen recordings of up to five minutes. Clips’ release notes mention recordings longer than five minutes, and we found no limit on how many you can keep once you connect storage. That storage may have its own. We haven’t tried a long recording.",
        sources: [
          "https://www.loom.com/pricing",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-11-04-a-pause-or-long-recording-no-longer-loses-minutes-when-saving.md",
        ],
      },
      {
        id: "trim",
        name: "Trim a recording",
        values: ["partial", "verified"],
        note: "Loom requires its Business plan. In Clips you can trim a recording on the timeline for free.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features#non-destructive-editing",
        ],
      },
      {
        id: "join",
        name: "Join videos together",
        values: ["partial", "unknown"],
        note: "Loom needs its Business plan. Agent-Native Clips has a join tool. We couldn’t confirm that it works with longer recordings.",
        sources: ["https://www.loom.com/pricing", ""],
      },
      {
        id: "hide",
        name: "Blur private details",
        values: ["partial", "partial"],
        note: "Loom blurs websites before or while you record, on a paid plan and in Chrome. It doesn’t work on Google Docs, Notion or Figma. In Clips you draw a box over the area after recording. Nothing is hidden until you choose Burn in, which deletes the original for good.",
        sources: [
          "https://support.atlassian.com/loom/docs/blur-sensitive-information/",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "download",
        name: "Download a video",
        values: ["partial", "partial"],
        note: "Loom’s free Starter plan doesn’t include downloads. Clips exports an MP4 in your browser. If the edited video runs longer than ten minutes, the browser may run out of memory.",
        sources: [
          "https://support.atlassian.com/loom/docs/download-your-loom-video/",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/.agents/skills/video-editing/SKILL.md#export",
        ],
      },
      {
        id: "password",
        name: "Put a password on a video",
        values: ["partial", "verified"],
        note: "Loom needs its Business plan. In Agent-Native Clips you add one when you share.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "record",
        name: "Record your screen and camera",
        values: ["verified", "verified"],
        note: "Clips can show your webcam picture over the screen you’re recording.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "transcripts",
        name: "Transcripts",
        values: ["verified", "partial"],
        note: "Loom writes transcripts on every plan. Clips tries to transcribe on your device first. If that fails, it can use AI credits.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "ai",
        name: "Automatic titles, summaries and chapters",
        values: ["partial", "partial"],
        note: "Loom writes titles on every plan, but summaries and chapters need Business + AI. Clips can make a basic title from the transcript without AI credits. Its AI titles, summaries and chapters use credits by default. Builder.io includes some for free.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "cleanup",
        name: "Cut silences and filler words",
        values: ["partial", "partial"],
        note: "Loom needs its Business + AI plan. In Agent-Native Clips an AI assistant does it, so you need an AI account.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "comments",
        name: "Comments and reactions",
        values: ["verified", "verified"],
        note: "Both let people comment at a moment in the video.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-developers",
        ],
      },
      {
        id: "viewers",
        name: "See who watched",
        values: ["verified", "verified"],
        note: "Agent-Native Clips counts views by AI apps separately from views by people.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "logs",
        name: "Attach browser logs to a bug report",
        values: ["partial", "verified"],
        note: "Loom needs its Business + AI plan. Agent-Native Clips needs its free Chrome extension.",
        sources: [
          "https://support.atlassian.com/loom/docs/capture-console-and-network-logs/",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
      },
      {
        id: "linux",
        name: "Linux app",
        values: ["missing", "partial"],
        note: "Loom’s desktop app doesn’t run on Linux. Loom also has a Chrome extension. The Agent-Native Clips app does run on Linux, with fewer features than on a Mac. It can’t record the computer’s own sound there, for example.",
        sources: [
          "https://support.atlassian.com/loom/docs/the-loom-recording-platforms/",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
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
      "**Yes, one public link at a time.** Clips copies the video when Loom makes the file available, along with any public transcript. When Loom doesn’t, the video still plays from Loom but can’t be edited in Clips, so keep the original there. We haven’t tried this ourselves.",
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
      "Downloading from Loom",
      "https://support.atlassian.com/loom/docs/download-your-loom-video/",
    ],
    [
      "Is Agent-Native Clips finished?",
      "**Not yet. It’s in beta**, so expect some rough edges. Record something short first and check the result before you rely on it.",
      "Clips’ status in its public code",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/core/src/shared/app-status.ts",
    ],
    [
      "Can I record on my phone with Agent-Native Clips?",
      "**Not your phone’s screen.** On a phone, Clips’ website leaves out screen recording, and we couldn’t find a Clips phone app to install. We haven’t tried recording on a phone. If you do that often, stay with Loom.",
      "Recording options on a phone in Clips",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/changelog/2026-06-27-recorder-setup-mobile-capture-options.md",
    ],
  ],
  takeaway:
    "**Try Agent-Native Clips if you’ve hit Loom’s 25-video limit or only pay Loom to trim.** Stay with Loom if you record on your phone or don’t want to set up storage.",
  method:
    "We gave Loom a D for Development after its release list showed web or Mac updates in only three of the past 12 months.\n\nWe compared Loom’s pricing and help pages with the public documentation and code for Agent-Native Clips. We haven’t used a Loom account. We make Agent-Native Clips.",
};
