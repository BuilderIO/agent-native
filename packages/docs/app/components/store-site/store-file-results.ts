import catalog from "../../../scripts/store-evidence/editors/catalog/results.json";
import { designGrades, psdGrade } from "./store-file-fidelity";
import { defaults, fitScore, type RankingRows } from "./store-scoring";

const formats = { GridCraft: "xlsx", WordCraft: "docx", DeckCraft: "pptx" };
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
export function compatibilityResults(cases: string) {
  const fileRows = cases
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const fields = line.split(",");
      const [file, name, exported, edited, reopened, differences, issue] =
        fields;
      if (
        fields.length !== 7 ||
        !file ||
        !name ||
        !exported ||
        !edited ||
        !reopened
      )
        throw new Error("Incomplete Office test case: " + line);
      const checks = [exported, edited, reopened];
      return {
        file,
        name,
        checks,
        differences,
        issue,
        passed: checks.every((result) => result === "pass"),
      };
    });

  function officeCases(format: string) {
    const suffix = "." + format.toLowerCase();
    return fileRows.filter(({ file }) => file.endsWith(suffix));
  }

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
    ...designGrades.map(
      ({ app, passed, total }) =>
        [
          app,
          { passed, total, label: ".fig previews within 5% diff" },
        ] as const,
    ),
    ...Object.entries(formats).map(([app, format]) => {
      const rows = officeCases(format);
      const passed = rows.filter((row) => row.passed).length;
      return [
        app,
        {
          passed,
          total: rows.length,
          label: format.toUpperCase() + " content checks",
        },
      ] as const;
    }),
  ]);

  const fileResult = (app: string) => results.get(app);
  function guideScore(row: RankingRows[number]) {
    const compatibility = [
      "word",
      "excel",
      "powerpoint",
      "photoshop",
      "figma",
      "vs-code",
    ].includes(row.slug)
      ? fileResult(row.app)
      : undefined;
    const result = fitScore({ ...row, compatibility }, defaults);
    // A guide shows an overall grade only when every category has one.
    return result.values.includes(null) ? { ...result, score: null } : result;
  }
  return { fileResult, officeCases, guideScore };
}
