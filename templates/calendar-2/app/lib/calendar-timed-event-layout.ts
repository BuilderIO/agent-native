export interface TimedOverlapInput<T> {
  value: T;
  startAt: number;
  endAt: number;
  duration: number;
}

export interface TimedOverlapLayout<T> {
  value: T;
  lane: number;
  laneCount: number;
  layerIndex: number;
  laneStart: number;
  laneSize: number;
  obscured: boolean;
}

interface AssignedTimedOverlap<T> extends TimedOverlapInput<T> {
  lane: number;
}

function minHeapValueAt<T>(heap: readonly (T | undefined)[], index: number): T {
  const value = heap[index];
  if (value === undefined) throw new Error("Min heap index is missing");
  return value;
}

function pushMinHeap<T>(
  heap: T[],
  value: T,
  compare: (left: T, right: T) => number,
) {
  let index = heap.length;
  heap.push(value);
  while (index > 0) {
    const parentIndex = Math.floor((index - 1) / 2);
    const parent = minHeapValueAt(heap, parentIndex);
    if (compare(parent, value) <= 0) break;
    heap[index] = parent;
    index = parentIndex;
  }
  heap[index] = value;
}

function popMinHeap<T>(
  heap: T[],
  compare: (left: T, right: T) => number,
): T | undefined {
  const minimum = heap[0];
  const last = heap.pop();
  if (minimum === undefined || last === undefined) return minimum;
  if (heap.length === 0) return minimum;

  let index = 0;
  while (index * 2 + 1 < heap.length) {
    const leftIndex = index * 2 + 1;
    const rightIndex = leftIndex + 1;
    const left = minHeapValueAt(heap, leftIndex);
    const right =
      rightIndex < heap.length ? minHeapValueAt(heap, rightIndex) : undefined;
    const childIndex =
      right !== undefined && compare(right, left) < 0 ? rightIndex : leftIndex;
    const child = minHeapValueAt(heap, childIndex);
    if (compare(last, child) <= 0) break;
    heap[index] = child;
    index = childIndex;
  }
  heap[index] = last;
  return minimum;
}

const compareAvailableLanes = (left: number, right: number) => left - right;
const compareActiveLanes = (
  left: { endAt: number; lane: number },
  right: { endAt: number; lane: number },
) => left.endAt - right.endAt || left.lane - right.lane;

const PARTIAL_EXPANSION_START_GAP_MINUTES = 30;
const MILLIS_PER_MINUTE = 60_000;

function overlaps<T>(left: TimedOverlapInput<T>, right: TimedOverlapInput<T>) {
  return left.startAt < right.endAt && right.startAt < left.endAt;
}

function wholeStartGapMinutes(later: number, earlier: number) {
  return Math.trunc((later - earlier) / MILLIS_PER_MINUTE);
}

export function layoutTimedEventOverlaps<T>(
  items: readonly TimedOverlapInput<T>[],
): TimedOverlapLayout<T>[] {
  const output: TimedOverlapLayout<T>[] = [];
  let cluster: TimedOverlapInput<T>[] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;
  const orderedItems = [...items].sort(
    (left, right) =>
      left.startAt - right.startAt || right.duration - left.duration,
  );

  const flush = () => {
    if (!cluster.length) return;

    const availableLanes: number[] = [];
    const activeLanes: { endAt: number; lane: number }[] = [];
    let nextLane = 0;
    const assigned: AssignedTimedOverlap<T>[] = cluster.map((item) => {
      while (
        activeLanes.length > 0 &&
        minHeapValueAt(activeLanes, 0).endAt <= item.startAt
      ) {
        const active = popMinHeap(activeLanes, compareActiveLanes);
        if (active !== undefined) {
          pushMinHeap(availableLanes, active.lane, compareAvailableLanes);
        }
      }
      const availableLane = popMinHeap(availableLanes, compareAvailableLanes);
      const lane = availableLane ?? nextLane++;
      pushMinHeap(activeLanes, { endAt: item.endAt, lane }, compareActiveLanes);
      return { ...item, lane };
    });
    const laneCount = nextLane;
    const laneSize = 1 / laneCount;
    const columns = Array.from(
      { length: laneCount },
      () => [] as AssignedTimedOverlap<T>[],
    );
    const lastOccupiedLane = new Map<AssignedTimedOverlap<T>, number>();
    for (const item of assigned) {
      const column = columns[item.lane];
      if (!column) throw new Error("Timed overlap layout lane is missing");
      column.push(item);
      lastOccupiedLane.set(item, item.lane);
    }

    for (const item of [...assigned].reverse()) {
      for (let lane = item.lane + 1; lane < laneCount; lane += 1) {
        const column = columns[lane];
        if (!column || column.some((other) => overlaps(item, other))) break;
        column.push(item);
        lastOccupiedLane.set(item, lane);
      }
    }

    const expandedLeft = new Set<AssignedTimedOverlap<T>>();
    const firstOutputIndex = output.length;
    for (const item of assigned) {
      const firstLane = item.lane;
      const lastLane = lastOccupiedLane.get(item) ?? firstLane;
      let laneStart = firstLane * laneSize;
      let width = (lastLane - firstLane + 1) * laneSize;

      for (let lane = lastLane + 1; lane < laneCount; lane += 1) {
        const column = columns[lane];
        const other = column?.find(
          (candidate) => candidate !== item && overlaps(item, candidate),
        );
        if (!other) continue;
        const startGap = wholeStartGapMinutes(other.startAt, item.startAt);
        width +=
          laneSize *
          (startGap <= PARTIAL_EXPANSION_START_GAP_MINUTES ? 0.5 : 1);
      }

      if (firstLane > 0) {
        for (let lane = firstLane - 1; lane >= 0; lane -= 1) {
          const column = columns[lane];
          if (!column) break;
          const conflicts = column.filter(
            (candidate) => candidate !== item && overlaps(item, candidate),
          );
          const other = conflicts[0];
          if (
            other !== undefined &&
            conflicts.length === 1 &&
            (wholeStartGapMinutes(item.startAt, other.startAt) >
              PARTIAL_EXPANSION_START_GAP_MINUTES ||
              expandedLeft.has(other))
          ) {
            const expansion = laneSize - 0.05;
            if (expansion > 0) {
              laneStart -= expansion;
              width += expansion;
              expandedLeft.add(item);
            }
          }
          if (conflicts.length > 0) break;
        }
      }

      output.push({
        value: item.value,
        lane: firstLane,
        laneCount,
        layerIndex: firstLane + 1,
        laneStart,
        laneSize: width,
        obscured: false,
      });
    }

    const clusterOutput = output.slice(firstOutputIndex);
    for (let index = 0; index < clusterOutput.length; index += 1) {
      const box = clusterOutput[index];
      const item = assigned[index];
      if (!box || !item) continue;
      box.obscured = assigned.some((other, otherIndex) => {
        if (other === item) return false;
        const otherBox = clusterOutput[otherIndex];
        if (!otherBox || otherBox.layerIndex <= box.layerIndex) return false;
        if (!overlaps(item, other)) return false;
        return (
          otherBox.laneStart < box.laneStart + box.laneSize &&
          box.laneStart < otherBox.laneStart + otherBox.laneSize
        );
      });
    }

    cluster = [];
    clusterEnd = Number.NEGATIVE_INFINITY;
  };

  for (const item of orderedItems) {
    if (cluster.length && item.startAt >= clusterEnd) flush();
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.endAt);
  }
  flush();
  return output;
}
