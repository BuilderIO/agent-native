import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loomAlternatives: AlternativesGuide = {
  slug: "loom",
  lead: "Loom turned “can we hop on a call?” into a link, then capped its free library at 25 videos per person. We found no such limit in Agent-Native Clips, and trimming is free. **Is that worth looking after your own storage?**",
  overview:
    "Try Agent-Native Clips if you’ve hit Loom’s limit of 25 videos, or you only pay Loom so you can trim them. Stay with Loom if you record on your phone, or want your videos stored for you without setting anything up.",
  original: {
    intro:
      "Loom records your screen and camera, then gives you a link to send. It belongs to Atlassian, the company behind Jira.",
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
        "With Loom you press one button, talk over your screen with your face in a small circle, and press stop. A link is ready to paste. The other person watches when it suits them and leaves a comment on the exact moment they mean.",
      good: [
        "**It can replace a meeting.** Record five minutes instead of booking thirty. One person says they can’t count the meetings they’ve skipped that way.",
        "**The link is ready when you stop.** There’s nothing to export or attach, and Loom stores the video for you.",
        "**You can record almost anywhere.** There are apps for Windows, Mac, iPhone and Android, and an extension for Chrome.",
      ],
      bad: [
        "**The free plan runs out.** You get 25 videos of up to five minutes each, and you can’t trim or download them. Unlimited recording starts at $18 a month.",
        "**Some people have lost recordings.** Failed uploads come up again and again in the reviews we read, mostly on iPhone. Do a short test before you record something you can’t repeat.",
        "**It can pester the people you send videos to.** One person says they had to make an account just to watch, were pushed to pay, and were hounded for weeks.",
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
        {
          kind: "bad",
          text: "Got back to my video and now downloading is a gated featured.",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/tayloramurphy.dad/post/3lbuyizyl722b",
        },
        {
          kind: "bad",
          text: "I had to create an account to watch a Loom video, and not only did they try to force me into a paid subscription, they’ve hounded me for weeks.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/superpixels.bsky.social/post/3ms6muisx3k2y",
        },
      ],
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
          a: "It depends on how big you are. One person or a small team needs Business + AI, at $24 a month. Bigger companies get them with Enterprise. Both also add summaries and remove filler words. Automatic titles come with every plan, even the free one.",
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
        "Agent-Native Clips is a free, open-source screen recorder with trimming and share links. We make Agent-Native Clips. It’s still in beta, and you connect the storage for your videos yourself.",
      slides: [
        {
          src: "/store-preview/guides/loom-alternatives/clips-cut.webp",
          alt: "A recording of an invented order list open in the Agent-Native Clips editor, with the start and end cut off",
          caption:
            "Trimming both ends of a recording in the Agent-Native Clips editor.",
        },
        {
          src: "/store-preview/guides/loom-alternatives/clips-cover-emails.webp",
          alt: "The Agent-Native Clips editor with a blurred box over a column of invented email addresses and a warning that it isn’t applied yet",
          caption:
            "Covering email addresses in Agent-Native Clips. Nothing is hidden until you press Burn in.",
        },
        {
          src: "/store-preview/guides/loom-alternatives/clips-copy-chapters.webp",
          alt: "The Copy chapters mod in Agent-Native Clips showing a list of chapter times and names",
          caption:
            "The Copy chapters mod for Agent-Native Clips puts your chapter list on the clipboard.",
        },
      ],
      review: {
        intro:
          "Clips does the same job as Loom: record your screen and camera, tidy it up and send a link. The difference is where the videos live. Clips’ guide says you need to set up storage before everything works, while Loom stores videos for you. In a test browser, we recorded a screen, trimmed the recording and covered part of the picture. The rest here comes from Clips’ own guides and from people’s bug reports.",
        good: [
          "**You can undo a cut.** Trim the start, or ask the assistant to cut silences and filler words. If you don’t like the result, you can undo it later.",
          "**You can bring videos over from Loom.** Paste the link of a public Loom video. Clips saves a copy if Loom makes the file available, along with any public transcript. If Loom doesn’t, the video still plays from there, so keep the original.",
        ],
        bad: [
          "**You need storage to get everything working.** You connect Builder.io, which has a free tier, or your own storage account such as Amazon S3. If those words mean nothing to you, Loom will be easier.",
          "**You can cover up private details, but check the result.** Set the recording to private first, then draw a box over what you want hidden. Burn in deletes the original and can’t be undone. Check the box carefully before you choose it. Until then, everything still shows. Burning in failed twice on one of our recordings. On another it worked, but a few letters still showed beside our box. Watch the whole video before you share it, and if a password was on screen, change it too.",
          "**One person reported several problems, mostly with long videos.** Their GitHub reports describe a long recording that arrived unreadable, longer videos that wouldn’t join and an editor their team found hard to learn. Some are fixed. Try your own recordings first.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "I tried to stitch a 12-minute recording to a 3-minute one. The dialog ran through the whole combining step, and then no stitched recording appeared.",
            source: "GitHub, 2026",
            url: "https://github.com/BuilderIO/agent-native/issues/11178",
          },
        ],
        questions: [
          {
            q: "Can I cancel Loom after importing my videos into Clips?",
            a: "Check each one first. Clips saves a copy only if Loom makes the video file available. Otherwise it plays the video from Loom, so you’d need to keep the original there. We haven’t tried it, so open every video in Clips and play it before you cancel.",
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
            a: "Yes. The code is free to copy and change. You’ll need somewhere to run it and storage for the videos, so it’s a job for someone who’s comfortable with that.",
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
