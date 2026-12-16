export interface TimedEventInterval {
  start: number;
  end: number;
}

export interface TimedEventLane {
  lane: number;
  laneCount: number;
}

/** Assigns overlapping intervals to side-by-side lanes; separate clusters fill the day column. */
export function assignTimedEventLanes(
  intervals: readonly TimedEventInterval[],
): TimedEventLane[] {
  const placements: Array<TimedEventLane | undefined> = Array.from(
    { length: intervals.length },
    () => undefined,
  );
  const sorted = intervals
    .map((interval, index) => ({ ...interval, index }))
    .filter(
      ({ start, end }) =>
        Number.isFinite(start) && Number.isFinite(end) && end > start,
    )
    .sort((left, right) => left.start - right.start || right.end - left.end);

  let cluster: typeof sorted = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;

  const placeCluster = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const clusterPlacements: Array<{ index: number; lane: number }> = [];
    for (const interval of cluster) {
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= interval.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = interval.end;
      clusterPlacements.push({ index: interval.index, lane });
    }
    for (const placement of clusterPlacements) {
      placements[placement.index] = {
        lane: placement.lane,
        laneCount: laneEnds.length,
      };
    }
  };

  for (const interval of sorted) {
    if (cluster.length > 0 && interval.start >= clusterEnd) {
      placeCluster();
      cluster = [];
    }
    cluster.push(interval);
    clusterEnd = Math.max(clusterEnd, interval.end);
  }
  placeCluster();

  return placements.map((placement) => placement ?? { lane: 0, laneCount: 1 });
}

export interface TimedEventCascade {
  /** Left edge as a percentage of the day column. */
  xOffset: number;
  /** Card width as a percentage of the day column. */
  width: number;
  /** How many cards sit beneath this one; later cards paint above earlier ones. */
  level: number;
}

interface CascadeNode {
  index: number;
  start: number;
  end: number;
  parent?: CascadeNode | undefined;
  children?: CascadeNode[] | undefined;
  next?: CascadeNode | undefined;
  prev?: CascadeNode | undefined;
  depth?: number;
  tight?: boolean;
  xOffset?: number;
  baseWidth?: number;
  width?: number;
}

const MIN_CARD_MINUTES = 15;
const TIGHT_INDENT_MINUTES = 30;

function byTime(left: CascadeNode, right: CascadeNode) {
  return left.start - right.start || right.end - left.end;
}

/** Chains cards that follow one another, so each chain reads as one column. */
function chainByRender(sorted: CascadeNode[]) {
  const pending = new Set(sorted);
  const ordered: CascadeNode[] = [];

  while (pending.size) {
    let previous: CascadeNode | undefined;
    for (const card of pending) {
      if (previous && previous.end > card.start) continue;
      if (previous) {
        previous.next = card;
        card.prev = previous;
      }
      ordered.push(card);
      pending.delete(card);
      previous = card;
    }
  }

  return ordered;
}

function buildCascadeTree(nodes: CascadeNode[]) {
  const pending = new Set(nodes.slice().sort(byTime));
  const ordered = chainByRender([...pending]);

  for (const parent of ordered) {
    pending.delete(parent);
    let openAt = parent.start;
    for (const card of pending) {
      if (card.start >= parent.end) break;
      if (card.start < openAt) continue;
      (parent.children ??= []).push(card);
      card.parent = parent;
      openAt = card.end;
      pending.delete(card);
    }
  }

  return ordered;
}

/** A single child that outlasts its parent becomes the root the parent sits on. */
function promoteLongerChildren(ordered: CascadeNode[]) {
  const roots = ordered.slice();
  for (let index = 0; index < roots.length; index++) {
    const root = roots[index] as CascadeNode;
    if (root.parent || root.children?.length !== 1) continue;
    const child = root.children[0] as CascadeNode;
    if (
      child.children?.length ||
      child.end - child.start <= root.end - root.start
    )
      continue;
    const childSlot = roots.indexOf(child);
    child.parent = undefined;
    child.children = [root];
    root.parent = child;
    root.children = undefined;
    roots[index] = child;
    roots[childSlot] = root;
  }
  return roots;
}

function depthOf(node: CascadeNode): number {
  node.depth ??= node.children?.length
    ? Math.max(...node.children.map(depthOf)) + 1
    : 1;
  return node.depth;
}

function isTightIndent(node: CascadeNode) {
  if (!node.parent) return false;
  if (Math.abs(node.parent.start - node.start) < TIGHT_INDENT_MINUTES)
    return false;
  for (let ancestor: CascadeNode | undefined = node.parent; ancestor; ) {
    const next = ancestor.next;
    if (
      next &&
      (next.start < node.end ||
        Math.abs(next.start - node.start) < TIGHT_INDENT_MINUTES)
    )
      return false;
    ancestor = ancestor.parent;
  }
  return true;
}

function placeCascadeNode(node: CascadeNode) {
  if (node.xOffset !== undefined) return;
  const parent = node.parent;
  if (parent) placeCascadeNode(parent);
  const depth = depthOf(node);
  node.tight = isTightIndent(node);
  if (!parent) {
    node.xOffset = 0;
    node.baseWidth = 100 / depth;
  } else {
    const parentWidth = parent.baseWidth as number;
    const parentOffset = parent.xOffset as number;
    let offset = parentOffset + parentWidth;
    let width = parentWidth;
    if (node.tight) {
      offset -= parentWidth - 5;
      width += parentWidth - 5;
    }
    node.xOffset = Math.min(Math.max(0, offset), 90);
    node.baseWidth = Math.min(width, (100 - (parentOffset + 5)) / depth);
  }
  let width = node.baseWidth;
  if (!parent || node.children) width *= 1.7;
  else width = Math.max(width, 100 - node.xOffset);
  node.width = Math.min(
    Math.min(Math.max(100 / 3, width), 100),
    100 - node.xOffset,
  );
}

/**
 * Lays overlapping timed events out as a cascade: each card that starts while
 * another is running steps right of it and paints above it, so every title
 * stays partly visible instead of shrinking into side-by-side slivers.
 * Intervals are minutes into the day; results follow the input order.
 */
export function assignTimedEventCascade(
  intervals: readonly TimedEventInterval[],
): TimedEventCascade[] {
  const nodes: CascadeNode[] = intervals.map(({ start, end }, index) => ({
    index,
    start,
    end: Math.max(end, start + MIN_CARD_MINUTES),
  }));
  const roots = promoteLongerChildren(buildCascadeTree(nodes));
  for (const node of roots) placeCascadeNode(node);
  return nodes.map((node) => {
    let level = 0;
    for (let up = node.parent; up; up = up.parent) level++;
    return {
      xOffset: node.xOffset ?? 0,
      width: node.width ?? 100,
      level,
    };
  });
}

// Reference week grid: a 64px time gutter and a 288px sidebar, with day
// columns flexing to fill the rest, so a 1440px window gives each of 7 days
// (1440 - 288 - 64) / 7 = 155px.
const WEEK_GUTTER_PX = 64;
const WEEK_SIDEBAR_PX = 288;
const WEEK_REFERENCE_WINDOW_PX = 1440;
export const WEEK_DAY_MIN_PX = Math.floor(
  (WEEK_REFERENCE_WINDOW_PX - WEEK_SIDEBAR_PX - WEEK_GUTTER_PX) / 7,
);

// The narrowest card on a day still has to show a readable title, so a day
// scrolls horizontally, so the extra width costs nothing elsewhere.
export const WEEK_CARD_MIN_TEXT_PX = 72;
const WEEK_CARD_INSET_PX = 2;
const WEEK_DAY_MAX_PX = 480;

export function weekDayMinPx(cascade: readonly TimedEventCascade[]) {
  let needed = WEEK_DAY_MIN_PX;
  for (const { width } of cascade) {
    needed = Math.max(
      needed,
      Math.ceil(((WEEK_CARD_MIN_TEXT_PX + WEEK_CARD_INSET_PX) * 100) / width),
    );
  }
  return Math.min(needed, WEEK_DAY_MAX_PX);
}

// Our shell spends extra width on its own rails, so the grid holds the
// original's day width and scrolls horizontally instead of squeezing columns.
export function weekGridLayout(
  columnCount: number,
  dayMinPx: readonly number[] = [],
) {
  const widths = Array.from(
    { length: columnCount },
    (_, index) => dayMinPx[index] ?? WEEK_DAY_MIN_PX,
  );
  const tracks: string[] = [];
  for (let index = 0; index < widths.length; ) {
    let run = 1;
    while (widths[index + run] === widths[index]) run++;
    const track = `minmax(${widths[index]}px, 1fr)`;
    tracks.push(run > 1 ? `repeat(${run}, ${track})` : track);
    index += run;
  }
  return {
    gridTemplateColumns: [`${WEEK_GUTTER_PX}px`, ...tracks].join(" "),
    minWidth: WEEK_GUTTER_PX + widths.reduce((sum, px) => sum + px, 0),
  };
}
