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
      "Agent-Native Calendar is another way to work with the Google Calendar you already use. We make it. It’s a newer version, separate from the open-source one. **Everyday planning works: adding events, dragging them to a new time, and switching between day, week and month.** Its booking page is more basic than Google’s. We used the web version for one evening with a test account, so keep Google Calendar as your main calendar for now.",
    good: [
      "**There’s nothing to import.** It works with the Google Calendar you already have.",
      "**The booking page hides times already taken on your main calendar.** People can open your link without signing in. If you keep other calendars, check which ones the link uses before you share it. You can ask for a day’s notice, set an end date or make a link that works only once.",
      "**The assistant can look for a free half hour.** Pick one and it opens an event for you to check before you save it. It needs an AI account, which may cost money.",
      "**Google’s app still works beside it.** Keep it on your phone, with notifications on, for your alerts.",
    ],
    bad: [
      "**It can change your real events.** It can create, move and delete them. Start with a spare calendar, not the one your team relies on.",
      "**Tell guests to keep their booking page open or save its link.** That’s where they cancel, and we got no email with it. They can’t change the time there. Deleting the event yourself doesn’t cancel the booking either.",
      "**It’s too basic for most work bookings.** The booking page asks guests only for a name and email. We found no way to add your own questions or take payment. If you take bookings for work, keep the tool you have.",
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
    "**Both apps have a booking page, but Google’s can do more.** Google lets you ask guests your own questions. We found no way to do that, take payment or keep tasks in Agent-Native Calendar. A question mark for Agent-Native Calendar means we haven’t confirmed it. Google’s answers come from its help pages. **Google Calendar’s limits are mostly about price.** A free personal account gets one booking page. Checking several calendars before someone books and reminding guests by email need an eligible paid plan, and only some plans take payment. Working location and focus time need an eligible Google Workspace account, such as one from work or school.",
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
    "Builder.io makes Agent-Native Calendar and runs this site. We’ve used the web version for one evening. Too many features in the table are still unknown, so its features aren’t graded yet. The one mod in the table is there because a published picture shows it, though we haven’t tried it. Agent-Native Calendar doesn’t have a user feedback grade. Neither app’s development is graded. Agent-Native Calendar gets an overall score only once every grade is in. What we say about Google Calendar’s features comes from Google’s help pages, and its user feedback comes from public posts on Hacker News and Bluesky.",
  original: "google-calendar",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "bookings",
      heading: "Do I need another app to let people book me?",
      body: "Maybe not. A free personal Google account can make one booking page: you set your hours, share the link and people choose a time. **Some paid plans add the extras.** With those plans, you can check several calendars at once, so a dentist appointment on your personal one blocks a work call. They can also remind guests by email, and some take payment through Stripe. Agent-Native Calendar has a booking page too. It leaves out times already taken on your main calendar, and the booking appears there. It asks guests only for a name and email, and we found no way to take payment. Guests can cancel on their booking page. Tell them to keep it open or save its link, because we got no email with it. If you delete the event yourself, the booking isn’t canceled. Don’t send its links to clients.",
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
      body: "There’s a mod for that, called Conflict Preview. **In our picture, it names the meeting you’d overlap and marks two later times on the same day.** We haven’t tried the mod. Look at the small print, though. It says it checked only the local calendar, so the two guests might be busy at both of the times it suggests. Google Calendar can compare guests’ schedules when you add them to an event, as long as they share theirs with you.",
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
      body: "There’s a mod to help you find it, called Focus Blocks. In our picture, it suggests three 90-minute gaps in the week. We haven’t tried the mod. **Holding on to that time is harder.** Google’s own focus time can turn down meetings for you, but only on eligible work and school accounts. Agent-Native Calendar has a focus time event too, but we haven’t confirmed whether it can turn down meetings for you.",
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
      "**The newer one, which opens on the web or in the Agent-Native desktop app.** It’s separate from the open-source version. We used it on the web.",
      "Agent-Native Calendar",
      "https://www.agent-native.com/apps/calendar/",
    ],
  ],
  method: [
    [
      "We used the web version of Agent-Native Calendar on December 22, 2026, in one browser with one test account. We made the test booking ourselves. We haven’t tried the mods.",
    ],
    [
      "Compatibility isn’t graded, because we haven’t tried opening calendar files in Agent-Native Calendar.",
    ],
    [
      "Our picture of a month in Google Calendar is a public holiday calendar, opened without an account, so some buttons are missing.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.",
    ],
    [
      "Google Calendar is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
};
