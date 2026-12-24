import { readFileSync, writeFileSync } from "node:fs";

const input = process.argv[2];
if (!input)
  throw new Error(
    "Usage: node scripts/import-development-grades.ts <grades.csv>",
  );

const siteNames: Record<string, string> = {
  "ONLYOFFICE Document Editor": "ONLYOFFICE",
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
  secondSource?: string;
  discontinued?: true;
  first?: string;
  updates?: string[];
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
  const product = read("app");
  const whole = (column: string) => {
    const value = read(column);
    if (!/^\d+$/.test(value))
      throw new Error(`Unreadable ${column} for ${product}: ${value}`);
    return Number(value);
  };
  const status = read("new Development");
  const first = /^\d{4}-\d{2}-\d{2}$/.exec(
    read("first public date or upper bound"),
  )?.[0];
  // Records under six full months need two updates at least two weeks apart.
  const updates = [row["first update"], row["last update"]].filter(
    (date): date is string => /^\d{4}-\d{2}-\d{2}$/.test(date ?? ""),
  );
  const [one, two] = updates;
  const steady =
    first &&
    one &&
    two &&
    first < one &&
    Date.parse(two) - Date.parse(one) >= 14 * 24 * 60 * 60 * 1000;
  const sourceText = read("source");
  const sources =
    !sourceText && status === "No public record" ? [] : sourceText.split(" | ");
  if (sources.length > 2 || sources.some((url) => !/^https:\/\/\S+$/.test(url)))
    throw new Error("Invalid release source for " + product);
  const [source, secondSource] = sources;
  const unknown = read("unknown months") ? whole("unknown months") : 0;
  const entry: Entry = {
    ...(source && { source }),
    ...(secondSource && { secondSource }),
    ...(first && { first }),
    ...(updates.length === 2 && { updates }),
    counted: read("full months in window")
      ? whole("full months in window")
      : 12,
    released: read("release months") ? whole("release months") : 0,
    ...(unknown && { unknown }),
    ...(status === "No dated releases" && { unversioned: true }),
    ...(status === "No longer available" && { discontinued: true }),
  };
  if (entry.counted > 12 || entry.released + unknown > entry.counted)
    throw new Error("Too many months for " + product);
  const calculated = entry.discontinued
    ? "No longer available"
    : entry.unversioned
      ? "No dated releases"
      : !entry.counted || (entry.counted < 6 && !steady)
        ? "New"
        : unknown
          ? "No public record"
          : ((100 * entry.released) / entry.counted).toFixed(1);
  if (status !== calculated) throw new Error("Unexpected grade for " + product);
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
