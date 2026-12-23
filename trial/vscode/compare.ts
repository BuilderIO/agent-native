// Lists the files each mod changes in the built package, and whether any run on the server.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = process.argv[2]!;
const read = (variant: string) =>
  new Map(
    readFileSync(`${root}/${variant}/files.txt`, "utf8")
      .trim()
      .split("\n")
      .map((line) => [line.slice(66), line.slice(0, 64)] as const),
  );
const stock = read("stock");
const report = readdirSync(root)
  .filter((variant) => variant !== "stock")
  .map((variant) => {
    const files = read(variant);
    const changed = [...new Set([...stock.keys(), ...files.keys()])]
      .filter((file) => stock.get(file) !== files.get(file))
      .sort();
    return {
      ...JSON.parse(readFileSync(`${root}/${variant}/result.json`, "utf8")),
      changed,
      // Client files can be swapped without touching the official download. Server files cannot.
      server: changed.filter((file) =>
        /\/out\/(?!vs\/(?:code\/browser|workbench|sessions|editor)\/|nls|media)/.test(file),
      ),
    };
  });
writeFileSync(`${root}/report.json`, JSON.stringify(report, null, 2));
for (const row of report)
  console.log(row.variant, row.bytes, row.buildSeconds + "s", {
    changed: row.changed.length,
    server: row.server,
  });
