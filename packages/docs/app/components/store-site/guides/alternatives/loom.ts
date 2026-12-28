import { clipsTimedComment } from "../clips";
import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const loomAlternatives: AlternativesGuide = {
  slug: "loom",
  lead: "**Clips builds its MP4 in the browser, so long edits can run out of memory.** Cap exports up to 4K on its free plan.",
  quickTake:
    "Choose **Loom** for phone recording with hosted videos. Use **Cap** to record and polish locally. Switch to **Agent-Native Clips** to avoid Loom's 25-video free limit and paid trimming.",
  overview:
    "Cap has the fuller editor, but its free plan is for personal use only, so recording for work needs a paid license. Agent-Native Clips is free for work too, though it’s in beta and you set up the storage yourself. **Neither replaces Loom on a phone.**",
  original: {
    intro:
      "Loom records your screen and camera, **stores the video and gives you a link to send**.",
    slides: [],
    review: {
      intro:
        "Loom lets you talk someone through a change on your screen. **Send the link when you stop**, and people can comment at the exact moment they mean.",
      good: [
        "**Skip a meeting.** One person says they’ve lost count of the meetings they’ve saved by sending a video for comments.",
        "**The link is ready when you stop.** There’s nothing to export or attach, and Loom stores the video for you.",
        "**You can record almost anywhere.** There are apps for Windows, Mac, iPhone and Android, and an extension for Chrome.",
      ],
      bad: [
        "**Short recordings only on the free plan.** It stops at 25 videos of up to five minutes each.",
        "**Trimming and downloads need Business.** That plan cost $18 per person a month in December 2026, so an occasional trim gets expensive.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I cannot count the number of meetings I’ve been able to skip because I could just send a video out for comments.",
          emphasis: "meetings I’ve been able to skip",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37858318",
        },
        {
          kind: "good",
          text: "The beauty of Loom is that once you have it installed, either Desktop or Chrome, its one button - record a video, auto-generates the link, and you can immediately send off.",
          emphasis: "you can immediately send off",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46332712",
        },
      ],
      questions: [
        {
          q: "How much does Loom cost?",
          a: "**Nothing for up to 25 videos of five minutes each.** Business costs $18 per person a month, and Business + AI costs $24 per person a month.\n\nPaying by the year is cheaper. These prices come from a review of December 10, 2026, so check Loom’s own price list before you pay.",
          sources: [
            [
              "ScreenOtter’s Loom review, December 10, 2026. ScreenOtter makes a rival recorder",
              "https://screenotter.com/blog/loom-review",
            ],
          ],
        },
        {
          q: "Which Loom plan has automatic chapters?",
          a: "**Business + AI**, at $24 per person a month. That plan also adds summaries and removes filler words.",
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
        "Cap is an open-source screen recorder with an editor on your own computer. **It suits people who want to polish a recording before they share it.**",
      keepsWindow: true,
      slides: [
        {
          src: "/store-preview/guides/loom-alternatives/cap-editor.webp",
          width: 1920,
          height: 960,
          alt: "Cap’s editor with a recording of a market’s web page, tools on the left, style settings on the right and a timeline below",
        },
        {
          src: "/store-preview/guides/loom-alternatives/cap-harbor-export.webp",
          width: 1920,
          height: 957,
          alt: "Cap’s Export window on Mac shows a Harbor Market recording ready to save as an MP4 at 1080p and 30 frames per second",
        },
      ],
      review: {
        intro:
          "**Cap gives you a choice each time you record.** Studio Mode keeps the video on your computer until you export or share it, while Instant Mode uploads as you go so the link is ready when you stop.",
        good: [
          "**Trim and tidy for free.** The free Studio editor includes trimming, splitting, blur masks and filler-word cleanup. Cap says local recordings have no time limit.",
          "**It runs on Mac, Windows, Linux and Chrome.** We found no phone app to download.",
          "**You can bring Loom videos and your own storage.** On Cap Pro you can import Loom videos, and keep recordings in storage you rent yourself or in Google Drive. You can also run Cap on your own server.",
        ],
        bad: [
          "**Free means personal use.** Cap’s makers require a paid desktop license or Cap Pro for commercial work. They count team communication and demos of your employer’s product as commercial.",
          "**Cloud sharing has free limits.** Free share links stop at 25 a month and five minutes each. Passwords, viewer analytics and automatic titles, summaries and chapters need Cap Pro.",
          "**Sharing needs an account.** Making a shareable link requires signing in. A Studio project stays on your computer until you choose to share it.",
        ],
        questions: [
          {
            q: "Can I use Cap for work recordings on the free plan?",
            a: "**Not on the free plan.** You need a paid Desktop License or Cap Pro for commercial purposes, which Cap defines to include communication between team members and promoting your employer’s product.",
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
            a: "**As long as you like on your own computer, Cap says.** But the table on the same page lists unlimited local recordings only for paid plans, and we haven’t tried a long one.\n\nFree share links stop at five minutes each and 25 a month.",
            sources: [["Cap’s pricing", "https://cap.so/pricing"]],
          },
          {
            q: "Can I move my Loom videos to Cap?",
            a: "**Yes, on Cap Pro.** Cap offers a Loom importer for single videos and larger migrations, and it tells you to keep Loom until each import is checked complete.",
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
        "Agent-Native Clips is a free, open-source screen recorder with share links and comments. **It suits people who only pay Loom to trim or add passwords.** We make it, and it’s in beta.",
      slides: [
        {
          src: "/store-preview/guides/loom-alternatives/clips-recording.png",
          alt: "A checkout walkthrough playing in Agent-Native Clips, with a list of chapters below the video and two comments beside it",
        },
        {
          src: "/store-preview/guides/clips/clips-cut.webp",
          alt: "The Agent-Native Clips editor with the first and last parts of a recording grayed out on the timeline",
        },
      ],
      review: {
        clip: clipsTimedComment,
        intro:
          "**Clips works much like Loom**, with a page for each recording where people can watch and comment. Because you connect your own storage, there’s no fixed 25-video cap.",
        good: [
          "**Trim and add passwords for free.** Adjust the ends of a cut on the timeline, and undo it if you change your mind. Loom charges for both.",
          "**Bring over a public Loom video.** Clips saves a copy when Loom offers a downloadable MP4, and otherwise uses Loom’s player. We haven’t tried an import.",
        ],
        bad: [
          "**Storage can cost extra as your library grows.** You can connect Builder.io, which has a free tier, or use your own S3-compatible storage.",
          "**New recordings are public by default.** Anyone with the link can watch unless you or an admin change the setting.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "On clips.agent-native.com, playback fails for every clip in my workspace, which uses bring-your-own S3 storage (workspace S3_* keys).",
            emphasis: "playback fails for every clip",
            source: "GitHub, 2026",
            url: "https://github.com/BuilderIO/agent-native/issues/6031",
          },
        ],
        questions: [
          {
            q: "Are trimming and passwords free in Clips, and who sees new recordings?",
            a: "**Trimming and share passwords are built into the open-source code with no paid tier.** New recordings default to public so a copied link works right away, unless you or an admin change the default.",
            sources: [
              [
                "Clips trim action",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/trim-recording.ts",
              ],
              [
                "Clips password handling",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/update-recording.ts",
              ],
              [
                "Clips default recording visibility",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/shared/clips-ai-prefs.ts",
              ],
            ],
          },
          {
            q: "How can I tell if I have my own copy of a Loom video?",
            a: "**If the Clips editor doesn’t show, the video still plays from Loom.** We haven’t tried an import ourselves.",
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
            a: "**Yes.** Clips is open source.\n\nYou’ll need a server to run it and somewhere to store your recordings.",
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
      takeaway:
        "**Clips can only embed a Loom video when Loom offers no MP4.**",
      columns: [
        "Bring Loom videos in",
        "Where videos are kept",
        "What to expect",
      ],
      rows: [
        {
          app: "Cap",
          cells: [
            {
              status: "verified",
              text: "Importer on Cap Pro",
              source: "https://cap.so/docs/migrating-to-cap",
            },
            "Your computer or Cap Cloud",
            "Cap lists a Loom importer on Cap Pro for single videos and larger migrations and tells you to keep Loom until each import is checked complete. **The free plan is for personal use only.**",
          ],
        },
        {
          app: "Agent-Native Clips",
          cells: [
            {
              status: "partial",
              text: "Public videos with an MP4",
              source:
                "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/actions/import-loom-recording.ts",
            },
            "Storage you connect",
            "Clips says it copies a public Loom video when Loom offers the MP4. If Loom doesn’t offer the file, the video keeps playing from Loom and **can’t be edited in Clips**. Loom’s free Starter plan includes no downloads.",
          ],
        },
      ],
      caption:
        "Clips and Cap both opened ordinary MP4 recordings from Microsoft’s VS Code documentation. We didn’t test either app’s Loom importer.",
    },
    body: "**A video that still plays from Loom is not your own copy yet.** Cap’s Loom importer needs Cap Pro.\n\nClips needs a server with storage you connect.",
    evidence: {
      label: "Cap’s guide to moving from Loom",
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
