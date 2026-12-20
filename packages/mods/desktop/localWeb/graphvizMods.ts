import { required } from "../required.ts";
import type { LocalWebMod } from "./types.ts";

export interface ParsedEdge {
  readonly from: string;
  readonly to: string;
  readonly directed: boolean;
}

function stripPort(nodeId: string): string {
  const idx = nodeId.indexOf(":");
  return idx >= 0 ? nodeId.slice(0, idx) : nodeId;
}

// Parses a Graphviz SVG edge <title> such as "a0->a1", "a0:e->a1:w", or "a0--a1".
export function parseGraphvizEdgeTitle(title: string): ParsedEdge | null {
  const directedIdx = title.indexOf("->");
  if (directedIdx > 0) {
    const from = stripPort(title.slice(0, directedIdx).trim());
    const to = stripPort(title.slice(directedIdx + 2).trim());
    return from && to ? { from, to, directed: true } : null;
  }
  const undirectedIdx = title.indexOf("--");
  if (undirectedIdx > 0) {
    const from = stripPort(title.slice(0, undirectedIdx).trim());
    const to = stripPort(title.slice(undirectedIdx + 2).trim());
    return from && to ? { from, to, directed: false } : null;
  }
  return null;
}

export function computeReachableBranch(
  startNode: string,
  edges: readonly ParsedEdge[],
): {
  readonly nodes: ReadonlySet<string>;
  readonly edgeIndices: ReadonlySet<number>;
} {
  const adj = new Map<string, { to: string; index: number }[]>();
  const add = (from: string, to: string, index: number) => {
    let list = adj.get(from);
    if (!list) {
      list = [];
      adj.set(from, list);
    }
    list.push({ to, index });
  };
  edges.forEach((edge, index) => {
    add(edge.from, edge.to, index);
    if (!edge.directed) add(edge.to, edge.from, index);
  });

  const visited = new Set<string>([startNode]);
  const edgeIndices = new Set<number>();
  const queue = [startNode];
  while (queue.length > 0) {
    const cur = required(queue.shift());
    for (const next of adj.get(cur) ?? []) {
      edgeIndices.add(next.index);
      if (!visited.has(next.to)) {
        visited.add(next.to);
        queue.push(next.to);
      }
    }
  }
  return { nodes: visited, edgeIndices };
}

export function computeShortestDirectedRoute(
  startNode: string,
  targetNode: string,
  edges: readonly ParsedEdge[],
): {
  readonly nodes: readonly string[];
  readonly edgeIndices: readonly number[];
} | null {
  if (startNode === targetNode) return { nodes: [startNode], edgeIndices: [] };
  const adj = new Map<string, { to: string; index: number }[]>();
  const add = (from: string, to: string, index: number) => {
    let list = adj.get(from);
    if (!list) {
      list = [];
      adj.set(from, list);
    }
    list.push({ to, index });
  };
  edges.forEach((edge, index) => {
    add(edge.from, edge.to, index);
    if (!edge.directed) add(edge.to, edge.from, index);
  });

  const visited = new Set<string>([startNode]);
  const parent = new Map<string, { prev: string; edgeIndex: number }>();
  const queue = [startNode];
  while (queue.length > 0) {
    const cur = required(queue.shift());
    if (cur === targetNode) {
      const nodes: string[] = [targetNode];
      const edgeIndices: number[] = [];
      let step = targetNode;
      while (step !== startNode) {
        const info = required(parent.get(step));
        edgeIndices.push(info.edgeIndex);
        step = info.prev;
        nodes.push(step);
      }
      nodes.reverse();
      edgeIndices.reverse();
      return { nodes, edgeIndices };
    }
    for (const next of adj.get(cur) ?? []) {
      if (!visited.has(next.to)) {
        visited.add(next.to);
        parent.set(next.to, { prev: cur, edgeIndex: next.index });
        queue.push(next.to);
      }
    }
  }
  return null;
}

const GRAPHVIZ_SHARED_STYLE = String.raw`
  #review svg g.an-gv-dim { opacity: 0.14 !important; transition: opacity 120ms ease; }
  #review svg g.an-gv-focus, #review svg g.an-gv-root, #review svg g.an-gv-route-node { opacity: 1 !important; }
  #review svg g.an-gv-root ellipse, #review svg g.an-gv-root polygon, #review svg g.an-gv-root path {
    stroke: #2563eb !important;
    stroke-width: 2.5px !important;
  }
  #review svg g.an-gv-route-node ellipse, #review svg g.an-gv-route-node polygon, #review svg g.an-gv-route-node path {
    stroke: #d97706 !important;
    stroke-width: 2.6px !important;
  }
  #review svg g.an-gv-route-edge path { stroke: #d97706 !important; stroke-width: 2.6px !important; }
  #review svg g.an-gv-route-edge polygon { stroke: #d97706 !important; fill: #d97706 !important; }
  #review.an-gv-picking svg g.node { cursor: crosshair !important; }
  #an-gv-context-menu {
    position: fixed;
    z-index: 100000;
    min-width: 170px;
    background: #1f2329;
    color: #f3f4f6;
    border: 1px solid rgba(255,255,255,.14);
    border-radius: 8px;
    padding: 4px;
    box-shadow: 0 12px 32px rgba(0,0,0,.38);
    font: 13px/1.4 system-ui,-apple-system,sans-serif;
  }
  #an-gv-context-menu button {
    display: block;
    width: 100%;
    text-align: left;
    background: transparent;
    color: inherit;
    border: none;
    border-radius: 6px;
    padding: 7px 10px;
    cursor: pointer;
    font: inherit;
  }
  #an-gv-context-menu button:hover { background: #2563eb; color: #fff; }
  #review.an-gv-has-banner { padding-top: 44px; box-sizing: border-box; }
  #an-gv-banner {
    position: absolute;
    top: 8px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 99999;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border-radius: 9px;
    background: #1f2329;
    color: #f3f4f6;
    border: 1px solid rgba(255,255,255,.14);
    box-shadow: 0 8px 22px rgba(0,0,0,.28);
    font: 500 12px/1.4 system-ui,-apple-system,sans-serif;
    white-space: nowrap;
  }
  #an-gv-banner button {
    padding: 4px 9px;
    border-radius: 6px;
    border: 1px solid rgba(255,255,255,.2);
    background: rgba(255,255,255,.08);
    color: #f3f4f6;
    cursor: pointer;
    font: 500 11px system-ui,sans-serif;
  }
  #an-gv-banner button:hover { background: rgba(255,255,255,.16); }
`;

const GRAPHVIZ_COMMON_RUNTIME = String.raw`
  function ensureHost() {
    if (window.__anGraphvizHost) return window.__anGraphvizHost;
    const actions = [];
    let activeCleanup = null;

    function stripPort(id) {
      const i = id.indexOf(":");
      return i >= 0 ? id.slice(0, i) : id;
    }
    function parseEdge(title) {
      const di = title.indexOf("->");
      if (di > 0) return { from: stripPort(title.slice(0, di).trim()), to: stripPort(title.slice(di + 2).trim()), directed: true };
      const ui = title.indexOf("--");
      if (ui > 0) return { from: stripPort(title.slice(0, ui).trim()), to: stripPort(title.slice(ui + 2).trim()), directed: false };
      return null;
    }
    function readGraph() {
      const svg = document.querySelector("#review svg");
      if (!svg) return null;
      const nodeEls = new Map();
      for (const g of svg.querySelectorAll("g.node")) {
        const title = g.querySelector("title")?.textContent?.trim();
        if (title) nodeEls.set(stripPort(title), g);
      }
      const edges = [];
      for (const g of svg.querySelectorAll("g.edge")) {
        const title = g.querySelector("title")?.textContent?.trim() || "";
        const parsed = parseEdge(title);
        if (parsed) edges.push({ ...parsed, el: g });
      }
      return { svg, nodeEls, edges };
    }
    function hideMenu() {
      const m = document.getElementById("an-gv-context-menu");
      if (m) m.remove();
    }
    function hideBanner() {
      const b = document.getElementById("an-gv-banner");
      if (b) b.remove();
      const review = document.getElementById("review");
      if (review) review.classList.remove("an-gv-has-banner");
    }
    function clearHighlights() {
      if (activeCleanup) { const fn = activeCleanup; activeCleanup = null; fn(); }
      const review = document.getElementById("review");
      if (review) review.classList.remove("an-gv-picking");
      for (const el of document.querySelectorAll("#review svg g.node, #review svg g.edge, #review svg g.cluster")) {
        el.classList.remove("an-gv-dim", "an-gv-focus", "an-gv-root", "an-gv-route-node", "an-gv-route-edge");
      }
      hideBanner();
    }
    function showBanner(text) {
      hideBanner();
      const bar = document.createElement("div");
      bar.id = "an-gv-banner";
      bar.setAttribute("role", "status");
      const span = document.createElement("span");
      span.textContent = text;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Clear (Esc)";
      btn.onclick = clearHighlights;
      bar.append(span, btn);
      const review = document.getElementById("review");
      if (review) {
        if (getComputedStyle(review).position === "static") review.style.position = "relative";
        review.classList.add("an-gv-has-banner");
        review.append(bar);
      } else {
        document.body.append(bar);
      }
    }

    document.addEventListener("contextmenu", (e) => {
      const target = e.target;
      const nodeEl = target && target.closest ? target.closest("#review svg g.node") : null;
      if (!nodeEl || !actions.length) { hideMenu(); return; }
      const nodeId = stripPort(nodeEl.querySelector("title")?.textContent?.trim() || "");
      if (!nodeId) return;
      e.preventDefault();
      e.stopPropagation();
      hideMenu();
      const menu = document.createElement("div");
      menu.id = "an-gv-context-menu";
      menu.setAttribute("role", "menu");
      const header = document.createElement("div");
      header.textContent = nodeId;
      header.style.cssText = "padding:4px 10px 6px;font-size:11px;color:#9ca3af;border-bottom:1px solid rgba(255,255,255,.1);margin-bottom:4px;";
      menu.append(header);
      for (const act of actions) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("role", "menuitem");
        btn.textContent = act.label;
        btn.onclick = (ev) => {
          ev.stopPropagation();
          hideMenu();
          act.run(nodeId);
        };
        menu.append(btn);
      }
      menu.style.left = Math.min(e.clientX, window.innerWidth - 190) + "px";
      menu.style.top = Math.min(e.clientY, window.innerHeight - 120) + "px";
      document.body.append(menu);
    }, true);

    document.addEventListener("click", (e) => {
      const m = document.getElementById("an-gv-context-menu");
      if (m && !m.contains(e.target)) hideMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        hideMenu();
        clearHighlights();
      }
    });

    window.__anGraphvizHost = {
      actions,
      readGraph,
      stripPort,
      clearHighlights,
      showBanner,
      setCleanup(fn) { activeCleanup = fn; },
    };
    return window.__anGraphvizHost;
  }
`;

const TRACE_BRANCH_SCRIPT = String.raw`(() => {
  if (window.__anGraphvizTraceBranch) return;
  window.__anGraphvizTraceBranch = true;
  ${GRAPHVIZ_COMMON_RUNTIME}
  const host = ensureHost();

  function traceFrom(startNode) {
    host.clearHighlights();
    const g = host.readGraph();
    if (!g || !g.nodeEls.has(startNode)) return;
    const adj = new Map();
    const add = (from, to, idx) => {
      let list = adj.get(from);
      if (!list) { list = []; adj.set(from, list); }
      list.push({ to, idx });
    };
    g.edges.forEach((edge, idx) => {
      add(edge.from, edge.to, idx);
      if (!edge.directed) add(edge.to, edge.from, idx);
    });
    const reachable = new Set([startNode]);
    const reachEdges = new Set();
    const queue = [startNode];
    while (queue.length) {
      const cur = queue.shift();
      for (const next of adj.get(cur) || []) {
        reachEdges.add(next.idx);
        if (!reachable.has(next.to)) {
          reachable.add(next.to);
          queue.push(next.to);
        }
      }
    }
    for (const [id, el] of g.nodeEls) {
      if (id === startNode) el.classList.add("an-gv-root");
      else if (reachable.has(id)) el.classList.add("an-gv-focus");
      else el.classList.add("an-gv-dim");
    }
    g.edges.forEach((edge, idx) => {
      if (reachEdges.has(idx)) edge.el.classList.add("an-gv-focus");
      else edge.el.classList.add("an-gv-dim");
    });
    host.showBanner('Tracing branch from "' + startNode + '" (' + reachable.size + " nodes, " + reachEdges.size + " edges)");
  }

  window.__anGraphvizTraceFrom = traceFrom;
  host.actions.push({ id: "trace-branch", label: "Trace branch", run: traceFrom });
})();`;

const SHORTEST_ROUTE_SCRIPT = String.raw`(() => {
  if (window.__anGraphvizShortestRoute) return;
  window.__anGraphvizShortestRoute = true;
  ${GRAPHVIZ_COMMON_RUNTIME}
  const host = ensureHost();

  function highlightShortestRoute(startNode, targetNode) {
    host.clearHighlights();
    const g = host.readGraph();
    if (!g || !g.nodeEls.has(startNode) || !g.nodeEls.has(targetNode)) return;
    const adj = new Map();
    const add = (from, to, idx) => {
      let list = adj.get(from);
      if (!list) { list = []; adj.set(from, list); }
      list.push({ to, idx });
    };
    g.edges.forEach((edge, idx) => {
      add(edge.from, edge.to, idx);
      if (!edge.directed) add(edge.to, edge.from, idx);
    });

    const visited = new Set([startNode]);
    const parent = new Map();
    const queue = [startNode];
    let found = startNode === targetNode;
    while (queue.length && !found) {
      const cur = queue.shift();
      for (const next of adj.get(cur) || []) {
        if (!visited.has(next.to)) {
          visited.add(next.to);
          parent.set(next.to, { prev: cur, idx: next.idx });
          if (next.to === targetNode) { found = true; break; }
          queue.push(next.to);
        }
      }
    }

    if (!found) {
      for (const [id, el] of g.nodeEls) {
        if (id === startNode) el.classList.add("an-gv-root");
        else if (id === targetNode) el.classList.add("an-gv-route-node");
        else el.classList.add("an-gv-dim");
      }
      g.edges.forEach((edge) => edge.el.classList.add("an-gv-dim"));
      host.showBanner('No directed route from "' + startNode + '" to "' + targetNode + '"');
      return;
    }

    const pathNodes = [targetNode];
    const pathEdges = new Set();
    let step = targetNode;
    while (step !== startNode) {
      const info = parent.get(step);
      pathEdges.add(info.idx);
      step = info.prev;
      pathNodes.push(step);
    }
    pathNodes.reverse();
    const pathSet = new Set(pathNodes);
    for (const [id, el] of g.nodeEls) {
      if (id === startNode) el.classList.add("an-gv-root");
      else if (pathSet.has(id)) el.classList.add("an-gv-route-node");
      else el.classList.add("an-gv-dim");
    }
    g.edges.forEach((edge, idx) => {
      if (pathEdges.has(idx)) edge.el.classList.add("an-gv-route-edge");
      else edge.el.classList.add("an-gv-dim");
    });
    const edgeCount = pathEdges.size;
    host.showBanner(pathNodes.join(" -> ") + " (" + edgeCount + " " + (edgeCount === 1 ? "edge" : "edges") + ")");
  }

  function startRouteFrom(startNode) {
    host.clearHighlights();
    const g = host.readGraph();
    if (!g || !g.nodeEls.has(startNode)) return;
    g.nodeEls.get(startNode).classList.add("an-gv-root");
    const review = document.getElementById("review");
    if (review) review.classList.add("an-gv-picking");
    host.showBanner('Click a destination node for shortest route from "' + startNode + '"');

    const onPick = (e) => {
      const nodeEl = e.target && e.target.closest ? e.target.closest("#review svg g.node") : null;
      if (!nodeEl) return;
      const targetId = host.stripPort(nodeEl.querySelector("title")?.textContent?.trim() || "");
      if (!targetId) return;
      e.preventDefault();
      e.stopPropagation();
      highlightShortestRoute(startNode, targetId);
    };
    document.addEventListener("click", onPick, true);
    host.setCleanup(() => {
      document.removeEventListener("click", onPick, true);
    });
  }

  window.__anGraphvizShortestRouteRun = highlightShortestRoute;
  host.actions.push({ id: "shortest-route", label: "Shortest route", run: startRouteFrom });
})();`;

export const graphvizMods: readonly LocalWebMod[] = [
  {
    id: "trace-branch",
    name: "Trace branch",
    description:
      "Right-click any rendered node to dim unreachable nodes without rewriting your DOT source. Press Escape to clear.",
    style: GRAPHVIZ_SHARED_STYLE,
    script: TRACE_BRANCH_SCRIPT,
  },
  {
    id: "shortest-route",
    name: "Shortest route",
    description:
      "Right-click a start node and pick a destination to highlight the fewest directed edges between them. Press Escape to clear.",
    style: GRAPHVIZ_SHARED_STYLE,
    script: SHORTEST_ROUTE_SCRIPT,
  },
];
