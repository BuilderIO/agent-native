// Adapted from mods/vscode/vscode-pr-map for signed RSCode v1.151.0.6 via its native VS Code extension host.

export const RSCODE_PR_MAP_MOD_ID = "pr-map";
export const RSCODE_PR_MAP_EXTENSION_ID = "agent-native.rscode-pr-map";

export const rscodePrMapPackageJson = {
  name: "rscode-pr-map",
  publisher: "agent-native",
  displayName: "Pull Request Map",
  description:
    "See every changed file as a treemap tile grouped by folder and zoom straight into its diff.",
  version: "1.0.0",
  engines: { vscode: "^1.90.0" },
  main: "./extension.js",
  capabilities: { untrustedWorkspaces: { supported: true } },
  activationEvents: [
    "onCommand:rscodePrMap.open",
    "onCommand:rscodePrMap.toggleReviewed",
    "onCommand:rscodePrMap.nextUnreviewed",
    "onCommand:rscodePrMap.prevUnreviewed",
  ],
  contributes: {
    commands: [
      {
        command: "rscodePrMap.open",
        title: "Open Comparison",
        category: "Pull Request Map",
      },
      {
        command: "rscodePrMap.toggleReviewed",
        title: "Mark File Reviewed",
        category: "Pull Request Map",
      },
      {
        command: "rscodePrMap.nextUnreviewed",
        title: "Next Unreviewed File",
        category: "Pull Request Map",
      },
      {
        command: "rscodePrMap.prevUnreviewed",
        title: "Previous Unreviewed File",
        category: "Pull Request Map",
      },
    ],
    keybindings: [
      {
        command: "rscodePrMap.open",
        mac: "ctrl+cmd+m",
        key: "ctrl+alt+m",
        when: "!terminalFocus",
      },
      {
        command: "rscodePrMap.toggleReviewed",
        mac: "alt+cmd+r",
        key: "alt+ctrl+r",
        when: "!terminalFocus && !findInputFocussed",
      },
      {
        command: "rscodePrMap.nextUnreviewed",
        mac: "alt+]",
        key: "alt+]",
        when: "!terminalFocus && !findInputFocussed",
      },
      {
        command: "rscodePrMap.prevUnreviewed",
        mac: "alt+[",
        key: "alt+[",
        when: "!terminalFocus && !findInputFocussed",
      },
    ],
  },
} as const;

const prMapWebviewHtmlTemplate = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-__NONCE__';" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Pull Request Map</title>
<style>
  :root {
    --bg: var(--vscode-editor-background, Canvas);
    --fg: var(--vscode-editor-foreground, CanvasText);
    --muted: var(--vscode-descriptionForeground, GrayText);
    --surface: var(--vscode-sideBar-background, color-mix(in srgb, var(--bg) 94%, var(--fg)));
    --border: var(--vscode-panel-border, color-mix(in srgb, var(--fg) 16%, transparent));
    --accent: var(--vscode-focusBorder, var(--vscode-button-background, Highlight));
    --accent-fg: var(--vscode-button-foreground, HighlightText);
    --input-bg: var(--vscode-input-background, color-mix(in srgb, var(--fg) 8%, var(--bg)));
    --input-fg: var(--vscode-input-foreground, var(--fg));
    --input-border: var(--vscode-input-border, var(--border));
    --add: var(--vscode-gitDecoration-addedResourceForeground, var(--vscode-terminal-ansiGreen, oklch(0.73 0.16 148)));
    --del: var(--vscode-gitDecoration-deletedResourceForeground, var(--vscode-terminal-ansiRed, oklch(0.66 0.19 24)));
    --mod: var(--vscode-gitDecoration-modifiedResourceForeground, var(--vscode-terminal-ansiYellow, oklch(0.78 0.14 82)));
    --font-ui: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif);
    --font-mono: var(--vscode-editor-font-family, ui-monospace, SFMono-Regular, Menlo, monospace);
  }
  body.vscode-light {
    --add: var(--vscode-gitDecoration-addedResourceForeground, var(--vscode-terminal-ansiGreen, oklch(0.51 0.15 148)));
    --del: var(--vscode-gitDecoration-deletedResourceForeground, var(--vscode-terminal-ansiRed, oklch(0.53 0.2 24)));
    --mod: var(--vscode-gitDecoration-modifiedResourceForeground, var(--vscode-terminal-ansiYellow, oklch(0.56 0.14 82)));
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: var(--bg); color: var(--fg); font-family: var(--font-ui);
    font-size: 12.5px; overflow: hidden; user-select: none;
  }
  .shell { display: flex; flex-direction: column; height: 100vh; }
  .toolbar {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 14px; border-bottom: 1px solid var(--border);
    background: var(--surface); flex: 0 0 auto; flex-wrap: wrap;
  }
  .title-block { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
  .title { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 340px; }
  .subtitle { color: var(--muted); font-size: 11.5px; white-space: nowrap; }
  .stats { display: inline-flex; align-items: center; gap: 6px; font-family: var(--font-mono); font-size: 11.5px; }
  .stat-add { color: var(--add); font-weight: 600; }
  .stat-del { color: var(--del); font-weight: 600; }
  .spacer { flex: 1 1 auto; }
  .search-wrap { position: relative; display: flex; align-items: center; }
  .search {
    width: 210px; height: 26px; padding: 0 8px; border-radius: 5px;
    border: 1px solid var(--input-border); background: var(--input-bg);
    color: var(--input-fg); font: inherit; font-size: 12px; outline: none;
  }
  .search:focus { border-color: var(--accent); }
  .progress-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 3px 9px; border-radius: 999px; border: 1px solid var(--border);
    font-size: 11.5px; color: var(--muted); background: var(--bg);
  }
  .progress-pill strong { color: var(--fg); font-weight: 600; }
  .btn {
    height: 26px; padding: 0 9px; border-radius: 5px; border: 1px solid var(--border);
    background: transparent; color: var(--fg); font: inherit; font-size: 11.5px;
    cursor: pointer; display: inline-flex; align-items: center; gap: 5px;
  }
  .btn:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .btn.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .btn-primary { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); font-weight: 500; }
  .btn-primary:hover { filter: brightness(1.08); background: var(--accent); }
  .symbols-bar {
    display: flex; align-items: center; gap: 6px; padding: 6px 14px;
    border-bottom: 1px solid var(--border); background: var(--bg);
    font-size: 11.5px; flex: 0 0 auto; overflow-x: auto;
  }
  .symbols-bar[hidden] { display: none; }
  .sym-label { color: var(--muted); white-space: nowrap; }
  .sym-chip {
    padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border);
    background: var(--surface); color: var(--fg); font-family: var(--font-mono);
    font-size: 11px; cursor: pointer; white-space: nowrap;
  }
  .sym-chip:hover { border-color: var(--accent); }
  .sym-chip.active { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
  .main { display: flex; flex: 1 1 auto; min-height: 0; }
  .map-viewport { flex: 1 1 auto; position: relative; overflow: hidden; padding: 12px; }
  .map-stage { position: relative; width: 100%; height: 100%; }
  .folder-group {
    position: absolute; border: 1px solid var(--border); border-radius: 8px;
    background: var(--surface); overflow: hidden; display: flex; flex-direction: column;
  }
  .folder-head {
    height: 24px; padding: 0 8px; display: flex; align-items: center; justify-content: space-between;
    font-size: 11px; font-weight: 600; color: var(--muted);
    border-bottom: 1px solid var(--border); flex: 0 0 auto; gap: 6px;
  }
  .folder-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .folder-body { position: relative; flex: 1 1 auto; min-height: 0; }
  .tile {
    position: absolute; border-radius: 6px; border: 1px solid var(--border);
    background: var(--bg); padding: 7px 8px; cursor: pointer; overflow: hidden;
    display: flex; flex-direction: column; gap: 4px;
    transition: border-color 90ms ease, opacity 90ms ease;
  }
  .tile:hover, .tile.focused { border-color: var(--accent); z-index: 4; }
  .tile.focused { box-shadow: 0 0 0 1px var(--accent); }
  .tile.reviewed { opacity: 0.56; }
  .tile.dimmed { opacity: 0.22; }
  .tile.matched { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
  .tile-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
  .tile-name { font-weight: 600; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tile-counts { font-family: var(--font-mono); font-size: 10.5px; white-space: nowrap; display: inline-flex; gap: 4px; }
  .tile-bar { height: 3px; border-radius: 999px; overflow: hidden; display: flex; background: color-mix(in srgb, var(--fg) 14%, transparent); flex: 0 0 auto; }
  .tile-bar-del { background: var(--del); height: 100%; }
  .tile-bar-add { background: var(--add); height: 100%; }
  .tile-preview {
    font-family: var(--font-mono); font-size: 10px; line-height: 1.35;
    overflow: hidden; flex: 1 1 auto; opacity: 0.85;
  }
  .tile-preview .pv-line { white-space: pre; overflow: hidden; text-overflow: ellipsis; }
  .tile-preview .pv-add { color: var(--add); }
  .tile-preview .pv-del { color: var(--del); }
  .tile-badges { display: flex; align-items: center; gap: 5px; margin-top: auto; font-size: 10.5px; color: var(--muted); }
  .badge-reviewed { color: var(--add); font-weight: 600; }
  .badge-note { color: var(--mod); font-weight: 600; }
  .inspector {
    width: 272px; border-left: 1px solid var(--border); background: var(--surface);
    padding: 12px; display: flex; flex-direction: column; gap: 10px; flex: 0 0 auto;
    overflow-y: auto;
  }
  .inspector h3 { margin: 0; font-size: 12.5px; word-break: break-all; }
  .inspector-meta { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 11.5px; }
  .inspector-actions { display: flex; gap: 6px; flex-wrap: wrap; }
  .note-label { font-size: 11px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
  .note-box {
    width: 100%; min-height: 92px; resize: vertical; padding: 8px; border-radius: 6px;
    border: 1px solid var(--input-border); background: var(--input-bg);
    color: var(--input-fg); font-family: var(--font-ui); font-size: 12px; outline: none;
  }
  .note-box:focus { border-color: var(--accent); }
  .kbd-hint { margin-top: auto; font-size: 11px; color: var(--muted); line-height: 1.5; border-top: 1px solid var(--border); padding-top: 8px; }
  .empty { display: grid; place-items: center; height: 100%; color: var(--muted); text-align: center; padding: 24px; }
</style>
</head>
<body>
<div class="shell">
  <div class="toolbar">
    <div class="title-block">
      <span class="title" id="cmp-title">Pull Request Map</span>
      <span class="subtitle" id="cmp-sub"></span>
    </div>
    <div class="stats" id="cmp-stats"></div>
    <div class="spacer"></div>
    <div class="search-wrap">
      <input class="search" id="search" type="search" placeholder="Filter files or added symbols (/)" aria-label="Filter files or added symbols" />
    </div>
    <span class="progress-pill" id="progress-pill"><strong>0 / 0</strong> reviewed</span>
    <button class="btn" id="btn-next" title="Next unreviewed file (Alt+])">Next unreviewed</button>
    <button class="btn" id="btn-change" title="Open another comparison">Change…</button>
  </div>
  <div class="symbols-bar" id="symbols-bar" hidden>
    <span class="sym-label">Added symbols:</span>
    <div id="symbols-list" style="display:flex;gap:6px;"></div>
  </div>
  <div class="main">
    <div class="map-viewport">
      <div class="map-stage" id="stage"></div>
    </div>
    <aside class="inspector" id="inspector">
      <div class="empty">Select a file tile to inspect or press Enter to open its diff.</div>
    </aside>
  </div>
</div>
<script nonce="__NONCE__">
(() => {
  const api = acquireVsCodeApi();
  let state = { comparison: null, reviewed: {}, notes: {}, selectedPath: null, filter: "", symbol: "" };

  const stage = document.getElementById("stage");
  const inspector = document.getElementById("inspector");
  const searchInput = document.getElementById("search");
  const titleEl = document.getElementById("cmp-title");
  const subEl = document.getElementById("cmp-sub");
  const statsEl = document.getElementById("cmp-stats");
  const progressEl = document.getElementById("progress-pill");
  const symbolsBar = document.getElementById("symbols-bar");
  const symbolsList = document.getElementById("symbols-list");

  function squarify(items, x, y, w, h) {
    if (!items.length || w <= 0 || h <= 0) return [];
    const total = items.reduce((s, it) => s + Math.max(1, it.weight), 0);
    const rects = [];
    const sorted = items.slice().sort((a, b) => b.weight - a.weight);
    let cx = x, cy = y, cw = w, ch = h, remTotal = total;
    let idx = 0;
    while (idx < sorted.length) {
      const horiz = cw >= ch;
      const side = horiz ? ch : cw;
      let row = [];
      let rowWeight = 0;
      let bestWorst = Infinity;
      while (idx < sorted.length) {
        const candidate = sorted[idx];
        const nextWeight = rowWeight + Math.max(1, candidate.weight);
        const areaScale = (cw * ch) / Math.max(1, remTotal);
        const stripLen = (nextWeight * areaScale) / Math.max(1, side);
        let worst = 0;
        for (const it of [...row, candidate]) {
          const itemArea = Math.max(1, it.weight) * areaScale;
          const itemLen = itemArea / Math.max(1, stripLen);
          const ratio = Math.max(stripLen / Math.max(1, itemLen), itemLen / Math.max(1, stripLen));
          if (ratio > worst) worst = ratio;
        }
        if (row.length > 0 && worst > bestWorst) break;
        row.push(candidate);
        rowWeight = nextWeight;
        bestWorst = worst;
        idx++;
      }
      const frac = rowWeight / Math.max(1, remTotal);
      if (horiz) {
        const rw = cw * frac;
        let ry = cy;
        for (const it of row) {
          const ih = ch * (Math.max(1, it.weight) / Math.max(1, rowWeight));
          rects.push({ item: it, x: cx, y: ry, w: rw, h: ih });
          ry += ih;
        }
        cx += rw; cw -= rw;
      } else {
        const rh = ch * frac;
        let rx = cx;
        for (const it of row) {
          const iw = cw * (Math.max(1, it.weight) / Math.max(1, rowWeight));
          rects.push({ item: it, x: rx, y: cy, w: iw, h: rh });
          rx += iw;
        }
        cy += rh; ch -= rh;
      }
      remTotal -= rowWeight;
    }
    return rects;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function matchesFilter(file) {
    const q = state.filter.trim().toLowerCase();
    const sym = state.symbol.trim();
    if (sym) {
      const hasSym = (file.addedLines || []).some((l) => l.includes(sym));
      if (!hasSym) return false;
    }
    if (!q) return true;
    if (file.path.toLowerCase().includes(q)) return true;
    return (file.addedLines || []).some((l) => l.toLowerCase().includes(q));
  }

  function renderInspector() {
    const cmp = state.comparison;
    const file = cmp && cmp.files.find((f) => f.path === state.selectedPath);
    if (!file) {
      inspector.innerHTML = '<div class="empty">Click any tile to inspect and open its native diff in RSCode.</div>';
      return;
    }
    const isRev = Boolean(state.reviewed[file.path]);
    const note = state.notes[file.path] || "";
    inspector.innerHTML =
      "<h3>" + escapeHtml(file.path) + "</h3>" +
      '<div class="inspector-meta">' +
      "<span>Status: <strong>" + escapeHtml(file.status) + "</strong></span>" +
      '<span class="stat-add">+' + file.added + "</span>" +
      '<span class="stat-del">-' + file.removed + "</span>" +
      "</div>" +
      '<div class="inspector-actions">' +
      '<button class="btn btn-primary" id="ins-open">Open diff</button>' +
      '<button class="btn ' + (isRev ? "active" : "") + '" id="ins-rev">' + (isRev ? "Reviewed ✓" : "Mark reviewed") + "</button>" +
      "</div>" +
      '<div class="note-label">Local review note</div>' +
      '<textarea class="note-box" id="ins-note" placeholder="Keep a private note for this file on your Mac…">' + escapeHtml(note) + "</textarea>" +
      '<div style="display:flex;justify-content:flex-end;"><button class="btn" id="ins-save-note">Save Local Note</button></div>' +
      '<div class="kbd-hint"><strong>Enter</strong> open diff · <strong>R</strong> toggle reviewed<br /><strong>N</strong> / <strong>P</strong> next/prev unreviewed · <strong>/</strong> filter</div>';
    document.getElementById("ins-open").addEventListener("click", () => {
      api.postMessage({ type: "openDiff", path: file.path });
    });
    document.getElementById("ins-rev").addEventListener("click", () => {
      api.postMessage({ type: "toggleReviewed", path: file.path });
    });
    document.getElementById("ins-save-note").addEventListener("click", () => {
      const val = document.getElementById("ins-note").value;
      api.postMessage({ type: "saveNote", path: file.path, note: val });
    });
  }

  function render() {
    const cmp = state.comparison;
    if (!cmp) {
      stage.innerHTML = '<div class="empty">Loading comparison…</div>';
      return;
    }
    titleEl.textContent = cmp.label;
    subEl.textContent = cmp.subtitle;
    const totalAdd = cmp.files.reduce((s, f) => s + f.added, 0);
    const totalDel = cmp.files.reduce((s, f) => s + f.removed, 0);
    statsEl.innerHTML =
      "<span>" + cmp.files.length + " files</span>" +
      '<span class="stat-add">+' + totalAdd + "</span>" +
      '<span class="stat-del">-' + totalDel + "</span>";
    const revCount = cmp.files.filter((f) => state.reviewed[f.path]).length;
    progressEl.innerHTML = "<strong>" + revCount + " / " + cmp.files.length + "</strong> reviewed";

    if (cmp.symbols && cmp.symbols.length) {
      symbolsBar.hidden = false;
      symbolsList.innerHTML = "";
      for (const s of cmp.symbols) {
        const b = document.createElement("button");
        b.className = "sym-chip" + (state.symbol === s.symbol ? " active" : "");
        b.textContent = s.symbol + " (" + s.count + ")";
        b.addEventListener("click", () => {
          state.symbol = state.symbol === s.symbol ? "" : s.symbol;
          render();
        });
        symbolsList.appendChild(b);
      }
    } else {
      symbolsBar.hidden = true;
    }

    if (!cmp.files.length) {
      stage.innerHTML = '<div class="empty">No changed files in this comparison.</div>';
      renderInspector();
      return;
    }

    const rect = stage.getBoundingClientRect();
    const W = Math.max(320, rect.width);
    const H = Math.max(240, rect.height);
    const byFolder = new Map();
    for (const f of cmp.files) {
      if (!byFolder.has(f.folder)) byFolder.set(f.folder, []);
      byFolder.get(f.folder).push(f);
    }
    const folderItems = Array.from(byFolder.entries()).map(([folder, files]) => ({
      folder,
      files,
      weight: files.reduce((s, f) => s + Math.max(4, f.changes), 0),
    }));
    const folderRects = squarify(folderItems, 0, 0, W, H);
    const hasFilter = Boolean(state.filter.trim() || state.symbol.trim());

    stage.innerHTML = "";
    const GAP = 6;
    for (const fr of folderRects) {
      const box = document.createElement("div");
      box.className = "folder-group";
      const gx = fr.x + GAP / 2, gy = fr.y + GAP / 2;
      const gw = Math.max(40, fr.w - GAP), gh = Math.max(48, fr.h - GAP);
      box.style.left = gx + "px";
      box.style.top = gy + "px";
      box.style.width = gw + "px";
      box.style.height = gh + "px";

      const head = document.createElement("div");
      head.className = "folder-head";
      head.innerHTML = '<span class="folder-name">' + escapeHtml(fr.item.folder) + "</span><span>" + fr.item.files.length + "</span>";
      box.appendChild(head);

      const body = document.createElement("div");
      body.className = "folder-body";
      const bw = Math.max(20, gw - 2), bh = Math.max(20, gh - 26);
      const tileItems = fr.item.files.map((f) => ({ ...f, weight: Math.max(4, f.changes) }));
      const tileRects = squarify(tileItems, 0, 0, bw, bh);

      for (const tr of tileRects) {
        const f = tr.item;
        const tile = document.createElement("div");
        const matched = matchesFilter(f);
        const isRev = Boolean(state.reviewed[f.path]);
        const hasNote = Boolean(state.notes[f.path]);
        tile.className =
          "tile" +
          (state.selectedPath === f.path ? " focused" : "") +
          (isRev ? " reviewed" : "") +
          (hasFilter ? (matched ? " matched" : " dimmed") : "");
        tile.style.left = tr.x + 3 + "px";
        tile.style.top = tr.y + 3 + "px";
        tile.style.width = Math.max(24, tr.w - 6) + "px";
        tile.style.height = Math.max(24, tr.h - 6) + "px";
        tile.title = f.path + " (+" + f.added + " -" + f.removed + ")";

        const total = Math.max(1, f.added + f.removed);
        const delPct = Math.round((f.removed / total) * 100);
        const addPct = 100 - delPct;
        const showPreview = tr.h >= 82 && tr.w >= 120 && f.preview && f.preview.length;
        const pvHtml = showPreview
          ? '<div class="tile-preview">' +
            f.preview
              .slice(0, Math.max(2, Math.floor((tr.h - 56) / 14)))
              .map(
                (p) =>
                  '<div class="pv-line ' +
                  (p.kind === "add" ? "pv-add" : "pv-del") +
                  '">' +
                  (p.kind === "add" ? "+" : "-") +
                  escapeHtml(p.text) +
                  "</div>",
              )
              .join("") +
            "</div>"
          : "";
        tile.innerHTML =
          '<div class="tile-top">' +
          '<span class="tile-name">' + escapeHtml(f.name) + "</span>" +
          '<span class="tile-counts"><span class="stat-add">+' + f.added + '</span><span class="stat-del">-' + f.removed + "</span></span>" +
          "</div>" +
          '<div class="tile-bar"><div class="tile-bar-del" style="width:' + delPct + '%"></div><div class="tile-bar-add" style="width:' + addPct + '%"></div></div>' +
          pvHtml +
          '<div class="tile-badges">' +
          (isRev ? '<span class="badge-reviewed">✓ Reviewed</span>' : "") +
          (hasNote ? '<span class="badge-note">Note</span>' : "") +
          "</div>";
        tile.addEventListener("click", () => {
          state.selectedPath = f.path;
          render();
          api.postMessage({ type: "openDiff", path: f.path });
        });
        body.appendChild(tile);
      }

      box.appendChild(body);
      stage.appendChild(box);
    }
    renderInspector();
  }

  searchInput.addEventListener("input", () => {
    state.filter = searchInput.value;
    render();
  });
  document.getElementById("btn-next").addEventListener("click", () => api.postMessage({ type: "nextUnreviewed" }));
  document.getElementById("btn-change").addEventListener("click", () => api.postMessage({ type: "changeComparison" }));

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "TEXTAREA" || tag === "INPUT") {
      if (e.key === "Escape") {
        document.activeElement.blur();
        if (tag === "INPUT") { searchInput.value = ""; state.filter = ""; render(); }
      }
      return;
    }
    if (e.key === "/") { e.preventDefault(); searchInput.focus(); return; }
    if (e.key === "Enter" && state.selectedPath) { api.postMessage({ type: "openDiff", path: state.selectedPath }); return; }
    if ((e.key === "r" || e.key === "R") && state.selectedPath) { api.postMessage({ type: "toggleReviewed", path: state.selectedPath }); return; }
    if (e.key === "n" || e.key === "N") { api.postMessage({ type: "nextUnreviewed" }); return; }
    if (e.key === "p" || e.key === "P") { api.postMessage({ type: "prevUnreviewed" }); return; }
    if (e.key === "Escape") {
      if (state.filter || state.symbol) { state.filter = ""; state.symbol = ""; searchInput.value = ""; render(); }
    }
  });

  window.addEventListener("resize", () => render());
  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (msg && msg.type === "state") {
      state.comparison = msg.comparison;
      state.reviewed = msg.reviewed || {};
      state.notes = msg.notes || {};
      if (msg.selectedPath) state.selectedPath = msg.selectedPath;
      else if (!state.selectedPath && msg.comparison && msg.comparison.files.length) {
        state.selectedPath = msg.comparison.files[0].path;
      }
      render();
    }
  });

  api.postMessage({ type: "ready" });
})();
</script>
</body>
</html>`;

export const rscodePrMapExtensionScript =
  'const HTML_TEMPLATE = ' +
  JSON.stringify(prMapWebviewHtmlTemplate) +
  ";\n" +
  String.raw`"use strict";
const vscode = require("vscode");
const cp = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const https = require("node:https");

const SCHEME = "rscode-pr-map";
const MAX_DIFF_BYTES = 12 * 1024 * 1024;
const STATE_KEY = "rscodePrMap.reviewState.v1";

function execGit(cwd, args) {
  return new Promise((resolve, reject) => {
    cp.execFile(
      "git",
      args,
      { cwd, maxBuffer: MAX_DIFF_BYTES, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || err.message || "git failed").trim()));
          return;
        }
        resolve(stdout);
      },
    );
  });
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          "User-Agent": "Agent-Native-RSCode-PR-Map/1.0",
          Accept: "application/vnd.github+json",
        },
        timeout: 15000,
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          fetchJson(res.headers.location).then(resolve, reject);
          return;
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
          if (data.length > MAX_DIFF_BYTES) req.destroy(new Error("GitHub response exceeded size limit."));
        });
        res.on("end", () => {
          if (res.statusCode === 403 || res.statusCode === 429) {
            reject(new Error("GitHub rate limit reached. Compare the branches locally instead."));
            return;
          }
          if (res.statusCode !== 200) {
            reject(new Error("GitHub returned HTTP " + res.statusCode + "."));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error("Could not parse GitHub response."));
          }
        });
      },
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("GitHub request timed out.")));
  });
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { "User-Agent": "Agent-Native-RSCode-PR-Map/1.0" }, timeout: 15000 },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          fetchText(res.headers.location).then(resolve, reject);
          return;
        }
        if (res.statusCode === 404) {
          res.resume();
          resolve("");
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error("GitHub raw fetch failed (" + res.statusCode + ")."));
          return;
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
          if (data.length > MAX_DIFF_BYTES) req.destroy(new Error("File too large."));
        });
        res.on("end", () => resolve(data));
      },
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("Request timed out.")));
  });
}

async function resolveGitRoot() {
  const folders = vscode.workspace.workspaceFolders || [];
  if (!folders.length) return null;
  const roots = [];
  for (const folder of folders) {
    try {
      const top = (await execGit(folder.uri.fsPath, ["rev-parse", "--show-toplevel"])).trim();
      if (top && !roots.includes(top)) roots.push(top);
    } catch {
      // ignore non-git folders
    }
  }
  if (!roots.length) return null;
  if (roots.length === 1) return roots[0];
  const picked = await vscode.window.showQuickPick(
    roots.map((r) => ({ label: path.basename(r), description: r, root: r })),
    { placeHolder: "Select repository for Pull Request Map" },
  );
  return picked ? picked.root : null;
}

async function detectDefaultBase(cwd) {
  for (const ref of ["main", "master", "origin/main", "origin/master"]) {
    try {
      await execGit(cwd, ["rev-parse", "--verify", "--quiet", ref]);
      return ref;
    } catch {
      // try next candidate
    }
  }
  return null;
}

function parseNumstat(output) {
  const map = new Map();
  for (const line of output.split("\n")) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    if (parts.length < 3) continue;
    const binary = parts[0] === "-" && parts[1] === "-";
    const added = binary ? 0 : Number.parseInt(parts[0], 10) || 0;
    const removed = binary ? 0 : Number.parseInt(parts[1], 10) || 0;
    const rawPath = parts.slice(2).join("\t");
    const normPath = rawPath.includes(" => ")
      ? rawPath.replace(/\{([^{}]*?) => ([^{}]*?)\}/g, "$2").split(" => ").pop()
      : rawPath;
    map.set(normPath, { added, removed, binary });
  }
  return map;
}

function parseNameStatus(output) {
  const rows = [];
  for (const line of output.split("\n")) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    const status = (parts[0] || "M")[0];
    if ((status === "R" || status === "C") && parts.length >= 3) {
      rows.push({ status, oldPath: parts[1], filePath: parts[2] });
    } else if (parts.length >= 2) {
      rows.push({ status, oldPath: parts[1], filePath: parts[1] });
    }
  }
  return rows;
}

function extractAddedSnippets(patchText) {
  const files = new Map();
  let current = null;
  for (const line of patchText.split("\n")) {
    if (line.startsWith("+++ b/")) {
      current = line.slice(6).trim();
      if (!files.has(current)) files.set(current, { addedLines: [], preview: [] });
      continue;
    }
    if (!current) continue;
    const bucket = files.get(current);
    if (line.startsWith("+") && !line.startsWith("+++")) {
      const text = line.slice(1);
      if (bucket.addedLines.length < 400) bucket.addedLines.push(text);
      if (bucket.preview.length < 18) bucket.preview.push({ kind: "add", text });
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      if (bucket.preview.length < 18) bucket.preview.push({ kind: "del", text: line.slice(1) });
    }
  }
  return files;
}

function extractTopSymbols(files) {
  const counts = new Map();
  const stop = new Set([
    "const", "return", "export", "import", "function", "class", "interface", "async", "await",
    "string", "number", "boolean", "undefined", "false", "true", "null", "default", "readonly",
  ]);
  for (const f of files) {
    const seenInFile = new Set();
    for (const line of f.addedLines || []) {
      const matches = line.match(/\b[A-Za-z_][A-Za-z0-9_]{3,32}\b/g);
      if (!matches) continue;
      for (const word of matches) {
        if (stop.has(word) || seenInFile.has(word)) continue;
        seenInFile.add(word);
        counts.set(word, (counts.get(word) || 0) + 1);
      }
    }
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([symbol, count]) => ({ symbol, count }));
}

async function loadLocalComparison(cwd, spec) {
  let label = spec;
  let baseRef = "HEAD";
  let headRef = null;
  let diffArgs = [];
  if (spec === "__working__") {
    label = "Working tree vs HEAD";
    baseRef = "HEAD";
    headRef = "__working__";
    diffArgs = ["HEAD"];
  } else if (spec.includes("...")) {
    const [left, right] = spec.split("...");
    const mergeBase = (await execGit(cwd, ["merge-base", left || "HEAD", right || "HEAD"])).trim();
    baseRef = mergeBase;
    headRef = (await execGit(cwd, ["rev-parse", right || "HEAD"])).trim();
    diffArgs = [baseRef, headRef];
  } else if (spec.includes("..")) {
    const [left, right] = spec.split("..");
    baseRef = (await execGit(cwd, ["rev-parse", left || "HEAD~1"])).trim();
    headRef = (await execGit(cwd, ["rev-parse", right || "HEAD"])).trim();
    diffArgs = [baseRef, headRef];
  } else {
    baseRef = (await execGit(cwd, ["rev-parse", spec + "~1"])).trim();
    headRef = (await execGit(cwd, ["rev-parse", spec])).trim();
    diffArgs = [baseRef, headRef];
  }

  const [numstatOut, nameStatusOut, patchOut] = await Promise.all([
    execGit(cwd, ["diff", "--numstat", "-M", ...diffArgs]),
    execGit(cwd, ["diff", "--name-status", "-M", ...diffArgs]),
    execGit(cwd, ["diff", "-U0", "-M", ...diffArgs]).catch(() => ""),
  ]);

  const stats = parseNumstat(numstatOut);
  const rows = parseNameStatus(nameStatusOut);
  const snippets = extractAddedSnippets(patchOut);

  const files = rows.map((row) => {
    const st = stats.get(row.filePath) || { added: 0, removed: 0, binary: false };
    const snip = snippets.get(row.filePath) || { addedLines: [], preview: [] };
    const dir = path.dirname(row.filePath);
    return {
      path: row.filePath,
      oldPath: row.oldPath,
      folder: dir === "." ? "(root)" : dir,
      name: path.basename(row.filePath),
      status: row.status,
      added: st.added,
      removed: st.removed,
      changes: Math.max(1, st.added + st.removed),
      binary: st.binary,
      addedLines: snip.addedLines,
      preview: snip.preview,
    };
  });

  if (spec === "__working__") {
    const untrackedOut = await execGit(cwd, ["ls-files", "--others", "--exclude-standard"]).catch(() => "");
    for (const rel of untrackedOut.split("\n").map((s) => s.trim()).filter(Boolean)) {
      let lineCount = 1;
      let preview = [];
      let addedLines = [];
      try {
        const raw = fs.readFileSync(path.join(cwd, rel), "utf8");
        const lines = raw.split("\n");
        lineCount = Math.max(1, lines.length);
        addedLines = lines.slice(0, 400);
        preview = lines.slice(0, 12).map((text) => ({ kind: "add", text }));
      } catch {
        // binary or unreadable
      }
      const dir = path.dirname(rel);
      files.push({
        path: rel,
        oldPath: rel,
        folder: dir === "." ? "(root)" : dir,
        name: path.basename(rel),
        status: "A",
        added: lineCount,
        removed: 0,
        changes: lineCount,
        binary: false,
        addedLines,
        preview,
      });
    }
  }

  let checkedOutSha = "";
  try {
    checkedOutSha = (await execGit(cwd, ["rev-parse", "HEAD"])).trim();
  } catch {
    // detached or empty
  }

  return {
    id: cwd + "::" + baseRef + ".." + (headRef || "working"),
    kind: "local",
    cwd,
    label,
    subtitle: path.basename(cwd),
    baseRef,
    headRef,
    editableRight: headRef === "__working__" || (headRef && headRef === checkedOutSha),
    files,
    symbols: extractTopSymbols(files),
  };
}

async function loadGithubPr(urlText) {
  const match = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i.exec(urlText.trim());
  if (!match) throw new Error("Enter a public GitHub pull request URL like https://github.com/owner/repo/pull/123.");
  const [, owner, repo, num] = match;
  const pr = await fetchJson("https://api.github.com/repos/" + owner + "/" + repo + "/pulls/" + num);
  const prFiles = await fetchJson("https://api.github.com/repos/" + owner + "/" + repo + "/pulls/" + num + "/files?per_page=100");
  const baseSha = pr.base && pr.base.sha ? pr.base.sha : "";
  const headSha = pr.head && pr.head.sha ? pr.head.sha : "";
  const files = (Array.isArray(prFiles) ? prFiles : []).map((f) => {
    const dir = path.dirname(f.filename);
    const addedLines = [];
    const preview = [];
    for (const line of String(f.patch || "").split("\n")) {
      if (line.startsWith("+") && !line.startsWith("+++")) {
        if (addedLines.length < 400) addedLines.push(line.slice(1));
        if (preview.length < 18) preview.push({ kind: "add", text: line.slice(1) });
      } else if (line.startsWith("-") && !line.startsWith("---")) {
        if (preview.length < 18) preview.push({ kind: "del", text: line.slice(1) });
      }
    }
    const statusMap = { added: "A", removed: "D", renamed: "R", modified: "M" };
    return {
      path: f.filename,
      oldPath: f.previous_filename || f.filename,
      folder: dir === "." ? "(root)" : dir,
      name: path.basename(f.filename),
      status: statusMap[f.status] || "M",
      added: f.additions || 0,
      removed: f.deletions || 0,
      changes: Math.max(1, (f.additions || 0) + (f.deletions || 0)),
      binary: !f.patch && (f.changes || 0) === 0,
      addedLines,
      preview,
    };
  });
  return {
    id: "gh::" + owner + "/" + repo + "#" + num + "@" + headSha.slice(0, 8),
    kind: "github",
    owner,
    repo,
    label: "#" + num + " " + (pr.title || ""),
    subtitle: owner + "/" + repo,
    baseRef: baseSha,
    headRef: headSha,
    editableRight: false,
    files,
    symbols: extractTopSymbols(files),
  };
}

function buildWebviewHtml(nonce) {
  return HTML_TEMPLATE.replaceAll("__NONCE__", nonce);
}

exports.activate = (context) => {
  let activeComparison = null;
  let activePath = null;
  let panel = null;
  const contentCache = new Map();

  function loadAllState() {
    return context.globalState.get(STATE_KEY) || {};
  }

  function currentReviewBucket() {
    if (!activeComparison) return { reviewed: {}, notes: {} };
    const all = loadAllState();
    return all[activeComparison.id] || { reviewed: {}, notes: {} };
  }

  async function saveReviewBucket(bucket) {
    if (!activeComparison) return;
    const all = { ...loadAllState(), [activeComparison.id]: bucket };
    await context.globalState.update(STATE_KEY, all);
  }

  function postState() {
    if (!panel || !activeComparison) return;
    const bucket = currentReviewBucket();
    panel.webview.postMessage({
      type: "state",
      comparison: activeComparison,
      reviewed: bucket.reviewed || {},
      notes: bucket.notes || {},
      selectedPath: activePath,
    });
  }

  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(SCHEME, {
      async provideTextDocumentContent(uri) {
        const key = uri.toString();
        if (contentCache.has(key)) return contentCache.get(key);
        const query = new URLSearchParams(uri.query);
        const kind = query.get("kind");
        const ref = query.get("ref") || "";
        const filePath = query.get("path") || "";
        const status = query.get("status") || "M";
        const side = query.get("side") || "left";
        if ((side === "left" && status === "A") || (side === "right" && status === "D")) {
          return "";
        }
        let text = "";
        if (kind === "local") {
          const cwd = query.get("cwd") || "";
          try {
            text = await execGit(cwd, ["show", ref + ":" + filePath]);
          } catch {
            text = "";
          }
        } else if (kind === "github") {
          const owner = query.get("owner") || "";
          const repo = query.get("repo") || "";
          const rawUrl =
            "https://raw.githubusercontent.com/" +
            encodeURIComponent(owner) +
            "/" +
            encodeURIComponent(repo) +
            "/" +
            encodeURIComponent(ref) +
            "/" +
            filePath.split("/").map(encodeURIComponent).join("/");
          text = await fetchText(rawUrl).catch(() => "");
        }
        contentCache.set(key, text);
        return text;
      },
    }),
  );

  async function openDiffForFile(filePath) {
    if (!activeComparison) return;
    const file = activeComparison.files.find((f) => f.path === filePath);
    if (!file) return;
    if (file.binary) {
      vscode.window.showInformationMessage(file.path + " is a binary file and cannot open as text diff.");
      return;
    }
    activePath = file.path;
    const baseQuery = new URLSearchParams({
      kind: activeComparison.kind,
      side: "left",
      ref: activeComparison.baseRef,
      path: file.oldPath || file.path,
      status: file.status,
      ...(activeComparison.cwd ? { cwd: activeComparison.cwd } : {}),
      ...(activeComparison.owner ? { owner: activeComparison.owner, repo: activeComparison.repo } : {}),
    });
    const leftUri = vscode.Uri.from({
      scheme: SCHEME,
      path: "/base/" + file.oldPath,
      query: baseQuery.toString(),
    });
    let rightUri;
    if (activeComparison.kind === "local" && activeComparison.editableRight && file.status !== "D") {
      rightUri = vscode.Uri.file(path.join(activeComparison.cwd, file.path));
    } else {
      const headQuery = new URLSearchParams({
        kind: activeComparison.kind,
        side: "right",
        ref: activeComparison.headRef || "HEAD",
        path: file.path,
        status: file.status,
        ...(activeComparison.cwd ? { cwd: activeComparison.cwd } : {}),
        ...(activeComparison.owner ? { owner: activeComparison.owner, repo: activeComparison.repo } : {}),
      });
      rightUri = vscode.Uri.from({
        scheme: SCHEME,
        path: "/head/" + file.path,
        query: headQuery.toString(),
      });
    }
    await vscode.commands.executeCommand(
      "vscode.diff",
      leftUri,
      rightUri,
      file.name + " · Pull Request Map",
      { viewColumn: vscode.ViewColumn.Beside, preview: true },
    );
    postState();
  }

  async function toggleReviewed(targetPath) {
    if (!activeComparison) return;
    const filePath = targetPath || activePath;
    if (!filePath) return;
    const bucket = currentReviewBucket();
    const reviewed = { ...(bucket.reviewed || {}) };
    reviewed[filePath] = !reviewed[filePath];
    if (!reviewed[filePath]) delete reviewed[filePath];
    await saveReviewBucket({ ...bucket, reviewed });
    postState();
  }

  async function stepUnreviewed(delta) {
    if (!activeComparison || !activeComparison.files.length) return;
    const bucket = currentReviewBucket();
    const unreviewed = activeComparison.files.filter((f) => !(bucket.reviewed && bucket.reviewed[f.path]));
    if (!unreviewed.length) {
      vscode.window.showInformationMessage("All files in this comparison are marked reviewed.");
      return;
    }
    const idx = unreviewed.findIndex((f) => f.path === activePath);
    const nextIdx = idx === -1 ? (delta > 0 ? 0 : unreviewed.length - 1) : (idx + delta + unreviewed.length) % unreviewed.length;
    await openDiffForFile(unreviewed[nextIdx].path);
  }

  async function openComparison(directSpec) {
    const cwd = await resolveGitRoot();
    let spec = typeof directSpec === "string" && directSpec.trim() ? directSpec.trim() : null;
    if (!spec) {
      const items = [];
      if (cwd) {
        items.push({ label: "Working tree changes", description: "Uncommitted & untracked files vs HEAD", spec: "__working__" });
        const base = await detectDefaultBase(cwd);
        if (base) {
          items.push({ label: "Branch vs " + base, description: base + "...HEAD", spec: base + "...HEAD" });
        }
        items.push({ label: "Last commit", description: "HEAD~1..HEAD", spec: "HEAD~1..HEAD" });
        items.push({ label: "Custom Git range…", description: "e.g. main..HEAD or HEAD~3..HEAD", spec: "__custom__" });
      }
      items.push({ label: "Public GitHub Pull Request URL…", description: "https://github.com/owner/repo/pull/123", spec: "__github__" });
      const picked = await vscode.window.showQuickPick(items, { placeHolder: "Choose comparison for Pull Request Map" });
      if (!picked) return;
      if (picked.spec === "__custom__" || picked.spec === "__github__") {
        const entered = await vscode.window.showInputBox({
          prompt: picked.spec === "__github__" ? "Enter a public GitHub pull request URL" : "Enter a Git revision range (e.g. main..HEAD)",
          placeHolder: picked.spec === "__github__" ? "https://github.com/owner/repo/pull/123" : "main..HEAD",
        });
        if (!entered || !entered.trim()) return;
        spec = entered.trim();
      } else {
        spec = picked.spec;
      }
    }

    try {
      contentCache.clear();
      if (/^https:\/\/github\.com\//i.test(spec)) {
        activeComparison = await loadGithubPr(spec);
      } else {
        if (!cwd) {
          vscode.window.showWarningMessage("Open a Git folder first to compare local revisions.");
          return;
        }
        activeComparison = await loadLocalComparison(cwd, spec);
      }
      activePath = activeComparison.files[0] ? activeComparison.files[0].path : null;
    } catch (err) {
      vscode.window.showErrorMessage("Pull Request Map: " + (err && err.message ? err.message : String(err)));
      return;
    }

    if (!panel) {
      const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
      panel = vscode.window.createWebviewPanel(
        "rscodePrMap",
        "Pull Request Map",
        vscode.ViewColumn.One,
        { enableScripts: true, retainContextWhenHidden: true },
      );
      panel.onDidDispose(() => {
        panel = null;
      });
      panel.webview.onDidReceiveMessage(async (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "ready") postState();
        else if (msg.type === "openDiff" && typeof msg.path === "string") await openDiffForFile(msg.path);
        else if (msg.type === "toggleReviewed" && typeof msg.path === "string") await toggleReviewed(msg.path);
        else if (msg.type === "nextUnreviewed") await stepUnreviewed(1);
        else if (msg.type === "prevUnreviewed") await stepUnreviewed(-1);
        else if (msg.type === "changeComparison") await openComparison();
        else if (msg.type === "saveNote" && typeof msg.path === "string") {
          const bucket = currentReviewBucket();
          const notes = { ...(bucket.notes || {}) };
          const text = String(msg.note || "").trim();
          if (text) notes[msg.path] = text;
          else delete notes[msg.path];
          await saveReviewBucket({ ...bucket, notes });
          vscode.window.setStatusBarMessage("Local review note saved.", 2000);
          postState();
        }
      });
      panel.webview.html = buildWebviewHtml(nonce);
    } else {
      panel.reveal(vscode.ViewColumn.One);
      postState();
    }
  }

  context.subscriptions.push(
    vscode.commands.registerCommand("rscodePrMap.open", (spec) => openComparison(spec)),
    vscode.commands.registerCommand("rscodePrMap.toggleReviewed", () => toggleReviewed()),
    vscode.commands.registerCommand("rscodePrMap.nextUnreviewed", () => stepUnreviewed(1)),
    vscode.commands.registerCommand("rscodePrMap.prevUnreviewed", () => stepUnreviewed(-1)),
  );
};
`;
