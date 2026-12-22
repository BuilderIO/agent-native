import { readFileSync, writeFileSync } from "node:fs";

const input = process.argv[2];
if (!input)
  throw new Error("Usage: node scripts/import-feedback-counts.ts <counts.csv>");

const siteNames: Record<string, string> = {
  "Adobe Photoshop": "Photoshop",
  "Visual Studio Code": "VS Code",
};

function cells(line: string) {
  return [...line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g)].map((match) => {
    const text = match.at(1) ?? "";
    return text.startsWith('"')
      ? text.slice(1, -1).replaceAll('""', '"')
      : text;
  });
}
const [header = "", ...lines] = readFileSync(input, "utf8")
  .trim()
  .split(/\r?\n/);
const columns = cells(header);
const parts = (text = "") =>
  text
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);

type Product = {
  rechecked?: true;
  labeledFromSummary?: number;
  sources: { label: string; counts: number[]; graded?: false }[];
  bugReports?: Record<string, number>;
};
const products = new Map<string, Product>();
for (const line of lines) {
  const values = cells(line);
  const row = Object.fromEntries(columns.map((name, i) => [name, values[i]]));
  const product = row["product"] ?? "";
  const graded = parts(row["graded_from"]);
  const isGraded = row["grade"] !== "Not yet graded";
  const rechecked = row["rechecked_under_final_rule"] === "yes";
  const sources = parts(row["counts_by_source"]).map((part) => {
    const match = part.match(/^(.+) (\d+)\/(\d+)\/(\d+)$/);
    if (!match) throw new Error("Unreadable source for " + product);
    const label = match.at(1) ?? "";
    const counts = match.slice(2).map(Number);
    const total = counts.reduce((a, b) => a + b, 0);
    if (!rechecked && isGraded && graded.includes(label) !== total >= 40)
      throw new Error("Unexpected graded source for " + product);
    return {
      label,
      counts,
      ...(!rechecked && total >= 40 && !isGraded && { graded: false as const }),
    };
  });
  if (rechecked && isGraded) {
    const [positive = 0, mixed = 0, negative = 0] = [0, 1, 2].map((i) =>
      sources.reduce((sum, { counts }) => sum + (counts[i] ?? 0), 0),
    );
    const total = positive + mixed + negative;
    const score = (100 * (positive + mixed / 2)) / total;
    if (total < 40 || Math.abs(score - Number(row["score"])) > 0.051)
      throw new Error("Unexpected score for " + product);
  }
  const labeledFromSummary = Number(row["labeled_from_summary"] ?? 0);
  const bugReports = Object.fromEntries(
    parts(row["tracker_reports_left_out"]).map((part) => {
      const split = part.lastIndexOf(" ");
      return [part.slice(0, split), Number(part.slice(split + 1))];
    }),
  );
  const next = {
    ...(rechecked && { rechecked: true as const }),
    ...(labeledFromSummary > 0 && { labeledFromSummary }),
    sources,
    ...(Object.keys(bugReports).length > 0 && { bugReports }),
  };
  const name = siteNames[product] ?? product;
  const existing = products.get(name);
  if (existing && JSON.stringify(existing) !== JSON.stringify(next))
    throw new Error("Two different counts for " + product);
  products.set(name, next);
}
writeFileSync(
  new URL(
    "store-evidence/community/december/feedback-counts.json",
    import.meta.url,
  ),
  JSON.stringify(
    Object.fromEntries([...products].sort(([a], [b]) => a.localeCompare(b))),
    null,
    2,
  ) + "\n",
);
