import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleCalendar: OriginalGuide = {
  slug: "google-calendar",
  name: "Google Calendar",
  icon: "/store-preview/brands/google-calendar.png",
  window: {
    src: "/store-preview/guides/google-calendar-alternatives/month-google-calendar.webp",
    width: 1440,
    height: 900,
    alt: "Google Calendar showing a month of public holidays with details for Thanksgiving Day open",
  },
  slides: [
    {
      src: "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
      alt: "Google’s illustration of setting bookable hours in Google Calendar",
      caption:
        "Setting bookable hours in Google Calendar. This is Google’s own illustration.",
      source: "https://workspace.google.com/resources/appointment-scheduling/",
    },
    {
      src: "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-schedule-by-google.webp",
      alt: "Google’s illustration of sharing a Google Calendar booking page",
      caption:
        "Sharing a Google Calendar booking page. This is Google’s own illustration.",
      source: "https://workspace.google.com/resources/appointment-scheduling/",
    },
  ],
  plans:
    "Google Calendar is free with a Google account and includes one booking page checked against one calendar. Google Workspace Business Starter has the same limit, and the Frontline and Essentials plans have no booking pages. Checking several calendars, sending reminders and taking payments all come with Business Standard, at $14 per person a month billed yearly or $16.80 billed monthly. Google One Premium and Google AI Pro include the first two, but not payments. US prices, checked December 2026.",
  choices: [
    [
      "Proton Calendar",
      "https://proton.me/calendar",
      "for an encrypted calendar",
    ],
    [
      "Calendly",
      "https://calendly.com/",
      "for booking pages that take payments",
    ],
    [
      "Fantastical",
      "https://flexibits.com/fantastical",
      "for Google, Outlook and iCloud calendars together",
    ],
  ],
  guideLink: "See free Google Calendar alternatives",
  studies: [],
};
