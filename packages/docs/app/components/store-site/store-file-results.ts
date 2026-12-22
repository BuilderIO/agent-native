import catalog from "../../../scripts/store-evidence/editors/catalog/results.json";
import { designGrades, psdGrade } from "./store-file-fidelity";
import { defaults, fitScore, type RankingRows } from "./store-scoring";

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
const results = new Map<
  string,
  { passed: number; total: number; label: string }
>([
  ["VS Code (OSS)", extensionResult],
  [
    "PhotoCraft",
    {
      ...psdGrade,
      label: "Exact or close PSD matches", // i18n-ignore: English benchmark edition.
    },
  ],
  ...(
    [
      ["LibreOffice Calc", 9],
      ["GenOffice Sheets", 9],
      ["GridCraft", 6],
      ["Univer Sheets", 0],
    ] as const
  ).map(
    ([app, passed]) =>
      [
        app,
        {
          passed,
          total: 20,
          label: "Workbooks that look right in the app and back in Excel", // i18n-ignore: English benchmark edition.
        },
      ] as const,
  ),
  ...designGrades.map(
    ({ app, passed, total }) =>
      [app, { passed, total, label: ".fig previews within 5% diff" }] as const,
  ),
]);

export const fileResult = (app: string) => results.get(app);
export function guideScore(row: RankingRows[number]) {
  const compatibility = ["photoshop", "figma", "vs-code", "excel"].includes(
    row.slug,
  )
    ? fileResult(row.app)
    : undefined;
  return fitScore({ ...row, compatibility }, defaults);
}
