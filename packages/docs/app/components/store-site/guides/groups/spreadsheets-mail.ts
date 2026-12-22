import { excelAlternatives } from "../alternatives/excel";
import { googleSheetsAlternatives } from "../alternatives/google-sheets";
import { loomAlternatives } from "../alternatives/loom";
import { outlookAlternatives } from "../alternatives/outlook";
import { superhumanAlternatives } from "../alternatives/superhuman";
import { clips } from "../apps/clips";
import { gridcraft } from "../apps/gridcraft";
import { mailcraft } from "../apps/mailcraft";
import { univer } from "../apps/univer";
import { excel as excelData } from "../comparisons/excel";
import { googleSheets as googleSheetsData } from "../comparisons/google-sheets";
import { loom as loomData } from "../comparisons/loom";
import { outlook as outlookData } from "../comparisons/outlook";
import { superhuman as superhumanData } from "../comparisons/superhuman";
import { excel } from "../originals/excel";
import { googleSheets } from "../originals/google-sheets";
import { loom } from "../originals/loom";
import { outlook } from "../originals/outlook";
import { superhuman } from "../originals/superhuman";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel, googleSheets, superhuman, outlook, loom],
  reviews: [gridcraft, univer, mailcraft, clips],
  alternatives: [
    excelAlternatives,
    googleSheetsAlternatives,
    superhumanAlternatives,
    outlookAlternatives,
    loomAlternatives,
  ],
  comparisons: [
    excelData,
    googleSheetsData,
    superhumanData,
    outlookData,
    loomData,
  ],
};
