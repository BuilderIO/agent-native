import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loomAlternatives: AlternativesGuide = {
  slug: "loom",
  lead: "What happens when you make your 26th walkthrough? **Loom** caps its free library at 25 videos per person, while **Agent-Native Clips** lets you connect your own storage.",
  overview:
    "**Try Agent-Native Clips if you’ve hit Loom’s free limit or only pay to trim recordings.** Stay with Loom if you record on your phone or want someone else to look after the videos.",
  original: {
    intro:
      "Loom records your screen and camera, stores the video and gives you a link to send.",
    slides: [
      {
        src: "/store-preview/guides/loom-alternatives/loom-trim-by-loom.webp",
        alt: "Loom’s illustration of trimming a recording, with a sound wave under a screen of code and the presenter in a circle",
        caption:
          "Trimming a video in Loom, which needs a paid plan. This is Loom’s own illustration.",
        source: "https://www.loom.com/screen-recorder",
        width: 2160,
        height: 1158,
      },
      {
        src: "/store-preview/guides/loom-alternatives/loom-phone-app-by-loom.webp",
        alt: "Loom’s picture of its phone app showing a recorded video, its views and its comments",
        caption:
          "A video with comments in Loom’s phone app. This is Loom’s own picture.",
        source: "https://www.loom.com/screen-recorder",
        width: 1118,
        height: 1869,
      },
    ],
    review: {
      intro:
        "Loom lets you talk someone through a change on your screen. They can watch when it suits them and leave a comment at the exact moment they mean.",
      good: [
        "**Skip a meeting.** One person says they’ve lost count of the meetings they’ve saved by sending a video for comments.",
        "**The link is ready when you stop.** There’s nothing to export or attach, and Loom stores the video for you.",
        "**You can record almost anywhere.** There are apps for Windows, Mac, iPhone and Android, and an extension for Chrome.",
      ],
      bad: [
        "**Short recordings only on the free plan.** Each person can keep 25 videos and record up to five minutes at a time.",
        "**Even a small edit can cost you.** Loom’s pricing page puts trimming and downloads on Business, at $18 per person a month.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I cannot count the number of meetings I’ve been able to skip because I could just send a video out for comments.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37858318",
        },
        {
          kind: "good",
          text: "With Loom it’s all one click and it’s ready to share the instant you hit the Stop button.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37858250",
        },
      ],
      link: ["Visit Loom", "https://www.loom.com/"],
      questions: [
        {
          q: "Can I use Loom’s desktop app on the free plan?",
          a: "Yes, but some of its features are kept for paying customers. The limit of five minutes a video still applies.",
          sources: [
            [
              "Loom’s help page",
              "https://support.atlassian.com/loom/docs/what-are-the-differences-between-loom-plans/",
            ],
            ["Loom’s pricing", "https://www.loom.com/pricing"],
          ],
        },
        {
          q: "Which Loom plan has automatic chapters?",
          a: "Loom lists automatic chapters, summaries and filler word removal on Business + AI ($24 per person a month) and Enterprise. Automatic titles come with every plan.",
          sources: [
            [
              "Loom’s help page",
              "https://support.atlassian.com/loom/docs/what-are-the-differences-between-loom-plans/",
            ],
            ["Loom’s pricing", "https://www.loom.com/pricing"],
          ],
        },
      ],
    },
  },
  apps: {
    clips: {
      intro:
        "We make Agent-Native Clips, a free, open-source screen recorder. It’s in beta.",
      slides: [
        {
          src: "/store-preview/guides/loom-alternatives/clips-copy-chapters.webp",
          alt: "The Copy chapters mod in Agent-Native Clips showing a list of chapter times and names",
          caption:
            "The Copy chapters mod for Agent-Native Clips puts your chapter list on the clipboard.",
        },
      ],
      review: {
        intro:
          "Loom stores your recordings for you. With Clips, you connect your own storage. We based this review on Clips’ documentation, where we found no 25-video limit for connected storage.",
        good: [
          "**Trim for free.** Drag the ends of a cut on the timeline to adjust it. You can undo it, too.",
          "**Bring over a public Loom video.** Clips saves a copy when Loom offers a downloadable MP4. Otherwise it uses Loom’s player. We haven’t tried an import.",
        ],
        bad: [
          "**Storage can cost extra.** You can connect Builder.io, which has a free tier, or use your own S3-compatible storage. Check what you’ll pay as your library grows.",
        ],
        questions: [
          {
            q: "How can I tell if I have my own copy of a Loom video?",
            a: "If the video plays from Loom, you won’t see the Clips editor. Keep the original in Loom in that case. We haven’t tried an import ourselves.",
            sources: [
              [
                "How Clips imports from Loom",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/.agents/skills/recording/SKILL.md#loom-and-youtube-import",
              ],
              [
                "Clips documentation",
                "https://www.agent-native.com/docs/template-clips-features",
              ],
            ],
          },
          {
            q: "Can I run Clips on my own server?",
            a: "Yes. Clips is open source. You’ll need a server to run it and somewhere to store your recordings.",
            sources: [
              [
                "Agent-Native’s license",
                "https://github.com/BuilderIO/agent-native/blob/main/LICENSE",
              ],
              [
                "Clips documentation",
                "https://www.agent-native.com/docs/template-clips-developers/",
              ],
            ],
          },
        ],
      },
    },
  },
};
