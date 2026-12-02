export interface DesignBreakpointOption {
  id: string;
  label: string;
  widthPx: number;
}

const EMPTY_DESIGN_BREAKPOINTS: DesignBreakpointOption[] = Object.freeze(
  [],
) as unknown as DesignBreakpointOption[];

function defaultBreakpointLabel(widthPx: number): string {
  if (widthPx >= 1024) return "Desktop";
  if (widthPx >= 600) return "Tablet";
  return "Mobile";
}

export function deriveDesignBreakpoints(
  designDataJson: Record<string, unknown>,
): DesignBreakpointOption[] {
  if (Array.isArray(designDataJson)) {
    return EMPTY_DESIGN_BREAKPOINTS;
  }
  const raw = designDataJson.breakpointSet;
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    !Array.isArray((raw as Record<string, unknown>).breakpoints)
  ) {
    return EMPTY_DESIGN_BREAKPOINTS;
  }
  const entries = (raw as { breakpoints: unknown[] }).breakpoints;
  const seenIds = new Set<string>();
  const seenWidths = new Set<number>();
  const parsed: DesignBreakpointOption[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const bp = entry as {
      id?: unknown;
      widthPx?: unknown;
      label?: unknown;
    };
    if (typeof bp.id !== "string") continue;
    const id = bp.id.trim();
    if (!id || seenIds.has(id)) continue;
    if (
      typeof bp.widthPx !== "number" ||
      !Number.isFinite(bp.widthPx) ||
      bp.widthPx <= 0 ||
      seenWidths.has(bp.widthPx)
    ) {
      continue;
    }
    seenIds.add(id);
    seenWidths.add(bp.widthPx);
    const trimmedLabel = typeof bp.label === "string" ? bp.label.trim() : "";
    parsed.push({
      id,
      widthPx: bp.widthPx,
      label: trimmedLabel || defaultBreakpointLabel(bp.widthPx),
    });
  }
  if (parsed.length === 0) return EMPTY_DESIGN_BREAKPOINTS;
  return parsed.sort((a, b) => a.widthPx - b.widthPx);
}
