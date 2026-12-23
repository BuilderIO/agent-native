import catalog from "../../../scripts/store-evidence/editors/catalog/results.json";
import fileGrades from "../../../scripts/store-evidence/file-grades.json";
import {
  compositorPsdGrade,
  compositorPsdDetail,
  psdGrade,
  psdNote,
} from "./store-file-fidelity";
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
const psdLabel =
  "Sample PSDs that looked right in the app and again in Photoshop"; // i18n-ignore: English benchmark edition.
const results = new Map<string, FileResult>([
  ["VS Code (OSS)", extensionResult],
  [
    "PhotoCraft",
    {
      ...psdGrade,
      label: psdLabel,
      note: psdNote,
    },
  ],
  [
    "Compositor",
    {
      ...compositorPsdGrade,
      label: psdLabel,
      detail: compositorPsdDetail,
      note: psdNote,
    },
  ],
]);

type FileResults = Partial<
  Record<
    string,
    {
      label: string;
      total: number;
      passed: Partial<Record<string, number>>;
      /** What the files are, in a sentence that starts “Graded on”. */
      note?: string;
      /** For an app with a count and no letter, in place of the set’s note. Leave the app out of “passed”. */
      counts?: Partial<Record<string, string>>;
      /** What an app’s count leaves out. Shown in the panel behind its grade. */
      notes?: Partial<Record<string, string>>;
      /** What to say in place of an app’s count. */
      instead?: Partial<Record<string, string>>;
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
) {
  const test = tests[slug];
  const passed = test?.passed[app];
  const count = test?.counts?.[app];
  // Without a total there is no grade, only the note.
  if (test && passed === undefined && count)
    return { passed: 0, total: 0, label: test.label, note: count };
  return test && passed !== undefined
    ? {
        passed,
        total: test.total,
        label: test.label,
        note: test.note,
        detail: test.notes?.[app],
        instead: test.instead?.[app],
      }
    : undefined;
}

export const fileResult = (app: string) =>
  results.get(app) ??
  Object.keys(fileGrades)
    .map((slug) => fileGrade(slug, app))
    // A count without a letter isn’t a result.
    .find((result) => result?.total);
export function guideScore(row: RankingRows[number]) {
  const compatibility =
    fileGrade(row.slug, row.app) ??
    (["photoshop", "vs-code"].includes(row.slug)
      ? results.get(row.app)
      : undefined);
  return fitScore({ ...row, compatibility }, defaults);
}
