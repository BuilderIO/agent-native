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
  edition: "Reviewed December 2026 · Alpha · Not yet tried",
  choice: "A free calendar app that works with the Google Calendar you have",
  reason:
    "Agent-Native Calendar suits Google Calendar users who like trying new tools early. **You can try it without moving to a new calendar.** If other people depend on your bookings, stay with Google Calendar for now.",
  verdict: {
    intro:
      "Agent-Native Calendar is another way to work with the Google Calendar you already use. We make it. It’s a newer version, separate from the open-source one. Agent-Native’s privacy policy says its Calendar app can list your calendars, read your events, check when you’re free, and create, move or delete events on calendars you can edit, but not which version it means. **We’ve only read about it and haven’t used it, so we can’t recommend it over Google Calendar yet.**",
    good: [
      "**Your events stay in Google Calendar.** Our Store page says it syncs with the Google Calendar you have, so there should be nothing to import.",
      "**Google’s app still works beside it.** Keep it on your phone, with notifications on, for your alerts.",
    ],
    bad: [
      "**It may change your real events.** Our privacy policy describes permission to create, move and delete them. Start with a spare calendar, not the one your team relies on.",
      "**It’s too early for work bookings.** Booking links, invitations and reminders are all unconfirmed. If you take bookings for work, keep the tool you have.",
    ],
  },
  window: {
    src: "/store-preview/guides/calendar/week-agent-native-calendar.webp",
    width: 1860,
    height: 1151,
    alt: "A working week in Agent-Native Calendar, with a design review selected and its details, including a Generate prep brief button, in a panel on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
      alt: "A working week in Agent-Native Calendar with three suggested focus blocks listed along the bottom",
      caption:
        "Agent-Native Calendar with the Focus Blocks mod, which suggests free stretches for your own work.",
    },
    {
      src: "/store-preview/guides/google-calendar-alternatives/month-google-calendar.webp",
      alt: "Google Calendar showing a month of public holidays with details for Thanksgiving Day open",
      caption: "A month in Google Calendar, showing public holidays.",
    },
    {
      src: "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
      alt: "Google’s illustration of setting bookable hours in Google Calendar",
      caption:
        "Setting bookable hours in Google Calendar. This is Google’s own illustration.",
      source: "https://workspace.google.com/resources/appointment-scheduling/",
    },
  ],
  originalLead:
    "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
  headline: "What does Agent-Native Calendar look like?",
  body: "A lot like Google Calendar: colored blocks on a weekly grid, with details in a panel beside it. **If you’ve used a week view before, the layout should look familiar.** The button for a prep brief, at the bottom right, comes from Pre-Meeting Briefs, one of the mods you can add.",
  result:
    "Connecting your Google account gives the app access to your calendar. **If your calendar belongs to an employer or a school, ask them first**, because they can block outside apps and may have rules about who sees your meetings.",
  snag: "Agent-Native Calendar is still an alpha, and we haven’t confirmed that it has a phone app. **Keep Google Calendar on your phone for alerts.**",
  comparison: "Features",
  tradeoff:
    "The Agent-Native Calendar column is mostly blank because nobody has tried those features for this review yet. Google’s answers come from its help pages. **Google Calendar’s limits are mostly about price.** A free personal account gets one booking page. Checking several calendars before someone books and reminding guests by email need an eligible paid plan, and only some plans take payment. Working location and focus time need an eligible Google Workspace account, such as one from work or school.",
  compatibility: {
    heading: "Can I bring in Outlook or iCloud calendars?",
    body: "In Google Calendar, it depends on the device. **Its phone apps can show your Outlook and iCloud calendars, and you can add events to them there.** On a computer, it can add one only from a public link, so don’t make a private calendar public just to see it there. We haven’t confirmed what Agent-Native Calendar does with outside calendars. If your work runs on Outlook or your family is on iCloud, don’t switch to it in the hope of bringing everything together.",
    evidence: {
      label:
        "How Google Calendar’s phone apps work with Outlook and Apple calendars",
      href: "https://support.google.com/calendar/answer/13322290?co=GENIE.Platform%3DiOS&hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Calendar if you already use Google Calendar, like testing new tools and have a spare Google account to test with.** Start with events you wouldn’t mind losing or sharing with another company.\n\n**Stay with Google Calendar if you take bookings from clients, charge for appointments, rely on a phone app or mainly keep a family calendar.** Its free booking page is the safer place to start. Some paid plans add reminders, and some of those add payments.",
  feedback:
    "Builder.io makes Agent-Native Calendar and runs this site. Nobody has used the app for this review yet. Its built-in features don’t count until someone sees them working, so its features aren’t graded. The one mod in the table is there because a published picture shows it, though we haven’t tried it. Agent-Native Calendar doesn’t have a user feedback grade. Neither app’s development is graded. Agent-Native Calendar gets an overall score only once every grade is in. What we say about Google Calendar’s features comes from Google’s help pages, and its user feedback comes from public posts on Hacker News and Bluesky.",
  original: "google-calendar",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "bookings",
      heading: "Do I need another app to let people book me?",
      body: "Maybe not. A free personal Google account can make one booking page: you set your hours, share the link and people choose a time. **Some paid plans add the extras.** With those plans, you can check several calendars at once, so a dentist appointment on your personal one blocks a work call. They can also remind guests by email, and some take payment through Stripe. Our Store page says Agent-Native Calendar lets guests pick from your bookable hours, too. We haven’t made a test booking or checked what either of you is told afterwards, so don’t send its links to clients yet.",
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
        ". We don’t have a picture of a booking page in Agent-Native Calendar.",
      ],
    },
    {
      kind: "images",
      id: "clashes",
      heading: "Will it show me when meetings clash?",
      body: "There’s a mod for that, called Conflict Preview. **It names the meeting you’d overlap and marks other times on the same day.** Look at the small print in this example, though. It says it checked only the local calendar, so the two guests might be busy at both of the times it suggests. Google Calendar can compare guests’ schedules when you add them to an event, as long as they share theirs with you.",
      images: [
        {
          label: "Agent-Native Calendar with the Conflict Preview mod",
          src: "/store-preview/guides/calendar/conflict-preview-agent-native-calendar.webp",
          alt: "Agent-Native Calendar with a design critique that overlaps a budget meeting, and two later times marked on the same day",
        },
      ],
      credit: [
        "Our own published picture, with invented events. Email addresses are removed.",
      ],
    },
    {
      kind: "images",
      id: "focus-time",
      heading: "Can it protect time for my own work?",
      body: "It can help you find the time. The Focus Blocks mod lists gaps in your week, like the three 90-minute ones here. **Holding on to that time is harder.** Google’s own focus time can turn down meetings for you, but only on eligible work and school accounts. We haven’t confirmed whether Agent-Native Calendar can turn down meetings for you.",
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
      "**Yes.** Agent-Native has no paid plans. It works on top of a Google account, so anything you already pay Google for stays the same.",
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
      "**Take away its access in your Google Account, in the list of linked apps.** That stops it seeing anything new. It doesn’t delete what’s already stored, so email support@builder.io and ask for that too.",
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
      "**The newer one, which opens in the Agent-Native desktop app.** It’s separate from the open-source version.",
      "Agent-Native Calendar",
      "https://www.agent-native.com/apps/calendar/",
    ],
  ],
  method: [
    [
      "Compatibility isn’t graded, because we haven’t tried opening calendar files in Agent-Native Calendar.",
    ],
    [
      "Our picture of a month in Google Calendar is a public holiday calendar, opened without an account, so some buttons are missing.",
    ],
  ],
};
