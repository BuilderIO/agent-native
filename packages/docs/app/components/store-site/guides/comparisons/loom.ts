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
        note: "Loom needs its Business plan. In Agent-Native Clips, turn on the editor in Settings, under Labs. It’s free.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features#non-destructive-editing",
        ],
        tested: [1],
      },
      {
        id: "join",
        name: "Join videos together",
        values: ["partial", "unknown"],
        note: "Loom needs its Business plan. Agent-Native Clips has a join tool. A user reported that joining longer recordings fails, and a fix is in progress.",
        sources: ["https://www.loom.com/pricing", ""],
      },
      {
        id: "hide",
        name: "Blur private details",
        values: ["partial", "partial"],
        note: "Loom blurs websites before or while you record, on a paid plan and in Chrome. It doesn’t work on Google Docs, Notion or Figma. Agent-Native Clips covers things afterwards. That failed twice on one of our recordings and worked on another.",
        sources: [
          "https://support.atlassian.com/loom/docs/blur-sensitive-information/",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
        tested: [1],
      },
      {
        id: "download",
        name: "Download a video",
        values: ["partial", "partial"],
        note: "Loom’s free Starter plan doesn’t include downloads. In Agent-Native Clips, our edited video was still being prepared when we stopped waiting.",
        sources: [
          "https://support.atlassian.com/loom/docs/download-your-loom-video/",
          "https://www.agent-native.com/docs/template-clips-features#non-destructive-editing",
        ],
        tested: [1],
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
        note: "We recorded a screen in Agent-Native Clips, but not a camera.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
        tested: [1],
      },
      {
        id: "transcripts",
        name: "Transcripts",
        values: ["verified", "partial"],
        note: "Loom writes them on every plan. Agent-Native Clips tries your browser or computer first, then needs AI credits. Our test recording didn’t get one.",
        sources: [
          "https://www.loom.com/pricing",
          "https://www.agent-native.com/docs/template-clips-features",
        ],
        tested: [1],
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
      miss: "**Fewer limits and fewer prompts to pay.** People also want to download their own videos without upgrading, and to watch one without making an account.",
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
        {
          text: "I had to create an account to watch a Loom video, and not only did they try to force me into a paid subscription, they’ve hounded me for weeks.",
          source: "Bluesky, August 2026",
          href: "https://bsky.app/profile/superpixels.bsky.social/post/3ms6muisx3k2y",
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
    "We compared Loom’s pricing and help pages with the public documentation and code for Agent-Native Clips. We also used a copy of Clips in a test browser. We recorded a screen, trimmed it and undid a cut. Separately, we covered part of the picture. We also opened the sharing options and started a download. We haven’t used a Loom account, so everything about Loom comes from its own pages and from people’s reports. We make Agent-Native Clips.",
};
