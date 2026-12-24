import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendar: GuideData = {
  slug: "google-calendar",
  grid: {
    apps: ["Google Calendar", "Agent-Native Calendar"],
    rows: [
      {
        id: "views",
        name: "Day, week and month views",
        values: ["verified", "unknown"],
        note: "Google Calendar offers all three views.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
        ],
      },
      {
        id: "create-events",
        name: "Create events and invite guests",
        values: ["verified", "unknown", "verified"],
        note: "Google Calendar lets you add anyone with an email address as a guest, and the guest should receive a new invitation email. We haven’t confirmed this in Agent-Native Calendar. Thunderbird lets you add guests to an event and offers to email them.",
        sources: [
          "https://support.google.com/calendar/answer/37161?hl=en",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-itip.ftl",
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
        id: "google-events",
        name: "Your Google events",
        values: ["verified", "verified"],
        note: "Our listing says Agent-Native Calendar can sync changes with Google Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/2465776?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
      },
      {
        id: "find-time",
        name: "Find a time for several people",
        values: ["verified", "unknown"],
        note: "Google Calendar can compare schedules that guests share with you.",
        sources: ["https://support.google.com/calendar/answer/37161?hl=en", ""],
      },
      {
        id: "booking",
        name: "Booking page",
        values: ["verified", "verified"],
        note: "A free personal Google account gets one booking page, but Workspace Frontline and Essentials don’t include any. Our listing says guests can choose from your bookable hours in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
      },
      {
        id: "time-zones",
        name: "Time zones",
        values: ["verified", "unknown"],
        note: "Google Calendar shows events in your local time zone.",
        sources: ["https://support.google.com/calendar/answer/37064?hl=en", ""],
      },
      {
        id: "tasks",
        name: "Tasks",
        values: ["verified", "unknown"],
        note: "Google Calendar lets you keep tasks alongside events.",
        sources: [
          "https://support.google.com/calendar/answer/9901136?hl=en",
          "",
        ],
      },
      {
        id: "search-events",
        name: "Search your events",
        values: ["verified", "unknown", "verified"],
        note: "Google Calendar search finds past and future events by your search terms. We haven’t confirmed this in Agent-Native Calendar. Thunderbird’s Find Events pane searches your calendars.",
        sources: [
          "https://support.google.com/calendar/answer/37176?hl=en",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-widgets.ftl",
        ],
      },
      {
        id: "conflicts",
        name: "Check several calendars before a booking",
        values: ["partial", "unknown"],
        note: "Google Calendar includes this on some plans, such as Google One Premium and Workspace Business Standard.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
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
        note: "Google offers focus time on some work and school plans, such as Workspace Business Standard, where it can turn down meetings for you. Our published picture shows the Focus Blocks mod suggesting free slots in Agent-Native Calendar. We haven’t tried the mod.",
        sources: [
          "https://support.google.com/calendar/answer/11190973?hl=en",
          "https://www.agent-native.com/apps/?tab=mods&mod=calendar-focus-blocks",
        ],
        mod: "Focus Blocks",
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
        id: "questions",
        name: "Ask guests your own questions",
        values: ["verified", "unknown"],
        note: "In Google Calendar, you add questions to your booking page. Workspace Frontline and Essentials don’t include one.",
        sources: [
          "https://support.google.com/calendar/answer/10729749?hl=en",
          "",
        ],
      },
      {
        id: "payments",
        name: "Take payment for a booking",
        values: ["partial", "unknown"],
        note: "Google Calendar can take payments on some Workspace plans, such as Business Standard, but not on Google One.",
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
    ],
  },
  feedback: [
    {
      name: "Google Calendar",
      love: "**Sharing a calendar.** One person says a shared Google Calendar “works way better” than what they used before.",
      miss: "**Staying in step with Outlook.** One person who uses Outlook at work and Google Calendar at home says syncing the two over HTTP is “completely unreliable”.",
      quotes: [
        {
          text: "Now we use a shared Google calendar, which works way better than prior solutions.",
          source: "Hacker News, April 2025",
          href: "https://news.ycombinator.com/item?id=43647404",
        },
        {
          text: "I have Outlook (at work) and Google Calendar (at home) and synchronising them through HTTP is completely unreliable.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43644178",
        },
      ],
    },
  ],
  questions: [
    [
      "Will my Google Calendar events move?",
      "You can keep your Google Calendar. Our listing says Agent-Native Calendar syncs changes with it.",
      "Agent-Native Calendar in Apps & Mods",
      "https://www.agent-native.com/apps/store/calendar/",
    ],
    [
      "Is Agent-Native Calendar a free Calendly alternative?",
      "Our listing says guests can choose from your bookable hours. A free personal Google account already includes one booking page, so start there.",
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
    "Google Calendar’s answers come from Google’s help pages. This page covers the newer Agent-Native Calendar web app. The Focus Blocks mod comes from our published picture. Anything we couldn’t confirm is marked unknown, and too much is unknown to grade its features yet. Agent-Native Calendar couldn’t import four calendar files with repeating events that we made for a test. The app told us to import them in Google Calendar instead. It did import the two files without repeating events that we tried. We make Agent-Native Calendar.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.\n\nGoogle Calendar is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
