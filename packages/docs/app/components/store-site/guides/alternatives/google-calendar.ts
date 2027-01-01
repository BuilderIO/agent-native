import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendarAlternatives: AlternativesGuide = {
  slug: "google-calendar",
  credits: [
    { text: "Google Calendar picture: needs a paid plan." },
    { text: "Agent-Native Calendar picture: shown with our Focus Blocks mod." },
  ],
  heroNote:
    "The Agent-Native Calendar picture is shown with our optional Focus Blocks mod, not a built-in feature.",
  lead: "Editing your Google events from a desktop app is easy. What happens to your **booking page and payments**?",
  quickTake:
    "Use **Thunderbird** to edit Google events on your desktop.\nTry **Agent-Native Calendar** for mods. Use only a Google account with nothing important in it. Our guest submitted a booking and no event appeared.\nKeep **Google Calendar** for phone alerts and client bookings. Taking payments requires an eligible Workspace plan.",
  overview:
    "You can change desktop apps and keep your shared calendar in Google. Thunderbird lets you edit those events without a new account, but its booking service requires a separate sign-in.\n\nAgent-Native Calendar is still in alpha. Its optional Conflict Preview mod suggests other times when meetings overlap. Try it with a Google account that has nothing important in it.",
  original: {
    intro:
      "A free personal Google account lets you share your schedule and offer one booking page. That page checks just one calendar.",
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
        caption: "Needs a paid plan.",
        source:
          "https://workspace.google.com/resources/appointment-scheduling/",
      },
    ],
    review: {
      intro:
        "You can see your family calendar beside your work calendar and spot a conflict. For your **booking page** to check both calendars for you, you need an eligible paid plan.",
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
          emphasis: "works way better than prior solutions",
          text: "Now we use a shared Google calendar, which works way better than prior solutions.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43647404",
        },
        {
          kind: "bad",
          emphasis: "synchronising them through HTTP is completely unreliable",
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
        },
      ],
      review: {
        intro:
          "Thunderbird puts a task list beside your calendar. If you want clients to pick a time themselves, you’ll need a separate service such as Thunderbird Appointment.",
        good: [
          "**Keep your Google events.** Thunderbird can show and change your Google events, so the events stay in Google Calendar.",
          "**No new account or server.** The desktop app is free and works on Windows, Mac and Linux with the accounts you already have.",
          "**Everyday views and tasks are there.** Day, week, multiweek and month views, a Find Events search, and a tasks list come built in.",
        ],
        bad: [
          "**No booking page in the app.** People cannot book you from Thunderbird itself. Its makers’ separate Appointment service makes a booking page, but it checks only one calendar and asks you to sign in with a Thunderbird account.",
          "**No custom questions or payments.** Appointment asks only for a name, email, time zone and language. We found no payment option. Guests get emails when they book or a booking changes, but we found no reminder before the meeting.",
          "**Keep Google Calendar for phone alerts.** Thunderbird has an Android app. Its iPhone app is still in development.",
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
          src: "/store-preview/mods/calendar-conflict-preview-2.webp",
          alt: "The Conflict Preview mod highlights 1 PM as the first option for moving Design Critique away from a budget meeting. The second option is 2 PM.",
          caption: "Shown with our Conflict Preview mod.",
          width: 1440,
          height: 900,
        },
      ],
      review: {
        intro:
          "We make Agent-Native Calendar, and this covers its **newer web app, separate from the open-source version**.",
        good: [
          "**Keep your Google events.** They appeared in Agent-Native Calendar without moving anything. It’s meant to send your changes back to Google, but we haven’t verified that.",
          "**Your family doesn’t have to change anything.** Sharing is set in Google Calendar, so a shared calendar stays shared.",
          "**See when you’re free.** The booking page left out a time that was already taken.",
        ],
        bad: [
          "**Test your booking link** before you share it. On the hosted site, our guest got no confirmation or error after submitting the form. No event appeared, and the time stayed available.",
          "**No payments, task list or phone app.** Keep Google Calendar for those.",
          "**Use Google Calendar for recurring .ics imports.** Agent-Native Calendar rejected every file with repeating events we tried.",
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
