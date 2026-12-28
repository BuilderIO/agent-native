import {
  calendarPairTrial,
  calendarTrial,
  googleCalendarTrial,
} from "../calendar-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendar: GuideData = {
  trial: calendarPairTrial,
  additionalTrials: [googleCalendarTrial, calendarTrial],
  slug: "google-calendar",
  grid: {
    apps: ["Google Calendar", "Agent-Native Calendar", "Thunderbird"],
    rows: [
      {
        id: "views",
        name: "Day, week and month views",
        values: ["verified", "verified", "verified"],
        note: "Google Calendar offers all three views. Agent-Native Calendar has day, week and month views. Thunderbird offers day, week, multiweek and month views.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/README.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-widgets.ftl#L85",
        ],
      },
      {
        id: "create-events",
        name: "Create events and invite guests",
        values: ["verified", "verified", "verified"],
        note: "Google Calendar lets you add anyone with an email address as a guest, and the guest should receive a new invitation email. Agent-Native Calendar lets you invite guests by email address too. Thunderbird lets you add guests to an event and offers to email them.",
        sources: [
          "https://support.google.com/calendar/answer/37161?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/actions/create-event.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-itip.ftl",
        ],
      },
      {
        id: "other-calendars",
        name: "Outlook and iCloud calendars",
        values: ["partial", "partial", "partial"],
        note: "Google Calendar’s phone apps can show these calendars and add events to them. On a computer, you can only add one from a link, and only if it’s public. Agent-Native Calendar adds other calendars from a shareable link, including iCloud and Outlook links. Thunderbird can add calendars that use CalDAV, a common calendar standard, and calendars shared by link.",
        sources: [
          "https://support.google.com/calendar/answer/37100?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/app/components/layout/Sidebar.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/docs/calendars.md",
        ],
      },
      {
        id: "google-events",
        name: "Your Google events",
        values: ["verified", "verified", "verified"],
        note: "Agent-Native Calendar can sync changes with Google Calendar. Thunderbird can show and change your Google events, with no add-on. The events stay in Google Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/2465776?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/caldav/CalDavProvider.sys.mjs#L267-L300",
        ],
      },
      {
        id: "find-time",
        name: "Find a time for several people",
        values: ["verified", "verified", "verified"],
        note: "Google Calendar can compare schedules that guests share with you. Agent-Native Calendar finds times across the calendars you connect. Thunderbird shows several people’s free and busy times in one grid when you invite them, where their calendar offers that information, so you can find a time that suits everyone.",
        sources: [
          "https://support.google.com/calendar/answer/37161?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/actions/find-a-time.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/caldav/CalDavCalendar.sys.mjs",
        ],
      },
      {
        id: "search-events",
        name: "Search your events",
        values: ["verified", "verified", "verified"],
        note: "Google Calendar search finds past and future events by your search terms. Agent-Native Calendar searches your events from its command bar. Thunderbird’s Find Events pane searches your calendars.",
        sources: [
          "https://support.google.com/calendar/answer/37176?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/actions/search-events.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-widgets.ftl",
        ],
      },
      {
        id: "time-zones",
        name: "Time zones",
        values: ["verified", "verified", "verified"],
        note: "Google Calendar shows events in your local time zone. Agent-Native Calendar lets you set the calendar time zone and clear it back to automatic. Thunderbird stores events with their time zones, and its calendar time zone can be set automatically or by hand.",
        sources: [
          "https://support.google.com/calendar/answer/37064?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/app/i18n/en-US.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/preferences.ftl#L22",
        ],
      },
      {
        id: "tasks",
        name: "Tasks",
        values: ["verified", "missing", "verified"],
        note: "Google Calendar lets you keep tasks alongside events. Thunderbird has a tasks list beside the calendar. Tasks can live on calendars that support them. We found no tasks list in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/9901136?hl=en",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar.ftl#L550",
        ],
      },
      {
        id: "booking",
        name: "Booking page",
        values: ["verified", "verified", "missing"],
        note: "A free personal Google account gets one booking page, but Workspace Frontline and Essentials don’t include any. Agent-Native Calendar showed available times, but a guest submission on the hosted site didn’t create an event. Thunderbird’s desktop calendar has no booking page. Its makers’ separate Appointment service makes one and asks you to sign in with a Thunderbird account.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
          "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/README.md",
        ],
      },
      {
        id: "conflicts",
        name: "Check several calendars before a booking",
        values: ["partial", "verified", "missing"],
        note: "Google Calendar includes this on some plans, such as Google One Premium and Workspace Business Standard. Agent-Native Calendar checks your connected calendars when it finds a time for a booking. Thunderbird’s desktop calendar has no booking page to check calendars for. Its makers’ separate Appointment service checks the one calendar behind a booking page.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/actions/check-availability.ts",
          "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/backend/src/appointment/database/models.py",
        ],
      },
      {
        id: "location",
        name: "Working location",
        values: ["partial", "verified", "missing"],
        note: "Google offers working location on some Workspace plans, such as Business Standard and Education. Free personal accounts don’t have it. Agent-Native Calendar has working locations too. We found no working location setting in Thunderbird.",
        sources: [
          "https://support.google.com/calendar/answer/18616218?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/app/components/calendar/WorkingLocationEditor.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/graph/GraphCalendar.sys.mjs",
        ],
      },
      {
        id: "focus",
        name: "Focus time",
        values: ["partial", "mod", "missing"],
        note: "Google offers focus time on some work and school plans, such as Workspace Business Standard, where it can turn down meetings for you. Our published picture shows the Focus Blocks mod suggesting free slots in Agent-Native Calendar. We haven’t tried the mod. We found no focus time in Thunderbird that turns meetings down for you.",
        sources: [
          "https://support.google.com/calendar/answer/11190973?hl=en",
          "https://www.agent-native.com/apps/mods/calendar-focus-blocks/",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/preferences.ftl",
        ],
        mod: "Focus Blocks",
      },
      {
        id: "guest-reminders",
        name: "Email reminders to people who book",
        values: ["partial", "verified", "missing"],
        note: "Google Calendar sends these on some plans, such as Google One Premium and Workspace Business Standard. Agent-Native Calendar emails reminders to people who book. Thunderbird’s desktop calendar has no booking page. Appointment emails guests when they book and when a booking changes. We found no reminder email before the meeting in Appointment.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/server/lib/booking-reminders.ts",
          "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/backend/src/appointment/tasks/emails.py",
        ],
      },
      {
        id: "questions",
        name: "Ask guests your own questions",
        values: ["verified", "verified", "missing"],
        note: "Agent-Native Calendar’s code supports custom booking questions. We haven’t tried them live. In Google Calendar, you add questions to your booking page. Workspace Frontline and Essentials don’t include one. Thunderbird’s desktop calendar has no booking page. Appointment asks bookers only for their name, email, time zone and language, with no setting for your own questions.",
        sources: [
          "https://support.google.com/calendar/answer/10729749?hl=en",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/calendar/README.md",
          "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/backend/src/appointment/database/models.py",
        ],
      },
      {
        id: "payments",
        name: "Take payment for a booking",
        values: ["partial", "missing", "missing"],
        note: "Google Calendar can take payments on some Workspace plans, such as Business Standard, but not on Google One. We found no payment option in Agent-Native Calendar, Thunderbird’s desktop calendar or its separate Appointment service.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
          "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/backend/src/appointment/database/models.py",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "missing", "partial"],
        note: "Google Calendar has iPhone and Android apps. Agent-Native Calendar has no phone app of its own. Thunderbird has an Android app, but its iPhone app is still being built. Keep Google Calendar on your phone for alerts.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
          "https://github.com/thunderbird/thunderbird-android/blob/fb74f0127de26d34b8ce0ea5897ed500ec32c389/README.md",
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
          emphasis: "works way better than prior solutions",
          source: "Hacker News, April 2025",
          href: "https://news.ycombinator.com/item?id=43647404",
        },
        {
          text: "I have Outlook (at work) and Google Calendar (at home) and synchronising them through HTTP is completely unreliable.",
          emphasis: "synchronising them through HTTP is completely unreliable",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43644178",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I use Thunderbird instead of Google Calendar on my computer?",
      "**Yes, for your own calendar.** Thunderbird can show and change your Google events, with no add-on. A booking page needs its makers’ separate Appointment service, which asks you to sign in with a Thunderbird account. We found no payment option or way to ask your own questions in it.",
      "Thunderbird’s code for Google calendars",
      "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/caldav/CalDavProvider.sys.mjs#L267-L300",
    ],
    [
      "Will my Google Calendar events move?",
      "You can keep your Google Calendar. Agent-Native Calendar syncs changes with it.",
      "Agent-Native Calendar in Apps & Mods",
      "https://www.agent-native.com/apps/store/calendar/",
    ],
    [
      "Is Agent-Native Calendar a free Calendly alternative?",
      "Agent-Native Calendar showed free times, but our guest got no confirmation and no event appeared. A free personal Google account already includes one booking page, so start there.",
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
    "**Try Thunderbird first** if you want a free desktop calendar for your Google events. Try Agent-Native Calendar if its mods interest you and you have a Google account with nothing important in it. Stay with Google Calendar if clients book you, you charge for appointments or you plan from your phone.",
  method:
    "Google Calendar’s answers come from Google’s help pages. This page covers the newer Agent-Native Calendar web app. The Focus Blocks mod comes from our published picture. We marked features we couldn’t confirm as unknown. Agent-Native Calendar imported 12 published calendar files and two of our own without repeating events. It couldn’t import four files with repeating events that we made for a test, and told us to import them in Google Calendar instead. We make Agent-Native Calendar. Thunderbird’s answers judge the free desktop calendar in its current stable release, from its makers’ code. Appointment is named only as their separate sign-in booking service. For the pictures, we opened Thunderbird 153.9, its long-term release, on Linux with made-up mail and events. We didn’t connect an account or test its features.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.\n\nGoogle Calendar is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
