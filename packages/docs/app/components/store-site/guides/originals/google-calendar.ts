import { calendarSummary, calendarTrial } from "../calendar-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendar: OriginalGuide = {
  performance: {
    summary: calendarSummary,
    scope: "Three rounds per job · One Mac · December 27, 2026",
    method: calendarTrial.method,
    limits:
      "These results cover the local edition of Agent-Native Calendar and Thunderbird’s calendar. They don’t measure Google Calendar, hosted Agent-Native Calendar or email.",
    evidence: "See all three rounds and how we timed them",
  },
  slug: "google-calendar",
  name: "Google Calendar",
  icon: "/store-preview/brands/google-calendar.png",
  window: {
    src: "/store-preview/guides/originals/google-calendar.jpg",
    alt: "Google Calendar showing five events in a week, from studio planning to Friday wrap-up",
    width: 1512,
    height: 945,
  },
  slides: [
    {
      src: "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
      alt: "Google’s illustration of setting bookable hours in Google Calendar",
      source: "https://workspace.google.com/resources/appointment-scheduling/",
    },
    {
      src: "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-schedule-by-google.webp",
      alt: "Google’s illustration of sharing a Google Calendar booking page",
      source: "https://workspace.google.com/resources/appointment-scheduling/",
    },
  ],
  plans:
    "Google Calendar is free with a Google account and includes one booking page checked against one calendar. Google Workspace Business Starter has the same limit, and the Frontline and Essentials plans have no booking pages. Checking several calendars, sending reminders and taking payments all come with Business Standard, at $14 per person a month billed yearly or $16.80 billed monthly. Google One Premium and Google AI Pro include the first two, but not payments. US prices, checked December 2026.",
  choices: [
    {
      name: "Proton Calendar",
      href: "https://proton.me/calendar",
      fit: "for an encrypted calendar",
    },
    {
      name: "Calendly",
      href: "https://calendly.com/",
      fit: "for booking pages that take payments",
    },
    {
      name: "Fantastical",
      href: "https://flexibits.com/fantastical",
      fit: "for Google, Outlook and iCloud calendars together",
    },
  ],
  guideLink: "See free Google Calendar alternatives",
  studies: [],
};
