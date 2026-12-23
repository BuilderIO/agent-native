import { excelAlternatives } from "../alternatives/excel";
import { gmailAlternatives } from "../alternatives/gmail";
import { googleCalendarAlternatives } from "../alternatives/google-calendar";
import { gridcraft } from "../apps/gridcraft";
import { excel as excelData } from "../comparisons/excel";
import { gmail as gmailData } from "../comparisons/gmail";
import { googleCalendar as googleCalendarData } from "../comparisons/google-calendar";
import { excel } from "../originals/excel";
import { gmail } from "../originals/gmail";
import { googleCalendar } from "../originals/google-calendar";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel, gmail, googleCalendar],
  reviews: [gridcraft],
  alternatives: [
    excelAlternatives,
    gmailAlternatives,
    googleCalendarAlternatives,
  ],
  comparisons: [excelData, gmailData, googleCalendarData],
};
