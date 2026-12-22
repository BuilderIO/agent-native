import { excelAlternatives } from "../alternatives/excel";
import { superhumanAlternatives } from "../alternatives/superhuman";
import { gridcraft } from "../apps/gridcraft";
import { excel as excelData } from "../comparisons/excel";
import { superhuman as superhumanData } from "../comparisons/superhuman";
import { excel } from "../originals/excel";
import { superhuman } from "../originals/superhuman";
import type { GuideGroup } from "../types";

export const spreadsheetsMail: GuideGroup = {
  originals: [excel, superhuman],
  reviews: [gridcraft],
  alternatives: [excelAlternatives, superhumanAlternatives],
  comparisons: [excelData, superhumanData],
};
