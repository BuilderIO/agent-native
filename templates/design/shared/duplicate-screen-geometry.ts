export const DUPLICATE_SCREEN_GAP = 56;

export interface DuplicateScreenGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  z?: number;
}

export function getDuplicateScreenGeometry<T extends DuplicateScreenGeometry>(
  sourceGeometry: T,
  occupiedGeometries: readonly DuplicateScreenGeometry[],
  gap = DUPLICATE_SCREEN_GAP,
): T {
  return {
    ...getFirstFreeDuplicateGeometry(
      {
        ...sourceGeometry,
        x: sourceGeometry.x + sourceGeometry.width + gap,
        y: sourceGeometry.y,
      },
      occupiedGeometries,
      gap,
    ),
    z: (sourceGeometry.z ?? 0) + 1,
  };
}

export function getFirstFreeDuplicateGeometry<
  T extends DuplicateScreenGeometry,
>(
  candidate: T,
  occupiedGeometries: readonly DuplicateScreenGeometry[],
  gap = DUPLICATE_SCREEN_GAP,
): T {
  let free = { ...candidate };
  let overlap = leftmostOverlap(free, occupiedGeometries, gap);
  while (overlap) {
    free = { ...free, x: overlap.x + overlap.width + gap };
    overlap = leftmostOverlap(free, occupiedGeometries, gap);
  }
  return free;
}

function leftmostOverlap(
  candidate: DuplicateScreenGeometry,
  occupiedGeometries: readonly DuplicateScreenGeometry[],
  gap: number,
): DuplicateScreenGeometry | undefined {
  let found: DuplicateScreenGeometry | undefined;
  for (const geometry of occupiedGeometries) {
    if (
      duplicateGeometriesOverlap(candidate, geometry, gap) &&
      (!found || geometry.x < found.x)
    ) {
      found = geometry;
    }
  }
  return found;
}

export function duplicateGeometriesOverlap(
  left: DuplicateScreenGeometry,
  right: DuplicateScreenGeometry,
  gap = DUPLICATE_SCREEN_GAP,
): boolean {
  const sameRow =
    left.y < right.y + right.height && right.y < left.y + left.height;
  return (
    sameRow &&
    left.x < right.x + right.width + gap &&
    right.x < left.x + left.width + gap
  );
}
