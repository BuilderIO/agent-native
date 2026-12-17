interface Point {
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}

export function calendarDayContextPosition(
  point: Point,
  panel: Size,
  viewport: Size,
): Point {
  const margin = 2;
  const maxLeft = viewport.width - margin - panel.width;
  const alignedLeft = point.x <= maxLeft ? point.x : point.x + 1 - panel.width;
  const belowFits =
    point.y + 1 + margin + panel.height <= viewport.height - margin;
  const aboveFits = point.y - panel.height >= margin;
  return {
    x: Math.max(margin, Math.min(alignedLeft, maxLeft)),
    y: Math.max(
      margin,
      belowFits
        ? point.y + 1 + margin
        : aboveFits
          ? point.y - panel.height - margin
          : viewport.height - margin - panel.height,
    ),
  };
}
