import type { LocalWebMod } from "./types.ts";

const CODE_SERVER_VERTICAL_TABS_MOD_ID = "vertical-tabs";

// Standalone vertical tab rail styling derived purely from active --vscode-* theme tokens.
// Works independently or alongside modern-workbench, and never hides .title:not(.tabs).
const verticalTabsStyle = `
.an-vt-rail {
  --an-vt-bg: var(--vscode-sideBar-background, var(--vscode-editor-background, #18181b));
  --an-vt-fg: var(--vscode-sideBar-foreground, var(--vscode-foreground, #e4e4e7));
  --an-vt-muted: var(--vscode-descriptionForeground, color-mix(in srgb, var(--an-vt-fg) 62%, transparent));
  --an-vt-border: var(--vscode-sideBar-border, color-mix(in srgb, var(--an-vt-fg) 12%, transparent));
  --an-vt-hover: var(--vscode-list-hoverBackground, color-mix(in srgb, var(--an-vt-fg) 8%, transparent));
  --an-vt-active-bg: var(--vscode-list-activeSelectionBackground, color-mix(in srgb, var(--an-vt-fg) 14%, transparent));
  --an-vt-active-fg: var(--vscode-list-activeSelectionForeground, var(--an-vt-fg));
  --an-vt-inactive-bg: var(--vscode-list-inactiveSelectionBackground, color-mix(in srgb, var(--an-vt-fg) 9%, transparent));
  --an-vt-input-bg: var(--vscode-input-background, color-mix(in srgb, var(--an-vt-fg) 7%, transparent));
  --an-vt-input-fg: var(--vscode-input-foreground, var(--an-vt-fg));
  --an-vt-input-border: var(--vscode-input-border, var(--an-vt-border));
  --an-vt-focus: var(--vscode-focusBorder, var(--vscode-textLink-foreground, #3b82f6));
  --an-vt-badge-bg: var(--vscode-badge-background, color-mix(in srgb, var(--an-vt-fg) 16%, transparent));
  --an-vt-badge-fg: var(--vscode-badge-foreground, var(--an-vt-fg));
  --an-vt-shadow: 0 18px 44px rgba(0, 0, 0, 0.36), 0 2px 10px rgba(0, 0, 0, 0.2);
  position: fixed;
  border-radius: 0 var(--vscode-cornerRadius-large, 8px) var(--vscode-cornerRadius-large, 8px) 0;
  z-index: 42;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: var(--an-vt-bg);
  color: var(--an-vt-fg);
  font: 400 12.5px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
  user-select: none;
  overflow: hidden;
  border-color: var(--an-vt-border);
  border-style: solid;
  border-width: 0;
}

.an-vt-rail[data-an-vt-theme="light"] {
  --an-vt-shadow: 0 16px 40px rgba(0, 0, 0, 0.14), 0 2px 8px rgba(0, 0, 0, 0.08);
}

.an-vt-rail[data-an-vt-theme="hc-dark"],
.an-vt-rail[data-an-vt-theme="hc-light"] {
  --an-vt-border: var(--vscode-contrastBorder, currentColor);
  --an-vt-shadow: none;
}

.an-vt-rail[data-an-vt-surface="docked"][data-an-vt-side="left"] {
  border-right-width: 1px;
}

.an-vt-rail[data-an-vt-surface="docked"][data-an-vt-side="right"] {
  border-left-width: 1px;
  border-radius: var(--vscode-cornerRadius-large, 8px) 0 0 var(--vscode-cornerRadius-large, 8px);
}

.an-vt-rail[data-an-vt-surface="peek"] {
  top: 8px;
  bottom: 28px;
  border-width: 1px;
  border-radius: 10px;
  box-shadow: var(--an-vt-shadow);
  transition: transform 140ms ease, opacity 140ms ease;
}

.an-vt-rail[data-an-vt-surface="peek"][data-an-vt-side="left"] {
  left: 8px;
}

.an-vt-rail[data-an-vt-surface="peek"][data-an-vt-side="right"] {
  right: 8px;
}

.an-vt-rail[hidden] {
  display: none !important;
}

.an-vt-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  height: 35px;
  padding: 0 8px 0 12px;
  border-bottom: 1px solid var(--an-vt-border);
  flex: 0 0 auto;
}

.an-vt-heading {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--an-vt-muted);
}

.an-vt-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--an-vt-badge-bg);
  color: var(--an-vt-badge-fg);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0;
}

.an-vt-controls {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}

.an-vt-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--an-vt-muted);
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease;
}

.an-vt-icon-btn:hover {
  background: var(--an-vt-hover);
  color: var(--an-vt-fg);
}

.an-vt-icon-btn[aria-pressed="true"] {
  background: var(--an-vt-inactive-bg);
  color: var(--an-vt-fg);
}

.an-vt-icon-btn:focus-visible,
.an-vt-tab:focus-visible,
.an-vt-group-toggle:focus-visible,
.an-vt-activity-btn:focus-visible,
.an-vt-status-btn:focus-visible,
.an-vt-group-bar:focus-visible,
.an-vt-resize:focus-visible {
  outline: 1.5px solid var(--an-vt-focus);
  outline-offset: -1.5px;
}

.an-vt-search-wrap {
  padding: 8px 8px 6px;
  flex: 0 0 auto;
}

.an-vt-search {
  width: 100%;
  box-sizing: border-box;
  height: 28px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid var(--an-vt-input-border);
  background: var(--an-vt-input-bg);
  color: var(--an-vt-input-fg);
  font: inherit;
  font-size: 12px;
  outline: none;
}

.an-vt-search::placeholder {
  color: var(--an-vt-muted);
}

.an-vt-search:focus {
  border-color: var(--an-vt-focus);
}

.an-vt-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 2px 6px 10px;
}

.an-vt-section-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 4px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--an-vt-muted);
}

.an-vt-divider {
  height: 1px;
  margin: 6px 8px;
  background: var(--an-vt-border);
}

.an-vt-group {
  margin-bottom: 6px;
}

.an-vt-group-header {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 2px 2px;
}

.an-vt-group-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  height: 24px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--an-vt-muted);
  font: 600 11px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  text-align: left;
  cursor: pointer;
}

.an-vt-group-toggle:hover {
  background: var(--an-vt-hover);
  color: var(--an-vt-fg);
}

.an-vt-group-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: transparent;
  flex: 0 0 auto;
}

.an-vt-group[data-an-vt-group-active="true"] .an-vt-group-dot {
  background: var(--an-vt-focus);
}

.an-vt-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.an-vt-tab {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  box-sizing: border-box;
  min-height: 30px;
  padding: 4px 6px 4px 8px;
  border-radius: 7px;
  color: var(--an-vt-fg);
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}

.an-vt-tab:hover {
  background: var(--an-vt-hover);
}

.an-vt-tab[aria-selected="true"] {
  background: var(--an-vt-inactive-bg);
  font-weight: 500;
}

.an-vt-tab[data-an-vt-active-group="true"][aria-selected="true"] {
  background: var(--an-vt-active-bg);
  color: var(--an-vt-active-fg);
  box-shadow: inset 2px 0 var(--an-vt-focus);
}

.an-vt-tab[data-an-vt-pinned="true"] {
  min-height: 28px;
  background: color-mix(in srgb, var(--an-vt-fg) 4%, transparent);
}

.an-vt-tab[data-an-vt-pinned="true"]:hover {
  background: var(--an-vt-hover);
}

.an-vt-tab[data-an-vt-pinned="true"][aria-selected="true"] {
  background: var(--an-vt-active-bg);
  color: var(--an-vt-active-fg);
}

.an-vt-tab-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  min-width: 16px;
  height: 16px;
  line-height: 16px;
}

.an-vt-tab-icon::before {
  align-self: center;
  line-height: 16px !important;
  height: 16px !important;
  padding-right: 0 !important;
  margin-right: 0 !important;
}

.an-vt-tab-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  flex: 1 1 auto;
}

.an-vt-tab-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 0 1 auto;
}

.an-vt-tab[data-an-vt-preview="true"] .an-vt-tab-name {
  font-style: italic;
}

.an-vt-tab[data-an-vt-strikethrough="true"] .an-vt-tab-name {
  text-decoration: line-through;
  opacity: 0.72;
}

.an-vt-tab-desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  opacity: 0.65;
  flex: 0 2 auto;
}

.an-vt-tab-meta {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}

.an-vt-dirty-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: currentColor;
  opacity: 0.78;
  margin-inline: 4px;
}

.an-vt-tab:hover .an-vt-dirty-dot,
.an-vt-tab:focus-within .an-vt-dirty-dot {
  display: none;
}

.an-vt-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  opacity: 0;
  cursor: pointer;
  transition: opacity 100ms ease, background-color 100ms ease;
}

.an-vt-tab:hover .an-vt-close-btn,
.an-vt-tab:focus-within .an-vt-close-btn,
.an-vt-tab[aria-selected="true"] .an-vt-close-btn,
.an-vt-tab[data-an-vt-pinned="true"] .an-vt-close-btn {
  opacity: 0.72;
}

.an-vt-tab[data-an-vt-dirty="true"]:not(:hover):not(:focus-within) .an-vt-close-btn {
  display: none;
}

.an-vt-close-btn:hover {
  opacity: 1 !important;
  background: color-mix(in srgb, currentColor 14%, transparent);
}

.an-vt-empty {
  padding: 18px 10px;
  text-align: center;
  font-size: 12px;
  color: var(--an-vt-muted);
}

.an-vt-resize {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 6px;
  cursor: col-resize;
  background: transparent;
}

.an-vt-rail[data-an-vt-side="left"] .an-vt-resize {
  right: 0;
}

.an-vt-rail[data-an-vt-side="right"] .an-vt-resize {
  left: 0;
}

.an-vt-resize:hover {
  background: color-mix(in srgb, var(--an-vt-focus) 36%, transparent);
}

.an-vt-activity-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  margin: 4px auto;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--vscode-activityBar-inactiveForeground, var(--vscode-foreground, currentColor));
  cursor: pointer;
  flex: 0 0 auto;
  transition: background-color 110ms ease, color 110ms ease;
}

.an-vt-activity-btn:hover {
  color: var(--vscode-activityBar-foreground, currentColor);
  background: color-mix(in srgb, currentColor 10%, transparent);
}

.an-vt-activity-btn[aria-pressed="true"] {
  color: var(--vscode-activityBar-foreground, currentColor);
  background: color-mix(in srgb, currentColor 14%, transparent);
}

.part.sidebar .has-composite-bar > .an-vt-activity-btn {
  position: absolute;
  inset-inline-end: 5px;
  top: 3px;
  width: 26px;
  height: 26px;
  margin: 0;
  border-radius: 6px;
  color: var(--vscode-foreground);
}

.part.sidebar .an-vt-activity-btn svg {
  width: 17px;
  height: 17px;
}

.monaco-workbench:has(.an-vt-activity-btn[aria-pressed="true"]) :is(.part.activitybar, .part.sidebar > .has-composite-bar) .action-item.checked {
  & .active-item-indicator { display: none; }
  & > .action-label {
    background: transparent !important;
    color: var(--vscode-activityBar-inactiveForeground) !important;
  }
}

.an-vt-status-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.an-vt-status-btn:hover {
  background: rgba(128, 128, 128, 0.22);
}

/* Keep native .tabs-container mounted offscreen so VS Code tab actions and ask-selection keep working. */
html[data-an-vt-hide-horizontal="1"] .part.editor .editor-group-container > .title.tabs > .tabs-and-actions-container > .monaco-scrollable-element {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
}

.an-vt-group-bar {
  display: none;
  align-items: center;
  gap: 7px;
  min-width: 0;
  max-width: calc(100% - 96px);
  height: 25px;
  margin: 5px auto 5px 8px;
  padding: 0 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--vscode-tab-activeForeground, var(--vscode-foreground, inherit));
  font: 500 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
}

html[data-an-vt-hide-horizontal="1"] .an-vt-group-bar {
  display: inline-flex;
}

.an-vt-group-bar:hover {
  background: color-mix(in srgb, currentColor 10%, transparent);
}

.an-vt-group-bar-tag {
  font-size: 10.5px;
  font-weight: 600;
  opacity: 0.65;
  flex: 0 0 auto;
}

.an-vt-group-bar-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (prefers-reduced-motion: reduce) {
  .an-vt-rail,
  .an-vt-icon-btn,
  .an-vt-tab,
  .an-vt-close-btn,
  .an-vt-activity-btn {
    transition-duration: 0.001ms !important;
  }
}
`;

// Mirrors native VS Code editor groups and tabs into an accessible vertical rail, delegating
// every activation, close/unpin, preview-promote, and context-menu action to the real native tab.
const verticalTabsScript = `(() => {
  const HANDLE = Symbol.for("an.codeOss.verticalTabs");
  const existing = window[HANDLE];
  if (existing && typeof existing.teardown === "function") existing.teardown();

  const STORAGE_KEY = "an.codeOss.verticalTabs.v1";
  const MIN_WIDTH = 200;
  const MAX_WIDTH = 380;
  const DEFAULT_WIDTH = 248;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const root = document.documentElement;
  const controller = new AbortController();
  const { signal } = controller;

  const clampWidth = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return DEFAULT_WIDTH;
    return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(num)));
  };

  const loadPrefs = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    // coercion-ok: Missing or malformed preferences use the default layout.
    } catch {
      return {};
    }
  };

  const savePrefs = (prefs) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    // coercion-ok: Keep the live layout when the guest disables local storage.
    } catch {
    }
  };

  const stored = loadPrefs();
  const state = {
    mode: stored.mode === "peek" ? "peek" : "docked",
    open: stored.open !== false,
    peekOpen: false,
    hideHorizontal: stored.hideHorizontal !== false,
    width: clampWidth(stored.width),
    filter: "",
    collapsedGroups: new Set(),
  };

  const persist = () =>
    savePrefs({
      mode: state.mode,
      open: state.open,
      hideHorizontal: state.hideHorizontal,
      width: state.width,
    });

  const makeSvg = (paths, size = 14) => {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");
    for (const d of paths) {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "1.4");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      svg.appendChild(path);
    }
    return svg;
  };

  const ICONS = {
    rail: [
      "M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z",
      "M6 3.5v9",
      "M3.5 6h1.2",
      "M3.5 8.5h1.2",
    ],
    dock: [
      "M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z",
      "M6.5 3.5v9",
    ],
    peek: [
      "M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z",
      "M5.5 5.5h5v5h-5z",
    ],
    horizTabs: [
      "M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z",
      "M2 6.5h12",
      "M6.5 3.5v3",
    ],
    close: ["M4.5 4.5l7 7", "M11.5 4.5l-7 7"],
    pin: ["M6 3.5h4l-.7 3.5 1.7 1.5v1H5v-1l1.7-1.5L6 3.5Z", "M8 9.5v3.5"],
    chevronDown: ["M4.5 6.2L8 9.8l3.5-3.6"],
    chevronRight: ["M6.2 4.5L9.8 8l-3.6 3.5"],
  };

  let rafId = 0;
  let destroyed = false;
  let lastRenderSignature = "";
  let previousTabs = new Map();
  let currentGroups = [];
  let rowEntries = new WeakMap();
  let observedSidebar = null;
  let resizeObserver = null;
  let mutationObserver = null;
  let activityBtn = null;
  let statusBtn = null;

  const rail = document.createElement("aside");
  rail.className = "an-vt-rail";
  rail.setAttribute("role", "complementary");
  rail.setAttribute("aria-label", "Vertical editor tabs");
  rail.setAttribute("data-an-vt-surface", "docked");
  rail.setAttribute("data-an-vt-side", "left");

  const header = document.createElement("div");
  header.className = "an-vt-header";

  const heading = document.createElement("div");
  heading.className = "an-vt-heading";
  const headingLabel = document.createElement("span");
  headingLabel.textContent = "Tabs";
  const countBadge = document.createElement("span");
  countBadge.className = "an-vt-count";
  countBadge.textContent = "0";
  heading.append(headingLabel, countBadge);

  const controls = document.createElement("div");
  controls.className = "an-vt-controls";

  const modeBtn = document.createElement("button");
  modeBtn.type = "button";
  modeBtn.className = "an-vt-icon-btn";
  modeBtn.setAttribute("data-an-vt-action", "toggle-mode");

  const horizBtn = document.createElement("button");
  horizBtn.type = "button";
  horizBtn.className = "an-vt-icon-btn";
  horizBtn.setAttribute("data-an-vt-action", "toggle-horizontal");

  const dismissBtn = document.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.className = "an-vt-icon-btn";
  dismissBtn.setAttribute("data-an-vt-action", "close-rail");
  dismissBtn.setAttribute("aria-label", "Hide vertical tabs (Option+Shift+V)");
  dismissBtn.title = "Hide vertical tabs (Option+Shift+V)";
  dismissBtn.appendChild(makeSvg(ICONS.close, 13));

  controls.append(modeBtn, horizBtn, dismissBtn);
  header.append(heading, controls);

  const searchWrap = document.createElement("div");
  searchWrap.className = "an-vt-search-wrap";
  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "an-vt-search";
  searchInput.placeholder = "Filter open tabs...";
  searchInput.setAttribute("aria-label", "Filter open tabs");
  searchInput.autocomplete = "off";
  searchInput.spellcheck = false;
  searchWrap.appendChild(searchInput);

  const body = document.createElement("div");
  body.className = "an-vt-body";

  const resizeHandle = document.createElement("div");
  resizeHandle.className = "an-vt-resize";
  resizeHandle.setAttribute("role", "separator");
  resizeHandle.setAttribute("aria-orientation", "vertical");
  resizeHandle.setAttribute("aria-label", "Resize vertical tabs width");
  resizeHandle.setAttribute("aria-valuemin", String(MIN_WIDTH));
  resizeHandle.setAttribute("aria-valuemax", String(MAX_WIDTH));
  resizeHandle.setAttribute("aria-valuenow", String(state.width));
  resizeHandle.tabIndex = 0;

  rail.append(header, searchWrap, body, resizeHandle);

  const detectTheme = () => {
    const wb = document.querySelector(".monaco-workbench");
    if (!wb) return "dark";
    if (wb.classList.contains("hc-black")) return "hc-dark";
    if (wb.classList.contains("hc-light")) return "hc-light";
    if (wb.classList.contains("vs")) return "light";
    return "dark";
  };

  const detectSide = () => {
    const sidebar = document.querySelector(".part.sidebar");
    if (sidebar && sidebar.classList.contains("right")) return "right";
    const activity = document.querySelector(".part.activitybar");
    if (activity && activity.classList.contains("right")) return "right";
    return "left";
  };

  const isVisibleBox = (el, minWidth = 1, minHeight = 1) => {
    if (!el || !el.isConnected) return false;
    if (el.hidden) return false;
    const style = typeof window.getComputedStyle === "function" ? window.getComputedStyle(el) : null;
    if (style && (style.display === "none" || style.visibility === "hidden")) return false;
    const rect = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
    if (!rect) return false;
    return rect.width >= minWidth && rect.height >= minHeight;
  };

  const horizontalBar = () => document.querySelector(".part.sidebar > .has-composite-bar.header-or-footer");

  const getSidebarRect = () => {
    const sidebar = document.querySelector(".part.sidebar");
    if (!isVisibleBox(sidebar, 140, 120)) return null;
    const bounds = sidebar.getBoundingClientRect();
    const bar = horizontalBar();
    if (!isVisibleBox(bar)) return bounds;
    const horizontal = bar.getBoundingClientRect();
    const top = bar.classList.contains("header") ? horizontal.bottom : bounds.top;
    const bottom = bar.classList.contains("footer") ? horizontal.top : bounds.bottom;
    return { top, left: bounds.left, width: bounds.width, height: bottom - top };
  };

  const effectiveSurface = () => {
    if (state.mode === "docked" && getSidebarRect()) return "docked";
    return "peek";
  };

  const isRailShown = () => {
    const surface = effectiveSurface();
    return surface === "docked" ? state.open : state.peekOpen;
  };

  const focusActiveEditor = () => {
    const target =
      document.querySelector(".part.editor .editor-group-container.active .monaco-editor textarea") ||
      document.querySelector(".part.editor .editor-group-container.active") ||
      document.querySelector(".part.editor");
    if (target && typeof target.focus === "function") target.focus();
  };

  const dispatchNativePointer = (target, button = 0) => {
    if (!target || !target.isConnected) return;
    const opts = { bubbles: true, cancelable: true, button, buttons: button === 0 ? 1 : 4, detail: 1 };
    if (typeof PointerEvent === "function") {
      target.dispatchEvent(new PointerEvent("pointerdown", opts));
    }
    target.dispatchEvent(new MouseEvent("mousedown", opts));
    if (typeof PointerEvent === "function") {
      target.dispatchEvent(new PointerEvent("pointerup", { ...opts, buttons: 0 }));
    }
    target.dispatchEvent(new MouseEvent("mouseup", { ...opts, buttons: 0 }));
    if (button === 0) {
      target.dispatchEvent(new MouseEvent("click", { ...opts, buttons: 0 }));
    } else {
      target.dispatchEvent(new MouseEvent("auxclick", { ...opts, buttons: 0 }));
    }
  };

  const activateNativeTab = (entry) => {
    if (entry.nativeTab && entry.nativeTab.isConnected) {
      dispatchNativePointer(entry.nativeTab, 0);
    } else if (entry.groupEl && entry.groupEl.isConnected) {
      dispatchNativePointer(entry.groupEl, 0);
    }
    if (effectiveSurface() === "peek") {
      state.peekOpen = false;
      updateLayout();
      focusActiveEditor();
    }
    scheduleSync();
  };

  const promoteNativeTab = (entry) => {
    if (!entry.nativeTab || !entry.nativeTab.isConnected) return;
    entry.nativeTab.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2 }),
    );
    scheduleSync();
  };

  const closeNativeTab = (entry) => {
    if (entry.closeAction && entry.closeAction.isConnected) {
      dispatchNativePointer(entry.closeAction, 0);
    } else if (entry.nativeTab && entry.nativeTab.isConnected && entry.hasTabsStrip) {
      dispatchNativePointer(entry.nativeTab, 1);
    }
    scheduleSync();
  };

  const openNativeContextMenu = (entry, clientX, clientY) => {
    if (!entry.nativeTab || !entry.nativeTab.isConnected) return;
    entry.nativeTab.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
        buttons: 2,
        clientX,
        clientY,
      }),
    );
  };

  const safeIconClasses = (el) => {
    if (!el || !el.classList) return [];
    return Array.from(el.classList).filter((name) =>
      /^(?:monaco-icon-label|file-icon|.*-icon)$/.test(name),
    );
  };

  const directTitle = (groupEl) => {
    for (const child of Array.from(groupEl.children || [])) {
      if (child.classList && child.classList.contains("title")) return child;
    }
    return groupEl.querySelector(".title");
  };

  const collectGroups = () => {
    const raw = Array.from(document.querySelectorAll(".part.editor .editor-group-container"));
    const indexed = raw.map((el, index) => {
      const rect = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
      return { el, index, top: rect ? rect.top : 0, left: rect ? rect.left : 0 };
    });
    indexed.sort((a, b) => a.top - b.top || a.left - b.left || a.index - b.index);

    return indexed.map(({ el: groupEl }, groupIndex) => {
      const titleEl = directTitle(groupEl);
      const hasTabsStrip = Boolean(titleEl && titleEl.classList.contains("tabs"));
      const activeGroup = groupEl.classList.contains("active");
      const tabs = [];

      if (hasTabsStrip && titleEl) {
        const nativeTabs = Array.from(titleEl.querySelectorAll(".tabs-container > .tab"));
        for (let tabIndex = 0; tabIndex < nativeTabs.length; tabIndex++) {
          const nativeTab = nativeTabs[tabIndex];
          const iconLabel = nativeTab.querySelector(".monaco-icon-label");
          const nameEl = nativeTab.querySelector(".label-name");
          const descEl = nativeTab.querySelector(".label-description");
          const closeAction = nativeTab.querySelector(".tab-actions .action-label");
          const name =
            (nameEl && nameEl.textContent ? nameEl.textContent.trim() : "") ||
            (nativeTab.getAttribute("aria-label") || "").split(",")[0].trim() ||
            nativeTab.getAttribute("title") ||
            "Untitled";
          const description = descEl && descEl.textContent ? descEl.textContent.trim() : "";
          const tooltip = nativeTab.getAttribute("title") || nativeTab.getAttribute("aria-label") || name;
          const active =
            nativeTab.classList.contains("active") || nativeTab.getAttribute("aria-selected") === "true";
          const dirty = nativeTab.classList.contains("dirty");
          const pinned = nativeTab.classList.contains("sticky");
          const preview =
            nativeTab.classList.contains("italic") ||
            Boolean(iconLabel && iconLabel.classList.contains("italic")) ||
            Boolean(nameEl && nameEl.classList.contains("italic"));
          const strikethrough = nativeTab.classList.contains("strikethrough");
          const labelColor =
            (iconLabel && iconLabel.style && iconLabel.style.color) ||
            (nameEl && nameEl.style && nameEl.style.color) ||
            "";
          tabs.push({
            key: groupIndex + ":" + tabIndex + ":" + name + ":" + description,
            groupEl,
            groupIndex,
            activeGroup,
            hasTabsStrip: true,
            nativeTab,
            closeAction,
            canClose: true,
            name,
            description,
            tooltip,
            active,
            dirty,
            pinned,
            preview,
            strikethrough,
            iconClasses: safeIconClasses(iconLabel),
            labelColor,
          });
        }
      } else if (titleEl && !groupEl.classList.contains("empty")) {
        const iconLabel = titleEl.querySelector(".monaco-icon-label");
        const nameEl = titleEl.querySelector(".label-name");
        const descEl = titleEl.querySelector(".label-description");
        const name = nameEl && nameEl.textContent ? nameEl.textContent.trim() : "";
        if (name) {
          tabs.push({
            key: groupIndex + ":single:" + name,
            groupEl,
            groupIndex,
            activeGroup,
            hasTabsStrip: false,
            nativeTab: titleEl,
            closeAction: null,
            canClose: false,
            name,
            description: descEl && descEl.textContent ? descEl.textContent.trim() : "",
            tooltip: titleEl.getAttribute("title") || name,
            active: true,
            dirty: titleEl.classList.contains("dirty"),
            pinned: false,
            preview: Boolean(iconLabel && iconLabel.classList.contains("italic")),
            strikethrough: false,
            iconClasses: safeIconClasses(iconLabel),
            labelColor: (iconLabel && iconLabel.style && iconLabel.style.color) || "",
          });
        }
      }

      return { groupEl, titleEl, groupIndex, activeGroup, hasTabsStrip, tabs };
    });
  };

  const buildTabRow = (entry, isRovingTarget) => {
    const row = document.createElement("div");
    row.className = "an-vt-tab";
    row.setAttribute("role", "tab");
    row.setAttribute("aria-selected", entry.active ? "true" : "false");
    row.setAttribute("data-an-vt-key", entry.key);
    row.setAttribute("data-an-vt-active-group", entry.activeGroup ? "true" : "false");
    if (entry.pinned) row.setAttribute("data-an-vt-pinned", "true");
    if (entry.dirty) row.setAttribute("data-an-vt-dirty", "true");
    if (entry.preview) row.setAttribute("data-an-vt-preview", "true");
    if (entry.strikethrough) row.setAttribute("data-an-vt-strikethrough", "true");
    row.tabIndex = isRovingTarget ? 0 : -1;
    row.title = entry.tooltip;

    const ariaParts = [entry.name];
    if (entry.description) ariaParts.push(entry.description);
    if (entry.pinned) ariaParts.push("pinned");
    if (entry.dirty) ariaParts.push("unsaved changes");
    row.setAttribute("aria-label", ariaParts.join(", "));

    if (entry.iconClasses.length > 0) {
      const icon = document.createElement("span");
      icon.className = "an-vt-tab-icon " + entry.iconClasses.join(" ");
      icon.setAttribute("aria-hidden", "true");
      row.appendChild(icon);
    }

    const text = document.createElement("span");
    text.className = "an-vt-tab-text";
    if (entry.labelColor) text.style.color = entry.labelColor;

    const nameSpan = document.createElement("span");
    nameSpan.className = "an-vt-tab-name";
    nameSpan.textContent = entry.name;
    text.appendChild(nameSpan);

    if (entry.description) {
      const descSpan = document.createElement("span");
      descSpan.className = "an-vt-tab-desc";
      descSpan.textContent = entry.description;
      text.appendChild(descSpan);
    }
    row.appendChild(text);

    const meta = document.createElement("span");
    meta.className = "an-vt-tab-meta";

    if (entry.dirty) {
      const dot = document.createElement("span");
      dot.className = "an-vt-dirty-dot";
      dot.setAttribute("aria-hidden", "true");
      meta.appendChild(dot);
    }

    if (entry.canClose) {
      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "an-vt-close-btn";
      actionBtn.tabIndex = -1;
      const actionLabel = (entry.pinned ? "Unpin " : "Close ") + entry.name;
      actionBtn.setAttribute("aria-label", actionLabel);
      actionBtn.title = actionLabel;
      actionBtn.appendChild(makeSvg(entry.pinned ? ICONS.pin : ICONS.close, 12));
      actionBtn.addEventListener(
        "mousedown",
        (event) => {
          event.stopPropagation();
        },
        { signal },
      );
      actionBtn.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          event.stopPropagation();
          closeNativeTab(entry);
        },
        { signal },
      );
      meta.appendChild(actionBtn);
    }

    row.appendChild(meta);
    rowEntries.set(row, entry);
    return row;
  };

  const syncGroupBars = (groups) => {
    if (root.getAttribute("data-an-vt-hide-horizontal") !== "1") {
      for (const stale of Array.from(document.querySelectorAll(".an-vt-group-bar"))) {
        stale.remove();
      }
      return;
    }
    const activeGroupEls = new Set();
    const multiGroup = groups.length > 1;

    for (const group of groups) {
      const actionsContainer =
        group.titleEl && group.titleEl.querySelector(".tabs-and-actions-container");
      if (!actionsContainer || !group.hasTabsStrip) continue;
      activeGroupEls.add(actionsContainer);

      let bar = actionsContainer.querySelector(".an-vt-group-bar");
      const activeTab = group.tabs.find((tab) => tab.active) || group.tabs[0];
      if (!activeTab) {
        if (bar) bar.remove();
        continue;
      }

      if (!bar) {
        bar = document.createElement("button");
        bar.type = "button";
        bar.className = "an-vt-group-bar";
        bar.setAttribute("aria-label", "Open vertical tabs");
        bar.addEventListener("click", () => openRail(true), { signal });
        actionsContainer.prepend(bar);
      }

      const nextText =
        (multiGroup ? "G" + (group.groupIndex + 1) + ":" : "") +
        activeTab.name +
        (activeTab.dirty ? "*" : "");
      if (bar.getAttribute("data-an-vt-sig") !== nextText) {
        bar.setAttribute("data-an-vt-sig", nextText);
        bar.replaceChildren();
        if (multiGroup) {
          const tag = document.createElement("span");
          tag.className = "an-vt-group-bar-tag";
          tag.textContent = "Group " + (group.groupIndex + 1);
          bar.appendChild(tag);
        }
        const label = document.createElement("span");
        label.className = "an-vt-group-bar-name";
        label.textContent = activeTab.name + (activeTab.dirty ? " *" : "");
        bar.appendChild(label);
      }
    }

    for (const stale of Array.from(document.querySelectorAll(".an-vt-group-bar"))) {
      if (!activeGroupEls.has(stale.parentElement)) stale.remove();
    }
  };

  const syncTriggers = (totalCount) => {
    const shown = isRailShown();
    const bar = horizontalBar();
    const icons = bar?.querySelector(".composite-bar");
    const horizontal = icons && bar.clientWidth - icons.offsetWidth >= 36;
    const activityContent = horizontal ? bar : document.querySelector(".part.activitybar > .content");
    if (activityContent && (horizontal || isVisibleBox(document.querySelector(".part.activitybar"), 20, 20))) {
      if (!activityBtn) {
        activityBtn = document.createElement("button");
        activityBtn.type = "button";
        activityBtn.className = "an-vt-activity-btn";
        activityBtn.setAttribute("aria-label", "Toggle Vertical Tabs (Option+Shift+V)");
        activityBtn.title = "Vertical Tabs (Option+Shift+V)";
        activityBtn.appendChild(makeSvg(ICONS.rail, 22));
        activityBtn.addEventListener(
          "click",
          (event) => {
            event.stopPropagation();
            toggleRail();
          },
          { signal },
        );
      }
      if (activityBtn.parentElement !== activityContent) {
        if (horizontal) activityContent.appendChild(activityBtn);
        else activityContent.prepend(activityBtn);
      }
      activityBtn.setAttribute("aria-pressed", shown ? "true" : "false");
      if (statusBtn && statusBtn.isConnected) statusBtn.remove();
    } else {
      if (activityBtn && activityBtn.isConnected) activityBtn.remove();
      const statusLeft = document.querySelector(".part.statusbar .left-items");
      if (statusLeft) {
        if (!statusBtn) {
          statusBtn = document.createElement("button");
          statusBtn.type = "button";
          statusBtn.className = "an-vt-status-btn";
          statusBtn.setAttribute("aria-label", "Toggle Vertical Tabs (Option+Shift+V)");
          statusBtn.title = "Vertical Tabs (Option+Shift+V)";
          statusBtn.addEventListener("click", () => toggleRail(), { signal });
        }
        if (statusBtn.parentElement !== statusLeft) {
          statusLeft.prepend(statusBtn);
        }
        statusBtn.setAttribute("aria-pressed", shown ? "true" : "false");
        statusBtn.textContent = "Tabs (" + totalCount + ")";
      }
    }
  };

  const updateHeaderButtons = () => {
    const isPeekMode = state.mode === "peek";
    if (modeBtn.getAttribute("aria-pressed") !== String(isPeekMode)) {
      modeBtn.replaceChildren(makeSvg(isPeekMode ? ICONS.dock : ICONS.peek, 14));
    }
    modeBtn.setAttribute("aria-pressed", isPeekMode ? "true" : "false");
    const modeLabel = isPeekMode ? "Dock vertical tabs in sidebar" : "Show tabs on demand";
    modeBtn.setAttribute("aria-label", modeLabel);
    modeBtn.title = modeLabel;

    if (!horizBtn.firstChild) horizBtn.appendChild(makeSvg(ICONS.horizTabs, 14));
    horizBtn.setAttribute("aria-pressed", state.hideHorizontal ? "true" : "false");
    const horizLabel = state.hideHorizontal ? "Show horizontal tab bar" : "Hide horizontal tab bar";
    horizBtn.setAttribute("aria-label", horizLabel);
    horizBtn.title = horizLabel;
  };

  const updateLayout = () => {
    if (destroyed) return;
    const theme = detectTheme();
    const side = detectSide();
    const sidebarRect = getSidebarRect();
    const surface = state.mode === "docked" && sidebarRect ? "docked" : "peek";
    const shown = surface === "docked" ? state.open : state.peekOpen;

    rail.setAttribute("data-an-vt-theme", theme);
    rail.setAttribute("data-an-vt-side", side);
    rail.setAttribute("data-an-vt-surface", surface);

    if (surface === "docked" && sidebarRect) {
      rail.style.top = Math.round(sidebarRect.top) + 1 + "px";
      rail.style.left = Math.round(sidebarRect.left) + "px";
      rail.style.right = "";
      rail.style.bottom = "";
      rail.style.width = Math.round(sidebarRect.width) + "px";
      rail.style.height = Math.round(sidebarRect.height) - 2 + "px";
      resizeHandle.hidden = true;
    } else {
      rail.style.top = "";
      rail.style.left = "";
      rail.style.right = "";
      rail.style.bottom = "";
      rail.style.height = "";
      rail.style.width = state.width + "px";
      resizeHandle.hidden = false;
      resizeHandle.setAttribute("aria-valuenow", String(state.width));
    }

    rail.hidden = !shown;
    root.setAttribute("data-an-vt-enabled", "1");

    const hasAnyMultiTabStrip = currentGroups.some((group) => group.hasTabsStrip);
    if (shown && state.hideHorizontal && hasAnyMultiTabStrip) {
      root.setAttribute("data-an-vt-hide-horizontal", "1");
    } else {
      root.removeAttribute("data-an-vt-hide-horizontal");
    }

    syncGroupBars(currentGroups);
    updateHeaderButtons();
    const totalCount = currentGroups.reduce((sum, group) => sum + group.tabs.length, 0);
    syncTriggers(totalCount);
  };

  const renderTabs = () => {
    if (destroyed) return;
    const workbench = document.querySelector(".monaco-workbench");
    if (!workbench) return;
    if (rail.parentElement !== workbench) workbench.appendChild(rail);
    currentGroups = collectGroups();
    const totalTabs = currentGroups.reduce((sum, group) => sum + group.tabs.length, 0);
    const showFileIcons = Boolean(
      document.querySelector(".part.editor .title.tabs.show-file-icons, .monaco-workbench.show-file-icons"),
    );
    const query = state.filter.trim().toLowerCase();

    const sig = JSON.stringify({
      query,
      showFileIcons,
      collapsed: Array.from(state.collapsedGroups).sort(),
      groups: currentGroups.map((group) => ({
        a: group.activeGroup,
        h: group.hasTabsStrip,
        t: group.tabs.map((tab) => [
          tab.name,
          tab.description,
          tab.active,
          tab.dirty,
          tab.pinned,
          tab.preview,
          tab.strikethrough,
          tab.canClose,
          tab.labelColor,
          tab.iconClasses.join(" "),
        ]),
      })),
    });

    countBadge.textContent = String(totalTabs);
    updateLayout();

    if (sig === lastRenderSignature && currentGroups.every((group) =>
      group.tabs.every((tab) => previousTabs.get(tab.key) === tab.nativeTab))) return;
    previousTabs = new Map(currentGroups.flatMap((group) => group.tabs.map((tab) => [tab.key, tab.nativeTab])));
    lastRenderSignature = sig;

    const focusedEl = document.activeElement;
    const focusedKey =
      focusedEl && body.contains(focusedEl) ? focusedEl.getAttribute("data-an-vt-key") : null;
    const prevRows = Array.from(body.querySelectorAll(".an-vt-tab"));
    const focusedIndex = focusedKey
      ? prevRows.findIndex((row) => row.getAttribute("data-an-vt-key") === focusedKey)
      : -1;

    body.classList.toggle("show-file-icons", showFileIcons);
    rowEntries = new WeakMap();
    body.replaceChildren();

    const matchesQuery = (tab) => {
      if (!query) return true;
      return (
        tab.name.toLowerCase().includes(query) ||
        tab.description.toLowerCase().includes(query) ||
        tab.tooltip.toLowerCase().includes(query)
      );
    };

    const filteredGroups = currentGroups.map((group) => ({
      ...group,
      tabs: group.tabs.filter(matchesQuery),
    }));
    const visibleTabs = filteredGroups.flatMap((group) => group.tabs);

    if (visibleTabs.length === 0) {
      const empty = document.createElement("div");
      empty.className = "an-vt-empty";
      empty.textContent = totalTabs === 0 ? "No open editors" : "No matching tabs";
      body.appendChild(empty);
      return;
    }

    const activeTargetKey =
      (focusedKey && visibleTabs.some((tab) => tab.key === focusedKey) ? focusedKey : null) ||
      (visibleTabs.find((tab) => tab.active && tab.activeGroup) ||
        visibleTabs.find((tab) => tab.active) ||
        visibleTabs[0]).key;

    const multiGroup = currentGroups.length > 1;

    if (!multiGroup) {
      const tabs = filteredGroups[0].tabs;
      const pinned = tabs.filter((tab) => tab.pinned);
      const regular = tabs.filter((tab) => !tab.pinned);

      if (pinned.length > 0) {
        const pinnedLabel = document.createElement("div");
        pinnedLabel.className = "an-vt-section-label";
        pinnedLabel.textContent = "Pinned";
        body.appendChild(pinnedLabel);

        const pinnedList = document.createElement("div");
        pinnedList.className = "an-vt-list";
        pinnedList.setAttribute("role", "tablist");
        pinnedList.setAttribute("aria-orientation", "vertical");
        pinnedList.setAttribute("aria-label", "Pinned editor tabs");
        for (const tab of pinned) {
          pinnedList.appendChild(buildTabRow(tab, tab.key === activeTargetKey));
        }
        body.appendChild(pinnedList);
        if (regular.length > 0) {
          const divider = document.createElement("div");
          divider.className = "an-vt-divider";
          body.appendChild(divider);
        }
      }

      if (regular.length > 0) {
        const list = document.createElement("div");
        list.className = "an-vt-list";
        list.setAttribute("role", "tablist");
        list.setAttribute("aria-orientation", "vertical");
        list.setAttribute("aria-label", "Open editor tabs");
        for (const tab of regular) {
          list.appendChild(buildTabRow(tab, tab.key === activeTargetKey));
        }
        body.appendChild(list);
      }
    } else {
      for (const group of filteredGroups) {
        if (group.tabs.length === 0 && query) continue;
        const section = document.createElement("section");
        section.className = "an-vt-group";
        section.setAttribute("data-an-vt-group-active", group.activeGroup ? "true" : "false");

        const collapsed = state.collapsedGroups.has(group.groupIndex) && !query;
        const groupHeader = document.createElement("div");
        groupHeader.className = "an-vt-group-header";

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "an-vt-group-toggle";
        toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
        toggle.appendChild(makeSvg(collapsed ? ICONS.chevronRight : ICONS.chevronDown, 12));
        const dot = document.createElement("span");
        dot.className = "an-vt-group-dot";
        dot.setAttribute("aria-hidden", "true");
        const title = document.createElement("span");
        title.textContent = "Group " + (group.groupIndex + 1) + " (" + group.tabs.length + ")";
        toggle.append(dot, title);
        toggle.addEventListener(
          "click",
          () => {
            if (state.collapsedGroups.has(group.groupIndex)) {
              state.collapsedGroups.delete(group.groupIndex);
            } else {
              state.collapsedGroups.add(group.groupIndex);
            }
            lastRenderSignature = "";
            renderTabs();
          },
          { signal },
        );
        groupHeader.appendChild(toggle);
        section.appendChild(groupHeader);

        if (!collapsed) {
          const list = document.createElement("div");
          list.className = "an-vt-list";
          list.setAttribute("role", "tablist");
          list.setAttribute("aria-orientation", "vertical");
          list.setAttribute("aria-label", "Editor Group " + (group.groupIndex + 1) + " tabs");
          const ordered = [
            ...group.tabs.filter((tab) => tab.pinned),
            ...group.tabs.filter((tab) => !tab.pinned),
          ];
          for (const tab of ordered) {
            list.appendChild(buildTabRow(tab, tab.key === activeTargetKey));
          }
          section.appendChild(list);
        }
        body.appendChild(section);
      }
    }

    if (focusedKey) {
      const nextRows = Array.from(body.querySelectorAll(".an-vt-tab"));
      const match =
        nextRows.find((row) => row.getAttribute("data-an-vt-key") === focusedKey) ||
        nextRows[Math.min(Math.max(focusedIndex, 0), nextRows.length - 1)];
      if (match && typeof match.focus === "function") match.focus();
    }
  };

  const scheduleSync = () => {
    if (destroyed || rafId) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      observeSidebar();
      renderTabs();
    });
  };

  const openRail = (focusList = false) => {
    if (effectiveSurface() === "docked") {
      state.open = true;
      persist();
    } else {
      state.peekOpen = true;
    }
    updateLayout();
    if (focusList) {
      const target =
        body.querySelector('.an-vt-tab[tabindex="0"]') ||
        body.querySelector(".an-vt-tab") ||
        searchInput;
      if (target && typeof target.focus === "function") target.focus();
    }
  };

  const closeRail = (restoreFocus = false) => {
    if (effectiveSurface() === "docked") {
      state.open = false;
      persist();
    } else {
      state.peekOpen = false;
    }
    updateLayout();
    if (restoreFocus) focusActiveEditor();
  };

  const toggleRail = () => {
    if (isRailShown()) closeRail(true);
    else openRail(true);
  };

  const setRovingFocus = (rows, nextIndex) => {
    if (rows.length === 0) return;
    const bounded = ((nextIndex % rows.length) + rows.length) % rows.length;
    for (let i = 0; i < rows.length; i++) {
      rows[i].tabIndex = i === bounded ? 0 : -1;
    }
    rows[bounded].focus();
  };

  body.addEventListener(
    "click",
    (event) => {
      const row = event.target && event.target.closest ? event.target.closest(".an-vt-tab") : null;
      if (!row) return;
      if (event.target.closest && event.target.closest(".an-vt-close-btn")) return;
      const entry = rowEntries.get(row);
      if (entry) activateNativeTab(entry);
    },
    { signal },
  );

  body.addEventListener(
    "dblclick",
    (event) => {
      const row = event.target && event.target.closest ? event.target.closest(".an-vt-tab") : null;
      if (!row) return;
      const entry = rowEntries.get(row);
      if (entry) promoteNativeTab(entry);
    },
    { signal },
  );

  body.addEventListener(
    "auxclick",
    (event) => {
      if (event.button !== 1) return;
      const row = event.target && event.target.closest ? event.target.closest(".an-vt-tab") : null;
      if (!row) return;
      const entry = rowEntries.get(row);
      if (entry && entry.canClose) {
        event.preventDefault();
        closeNativeTab(entry);
      }
    },
    { signal },
  );

  body.addEventListener(
    "contextmenu",
    (event) => {
      const row = event.target && event.target.closest ? event.target.closest(".an-vt-tab") : null;
      if (!row) return;
      const entry = rowEntries.get(row);
      if (!entry) return;
      event.preventDefault();
      event.stopPropagation();
      openNativeContextMenu(entry, event.clientX, event.clientY);
    },
    { signal },
  );

  body.addEventListener(
    "keydown",
    (event) => {
      const row = event.target && event.target.closest ? event.target.closest(".an-vt-tab") : null;
      if (!row) return;
      const rows = Array.from(body.querySelectorAll(".an-vt-tab"));
      const index = rows.indexOf(row);
      if (index === -1) return;
      const entry = rowEntries.get(row);

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setRovingFocus(rows, index + 1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setRovingFocus(rows, index - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        setRovingFocus(rows, 0);
      } else if (event.key === "End") {
        event.preventDefault();
        setRovingFocus(rows, rows.length - 1);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (entry) activateNativeTab(entry);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        if (entry && entry.canClose) closeNativeTab(entry);
      } else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
        event.preventDefault();
        if (entry) {
          const rect =
            typeof row.getBoundingClientRect === "function"
              ? row.getBoundingClientRect()
              : { left: 24, top: 24, height: 24 };
          openNativeContextMenu(entry, Math.round(rect.left + 24), Math.round(rect.top + rect.height / 2));
        }
      } else if (event.key === "/") {
        event.preventDefault();
        searchInput.focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        if (effectiveSurface() === "peek") closeRail(true);
        else focusActiveEditor();
      }
    },
    { signal },
  );

  searchInput.addEventListener(
    "input",
    () => {
      state.filter = searchInput.value;
      renderTabs();
    },
    { signal },
  );

  searchInput.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "ArrowDown") {
        const rows = Array.from(body.querySelectorAll(".an-vt-tab"));
        if (rows.length > 0) {
          event.preventDefault();
          setRovingFocus(rows, 0);
        }
      } else if (event.key === "Enter") {
        const first = body.querySelector(".an-vt-tab");
        const entry = first ? rowEntries.get(first) : null;
        if (entry) {
          event.preventDefault();
          state.filter = "";
          searchInput.value = "";
          renderTabs();
          activateNativeTab(entry);
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        if (state.filter) {
          state.filter = "";
          searchInput.value = "";
          renderTabs();
        } else if (effectiveSurface() === "peek") {
          closeRail(true);
        } else {
          focusActiveEditor();
        }
      }
    },
    { signal },
  );

  modeBtn.addEventListener(
    "click",
    () => {
      if (state.mode === "docked") {
        state.mode = "peek";
        state.peekOpen = true;
      } else {
        state.mode = "docked";
        state.open = true;
      }
      persist();
      updateLayout();
    },
    { signal },
  );

  horizBtn.addEventListener(
    "click",
    () => {
      state.hideHorizontal = !state.hideHorizontal;
      persist();
      updateLayout();
    },
    { signal },
  );

  dismissBtn.addEventListener(
    "click",
    () => closeRail(true),
    { signal },
  );

  resizeHandle.addEventListener(
    "mousedown",
    (startEvent) => {
      if (effectiveSurface() !== "peek") return;
      startEvent.preventDefault();
      const startX = startEvent.clientX;
      const startWidth = state.width;
      const side = detectSide();
      const move = (moveEvent) => {
        const delta = side === "left" ? moveEvent.clientX - startX : startX - moveEvent.clientX;
        state.width = clampWidth(startWidth + delta);
        updateLayout();
      };
      const up = () => {
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
        persist();
      };
      window.addEventListener("mousemove", move, { signal });
      window.addEventListener("mouseup", up, { signal });
    },
    { signal },
  );

  resizeHandle.addEventListener(
    "keydown",
    (event) => {
      if (effectiveSurface() !== "peek") return;
      const step = event.shiftKey ? 32 : 16;
      const side = detectSide();
      let next = state.width;
      if (event.key === "ArrowRight") next += side === "left" ? step : -step;
      else if (event.key === "ArrowLeft") next += side === "left" ? -step : step;
      else if (event.key === "Home") next = MIN_WIDTH;
      else if (event.key === "End") next = MAX_WIDTH;
      else return;
      event.preventDefault();
      state.width = clampWidth(next);
      persist();
      updateLayout();
    },
    { signal },
  );

  // Clicking any native Activity Bar item yields the docked sidebar slot back to that view.
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;
      if (!target || !target.closest) return;
      if (activityBtn && activityBtn.contains(target)) return;
      if (statusBtn && statusBtn.contains(target)) return;
      if (effectiveSurface() === "peek") {
        if (state.peekOpen && !rail.contains(target) && !target.closest(".context-view")) {
          state.peekOpen = false;
          updateLayout();
        }
        return;
      }
      if (state.open && target.closest(".part.activitybar .composite-bar .action-item, .part.sidebar > .has-composite-bar .composite-bar .action-item")) {
        if (target.closest(".action-item.checked")) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        state.open = false;
        persist();
        updateLayout();
      }
    },
    { capture: true, signal },
  );

  // Capture first so macOS Option+Shift+V cannot insert a character into an active editor.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.code !== "KeyV" || !event.altKey || !event.shiftKey || event.metaKey || event.ctrlKey)
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleRail();
    },
    { capture: true, signal },
  );

  window.addEventListener("resize", () => updateLayout(), { signal });

  const observeSidebar = () => {
    if (typeof ResizeObserver !== "function") return;
    const sidebar = document.querySelector(".part.sidebar");
    if (sidebar === observedSidebar) return;
    if (resizeObserver) resizeObserver.disconnect();
    observedSidebar = sidebar;
    if (sidebar) {
      resizeObserver = new ResizeObserver(() => updateLayout());
      resizeObserver.observe(sidebar);
    }
  };

  const isIgnoredMutation = (target) => {
    if (!target) return false;
    const el = target.nodeType === 1 ? target : target.parentElement;
    if (!el || !el.closest) return false;
    return Boolean(
      rail.contains(el) ||
        el.closest(
          ".an-vt-activity-btn, .an-vt-status-btn, .an-vt-group-bar, .editor-instance, .xterm, .monaco-list-rows",
        ),
    );
  };

  const mount = () => {
    if (destroyed || !document.body) return;
    observeSidebar();
    renderTabs();
  };

  const teardown = () => {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (mutationObserver) {
      mutationObserver.disconnect();
      mutationObserver = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    observedSidebar = null;
    if (rail.isConnected) rail.remove();
    if (activityBtn && activityBtn.isConnected) activityBtn.remove();
    if (statusBtn && statusBtn.isConnected) statusBtn.remove();
    for (const bar of Array.from(document.querySelectorAll(".an-vt-group-bar"))) {
      bar.remove();
    }
    root.removeAttribute("data-an-vt-enabled");
    root.removeAttribute("data-an-vt-hide-horizontal");
    if (window[HANDLE] && window[HANDLE].teardown === teardown) {
      delete window[HANDLE];
    }
  };

  window[HANDLE] = { teardown };
  window.addEventListener("pagehide", teardown, { signal });

  mutationObserver = new MutationObserver((records) => {
    if (records.every((record) => isIgnoredMutation(record.target))) return;
    scheduleSync();
  });
  mutationObserver.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "style", "aria-selected", "title", "aria-label"],
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true, signal });
  } else {
    mount();
  }
})();
`;

export const verticalTabsMod: LocalWebMod = {
  id: CODE_SERVER_VERTICAL_TABS_MOD_ID,
  name: "Vertical Tabs",
  description:
    "Search open files by editor group in a sidebar you can toggle with Option+Shift+V.",
  style: verticalTabsStyle,
  script: verticalTabsScript,
};
