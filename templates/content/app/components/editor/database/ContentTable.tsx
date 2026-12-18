import { DataGrid, type DataGridProps } from "@agent-native/toolkit/data-grid";
import {
  DATABASE_TABLE_CHECKBOX_GUTTER_WIDTH,
  DATABASE_TABLE_GUTTER_WIDTH,
} from "@shared/database-table-columns";
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDots,
  IconMinus,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent as ReactChangeEvent,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { keepEscapeFromPagePanel } from "../document-page-panel-state";
import {
  DatabaseTableColumnOrder,
  DatabaseTableLayout,
} from "./DatabaseTableGrid";

const NO_HOVER_QUERY = "(any-hover: none)";

function subscribeToNoHover(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const media = window.matchMedia(NO_HOVER_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Whether no pointer on this device can hover, as on a phone. */
export function deviceCannotHover() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(NO_HOVER_QUERY).matches
  );
}

/**
 * Width of the leading selection gutter. Its row checkboxes stay quiet until
 * hovered, which no pointer can do on a touch-only device, so there the column
 * gives its width back to content until a row is selected or keyboard focus
 * enters it. Spread `containerProps` on an element wrapping every row.
 */
export function useContentTableSelectionGutter(
  selecting: boolean,
  rowsCanBeDragged = true,
) {
  const cannotHover = useSyncExternalStore(
    subscribeToNoHover,
    deviceCannotHover,
    () => false,
  );
  const [focused, setFocused] = useState(false);
  return {
    gutterWidth:
      cannotHover && !selecting && !focused
        ? 0
        : rowsCanBeDragged
          ? DATABASE_TABLE_GUTTER_WIDTH
          : DATABASE_TABLE_CHECKBOX_GUTTER_WIDTH,
    containerProps: {
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (
          event.target instanceof Element &&
          event.target.closest("[data-table-selection-gutter]")
        )
          setFocused(true);
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        )
          setFocused(false);
      },
    },
  };
}

const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP_PX = 10;
// A long press on text the user is editing selects text and opens the native
// copy/paste menu; it must not select the row instead.
const LONG_PRESS_IGNORED_TARGET =
  "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

/**
 * Touch long-press, the platform gesture for entering selection mode where a
 * row's checkbox cannot be hovered into view. The click that ends the press is
 * swallowed so the cell under the finger does not open too.
 */
export function useContentTableLongPress(onLongPress: () => void) {
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const releaseClick = useRef<(() => void) | null>(null);
  const cancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  const disarm = () => releaseClick.current?.();
  const fire = () => {
    cancel();
    disarm();
    // Selecting shows the selection bar above the table, so the click that
    // ends this press lands on whatever moved under the finger, not the row.
    const swallow = (event: MouseEvent) => {
      // Keyboard and assistive-technology clicks report `detail` 0 and never
      // end a press.
      if (event.detail === 0) return;
      release();
      event.preventDefault();
      event.stopPropagation();
    };
    const release = () => {
      window.removeEventListener("click", swallow, true);
      window.removeEventListener("pointerdown", release, true);
      releaseClick.current = null;
    };
    window.addEventListener("click", swallow, true);
    // A press that ends without a click must not take the next tap's.
    window.addEventListener("pointerdown", release, true);
    releaseClick.current = release;
    onLongPress();
  };
  useEffect(
    () => () => {
      cancel();
      disarm();
    },
    [],
  );
  return {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      cancel();
      if (event.pointerType !== "touch" || !event.isPrimary) return;
      const target = event.target;
      // React also delivers events from portals (property editors, menus)
      // rendered outside the row's DOM.
      if (
        !(target instanceof Element) ||
        !event.currentTarget.contains(target) ||
        target.closest(LONG_PRESS_IGNORED_TARGET)
      )
        return;
      press.current = {
        timer: window.setTimeout(fire, LONG_PRESS_MS),
        x: event.clientX,
        y: event.clientY,
      };
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      const start = press.current;
      if (
        start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) >
          LONG_PRESS_SLOP_PX
      )
        cancel();
    },
    onPointerUp: cancel,
    // A cancelled press (the page started scrolling) never produces the
    // click this would swallow.
    onPointerCancel: () => {
      cancel();
      disarm();
    },
    // Android reports the same gesture as a context menu before the timer.
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => {
      if (press.current) fire();
      if (releaseClick.current) event.preventDefault();
    },
  };
}

export function ContentTableSurface<Row>({
  columnOrder,
  frozenThroughColumnId,
  viewportWidth,
  gutterWidth,
  onViewportWidthChange,
  contentClassName,
  scrollContainerProps,
  horizontalOverflowAffordance = "edges",
  ...props
}: DataGridProps<Row> & {
  columnOrder: readonly string[];
  frozenThroughColumnId?: string | null;
  viewportWidth?: number | undefined;
  gutterWidth?: number;
  onViewportWidthChange?: (width: number) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>();

  useLayoutEffect(() => {
    if (
      !frameRef.current ||
      (viewportWidth !== undefined && !onViewportWidthChange)
    )
      return;
    const updateWidth = (width: number) => {
      if (viewportWidth === undefined) setMeasuredWidth(width);
      onViewportWidthChange?.(width);
    };
    updateWidth(frameRef.current.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) updateWidth(entry.contentRect.width);
    });
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, [onViewportWidthChange, viewportWidth]);

  const layoutWidth = viewportWidth ?? measuredWidth;
  const layout = useMemo(
    () => ({ frozenThroughColumnId, viewportWidth: layoutWidth, gutterWidth }),
    [frozenThroughColumnId, layoutWidth, gutterWidth],
  );

  return (
    <DatabaseTableLayout.Provider value={layout}>
      <DatabaseTableColumnOrder.Provider value={columnOrder}>
        <div
          ref={frameRef}
          data-content-table-surface=""
          className="min-h-0 min-w-0 max-w-full flex-1"
        >
          <DataGrid
            {...props}
            horizontalOverflowAffordance={horizontalOverflowAffordance}
            contentClassName={cn("min-w-[720px]", contentClassName)}
            scrollContainerProps={{
              "data-database-scroll-surface": "table",
              tabIndex: 0,
              ...scrollContainerProps,
              className: cn("overflow-auto", scrollContainerProps?.className),
            }}
          />
        </div>
      </DatabaseTableColumnOrder.Provider>
    </DatabaseTableLayout.Provider>
  );
}

export function ContentTableToolbar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-8 max-w-full flex-wrap items-center justify-end gap-1",
        className,
      )}
    >
      {children}
    </div>
  );
}

export const ContentTableToolbarButton = forwardRef<
  HTMLButtonElement,
  Omit<ComponentProps<typeof Button>, "children"> & {
    label: string;
    active?: boolean;
    count?: number | undefined;
    children: ReactNode;
  }
>(function ContentTableToolbarButton(
  { label, active = false, count, children, className, ...props },
  ref,
) {
  const ariaLabel =
    props["aria-label"] ?? (count ? `${count} ${label}` : label);
  return (
    <Button
      title={label}
      {...props}
      ref={ref}
      type="button"
      variant="ghost"
      size="sm"
      aria-label={ariaLabel}
      className={cn(
        "relative h-7 w-7 p-0 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-45",
        active && "bg-muted text-foreground",
        className,
      )}
    >
      {children}
      {count ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 shrink-0 items-center justify-center rounded-full bg-foreground px-1 text-[9px] leading-none text-background">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Button>
  );
});

export function ContentTableSearch({
  open,
  value,
  label,
  placeholder,
  closeLabel,
  onOpenChange,
  onValueChange,
  variant = "toolbar",
  className,
  buttonClassName,
}: {
  open: boolean;
  value: string;
  label: string;
  placeholder: string;
  closeLabel: string;
  onOpenChange: (open: boolean) => void;
  onValueChange: (value: string) => void;
  /**
   * "toolbar" fits a row of 28 px buttons; "field" is the app's own 32 px text
   * field, for a search with a row to itself.
   */
  variant?: "toolbar" | "field" | undefined;
  /** The open field's box. */
  className?: string | undefined;
  /** The closed search button. */
  buttonClassName?: string | undefined;
}) {
  const close = () => {
    onValueChange("");
    onOpenChange(false);
  };
  const input = {
    autoFocus: true,
    value,
    placeholder,
    "aria-label": label,
    onChange: (event: ReactChangeEvent<HTMLInputElement>) =>
      onValueChange(event.target.value),
    onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (event.key !== "Escape") return;
      // Mark the key used: once the search closes the field is gone, so a
      // page panel listening for Escape can't tell it came from here, and
      // would close too, even inside a row preview that left the key to it.
      keepEscapeFromPagePanel(event.nativeEvent);
      close();
    },
  };
  if (open && variant === "field") {
    return (
      <div className={cn("flex w-52 items-center gap-1", className)}>
        <div className="relative min-w-0 flex-1">
          <IconSearch
            aria-hidden="true"
            className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input {...input} size="sm" className="ps-8" />
        </div>
        {/* Beside the field, at its height, so it never sits on the text. */}
        <ContentTableToolbarButton
          label={closeLabel}
          className="h-8 w-8"
          onClick={close}
        >
          <IconX className="size-3.5" />
        </ContentTableToolbarButton>
      </div>
    );
  }
  return open ? (
    <div
      className={cn(
        "flex h-7 w-52 items-center gap-1 rounded border border-border bg-background px-2",
        className,
      )}
    >
      <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
      <Input
        {...input}
        className="h-6 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
      />
      <button
        type="button"
        aria-label={closeLabel}
        className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={close}
      >
        <IconX className="size-3.5" />
      </button>
    </div>
  ) : (
    <ContentTableToolbarButton
      label={label}
      active={Boolean(value)}
      className={buttonClassName}
      onClick={() => onOpenChange(true)}
    >
      <IconSearch className="size-3.5" />
    </ContentTableToolbarButton>
  );
}

function useConstraintRowOverflow() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ start: false, end: false });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;
    const update = () => {
      const offset = Math.abs(scroller.scrollLeft);
      const start = offset > 1;
      const end = offset + scroller.clientWidth < scroller.scrollWidth - 1;
      setOverflow((current) =>
        current.start === start && current.end === end
          ? current
          : { start, end },
      );
    };
    update();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(scroller);
    observer?.observe(track);
    scroller.addEventListener("scroll", update, { passive: true });
    return () => {
      observer?.disconnect();
      scroller.removeEventListener("scroll", update);
    };
  }, []);

  return { scrollerRef, trackRef, overflow };
}

// Chrome scrolls a keyboard-focused chip only until its edge shows, which
// leaves it under the fade and its chevron. Popover content is portaled but
// still bubbles here through React, so only reveal targets inside the row.
function revealFocusedConstraint(event: FocusEvent<HTMLDivElement>) {
  const scroller = event.currentTarget;
  const target = event.target;
  if (
    !(target instanceof HTMLElement) ||
    !scroller.contains(target) ||
    scroller.scrollWidth <= scroller.clientWidth ||
    !target.matches(":focus-visible")
  )
    return;
  target.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// The row can end in the gap between two chips, where a fade has nothing to
// fade, so a chevron marks each edge with more chips past it. Keyboard users
// reach those chips by tabbing, which reveals them, so it stays out of the
// tab order.
function ConstraintRowScrollCue({
  edge,
  scrollerRef,
}: {
  edge: "start" | "end";
  scrollerRef: RefObject<HTMLDivElement | null>;
}) {
  const Icon = edge === "start" ? IconChevronLeft : IconChevronRight;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      data-constraint-scroll-cue={edge}
      className={cn(
        "absolute inset-y-0 flex w-5 items-center justify-center text-muted-foreground hover:text-foreground sm:hidden",
        edge === "start" ? "start-0" : "end-0",
      )}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => {
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const forward =
          (edge === "end") !== (getComputedStyle(scroller).direction === "rtl");
        const distance = scroller.clientWidth * 0.75;
        scroller.scrollBy({
          left: forward ? distance : -distance,
          behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        });
      }}
    >
      <Icon className="size-3.5 rtl:-scale-x-100" />
    </button>
  );
}

/**
 * Below `sm` the chips scroll on one line, so the row keeps the height its
 * placeholder holds; wrapping moved everything under it. `trailing` stays
 * pinned outside the scroller. From `sm` up the frame, scroller, and track
 * use `display: contents` and the chips wrap in the row as before.
 */
export function ContentTableConstraintBar({
  children,
  trailing,
  className,
}: {
  children: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) {
  const { scrollerRef, trackRef, overflow } = useConstraintRowOverflow();
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-xs sm:flex-wrap sm:overflow-x-auto",
        className,
      )}
    >
      <div className="relative flex min-w-0 flex-1 gap-[inherit] sm:contents">
        <div
          ref={scrollerRef}
          data-constraint-scroller=""
          data-overflow-start={overflow.start ? "" : undefined}
          data-overflow-end={overflow.end ? "" : undefined}
          className="-m-0.5 min-w-0 flex-1 gap-[inherit] scroll-px-10 overflow-x-auto overscroll-x-contain p-0.5 [--constraint-fade-direction:to_right] [&:is([data-overflow-start],[data-overflow-end])]:[mask-image:linear-gradient(var(--constraint-fade-direction),transparent_calc(var(--constraint-fade-start,0px)/2),black_var(--constraint-fade-start,0px),black_calc(100%_-_var(--constraint-fade-end,0px)),transparent_calc(100%_-_var(--constraint-fade-end,0px)/2))] [scrollbar-width:none] data-[overflow-end]:[--constraint-fade-end:2.5rem] data-[overflow-start]:[--constraint-fade-start:2.5rem] rtl:[--constraint-fade-direction:to_left] sm:contents [&::-webkit-scrollbar]:hidden"
          onFocus={revealFocusedConstraint}
        >
          <div
            ref={trackRef}
            className="flex w-max items-center gap-[inherit] sm:contents"
          >
            {children}
          </div>
        </div>
        {overflow.start ? (
          <ConstraintRowScrollCue edge="start" scrollerRef={scrollerRef} />
        ) : null}
        {overflow.end ? (
          <ConstraintRowScrollCue edge="end" scrollerRef={scrollerRef} />
        ) : null}
      </div>
      {trailing ? (
        <div className="ms-auto flex shrink-0 items-center gap-1 ps-2">
          {trailing}
        </div>
      ) : null}
    </div>
  );
}

export function ContentTableConstraintChip({
  icon,
  label,
  removeLabel,
  onRemove,
}: {
  icon?: ReactNode;
  label: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex h-7 max-w-72 shrink-0 items-center gap-1.5 rounded border border-border bg-muted/40 px-2 text-foreground">
      {icon ? (
        <span className="shrink-0 text-muted-foreground">{icon}</span>
      ) : null}
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={removeLabel}
        className="-mr-1 flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={onRemove}
      >
        <IconX className="size-3.5" />
      </button>
    </span>
  );
}

export function ContentTableSelectionControl({
  checked,
  indeterminate = false,
  disabled = false,
  quietUntilHover = false,
  label,
  onToggle,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  quietUntilHover?: boolean;
  label: string;
  onToggle: (options: { shiftKey: boolean }) => void;
}) {
  const quiet = quietUntilHover && !checked && !indeterminate;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30",
        (checked || indeterminate) && "text-foreground",
        quiet &&
          "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 group-hover/name:opacity-100 group-focus-within/name:opacity-100 [[data-table-selecting]_&]:opacity-100",
      )}
      onMouseDown={(event) => {
        if (event.shiftKey) event.preventDefault();
      }}
      onClick={(event) => {
        event.stopPropagation();
        onToggle({ shiftKey: event.shiftKey });
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex size-4 items-center justify-center rounded border",
          checked || indeterminate
            ? "border-foreground bg-foreground text-background"
            : "border-muted-foreground/40 bg-background text-transparent",
        )}
      >
        {indeterminate ? (
          <IconMinus className="size-3" />
        ) : checked ? (
          <IconCheck className="size-3" />
        ) : null}
      </span>
    </button>
  );
}

export function ContentTableSelectionBar({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-y border-border/45 bg-muted/20 px-2 py-0.5 text-xs text-muted-foreground">
      <span className="shrink-0 font-medium whitespace-nowrap text-foreground">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {children}
      </div>
    </div>
  );
}

export const ContentTableRowActionButton = forwardRef<
  HTMLButtonElement,
  Omit<ComponentProps<"button">, "children"> & { label: string }
>(function ContentTableRowActionButton({ label, className, ...props }, ref) {
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      aria-label={label}
      className={cn(
        "flex size-7 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 data-[state=open]:opacity-100 [@media(any-hover:none)]:opacity-100",
        className,
      )}
    >
      <IconDots className="size-4" />
    </button>
  );
});
