import { readFileSync, writeFileSync } from "node:fs";

const input = process.argv[2];
if (!input)
  throw new Error(
    "Usage: node scripts/import-development-grades.ts <grades.csv>",
  );

const siteNames: Record<string, string> = {
  "Adobe Photoshop": "Photoshop",
  "Visual Studio Code": "VS Code",
  "Brave Browser": "Brave",
  "Zen Browser": "Zen",
};

function records(csv: string): Partial<Record<string, string>>[] {
  const rows: string[][] = [[]];
  for (const match of csv.matchAll(
    /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g,
  )) {
    const [text, quoted = "", plain = "", end] = match;
    rows
      .at(-1)
      ?.push(text.startsWith('"') ? quoted.replaceAll('""', '"') : plain);
    if (end !== ",") rows.push([]);
  }
  const [header = [], ...lines] = rows.filter((row) => row.length > 1);
  return lines.map((line) => {
    if (line.length !== header.length)
      throw new Error("Unreadable row: " + line.slice(0, 3).join(", "));
    return Object.fromEntries(header.map((name, i) => [name, line[i] ?? ""]));
  });
}

type Entry = {
  source?: string;
  first?: string;
  counted: number;
  released: number;
  unknown?: number;
  unversioned?: true;
};
const products = new Map<string, Entry>();
for (const row of records(readFileSync(input, "utf8"))) {
  const read = (column: string) => {
    const value = row[column];
    if (value === undefined) throw new Error("Missing column " + column);
    return value;
  };
  const product = read("product");
  const whole = (column: string) => {
    const value = read(column);
    if (!/^\d+$/.test(value))
      throw new Error(`Unreadable ${column} for ${product}: ${value}`);
    return Number(value);
  };
  const unversioned = read("why_not_graded").startsWith("No numbered");
  const first = /^\d{4}-\d{2}-\d{2}$/.exec(read("first_public_release"))?.[0];
  const source = [read("source"), read("first_release_source")].find((text) =>
    /^https:\S+$/.test(text),
  );
  const entry: Entry = {
    ...(source && { source }),
    ...(first && { first }),
    counted: unversioned ? 0 : whole("full_months_since_release"),
    released: unversioned ? 0 : whole("months_with_release"),
    ...(!unversioned &&
      whole("unknown_months") > 0 && { unknown: whole("unknown_months") }),
    ...(unversioned && { unversioned }),
  };
  if (entry.released + (entry.unknown ?? 0) > entry.counted)
    throw new Error("Too many months for " + product);
  const name = siteNames[product] ?? product;
  const existing = products.get(name);
  if (existing && JSON.stringify(existing) !== JSON.stringify(entry))
    throw new Error("Two different grades for " + product);
  products.set(name, entry);
}
writeFileSync(
  new URL("store-evidence/activity/releases.json", import.meta.url),
  JSON.stringify(
    Object.fromEntries([...products].sort(([a], [b]) => a.localeCompare(b))),
    null,
    2,
  ) + "\n",
);
