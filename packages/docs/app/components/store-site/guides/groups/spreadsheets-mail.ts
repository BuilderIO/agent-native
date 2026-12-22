import { excelAlternatives } from "../alternatives/excel";
import { googleSheetsAlternatives } from "../alternatives/google-sheets";
import { gridcraft } from "../apps/gridcraft";
import { univer } from "../apps/univer";
import { excel as excelData } from "../comparisons/excel";
import { googleSheets as googleSheetsData } from "../comparisons/google-sheets";
import { excel } from "../originals/excel";
import { googleSheets } from "../originals/google-sheets";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel, googleSheets],
  reviews: [gridcraft, univer],
  alternatives: [excelAlternatives, googleSheetsAlternatives],
  comparisons: [excelData, googleSheetsData],
};
