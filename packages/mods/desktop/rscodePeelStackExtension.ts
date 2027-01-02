// Adapted from mods/vscode/vscode-peel-stack for signed RSCode v1.151.0.6 via its native VS Code extension host.

export const RSCODE_PEEL_STACK_MOD_ID = "peel-stack";
export const RSCODE_PEEL_STACK_EXTENSION_ID = "agent-native.rscode-peel-stack";

export const rscodePeelStackPackageJson = {
  name: "rscode-peel-stack",
  publisher: "agent-native",
  displayName: "Peel the Stack",
  description:
    "Read a stack of commits or branches as one diff, then peel out any layer by itself.",
  version: "1.0.0",
  engines: { vscode: "^1.90.0" },
  main: "./extension.js",
  capabilities: { untrustedWorkspaces: { supported: true } },
  activationEvents: [
    "onCommand:rscodePeelStack.open",
    "onCommand:rscodePeelStack.nextLayer",
    "onCommand:rscodePeelStack.prevLayer",
    "onCommand:rscodePeelStack.combined",
  ],
  contributes: {
    commands: [
      {
        command: "rscodePeelStack.open",
        title: "Open Stack",
        category: "Peel the Stack",
      },
      {
        command: "rscodePeelStack.nextLayer",
        title: "Next Layer",
        category: "Peel the Stack",
      },
      {
        command: "rscodePeelStack.prevLayer",
        title: "Previous Layer",
        category: "Peel the Stack",
      },
      {
        command: "rscodePeelStack.combined",
        title: "Show Combined Stack",
        category: "Peel the Stack",
      },
    ],
    keybindings: [
      {
        command: "rscodePeelStack.open",
        mac: "ctrl+cmd+k",
        key: "ctrl+alt+k",
        when: "!terminalFocus",
      },
      {
        command: "rscodePeelStack.nextLayer",
        mac: "alt+cmd+down",
        key: "alt+ctrl+down",
        when: "!terminalFocus",
      },
      {
        command: "rscodePeelStack.prevLayer",
        mac: "alt+cmd+up",
        key: "alt+ctrl+up",
        when: "!terminalFocus",
      },
      {
        command: "rscodePeelStack.combined",
        mac: "alt+cmd+0",
        key: "alt+ctrl+0",
        when: "!terminalFocus",
      },
    ],
  },
} as const;

const peelStackWebviewHtmlTemplate = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-__NONCE__';" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Peel the Stack</title>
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
    font-size: 12.5px; overflow: hidden;
  }
  .shell { display: flex; flex-direction: column; height: 100vh; }
  .toolbar {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 14px; border-bottom: 1px solid var(--border);
    background: var(--surface); flex: 0 0 auto;
  }
  .title { font-weight: 600; font-size: 13px; }
  .subtitle { color: var(--muted); font-size: 11.5px; }
  .spacer { flex: 1 1 auto; }
  .btn {
    height: 26px; padding: 0 9px; border-radius: 5px; border: 1px solid var(--border);
    background: transparent; color: var(--fg); font: inherit; font-size: 11.5px;
    cursor: pointer; display: inline-flex; align-items: center; gap: 5px;
  }
  .btn:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .btn-primary { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); font-weight: 500; }
  .main { display: flex; flex: 1 1 auto; min-height: 0; }
  .strip {
    width: 248px; border-right: 1px solid var(--border); background: var(--surface);
    padding: 10px 8px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;
    flex: 0 0 auto;
  }
  .strip-label {
    font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;
    color: var(--muted); padding: 2px 6px 4px;
  }
  .layer-card {
    display: flex; align-items: flex-start; gap: 9px; padding: 8px 9px;
    border-radius: 7px; border: 1px solid transparent; background: transparent;
    color: var(--fg); text-align: left; cursor: pointer; width: 100%;
    transition: background-color 90ms ease, border-color 90ms ease, transform 90ms ease;
  }
  .layer-card:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .layer-card.active {
    background: color-mix(in srgb, var(--accent) 16%, var(--bg));
    border-color: var(--accent);
    transform: translateX(3px);
  }
  .layer-num {
    width: 24px; height: 24px; border-radius: 6px; flex: 0 0 auto;
    display: grid; place-items: center; font-family: var(--font-mono);
    font-size: 11px; font-weight: 700;
    border: 1px solid var(--border); background: var(--bg); color: var(--muted);
  }
  .layer-card.active .layer-num { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
  .layer-info { min-width: 0; flex: 1 1 auto; display: flex; flex-direction: column; gap: 2px; }
  .layer-title { font-weight: 600; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .layer-meta { font-size: 11px; color: var(--muted); display: flex; align-items: center; gap: 6px; font-family: var(--font-mono); }
  .stat-add { color: var(--add); font-weight: 600; }
  .stat-del { color: var(--del); font-weight: 600; }
  .detail {
    flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; overflow: hidden;
  }
  .detail-head {
    padding: 12px 16px; border-bottom: 1px solid var(--border); background: var(--bg);
    display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  }
  .detail-head h2 { margin: 0 0 4px; font-size: 14px; font-weight: 600; }
  .detail-sub { font-size: 11.5px; color: var(--muted); display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .detail-body { flex: 1 1 auto; overflow-y: auto; padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; }
  .file-card {
    border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--surface);
    flex: 0 0 auto;
  }
  .file-card-head {
    display: flex; align-items: center; gap: 8px; padding: 8px 12px;
    border-bottom: 1px solid var(--border); cursor: pointer;
  }
  .file-card-head:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .file-path { font-family: var(--font-mono); font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .file-badge {
    padding: 1px 6px; border-radius: 999px; font-size: 10.5px; font-weight: 600;
    border: 1px solid var(--border); color: var(--muted); white-space: nowrap;
  }
  .file-badge.overwritten { color: var(--mod); border-color: color-mix(in srgb, var(--mod) 50%, transparent); }
  .hunk-preview {
    margin: 0; padding: 8px 12px 10px; font-family: var(--font-mono); font-size: 11px; line-height: 1.48;
    background: var(--bg); overflow-x: auto;
  }
  .h-line { white-space: pre; }
  .h-add { color: var(--add); background: color-mix(in srgb, var(--add) 10%, transparent); }
  .h-del { color: var(--del); background: color-mix(in srgb, var(--del) 10%, transparent); }
  .h-hunk { color: var(--accent); opacity: 0.9; }
  .note-panel {
    border-top: 1px solid var(--border); padding: 10px 16px; background: var(--surface);
    display: flex; align-items: center; gap: 8px; flex: 0 0 auto;
  }
  .note-input {
    flex: 1 1 auto; height: 28px; padding: 0 9px; border-radius: 5px;
    border: 1px solid var(--input-border); background: var(--input-bg);
    color: var(--input-fg); font: inherit; font-size: 12px; outline: none;
  }
  .note-input:focus { border-color: var(--accent); }
  .kbd-bar {
    font-size: 11px; color: var(--muted); padding: 6px 10px;
    border-top: 1px solid var(--border); margin-top: auto;
  }
</style>
</head>
<body>
<div class="shell">
  <div class="toolbar">
    <span class="title" id="stack-title">Peel the Stack</span>
    <span class="subtitle" id="stack-sub"></span>
    <div class="spacer"></div>
    <button class="btn" id="btn-all">Combined (Esc)</button>
    <button class="btn" id="btn-change">Change stack…</button>
  </div>
  <div class="main">
    <nav class="strip" aria-label="Stack layers">
      <div class="strip-label">Layers</div>
      <div id="strip-list" style="display:flex;flex-direction:column;gap:5px;"></div>
      <div class="kbd-bar"><strong>↑ / ↓</strong> peel layers · <strong>Esc</strong> combined</div>
    </nav>
    <section class="detail">
      <div class="detail-head" id="detail-head"></div>
      <div class="detail-body" id="detail-body"></div>
      <div class="note-panel">
        <input class="note-input" id="note-input" placeholder="Private local note for this layer…" />
        <button class="btn" id="btn-save-note">Save Note</button>
      </div>
    </section>
  </div>
</div>
<script nonce="__NONCE__">
(() => {
  const api = acquireVsCodeApi();
  let state = { stack: null, activeLayer: 0, notes: {} };

  const titleEl = document.getElementById("stack-title");
  const subEl = document.getElementById("stack-sub");
  const stripList = document.getElementById("strip-list");
  const detailHead = document.getElementById("detail-head");
  const detailBody = document.getElementById("detail-body");
  const noteInput = document.getElementById("note-input");

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function render() {
    const stack = state.stack;
    if (!stack) return;
    titleEl.textContent = "Peel the Stack · " + stack.label;
    subEl.textContent = stack.repoName + " · " + stack.layers.length + " layers";

    stripList.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.className = "layer-card" + (state.activeLayer === 0 ? " active" : "");
    allBtn.innerHTML =
      '<span class="layer-num">All</span>' +
      '<span class="layer-info">' +
      '<span class="layer-title">Combined stack</span>' +
      '<span class="layer-meta"><span>' + stack.combined.files.length + " files</span>" +
      '<span class="stat-add">+' + stack.combined.totalAdded + "</span>" +
      '<span class="stat-del">-' + stack.combined.totalRemoved + "</span></span>" +
      "</span>";
    allBtn.addEventListener("click", () => {
      state.activeLayer = 0;
      api.postMessage({ type: "selectLayer", layer: 0 });
      render();
    });
    stripList.appendChild(allBtn);

    for (const layer of stack.layers) {
      const btn = document.createElement("button");
      btn.className = "layer-card" + (state.activeLayer === layer.index ? " active" : "");
      btn.innerHTML =
        '<span class="layer-num">' + layer.index + "</span>" +
        '<span class="layer-info">' +
        '<span class="layer-title">' + esc(layer.subject) + "</span>" +
        '<span class="layer-meta"><span>' + esc(layer.shortSha) + "</span>" +
        '<span class="stat-add">+' + layer.totalAdded + "</span>" +
        '<span class="stat-del">-' + layer.totalRemoved + "</span></span>" +
        "</span>";
      btn.addEventListener("click", () => {
        state.activeLayer = layer.index;
        api.postMessage({ type: "selectLayer", layer: layer.index });
        render();
      });
      stripList.appendChild(btn);
    }

    const isCombined = state.activeLayer === 0;
    const current = isCombined ? null : stack.layers.find((l) => l.index === state.activeLayer);
    const files = isCombined ? stack.combined.files : (current ? current.files : []);
    const noteKey = isCombined ? "combined" : "layer:" + state.activeLayer;
    noteInput.value = state.notes[noteKey] || "";

    if (isCombined) {
      detailHead.innerHTML =
        "<div><h2>Combined stack (" + stack.layers.length + " layers)</h2>" +
        '<div class="detail-sub"><span>' + stack.baseSha.slice(0, 7) + " → " + stack.tipSha.slice(0, 7) + "</span>" +
        "<span>" + files.length + " files</span>" +
        '<span class="stat-add">+' + stack.combined.totalAdded + "</span>" +
        '<span class="stat-del">-' + stack.combined.totalRemoved + "</span></div></div>";
    } else if (current) {
      detailHead.innerHTML =
        "<div><h2>Layer " + current.index + ": " + esc(current.subject) + "</h2>" +
        '<div class="detail-sub"><span>' + esc(current.shortSha) + "</span>" +
        "<span>" + esc(current.author) + "</span><span>" + esc(current.date) + "</span>" +
        '<span class="stat-add">+' + current.totalAdded + "</span>" +
        '<span class="stat-del">-' + current.totalRemoved + "</span></div></div>";
    }

    detailBody.innerHTML = "";
    for (const f of files) {
      const card = document.createElement("div");
      card.className = "file-card";
      const badge = isCombined
        ? (f.touchedLayers && f.touchedLayers.length > 1
            ? '<span class="file-badge">Layers ' + f.touchedLayers.join(", ") + "</span>"
            : (f.lastLayer ? '<span class="file-badge">Layer ' + f.lastLayer + "</span>" : ""))
        : (f.laterLayers && f.laterLayers.length
            ? '<span class="file-badge overwritten">Later edited in layer ' + f.laterLayers.join(", ") + "</span>"
            : "");
      const head = document.createElement("div");
      head.className = "file-card-head";
      head.innerHTML =
        '<span class="file-path">' + esc(f.path) + "</span>" +
        badge +
        '<span class="spacer"></span>' +
        '<span class="stat-add">+' + f.added + "</span>" +
        '<span class="stat-del">-' + f.removed + "</span>" +
        '<button class="btn btn-primary" style="height:22px;padding:0 8px;font-size:11px;">Open diff</button>';
      head.addEventListener("click", () => {
        api.postMessage({ type: "openDiff", layer: state.activeLayer, path: f.path });
      });
      card.appendChild(head);

      if (f.hunkLines && f.hunkLines.length) {
        const pre = document.createElement("pre");
        pre.className = "hunk-preview";
        pre.innerHTML = f.hunkLines
          .slice(0, 9)
          .map((line) => {
            const cls = line.startsWith("@@") ? "h-hunk" : line.startsWith("+") ? "h-add" : line.startsWith("-") ? "h-del" : "";
            return '<div class="h-line ' + cls + '">' + esc(line) + "</div>";
          })
          .join("");
        card.appendChild(pre);
      }
      detailBody.appendChild(card);
    }
  }

  document.getElementById("btn-all").addEventListener("click", () => {
    state.activeLayer = 0;
    api.postMessage({ type: "selectLayer", layer: 0 });
    render();
  });
  document.getElementById("btn-change").addEventListener("click", () => api.postMessage({ type: "changeStack" }));
  document.getElementById("btn-save-note").addEventListener("click", () => {
    const key = state.activeLayer === 0 ? "combined" : "layer:" + state.activeLayer;
    api.postMessage({ type: "saveNote", key, note: noteInput.value });
  });

  window.addEventListener("keydown", (e) => {
    if (document.activeElement === noteInput) {
      if (e.key === "Escape") noteInput.blur();
      return;
    }
    if (!state.stack) return;
    const max = state.stack.layers.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      state.activeLayer = state.activeLayer >= max ? 0 : state.activeLayer + 1;
      api.postMessage({ type: "selectLayer", layer: state.activeLayer });
      render();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      state.activeLayer = state.activeLayer <= 0 ? max : state.activeLayer - 1;
      api.postMessage({ type: "selectLayer", layer: state.activeLayer });
      render();
    } else if (e.key === "Escape" || e.key === "0") {
      state.activeLayer = 0;
      api.postMessage({ type: "selectLayer", layer: 0 });
      render();
    }
  });

  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (msg && msg.type === "state") {
      state.stack = msg.stack;
      state.activeLayer = typeof msg.activeLayer === "number" ? msg.activeLayer : 0;
      state.notes = msg.notes || {};
      render();
    }
  });

  api.postMessage({ type: "ready" });
})();
</script>
</body>
</html>`;

export const rscodePeelStackExtensionScript =
  "const HTML_TEMPLATE = " +
  JSON.stringify(peelStackWebviewHtmlTemplate) +
  ";\n" +
  String.raw`"use strict";
const vscode = require("vscode");
const cp = require("node:child_process");
const path = require("node:path");

const SCHEME = "rscode-peel-stack";
const MAX_DIFF_BYTES = 12 * 1024 * 1024;
const STATE_KEY = "rscodePeelStack.notes.v1";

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
    { placeHolder: "Select repository for Peel the Stack" },
  );
  return picked ? picked.root : null;
}

async function detectDefaultBase(cwd) {
  for (const ref of ["main", "master", "origin/main", "origin/master"]) {
    try {
      await execGit(cwd, ["rev-parse", "--verify", "--quiet", ref]);
      return ref;
    } catch {
      // try next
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
      rows.push({ status, oldPath: parts[1], path: parts[2] });
    } else if (parts.length >= 2) {
      rows.push({ status, oldPath: parts[1], path: parts[1] });
    }
  }
  return rows;
}

function splitPatchByFile(patchText) {
  const byFile = new Map();
  let current = null;
  let lines = [];
  const flush = () => {
    if (current) byFile.set(current, lines.slice(0, 60));
  };
  for (const line of patchText.split("\n")) {
    if (line.startsWith("diff --git ")) {
      flush();
      const match = / b\/(.+)$/.exec(line);
      current = match ? match[1] : null;
      lines = [];
      continue;
    }
    if (!current) continue;
    if (
      line.startsWith("@@") ||
      (line.startsWith("+") && !line.startsWith("+++")) ||
      (line.startsWith("-") && !line.startsWith("---")) ||
      line.startsWith(" ")
    ) {
      lines.push(line);
    }
  }
  flush();
  return byFile;
}

async function readDiffPair(cwd, leftRef, rightRef) {
  const [numOut, statusOut, patchOut] = await Promise.all([
    execGit(cwd, ["diff", "--numstat", "-M", leftRef, rightRef]),
    execGit(cwd, ["diff", "--name-status", "-M", leftRef, rightRef]),
    execGit(cwd, ["diff", "-U2", "-M", leftRef, rightRef]).catch(() => ""),
  ]);
  const stats = parseNumstat(numOut);
  const rows = parseNameStatus(statusOut);
  const patches = splitPatchByFile(patchOut);
  return rows.map((row) => {
    const st = stats.get(row.path) || { added: 0, removed: 0, binary: false };
    return {
      path: row.path,
      oldPath: row.oldPath,
      name: path.basename(row.path),
      folder: path.dirname(row.path) === "." ? "" : path.dirname(row.path),
      status: row.status,
      added: st.added,
      removed: st.removed,
      binary: st.binary,
      hunkLines: patches.get(row.path) || [],
    };
  });
}

async function loadStack(cwd, spec) {
  let commits = [];
  let baseSha = "";
  let label = spec;

  if (spec.includes(",")) {
    const refs = spec.split(",").map((s) => s.trim()).filter(Boolean);
    if (refs.length < 2) throw new Error("List at least two refs separated by commas, starting with the base.");
    baseSha = (await execGit(cwd, ["rev-parse", refs[0]])).trim();
    for (let i = 1; i < refs.length; i++) {
      const sha = (await execGit(cwd, ["rev-parse", refs[i]])).trim();
      const parentSha = (await execGit(cwd, ["rev-parse", refs[i - 1]])).trim();
      const meta = (await execGit(cwd, ["show", "-s", "--format=%s%x1f%an%x1f%cr", sha])).trim().split("\x1f");
      commits.push({
        index: i,
        sha,
        shortSha: sha.slice(0, 7),
        parentSha,
        refName: refs[i],
        subject: meta[0] || refs[i],
        author: meta[1] || "",
        date: meta[2] || "",
      });
    }
  } else {
    let range = spec;
    if (!range.includes("..")) range = range + "..HEAD";
    const [leftSpec, rightSpec] = range.split("..");
    baseSha = (await execGit(cwd, ["rev-parse", leftSpec || "HEAD~3"])).trim();
    const rightSha = (await execGit(cwd, ["rev-parse", rightSpec || "HEAD"])).trim();
    const logOut = await execGit(cwd, [
      "log",
      "--reverse",
      "--first-parent",
      "--max-count=30",
      "--format=%H%x1f%P%x1f%s%x1f%an%x1f%cr",
      baseSha + ".." + rightSha,
    ]);
    let prev = baseSha;
    let idx = 1;
    for (const line of logOut.split("\n")) {
      if (!line.trim()) continue;
      const [sha, _parents, subject, author, date] = line.split("\x1f");
      commits.push({
        index: idx++,
        sha,
        shortSha: sha.slice(0, 7),
        parentSha: prev,
        refName: sha.slice(0, 7),
        subject: subject || "(no message)",
        author: author || "",
        date: date || "",
      });
      prev = sha;
    }
  }

  if (!commits.length) {
    throw new Error("No commits found in " + spec + ".");
  }

  const tipSha = commits[commits.length - 1].sha;
  const combinedFiles = await readDiffPair(cwd, baseSha, tipSha);
  const layers = [];
  const fileTouches = new Map();

  for (const commit of commits) {
    const files = await readDiffPair(cwd, commit.parentSha, commit.sha);
    const totalAdded = files.reduce((s, f) => s + f.added, 0);
    const totalRemoved = files.reduce((s, f) => s + f.removed, 0);
    for (const f of files) {
      if (!fileTouches.has(f.path)) fileTouches.set(f.path, []);
      fileTouches.get(f.path).push(commit.index);
    }
    layers.push({
      ...commit,
      totalAdded,
      totalRemoved,
      files,
    });
  }

  for (const layer of layers) {
    for (const f of layer.files) {
      const touches = fileTouches.get(f.path) || [];
      f.laterLayers = touches.filter((n) => n > layer.index);
    }
  }
  for (const f of combinedFiles) {
    const touches = fileTouches.get(f.path) || [];
    f.touchedLayers = touches;
    f.lastLayer = touches.length ? touches[touches.length - 1] : null;
  }

  return {
    id: cwd + "::" + baseSha.slice(0, 8) + ".." + tipSha.slice(0, 8) + ":" + layers.length,
    cwd,
    label,
    repoName: path.basename(cwd),
    baseSha,
    tipSha,
    combined: {
      totalAdded: combinedFiles.reduce((s, f) => s + f.added, 0),
      totalRemoved: combinedFiles.reduce((s, f) => s + f.removed, 0),
      files: combinedFiles,
    },
    layers,
  };
}

function buildWebviewHtml(nonce) {
  return HTML_TEMPLATE.replaceAll("__NONCE__", nonce);
}

exports.activate = (context) => {
  let activeStack = null;
  let activeLayer = 0;
  let panel = null;
  const contentCache = new Map();

  function loadNotes() {
    if (!activeStack) return {};
    const all = context.globalState.get(STATE_KEY) || {};
    return all[activeStack.id] || {};
  }

  async function saveNote(key, text) {
    if (!activeStack) return;
    const all = { ...(context.globalState.get(STATE_KEY) || {}) };
    const next = { ...(all[activeStack.id] || {}) };
    if (text.trim()) next[key] = text.trim();
    else delete next[key];
    all[activeStack.id] = next;
    await context.globalState.update(STATE_KEY, all);
  }

  function postState() {
    if (!panel || !activeStack) return;
    panel.webview.postMessage({
      type: "state",
      stack: activeStack,
      activeLayer,
      notes: loadNotes(),
    });
  }

  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(SCHEME, {
      async provideTextDocumentContent(uri) {
        const key = uri.toString();
        if (contentCache.has(key)) return contentCache.get(key);
        const query = new URLSearchParams(uri.query);
        const cwd = query.get("cwd") || "";
        const ref = query.get("ref") || "";
        const filePath = query.get("path") || "";
        const status = query.get("status") || "M";
        const side = query.get("side") || "left";
        if ((side === "left" && status === "A") || (side === "right" && status === "D")) return "";
        let text = "";
        try {
          text = await execGit(cwd, ["show", ref + ":" + filePath]);
        } catch {
          text = "";
        }
        contentCache.set(key, text);
        return text;
      },
    }),
  );

  async function openDiff(layerIndex, filePath) {
    if (!activeStack) return;
    const isCombined = layerIndex === 0;
    const layer = isCombined ? null : activeStack.layers.find((l) => l.index === layerIndex);
    const list = isCombined ? activeStack.combined.files : (layer ? layer.files : []);
    const file = list.find((f) => f.path === filePath);
    if (!file) return;
    if (file.binary) {
      vscode.window.showInformationMessage(file.path + " is binary and cannot open as a text diff.");
      return;
    }
    const leftRef = isCombined ? activeStack.baseSha : layer.parentSha;
    const rightRef = isCombined ? activeStack.tipSha : layer.sha;
    const leftUri = vscode.Uri.from({
      scheme: SCHEME,
      path: "/left/" + file.oldPath,
      query: new URLSearchParams({ cwd: activeStack.cwd, ref: leftRef, path: file.oldPath, status: file.status, side: "left" }).toString(),
    });
    const rightUri = vscode.Uri.from({
      scheme: SCHEME,
      path: "/right/" + file.path,
      query: new URLSearchParams({ cwd: activeStack.cwd, ref: rightRef, path: file.path, status: file.status, side: "right" }).toString(),
    });
    const label = isCombined
      ? file.name + " · Combined stack"
      : file.name + " · Layer " + layer.index + " (" + layer.shortSha + ")";
    await vscode.commands.executeCommand("vscode.diff", leftUri, rightUri, label, {
      viewColumn: vscode.ViewColumn.Beside,
      preview: true,
    });
  }

  async function openStack(directSpec) {
    const cwd = await resolveGitRoot();
    if (!cwd) {
      vscode.window.showWarningMessage("Open a Git folder first to use Peel the Stack.");
      return;
    }
    let spec = typeof directSpec === "string" && directSpec.trim() ? directSpec.trim() : null;
    if (!spec) {
      const items = [];
      const base = await detectDefaultBase(cwd);
      if (base) {
        items.push({ label: "Branch stack vs " + base, description: base + "..HEAD", spec: base + "..HEAD" });
      }
      items.push({ label: "Last 5 commits", description: "HEAD~5..HEAD", spec: "HEAD~5..HEAD" });
      items.push({ label: "Last 3 commits", description: "HEAD~3..HEAD", spec: "HEAD~3..HEAD" });
      items.push({ label: "Custom range or branch chain…", description: "e.g. main..HEAD or main, feat-1, feat-2", spec: "__custom__" });
      const picked = await vscode.window.showQuickPick(items, { placeHolder: "Choose commit stack for Peel the Stack" });
      if (!picked) return;
      if (picked.spec === "__custom__") {
        const entered = await vscode.window.showInputBox({
          prompt: "Enter a Git range (main..HEAD) or comma-separated refs (main, step-1, step-2)",
          placeHolder: "main..HEAD",
        });
        if (!entered || !entered.trim()) return;
        spec = entered.trim();
      } else {
        spec = picked.spec;
      }
    }

    try {
      contentCache.clear();
      activeStack = await loadStack(cwd, spec);
      activeLayer = 0;
    } catch (err) {
      vscode.window.showErrorMessage("Peel the Stack: " + (err && err.message ? err.message : String(err)));
      return;
    }

    if (!panel) {
      const nonce = String(Date.now()) + Math.random().toString(36).slice(2);
      panel = vscode.window.createWebviewPanel(
        "rscodePeelStack",
        "Peel the Stack",
        vscode.ViewColumn.One,
        { enableScripts: true, retainContextWhenHidden: true },
      );
      panel.onDidDispose(() => {
        panel = null;
      });
      panel.webview.onDidReceiveMessage(async (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "ready") postState();
        else if (msg.type === "selectLayer" && typeof msg.layer === "number") {
          activeLayer = msg.layer;
        } else if (msg.type === "openDiff" && typeof msg.path === "string") {
          await openDiff(typeof msg.layer === "number" ? msg.layer : activeLayer, msg.path);
        } else if (msg.type === "changeStack") {
          await openStack();
        } else if (msg.type === "saveNote" && typeof msg.key === "string") {
          await saveNote(msg.key, String(msg.note || ""));
          vscode.window.setStatusBarMessage("Layer note saved locally.", 2000);
          postState();
        }
      });
      panel.webview.html = buildWebviewHtml(nonce);
    } else {
      panel.reveal(vscode.ViewColumn.One);
      postState();
    }
  }

  function stepLayer(delta) {
    if (!activeStack) return;
    const max = activeStack.layers.length;
    activeLayer = (activeLayer + delta + (max + 1)) % (max + 1);
    postState();
  }

  context.subscriptions.push(
    vscode.commands.registerCommand("rscodePeelStack.open", (spec) => openStack(spec)),
    vscode.commands.registerCommand("rscodePeelStack.nextLayer", () => stepLayer(1)),
    vscode.commands.registerCommand("rscodePeelStack.prevLayer", () => stepLayer(-1)),
    vscode.commands.registerCommand("rscodePeelStack.combined", () => {
      activeLayer = 0;
      postState();
    }),
  );
};
`;
