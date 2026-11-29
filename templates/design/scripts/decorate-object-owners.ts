// QA-only source decoration. Safe numeric ownership survives unavailable maps.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { basename } from "node:path";

const [input, mapFile, replay] = process.argv.slice(2);
const {generatedSites, ...report} = JSON.parse(readFileSync(input, "utf8"));
type Site = {file: string; line: number; column: number; bytes: number};
type Resolution = {source?: string; reason?: string};
const maps = new Map<string, SourceMap | string>();
function resolve({file, line, column}: Site): Resolution {
  if (!/^[-\w.]+\.js$/.test(file)) throw Error("Invalid asset basename");
  if (!maps.has(file)) {
    const path = [".output/public/assets","build/client/assets","dist/client/assets"]
      .map(dir => dir + "/" + file + ".map").find(existsSync);
    try {
      maps.set(file, path ? new SourceMap(JSON.parse(readFileSync(path,"utf8"))) : "missingMap");
    } catch {
      maps.set(file, "invalidMap");
    }
  }
  const map = maps.get(file)!;
  if (typeof map === "string") return {reason:map};
  try {
    const entry = map.findEntry(line, column);
    if (!entry || !("originalSource" in entry) || typeof entry.originalSource !== "string" ||
        !Number.isInteger(entry.originalLine) || entry.originalLine < 0) return {reason:"unmappedEntry"};
    const source = basename(entry.originalSource.replaceAll("\\","/"));
    if (!/^[\w.-]+\.[cm]?[jt]sx?$/.test(source)) return {reason:"unmappedEntry"};
    return {source:source + ":" + (entry.originalLine + 1)};
  } catch {
    return {reason:"invalidEntry"};
  }
}
const mapping: Resolution[] = replay === "--replay" ? JSON.parse(readFileSync(mapFile,"utf8")) : generatedSites.map(resolve);
if (mapping.length !== generatedSites.length) throw Error("Location count mismatch");
if (replay !== "--replay") writeFileSync(mapFile, JSON.stringify(mapping));
const buckets: Record<string,number> = {noGeneratedLocation:report.strongNonStringBytes};
let mapped = 0;
for (const [i,site] of (generatedSites as Site[]).entries()) {
  const {source,reason} = mapping[i];
  buckets.noGeneratedLocation -= site.bytes;
  if (source) mapped += site.bytes;
  else if (reason) buckets[reason] = (buckets[reason] ?? 0) + site.bytes;
  else throw Error("Missing source disposition");
}
const unmapped = Object.values(buckets).reduce((a,b) => a+b,0);
if (buckets.noGeneratedLocation < 0 || mapped + unmapped !== report.strongNonStringBytes) throw Error("Inconsistent byte coverage");
for (const row of [...report.rows,...report.documentOwnerPaths]) {
  row.path = row.path.map((step:string) => step.replace(/ @ slot-(\d+)$/,(_,idx) => " @ " + (mapping[Number(idx)].source ?? "unmapped")));
}
console.log(JSON.stringify({...report, mappedSites:mapping.filter(x=>x.source).length, sourceCoverage:{mappedNonStringBytes:mapped,unmappedNonStringBytes:unmapped,unmappedBuckets:buckets}},null,2));
