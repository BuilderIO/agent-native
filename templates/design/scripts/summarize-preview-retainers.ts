import { readFileSync } from "node:fs";

interface HeapData {
  snapshot: {
    node_count: number;
    meta: {
      node_fields: string[];
      edge_fields: string[];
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
const ownerKey = strings.indexOf("__qaPreviewOwner");
const ownerLabels = new Map<number, string>();
let tail = 1;
parent[0] = 0;
for (let head = 0; head < tail; head++) {
  const from = queue[head];
  for (let j = first[from]; j < first[from + 1]; j += ef.length) {
    const kind = et[edges[j + edgeType]];
    if (kind === "weak") continue;
    const to = edges[j + target] / nf.length;
    if (kind === "property" && edges[j + edgeName] === ownerKey) {
      ownerLabels.set(from, strings[nodes[to * nf.length + nodeName]]);
    }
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
  const labels = new Set<string>();
  for (let at = i; at !== 0; at = parent[at]) {
    const owner = ownerLabels.get(parent[at]);
    if (owner) labels.add(owner);
    const j = parentEdge[at],
      kind = et[edges[j + edgeType]];
    const label =
      kind === "element" || kind === "hidden"
        ? "[" + kind + "]"
        : safeName(strings[edges[j + edgeName]]);
    path.push(descriptor(parent[at]) + "." + label);
  }
  const key =
    path
      .slice(0, 6)
      .map((s) => s.replace(/\.\d+$/, ".[index]"))
      .join(" <- ") +
    " | " +
    [...labels].join(",");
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
    entry.samplePath = [...labels, ...path.reverse()];
  }
  paths.set(key, entry);
}
console.log(
  JSON.stringify(
    {
      nodeCount: n,
      markedOwners: ownerLabels.size,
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
