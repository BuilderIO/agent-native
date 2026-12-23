import type { GradeReasons } from "../components/store-site/store-grade-reasons";

// Only the entries for the current page travel to the browser.
export const gradeReasons: Record<string, Record<string, GradeReasons>> = {};
