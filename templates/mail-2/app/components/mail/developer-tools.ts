const BASELINE_GRID_ATTR = "mailBaselineGrid";
const BASELINE_GRID_STYLE_ID = "mail-baseline-grid-style";
const BASELINE_GRID_CSS = `[data-mail-baseline-grid="true"] {
  background-image: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 23px,
    hsl(var(--muted-foreground) / 0.28) 23px,
    hsl(var(--muted-foreground) / 0.28) 24px
  );
}`;

export function isBaselineGridEnabled(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset[BASELINE_GRID_ATTR] === "true";
}

export function setBaselineGrid(enabled: boolean): boolean {
  if (typeof document === "undefined") return false;
  if (enabled) {
    document.documentElement.dataset[BASELINE_GRID_ATTR] = "true";
    if (!document.getElementById(BASELINE_GRID_STYLE_ID)) {
      const style = document.createElement("style");
      style.id = BASELINE_GRID_STYLE_ID;
      style.textContent = BASELINE_GRID_CSS;
      document.head.append(style);
    }
    return true;
  }
  delete document.documentElement.dataset[BASELINE_GRID_ATTR];
  document.getElementById(BASELINE_GRID_STYLE_ID)?.remove();
  return false;
}

export function toggleBaselineGrid(): boolean {
  return setBaselineGrid(!isBaselineGridEnabled());
}
