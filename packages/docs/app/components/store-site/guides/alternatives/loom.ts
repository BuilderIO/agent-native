import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loomAlternatives: AlternativesGuide = {
  slug: "loom",
  credits: [
    {
      text: "Cap picture: The market is made up.",
    },
    {
      text: "Agent-Native Clips pictures: The shop and the comments are made up. The Copy chapters mod for Agent-Native Clips puts your chapter list on the clipboard.",
    },
  ],
  lead: "What happens when you make your 26th walkthrough? **Loom** caps its free library at 25 videos. **Cap** gives you a native recorder with a local editor, and **Agent-Native Clips** lets you connect your own storage.",
  overview:
    "Cap is a native app with a full local editor, and Agent-Native Clips is free for commercial use with storage you connect yourself. Neither replaces Loom on a phone, and Loom still looks after the videos for you. Cap’s free plan is for personal use, so check its paid desktop license before recording work.",
  original: {
    intro:
      "Loom records your screen and camera, stores the video and gives you a link to send.",
    slides: [],
    review: {
      intro:
        "Loom lets you talk someone through a change on your screen. They can watch when it suits them and leave a comment at the exact moment they mean.",
      good: [
        "**Skip a meeting.** One person says they’ve lost count of the meetings they’ve saved by sending a video for comments.",
        "**The link is ready when you stop.** There’s nothing to export or attach, and Loom stores the video for you.",
        "**You can record almost anywhere.** There are apps for Windows, Mac, iPhone and Android, and an extension for Chrome.",
      ],
      bad: [
        "**Short recordings only on the free plan.** It stops at 25 videos of up to five minutes each.",
        "**Trimming and downloads need Business.** That plan costs $18 per person a month, according to a review ScreenOtter published on December 10, 2026. ScreenOtter makes a rival recorder.",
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
      questions: [
        {
          q: "How much does Loom cost?",
          a: "The free plan covers 25 videos of up to five minutes each. Business costs $18 per person a month, and Business + AI costs $24 per person a month. Paying by the year is cheaper. These prices come from a review of December 10, 2026, so check Loom’s own price list before you pay.",
          sources: [
            [
              "ScreenOtter’s Loom review, December 10, 2026. ScreenOtter makes a rival recorder",
              "https://screenotter.com/blog/loom-review",
            ],
          ],
        },
        {
          q: "Which Loom plan has automatic chapters?",
          a: "Business + AI, at $24 per person a month. That plan also adds summaries and removes filler words.",
          sources: [
            [
              "ScreenOtter’s Loom review, December 10, 2026. ScreenOtter makes a rival recorder",
              "https://screenotter.com/blog/loom-review",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    cap: {
      intro:
        "Cap is an open-source screen recorder for Mac, Windows and Linux, with a local editor and share links.",
      slides: [
        {
          src: "/store-preview/guides/loom-alternatives/cap-editor.webp",
          width: 1920,
          height: 960,
          alt: "Cap’s editor with a recording of a market’s web page, tools on the left, style settings on the right and a timeline below",
          caption: "The market is made up.",
        },
      ],
      review: {
        intro:
          "Cap records on your computer first. Studio Mode keeps the project local until you export a file or choose a shareable link. Instant Mode uploads as you record, so the link is ready when you stop. Cap’s code is open for anyone to read and change under licenses called AGPLv3 and MIT, and a copy you build yourself needs no paid license.",
        good: [
          "**Trim and tidy for free.** The free Studio editor includes trimming, splitting, blur masks and filler-word cleanup. Cap says local recordings have no time limit.",
          "**A native app for your computer.** Cap runs on Mac, Windows and Linux. A separate Chrome extension records from the browser. Its code includes an iPhone app, but its download page lists no phone download.",
          "**You can bring Loom videos and your own storage.** On Cap Pro you can import Loom videos, and keep recordings in storage you rent yourself or in Google Drive. You can also run Cap on a server you run yourself.",
        ],
        bad: [
          "**Free means personal use.** Cap’s makers require a paid desktop license or Cap Pro for commercial work. They count team communication and demos of your employer’s product as commercial.",
          "**Cloud sharing has free limits.** Free share links stop at 25 a month and five minutes each. Passwords, viewer analytics and automatic titles, summaries and chapters need Cap Pro.",
          "**Sharing needs an account.** Making a shareable link requires signing in. A Studio project stays on your computer until you choose to share it.",
        ],
        questions: [
          {
            q: "Can I use Cap for work recordings on the free plan?",
            a: "Not on the free plan. Cap’s makers say a paid Desktop License or Cap Pro is required for commercial purposes, and they define those to include communication between team members and promoting your employer’s product.",
            sources: [
              [
                "Cap’s commercial license page",
                "https://cap.so/docs/commercial-license",
              ],
              ["Cap’s pricing", "https://cap.so/pricing"],
            ],
          },
          {
            q: "How long can I record for free?",
            a: "As long as you like on your own computer, Cap says. But the table on the same page lists unlimited local recordings only for paid plans, and we haven’t tried a long one. Free share links stop at five minutes each and 25 a month.",
            sources: [["Cap’s pricing", "https://cap.so/pricing"]],
          },
          {
            q: "Can I move my Loom videos to Cap?",
            a: "Yes, on Cap Pro. Cap offers a Loom importer for single videos and larger migrations, and it tells you to keep Loom until each import is checked complete.",
            sources: [
              [
                "Cap’s guide to moving from Loom",
                "https://cap.so/docs/migrating-to-cap",
              ],
              [
                "Cap’s plan comparison in its code",
                "https://github.com/CapSoftware/Cap/blob/f0c385372861298481ceecdf974292f4e29924e6/apps/web/components/pages/pricing/ComparePlans.tsx",
              ],
            ],
          },
        ],
      },
    },
    clips: {
      intro:
        "We make Agent-Native Clips, a free, open-source screen recorder. It’s in beta.",
      slides: [
        {
          src: "/store-preview/guides/loom-alternatives/clips-recording.png",
          alt: "A checkout walkthrough playing in Agent-Native Clips, with a list of chapters below the video and two comments beside it",
          caption: "The shop and the comments are made up.",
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
  compatibility: {
    heading: "Will your Loom videos open in Cap or Clips?",
    table: {
      takeaway: "Keep the original in Loom until you’ve checked the copy.",
      columns: [
        "Bring Loom videos in",
        "Where videos are kept",
        "What to expect",
      ],
      rows: [
        {
          app: "Cap",
          cells: [
            { status: "partial", text: "Importer on Cap Pro" },
            "Your computer or Cap Cloud",
            "Cap lists an importer for single videos and larger migrations and tells you to keep Loom until each import is checked complete. The free plan is for personal use only.",
          ],
        },
        {
          app: "Agent-Native Clips",
          cells: [
            { status: "partial", text: "Copies when Loom offers the MP4" },
            "Storage you connect",
            "This works for public Loom videos. If Loom doesn’t offer the file, the video keeps playing from Loom and can’t be edited in Clips. Loom's free Starter plan includes no downloads.",
          ],
        },
      ],
      caption:
        "Import behavior comes from Cap's and Clips' documentation. We haven’t tried either import.",
    },
    body: "**Check the copy before you cancel Loom.** Play the moved video and try a trim. If it still plays from Loom, you don’t have your own copy yet.",
    evidence: {
      label: "Cap's guide to moving from Loom",
      href: "https://cap.so/docs/migrating-to-cap",
    },
  },
  outside: [
    {
      id: "cap",
      name: "Cap",
      icon: "cap.png",
      href: "https://cap.so",
      action: "Visit Cap",
    },
  ],
};
