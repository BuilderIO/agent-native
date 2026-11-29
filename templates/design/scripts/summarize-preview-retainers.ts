import { SourceMap } from "node:module";
import { existsSync, readFileSync } from "node:fs";

interface HeapData {
  snapshot: {
    node_count: number;
    meta: {
      node_fields: string[];
      edge_fields: string[];
      location_fields: string[];
      node_types: [string[]];
      edge_types: [string[]];
    };
  };
  strings: string[];
}
const heap: HeapData = JSON.parse(readFileSync(process.argv[2], "utf8"));
const { strings } = heap;
function numericTable(kind: string) {
  const b = readFileSync(process.argv[2] + "." + kind);
  return new Uint32Array(b.buffer, b.byteOffset, b.length / 4);
}
const nodes = numericTable("nodes");
const edges = numericTable("edges");
const { node_fields: nf, edge_fields: ef } = heap.snapshot.meta;
const nodeType = nf.indexOf("type"),
  nodeName = nf.indexOf("name"),
  size = nf.indexOf("self_size"),
  count = nf.indexOf("edge_count");
const edgeType = ef.indexOf("type"),
  edgeName = ef.indexOf("name_or_index"),
  target = ef.indexOf("to_node");
if (Math.min(nodeType, nodeName, size, count, edgeType, edgeName, target) < 0)
  throw new Error("Unknown snapshot layout");
const n = heap.snapshot.node_count;
const first = new Uint32Array(n + 1);
for (let i = 0; i < n; i++)
  first[i + 1] = first[i] + nodes[i * nf.length + count] * ef.length;
if (first[n] !== edges.length) throw new Error("Incomplete edge table");
const nt = heap.snapshot.meta.node_types[0];
const et = heap.snapshot.meta.edge_types[0];
const parent = new Int32Array(n).fill(-1);
const parentEdge = new Uint32Array(n);
const queue = new Uint32Array(n);
let tail = 1;
parent[0] = 0;
for (let head = 0; head < tail; head++) {
  const from = queue[head];
  for (let j = first[from]; j < first[from + 1]; j += ef.length) {
    const kind = et[edges[j + edgeType]];
    if (kind === "weak") continue;
    const to = edges[j + target] / nf.length;
    if (parent[to] !== -1) continue;
    if (
      kind === "internal" &&
      strings[edges[j + edgeName]]?.includes("part of key")
    )
      continue;
    parent[to] = from;
    parentEdge[to] = j;
    queue[tail++] = to;
  }
}
function safeName(name: string) {
  return name && name.length <= 80 && /^[a-zA-Z0-9_.$<> ():/:#-]+$/.test(name)
    ? name
    : "[other]";
}
const siteByNode = new Map<number, string>();
const scripts: Record<string, string> = JSON.parse(readFileSync(process.argv[3], "utf8"));
const sourceMaps = new Map<string, SourceMap | null>();
const lf = heap.snapshot.meta.location_fields;
const locations = numericTable("locations");
const field = (name: string) => {
  const index = lf.indexOf(name);
  if (index < 0) throw new Error("Unknown location field: " + name);
  return index;
};
const object = field("object_index"), script = field("script_id"), line = field("line"), column = field("column");
const targets = new Set<number>();
for (let i = 0; i < n; i++) {
  if (nodes[i * nf.length + size] < 131072 || nt[nodes[i * nf.length + nodeType]] !== "string" || parent[i] < 0) continue;
  for (let at = i; at && !targets.has(at); at = parent[at]) targets.add(at);
}
for (let j = 0; j < locations.length; j += lf.length) {
  const i = locations[j + object] / nf.length;
  if (!targets.has(i)) continue;
  const file = scripts[locations[j + script]];
  if (!file) continue;
  if (!sourceMaps.has(file)) {
    const path = [".output/public/assets", "build/client/assets", "dist/client/assets"].map(d => d + "/" + file + ".map").find(existsSync);
    sourceMaps.set(file, path ? new SourceMap(JSON.parse(readFileSync(path,"utf8"))) : null);
  }
  const entry = sourceMaps.get(file)?.findEntry(locations[j + line],locations[j + column]);
  if (entry && "originalSource" in entry) siteByNode.set(i, entry.originalSource + ":" + (entry.originalLine + 1));
}
function descriptor(i: number) {
  const type = nt[nodes[i * nf.length + nodeType]];
  return type.includes("string")
    ? type
    : safeName(strings[nodes[i * nf.length + nodeName]]);
}
const paths = new Map<
  string,
  { bytes: number; strings: number; largest: number; samplePath: string[] }
>();
let targetBytes = 0,
  unreachableBytes = 0;
for (let i = 0; i < n; i++) {
  const bytes = nodes[i * nf.length + size];
  if (bytes < 131072 || nt[nodes[i * nf.length + nodeType]] !== "string")
    continue;
  targetBytes += bytes;
  if (parent[i] === -1) {
    unreachableBytes += bytes;
    continue;
  }
  const path: string[] = [];
  for (let at = i; at !== 0; at = parent[at]) {
    const j = parentEdge[at],
      kind = et[edges[j + edgeType]];
    const label =
      kind === "element" || kind === "hidden"
        ? "[" + kind + "]"
        : safeName(strings[edges[j + edgeName]]);
    const site = siteByNode.get(parent[at]);
    path.push(descriptor(parent[at]) + "." + label + (site ? " @ " + site : ""));
  }
  const key = path
    .slice(0, 6)
    .map((s) => s.replace(/\.\d+$/, ".[index]"))
    .join(" <- ");
  const entry = paths.get(key) ?? {
    bytes: 0,
    strings: 0,
    largest: 0,
    samplePath: [],
  };
  entry.bytes += bytes;
  entry.strings++;
  if (bytes > entry.largest) {
    entry.largest = bytes;
    entry.samplePath = path.reverse();
  }
  paths.set(key, entry);
}
console.log(
  JSON.stringify(
    {
      nodeCount: n,
      targetBytes,
      unreachableBytes,
      reachableNodes: tail,
      groupCount: paths.size,
      groups: [...paths.values()]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 60),
    },
    null,
    2,
  ),
);
