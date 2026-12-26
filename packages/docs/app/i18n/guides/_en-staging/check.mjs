import fs from "node:fs";
import path from "node:path";
const [locale, kind, ...ids] = process.argv.slice(2);
if (!locale || !kind || !ids.length) { console.error("Usage: node check.mjs <locale> <comparisons|reviews> <id...>"); process.exit(2); }
const staging = path.dirname(new URL(import.meta.url).pathname);
const guidesRoot = path.dirname(staging);
let err = 0, total = 0;
for (const id of ids) {
  const en = JSON.parse(fs.readFileSync(path.join(staging, kind, id + ".json"), "utf8")).units;
  const outP = path.join(guidesRoot, locale, kind, id + ".json");
  if (!fs.existsSync(outP)) { console.error("MISSING FILE", outP); err++; continue; }
  const out = JSON.parse(fs.readFileSync(outP, "utf8")).units || {};
  for (const [uid, u] of Object.entries(en)) {
    total++;
    const g = out[uid];
    if (!g || typeof g.t !== "string" || !g.t.trim()) { console.error("MISSING", id, uid); err++; }
    else if (g.h !== u.h) { console.error("HASH", id, uid); err++; }
    else if (g.t.includes("—")) { console.error("EMDASH", id, uid); err++; }
  }
}
console.log(err ? `FAIL ${locale} ${kind} ${err} errors` : `PASS ${locale} ${kind} (${ids.length} pages, ${total} units) -> 0 errors`);
process.exit(err ? 1 : 0);
