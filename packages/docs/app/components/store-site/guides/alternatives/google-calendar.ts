import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendarAlternatives: AlternativesGuide = {
  slug: "google-calendar",
  credits: [
    {
      text: "Google Calendar picture: This needs a paid plan.",
    },
    {
      text: "Thunderbird pictures: The studio and its mail are made up, and the events are made up.",
    },
    {
      text: "Agent-Native Calendar picture: Our published picture shows the Focus Blocks mod suggesting three free slots, with invented events. We haven’t tried the mod.",
    },
  ],
  lead: "Google Calendar already lets people book time with you. **Thunderbird** is a free calendar app that can show your Google events on your computer. We make **Agent-Native Calendar**, which works with those same calendars. **What do you gain by opening a second app, and when is Google Calendar enough?**",
  overview:
    "Thunderbird is a free desktop calendar that can show your Google events, with no new account. Agent-Native Calendar works with the same calendars and can be changed with mods. It’s an alpha, so try it with a Google account that has nothing important in it. There’s less reason to leave Google Calendar if clients book you, you charge for appointments or you plan mostly from your phone.",
  original: {
    intro:
      "People use Google Calendar to share schedules at home and at work, and there’s a free version.",
    slides: [
      {
        src: "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
        alt: "Google’s illustration of setting bookable hours in Google Calendar",
        source:
          "https://workspace.google.com/resources/appointment-scheduling/",
      },
      {
        src: "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
        alt: "Google’s illustration of choosing which calendars block a booking in Google Calendar",
        caption: "This needs a paid plan.",
        source:
          "https://workspace.google.com/resources/appointment-scheduling/",
      },
    ],
    review: {
      intro:
        "Google Calendar is a grid of colored blocks, one color for each calendar you keep. Click an empty hour, type a name and it’s booked. You can lay your family’s calendar over your own and see the clash before you agree to anything.",
      good: [
        "**A household can run on it.** Make a calendar, share it, and everyone sees the dentist and the school play. One person says it “works way better” than what they used before.",
        "**It gets your attention.** Reminders pop up on your phone and computer.",
        "**Other apps can build on it.** It has add-ons, and developers can connect their own apps. Agent-Native Calendar works that way, so you can try it and keep your calendar.",
      ],
      bad: [
        "**Strangers can put things on it.** Spam invitations turn up as events. Choose “Only if the sender is known” in settings to keep strangers’ invitations off your calendar.",
        "**Some tools aren’t in a free account.** Taking payment for bookings needs a paid Google plan that includes it. Focus time needs a work or school account that includes it.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Now we use a shared Google calendar, which works way better than prior solutions.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43647404",
        },
        {
          kind: "bad",
          text: "I have Outlook (at work) and Google Calendar (at home) and synchronising them through HTTP is completely unreliable.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43644178",
        },
      ],
      questions: [
        {
          q: "Can I take my events with me if I leave Google Calendar?",
          a: "Yes. On a computer, open settings and export your calendars as .ics files, which most calendar apps can import. You can’t do it from the phone app.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/calendar/answer/37111",
            ],
          ],
        },
        {
          q: "Can I see my Outlook or iCloud calendar in Google Calendar?",
          a: "On your phone, add your Outlook or Apple account in Google Calendar to see events and create new ones. On a computer, you can only view the calendar by adding a public link. Keep private calendars private by using the phone app.",
          sources: [
            [
              "Google Calendar on your phone",
              "https://support.google.com/calendar/answer/13322290?co=GENIE.Platform%3DiOS&hl=en",
            ],
            [
              "Adding a public calendar on a computer",
              "https://support.google.com/calendar/answer/37100",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    thunderbird: {
      intro:
        "Thunderbird is a free, open-source mail and calendar app for Windows, Mac and Linux. Its calendar can show and change your Google events.",
      slides: [
        {
          src: "/store-preview/guides/google-calendar/calendar-thunderbird.webp",
          alt: "A working week in Thunderbird’s calendar with events from three calendars in three colors",
          caption: "The events are made up.",
        },
        {
          src: "/store-preview/guides/google-calendar/mail-thunderbird.webp",
          alt: "Thunderbird with folders on the left, a list of orders in the middle and one order open on the right",
          caption: "The studio and its mail are made up.",
        },
      ],
      review: {
        intro:
          "Thunderbird’s calendar has day, week and month views and a tasks list beside it. This review covers that built-in calendar. Its makers’ separate Appointment service comes up only in the questions.",
        good: [
          "**Keep your Google events.** Thunderbird can show and change your Google events, so the events stay in Google Calendar.",
          "**No new account or server.** The desktop app is free and works on Windows, Mac and Linux with the accounts you already have.",
          "**Everyday views and tasks are there.** Day, week, multiweek and month views, a Find Events search, and a tasks list come built in.",
        ],
        bad: [
          "**No booking page in the app.** People cannot book you from Thunderbird itself. Its makers’ separate Appointment service makes a booking page, but it checks only one calendar and asks you to sign in with a Thunderbird account.",
          "**No payment, own questions or guest reminders.** We found no payment option in Appointment, it asks bookers only for name, email, time zone and language, and it emails guests when they book, not before the meeting.",
          "**Phone plans are thinner.** Thunderbird has an Android app, but its iPhone app is still being built. Keep Google Calendar on your phone for alerts.",
        ],
        questions: [
          {
            q: "Can I use Thunderbird on my phone?",
            a: "Thunderbird has an Android app, but its iPhone app is still being built. Keep Google Calendar on your phone for alerts and booking pages.",
            sources: [
              [
                "Thunderbird for Android",
                "https://github.com/thunderbird/thunderbird-android/blob/fb74f0127de26d34b8ce0ea5897ed500ec32c389/README.md",
              ],
            ],
          },
          {
            q: "Can people book time with me through Thunderbird?",
            a: "Not from the calendar app itself. The makers’ separate Appointment service makes a booking page that checks one connected calendar and asks you to sign in with a Thunderbird account. We found no payment option or way to ask your own questions in it.",
            sources: [
              [
                "Thunderbird Appointment",
                "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/README.md",
              ],
              [
                "Appointment booking models",
                "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/backend/src/appointment/database/models.py",
              ],
            ],
          },
          {
            q: "Will my family still see a shared calendar?",
            a: "Yes, if it stays in Google Calendar. Sharing is set there, and Thunderbird can show the same events on your computer.",
            sources: [
              [
                "Thunderbird calendar types",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/docs/calendars.md",
              ],
            ],
          },
        ],
      },
    },
    calendar: {
      intro:
        "Agent-Native Calendar is a free calendar made to work with your Google Calendar. It’s an alpha, which means an early version.",
      slides: [
        {
          src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
          alt: "A working week in Agent-Native Calendar with three suggested focus blocks listed along the bottom",
          caption:
            "Our published picture of Agent-Native Calendar shows the Focus Blocks mod suggesting three free slots, with invented events. We haven’t tried the mod.",
        },
      ],
      review: {
        intro:
          "We make Agent-Native Calendar. This page covers the newer web app. It’s separate from the open-source version.",
        good: [
          "**Keep your Google Calendar.** Our listing says Agent-Native Calendar syncs changes with it.",
          "**Your family doesn’t have to change anything.** Sharing is set in Google Calendar, so a shared calendar stays shared.",
          "**Guests can pick a time.** Our listing says they can choose from your bookable hours.",
        ],
        bad: [
          "**Check before taking paid bookings.** We couldn’t confirm whether Agent-Native Calendar lets you collect payments or ask guests your own questions.",
        ],
        questions: [
          {
            q: "Will my family still see our shared calendar?",
            a: "Yes. The events stay in Google Calendar, and that’s where the sharing is set. They don’t need to install anything or know you’ve changed apps.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/calendar/answer/37082",
              ],
            ],
          },
          {
            q: "Can I still get reminders on my phone?",
            a: "Yes. Keep the Google Calendar app installed, and check that notifications are on for the calendars you care about.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/calendar/answer/37242",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "thunderbird",
      name: "Thunderbird",
      icon: "thunderbird.png",
      href: "https://www.thunderbird.net/",
      action: "Visit Thunderbird",
    },
  ],
};
