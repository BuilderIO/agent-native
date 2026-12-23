import { excelAlternatives } from "../alternatives/excel";
import { gmailAlternatives } from "../alternatives/gmail";
import { googleCalendarAlternatives } from "../alternatives/google-calendar";
import { googleSheetsAlternatives } from "../alternatives/google-sheets";
import { gridcraft } from "../apps/gridcraft";
import { univer } from "../apps/univer";
import { excel as excelData } from "../comparisons/excel";
import { gmail as gmailData } from "../comparisons/gmail";
import { googleCalendar as googleCalendarData } from "../comparisons/google-calendar";
import { googleSheets as googleSheetsData } from "../comparisons/google-sheets";
import { excel } from "../originals/excel";
import { gmail } from "../originals/gmail";
import { googleCalendar } from "../originals/google-calendar";
import { googleSheets } from "../originals/google-sheets";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel, googleSheets, gmail, googleCalendar],
  reviews: [gridcraft, univer],
  alternatives: [
    excelAlternatives,
    googleSheetsAlternatives,
    gmailAlternatives,
    googleCalendarAlternatives,
  ],
  comparisons: [excelData, googleSheetsData, gmailData, googleCalendarData],
};
