import type { LocalWebMod } from "./types.ts";

export interface SolidRgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly hex: string;
}

export interface ShadeCluster {
  readonly targetHex: string;
  readonly shades: readonly { readonly hex: string; readonly count: number }[];
  readonly totalShapes: number;
}

const NAMED_COLORS: Readonly<Record<string, string>> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  gray: "#808080",
  grey: "#808080",
  orange: "#ffa500",
  purple: "#800080",
  navy: "#000080",
  teal: "#008080",
  silver: "#c0c0c0",
  maroon: "#800000",
  olive: "#808000",
  lime: "#00ff00",
  aqua: "#00ffff",
  fuchsia: "#ff00ff",
};

function clampByte(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

// Parses only explicit opaque solid colors; excludes gradients (url(...)), none, transparent, and inherit.
export function parseSolidColor(
  raw: string | null | undefined,
): SolidRgb | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (
    !trimmed ||
    trimmed === "none" ||
    trimmed === "transparent" ||
    trimmed === "inherit" ||
    trimmed === "currentcolor" ||
    trimmed.startsWith("url(")
  ) {
    return null;
  }
  const named = NAMED_COLORS[trimmed];
  const value = named ?? trimmed;
  const hex3 = /^#([0-9a-f]{3})$/.exec(value);
  if (hex3) {
    const a = value.charAt(1),
      b = value.charAt(2),
      c = value.charAt(3);
    const r = Number.parseInt(a + a, 16);
    const g = Number.parseInt(b + b, 16);
    const bl = Number.parseInt(c + c, 16);
    return { r, g, b: bl, hex: rgbToHex(r, g, bl) };
  }
  const hex6 = /^#([0-9a-f]{6})$/.exec(value);
  if (hex6) {
    const h = value.slice(1);
    const r = Number.parseInt(h.slice(0, 2), 16);
    const g = Number.parseInt(h.slice(2, 4), 16);
    const b = Number.parseInt(h.slice(4, 6), 16);
    return { r, g, b, hex: "#" + h };
  }
  const rgb =
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(
      value,
    );
  if (rgb) {
    if (rgb[4] !== undefined && Number(rgb[4]) < 0.99) return null;
    const r = clampByte(Number(rgb[1]));
    const g = clampByte(Number(rgb[2]));
    const b = clampByte(Number(rgb[3]));
    return { r, g, b, hex: rgbToHex(r, g, b) };
  }
  return null;
}

function rgbToLab(rgb: SolidRgb): readonly [number, number, number] {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = lin(rgb.r);
  const g = lin(rgb.g);
  const b = lin(rgb.b);
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) / 1.0;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function shadeDeltaE(a: SolidRgb, b: SolidRgb): number {
  const [l1, a1, b1] = rgbToLab(a);
  const [l2, a2, b2] = rgbToLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

// Groups near-identical solid fills within `maxDeltaE`, picking the most frequent shade as target.
export function clusterNearShades(
  hexCounts: ReadonlyMap<string, number>,
  maxDeltaE = 14,
): ShadeCluster[] {
  const entries = [...hexCounts.entries()]
    .map(([hex, count]) => ({ rgb: parseSolidColor(hex), count }))
    .filter(
      (entry): entry is { rgb: SolidRgb; count: number } => entry.rgb !== null,
    )
    .toSorted(
      (a, b) => b.count - a.count || a.rgb.hex.localeCompare(b.rgb.hex),
    );

  const used = new Set<string>();
  const clusters: ShadeCluster[] = [];
  for (const seed of entries) {
    if (used.has(seed.rgb.hex)) continue;
    const members = [seed];
    used.add(seed.rgb.hex);
    for (const candidate of entries) {
      if (used.has(candidate.rgb.hex)) continue;
      if (shadeDeltaE(seed.rgb, candidate.rgb) <= maxDeltaE) {
        members.push(candidate);
        used.add(candidate.rgb.hex);
      }
    }
    if (members.length >= 2) {
      clusters.push({
        targetHex: seed.rgb.hex,
        shades: members.map((m) => ({ hex: m.rgb.hex, count: m.count })),
        totalShapes: members.reduce((sum, m) => sum + m.count, 0),
      });
    }
  }
  return clusters;
}

const SHARED_RUNTIME = String.raw`
  const NAMED = ${JSON.stringify(NAMED_COLORS)};
  const SHAPES = new Set(["rect","circle","ellipse","line","polygon","polyline","path","text"]);
  const SKIP_ANCESTORS = new Set(["defs","clippath","mask","pattern","lineargradient","radialgradient","marker","symbol"]);

  function clampByte(n) { return Math.max(0, Math.min(255, Math.round(n))); }
  function rgbToHex(r, g, b) {
    return "#" + [clampByte(r), clampByte(g), clampByte(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function parseSolid(raw) {
    if (!raw) return null;
    const t = String(raw).trim().toLowerCase();
    if (!t || t === "none" || t === "transparent" || t === "inherit" || t === "currentcolor" || t.startsWith("url(")) return null;
    const v = NAMED[t] || t;
    const h3 = /^#([0-9a-f]{3})$/.exec(v);
    if (h3) {
      const s = h3[1];
      const r = parseInt(s[0] + s[0], 16), g = parseInt(s[1] + s[1], 16), b = parseInt(s[2] + s[2], 16);
      return { r, g, b, hex: rgbToHex(r, g, b) };
    }
    const h6 = /^#([0-9a-f]{6})$/.exec(v);
    if (h6) {
      const s = h6[1];
      return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16), hex: "#" + s };
    }
    const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(v);
    if (m) {
      if (m[4] !== undefined && Number(m[4]) < 0.99) return null;
      const r = clampByte(Number(m[1])), g = clampByte(Number(m[2])), b = clampByte(Number(m[3]));
      return { r, g, b, hex: rgbToHex(r, g, b) };
    }
    return null;
  }
  function explicitPaint(el, prop) {
    if (!el || el.nodeType !== 1) return null;
    const inline = el.style && el.style.getPropertyValue ? el.style.getPropertyValue(prop) : "";
    const attr = el.getAttribute(prop);
    const raw = inline && inline.trim() ? inline : attr;
    return parseSolid(raw);
  }
  function isEditableShape(el, root) {
    if (!el || el.nodeType !== 1) return false;
    if (!SHAPES.has(el.localName ? el.localName.toLowerCase() : el.tagName.toLowerCase())) return false;
    for (let cur = el; cur && cur !== root; cur = cur.parentElement) {
      const tag = (cur.localName || cur.tagName || "").toLowerCase();
      if (SKIP_ANCESTORS.has(tag)) return false;
      if (cur.getAttribute("display") === "none" || cur.getAttribute("visibility") === "hidden") return false;
      if (cur.getAttribute("data-locked") === "true" || cur.getAttribute("pointer-events") === "none") return false;
      if (cur.style && (cur.style.display === "none" || cur.style.visibility === "hidden" || cur.style.pointerEvents === "none")) return false;
      const op = cur.getAttribute("opacity");
      if (op !== null && op !== "" && Number(op) === 0) return false;
    }
    return true;
  }
  function editableShapes(canvas) {
    const content = canvas.getSvgContent ? canvas.getSvgContent() : document.getElementById("svgcontent");
    if (!content) return [];
    const out = [];
    for (const el of content.querySelectorAll("*")) {
      if (isEditableShape(el, content)) out.push(el);
    }
    return out;
  }
  function showToast(text) {
    let el = document.getElementById("an-svgedit-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "an-svgedit-toast";
      el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;bottom:48px;left:50%;transform:translateX(-50%);z-index:100000;background:#1f2937;color:#f9fafb;padding:7px 14px;border-radius:8px;font:500 12px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.12);pointer-events:none;";
      document.body.append(el);
    }
    el.textContent = text;
    el.style.display = "block";
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = "none"; }, 3200);
  }
  function mountMainMenuItem(id, text, iconName, onActivate) {
    const mainMenu = document.getElementById("main_button");
    if (!mainMenu || document.getElementById(id)) return;
    // <se-menu-item> reads its nested <elix-menu-item>'s shadowRoot synchronously
    // during construction (throwing on dynamic mounts and aborting upgrade) and
    // routes label through i18next.t(). Mount <elix-menu-item> directly with the
    // same flex wrapper, 24px decorative icon slot, 7px label margin, and hidden
    // #checkmark so alignment, row height, and accessible name match native rows.
    const item = document.createElement("elix-menu-item");
    item.id = id;
    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;";
    const imgPath = (window.svgEditor && window.svgEditor.configObj && window.svgEditor.configObj.curConfig && window.svgEditor.configObj.curConfig.imgPath) || "./images";
    if (iconName) {
      const img = document.createElement("img");
      img.src = imgPath.replace(/\/$/, "") + "/" + iconName;
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.width = 24;
      img.style.cssText = "width:24px;height:24px;object-fit:contain;flex-shrink:0;";
      row.append(img);
    } else {
      const spacer = document.createElement("span");
      spacer.setAttribute("aria-hidden", "true");
      spacer.style.cssText = "display:inline-block;width:24px;height:24px;flex-shrink:0;";
      row.append(spacer);
    }
    const label = document.createElement("span");
    label.style.marginLeft = "7px";
    label.textContent = text;
    row.append(label);
    item.append(row);
    const hideCheckmark = () => {
      const mark = item.shadowRoot?.querySelector("#checkmark");
      if (mark) mark.style.display = "none";
      return Boolean(mark);
    };
    item.addEventListener("click", async () => {
      await mainMenu.shadowRoot?.querySelector("elix-menu-button")?.close();
      onActivate();
    });
    mainMenu.append(item);
    if (!hideCheckmark()) {
      queueMicrotask(hideCheckmark);
      if (window.customElements?.whenDefined) {
        window.customElements.whenDefined("elix-menu-item").then(() => {
          hideCheckmark();
          requestAnimationFrame(hideCheckmark);
        });
      }
    }
  }
`;

const SELECT_MATCHING_PAINT_SCRIPT = String.raw`(() => {
  if (window.__anSvgeditSelectMatchingPaint) return;
  window.__anSvgeditSelectMatchingPaint = true;
  ${SHARED_RUNTIME}

  function runSelect(prop, hex) {
    const ed = window.svgEditor;
    const canvas = ed && ed.svgCanvas;
    if (!canvas) return;
    const matches = editableShapes(canvas).filter((el) => {
      const p = explicitPaint(el, prop);
      return p && p.hex === hex;
    });
    if (!matches.length) {
      showToast("No unlocked visible shapes match " + prop + " " + hex + ".");
      return;
    }
    canvas.selectOnly(matches, true);
    showToast("Selected " + matches.length + " " + (matches.length === 1 ? "shape" : "shapes") + " with " + prop + " " + hex);
  }

  function openPaintChooser(fill, stroke) {
    const existing = document.getElementById("an-svgedit-paint-dialog");
    if (existing) existing.remove();
    const dialog = document.createElement("dialog");
    dialog.id = "an-svgedit-paint-dialog";
    dialog.setAttribute("aria-label", "Select matching paint");
    dialog.style.cssText = "padding:16px 18px;border-radius:10px;border:1px solid rgba(0,0,0,.18);background:#1f2329;color:#f3f4f6;font:13px/1.45 system-ui,-apple-system,sans-serif;min-width:280px;box-shadow:0 16px 40px rgba(0,0,0,.4);";
    const title = document.createElement("div");
    title.textContent = "Select matching paint";
    title.style.cssText = "font-weight:600;margin-bottom:10px;font-size:14px;";
    const sub = document.createElement("div");
    sub.textContent = "Choose whether to match explicit solid fill or stroke:";
    sub.style.cssText = "color:#9ca3af;font-size:12px;margin-bottom:12px;";
    const row = document.createElement("div");
    row.style.cssText = "display:flex;flex-direction:column;gap:8px;";
    const makeBtn = (label, prop, color) => {
      const b = document.createElement("button");
      b.type = "button";
      b.style.cssText = "display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.14);background:#2b313a;color:#f3f4f6;cursor:pointer;font:inherit;text-align:left;";
      const sw = document.createElement("span");
      sw.style.cssText = "width:16px;height:16px;border-radius:4px;border:1px solid rgba(255,255,255,.25);flex-shrink:0;background:" + color.hex;
      const txt = document.createElement("span");
      txt.textContent = label + " (" + color.hex + ")";
      b.append(sw, txt);
      b.onclick = () => { dialog.close(); runSelect(prop, color.hex); };
      return b;
    };
    row.append(makeBtn("Matching fill", "fill", fill), makeBtn("Matching stroke", "stroke", stroke));
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.style.cssText = "margin-top:12px;padding:6px 12px;border-radius:6px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#d1d5db;cursor:pointer;font:12px system-ui,sans-serif;float:right;";
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    dialog.append(title, sub, row, cancel);
    document.body.append(dialog);
    dialog.showModal();
  }

  function triggerSelectMatchingPaint() {
    const ed = window.svgEditor;
    const canvas = ed && ed.svgCanvas;
    if (!canvas) return;
    const selected = (canvas.getSelectedElements ? canvas.getSelectedElements() : []).filter(Boolean);
    if (!selected.length) {
      showToast("Select a shape with a solid fill or stroke first.");
      return;
    }
    const target = selected[0];
    const fill = explicitPaint(target, "fill");
    const stroke = explicitPaint(target, "stroke");
    if (!fill && !stroke) {
      showToast("Selected shape uses a gradient, inherited style, or no solid paint.");
      return;
    }
    if (fill && stroke) {
      openPaintChooser(fill, stroke);
    } else if (fill) {
      runSelect("fill", fill.hex);
    } else {
      runSelect("stroke", stroke.hex);
    }
  }

  window.__anSelectMatchingPaint = triggerSelectMatchingPaint;

  function mount() {
    const cmenu = document.getElementById("se-cmenu_canvas");
    if (cmenu && cmenu.shadowRoot) {
      const list = cmenu.shadowRoot.getElementById("cmenu_canvas");
      if (list) {
        let a = list.querySelector("#an-select-matching-paint");
        if (!a) {
          const li = document.createElement("li");
          li.className = "separator";
          a = document.createElement("a");
          a.href = "#select-matching-paint";
          a.id = "an-select-matching-paint";
          a.textContent = "Select matching paint";
          a.addEventListener("mousedown", (e) => {
            e.preventDefault();
            e.stopPropagation();
            list.style.display = "none";
            triggerSelectMatchingPaint();
          });
          li.append(a);
          list.append(li);
        }
        if (a.parentElement) a.parentElement.classList.remove("disabled");
        if (!cmenu.dataset.anSelectPaintCmenuGuard) {
          cmenu.dataset.anSelectPaintCmenuGuard = "1";
          new MutationObserver(() => {
            const link = list.querySelector("#an-select-matching-paint");
            if (link && link.parentElement) link.parentElement.classList.remove("disabled");
          }).observe(cmenu, { attributes: true, attributeFilter: ["disableallmenu"] });
        }
      }
    }
    mountMainMenuItem("an_tool_select_matching_paint", "Select matching paint", "eye_dropper.svg", triggerSelectMatchingPaint);
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      const toast = document.getElementById("an-svgedit-toast");
      if (toast) toast.style.display = "none";
    }
  }

  document.addEventListener("keydown", onKeyDown);
  mount();
  const obs = new MutationObserver(mount);
  obs.observe(document.body, { childList: true, subtree: true });
})();`;

const MERGE_SHADES_SCRIPT = String.raw`(() => {
  if (window.__anSvgeditMergeShades) return;
  window.__anSvgeditMergeShades = true;
  ${SHARED_RUNTIME}

  function rgbToLab(rgb) {
    const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    const r = lin(rgb.r), g = lin(rgb.g), b = lin(rgb.b);
    const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
    const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175);
    const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function deltaE(a, b) {
    const [l1, a1, b1] = rgbToLab(a), [l2, a2, b2] = rgbToLab(b);
    return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
  }
  function findClusters(canvas, maxDeltaE = 14) {
    const shapes = editableShapes(canvas);
    const byHex = new Map();
    for (const el of shapes) {
      const fill = explicitPaint(el, "fill");
      if (!fill) continue;
      let list = byHex.get(fill.hex);
      if (!list) { list = { rgb: fill, elements: [] }; byHex.set(fill.hex, list); }
      list.elements.push(el);
    }
    const entries = [...byHex.values()].sort((a, b) => b.elements.length - a.elements.length || a.rgb.hex.localeCompare(b.rgb.hex));
    const used = new Set();
    const clusters = [];
    for (const seed of entries) {
      if (used.has(seed.rgb.hex)) continue;
      const members = [seed];
      used.add(seed.rgb.hex);
      for (const cand of entries) {
        if (used.has(cand.rgb.hex)) continue;
        if (deltaE(seed.rgb, cand.rgb) <= maxDeltaE) {
          members.push(cand);
          used.add(cand.rgb.hex);
        }
      }
      if (members.length >= 2) {
        clusters.push({
          targetHex: seed.rgb.hex,
          shades: members.map((m) => ({ hex: m.rgb.hex, count: m.elements.length, elements: m.elements })),
          totalShapes: members.reduce((s, m) => s + m.elements.length, 0),
        });
      }
    }
    return clusters;
  }

  // Originals are captured while the modal is open (editing is blocked), so preview and cancel restore exactly.
  function snapshot(el) {
    return { el, fill: el.getAttribute("fill"), style: el.getAttribute("style") };
  }
  function restore(snap) {
    if (snap.fill === null) snap.el.removeAttribute("fill"); else snap.el.setAttribute("fill", snap.fill);
    if (snap.style === null) snap.el.removeAttribute("style"); else snap.el.setAttribute("style", snap.style);
  }
  function paint(el, hex) {
    if (el.style && el.style.getPropertyValue("fill")) el.style.setProperty("fill", hex);
    else el.setAttribute("fill", hex);
  }

  function commit(canvas, snaps, picked) {
    const history = canvas.history || {};
    const BatchCommand = history.BatchCommand;
    const ChangeElementCommand = history.ChangeElementCommand;
    const batch = BatchCommand ? new BatchCommand("Merge shades") : null;
    const changed = [];
    for (const cluster of picked) {
      for (const shade of cluster.shades) {
        if (shade.hex === cluster.targetHex) continue;
        for (const el of shade.elements) {
          const snap = snaps.get(el);
          paint(el, cluster.targetHex);
          if (batch && ChangeElementCommand) {
            const old = snap.style !== null && el.style.getPropertyValue("fill") ? { style: snap.style } : { fill: snap.fill };
            batch.addSubCommand(new ChangeElementCommand(el, old, "Merge shades"));
          }
          changed.push(el);
        }
      }
    }
    if (changed.length && batch && canvas.undoMgr) canvas.undoMgr.addCommandToHistory(batch);
    if (changed.length && canvas.call) canvas.call("changed", changed);
    const total = picked.reduce((n, c) => n + c.totalShapes, 0);
    showToast("Merged " + total + " " + (total === 1 ? "shape" : "shapes"));
  }

  function openMergeShadesDialog() {
    const ed = window.svgEditor;
    const canvas = ed && ed.svgCanvas;
    if (!canvas) return;
    const existing = document.getElementById("an-svgedit-merge-dialog");
    if (existing) return;
    const clusters = findClusters(canvas);
    if (!clusters.length) {
      showToast("No similar fills to merge");
      return;
    }
    const snaps = new Map();
    for (const c of clusters) for (const s of c.shades) for (const el of s.elements) snaps.set(el, snapshot(el));

    if (!document.getElementById("an-svgedit-merge-style")) {
      const st = document.createElement("style");
      st.id = "an-svgedit-merge-style";
      st.textContent = "#an-svgedit-merge-dialog::backdrop{background:transparent}#an-svgedit-merge-dialog button:focus-visible,#an-svgedit-merge-dialog input:focus-visible{outline:2px solid #fbb800;outline-offset:2px}";
      document.head.append(st);
    }
    const dialog = document.createElement("dialog");
    dialog.id = "an-svgedit-merge-dialog";
    dialog.setAttribute("aria-label", "Merge shades");
    dialog.style.cssText = "position:fixed;inset:auto 16px 64px auto;margin:0;padding:12px 14px;border-radius:6px;border:1px solid rgba(255,255,255,.22);background:#5b6669;color:#fff;font:13px/1.4 system-ui,-apple-system,sans-serif;width:260px;box-shadow:0 8px 24px rgba(0,0,0,.35);";
    const h = document.createElement("div");
    h.textContent = "Merge shades";
    h.style.cssText = "font-weight:600;margin-bottom:8px;";
    dialog.append(h);

    const list = document.createElement("div");
    list.style.cssText = "display:flex;flex-direction:column;gap:4px;max-height:220px;overflow:auto;margin-bottom:10px;";
    const checks = [];
    const render = () => {
      for (const snap of snaps.values()) restore(snap);
      for (const { cb, cluster } of checks) {
        if (!cb.checked) continue;
        for (const shade of cluster.shades) for (const el of shade.elements) paint(el, cluster.targetHex);
      }
      const n = checks.filter((x) => x.cb.checked).length;
      applyBtn.disabled = n === 0;
      applyBtn.style.opacity = n ? "1" : ".5";
    };
    for (const cluster of clusters) {
      const row = document.createElement("label");
      row.style.cssText = "display:flex;align-items:center;gap:8px;padding:4px 2px;cursor:pointer;";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = true;
      cb.setAttribute("aria-label", cluster.shades.length + " shades to " + cluster.targetHex);
      cb.onchange = render;
      checks.push({ cb, cluster });
      const dots = document.createElement("span");
      dots.style.cssText = "display:flex;gap:3px;";
      for (const s of cluster.shades) {
        const dot = document.createElement("span");
        dot.title = s.hex;
        dot.style.cssText = "width:14px;height:14px;border-radius:3px;border:1px solid rgba(255,255,255,.55);background:" + s.hex;
        dots.append(dot);
      }
      const arrow = document.createElement("span");
      arrow.textContent = "→";
      arrow.setAttribute("aria-hidden", "true");
      const target = document.createElement("span");
      target.style.cssText = "width:18px;height:18px;border-radius:3px;border:2px solid #fff;background:" + cluster.targetHex;
      target.title = cluster.targetHex;
      const info = document.createElement("span");
      info.style.cssText = "margin-left:auto;opacity:.85;font-size:12px;";
      info.textContent = cluster.totalShapes + (cluster.totalShapes === 1 ? " shape" : " shapes");
      row.append(cb, dots, arrow, target, info);
      list.append(row);
    }
    dialog.append(list);

    const footer = document.createElement("div");
    footer.style.cssText = "display:flex;justify-content:flex-end;gap:8px;";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText = "padding:5px 12px;border-radius:4px;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;cursor:pointer;font:inherit;";
    cancelBtn.onclick = () => dialog.close("cancel");
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.id = "an-svgedit-merge-apply";
    applyBtn.textContent = "Merge";
    applyBtn.style.cssText = "padding:5px 14px;border-radius:4px;border:none;background:#fbb800;color:#1f2933;font:600 13px system-ui,sans-serif;cursor:pointer;";
    applyBtn.onclick = () => dialog.close("merge");
    footer.append(cancelBtn, applyBtn);
    dialog.append(footer);

    dialog.onclose = () => {
      const picked = dialog.returnValue === "merge" ? checks.filter((x) => x.cb.checked).map((x) => x.cluster) : [];
      for (const snap of snaps.values()) restore(snap);
      dialog.remove();
      if (picked.length) commit(canvas, snaps, picked);
    };
    document.body.append(dialog);
    render();
    dialog.showModal();
    applyBtn.focus();
  }

  window.__anMergeShades = openMergeShadesDialog;

  function mount() {
    mountMainMenuItem("an_tool_merge_shades", "Merge shades", "fill.svg", openMergeShadesDialog);
  }

  mount();
  const obs = new MutationObserver(mount);
  obs.observe(document.body, { childList: true, subtree: true });
})();`;

export const svgeditMods: readonly LocalWebMod[] = [
  {
    id: "select-matching-paint",
    name: "Select matching paint",
    description:
      "Select visible, unlocked shapes with the same fill or outline color.",
    script: SELECT_MATCHING_PAINT_SCRIPT,
  },
  {
    id: "merge-shades",
    name: "Merge shades",
    description:
      "Preview similar fills on the canvas, then merge them in one undoable step.",
    script: MERGE_SHADES_SCRIPT,
  },
];
