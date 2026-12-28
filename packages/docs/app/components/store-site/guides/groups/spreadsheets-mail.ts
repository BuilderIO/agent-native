import { excelAlternatives } from "../alternatives/excel";
import { gmailAlternatives } from "../alternatives/gmail";
import { googleCalendarAlternatives } from "../alternatives/google-calendar";
import { googleSheetsAlternatives } from "../alternatives/google-sheets";
import { loomAlternatives } from "../alternatives/loom";
import { outlookAlternatives } from "../alternatives/outlook";
import { superhumanAlternatives } from "../alternatives/superhuman";
import { calendar } from "../apps/calendar";
import { clips } from "../apps/clips";
import { gridcraft } from "../apps/gridcraft";
import { mail } from "../apps/mail";
import { mailcraft } from "../apps/mailcraft";
import { univer } from "../apps/univer";
import { excel as excelData } from "../comparisons/excel";
import { gmail as gmailData } from "../comparisons/gmail";
import { googleCalendar as googleCalendarData } from "../comparisons/google-calendar";
import { googleSheets as googleSheetsData } from "../comparisons/google-sheets";
import { loom as loomData } from "../comparisons/loom";
import { outlook as outlookData } from "../comparisons/outlook";
import { superhuman as superhumanData } from "../comparisons/superhuman";
import { excel } from "../originals/excel";
import { gmail } from "../originals/gmail";
import { googleCalendar } from "../originals/google-calendar";
import { googleSheets } from "../originals/google-sheets";
import { loom } from "../originals/loom";
import { outlook } from "../originals/outlook";
import { superhuman } from "../originals/superhuman";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [
    excel,
    googleSheets,
    gmail,
    googleCalendar,
    superhuman,
    outlook,
    loom,
  ],
  reviews: [gridcraft, univer, mail, calendar, mailcraft, clips],
  alternatives: [
    excelAlternatives,
    googleSheetsAlternatives,
    gmailAlternatives,
    googleCalendarAlternatives,
    superhumanAlternatives,
    outlookAlternatives,
    loomAlternatives,
  ],
  comparisons: [
    excelData,
    googleSheetsData,
    gmailData,
    googleCalendarData,
    superhumanData,
    outlookData,
    loomData,
  ],
};
