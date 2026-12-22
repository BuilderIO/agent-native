import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendarAlternatives: AlternativesGuide = {
  slug: "google-calendar",
  lead: "Your calendar already knows where you need to be. The work is everything around it: sharing a booking link, finding a time for a group, protecting an afternoon. Agent-Native Calendar helps with those jobs and leaves your events in Google Calendar. **Is that worth opening a second calendar for?**",
  overview:
    "Try Agent-Native Calendar if you share booking links with clients or colleagues and want more control over them for free. Stay with Google Calendar if you charge for appointments or plan mostly from your phone. You can also use both, because they show the same events.",
  original: {
    intro:
      "Google Calendar is the shared calendar many families and offices already use, free with any Google account.",
    slides: [
      {
        src: "/store-preview/guides/google-calendar-alternatives/month-google-calendar.webp",
        alt: "Google Calendar showing a month of public holidays with details for Thanksgiving Day open",
        caption:
          "A month in Google Calendar. This is a public holiday calendar, opened without an account, so some buttons are missing.",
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
        "**A household can run on it.** Make a calendar, share it, and everyone sees the dentist and the school play. One person says it “works way better” than anything their family tried before.",
        "**It gets your attention.** Reminders pop up on your phone and computer. One person prefers it to the Microsoft calendar at work for that reason.",
        "**Other apps can build on it.** It has add-ons, and developers can connect their own apps. Agent-Native Calendar works that way, so you can try it and keep your calendar.",
      ],
      bad: [
        "**Strangers can put things on it.** Spam invitations turn up as events. Choose “Only if the sender is known” in settings to keep strangers’ invitations off your calendar.",
        "**Some simple repeats aren’t there.** One person can’t set a payday reminder for the last working day of each month.",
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
          text: '…I can\'t set my payday reminder on it to "last working day of each month"',
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/behemous.bsky.social/post/3lo465orjuc2v",
        },
        {
          kind: "good",
          text: "Google Calendar is better because it reminds you - the Microsoft one at work either forgets or does it so quietly that I don't notice.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/advanced-ict.info/post/3mnwduhns3k2w",
        },
        {
          kind: "bad",
          text: "Our family shared calendar just disappeared overnight. It’s not even listed on the list of calendars anymore.",
          source: "App Store (iPhone and iPad), 2026",
          url: "https://apps.apple.com/us/app/id909319292?see-all=reviews",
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
        "Agent-Native Calendar is a free calendar that works on top of Google Calendar, with booking links and an assistant built in. The assistant needs an AI account, which may cost money.",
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
          "Agent-Native Calendar is a different window onto your Google Calendar. The week looks familiar, with your bookable hours and an assistant alongside. Ask it to find an hour with a colleague, and it’s designed to suggest times and open a draft for you to check. The assistant needs an AI account. We’ve studied how it works but haven’t run it on a live calendar yet.",
        good: [
          "**You can run your bookings from it for free.** Add questions, ask for a day’s notice, or make a link that works once and then expires.",
          "**You can hide the details and still block the time.** Copy a doctor’s appointment to your work calendar, one event at a time, and your colleagues see only “busy.”",
          "**Nothing has to move.** Events stay in Google Calendar, and a change in either one shows up in the other. If you stop using it, your Google events stay put. Replace any booking links you’ve shared, because those are kept on Agent-Native’s servers.",
        ],
        bad: [
          "**You can’t charge for a booking.** If clients pay when they book, use a paid Google plan that includes it, or a booking service.",
          "**A new booking link may miss a clash.** It only checks the calendar it books into until you add the others. Do that before you send the link to anyone.",
          "**You’d be early.** There’s no phone app, and we found no public reviews. Keep Google Calendar open beside it for the first week.",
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
            a: "Yes, by keeping the Google Calendar app installed. Agent-Native Calendar has no phone app of its own, but the events are the same ones, so Google’s alerts keep working.",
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
