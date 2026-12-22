import { excelAlternatives } from "../alternatives/excel";
import { googleSheetsAlternatives } from "../alternatives/google-sheets";
import { superhumanAlternatives } from "../alternatives/superhuman";
import { gridcraft } from "../apps/gridcraft";
import { excel as excelData } from "../comparisons/excel";
import { googleSheets as googleSheetsData } from "../comparisons/google-sheets";
import { superhuman as superhumanData } from "../comparisons/superhuman";
import { excel } from "../originals/excel";
import { googleSheets } from "../originals/google-sheets";
import { superhuman } from "../originals/superhuman";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel, googleSheets, superhuman],
  reviews: [gridcraft],
  alternatives: [
    excelAlternatives,
    googleSheetsAlternatives,
    superhumanAlternatives,
  ],
  comparisons: [excelData, googleSheetsData, superhumanData],
};
