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
        note: "Google Calendar includes this on some plans, such as Google One Premium and Workspace Business Standard. Agent-Native Calendar offers to check other calendars you can see, but we haven’t tried it.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
      },
      {
        id: "payments",
        name: "Take payment for a booking",
        values: ["partial", "missing"],
        note: "Google Calendar can take payments on some Workspace plans, such as Business Standard, but not on Google One. We found no way to do it in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "",
        ],
        tested: [1],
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
        values: ["verified", "verified"],
        note: "Agent-Native Calendar works with the Google Calendar you already have.",
        sources: [
          "https://support.google.com/calendar/answer/2465776?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
        tested: [1],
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
        values: ["verified", "verified"],
        note: "Both have all three.",
        sources: [
          "https://support.google.com/calendar/answer/6110849?hl=en",
          "",
        ],
        tested: [1],
      },
      {
        id: "booking",
        name: "Booking page",
        values: ["verified", "verified"],
        note: "A free personal Google account gets one booking page, but Workspace Frontline and Essentials don’t include any. In Agent-Native Calendar, people can open your link without signing in. Times already taken on your main calendar aren’t offered. Guests can cancel on their booking page but can’t change the time there. Deleting the event frees the time again. The guest’s page says the link no longer works, without saying the booking was canceled.",
        sources: [
          "https://support.google.com/calendar/answer/16287038?hl=en",
          "https://www.agent-native.com/apps/store/calendar/",
        ],
        tested: [1],
      },
      {
        id: "questions",
        name: "Ask guests your own questions",
        values: ["verified", "unknown"],
        note: "In Google Calendar, you add questions to your booking page. Workspace Frontline and Essentials don’t include one. Our Agent-Native Calendar booking page asked for a name and email. We haven’t confirmed whether you can add questions.",
        sources: [
          "https://support.google.com/calendar/answer/10729749?hl=en",
          "",
        ],
      },
      {
        id: "find-time",
        name: "Find a time for several people",
        values: ["verified", "unknown"],
        note: "Agent-Native Calendar has a “Find time with someone” choice. We haven’t tried it.",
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
        note: "Google offers focus time on some work and school plans, such as Workspace Business Standard, where it can turn down meetings for you. Agent-Native Calendar has a focus time event, and its Focus Blocks mod suggests free slots. We’ve seen the mod in a published picture but haven’t tried either one.",
        sources: [
          "https://support.google.com/calendar/answer/11190973?hl=en",
          "https://www.agent-native.com/apps/?tab=mods&mod=calendar-focus-blocks",
        ],
        mod: "Focus Blocks",
      },
      {
        id: "time-zones",
        name: "Time zones",
        values: ["verified", "verified"],
        note: "In either app, an event set in another time zone shows at your local time.",
        sources: ["https://support.google.com/calendar/answer/37064?hl=en", ""],
        tested: [1],
      },
      {
        id: "tasks",
        name: "Tasks",
        values: ["verified", "missing"],
        note: "We didn’t find tasks in Agent-Native Calendar.",
        sources: [
          "https://support.google.com/calendar/answer/9901136?hl=en",
          "",
        ],
        tested: [1],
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
      "**They don’t need to.** Agent-Native Calendar works with the events already in your Google account. With your permission it can also add, move and delete them. To bring in events from a file, open Settings, then Import & export, and choose an .ics or .csv file. You can export a calendar as an .ics file from the same place. We haven’t checked how well events come through.",
      "How we checked",
      "#scoring",
    ],
    [
      "Is Agent-Native Calendar a free Calendly alternative?",
      "**Only for simple bookings.** People can open your link and pick a time that isn’t taken on your main calendar. Ask guests to save the link to their booking page so they can cancel. If you delete the event, tell them directly. Their page just says the link no longer works. We found no way to take payment, and we haven’t confirmed whether you can add your own questions. A free personal Google account already includes one booking page, so start there.",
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
    "Google Calendar’s answers come from Google’s help pages. We used the web version of Agent-Native Calendar on December 22 and 23, 2026. We made the bookings ourselves. We found import and export in its settings. What it does with your Google events comes from our privacy policy. The Focus Blocks mod comes from our published picture. Where the table says a feature is missing, we looked for it and didn’t find it. Anything we couldn’t confirm is marked unknown, and too much is unknown to grade its features yet. Our month view of Google Calendar is a public holiday calendar, opened without an account, so some buttons are missing. We make Agent-Native Calendar.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.\n\nGoogle Calendar is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
