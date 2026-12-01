import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join } from "node:path";

type Frame = {
  functionName: string;
  url: string;
  lineNumber: number;
  columnNumber: number;
};
type Node = { callFrame: Frame; selfSize: number; children: Node[] };
type Mapped = {
  source: string | null;
  line: number | null;
  name: string | null;
};

const [profilePath] = process.argv.slice(2);
const modulePath = process.env.MAP_MODULE;
if (!profilePath || !modulePath)
  throw new Error("Sampling profile and source-map dependency are required");

const require = createRequire(import.meta.url);
const { TraceMap, originalPositionFor } = require(
  modulePath.replace(/package\.json$/, ""),
) as {
  TraceMap: new (contents: string) => object;
  originalPositionFor: (
    map: object,
    position: { line: number; column: number },
  ) => Mapped;
};
const maps = new Map<string, object | null>();
const privateMaps = process.env.DESIGN_QA_MAPS;

function original(frame: Frame): Mapped {
  const name = frame.functionName || null;
  const bundle = basename(frame.url.split(/[?#]/)[0] ?? "");
  if (!/^[\w.-]+\.js$/.test(bundle)) return { source: null, line: null, name };
  if (!maps.has(bundle)) {
    const path = [
      privateMaps,
      ".output/public/assets",
      "build/client/assets",
      "dist/spa/assets",
    ]
      .filter((directory): directory is string => Boolean(directory))
      .map((directory) => join(directory, bundle + ".map"))
      .find(existsSync);
    maps.set(bundle, path ? new TraceMap(readFileSync(path, "utf8")) : null);
  }
  const map = maps.get(bundle);
  if (!map || frame.lineNumber < 0 || frame.columnNumber < 0)
    return { source: null, line: null, name };
  const position = originalPositionFor(map, {
    line: frame.lineNumber + 1,
    column: frame.columnNumber,
  });
  const source = position.source?.replace(/^(\.\.\/)+/, "") ?? null;
  return { source, line: position.line, name: position.name ?? name };
}

const { head } = JSON.parse(readFileSync(profilePath, "utf8")) as {
  head?: Node;
};
if (!head) throw new Error("Sampling profile has no stack tree");

const files = new Map<string, number>();
const sites = new Map<string, { bytes: number; stack: Mapped[] }>();
const work = [{ node: head, ancestors: [] as Frame[] }];
while (work.length > 0) {
  const { node, ancestors } = work.pop()!;
  const path = [node.callFrame, ...ancestors].slice(0, 5);
  if (node.selfSize > 0) {
    const stack = path.map(original);
    const file = stack[0]?.source ?? "(inline or unmapped)";
    files.set(file, (files.get(file) ?? 0) + node.selfSize);
    const key = JSON.stringify(stack);
    const existing = sites.get(key);
    if (existing) existing.bytes += node.selfSize;
    else sites.set(key, { bytes: node.selfSize, stack });
  }
  for (const child of node.children)
    work.push({ node: child, ancestors: path });
}

const totalBytes = [...files.values()].reduce((sum, bytes) => sum + bytes, 0);
if (!totalBytes)
  throw new Error("Sampling profile contained no surviving allocations");

const report = {
  totalBytes,
  files: [...files].sort((a, b) => b[1] - a[1]).slice(0, 20),
  stacks: [...sites.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 15),
};
writeFileSync(
  profilePath + ".sites.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  "qa-duplicate-allocation-files",
  JSON.stringify({
    totalBytes,
    files: report.files,
  }),
);
for (const stack of report.stacks)
  console.log("qa-duplicate-allocation-stack", JSON.stringify(stack));
