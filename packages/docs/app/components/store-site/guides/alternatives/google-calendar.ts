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
    unique:
      "**One Google Calendar can hold a household or a whole team**, and nearly everyone you invite already knows how to answer.",
    good: "Google Calendar is easy to share and has its own apps for iPhone and Android. **Reminders and color coding keep people on track**, and it can add flights and bookings from your Gmail.",
    bad: "**People report events that move, vanish or repeat wrongly**, many of them in the iPhone and iPad app, and views that feel crowded. Some booking tools cost extra too, including checking more than one calendar for conflicts.",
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
  },
  apps: {
    calendar: {
      intro:
        "Agent-Native Calendar is a free calendar that works on top of Google Calendar, with booking links and an assistant built in. The assistant needs an AI account, which may cost money.",
      unique:
        "Agent-Native Calendar gives you **booking links that can check all your Google calendars**, which Google keeps for paid plans. Add the others yourself, because a new link starts with one.",
      good: "**An Agent-Native Calendar link that offers specific times can close after one booking**, and any link can stop on a date you pick. You can also ask the assistant in plain words for a time that suits several people, and it suggests some.",
      bad: "**Agent-Native Calendar doesn’t email people who book with you**, so they get no invitation or reminder. It can’t take payments or connect an Outlook or iCloud account, and it has no phone app of its own.",
      slides: [
        {
          src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
          alt: "A working week in Agent-Native Calendar with three suggested focus blocks listed along the bottom",
          caption:
            "A week in Agent-Native Calendar. The Focus Blocks mod has found three free slots for uninterrupted work.",
        },
      ],
    },
  },
};
