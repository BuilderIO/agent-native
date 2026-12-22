import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendar: GuideData = {
  slug: "google-calendar",
  grid: {
    apps: ["Google Calendar", "Agent-Native Calendar"],
    rows: [
      {
        id: "conflicts",
        name: "Check several calendars before a booking",
        values: ["partial", "verified"],
        note: "Google Calendar needs an eligible paid plan for this. In Agent-Native Calendar, add your other Google calendars before you share the link. Outlook and iCloud calendars added by link don’t block bookings. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "payments",
        name: "Take payment for a booking",
        values: ["partial", "missing"],
        note: "Google Calendar can take payments through Stripe on eligible Google Workspace plans, but not on Google One. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "guest-reminders",
        name: "Email reminders to people who book",
        values: ["partial", "missing"],
        note: "Google Calendar sends reminders on an eligible paid plan, and can also email a confirmation. Agent-Native Calendar shows guests a confirmation on screen and sends no invitation or reminder email. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "partial"],
        note: "Google Calendar has iPhone and Android apps. Agent-Native Calendar has no phone app of its own, but it opens in a phone’s browser. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
        ],
      },
      {
        id: "google-events",
        name: "Your Google events",
        values: ["verified", "verified"],
        note: "Agent-Native Calendar shows the same events, and a change in one appears in the other. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/2465776?hl=en",
          "",
        ],
      },
      {
        id: "other-calendars",
        name: "Outlook and iCloud calendars",
        values: ["partial", "partial"],
        note: "Both apps can show one of these from a link. You can’t edit its events in either. We checked Agent-Native Calendar in its code, not by using it.",
        sources: ["https://support.google.com/calendar/answer/37100?hl=en", ""],
      },
      {
        id: "views",
        name: "Day, week and month views",
        values: ["verified", "verified"],
        note: "We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
        ],
      },
      {
        id: "booking",
        name: "Booking page",
        values: ["verified", "verified"],
        note: "A free Google account gets one Google Calendar booking page. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "questions",
        name: "Ask guests your own questions",
        values: ["verified", "verified"],
        note: "We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/10729749?hl=en",
          "",
        ],
      },
      {
        id: "find-time",
        name: "Find a time for several people",
        values: ["verified", "verified"],
        note: "In Agent-Native Calendar you can also ask the assistant in plain words, with an AI account. We checked Agent-Native Calendar in its code, not by using it.",
        sources: ["https://support.google.com/calendar/answer/37161?hl=en", ""],
      },
      {
        id: "location",
        name: "Working location",
        values: ["partial", "partial"],
        note: "Google offers working location on eligible accounts, usually from work or school. The same limit applies in Agent-Native Calendar. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/18616218?hl=en",
          "",
        ],
      },
      {
        id: "focus",
        name: "Focus time",
        values: ["partial", "partial"],
        note: "Google offers focus time on eligible work and school accounts, and the same limit applies in Agent-Native Calendar. The Focus Blocks mod can still point out free slots. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/11190973?hl=en",
          "",
        ],
      },
      {
        id: "time-zones",
        name: "Time zones",
        values: ["verified", "verified"],
        note: "We checked Agent-Native Calendar in its code, not by using it.",
        sources: ["https://support.google.com/calendar/answer/37064?hl=en", ""],
      },
      {
        id: "tasks",
        name: "Tasks",
        values: ["verified", "verified"],
        note: "Agent-Native Calendar has its own task list. We found no connection to Google Tasks. We checked Agent-Native Calendar in its code, not by using it.",
        sources: [
          "https://support.google.com/calendar/answer/9901136?hl=en",
          "",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Google Calendar",
      href: "https://news.ycombinator.com/item?id=43647404",
      love: "**Everyday scheduling that just works.** People like sharing Google Calendar with family and coworkers, its reminders and its color coding.",
      miss: "**Events they can trust.** People report Google Calendar events that move or disappear, options that were taken away and views that are hard to read.",
      quotes: [
        {
          text: "Now we use a shared Google calendar, which works way better than prior solutions.",
          source: "Hacker News, April 2025",
          href: "https://news.ycombinator.com/item?id=43647404",
        },
        {
          text: "it has suddenly deleted all my evening events. I rely on this app: it is my only diary, so it is a disaster.",
          source: "Apple App Store (iPhone and iPad), November 2026",
          href: "https://apps.apple.com/gb/app/id909319292?see-all=reviews",
        },
        {
          text: "Google Calendar is better because it reminds you - the Microsoft one at work either forgets or does it so quietly that I don't notice.",
          source: "Bluesky, June 2026",
          href: "https://bsky.app/profile/advanced-ict.info/post/3mnwduhns3k2w",
        },
      ],
    },
  ],
  questions: [
    [
      "Will my Google Calendar events move?",
      "**No.** They stay in Google Calendar and appear in both apps. There’s nothing to import. If you stop using Agent-Native Calendar, replace any booking links you’ve shared and move anything you kept in its local calendar.",
      "Try Agent-Native Calendar",
      "https://calendar.agent-native.com",
    ],
    [
      "Does Agent-Native Calendar work without Google?",
      "**Only for a calendar of your own.** You can keep a local calendar in Agent-Native Calendar. Inviting people from your own account and checking when they’re free needs Google.",
      "Try Agent-Native Calendar",
      "https://calendar.agent-native.com",
    ],
    [
      "Is Agent-Native Calendar a free Calendly alternative?",
      "**For simple booking links, yes.** Guests answer your own questions, any Agent-Native Calendar link can expire, and one that offers specific times can close after a single booking. It doesn’t take payments or email your guests, so send your own invitation if they need one.",
      "What Google Calendar’s booking pages include",
      "https://support.google.com/calendar/answer/10729749?hl=en",
    ],
    [
      "Can I keep my old booking page when I switch?",
      "**Yes, but they’re separate.** Set up the Agent-Native Calendar link, book yourself a test slot, then swap it into your email signature. Turn off the Google Calendar page when nobody uses it.",
      "Manage a Google Calendar booking page",
      "https://support.google.com/calendar/answer/10729749?hl=en",
    ],
    [
      "How do I stop spam invitations in Google Calendar?",
      "**Change who can add invitations in Google Calendar’s settings.** Agent-Native Calendar won’t stop them, because they arrive in your Google account.",
      "Google Calendar’s invitation settings",
      "https://support.google.com/calendar/answer/13159188?hl=en",
    ],
  ],
};
