export interface TextLineRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface TextBaseline {
  y: number;
  left: number;
  right: number;
}

export function resolveLineHeightPx(
  computedLineHeight: string,
  fontSizePx: number,
  normalPx: number | null,
): number | null {
  const value = computedLineHeight.trim().toLowerCase();
  if (value === "normal") {
    return normalPx !== null && normalPx > 0 ? normalPx : null;
  }
  if (value.endsWith("px")) {
    const px = Number.parseFloat(value);
    return Number.isFinite(px) ? px : null;
  }
  if (value.endsWith("%")) {
    const percent = Number.parseFloat(value);
    return Number.isFinite(percent) ? (fontSizePx * percent) / 100 : null;
  }
  const multiple = Number(value);
  return Number.isFinite(multiple) && value !== ""
    ? fontSizePx * multiple
    : null;
}

export function groupTextLineRects(
  rects: readonly TextLineRect[],
): TextLineRect[] {
  const sorted = rects
    .filter((r) => r.right - r.left > 0 || r.bottom - r.top > 0)
    .slice()
    .sort((a, b) => a.top - b.top || a.left - b.left);
  const lines: TextLineRect[] = [];
  for (const rect of sorted) {
    const center = (rect.top + rect.bottom) / 2;
    const line = lines.length > 0 ? lines[lines.length - 1] : undefined;
    if (line && center >= line.top && center <= line.bottom) {
      line.left = Math.min(line.left, rect.left);
      line.right = Math.max(line.right, rect.right);
      line.top = Math.min(line.top, rect.top);
      line.bottom = Math.max(line.bottom, rect.bottom);
    } else {
      lines.push({
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      });
    }
  }
  return lines;
}

export function textBaselines(
  rects: readonly TextLineRect[],
  ascent: number,
  descent: number,
): TextBaseline[] {
  const content = ascent + descent;
  if (!(content > 0)) return [];
  return groupTextLineRects(rects).map((line) => {
    const height = line.bottom - line.top;
    return {
      y: line.top + (ascent * (height > 0 ? height : content)) / content,
      left: line.left,
      right: line.right,
    };
  });
}
