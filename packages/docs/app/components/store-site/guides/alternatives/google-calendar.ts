import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendarAlternatives: AlternativesGuide = {
  slug: "google-calendar",
  lead: "Your calendar already knows where you need to be. The work is everything around it: sharing a booking link, finding a time for a group, protecting an afternoon. Agent-Native Calendar is made to sit on top of the Google Calendar you already have. **Is that worth opening a second calendar for?**",
  overview:
    "Try Agent-Native Calendar if you’re curious about its mods and can use a Google account with nothing important in it. Stay with Google Calendar if clients book you, you charge for appointments or you plan mostly from your phone.",
  original: {
    intro:
      "Google Calendar is the shared calendar many families and offices already use, free with any Google account.",
    slides: [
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
        source:
          "https://workspace.google.com/resources/appointment-scheduling/",
      },
      {
        src: "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
        alt: "Google’s illustration of choosing which calendars block a booking in Google Calendar",
        caption:
          "Choosing which calendars block a booking in Google Calendar, on a paid plan. This is Google’s own illustration.",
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
      link: [
        "Visit Google Calendar",
        "https://workspace.google.com/products/calendar/",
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
          a: "Yes, to look at. Google says a calendar has to be public before you can add its link, so think about what’s on it. Add the link on a computer. To change an event, go back to the calendar it came from.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/calendar/answer/37100",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    calendar: {
      intro:
        "Agent-Native Calendar is a free calendar made to work with your Google Calendar. We make Agent-Native Calendar. It’s an alpha, which means an early version.",
      slides: [
        {
          src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
          alt: "A working week in Agent-Native Calendar with three suggested focus blocks listed along the bottom",
          caption:
            "A week in Agent-Native Calendar. The Focus Blocks mod has found three free slots for uninterrupted work.",
        },
      ],
      review: {
        intro:
          "Agent-Native Calendar is made to work with the Google Calendar you already have. You can add events, drag them to a new time and share a booking link. There’s an older, open-source Calendar app too. This is the newer one. We used the web version with a test account, so we don’t know how it copes with a packed work calendar.",
        good: [
          "**Nothing has to move.** It works with the calendars in your Google account, so there’s nothing to export first.",
          "**Your family doesn’t have to change anything.** Sharing is set in Google Calendar, so a shared calendar stays shared.",
          "**The booking page hides times already taken on your main calendar.** You can also ask for a day’s notice, set an end date or make a link that works only once.",
        ],
        bad: [
          "**It can change your real events.** Try it on a spare calendar before you let it near your work week.",
          "**Tell guests if you cancel.** Guests can cancel on their booking page, but they can’t change the time there. If you delete the event, the time opens up again. The guest’s booking page just says the link no longer works. It doesn’t say you canceled.",
          "**We found no way to take payment.** Google also lets you add your own questions to a booking page. We couldn’t confirm whether Agent-Native Calendar does.",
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
};
