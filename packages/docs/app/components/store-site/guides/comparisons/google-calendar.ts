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
        values: ["partial", "unknown"],
        note: "Google Calendar includes this on some plans, such as Google One Premium and Workspace Business Standard. We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "payments",
        name: "Take payment for a booking",
        values: ["partial", "unknown"],
        note: "Google Calendar can take payments on some Workspace plans, such as Business Standard, but not on Google One. We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "guest-reminders",
        name: "Email reminders to people who book",
        values: ["partial", "unknown"],
        note: "Google Calendar sends these on some plans, such as Google One Premium and Workspace Business Standard. We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "unknown"],
        note: "Google Calendar has iPhone and Android apps. We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
        ],
      },
      {
        id: "google-events",
        name: "Your Google events",
        values: ["verified", "unknown"],
        note: "Our Store page says Agent-Native Calendar syncs with Google Calendar, but we haven’t connected an account yet.",
        sources: [
          "https://support.google.com/calendar/answer/2465776?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
      },
      {
        id: "other-calendars",
        name: "Outlook and iCloud calendars",
        values: ["partial", "unknown"],
        note: "Google Calendar’s phone apps can show these calendars and add events to them. On a computer, you can only add one from a link, and only if it’s public. We haven’t confirmed this in Agent-Native Calendar.",
        sources: ["https://support.google.com/calendar/answer/37100?hl=en", ""],
      },
      {
        id: "views",
        name: "Day, week and month views",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
        ],
      },
      {
        id: "booking",
        name: "Booking page",
        values: ["verified", "unknown"],
        note: "A free personal Google account gets one booking page, but Workspace Frontline and Essentials don’t include any. Our Store page says guests can pick from your bookable hours in Agent-Native Calendar. We haven’t tried it.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
      },
      {
        id: "questions",
        name: "Ask guests your own questions",
        values: ["verified", "unknown"],
        note: "In Google Calendar, you add questions to your booking page. Workspace Frontline and Essentials don’t include one. We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/10729749?hl=en",
          "",
        ],
      },
      {
        id: "find-time",
        name: "Find a time for several people",
        values: ["verified", "unknown"],
        note: "Our Store page says Agent-Native Calendar helps you find a time with colleagues. We haven’t tried it.",
        sources: [
          "https://support.google.com/calendar/answer/37161?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
      },
      {
        id: "location",
        name: "Working location",
        values: ["partial", "unknown"],
        note: "Google offers working location on some Workspace plans, such as Business Standard and Education. Free personal accounts don’t have it. We haven’t confirmed this in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/18616218?hl=en",
          "",
        ],
      },
      {
        id: "focus",
        name: "Focus time",
        values: ["partial", "mod"],
        note: "Google offers focus time on some work and school plans, such as Workspace Business Standard, where it can turn down meetings for you. In Agent-Native Calendar, the Focus Blocks mod suggests free slots. A published picture shows it, but we haven’t tried it.",
        sources: [
          "https://support.google.com/calendar/answer/11190973?hl=en",
          "https://www.agent-native.com/apps/?tab=mods&mod=calendar-focus-blocks",
        ],
        mod: "Focus Blocks",
      },
      {
        id: "time-zones",
        name: "Time zones",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Calendar.",
        sources: ["https://support.google.com/calendar/answer/37064?hl=en", ""],
      },
      {
        id: "tasks",
        name: "Tasks",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Calendar.",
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
      "**No.** Agent-Native Calendar is made to work with the events in your Google account, so there’s nothing to import. With your permission it can also add, move and delete them.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "Is Agent-Native Calendar a free Calendly alternative?",
      "**We can’t say yet.** Our Store page says guests can pick from your bookable hours, but we haven’t tried it. A free personal Google account already includes one booking page, so start there.",
      "What Google’s free and paid booking pages include",
      "https://support.google.com/calendar/answer/16287038?hl=en",
    ],
    [
      "Can I add an Outlook or iCloud calendar?",
      "**Yes, in Google Calendar’s phone apps.** Add your Outlook or Apple account there to see its events and create new ones. On a computer, you can only add a calendar from its link, and only if it’s public. Don’t make a private calendar public just for this. We haven’t confirmed what Agent-Native Calendar does.",
      "Use Outlook and Apple accounts in Google Calendar’s app",
      "https://support.google.com/calendar/answer/13322290?co=GENIE.Platform%3DiOS&hl=en",
    ],
    [
      "What does Agent-Native Calendar see?",
      "**Your list of calendars, your event details and when you’re free.** Our privacy policy says that information isn’t sold, used for ads or used to train general AI models. You can take the access away in your Google Account.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "How do I stop spam invitations in Google Calendar?",
      '**In Google Calendar’s settings, choose to add invitations "Only if the sender is known".** Invitations from anyone Google doesn’t count as known then stay in your email and off your calendar. The setting belongs to your Google account, so change it there even if you use another calendar app.',
      "Google Calendar’s invitation settings",
      "https://support.google.com/calendar/answer/13159188?hl=en",
    ],
  ],
  takeaway:
    "**Stay with Google Calendar if clients book you, you charge for appointments or you plan from your phone.** Try Agent-Native Calendar if its mods interest you and you have a Google account with nothing important in it.",
  method:
    "We compared Google Calendar’s help pages with Agent-Native Calendar’s public pages and pictures. We haven’t connected an account to Agent-Native Calendar, so anything we couldn’t confirm is marked unknown. Too much is unknown to grade its features yet. Our month view of Google Calendar is a public holiday calendar, opened without an account, so some buttons are missing. We make Agent-Native Calendar.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.",
};
