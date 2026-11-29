// QA-only offline analyzer. Compact tables come from the streamed CDP decoder.
import { readFileSync, existsSync } from "node:fs";
import { SourceMap } from "node:module";

const [path, scriptsPath] = process.argv.slice(2);
const { snapshot, strings } = JSON.parse(readFileSync(path, "utf8"));
function table(name: string) {
  const data = readFileSync(path + "." + name);
  return new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
}
const nodes = table("nodes"),
  edges = table("edges");
const meta = snapshot.meta,
  nf = meta.node_fields,
  ef = meta.edge_fields;
function field(names: string[], name: string) {
  const i = names.indexOf(name);
  if (i < 0) throw Error("Missing snapshot field " + name);
  return i;
}
const type = field(nf, "type"),
  name = field(nf, "name"),
  size = field(nf, "self_size"),
  edgeCount = field(nf, "edge_count");
const to = field(ef, "to_node"),
  edgeType = field(ef, "type"),
  edgeName = field(ef, "name_or_index");
const n = snapshot.node_count,
  w = nf.length,
  e = ef.length;
const types: string[] = meta.node_types[0],
  edgeTypes: string[] = meta.edge_types[0];
const first = new Uint32Array(n + 1);
for (let i = 0; i < n; i++)
  first[i + 1] = first[i] + nodes[i * w + edgeCount] * e;
if (first[n] !== edges.length || nodes.length !== n * w)
  throw Error("Incomplete heap graph");
const weak = edgeTypes.indexOf("weak"),
  internal = edgeTypes.indexOf("internal"),
  prop = edgeTypes.indexOf("property");
const ephemeron = new Uint8Array(strings.length);
for (let i = 0; i < strings.length; i++)
  if (strings[i].includes("part of key")) ephemeron[i] = 1;
function strong(j: number) {
  const t = edges[j + edgeType];
  return t !== weak && !(t === internal && ephemeron[edges[j + edgeName]]);
}
const idx = (id: number) => nodes[id * w + name];
const kind = (id: number) => types[nodes[id * w + type]];
const bytes = (id: number) => nodes[id * w + size];
const isString = (id: number) => kind(id).includes("string");

// Lengauer–Tarjan's dominator tree over exactly the strong graph, with
// iterative traversal and path compression to bound memory on multi-GB dumps.
const dfs = new Uint32Array(n),
  vertex = new Uint32Array(n + 1),
  parent = new Uint32Array(n + 1),
  stack = new Uint32Array(n + 1),
  cursor = new Uint32Array(n);
let visit = 1,
  top = 1;
dfs[0] = 1;
stack[1] = 0;
while (top) {
  const v = stack[top],
    j = first[v] + cursor[v];
  if (j >= first[v + 1]) {
    top--;
    continue;
  }
  cursor[v] += e;
  if (!strong(j)) continue;
  const child = edges[j + to] / w;
  if (dfs[child]) continue;
  dfs[child] = ++visit;
  vertex[visit] = child;
  parent[visit] = dfs[v];
  stack[++top] = child;
}
const predFirst = new Uint32Array(visit + 2);
for (let i = 1; i <= visit; i++) {
  const v = vertex[i];
  for (let j = first[v]; j < first[v + 1]; j += e)
    if (strong(j)) predFirst[dfs[edges[j + to] / w] + 1]++;
}
for (let i = 1; i < predFirst.length; i++) predFirst[i] += predFirst[i - 1];
const pred = new Uint32Array(predFirst[visit + 1]);
const write = predFirst.slice();
for (let i = 1; i <= visit; i++) {
  const v = vertex[i];
  for (let j = first[v]; j < first[v + 1]; j += e)
    if (strong(j)) pred[write[dfs[edges[j + to] / w]]++] = i;
}
const semi = new Uint32Array(visit + 1),
  label = new Uint32Array(visit + 1),
  ancestor = new Uint32Array(visit + 1),
  idom = new Uint32Array(visit + 1);
const bucket = new Uint32Array(visit + 1),
  next = new Uint32Array(visit + 1);
for (let i = 1; i <= visit; i++) {
  semi[i] = i;
  label[i] = i;
}
function evaluate(v: number) {
  if (!ancestor[v]) return label[v];
  let a = v,
    k = 0;
  while (ancestor[ancestor[a]]) {
    stack[k++] = a;
    a = ancestor[a];
  }
  while (k) {
    a = stack[--k];
    const p = ancestor[a];
    if (semi[label[p]] < semi[label[a]]) label[a] = label[p];
    ancestor[a] = ancestor[p];
  }
  return label[v];
}
for (let v = visit; v > 1; v--) {
  for (let j = predFirst[v]; j < predFirst[v + 1]; j++) {
    const candidate = semi[evaluate(pred[j])];
    if (candidate < semi[v]) semi[v] = candidate;
  }
  next[v] = bucket[semi[v]];
  bucket[semi[v]] = v;
  ancestor[v] = parent[v];
  for (let k = bucket[parent[v]]; k; k = next[k]) {
    const candidate = evaluate(k);
    idom[k] = semi[candidate] < semi[k] ? candidate : parent[v];
  }
  bucket[parent[v]] = 0;
}
for (let v = 2; v <= visit; v++) {
  if (idom[v] !== semi[v]) idom[v] = idom[idom[v]];
  if (!idom[v] || idom[v] >= v) throw Error("Invalid immediate dominator");
}
const retained = new Float64Array(visit + 1);
let stringBytes = 0,
  unreachableNonString = 0;
for (let v = 0; v < n; v++) {
  if (isString(v)) {
    if (dfs[v]) stringBytes += bytes(v);
  } else if (dfs[v]) retained[dfs[v]] = bytes(v);
  else unreachableNonString += bytes(v);
}
for (let i = visit; i > 1; i--) retained[idom[i]] += retained[i];

const props = [
  "pendingProps",
  "memoizedState",
  "stateNode",
  "source",
  "projectionId",
  "rootNodeIds",
  "selectors",
  "capabilities",
  "dataAttributes",
  "elementByNodeId",
  "projection",
  "elements",
  "tag",
  "openEnd",
  "attributes",
  "clients",
  "pendingStructs",
  "_item",
  "_map",
  "_start",
  "right",
  "left",
  "origin",
  "content",
  "clock",
  "client",
  "current",
  "child",
  "sibling",
  "alternate",
  "return",
  "componentInstance",
  "children",
  "nodeType",
  "doc",
  "sort",
  "_transaction",
  "gc",
  "linkedList",
  "parentIndex",
  "nodeById",
  "styleTokens",
  "contentNode",
  "renderScreenContent",
  "renderKey",
  "result",
  "sourceContent",
  "structurePreviewKey",
];
const propsByName = new Map(props.map((p, i) => [p, i]));
const ids = new Int16Array(strings.length).fill(-1);
for (let i = 0; i < strings.length; i++)
  ids[i] = propsByName.get(strings[i]) ?? -1;
const markers = new Uint32Array(props.length);
const known = new Set(
  "Object Array Map Set WeakMap WeakSet Promise ArrayBuffer Uint32Array Uint8Array Float64Array Window Document HTMLDocument HTMLIFrameElement HTMLDivElement HTMLElement Text NodeList EventListener Function DOMWindow CSSStyleDeclaration".split(
    " ",
  ),
);
const categories: string[] = [];
const categoryIds = new Map<string, number>();
const categoriesByNode = new Uint16Array(visit + 1);
const documents: number[] = [];
const knownNative = new Set([
  "InternalNode",
  "Detached InternalNode",
  "system / JSArrayBufferData",
  "system / ExternalStringData",
  "ArrayBufferData",
  "StringImpl",
  "StyleSheetContents",
  "CSSStyleSheet",
  "DOMTimer",
  "V8EventListener",
  "EventTarget",
  "HTMLDocument",
  "Document",
  "DOMWindow",
  "LocalDOMWindow",
]);
const namedOwners = new Set<string>();
const aggregates = new Map<
  string,
  { count: number; bytes: number; dominatedPeak: number; sample: number }
>();
for (let i = 1; i <= visit; i++) {
  const v = vertex[i],
    t = kind(v),
    raw = strings[idx(v)];
  let c = t;
  if (t === "object" || t === "native" || t === "synthetic" || t === "hidden") {
    c = known.has(raw) ? t + "/" + raw : t;
    if (t === "object") {
      for (let j = first[v]; j < first[v + 1]; j += e)
        if (edges[j + edgeType] === prop) {
          const k = ids[edges[j + edgeName]];
          if (k >= 0) markers[k] = i;
        }
      const has = (p: string) => markers[propsByName.get(p)!] === i;
      if (has("contentNode") && has("renderScreenContent") && has("renderKey"))
        c = "Design/ScreenContentEntry";
      else if (
        has("sourceContent") &&
        has("structurePreviewKey") &&
        has("projection")
      )
        c = "Design/LayerFileModel";
      else if (has("memoizedState") && has("stateNode") && has("pendingProps"))
        c = "React/Fiber";
      else if (has("projectionId") && has("rootNodeIds"))
        c = "Design/CodeLayerProjection";
      else if (has("projection") && has("elementByNodeId"))
        c = "Design/ProjectionBuild";
      else if (has("selectors") && has("capabilities") && has("dataAttributes"))
        c = "Design/CodeLayerNode";
      else if (has("tag") && has("openEnd") && has("attributes"))
        c = "Design/ParsedElement";
      else if (has("clients") && has("pendingStructs")) c = "Yjs/StructStore";
      else if (has("_item") && has("_map") && has("_start"))
        c = "Yjs/AbstractType";
      else if (has("right") && has("left") && has("origin") && has("content"))
        c = "Yjs/Item";
      else if (has("_transaction") && has("gc")) c = "Yjs/Doc";
    }
    if (
      t === "native" &&
      /^(?:Detached )?(?:HTML|DOM|SVG|CSS|Document|Window|EventListener|Text\b)/.test(
        raw,
      )
    )
      c =
        "browser/" +
        (raw.startsWith("Detached ") ? "Detached " : "") +
        (raw.includes("Document")
          ? "Document"
          : raw.includes("Window")
            ? "Window"
            : raw.includes("IFrame")
              ? "IFrame"
              : "DOM");
    if (t === "native" && c === "native" && knownNative.has(raw))
      c = "engine/" + raw;
    if (
      t === "native" &&
      /^(?:Detached )?(?:HTMLDocument|Document|DOMWindow|LocalDOMWindow)$/.test(
        raw,
      )
    )
      documents.push(i);
    if (
      t === "synthetic" &&
      /^\((?:GC roots|Global handles|Strong roots|Stack roots|Traced handles|NativeContext|DOMWrapperWorld)/.test(
        raw,
      )
    )
      c = "root/" + raw.replace(/[^A-Za-z ()]/g, "").slice(0, 35);
  }
  if (/^(Design|Yjs|React|browser)\//.test(c)) namedOwners.add(c);
  if (!categoryIds.has(c)) {
    categoryIds.set(c, categories.length);
    categories.push(c);
  }
  categoriesByNode[i] = categoryIds.get(c)!;
  if (!isString(v)) {
    const row = aggregates.get(c) ?? {
      count: 0,
      bytes: 0,
      dominatedPeak: 0,
      sample: 0,
    };
    row.count++;
    row.bytes += bytes(v);
    if (retained[i] > row.dominatedPeak) {
      row.sample = i;
      row.dominatedPeak = retained[i];
    }
    aggregates.set(c, row);
  }
}
const owners = new Uint16Array(visit + 1);
const zero = "shared or unclassified";
const byOwner = new Map<string, number>();
for (let i = 1; i <= visit; i++) {
  const c = categories[categoriesByNode[i]];
  owners[i] = namedOwners.has(c) ? categoriesByNode[i] + 1 : owners[idom[i]];
  if (!isString(vertex[i])) {
    const key = owners[i] ? categories[owners[i] - 1] : zero;
    byOwner.set(key, (byOwner.get(key) ?? 0) + bytes(vertex[i]));
  }
}
// Actual shortest strong paths are separate from dominator chains.
const parentEdge = new Uint32Array(n),
  bfs = cursor.fill(0);
bfs[0] = 1;
stack[0] = 0;
let total = 1;
for (let start = 0; start < total; start++) {
  const v = stack[start];
  for (let j = first[v]; j < first[v + 1]; j += e) {
    if (!strong(j)) continue;
    const c = edges[j + to] / w;
    if (bfs[c]) continue;
    bfs[c] = v + 1;
    parentEdge[c] = j;
    stack[total++] = c;
  }
}
if (total !== visit) throw Error("Inconsistent reachable graph");
const targets = new Set<number>();
for (const sample of [
  ...Array.from(aggregates.values(), (r) => r.sample),
  ...documents,
]) {
  let v = vertex[sample];
  while (v && !targets.has(v)) {
    targets.add(v);
    v = bfs[v] - 1;
  }
}
const sites = new Map<number, string>(),
  scripts = JSON.parse(readFileSync(scriptsPath, "utf8")),
  maps = new Map<string, SourceMap | null>();
const lf = meta.location_fields,
  locations = table("locations"),
  object = field(lf, "object_index"),
  script = field(lf, "script_id"),
  line = field(lf, "line"),
  column = field(lf, "column");
for (let j = 0; j < locations.length; j += lf.length) {
  const v = locations[j + object] / w;
  if (!targets.has(v)) continue;
  const file = scripts[locations[j + script]];
  if (!file || !/^[-\w.]+\.js$/.test(file)) continue;
  if (!maps.has(file)) {
    const map = [
      ".output/public/assets",
      "build/client/assets",
      "dist/client/assets",
    ]
      .map((d) => d + "/" + file + ".map")
      .find(existsSync);
    maps.set(
      file,
      map ? new SourceMap(JSON.parse(readFileSync(map, "utf8"))) : null,
    );
  }
  const entry = maps
    .get(file)
    ?.findEntry(locations[j + line], locations[j + column]);
  if (entry && "originalSource" in entry) {
    const parts = entry.originalSource.replaceAll("\\", "/").split("/");
    const basename = parts.at(-1);
    if (basename && /^[\w.-]+\.[cm]?[jt]sx?$/.test(basename))
      sites.set(v, basename + ":" + (entry.originalLine + 1));
  }
}
const edgeAllow = new Set([
  ...props,
  "context",
  "previous",
  "next",
  "callback",
  "memoizedProps",
  "queue",
  "lastRenderedState",
  "currentValue",
  "state",
  "value",
  "dependencies",
  "updateQueue",
  "baseState",
  "baseQueue",
  "shared",
  "pending",
  "root",
  "store",
  "set",
  "map",
  "node",
  "nodes",
  "cache",
  "fiber",
  "effect",
  "create",
  "destroy",
  "cleanup",
  "listener",
  "listeners",
  "events",
  "_observers",
  "_eventHandler",
  "type",
  "fields",
  "table",
  "key",
  "onUpdate",
  "lastEffect",
  "inst",
]);
function pathTo(i: number) {
  let v = vertex[i];
  const path = [];
  while (v) {
    const j = parentEdge[v],
      p = bfs[v] - 1,
      k = edgeTypes[edges[j + edgeType]],
      raw = strings[edges[j + edgeName]];
    const key =
      (k === "property" || k === "context" || k === "internal") &&
      edgeAllow.has(raw)
        ? raw
        : k;
    path.push(
      categories[categoriesByNode[dfs[p]]] +
        "." +
        key +
        (sites.has(p) ? " @ " + sites.get(p) : ""),
    );
    v = p;
  }
  return path.reverse();
}
const documentPaths = new Map<
  string,
  { count: number; maximumDominatedNonStringBytes: number }
>();
for (const sample of documents) {
  const key = JSON.stringify([
    categories[categoriesByNode[sample]],
    pathTo(sample),
  ]);
  const row = documentPaths.get(key) ?? {
    count: 0,
    maximumDominatedNonStringBytes: 0,
  };
  row.count++;
  row.maximumDominatedNonStringBytes = Math.max(
    row.maximumDominatedNonStringBytes,
    retained[sample],
  );
  documentPaths.set(key, row);
}
const rows = Array.from(aggregates, ([label, { sample, ...rest }]) => ({
  label,
  ...rest,
  path: pathTo(sample),
})).sort((a, b) => b.bytes - a.bytes);
console.log(
  JSON.stringify(
    {
      reachableNodes: visit,
      nodeCount: n,
      strongNonStringBytes: retained[1],
      strongStringBytes: stringBytes,
      unreachableNonString,
      mappedSites: sites.size,
      documentOwnerPaths: Array.from(documentPaths, ([key, row]) => ({
        category: JSON.parse(key)[0],
        path: JSON.parse(key)[1],
        ...row,
      }))
        .sort(
          (a, b) =>
            b.maximumDominatedNonStringBytes - a.maximumDominatedNonStringBytes,
        )
        .slice(0, 30),
      rows,
      exclusiveDominatorBytes: Object.fromEntries(byOwner),
    },
    null,
    2,
  ),
);
