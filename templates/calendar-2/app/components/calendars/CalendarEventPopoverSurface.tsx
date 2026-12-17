import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { calendarEventLaneRect } from "@/components/calendars/useCalendarEventPopoverAnchor";
import { useHouseScope } from "@/components/house/surface";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { attachCalendarSheetSwipeDismiss } from "@/lib/calendar-sheet-swipe";

import {
  CalendarEventPopoverDragProvider,
  CalendarEventPopoverSnapOverlay,
  useCalendarEventPopoverDragController,
} from "./calendar-event-popover-drag";

// Measured clearance between an event block and its read-only card.
const READONLY_ANCHOR_GAP = { left: 14.5, right: 14.5 };
const EDITOR_ANCHOR_GAP = {
  light: { left: 8, right: -1 },
  dark: { left: 8, right: 0 },
};
const POPOVER_VIEWPORT_PADDING = 8;
const MOBILE_EVENT_SHEET_MAX_WIDTH = 767;
const AGENT_ENTRY_SELECTOR = "[data-calendar-agent-entry], .calendar-agent-nav";
const NOTIFICATION_SELECTOR = "[data-sonner-toast], [data-sonner-toaster]";

function subscribeViewportWidth(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function readViewportPresentation(): "sheet" | "popover" {
  if (typeof window === "undefined") return "popover";
  return calendarEventPresentation(window.innerWidth);
}

export function isCalendarAgentEntryTarget(target: EventTarget | null) {
  return (
    target instanceof Element && target.closest(AGENT_ENTRY_SELECTOR) !== null
  );
}

export function isCalendarNotificationTarget(target: EventTarget | null) {
  return (
    target instanceof Element && target.closest(NOTIFICATION_SELECTOR) !== null
  );
}

export function calendarEventPresentation(viewportWidth: number) {
  return viewportWidth <= MOBILE_EVENT_SHEET_MAX_WIDTH ? "sheet" : "popover";
}

export function gridPopoverPlacement(
  rect: Pick<DOMRect, "left" | "right" | "top" | "height">,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  bounds: { top: number; left: number },
  gap: { left: number; right: number },
) {
  const right = viewport.width - POPOVER_VIEWPORT_PADDING;
  let x =
    rect.right + gap.right + size.width <= right
      ? rect.right + gap.right
      : rect.left - size.width - gap.left;
  if (x < bounds.left || x + size.width > right) x = right - size.width;
  const y = Math.min(
    Math.max(rect.top + rect.height / 2 - size.height / 2, bounds.top),
    Math.max(
      bounds.top,
      viewport.height - POPOVER_VIEWPORT_PADDING - size.height,
    ),
  );
  return { x, y, top: bounds.top };
}

export function CalendarEventPopoverSurface({
  anchorRef,
  editorOpen,
  constrainToGrid = false,
  anchor,
  label,
  onClose,
  dismissOnInteractOutside = true,
  keepOpenOnEventInteraction = false,
  keepOpenOnCreateEntry = false,
  onEscape,
  children,
}: {
  anchorRef: ComponentProps<typeof PopoverAnchor>["virtualRef"];
  editorOpen: boolean;
  constrainToGrid?: boolean;
  anchor?: HTMLElement;
  label: string;
  onClose: () => void;
  dismissOnInteractOutside?: boolean;
  keepOpenOnEventInteraction?: boolean;
  keepOpenOnCreateEntry?: boolean;
  onEscape: NonNullable<
    ComponentProps<typeof PopoverContent>["onEscapeKeyDown"]
  >;
  children: ReactNode;
}) {
  const presentation = useSyncExternalStore(
    subscribeViewportWidth,
    readViewportPresentation,
    () => "popover",
  );
  const isMobileSheet = presentation === "sheet";
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const sheetExpandedRef = useRef(sheetExpanded);
  sheetExpandedRef.current = sheetExpanded;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [popoverNode, setPopoverNode] = useState<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const [placement, setPlacement] = useState<{
    x: number;
    y: number;
    top: number;
  } | null>(null);
  useEffect(() => {
    setSheetExpanded(false);
  }, [anchor, label, isMobileSheet]);
  useLayoutEffect(() => {
    if (!anchor || !popoverNode || isMobileSheet) {
      setPlacement(null);
      return;
    }
    const header = document.querySelector<HTMLElement>(
      ".calendar-grid-surface .calendar-range-head",
    );
    const monthDay = document.querySelector<HTMLElement>(
      ".calendar-month .calendar-month-day",
    );
    const gutter = header?.querySelector<HTMLElement>(".calendar-timezone");
    let frame = 0;
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(schedule);
    const update = () => {
      if (!anchor.isConnected) return;
      const rect = calendarEventLaneRect(anchor);
      const width = popoverNode.offsetWidth;
      const height = popoverNode.offsetHeight;
      if (!width || !height) return;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      let next: { x: number; y: number; top: number } | null = null;
      if (calendarEventPresentation(viewport.width) === "popover") {
        const top = Math.max(
          POPOVER_VIEWPORT_PADDING,
          Math.min(
            viewport.height - POPOVER_VIEWPORT_PADDING,
            Math.round(
              header?.getBoundingClientRect().bottom ??
                monthDay?.getBoundingClientRect().top ??
                POPOVER_VIEWPORT_PADDING,
            ),
          ),
        );
        const leftBound = Math.max(
          POPOVER_VIEWPORT_PADDING,
          (gutter?.getBoundingClientRect().right ?? 0) +
            POPOVER_VIEWPORT_PADDING,
        );
        const colorMode = document.documentElement.classList.contains("dark")
          ? "dark"
          : "light";
        next = gridPopoverPlacement(
          rect,
          { width, height },
          viewport,
          { top, left: leftBound },
          constrainToGrid ? READONLY_ANCHOR_GAP : EDITOR_ANCHOR_GAP[colorMode],
        );
      }
      setPlacement((old) =>
        old === next ||
        (old &&
          next &&
          old.x === next.x &&
          old.y === next.y &&
          old.top === next.top)
          ? old
          : next,
      );
    };
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    }
    observer?.observe(anchor);
    observer?.observe(popoverNode);
    if (header) observer?.observe(header);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [anchor, constrainToGrid, isMobileSheet, popoverNode]);
  useEffect(() => {
    if (!isMobileSheet || !popoverNode) return;
    return attachCalendarSheetSwipeDismiss(
      popoverNode,
      backdropRef.current,
      () => onCloseRef.current(),
      {
        canExpand: true,
        isExpanded: () => sheetExpandedRef.current,
        onExpandChange: setSheetExpanded,
        backdropMaxOpacity: 1,
      },
    );
  }, [isMobileSheet, popoverNode]);
  const drag = useCalendarEventPopoverDragController(label);
  const positionedAnchor = useMemo(
    () =>
      !isMobileSheet && placement
        ? {
            current: {
              getBoundingClientRect: () =>
                new DOMRect(placement.x, placement.y, 0, 0),
            },
          }
        : anchorRef,
    [anchorRef, isMobileSheet, placement],
  );
  const houseInspector = useHouseScope("inspector");
  const awaitingPlacement =
    !isMobileSheet &&
    !popoverNode &&
    !placement &&
    (constrainToGrid || anchor?.isConnected === true);
  const moved = !isMobileSheet && (drag.offset.x !== 0 || drag.offset.y !== 0);
  const mobileBackdrop =
    isMobileSheet && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={backdropRef}
            aria-hidden="true"
            className="calendar-event-sheet-backdrop"
            onClick={() => onClose()}
          />,
          document.body,
        )
      : null;
  return (
    <CalendarEventPopoverDragProvider value={drag.dragState}>
      {mobileBackdrop}
      {!isMobileSheet ? (
        <CalendarEventPopoverSnapOverlay
          snaps={drag.snaps}
          activeSnap={drag.activeSnap}
        />
      ) : null}
      <Popover
        open={true}
        modal={false}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <PopoverAnchor
          {...(positionedAnchor !== undefined
            ? { virtualRef: positionedAnchor }
            : {})}
        />
        <PopoverContent
          {...houseInspector}
          ref={setPopoverNode}
          id="calendar-event-popover"
          side="right"
          align={placement ? "start" : "center"}
          sideOffset={placement ? 0 : 12}
          avoidCollisions={!isMobileSheet && !placement}
          collisionPadding={{
            top: 8,
            right: 8,
            bottom: 8,
            left: 8,
          }}
          style={{
            ...(awaitingPlacement ? { visibility: "hidden" } : null),
            ...(!isMobileSheet && (constrainToGrid || placement)
              ? { maxHeight: `calc(100vh - ${(placement?.top ?? 8) + 8}px)` }
              : null),
            ...(moved
              ? { translate: `${drag.offset.x}px ${drag.offset.y}px` }
              : null),
          }}
          data-dragging={!isMobileSheet && drag.dragging ? "true" : undefined}
          className="calendar-event-popover"
          data-event-editor-open={editorOpen}
          data-mobile-sheet={isMobileSheet ? "true" : undefined}
          data-sheet-expanded={
            isMobileSheet ? (sheetExpanded ? "true" : "false") : undefined
          }
          data-readonly-placement={
            !isMobileSheet && constrainToGrid ? "true" : undefined
          }
          aria-label={label}
          onInteractOutside={(event) => {
            if (
              !dismissOnInteractOutside ||
              isCalendarNotificationTarget(event.target) ||
              (keepOpenOnCreateEntry &&
                event.target instanceof Element &&
                event.target.closest("[data-calendar-create-entry]")) ||
              (keepOpenOnEventInteraction &&
                event.target instanceof Element &&
                event.target.closest(
                  ":is(.calendar-grid-surface, .calendar-month-scroll) [data-event-id]",
                )) ||
              isCalendarAgentEntryTarget(event.target)
            ) {
              event.preventDefault();
            }
          }}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            // Base UI portals are outside Radix's dismissable-layer stack.
            // Let the innermost editor control consume this Escape first.
            if (
              houseInspector &&
              document.querySelector(
                '[data-app-theme="design"]:is([data-calendar-modal], [data-calendar-confirmation], [data-calendar-action-menu][data-state="open"], .calendar-editor-layer, .calendar-title-emoji-popup, .select-popup):not([data-ending-style])',
              )
            ) {
              event.preventDefault();
              return;
            }
            onEscape(event);
          }}
        >
          {isMobileSheet ? (
            <div
              className="calendar-event-sheet-handle-bar"
              data-sheet-handle="true"
            >
              <button
                type="button"
                className="calendar-event-sheet-handle-button"
                aria-label={label}
                aria-expanded={sheetExpanded}
                onClick={() => setSheetExpanded((expanded) => !expanded)}
              >
                <span
                  className="calendar-event-sheet-handle-pill"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : null}
          {children}
        </PopoverContent>
      </Popover>
    </CalendarEventPopoverDragProvider>
  );
}
