import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const calendar: AppGuide = {
  performance:
    "**Google Calendar showed search results sooner** for events we knew by name. Both apps opened a month about as quickly. We gave our hosted app a B after deciding, once we’d seen the results, to stop the clock when the result was readable. If we wait for Google’s highlight animation to finish, both apps get an A.",
  id: "calendar",
  name: "Agent-Native Calendar",
  path: "/apps/reviews/calendar/",
  title: "Agent-Native Calendar review 2027: Worth adding to Google Calendar?",
  description:
    "Can Agent-Native Calendar help you find a meeting time across Google calendars? Here’s when we’d use it and why we’d test a booking link before sharing it.",
  edition:
    "Reviewed December 2026. Covers the newer edition that opens on the web or in Agent-Native Desktop, separate from the open-source template.",
  choice: "A free scheduling app for Google Calendar",
  reason:
    "You can see a gap in your work calendar and still be busy. Can Agent-Native Calendar find a time that works **across your Google calendars** without moving your events?",
  verdict: {
    intro:
      "**Agent-Native Calendar** helps you find openings across several Google calendars under one account. It’s still in alpha, so try it with a spare Google account that has nothing important in it. Keep Google Calendar on your phone for alerts.",
    good: [
      "**See overlapping commitments** without moving your events out of Google Calendar. You can view connected accounts and teammates’ calendars together, set working locations and switch between day, week and month. You can search for openings across several calendars under one account.",
      "**Check several calendars for free** before offering a booking. On Google, a booking page can only do that on certain paid plans. Agent-Native Calendar also offers single-use links and Zoom or Google Meet links, though we haven’t booked through those. Ask its agent to add your own booking questions.",
      "**Keyboard shortcuts** make it easy to move around. Press D, W or M for day, week or month, J or K to step through dates, P to show teammates’ calendars and / or ⌘K to search.",
    ],
    bad: [
      "**Test your booking link** before you share it. On the hosted site, our guest got no confirmation or error after submitting the form. No event appeared, and the time stayed available.",
      "**No phone app or task list.** Keep Google Calendar for phone alerts and tasks. To collect payments when clients book, you’ll need an eligible Google Workspace plan. Agent-Native Calendar doesn’t take payments.",
      "**Import repeating events in Google Calendar.** Agent-Native Calendar rejected every recurring .ics file we tried. Outlook and iCloud calendars are read-only here and require a shareable link.",
    ],
  },
  window: {
    src: "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
    width: 1860,
    height: 1149,
    alt: "A synthetic working week in Agent-Native Calendar with colored event blocks and three suggested focus blocks along the bottom from the optional Focus Blocks mod",
  },
  slides: [
    {
      src: "/store-preview/guides/calendar/calendar-week.jpg",
      width: 1545,
      height: 748,
      alt: "Agent-Native Calendar’s week view with two time zones beside three events, Studio planning, Review new concepts and Design workshop",
    },
  ],
  originalLead:
    "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
  hideOriginalGallery: true,
  headline: "What does Agent-Native Calendar look like?",
  body: "**The color-coded weekly grid looks much like Google Calendar.** Switch between day, week and month, see teammates’ calendars in the sidebar or jump to an event from the command bar.\n\nThe web app shows two time zones side by side, so you can see whether a morning meeting runs past a colleague’s workday. The suggested times in the opening picture come from the optional Focus Blocks mod.",
  result:
    "**Keep your events in Google Calendar.** In Agent-Native Calendar you can compare your connected accounts with teammates’ calendars, set working locations and switch time zones.",
  snag: "**Keep Google Calendar for phone alerts** and recurring .ics imports. Agent-Native Calendar has no phone app and rejected every file with repeating events we tried.",
  comparison: "Features",
  tradeoff:
    "**Agent-Native Calendar puts multi-calendar conflict checks, booking links and working locations in one free workspace**, and its agent can add your own booking questions. We found no payment option, guest reminder emails, tasks list or phone app.\n\nGoogle Calendar gives every personal account one free booking page, while multi-calendar checks, reminders and Stripe payments sit on eligible paid plans, and working location and focus time need eligible work or school Google Workspace plans.",
  compatibility: {
    heading: "Can I bring in Outlook or iCloud calendars?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep Google Calendar for importing recurring .ics files and for editing Outlook or iCloud calendars from your phone.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Existing Google Calendar",
          cells: [
            {
              status: "unknown",
              text: "Google events appeared; edits not checked",
            },
            "Your events stay in Google Calendar, so **nothing has to move**. The hosted app showed events from a connected Google test calendar. We haven’t tested two-way sync live.",
          ],
        },
        {
          app: "Outlook or iCloud calendar",
          cells: [
            { status: "partial", text: "Read-only share link" },
            "Agent-Native Calendar adds external calendars from shareable ICS links, much like Google Calendar on the web. **Keep Google Calendar on your phone** to edit Outlook or iCloud events directly.",
          ],
        },
        {
          app: "Calendar file (.ics) without repeats",
          cells: [
            { status: "verified", text: "Accepted for import" },
            "Agent-Native Calendar accepted our single-event files. We didn’t check whether the events were saved to an account.",
          ],
        },
        {
          app: "Calendar file (.ics) with repeating events",
          cells: [
            { status: "missing", text: "Rejected at import" },
            "**Import these in Google Calendar.** That’s where Agent-Native Calendar directed us after rejecting every file with repeating events we tried.",
          ],
        },
      ],
    },
    body: "**Keep private calendars private.** Add your Outlook or Apple account in Google Calendar on your phone to see events and create new ones. On the web, you’d have to make the calendar public or share a feed link. We haven’t tested external feeds in Agent-Native Calendar live.",
    evidence: {
      label:
        "How Google Calendar’s phone apps work with Outlook and Apple calendars",
      href: "https://support.google.com/calendar/answer/13322290?co=GENIE.Platform%3DiOS&hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Calendar** if you often need to find gaps across several Google calendars. Start with a spare Google account that has nothing important in it. Before sending a booking link to clients, try it as a guest and check that the event appears on your calendar.\n\n**Keep Google Calendar** for tasks, recurring .ics imports or one app across phone and desktop. A free personal account includes one booking page that checks one calendar. For Stripe payments, you’ll need an eligible Workspace plan.",
  feedback:
    "Builder.io makes Agent-Native Calendar and runs this site. We grade our own apps by the same rules as the others. Each app’s user feedback sources are listed with its reports.",
  original: "google-calendar",
  notes: {
    views:
      "Google Calendar offers all three views. Agent-Native Calendar has day, week and month views.",
    "create-events":
      "Google Calendar lets you add anyone with an email address as a guest, and the guest should receive a new invitation email. Agent-Native Calendar lets you invite guests by email address too.",
    "other-calendars":
      "Google Calendar’s phone apps can show these calendars and add events to them. On a computer, you can only add one from a link, and only if it’s public. Agent-Native Calendar adds other calendars from a shareable link, including iCloud and Outlook links.",
    "google-events":
      "Our listing says Agent-Native Calendar can sync changes with Google Calendar. The events stay in Google Calendar.",
    "find-time":
      "Google Calendar can compare schedules that guests share with you. Agent-Native Calendar finds times across several Google calendars under one account.",
    "search-events":
      "Google Calendar search finds past and future events by your search terms. Agent-Native Calendar searches your events from its command bar.",
    "time-zones":
      "Google Calendar shows events in your local time zone. Agent-Native Calendar lets you set the calendar time zone and clear it back to automatic.",
    tasks:
      "Google Calendar lets you keep tasks alongside events. We found no tasks list in Agent-Native Calendar.",
    booking:
      "A free personal Google account includes one booking page. Workspace Frontline and Essentials include none. Agent-Native Calendar hid busy times and removed a booked slot in our local copy. On the hosted site, our guest submitted the form and no event appeared.",
    conflicts:
      "Google Calendar includes this on some plans, such as Google One Premium and Workspace Business Standard. Agent-Native Calendar checks your connected calendars when it finds a time for a booking.",
    location:
      "Google offers working location on some Workspace plans, such as Business Standard and Education. Free personal accounts don’t have it. Agent-Native Calendar has working locations too.",
    focus:
      "Google offers focus time on some work and school plans, such as Workspace Business Standard, where it can turn down meetings for you. Our published picture shows the Focus Blocks mod suggesting free slots in Agent-Native Calendar. We haven’t tried the mod.",
    "guest-reminders":
      "Google Calendar sends these on some plans, such as Google One Premium and Workspace Business Standard. Agent-Native Calendar doesn’t send them.",
    questions:
      "Agent-Native Calendar adds a question when you ask its agent, and the booking page shows it. The link form has no field for one. In Google Calendar, you add questions to your booking page. Workspace Frontline and Essentials don’t include one.",
    payments:
      "Google Calendar can take payments on some Workspace plans, such as Business Standard, but not on Google One. We found no payment option in Agent-Native Calendar.",
    phone:
      "Google Calendar has iPhone and Android apps. Agent-Native Calendar has no phone app of its own. Keep Google Calendar on your phone for alerts.",
  },
  studies: {},
  stories: [
    {
      kind: "story",
      id: "week-planning",
      heading: "How do I find a time that works for everyone?",
      blocks: [
        {
          text: [
            "**You can see your teammates’ calendars alongside all your connected accounts.** Press W for the week and P to see who’s busy. D and M switch to day and month views, and ⌘K searches events.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Calendar running locally on a Mac",
              detail:
                "19 events from Sunday, January 7 to Saturday, January 13",
              src: "/store-preview/guides/calendar/studio-week.webp",
              width: 960,
              height: 782,
              alt: "Seven days of studio events, from Sunday’s gallery walk to Saturday’s open studio, with the design workshop on Wednesday morning",
            },
          ],
        },
        {
          text: [
            "To reschedule a meeting, Find a new time looks for openings across your calendars. The optional Conflict Preview mod adds the overlap panel shown here. Its suggestions of 1 PM and 2 PM are for a sample week.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Calendar with the Conflict Preview mod",
              src: "/store-preview/mods/calendar-conflict-preview-2.webp",
              width: 1440,
              height: 900,
              alt: "A synthetic week in Agent-Native Calendar showing the sidebar with Scheduling, Meet with and My calendars, Find a new time in the event panel, and the optional Conflict Preview mod suggesting 1 PM and 2 PM for an overlapping meeting",
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "bookings",
      heading: "Do I need a paid plan to take bookings?",
      blocks: [
        {
          text: [
            "**Both calendars offer free booking links.** A personal Google Calendar account includes one booking page. Eligible paid plans also check several calendars at once, send guest reminders and take Stripe payments.",
          ],
        },
        {
          text: [
            "Agent-Native Calendar has ",
            {
              text: "single-use links",
              href: "https://calendar.agent-native.com/",
            },
            " meant for one booking, settings for ",
            {
              text: "Zoom and Google Meet links",
              href: "https://calendar.agent-native.com/",
            },
            ", and its agent can add ",
            {
              text: "your own booking questions",
              href: "https://www.agent-native.com/store-preview/evidence/calendar-booking-question-2026-12-30.jpg",
            },
            ".",
          ],
        },
        {
          images: [
            {
              label: "Google Calendar, on a paid plan",
              src: "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
              width: 1472,
              height: 829,
              alt: "Google’s illustration of choosing which calendars block a booking in Google Calendar",
            },
          ],
        },
        {
          text: [
            "**On the hosted site, a guest submitted the form but no event appeared.** The slot stayed available. There was no confirmation or error, so we don’t know why.\n\nIn a local copy, a guest booked 10 a.m. and the meeting appeared on the calendar. The next visitor no longer saw that slot. Two other times showed as available but came back as taken when the guest tried to book.\n\nAgent-Native Calendar doesn’t collect payments. We haven’t checked reminder emails or two-way Google sync.",
          ],
        },
        {
          images: [
            {
              label: "Agent-Native Calendar’s local booking form",
              detail: "10:30 a.m. selected, before booking",
              src: "/store-preview/guides/calendar/studio-booking.webp",
              width: 636,
              height: 318,
              alt: "The guest form asks for a name and email address before scheduling a meeting for Monday, December 28 at 10:30 a.m. Pacific time",
            },
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "planning-limits",
      heading: "What still needs Google Calendar?",
      body: "**Keep Google Calendar for tasks and phone alerts.** Use it to import .ics files with repeating events too. Agent-Native Calendar accepted our files without repeats but rejected every recurring file we tried.\n\nOn eligible work and school plans, Google’s Focus time can decline invitations for you. The optional Focus Blocks mod for Agent-Native Calendar only suggests gaps of 60 to 120 minutes. We haven’t tested it.",
      images: [],
    },
  ],
  questions: [
    [
      "Is Agent-Native Calendar free?",
      "**The app is free.** Agent-Native has no paid plans. Its assistant requires an AI account, which may cost money. You’ll still pay for any Google plan you keep.",
      "Agent-Native’s legal pages",
      "https://www.agent-native.com/legal",
    ],
    [
      "Do I have to stop using Google Calendar?",
      "**No, and we’d keep it.** Agent-Native Calendar works with the events in your Google account, and has no phone app of its own, so keep Google Calendar on your phone for alerts.",
      "Google Calendar on your phone",
      "https://support.google.com/calendar/answer/6110849?hl=en",
    ],
    [
      "What does Agent-Native Calendar see and keep?",
      "**Our privacy policy says the Calendar app reads your calendar list, event details and free/busy times, without specifying which edition.** Data isn’t sold, used for ads or used to train general AI models, though it can be shared with companies that help run the service, and deleted data may linger in backups.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "How do I remove Agent-Native Calendar?",
      "**Revoke access** in your Google Account’s list of linked apps. That stops Agent-Native Calendar from seeing new data. To delete data it already has, write to us through our contact page.",
      "Contact us about Agent-Native",
      "https://www.agent-native.com/contact/",
    ],
    [
      "Can I let people book me without paying Google?",
      "**Yes, with one booking page.** A free personal Google account includes it. You’d pay for more pages, for checking more than one calendar and for reminders to the people who book.",
      "What Google’s free and paid booking pages include",
      "https://support.google.com/calendar/answer/16287038?hl=en",
    ],
    [
      "Which version does this review cover?",
      "**The newer one, which opens on the web or in the Agent-Native desktop app.** It’s separate from the open-source template.",
      "Agent-Native Calendar",
      "https://www.agent-native.com/apps/calendar/",
    ],
  ],
  reports: [
    {
      name: "Google Calendar",
      love: "**Sharing calendars** with other people.",
      miss: "**Reliable Outlook sync** and fewer problems when traveling across time zones.",
      quotes: [
        {
          text: "Now we use a shared Google calendar, which works way better than prior solutions.",
          emphasis: "works way better than prior solutions",
          source: "Hacker News, April 2025",
          href: "https://news.ycombinator.com/item?id=43647404",
        },
        {
          text: "Our family lives by Google calendar. Forever grateful that one school and most sports leagues now have calendars where you can subscribe and they automatically update.",
          emphasis: "Our family lives by Google calendar",
          source: "Bluesky, September 2024",
          href: "https://bsky.app/profile/mmmccarthy.bsky.social/post/3l3wjrxn3wc2z",
        },
        {
          text: "I have Outlook (at work) and Google Calendar (at home) and synchronising them through HTTP is completely unreliable.",
          emphasis: "synchronising them through HTTP is completely unreliable",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43644178",
        },
        {
          text: "This week I am learning that it’s better if I just don’t schedule stuff while I am out of town and my Google calendar is showing my home appointments in my vacation time zone. Two double-scheduling fiascos. Boo.",
          emphasis: "Two double-scheduling fiascos",
          source: "Bluesky, September 2023",
          href: "https://bsky.app/profile/anawith1n.bsky.social/post/3k77yx4x7lv2j",
        },
      ],
    },
  ],
  method: [
    [
      "Our descriptions of Agent-Native Calendar come from its listing, published pictures of synthetic schedules and the hosted app, checked on December 30 and 31, 2026, apart from testing six calendar files (four with repeating events rejected, two without repeating events accepted) and 12 distinct ICS files through the Import reader (four from Mozilla, eight from the icalendar library; three exact duplicates counted once; 21 events kept their titles; saving to an account wasn’t tested). We used a recurring booking link on a local development copy with a synthetic calendar and no outbound email. A signed-out guest saw 14 of 16 slots on a day with two conflicts. Two attempts on that day were rejected as taken. A booking on another day succeeded. On the hosted site, a separate signed-out guest saw the correct availability. The 9:30 submission showed no confirmation or error, the time remained available and there was no event on the host calendar. On December 31, the hosted app showed events from a connected Google test calendar. We haven’t checked sync-back, external feeds or mods live.",
    ],
    [
      "Google Calendar is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Calendar.",
    ],
  ],
};
