import { SourceMap } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import type { Protocol } from "playwright-core/types/protocol";

const profile: Protocol.HeapProfiler.SamplingHeapProfile = JSON.parse(readFileSync(process.argv[2], "utf8"));
const maps = new Map<string, SourceMap>();
const stacksById=new Map<number,string>();
const totals = new Map<string, number>();
function summarize(node: Protocol.HeapProfiler.SamplingHeapProfileNode, parents: string[]) {
  const frame = node.callFrame;
  const file = basename(frame.url);
  if (file && !maps.has(file)) {
    const path = [".output/public/assets", "build/client/assets", "dist/client/assets"]
      .map(dir => join(dir, file + ".map")).find(path => existsSync(path));
    if (path) maps.set(file, new SourceMap(JSON.parse(readFileSync(path, "utf8"))));
  }
  const entry = maps.get(file)?.findEntry(frame.lineNumber, frame.columnNumber);
  const site = entry && "originalSource" in entry
    ? entry.originalSource + ":" + (entry.originalLine + 1)
    : (file || "(runtime)") + ":" + (frame.lineNumber + 1) + ":" + frame.columnNumber;
  const stack = [site + " " + frame.functionName, ...parents.slice(0, 4)];
  stacksById.set(node.id,stack.join(" <- "));
  if (node.selfSize) {
    const key = stack.join(" <- ");
    totals.set(key, (totals.get(key) ?? 0) + node.selfSize);
  }
  for (const child of node.children) summarize(child, stack);
}
summarize(profile.head, []);
const marks = JSON.parse(readFileSync(process.argv[3],"utf8")) as {ordinal:number;phase:string}[];
const phaseSites:Record<string,Record<string,number>>={};
for (const sample of profile.samples) {
  const phase=marks.find(m=>sample.ordinal<=m.ordinal)?.phase ?? "tail";
  const sites=phaseSites[phase]??={};
  const site=stacksById.get(sample.nodeId);
  if (!site) throw new Error("Missing allocation stack");
  sites[site]=(sites[site]??0)+sample.size;
}
console.log(JSON.stringify({maps:maps.size,phaseSites,sites:Object.fromEntries(totals)},null,2));