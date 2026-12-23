import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const clips: AppGuide = {
  id: "clips",
  name: "Agent-Native Clips",
  path: "/apps/reviews/clips/",
  title: "Agent-Native Clips review 2027: Can it replace Loom?",
  description:
    "Agent-Native Clips records your screen and trims the video for free. See what happened when we cut a recording, hid private details and opened it for sharing.",
  edition:
    "Reviewed December 2026 · Beta · Tried in a browser with an invented recording",
  choice: "A free, open-source screen recorder with share links",
  reason:
    "Agent-Native Clips suits people who’ve hit Loom’s 25-video limit or only pay Loom to trim. **You connect storage for your videos yourself.**",
  verdict: {
    intro:
      "Agent-Native Clips records your screen, lets you tidy the result and gives you a link to send. **It’s worth a look if you’ve hit Loom’s limit of 25 videos, or you only pay Loom so you can trim them.** It’s still in beta, and you have to set up storage. We recorded a screen in a browser, trimmed it, hid part of the picture and opened the sharing options. We also tried downloading the edited recording. For features we didn’t test, we relied on Clips’ public documentation and code. We make Clips, so weigh our opinion with that in mind.",
    good: [
      "**A bad cut isn’t permanent.** We cut both ends off a recording, then brought one back.",
      "**It warns you about a half-hidden secret.** Cover something private, and a line under the video says everything still shows until you make the cover permanent.",
      "**Your company can run its own copy.** The code is open source, and the videos can sit in storage you control. There are apps for Mac, Windows and Linux, a web version and a Chrome extension.",
    ],
    bad: [
      "**New recordings start out public, unless you or an admin choose otherwise.** Anyone with the link can watch until you change that, and the web recorder tries to copy the link for you when you finish. Check who can see a video before you paste it anywhere.",
      "**Hiding details took us several tries.** Making the cover permanent failed twice on one recording and worked on another. Leave yourself time, and watch the finished video before you send it.",
      "**Test downloading before you switch.** Our own short edited video was still being prepared for download when we stopped waiting, though that may have been our test browser.",
    ],
  },
  window: {
    src: "/store-preview/guides/loom-alternatives/clips-cut.webp",
    width: 2880,
    height: 1800,
    alt: "A recording of an invented order list open in the Agent-Native Clips editor, with the start and end cut off",
  },
  slides: [
    {
      src: "/store-preview/mods/clips-copy-chapters.webp",
      alt: "The Copy chapters mod in Agent-Native Clips showing a list of chapter times and names",
      caption:
        "The Copy chapters mod for Agent-Native Clips puts your chapter list on the clipboard.",
    },
    {
      src: "/store-preview/mods/clips-loop-selection.webp",
      alt: "The Loop selection mod in Agent-Native Clips showing a highlighted line of a transcript and a Stop looping button",
      caption:
        "The Loop selection mod for Agent-Native Clips repeats the part of the transcript you pick.",
    },
  ],
  originalLead:
    "/store-preview/guides/loom-alternatives/loom-trim-by-loom.webp",
  headline: "Does Agent-Native Clips feel like Loom?",
  body: "The idea is the same: record, stop, send a link. Your videos sit in a library, and each has a page with room for comments and reactions. **The editor is the part to look for, because it starts switched off.** Turn it on in Settings, under Labs, and you can edit your recordings on a timeline.",
  result:
    "Agent-Native Clips is free, and trimming, passwords and longer recordings don’t cost extra. **What you may pay for is storage and AI.** You can connect Builder.io, which has a free tier, or storage you already rent.",
  snag: "We couldn’t find a Clips phone app to install. Its website can use your phone’s camera, but can’t record the phone’s screen, so stay with Loom if that’s where you record. **The Linux app also does less than the Mac one.** Rewind, which keeps a private recording of your recent screen, doesn’t work there yet.",
  comparison: "Features",
  tradeoff:
    "Loom covers more when you’re away from your desk, and it stores everything for you. **Clips gives away several things Loom charges for**, including trimming, passwords and browser logs for bug reports. Automatic summaries have a catch in both: Loom wants its plan at $24 per person a month, and Clips uses AI credits. Loom also writes transcripts on every plan. We didn’t get one for our own recording in Clips.",
  compatibility: {
    heading: "Can I move my Loom videos to Agent-Native Clips?",
    body: "Yes, but it takes patience. **You paste public Loom links one at a time.** Clips copies the video if Loom makes the file available, and brings the transcript if Loom shows one publicly. If Loom doesn’t offer the file, Clips plays Loom’s copy instead. You can’t edit that one in Clips, and it would stop working if you deleted it from Loom. Check each one before you cancel your Loom plan. We haven’t tried this ourselves.",
    evidence: {
      label: "Importing from Loom",
      href: "https://www.agent-native.com/docs/template-clips-features#create-a-clip",
    },
  },
  takeaway:
    "**Switch to Agent-Native Clips if you’ve hit Loom’s 25-video limit, only pay to trim, or want your videos in storage you control.** Record one short walkthrough first, and send it to someone you trust.\n\n**Stay with Loom if you record on your phone, already pay for it and make long videos, or don’t want to think about storage.** Stay, too, if your team relies on Loom’s summaries every day.",
  feedback:
    "We used our own copy of Agent-Native Clips in a test browser, with an invented list of orders. We didn’t use a camera, join videos, import from Loom or try the desktop apps. We also didn’t try passwords, comments, view counts, browser logs or AI titles. For the features we didn’t try, we used the public documentation and code. We did try downloading an edited video, but it was still being prepared when we stopped waiting. Our test browser may have been the reason. Loom’s side comes from its pricing and help pages, because we haven’t used a Loom account. We make Agent-Native Clips.",
  method: [
    [
      "We haven’t graded compatibility because we didn’t download and test Loom videos. ",
      {
        text: "Loom’s free Starter plan doesn’t include downloads",
        href: "https://support.atlassian.com/loom/docs/download-your-loom-video/",
      },
      ".",
    ],
  ],
  original: "loom",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "fix-a-mistake",
      heading: "Can it trim a recording?",
      body: "Yes. We dragged across the first few seconds and the last few, and cut both. **The gray parts stay on the timeline with a button to bring them back**, and undo works too. Loom has trimming as well, and can also undo it, but not on its free plan. Clips can also cut silences and filler words, though an AI assistant does that part and we haven’t tried it.",
      images: [
        {
          label: "Agent-Native Clips",
          src: "/store-preview/guides/loom-alternatives/clips-cut.webp",
          alt: "The Agent-Native Clips editor with the first and last parts of a recording grayed out on the timeline",
        },
      ],
      credit: ["Our own recording. The customers and orders are invented."],
    },
    {
      kind: "images",
      id: "hide-private-details",
      heading: "Can it hide a customer’s email address?",
      body: "Yes, but check the result. You draw a box over the part you want hidden, and it blurs. **Nothing is really hidden until you press Burn in**, which makes a new video and deletes the original for good. That failed twice on one recording. On another it worked, but the first few letters of each address still showed beside our box, as you can see below. We don’t know why, so play the whole video before you send it. Read the transcript too, in case someone says the address aloud. Loom can blur some websites before or while you record, with its Chrome extension and a paid plan.",
      images: [
        {
          label: "Agent-Native Clips",
          src: "/store-preview/guides/loom-alternatives/clips-cover-emails.webp",
          alt: "The Agent-Native Clips editor with a blurred box over a column of email addresses, and a warning that the box isn’t applied yet",
        },
        {
          label: "The finished video",
          src: "/store-preview/guides/clips/clips-finished-cover.webp",
          alt: "The finished recording in Agent-Native Clips, with the first few letters of each email address showing beside the blurred box",
        },
      ],
      credit: ["Our own recording. The email addresses are invented."],
    },
    {
      kind: "images",
      id: "who-can-watch",
      heading: "Can I choose who watches?",
      body: "Yes, and you should do it before you send anything. **Ours was open to anyone with the link from the start.** The Share button lets you invite people by email, limit the video to your team or add a password. You can also change what new recordings start as in Settings, unless your team has locked it.",
      images: [
        {
          label: "Agent-Native Clips",
          src: "/store-preview/guides/clips/clips-share-panel.webp",
          alt: "The sharing options in Agent-Native Clips, set to anyone with the link, with a switch for a password",
        },
      ],
      credit: [
        "Our own recording. We removed the test account’s name from the picture.",
      ],
    },
  ],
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
      "**Yes, there’s an app for each.** The Linux one does less than the Mac app. For example, it can’t record the computer’s own sound yet. You can also record in a browser.",
      "What the Linux app can’t do yet",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
    ],
    [
      "Can people watch without an account?",
      "**Yes, if the video is open to anyone with the link**, which is how new ones start. If you add a password, they’ll need that instead.",
      "Sharing in Clips",
      "https://www.agent-native.com/docs/template-clips-features#share",
    ],
    [
      "Is there a limit on how long I can record?",
      "**We found no time limit when you connect your own storage.** Free trial recordings hosted by Clips can have one. We haven’t tried a long recording. The storage you connect may have its own limits. If your videos are long, try a full-length one before you rely on it, including the download.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Can I change how Agent-Native Clips works?",
      "**Yes.** Small add-ons called mods can add to it, and the code is open if you want to go further.",
      "See mods for Clips",
      "https://www.agent-native.com/apps/?tab=mods&mod=clips-copy-chapters",
    ],
  ],
};
