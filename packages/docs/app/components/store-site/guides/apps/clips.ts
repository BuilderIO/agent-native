import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const clips: AppGuide = {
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
      "Agent-Native Clips records your screen and creates a shareable page with comments and reactions. **You can trim recordings and add passwords for free, but you have to connect storage for your videos yourself.** We make Agent-Native Clips; this review covers the beta based on its documentation and public code.",
    good: [
      "**You can undo a cut.** The timeline lets you adjust either end of a cut or redo an edit.",
      "**You choose where to keep your recordings.** Connect Builder.io, which has a free tier, or use your own storage, such as Amazon S3.",
    ],
    bad: [
      "**New recordings are public by default** unless an admin changes the setting. You can limit a video to your team or make it private.",
    ],
  },
  window: {
    src: "/store-preview/mods/clips-copy-chapters.webp",
    width: 1184,
    height: 740,
    alt: "The Copy chapters mod in Agent-Native Clips showing a list of chapter times and names",
    caption: "Shown with our Copy chapters mod.",
  },
  slides: [],
  headline: "Does Agent-Native Clips feel like Loom?",
  body: "As in Loom, you record your screen, stop and send a link. **Each recording has its own page** where people can react or leave a comment at a particular moment in the video.",
  result:
    "You can trim and split recordings on the timeline for free. Storage and AI features can cost extra.",
  snag: "We found no dedicated Clips phone app for screen recording; its release notes only describe recording camera video in the Agent-Native mobile app.",
  comparison: "Features",
  tradeoff:
    "Loom stores your videos for you. **Clips lets you trim recordings and add passwords for free.** Its free Chrome extension can include browser logs in bug reports. Loom charges for those features. Loom writes transcripts on every plan. Clips tries to transcribe on your device first and can use AI credits as a backup.",
  compatibility: {
    heading: "Can I move my Loom videos to Agent-Native Clips?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Check whether an imported Loom link copied the MP4 into your storage or only embedded a player before removing anything from Loom.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Public Loom video (MP4 available)",
          cells: [
            { status: "unknown", text: "Documented, not tested" },
            "Pasting a public Loom URL copies a downloadable MP4 into your connected storage.",
          ],
        },
        {
          app: "Public Loom video (no MP4)",
          cells: [
            { status: "partial", text: "Embeds only (documented)" },
            "Plays the video from Loom instead of copying it, so you can’t edit it in Clips.",
          ],
        },
        {
          app: "Public Loom transcript",
          cells: [
            { status: "unknown", text: "Documented, not tested" },
            "Imports a public transcript alongside the video.",
          ],
        },
      ],
      caption:
        "Clips’ beta file reader opened all 10 published screen recordings we tried. They were MP4s from Microsoft’s VS Code documentation, not from Loom. The Loom options above come from the documentation, and we haven’t tried them.",
    },
    body: "**Keep the original video in Loom** whenever Clips can only embed it rather than copy an MP4 into your storage.",
    evidence: {
      label: "Importing from Loom",
      href: "https://www.agent-native.com/docs/template-clips-features#create-a-clip",
    },
  },
  takeaway:
    "**Try Agent-Native Clips if you’ve hit Loom’s 25-video limit or only pay to trim.** Record a typical walkthrough and check that you can download it before moving your library.\n\n**Stay with Loom if you record on your phone or want storage taken care of.** If your team relies on transcripts, check a recording of your own voice in Clips before you switch.",
  feedback:
    "What we say about Loom’s features and plans comes from ScreenOtter’s review of December 10, 2026. ScreenOtter makes a rival recorder, and its author tried Loom on a trial. We didn’t check Loom’s price list ourselves. For Agent-Native Clips we used its public documentation and code. We haven’t used a Loom account. We make Agent-Native Clips.",
  method: [
    [
      "We gave Loom a D for Development. Its release list, which we read on December 22, 2026, showed web or Mac updates in only three of the 12 months from December 2025 to November 2026. We haven’t graded Loom on Customization.",
    ],
    [
      "We opened the 10 published MP4s in the Clips beta file reader in Chrome 159 on Ubuntu 24.04. The picture width and height, the duration and three preview frames matched in every file. We didn’t test audio, uploads or Loom links.",
    ],
  ],
  credits: [{ text: "One picture is shown with our Copy chapters mod." }],
  original: "loom",
  notes: {
    length:
      "Loom’s free plan allows 25 videos of up to five minutes each. Clips lets you record for longer, and we found no 25-video limit with connected storage. We haven’t tried a long recording.",
    record:
      "Clips can show your webcam picture over the screen you’re recording.",
    comments:
      "In both apps you can leave a comment at a particular moment in the video. We didn’t try commenting.",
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
            "**Yes, and trimming is free.** The parts you cut stay on the timeline in gray, so you can bring them back. Loom charges for trimming. **A trim only changes what plays.** The cut parts are still in the original file, so if they show something private, export the edited video, check it and share a new upload of that. The editor is still a preview that you have to switch on.",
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
            "**You can draw a blurred box over it, but that alone isn’t enough.** Until you burn the box in, the video still shows everything, and Clips warns you about that. Burning it in makes a new video and deletes the original for good, so check that the box covers every address first. Watch the finished video before you share it. If you can, hide private details before you record.",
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
            "**Anyone with the link, unless you or an admin change the setting.** Open Share before you send it. There you can invite people by email, limit the video to your team or add a password for free.",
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
      heading: "Can people comment on one moment in your video?",
      blocks: [
        {
          text: [
            "Yes. **Each comment keeps its place in the recording**, so nobody has to describe which moment they mean. Markers on the timeline show where the comments are, and you can mark each one as resolved. We haven’t tried adding comments ourselves.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Clips",
              src: "/store-preview/guides/loom-alternatives/clips-recording.png",
              alt: "A checkout walkthrough playing in Agent-Native Clips, with a list of chapters below the video and two comments beside it",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "The chapters are listed below the video. If you write up a recording somewhere else, the Copy chapters mod puts their times and names on your clipboard. AI titles, summaries and chapters can use credits.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "repeat",
      heading: "Can you replay one part until you’ve got it?",
      blocks: [
        {
          text: [
            "Yes, with the Loop selection mod. Highlight a line of the transcript and **that part of the video repeats until you stop it.** It’s handy when you’re following steps or writing down exactly what someone said.",
          ],
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is Agent-Native Clips free?",
      "**The app is, but storage and AI may not be.** You connect Builder.io, which has a free tier, or storage of your own. Transcripts and summaries can use AI credits.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Is Agent-Native Clips finished?",
      "**Not yet. It’s in beta**, so expect some rough edges. Record something short first and check the result before you rely on it.",
      "Clips’ status in its public code",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/core/src/shared/app-status.ts",
    ],
    [
      "Does Agent-Native Clips work on Windows and Linux?",
      "**Yes, Clips has desktop apps for both.** The Linux app can record your microphone but can’t capture the computer’s own sound.",
      "What the Linux app can’t do yet",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
    ],
    [
      "Can people watch without an account?",
      "**Yes.** New recordings are public by default unless an admin changes the setting. Check the Share panel before sending. You can add a password or limit access to your team.",
      "Sharing in Clips",
      "https://www.agent-native.com/docs/template-clips-features#share",
    ],
    [
      "Is there a limit on how long I can record?",
      "**We found no fixed limit, but your storage may have one.** Clips’ release notes mention recordings longer than five minutes. We haven’t tried a long one, so test a full-length recording and download before you rely on it.",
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
