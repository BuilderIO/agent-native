import cases from "../../../scripts/store-evidence/fieldwork/office/fidelity/cases.csv?raw";
import { comparedPsds, designGrades } from "./store-file-fidelity";

const fileRows = cases
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split(","));
const formats = { GridCraft: "xlsx", WordCraft: "docx", DeckCraft: "pptx" };
const results = new Map<
  string,
  { passed: number; total: number; label: string }
>([
  [
    "PhotoCraft",
    {
      passed: comparedPsds.filter((row) => row.maxDelta <= 8).length,
      total: comparedPsds.length,
      label: "PSDs within 8/255", // i18n-ignore: English benchmark edition.
    },
  ],
  ...designGrades.map(
    ({ app, passed, total }) =>
      [app, { passed, total, label: ".fig previews within 5% diff" }] as const,
  ),
  ...Object.entries(formats).map(([app, format]) => {
    const rows = fileRows.filter(([file = ""]) => file.endsWith("." + format));
    const passed = rows.filter(([, , a, b, c]) =>
      [a, b, c].every((test) => test === "pass"),
    ).length;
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

export const fileResult = (app: string) => results.get(app);
