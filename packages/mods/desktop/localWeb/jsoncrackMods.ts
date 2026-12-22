import { required } from "../required.ts";
import type { LocalWebMod } from "./types.ts";

export interface JsonPatchOperation {
  readonly op: "add" | "remove" | "replace";
  readonly path: string;
  readonly value?: unknown;
}

export interface ArrayOutlier {
  readonly arrayPath: string;
  readonly index: number;
  readonly pointer: string;
  readonly missingKeys: readonly string[];
  readonly extraKeys: readonly string[];
  readonly typeMismatches: readonly {
    readonly key: string;
    readonly actual: string;
    readonly expected: string;
  }[];
  readonly summary: string;
}

function escapeJsonPointer(segment: string): string {
  return segment.replaceAll("~", "~0").replaceAll("/", "~1");
}

function unescapeJsonPointer(segment: string): string {
  return segment.replaceAll("~1", "/").replaceAll("~0", "~");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonValueType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, idx) => deepEqual(item, b[idx]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
  }
  return false;
}

// Generates a standards-compliant RFC 6902 JSON Patch transforming `before` into `after`.
export function createJsonPatch(
  before: unknown,
  after: unknown,
  basePath = "",
): JsonPatchOperation[] {
  if (deepEqual(before, after)) return [];
  if (Array.isArray(before) && Array.isArray(after)) {
    const ops: JsonPatchOperation[] = [];
    const common = Math.min(before.length, after.length);
    for (let i = 0; i < common; i++) {
      ops.push(...createJsonPatch(before[i], after[i], `${basePath}/${i}`));
    }
    for (let i = before.length - 1; i >= after.length; i--) {
      ops.push({ op: "remove", path: `${basePath}/${i}` });
    }
    for (let i = before.length; i < after.length; i++) {
      ops.push({
        op: "add",
        path: `${basePath}/${i}`,
        value: structuredClone(after[i]),
      });
    }
    return ops;
  }
  if (isPlainObject(before) && isPlainObject(after)) {
    const ops: JsonPatchOperation[] = [];
    for (const key of Object.keys(before)) {
      const nextPath = `${basePath}/${escapeJsonPointer(key)}`;
      if (!Object.hasOwn(after, key)) {
        ops.push({ op: "remove", path: nextPath });
      } else {
        ops.push(...createJsonPatch(before[key], after[key], nextPath));
      }
    }
    for (const key of Object.keys(after)) {
      if (!Object.hasOwn(before, key)) {
        ops.push({
          op: "add",
          path: `${basePath}/${escapeJsonPointer(key)}`,
          value: structuredClone(after[key]),
        });
      }
    }
    return ops;
  }
  return [{ op: "replace", path: basePath, value: structuredClone(after) }];
}

// Applies an RFC 6902 JSON Patch (`add`, `remove`, `replace`) to a deep clone of `document`.
export function applyJsonPatch(
  document: unknown,
  ops: readonly JsonPatchOperation[],
): unknown {
  let root: unknown = structuredClone(document);
  for (const op of ops) {
    if (op.path === "") {
      if (op.op === "replace" || op.op === "add") {
        root = structuredClone(op.value);
        continue;
      }
      throw new Error("Cannot remove document root.");
    }
    if (!op.path.startsWith("/"))
      throw new Error("Invalid JSON Pointer: " + op.path);
    const parts = op.path.slice(1).split("/").map(unescapeJsonPointer);
    let container: unknown = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = required(parts[i]);
      if (Array.isArray(container)) {
        container = container[Number(seg)];
      } else if (isPlainObject(container)) {
        container = container[seg];
      } else {
        throw new Error("Invalid patch container at " + op.path);
      }
    }
    const last = required(parts.at(-1));
    if (Array.isArray(container)) {
      if (op.op === "add") {
        if (last === "-") container.push(structuredClone(op.value));
        else container.splice(Number(last), 0, structuredClone(op.value));
      } else if (op.op === "remove") {
        container.splice(Number(last), 1);
      } else {
        container[Number(last)] = structuredClone(op.value);
      }
    } else if (isPlainObject(container)) {
      if (op.op === "add" || op.op === "replace") {
        container[last] = structuredClone(op.value);
      } else {
        delete container[last];
      }
    } else {
      throw new Error("Target parent is not a container at " + op.path);
    }
  }
  return root;
}

// Inspects arrays of objects in `document` for missing keys, extra keys, or inconsistent value types.
export function findArrayOutliers(
  document: unknown,
  onlyArrayPath?: string,
): ArrayOutlier[] {
  const results: ArrayOutlier[] = [];

  function inspectArray(arr: readonly unknown[], arrayPath: string) {
    const objectEntries = arr
      .map((item, index) => ({ item, index }))
      .filter(
        (entry): entry is { item: Record<string, unknown>; index: number } =>
          isPlainObject(entry.item),
      );
    if (objectEntries.length < 2) return;

    const total = objectEntries.length;
    const keyCounts = new Map<string, number>();
    const keyTypes = new Map<string, Map<string, number>>();
    for (const { item } of objectEntries) {
      for (const [k, v] of Object.entries(item)) {
        keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
        let tmap = keyTypes.get(k);
        if (!tmap) {
          tmap = new Map();
          keyTypes.set(k, tmap);
        }
        const t = jsonValueType(v);
        tmap.set(t, (tmap.get(t) ?? 0) + 1);
      }
    }

    const expectedKeys = [...keyCounts.entries()]
      .filter(([, count]) => count > total / 2)
      .map(([k]) => k);
    const rareKeys = new Set(
      total >= 3
        ? [...keyCounts.entries()]
            .filter(([, count]) => count < total / 2)
            .map(([k]) => k)
        : [],
    );
    const dominantType = new Map<string, string>();
    for (const [k, tmap] of keyTypes) {
      if (tmap.size < 2) continue;
      const sorted = [...tmap.entries()].toSorted(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      );
      if (required(sorted[0])[1] > required(sorted[1])[1]) {
        dominantType.set(k, required(sorted[0])[0]);
      } else {
        dominantType.set(k, required(sorted[0])[0]);
      }
    }

    for (const { item, index } of objectEntries) {
      const missingKeys = expectedKeys.filter((k) => !Object.hasOwn(item, k));
      const extraKeys = Object.keys(item).filter((k) => rareKeys.has(k));
      const typeMismatches: {
        key: string;
        actual: string;
        expected: string;
      }[] = [];
      for (const [k, v] of Object.entries(item)) {
        const expected = dominantType.get(k);
        const actual = jsonValueType(v);
        if (expected && actual !== expected) {
          typeMismatches.push({ key: k, actual, expected });
        }
      }
      if (missingKeys.length || extraKeys.length || typeMismatches.length) {
        const parts: string[] = [];
        if (missingKeys.length)
          parts.push("missing " + missingKeys.map((k) => `"${k}"`).join(", "));
        if (extraKeys.length)
          parts.push("extra " + extraKeys.map((k) => `"${k}"`).join(", "));
        for (const m of typeMismatches) {
          parts.push(`"${m.key}" is ${m.actual} (expected ${m.expected})`);
        }
        const labelPath = arrayPath || "root";
        results.push({
          arrayPath: labelPath,
          index,
          pointer: `${arrayPath}/${index}`,
          missingKeys,
          extraKeys,
          typeMismatches,
          summary: `${labelPath}[${index}]: ${parts.join("; ")}`,
        });
      }
    }
  }

  function walk(node: unknown, path: string) {
    if (Array.isArray(node)) {
      if (
        !onlyArrayPath ||
        path === onlyArrayPath ||
        path.endsWith("/" + onlyArrayPath)
      ) {
        inspectArray(node, path);
      }
      node.forEach((child, idx) => walk(child, `${path}/${idx}`));
    } else if (isPlainObject(node)) {
      for (const [key, val] of Object.entries(node)) {
        walk(val, `${path}/${escapeJsonPointer(key)}`);
      }
    }
  }

  walk(document, "");
  return results;
}

const JSONCRACK_STYLE = String.raw`
  .an-jc-outlier-line {
    background: rgba(245, 158, 11, 0.22) !important;
    border-left: 3px solid #f59e0b !important;
  }
  #an-jc-context-menu {
    position: fixed;
    z-index: 100000;
    min-width: 185px;
    background: #1f2329;
    color: #f3f4f6;
    border: 1px solid rgba(255,255,255,.14);
    border-radius: 8px;
    padding: 4px;
    box-shadow: 0 12px 32px rgba(0,0,0,.42);
    font: 13px/1.4 system-ui,-apple-system,sans-serif;
  }
  #an-jc-context-menu button {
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
  #an-jc-context-menu button:hover { background: #2563eb; color: #fff; }
  #an-jc-patch-dialog::backdrop {
    background: rgba(0, 0, 0, 0.55);
  }
  #an-jc-outlier-bar {
    position: fixed;
    top: 52px;
    right: 18px;
    z-index: 99999;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: min(700px, 92vw);
    padding: 8px 12px;
    border-radius: 9px;
    background: #1f2329;
    color: #f3f4f6;
    border: 1px solid rgba(245, 158, 11, 0.45);
    box-shadow: 0 10px 28px rgba(0,0,0,.4);
    font: 500 12px/1.4 system-ui,-apple-system,sans-serif;
  }
  #an-jc-outlier-bar button {
    padding: 4px 9px;
    border-radius: 6px;
    border: 1px solid rgba(255,255,255,.18);
    background: rgba(255,255,255,.08);
    color: #f3f4f6;
    cursor: pointer;
    font: 500 11px system-ui,sans-serif;
    flex-shrink: 0;
  }
  #an-jc-outlier-bar button:hover { background: rgba(255,255,255,.16); }
`;

const CREATE_PATCH_SCRIPT = String.raw`(() => {
  if (window.__anJsonCrackCreatePatch) return;
  window.__anJsonCrackCreatePatch = true;

  function esc(s) { return String(s).replace(/~/g, "~0").replace(/\//g, "~1"); }
  function isObj(v) { return typeof v === "object" && v !== null && !Array.isArray(v); }
  function eq(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => eq(x, b[i]));
    if (isObj(a) && isObj(b)) {
      const ka = Object.keys(a), kb = Object.keys(b);
      return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && eq(a[k], b[k]));
    }
    return false;
  }
  function diff(before, after, base) {
    if (eq(before, after)) return [];
    if (Array.isArray(before) && Array.isArray(after)) {
      const ops = [];
      const common = Math.min(before.length, after.length);
      for (let i = 0; i < common; i++) ops.push(...diff(before[i], after[i], base + "/" + i));
      for (let i = before.length - 1; i >= after.length; i--) ops.push({ op: "remove", path: base + "/" + i });
      for (let i = before.length; i < after.length; i++) ops.push({ op: "add", path: base + "/" + i, value: after[i] });
      return ops;
    }
    if (isObj(before) && isObj(after)) {
      const ops = [];
      for (const k of Object.keys(before)) {
        const p = base + "/" + esc(k);
        if (!Object.prototype.hasOwnProperty.call(after, k)) ops.push({ op: "remove", path: p });
        else ops.push(...diff(before[k], after[k], p));
      }
      for (const k of Object.keys(after)) {
        if (!Object.prototype.hasOwnProperty.call(before, k)) ops.push({ op: "add", path: base + "/" + esc(k), value: after[k] });
      }
      return ops;
    }
    return [{ op: "replace", path: base, value: after }];
  }

  function currentJsonText() {
    const models = window.monaco && window.monaco.editor && window.monaco.editor.getModels ? window.monaco.editor.getModels() : [];
    if (models.length && models[0]) return models[0].getValue();
    return "";
  }

  function openPatchModal() {
    const existing = document.getElementById("an-jc-patch-dialog");
    if (existing) existing.remove();
    const isLight = document.documentElement.getAttribute("data-mantine-color-scheme") === "light";
    const bg = isLight ? "#ffffff" : "#1e1e1e";
    const panel = isLight ? "#f8fafc" : "#252526";
    const fg = isLight ? "#111827" : "#f3f4f6";
    const muted = isLight ? "#6b7280" : "#9ca3af";
    const border = isLight ? "#e5e7eb" : "rgba(255,255,255,.14)";

    const dialog = document.createElement("dialog");
    dialog.id = "an-jc-patch-dialog";
    dialog.setAttribute("aria-label", "Create RFC 6902 JSON Patch");
    dialog.style.cssText = "margin:auto;padding:20px;border-radius:12px;border:1px solid " + border + ";background:" + bg + ";color:" + fg + ";width:min(760px,92vw);max-height:86vh;overflow:auto;font:13px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 20px 56px rgba(0,0,0,.45);";

    const hdr = document.createElement("div");
    hdr.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;";
    const title = document.createElement("strong");
    title.textContent = "Create patch (RFC 6902)";
    title.style.fontSize = "15px";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.style.cssText = "background:none;border:none;color:" + muted + ";font-size:20px;cursor:pointer;padding:0 4px;";
    closeBtn.onclick = () => dialog.close();
    hdr.append(title, closeBtn);

    const sub = document.createElement("p");
    sub.textContent = "Paste target JSON below to generate an RFC 6902 edit list from the current document.";
    sub.style.cssText = "margin:0 0 12px;color:" + muted + ";font-size:12px;";

    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;";

    const leftCol = document.createElement("div");
    const leftLbl = document.createElement("div");
    leftLbl.textContent = "Target JSON";
    leftLbl.style.cssText = "font-weight:600;font-size:12px;margin-bottom:6px;";
    const input = document.createElement("textarea");
    input.id = "an-jc-patch-target";
    input.value = currentJsonText();
    input.spellcheck = false;
    input.style.cssText = "width:100%;height:280px;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid " + border + ";background:" + panel + ";color:" + fg + ";font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;resize:vertical;";
    leftCol.append(leftLbl, input);

    const rightCol = document.createElement("div");
    const rightLbl = document.createElement("div");
    rightLbl.id = "an-jc-patch-summary";
    rightLbl.textContent = "JSON Patch (0 operations)";
    rightLbl.style.cssText = "font-weight:600;font-size:12px;margin-bottom:6px;";
    const output = document.createElement("pre");
    output.id = "an-jc-patch-output";
    output.style.cssText = "margin:0;width:100%;height:280px;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid " + border + ";background:" + panel + ";color:" + fg + ";font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;overflow:auto;white-space:pre-wrap;word-break:break-word;";
    rightCol.append(rightLbl, output);
    grid.append(leftCol, rightCol);

    const footer = document.createElement("div");
    footer.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";
    const status = document.createElement("span");
    status.style.cssText = "font-size:12px;color:" + muted + ";";
    const btns = document.createElement("div");
    btns.style.cssText = "display:flex;gap:8px;";
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "Copy patch";
    copyBtn.style.cssText = "padding:6px 12px;border-radius:6px;border:1px solid " + border + ";background:" + panel + ";color:" + fg + ";cursor:pointer;font:500 12px system-ui,sans-serif;";
    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.textContent = "Download patch.json";
    dlBtn.style.cssText = "padding:6px 12px;border-radius:6px;border:none;background:#2563eb;color:#fff;cursor:pointer;font:600 12px system-ui,sans-serif;";
    btns.append(copyBtn, dlBtn);
    footer.append(status, btns);

    let lastPatchText = "[]";
    function recompute() {
      let baseObj, targetObj;
      try {
        baseObj = JSON.parse(currentJsonText());
      } catch {
        rightLbl.textContent = "Current document is not valid JSON";
        output.textContent = "";
        return;
      }
      try {
        targetObj = JSON.parse(input.value);
      } catch (err) {
        rightLbl.textContent = "Target JSON parse error";
        output.textContent = String(err && err.message ? err.message : err);
        return;
      }
      const ops = diff(baseObj, targetObj, "");
      lastPatchText = JSON.stringify(ops, null, 2);
      rightLbl.textContent = "JSON Patch (" + ops.length + (ops.length === 1 ? " operation)" : " operations)");
      output.textContent = lastPatchText;
      status.textContent = ops.length ? "RFC 6902 ready" : "Documents are identical";
    }
    input.addEventListener("input", recompute);
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(lastPatchText);
        status.textContent = "Copied patch to clipboard";
      } catch {
        status.textContent = "Select and copy from the output pane";
      }
    };
    dlBtn.onclick = () => {
      const blob = new Blob([lastPatchText + "\n"], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "patch.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = "Downloaded patch.json";
    };

    dialog.onclose = () => dialog.remove();
    dialog.append(hdr, sub, grid, footer);
    document.body.append(dialog);
    recompute();
    dialog.showModal();
  }

  window.__anJsonCrackOpenPatch = openPatchModal;

  function mountToolsItem() {
    for (const menu of document.querySelectorAll('[role="menu"]')) {
      if (menu.querySelector("#an-jc-create-patch-item")) continue;
      const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
      const isTools = items.some((el) => /JSON Query|JSON Path|JSON Schema|Generate Type/i.test(el.textContent || ""));
      if (!isTools) continue;
      const sample = items[items.length - 1];
      const item = document.createElement("button");
      item.type = "button";
      item.id = "an-jc-create-patch-item";
      item.setAttribute("role", "menuitem");
      item.className = sample ? sample.className : "";
      item.style.cssText = "display:flex;align-items:center;gap:8px;width:100%;text-align:left;cursor:pointer;";
      item.innerHTML = '<span style="display:inline-flex;width:14px;justify-content:center;font-weight:700">±</span><span>Create patch</span>';
      item.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openPatchModal();
      });
      menu.append(item);
    }
  }

  mountToolsItem();
  const obs = new MutationObserver(mountToolsItem);
  obs.observe(document.body, { childList: true, subtree: true });
})();`;

const FIND_OUTLIERS_SCRIPT = String.raw`(() => {
  if (window.__anJsonCrackFindOutliers) return;
  window.__anJsonCrackFindOutliers = true;

  function esc(s) { return String(s).replace(/~/g, "~0").replace(/\//g, "~1"); }
  function isObj(v) { return typeof v === "object" && v !== null && !Array.isArray(v); }
  function valType(v) { return v === null ? "null" : Array.isArray(v) ? "array" : typeof v; }

  function detectOutliers(doc, onlyKey) {
    const out = [];
    function inspect(arr, path) {
      const objs = arr.map((item, index) => ({ item, index })).filter((x) => isObj(x.item));
      if (objs.length < 2) return;
      const total = objs.length;
      const keyCounts = new Map();
      const keyTypes = new Map();
      for (const { item } of objs) {
        for (const [k, v] of Object.entries(item)) {
          keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
          let tm = keyTypes.get(k);
          if (!tm) { tm = new Map(); keyTypes.set(k, tm); }
          const t = valType(v);
          tm.set(t, (tm.get(t) || 0) + 1);
        }
      }
      const expectedKeys = [...keyCounts.entries()].filter(([, c]) => c > total / 2).map(([k]) => k);
      const rareKeys = new Set(total >= 3 ? [...keyCounts.entries()].filter(([, c]) => c < total / 2).map(([k]) => k) : []);
      const domType = new Map();
      for (const [k, tm] of keyTypes) {
        if (tm.size < 2) continue;
        const sorted = [...tm.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
        domType.set(k, sorted[0][0]);
      }
      for (const { item, index } of objs) {
        const missing = expectedKeys.filter((k) => !Object.prototype.hasOwnProperty.call(item, k));
        const extra = Object.keys(item).filter((k) => rareKeys.has(k));
        const badTypes = [];
        for (const [k, v] of Object.entries(item)) {
          const exp = domType.get(k);
          const act = valType(v);
          if (exp && act !== exp) badTypes.push({ key: k, actual: act, expected: exp });
        }
        if (missing.length || extra.length || badTypes.length) {
          const parts = [];
          if (missing.length) parts.push("missing " + missing.map((k) => '"' + k + '"').join(", "));
          if (extra.length) parts.push("extra " + extra.map((k) => '"' + k + '"').join(", "));
          for (const m of badTypes) parts.push('"' + m.key + '" is ' + m.actual + " (expected " + m.expected + ")");
          out.push({
            arrayPath: path || "root",
            index,
            item,
            summary: (path || "root") + "[" + index + "]: " + parts.join("; "),
          });
        }
      }
    }
    function walk(node, path) {
      if (Array.isArray(node)) {
        if (!onlyKey || path === onlyKey || path.endsWith("/" + onlyKey)) inspect(node, path);
        node.forEach((child, i) => walk(child, path + "/" + i));
      } else if (isObj(node)) {
        for (const [k, v] of Object.entries(node)) walk(v, path + "/" + esc(k));
      }
    }
    walk(doc, "");
    return out;
  }

  function findLineForOutlier(text, outlier) {
    const lines = text.split("\n");
    const keys = Object.keys(outlier.item);
    const arrayName = outlier.arrayPath.split("/").pop();
    let startLine = 0;
    if (arrayName && arrayName !== "root") {
      const idx = lines.findIndex((l) => l.includes('"' + arrayName + '"'));
      if (idx >= 0) startLine = idx;
    }
    let objSeen = -1;
    let inArrDepth = 0;
    for (let i = startLine; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (trimmed.includes("[")) inArrDepth++;
      if (inArrDepth > 0 && trimmed.startsWith("{")) {
        objSeen++;
        if (objSeen === outlier.index) return i + 1;
      }
    }
    if (keys.length) {
      const needle = '"' + keys[0] + '": ' + JSON.stringify(outlier.item[keys[0]]);
      const hit = lines.findIndex((l) => l.includes(needle));
      if (hit >= 0) return hit + 1;
    }
    return 1;
  }

  let decorations = [];
  let activeOutliers = [];
  let activeIdx = 0;

  function clearOutliers() {
    const editors = window.monaco && window.monaco.editor && window.monaco.editor.getEditors ? window.monaco.editor.getEditors() : [];
    if (editors[0] && decorations.length) {
      decorations = editors[0].deltaDecorations(decorations, []);
    }
    const bar = document.getElementById("an-jc-outlier-bar");
    if (bar) bar.remove();
    activeOutliers = [];
  }

  function jumpTo(idx) {
    if (!activeOutliers.length) return;
    activeIdx = (idx + activeOutliers.length) % activeOutliers.length;
    const outlier = activeOutliers[activeIdx];
    const editors = window.monaco && window.monaco.editor && window.monaco.editor.getEditors ? window.monaco.editor.getEditors() : [];
    const models = window.monaco && window.monaco.editor && window.monaco.editor.getModels ? window.monaco.editor.getModels() : [];
    const text = models[0] ? models[0].getValue() : "";
    const line = findLineForOutlier(text, outlier);
    if (editors[0]) {
      editors[0].revealLineInCenter(line);
      editors[0].setPosition({ lineNumber: line, column: 1 });
      decorations = editors[0].deltaDecorations(decorations, [
        {
          range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
          options: { isWholeLine: true, className: "an-jc-outlier-line" },
        },
      ]);
    }
    renderBar();
  }

  function renderBar() {
    const prev = document.getElementById("an-jc-outlier-bar");
    if (prev) prev.remove();
    const bar = document.createElement("div");
    bar.id = "an-jc-outlier-bar";
    bar.setAttribute("role", "status");
    const msg = document.createElement("span");
    msg.style.cssText = "flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
    if (!activeOutliers.length) {
      msg.textContent = "No array outliers found (all object keys and types match).";
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.textContent = "Close (Esc)";
      closeBtn.onclick = clearOutliers;
      bar.append(msg, closeBtn);
    } else {
      const cur = activeOutliers[activeIdx];
      msg.textContent = "Outlier " + (activeIdx + 1) + "/" + activeOutliers.length + " | " + cur.summary;
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.textContent = "Prev";
      prevBtn.onclick = () => jumpTo(activeIdx - 1);
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.textContent = "Next";
      nextBtn.onclick = () => jumpTo(activeIdx + 1);
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.textContent = "Clear (Esc)";
      clearBtn.onclick = clearOutliers;
      bar.append(msg, prevBtn, nextBtn, clearBtn);
    }
    document.body.append(bar);
  }

  function runFindOutliers(onlyKey) {
    clearOutliers();
    const models = window.monaco && window.monaco.editor && window.monaco.editor.getModels ? window.monaco.editor.getModels() : [];
    const raw = models[0] ? models[0].getValue() : "";
    let doc;
    try { doc = JSON.parse(raw); } catch { return; }
    activeOutliers = detectOutliers(doc, onlyKey);
    if (!activeOutliers.length) {
      renderBar();
      return;
    }
    jumpTo(0);
  }

  window.__anJsonCrackFindOutliersRun = runFindOutliers;

  function hideMenu() {
    const m = document.getElementById("an-jc-context-menu");
    if (m) m.remove();
  }

  document.addEventListener("contextmenu", (e) => {
    const target = e.target;
    const inGraphOrEditor = target && target.closest && (target.closest("svg") || target.closest(".monaco-editor") || target.closest("[class*='jsoncrack']") || target.closest("canvas"));
    if (!inGraphOrEditor) { hideMenu(); return; }
    const text = (target.textContent || "").trim();
    const arrayMatch = /^([A-Za-z0-9_$-]+)\s*\[\d+\]/.exec(text);
    const arrayKey = arrayMatch ? arrayMatch[1] : undefined;
    e.preventDefault();
    e.stopPropagation();
    hideMenu();
    const menu = document.createElement("div");
    menu.id = "an-jc-context-menu";
    menu.setAttribute("role", "menu");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "menuitem");
    btn.textContent = arrayKey ? 'Find outliers in "' + arrayKey + '"' : "Find outliers";
    btn.onclick = (ev) => {
      ev.stopPropagation();
      hideMenu();
      runFindOutliers(arrayKey);
    };
    menu.append(btn);
    menu.style.left = Math.min(e.clientX, window.innerWidth - 205) + "px";
    menu.style.top = Math.min(e.clientY, window.innerHeight - 60) + "px";
    document.body.append(menu);
  }, true);

  document.addEventListener("click", (e) => {
    const m = document.getElementById("an-jc-context-menu");
    if (m && !m.contains(e.target)) hideMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      hideMenu();
      clearOutliers();
    }
  });
})();`;

export const jsoncrackMods: readonly LocalWebMod[] = [
  {
    id: "create-patch",
    name: "Create patch",
    description:
      "Open Tools to generate and export an RFC 6902 JSON Patch edit list against pasted JSON.",
    script: CREATE_PATCH_SCRIPT,
    downloadFilename: "patch.json",
  },
  {
    id: "find-outliers",
    name: "Find outliers",
    description:
      "Right-click an array to jump to objects with missing keys or inconsistent value types. Press Escape to clear.",
    style: JSONCRACK_STYLE,
    script: FIND_OUTLIERS_SCRIPT,
  },
];
