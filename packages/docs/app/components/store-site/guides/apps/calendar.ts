import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const calendar: AppGuide = {
  id: "calendar",
  name: "Agent-Native Calendar",
  path: "/apps/reviews/calendar/",
  title:
    "Agent-Native Calendar review 2027: Is it worth adding to Google Calendar?",
  description:
    "Agent-Native Calendar is a free app that works with your Google Calendar. See who it suits, what it can see and keep, and when Google Calendar already does the job.",
  edition: "Reviewed December 2026 · Alpha · Web version",
  choice: "A free calendar app that works with the Google Calendar you have",
  reason:
    "Agent-Native Calendar suits Google Calendar users who like trying new tools early. **You can try it without moving to a new calendar.** If other people depend on your bookings, stay with Google Calendar for now.",
  verdict: {
    intro:
      "Agent-Native Calendar is a free alpha app that sits on top of your existing Google Calendar, on the web or inside Agent-Native Desktop, so you can try mods without migrating your schedule. **We haven’t confirmed that it has a phone app, takes payments for bookings or shows calendars from outside Google.** We make Agent-Native Calendar; this page covers the newer web app, which is separate from the open-source version.",
    good: [
      "**Keep your Google Calendar.** Our listing says Agent-Native Calendar syncs changes with it.",
      "**Guests can pick a time.** Our listing says they can choose from your bookable hours.",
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
  body: "A lot like Google Calendar: colored blocks on a weekly grid. **If you’ve used a week view before, the layout should look familiar.** The suggested times along the bottom come from Focus Blocks, one of the mods you can add.",
  result:
    "Connecting your Google account gives the app access to your calendar. If your calendar belongs to an employer or a school, ask them first, because they can block outside apps and may have rules about who sees your meetings.",
  snag: "Agent-Native Calendar is still an alpha, and we haven’t confirmed that it has a phone app. Keep Google Calendar on your phone for alerts.",
  comparison: "Features",
  tradeoff:
    "Google lets you ask guests your own questions. We couldn’t confirm whether Agent-Native Calendar does. A question mark for Agent-Native Calendar means we haven’t confirmed it. Google’s answers come from its help pages. **Google Calendar’s limits are mostly about price.** A free personal account gets one booking page. Checking several calendars before someone books and reminding guests by email need an eligible paid plan, and only some plans take payment. Working location and focus time need an eligible Google Workspace account, such as one from work or school.",
  compatibility: {
    heading: "Can I bring in Outlook or iCloud calendars?",
    body: "In Google Calendar, it depends on the device. **Its phone apps can show your Outlook and iCloud calendars, and you can add events to them there.** On a computer, it can add one only from a public link, so don’t make a private calendar public just to see it there. We haven’t confirmed what Agent-Native Calendar does with outside calendars. If your work runs on Outlook or your family is on iCloud, don’t switch to it in the hope of bringing everything together. In our test, Agent-Native Calendar imported the two calendar files without repeating events that we tried. It couldn’t import four files with repeating events that we made, and told us to import them in Google Calendar instead.",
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
      body: "Maybe not. A free personal Google account can make one booking page: you set your hours, share the link and people choose a time. **Some paid plans add the extras.** With those plans, you can check several calendars at once, so a dentist appointment on your personal one blocks a work call. They can also remind guests by email, and some take payment through Stripe. Our listing says Agent-Native Calendar lets guests choose from your bookable hours.",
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
      body: "There’s a mod for that, called Conflict Preview. **In our picture, it names the meeting you’d overlap and marks two later times on the same day.** Look at the small print, though. It says it checked only the local calendar, so the two guests might be busy at both of the times it suggests. Google Calendar can compare guests’ schedules when you add them to an event, as long as they share theirs with you.",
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
      body: "There’s a mod to help you find it, called Focus Blocks. In our picture, it suggests three 90-minute gaps in the week. We haven’t tried the mod. **Holding on to that time is harder.** Google’s own focus time can turn down meetings for you, but only on eligible work and school accounts. We haven’t confirmed whether Agent-Native Calendar can turn down meetings for you.",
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
      "**Our privacy policy says our Calendar app reads your list of calendars, your event details and when you’re free.** It doesn’t say which version it means. It says that information isn’t sold, used for ads or used to train general AI models. It also says Google data can be shared with companies that help run the service, and that deleted information may stay in backups for a while. Don’t connect a Google account that holds events you couldn’t share.",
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
