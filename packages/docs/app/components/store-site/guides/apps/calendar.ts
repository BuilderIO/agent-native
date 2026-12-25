import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const calendar: AppGuide = {
  id: "calendar",
  name: "Agent-Native Calendar",
  path: "/apps/reviews/calendar/",
  title: "Agent-Native Calendar review 2027: Worth adding to Google Calendar?",
  description:
    "Agent-Native Calendar is a free app that works with your Google Calendar. See who it suits, what it can see and keep, and when Google Calendar already does the job.",
  edition: "Reviewed December 2026 · Alpha · Web version",
  choice: "A free calendar app that works with the Google Calendar you have",
  reason:
    "Agent-Native Calendar suits Google Calendar users who like trying new tools early. **You can try it without moving to a new calendar.** If other people depend on your bookings, stay with Google Calendar for now.",
  verdict: {
    intro:
      "**If you just need a booking link, start with Google Calendar.** Its free personal accounts already include one booking page. The reason to try Agent-Native Calendar is to add tools such as Focus Blocks to your existing schedule. We make this free alpha app. We reviewed the newer web version, which also opens in Agent-Native Desktop and is separate from the open-source version.",
    good: [
      "**Keep your Google Calendar.** The app works with the calendar you already have, so there’s nothing to move. It’s designed to save your changes back to Google, but we haven’t checked that ourselves.",
      "**You can offer guests a choice of times, according to the listing.** We haven’t tested the booking page.",
      "**Google’s app still works beside it.** Keep it on your phone, with notifications on, for your alerts.",
    ],
    bad: [
      "**Check before taking paid bookings.** We couldn’t confirm whether Agent-Native Calendar lets you collect payments or ask guests your own questions.",
    ],
  },
  window: {
    src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
    width: 1860,
    height: 1149,
    alt: "A working week in Agent-Native Calendar with three suggested focus blocks listed along the bottom",
  },
  slides: [],
  originalLead:
    "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
  headline: "What does Agent-Native Calendar look like?",
  body: "The weekly grid uses colored blocks much like Google Calendar. **The suggested times below it come from Focus Blocks**, an optional mod.",
  result:
    "Connecting your Google account gives the app access to your calendar. If your calendar belongs to an employer or a school, ask them first, because they can block outside apps and may have rules about who sees your meetings.",
  snag: "If your week includes recurring meetings, keep Google Calendar handy. The four files we tried with repeating events all needed a different import route.",
  comparison: "Features",
  tradeoff:
    "**Google lets you ask guests questions when they book.** We couldn’t confirm that option or payment collection in Agent-Native Calendar. Google reserves reminders, payments and checks across several calendars for eligible paid plans. Working location and focus time need an eligible work or school Google Workspace account.",
  compatibility: {
    heading: "Can I bring in Outlook or iCloud calendars?",
    body: "**Keep Google Calendar on your phone if you combine schedules.** Its phone apps can show Outlook and iCloud calendars and let you add events there. The web version accepts only public links. Keep private calendars private. We couldn’t confirm support for calendars outside Google in Agent-Native Calendar.\n\nImporting a file is a separate question. Agent-Native Calendar accepted two files without recurring events. It rejected all four files we made with recurring events and directed us to import them in Google Calendar instead.",
    evidence: {
      label:
        "How Google Calendar’s phone apps work with Outlook and Apple calendars",
      href: "https://support.google.com/calendar/answer/13322290?co=GENIE.Platform%3DiOS&hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Calendar if you already use Google Calendar, like testing new tools and have a spare Google account to test with.** Start with events you wouldn’t mind losing or sharing with another company.\n\n**Stay with Google Calendar if you take bookings from clients, charge for appointments, rely on a phone app or mainly keep a family calendar.** Its free booking page is the safer place to start. Some paid plans add reminders, and some of those add payments.",
  feedback:
    "Builder.io makes Agent-Native Calendar and runs this site. We grade our own apps by the same rules as the others. Each app’s user feedback sources are listed with its reports.",
  original: "google-calendar",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "bookings",
      heading: "Do I need another app to let people book me?",
      body: "**Probably not, because Google Calendar already does it.** A free personal account can make one booking page: you set your hours, share the link and people choose a time. Agent-Native Calendar lists bookable hours for guests too, but we haven’t tested its booking page, so don’t send clients there first.\n\n**You’d pay Google for the extras.** Some paid plans check several calendars at once, so a dentist appointment on your personal one blocks a work call. They can also remind guests by email, and some take payment through Stripe.",
      images: [
        {
          label: "Google Calendar, on a paid plan",
          src: "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
          alt: "Google’s illustration of choosing which calendars block a booking in Google Calendar",
        },
      ],
      credit: [
        "Illustration by ",
        {
          text: "Google",
          href: "https://workspace.google.com/resources/appointment-scheduling/",
        },
        ". Agent-Native Calendar’s booking page isn’t pictured here.",
      ],
    },
    {
      kind: "images",
      id: "clashes",
      heading: "Will it show me when meetings clash?",
      body: "**A gap on your calendar tells you only half the story.** In our published example, the optional Conflict Preview mod names the meeting that overlaps and marks two later times that day. Your guests might still be busy. Google Calendar can compare the schedules they’ve shared with you. We haven’t tested the mod.",
      images: [
        {
          label: "Agent-Native Calendar with the Conflict Preview mod",
          src: "/store-preview/mods/calendar-conflict-preview-2.webp",
          width: 1440,
          height: 900,
          alt: "The Conflict Preview mod highlights 1 PM as the first option for moving Design Critique away from a budget meeting. The second option is 2 PM.",
        },
      ],
      credit: [
        "In our published picture, the Conflict Preview mod shows how the meeting would fit at 1 PM. No invitations have been sent. We haven’t tried the mod.",
      ],
    },
    {
      kind: "images",
      id: "focus-time",
      heading: "Can it protect time for my own work?",
      body: "**Finding an open hour and a half is easier than keeping it free.** The optional Focus Blocks mod is designed to suggest 90-minute gaps in your week. We haven’t tried it or confirmed whether Agent-Native Calendar can decline invitations for you. Google’s focus time can do that on eligible work and school accounts.",
      images: [
        {
          label: "Agent-Native Calendar with the Focus Blocks mod",
          src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
          alt: "A working week in Agent-Native Calendar with three suggested focus blocks listed along the bottom",
        },
      ],
      credit: ["Our own published picture, with invented events."],
    },
  ],
  questions: [
    [
      "Is Agent-Native Calendar free?",
      "**The app itself is.** Agent-Native has no paid plans. Its assistant needs an AI account, which may cost money. Anything you already pay Google for stays the same.",
      "Agent-Native’s legal pages",
      "https://www.agent-native.com/legal",
    ],
    [
      "Do I have to stop using Google Calendar?",
      "**No, and we’d keep it.** Agent-Native Calendar works with the events in your Google account. We haven’t confirmed that it has a phone app, so keep Google Calendar on your phone.",
      "Google Calendar on your phone",
      "https://support.google.com/calendar/answer/6110849?hl=en",
    ],
    [
      "What does Agent-Native Calendar see and keep?",
      "**Our privacy policy states that the Calendar app reads your calendar list, event details and free/busy times** (without specifying which version). Data isn’t sold, used for ads or used to train general AI models, though it can be shared with infrastructure providers and deleted data may stay in backups for a while. Don’t connect a Google account holding events you couldn’t share.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "How do I remove Agent-Native Calendar?",
      "**Take away its access in your Google Account, in the list of linked apps.** That stops it seeing anything new. It doesn’t delete what’s already stored, so write to us through our contact page and ask for that too.",
      "Contact us about Agent-Native",
      "https://www.agent-native.com/contact/",
    ],
    [
      "Can I let people book me without paying Google?",
      "**Yes, with one booking page.** A free personal Google account includes it. You’d pay for more pages, for checking more than one calendar and for reminders to the people who book.",
      "What Google’s free and paid booking pages include",
      "https://support.google.com/calendar/answer/16287038?hl=en",
    ],
    [
      "Which version does this review cover?",
      "**The newer one, which opens on the web or in the Agent-Native desktop app.** It’s separate from the open-source version.",
      "Agent-Native Calendar",
      "https://www.agent-native.com/apps/calendar/",
    ],
  ],
  method: [
    [
      "Our descriptions of Agent-Native Calendar come from its listing and published pictures, apart from one test of importing calendar files. We haven’t tried the mods.",
    ],
    [
      "Google Calendar is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.",
    ],
  ],
};
