import {
  getRotatedFrameCorners,
  type AxisBounds,
  type AxisRect,
} from "@shared/canvas-math";

import { getLayerSelectableBounds } from "./frame-geometry";
import type { CanvasLayerMarqueeCandidate } from "./types";

const MIN_CELL_SIZE = 128;

interface IndexedLayer {
  bounds: AxisBounds;
  order: number;
  candidate: CanvasLayerMarqueeCandidate;
}

function getCellRange(bounds: AxisBounds, cellSize: number): AxisBounds {
  return {
    left: Math.floor(bounds.left / cellSize),
    top: Math.floor(bounds.top / cellSize),
    right: Math.floor(bounds.right / cellSize),
    bottom: Math.floor(bounds.bottom / cellSize),
  };
}

function getLayerBounds(candidate: CanvasLayerMarqueeCandidate): AxisBounds {
  if (!candidate.geometry.rotation) {
    return getLayerSelectableBounds(candidate.geometry);
  }
  const corners = getRotatedFrameCorners(candidate.geometry);
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

function visitRange<T>(
  occupied: ReadonlyMap<number, T>,
  first: number,
  last: number,
  visit: (value: T) => void,
) {
  if (last - first + 1 <= occupied.size) {
    for (let coordinate = first; coordinate <= last; coordinate += 1) {
      const value = occupied.get(coordinate);
      if (value !== undefined) visit(value);
    }
  } else {
    for (const [coordinate, value] of occupied) {
      if (coordinate >= first && coordinate <= last) visit(value);
    }
  }
}

export function createLayerMarqueeIndex() {
  const grids = new Map<number, Map<number, Map<number, IndexedLayer[]>>>();
  const unindexed: IndexedLayer[] = [];
  const candidates: CanvasLayerMarqueeCandidate[] = [];

  return {
    all: (): readonly CanvasLayerMarqueeCandidate[] => candidates,
    add(batch: readonly CanvasLayerMarqueeCandidate[]) {
      for (const candidate of batch) {
        const bounds = getLayerBounds(candidate);
        const entry = { bounds, candidate, order: candidates.length };
        candidates.push(candidate);
        const diameter = Math.max(
          bounds.right - bounds.left,
          bounds.bottom - bounds.top,
        );
        const cellSize = Math.max(
          MIN_CELL_SIZE,
          2 ** Math.ceil(Math.log2(diameter)),
        );
        const { left, top, right, bottom } = getCellRange(bounds, cellSize);
        if (![left, top, right, bottom].every(Number.isSafeInteger)) {
          unindexed.push(entry);
          continue;
        }
        let columns = grids.get(cellSize);
        if (!columns) grids.set(cellSize, (columns = new Map()));
        for (let x = left; x <= right; x += 1) {
          let rows = columns.get(x);
          if (!rows) columns.set(x, (rows = new Map()));
          for (let y = top; y <= bottom; y += 1) {
            let cell = rows.get(y);
            if (!cell) rows.set(y, (cell = []));
            cell.push(entry);
          }
        }
      }
    },
    query(rect: AxisRect): readonly CanvasLayerMarqueeCandidate[] {
      const bounds = {
        left: rect.x,
        top: rect.y,
        right: rect.x + rect.width,
        bottom: rect.y + rect.height,
      };
      const matches = new Set<IndexedLayer>();
      const addOverlapping = (entry: IndexedLayer) => {
        if (
          entry.bounds.left <= bounds.right &&
          entry.bounds.right >= bounds.left &&
          entry.bounds.top <= bounds.bottom &&
          entry.bounds.bottom >= bounds.top
        ) {
          matches.add(entry);
        }
      };
      unindexed.forEach(addOverlapping);
      for (const [cellSize, columns] of grids) {
        const { left, top, right, bottom } = getCellRange(bounds, cellSize);
        if (![left, top, right, bottom].every(Number.isSafeInteger))
          return candidates;
        visitRange(columns, left, right, (rows) => {
          visitRange(rows, top, bottom, (cell) => cell.forEach(addOverlapping));
        });
      }
      return [...matches]
        .sort((a, b) => a.order - b.order)
        .map(({ candidate }) => candidate);
    },
  };
}
