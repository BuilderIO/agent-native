import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

export type PopoverDockSide = "left" | "right";

interface PopoverRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const POPOVER_ID = "calendar-event-popover";
const VIEWPORT_MARGIN = 8;
const DRAG_START_DISTANCE = 3;
// Docking survives closing and reopening the popover for the page session.
let dockedSide: PopoverDockSide | null = null;

export interface CalendarEventPopoverDragState {
  dragging: boolean;
  onHeaderPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
}

const DragContext = createContext<CalendarEventPopoverDragState>({
  dragging: false,
  onHeaderPointerDown: () => {},
});

export const CalendarEventPopoverDragProvider = DragContext.Provider;

export function useCalendarEventPopoverDrag() {
  return useContext(DragContext);
}

export function rectsIntersect(a: PopoverRect, b: PopoverRect) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function gridBounds() {
  const grid = document.querySelector<HTMLElement>(".calendar-grid-surface");
  const header = grid?.querySelector<HTMLElement>(".calendar-range-head");
  const gutter = header?.querySelector<HTMLElement>(".calendar-timezone");
  const rect = grid?.getBoundingClientRect();
  return {
    left: Math.max(
      VIEWPORT_MARGIN,
      (gutter?.getBoundingClientRect().right ?? rect?.left ?? 0) +
        VIEWPORT_MARGIN,
    ),
    right: Math.min(window.innerWidth, rect?.right ?? window.innerWidth),
    top: Math.max(
      VIEWPORT_MARGIN,
      header?.getBoundingClientRect().bottom ?? VIEWPORT_MARGIN,
    ),
  };
}

export function dockedPanelTop({
  panelHeight,
  viewportHeight,
  minTop,
}: {
  panelHeight: number;
  viewportHeight: number;
  minTop: number;
}) {
  const centered = (viewportHeight - panelHeight) / 2 + 49;
  const maxTop = Math.max(
    minTop,
    viewportHeight - VIEWPORT_MARGIN - panelHeight,
  );
  return Math.min(Math.max(centered, minTop), maxTop);
}

function snapTargets(panelRect: PopoverRect) {
  const size = { width: panelRect.width, height: panelRect.height };
  const bounds = gridBounds();
  const y = dockedPanelTop({
    panelHeight: size.height,
    viewportHeight: window.innerHeight,
    minTop: bounds.top,
  });
  return {
    left: { x: bounds.left, y, ...size },
    right: {
      x: bounds.right - VIEWPORT_MARGIN - size.width,
      y,
      ...size,
    },
  } satisfies Record<PopoverDockSide, PopoverRect>;
}

function interactiveTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(
      target.closest("button, a, input, textarea, select, [role='button']"),
    )
  );
}

function menuOpen() {
  return Boolean(
    document.querySelector(
      "[role='menu'][data-state='open'], [role='listbox'][data-state='open']",
    ),
  );
}

export function useCalendarEventPopoverDragController(eventKey: string) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [snaps, setSnaps] = useState<Record<
    PopoverDockSide,
    PopoverRect
  > | null>(null);
  const [activeSnap, setActiveSnap] = useState<PopoverDockSide | null>(null);
  const offsetRef = useRef(offset);
  offsetRef.current = offset;
  const cleanupRef = useRef<(() => void) | null>(null);

  const panel = () => document.getElementById(POPOVER_ID);
  const baseRect = useCallback(() => {
    const element = panel();
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left - offsetRef.current.x,
      y: rect.top - offsetRef.current.y,
      width: rect.width,
      height: rect.height,
    };
  }, []);
  const dockOffset = useCallback(
    (side: PopoverDockSide) => {
      const base = baseRect();
      if (!base) return null;
      const target = snapTargets(base)[side];
      return { x: target.x - base.x, y: target.y - base.y };
    },
    [baseRect],
  );

  // Reopening a docked panel for a different event keeps it docked.
  useLayoutEffect(() => {
    if (!dockedSide) {
      setOffset((current) =>
        current.x === 0 && current.y === 0 ? current : { x: 0, y: 0 },
      );
      return;
    }
    const frame = requestAnimationFrame(() => {
      const next = dockedSide ? dockOffset(dockedSide) : null;
      if (next) setOffset(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [eventKey, dockOffset]);

  useEffect(() => () => cleanupRef.current?.(), []);

  const onHeaderPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || interactiveTarget(event.target) || menuOpen()) {
        return;
      }
      const base = baseRect();
      if (!base) return;
      const start = {
        pointerX: event.clientX,
        pointerY: event.clientY,
        offset: offsetRef.current,
      };
      const targets = snapTargets(base);
      let moved = false;
      const rectAt = (next: { x: number; y: number }): PopoverRect => ({
        x: base.x + next.x,
        y: base.y + next.y,
        width: base.width,
        height: base.height,
      });
      const snapFor = (rect: PopoverRect): PopoverDockSide | null =>
        rectsIntersect(rect, targets.left)
          ? "left"
          : rectsIntersect(rect, targets.right)
            ? "right"
            : null;
      const clamp = (next: { x: number; y: number }) => ({
        x: Math.min(
          Math.max(next.x, VIEWPORT_MARGIN - base.x),
          window.innerWidth - VIEWPORT_MARGIN - base.width - base.x,
        ),
        y: Math.min(
          Math.max(next.y, VIEWPORT_MARGIN - base.y),
          window.innerHeight - VIEWPORT_MARGIN - base.height - base.y,
        ),
      });
      const move = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - start.pointerX;
        const dy = moveEvent.clientY - start.pointerY;
        if (!moved && Math.hypot(dx, dy) < DRAG_START_DISTANCE) return;
        if (!moved) {
          moved = true;
          setDragging(true);
          setSnaps(targets);
        }
        const next = clamp({
          x: start.offset.x + dx,
          y: start.offset.y + dy,
        });
        setOffset(next);
        setActiveSnap(snapFor(rectAt(next)));
      };
      const finish = (endEvent: PointerEvent) => {
        cleanup();
        if (!moved) return;
        const dx = endEvent.clientX - start.pointerX;
        const dy = endEvent.clientY - start.pointerY;
        const dropped = clamp({
          x: start.offset.x + dx,
          y: start.offset.y + dy,
        });
        const side = snapFor(rectAt(dropped));
        dockedSide = side;
        setOffset(side ? (dockOffset(side) ?? dropped) : { x: 0, y: 0 });
        setDragging(false);
        setSnaps(null);
        setActiveSnap(null);
      };
      const cleanup = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        cleanupRef.current = null;
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
      cleanupRef.current = cleanup;
    },
    [baseRect, dockOffset],
  );

  const dragState = useMemo(
    () => ({ dragging, onHeaderPointerDown }),
    [dragging, onHeaderPointerDown],
  );
  return { offset, dragging, snaps, activeSnap, dragState };
}

export function CalendarEventPopoverSnapOverlay({
  snaps,
  activeSnap,
}: {
  snaps: Record<PopoverDockSide, PopoverRect> | null;
  activeSnap: PopoverDockSide | null;
}) {
  if (!snaps) return null;
  return (
    <>
      {(["left", "right"] as const).map((side) => (
        <div
          key={side}
          className="calendar-event-popover-snap"
          data-side={side}
          data-active={activeSnap === side ? "true" : undefined}
          style={{
            left: snaps[side].x,
            top: snaps[side].y,
            width: snaps[side].width,
            height: snaps[side].height,
          }}
        />
      ))}
    </>
  );
}
