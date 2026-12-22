import { excelAlternatives } from "../alternatives/excel";
import { gridcraft } from "../apps/gridcraft";
import { excel as excelData } from "../comparisons/excel";
import { excel } from "../originals/excel";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel],
  reviews: [gridcraft],
  alternatives: [excelAlternatives],
  comparisons: [excelData],
};
