import catalog from "../../../scripts/store-evidence/editors/catalog/results.json";
import fileGrades from "../../../scripts/store-evidence/file-grades.json";
import {
  defaults,
  type FileResult,
  fitScore,
  type RankingRows,
} from "./store-scoring";

export const extensionMatches = catalog.results.map((row) => ({
  ...row,
  listed:
    row.openVSX === 200 &&
    (row.namespace + "." + row.name).toLowerCase() === row.id.toLowerCase(),
}));
export const extensionResult = {
  passed: extensionMatches.filter((r) => r.listed).length,
  total: extensionMatches.length,
  label: "Extension IDs on Open VSX", // i18n-ignore: English benchmark edition.
};
const results = new Map<string, FileResult>([
  ["VS Code (OSS)", extensionResult],
]);

type FileResults = Partial<
  Record<
    string,
    {
      label: string;
      total: number;
      separate?: Partial<
        Record<
          string,
          {
            method: string;
            format?: string;
            sampleLabel?: string;
            otherFiles?: boolean;
            passed: number;
            total: number;
            label: string;
            detail: string;
          }
        >
      >;
      sampleLabel?: string;
      bookmarks?: boolean;
      openingOnly?: boolean;
      /** The files are only camera RAW photos, so the column says “RAW support”. */
      rawOnly?: boolean;
      importChecks?: Partial<Record<string, boolean>>;
      /** When an app used a different number of files from the rest of the set. */
      totals?: Partial<Record<string, number>>;
      sampleLabels?: Partial<Record<string, string>>;
      labels?: Partial<Record<string, string>>;
      passed: Partial<Record<string, number>>;
      /** What the files are, in a sentence that starts “Graded on”. */
      note?: string;
      /** For an app with a count and no letter, in place of the set’s note. Leave the app out of “passed”. */
      counts?: Partial<Record<string, string>>;
      /** What an app’s count leaves out. Shown in the panel behind its grade. */
      notes?: Partial<Record<string, string>>;
      /** What to say in place of an app’s count. */
      instead?: Partial<Record<string, string>>;
      insteadKey?: Partial<Record<string, string>>;
    }
  >
>;
/**
 * How an app did with the files a guide compares. A new result is a new number
 * in file-grades.json, under the guide it was tested for. The Compatibility
 * grade, Overall and the ranking follow from it.
 */
export function fileGrade(
  slug: string,
  app: string,
  tests: FileResults = fileGrades,
): FileResult | undefined {
  // The Excel test opens 20 workbooks and checks the saved copy, so it also
  // grades these apps on the Google Sheets page.
  const fromExcel =
    slug === "google-sheets" &&
    (app === "LibreOffice Calc" || app === "GridCraft");
  const test = tests[fromExcel ? "excel" : slug];
  const separate = (
    slug === "cursor" && (app === "VS Code (OSS)" || app === "Zed")
      ? tests["vs-code"]
      : test
  )?.separate?.[app];
  if (separate) {
    const { method, ...sample } = separate;
    if (method !== "open" && method !== "save" && method !== "return")
      return undefined;
    return {
      ...sample,
      separate: true,
      openingOnly: method === "open",
      note:
        sample.detail +
        " This separate test doesn’t count toward Overall or the rankings.",
    };
  }
  const passed = test?.passed[app];
  const count = test?.counts?.[app];
  // Without a total there is no grade, only the note.
  if (test && passed === undefined && count)
    return { passed: 0, total: 0, label: test.label, note: count };
  return test && passed !== undefined
    ? {
        passed,
        ...(test.sampleLabel && {
          sampleLabel: test.sampleLabels?.[app] ?? test.sampleLabel,
        }),
        ...(test.bookmarks && { bookmarks: true }),
        ...(test.rawOnly && { rawOnly: true }),
        ...(test.importChecks?.[app]
          ? { importChecks: true }
          : test.openingOnly && { openingOnly: true }),
        total: test.totals?.[app] ?? test.total,
        label: test.labels?.[app] ?? test.label,
        // The set’s note says which files we tried. With no way to open them, we tried none.
        note: test.instead?.[app] ? undefined : test.note,
        detail: fromExcel
          ? `We used published Excel workbooks for this grade. We haven’t tested Google Sheets downloads in ${app === "GridCraft" ? app : "Calc"}.`
          : test.notes?.[app],
        instead: test.instead?.[app],
        insteadKey: test.insteadKey?.[app],
      }
    : undefined;
}

/** Every note a file test can put beside this app, on any page. */
export const fileNotesFor = (app: string) =>
  Object.keys(fileGrades).flatMap((slug) => {
    const result = fileGrade(slug, app);
    // A separate test’s note already carries its detail.
    return result?.separate ? [result.note] : [result?.note, result?.detail];
  });

export const fileResult = (app: string) =>
  results.get(app) ??
  Object.keys(fileGrades)
    .map((slug) => fileGrade(slug, app))
    // A count without a letter isn’t a result.
    .find((result) => result?.total);
export function guideScore(row: RankingRows[number]) {
  return fitScore(
    { ...row, compatibility: fileGrade(row.slug, row.app) },
    defaults,
  );
}
