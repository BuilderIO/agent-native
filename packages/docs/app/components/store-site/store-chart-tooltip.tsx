import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

export type ChartTip = {
  title: string;
  /** Beside the title, for a total. */
  value?: string;
  rows: {
    name: string;
    value?: string;
    /** The mark’s own color. */
    swatch?: { className?: string; style?: CSSProperties };
  }[];
};
type At = { x: number; y: number; from: "mouse" | "touch" | "focus" };

let closeCurrent: (() => void) | undefined;

const edge = 8;
function place(box: HTMLElement, { x, y, from }: At) {
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const right = document.documentElement.clientWidth - edge - width;
  // A finger or a focused mark gets the tooltip above it, a mouse beside it.
  const beside = x + 14 <= right ? x + 14 : x - 14 - width;
  const left = from === "mouse" ? beside : x - width / 2;
  const above = y - height - (from === "touch" ? 28 : 10);
  const top = above >= edge ? above : y + 20;
  box.style.left = Math.max(edge, Math.min(left, right)) + "px";
  box.style.top =
    Math.max(edge, Math.min(top, innerHeight - edge - height)) + "px";
}
const focusPoint = (mark: Element): At => {
  const { left, width, top } = mark.getBoundingClientRect();
  return { x: left + width / 2, y: top, from: "focus" };
};

/**
 * One tooltip for every chart on the Store. Spread `props` on a mark and put
 * `tooltip` inside it. The mark’s own label has to say what the tooltip shows.
 */
export function useChartTip(
  { title, value, rows }: ChartTip,
  /** A tap on a link follows it, so it shows no tooltip. */
  { link = false }: { link?: boolean } = {},
) {
  const [at, setAt] = useState<At>();
  const box = useRef<HTMLSpanElement>(null);
  const open = at !== undefined;
  const focused = at?.from === "focus";
  useLayoutEffect(() => {
    if (!open) return;
    const tip = box.current;
    const close = () => setAt(undefined);
    closeCurrent?.();
    closeCurrent = close;
    // The top layer keeps it above a grade panel and out of any clipping.
    if (tip && "showPopover" in tip) tip.showPopover();
    const press = ({ target }: Event) => {
      if (!tip?.parentElement?.contains(target as Node)) close();
    };
    document.addEventListener("pointerdown", press);
    return () => {
      if (closeCurrent === close) closeCurrent = undefined;
      document.removeEventListener("pointerdown", press);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    // Focusing a mark can scroll the page. The tooltip goes along.
    const scroll = () => {
      const mark = box.current?.parentElement;
      setAt(focused && mark ? focusPoint(mark) : undefined);
    };
    addEventListener("scroll", scroll, true);
    return () => removeEventListener("scroll", scroll, true);
  }, [open, focused]);
  useLayoutEffect(() => {
    if (at && box.current) place(box.current, at);
  }, [at]);
  const follow = (event: PointerEvent) => {
    const touch = event.pointerType === "touch";
    if (touch && link) return;
    setAt({
      x: event.clientX,
      y: event.clientY,
      from: touch ? "touch" : "mouse",
    });
  };
  return {
    props: {
      onPointerDown: (event: PointerEvent) => {
        // Lets a finger slide from one mark to the next.
        const mark = event.currentTarget;
        if (
          "hasPointerCapture" in mark &&
          mark.hasPointerCapture(event.pointerId)
        )
          mark.releasePointerCapture(event.pointerId);
        follow(event);
      },
      onPointerMove: follow,
      onPointerLeave: ({ pointerType, relatedTarget }: PointerEvent) => {
        // Lifting a finger also leaves, for no other element. React says
        // `window` then. The tooltip stays until the next tap.
        const lifted =
          pointerType === "touch" && !(relatedTarget instanceof Element);
        if (!lifted) setAt(undefined);
      },
      onFocus: ({ currentTarget }: { currentTarget: Element }) => {
        if (link && !currentTarget.matches(":focus-visible")) return;
        setAt((now) => now ?? focusPoint(currentTarget));
      },
      onBlur: () => setAt(undefined),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setAt(undefined);
      },
    },
    tooltip: open && (
      <span
        ref={box}
        role="tooltip"
        popover="manual"
        className="pointer-events-none fixed inset-auto z-[300] m-0 grid w-max min-w-32 max-w-[min(18rem,calc(100vw-1rem))] gap-1.5 rounded-lg border border-solid border-[var(--b-border-default)] bg-popover px-2.5 py-1.5 text-start text-xs font-normal whitespace-normal text-popover-foreground shadow-xl"
      >
        <span className="flex items-baseline justify-between gap-4 font-medium">
          <span className="whitespace-pre-line">{title}</span>
          {value && <span className="tabular-nums">{value}</span>}
        </span>
        {rows.map((row) => (
          <span key={row.name} className="flex items-center gap-2">
            {row.swatch && (
              <span
                aria-hidden
                className={
                  "size-2.5 shrink-0 rounded-[2px] " +
                  (row.swatch.className ?? "")
                }
                style={row.swatch.style}
              />
            )}
            <span className="text-[var(--b-text-secondary)]">{row.name}</span>
            {row.value && (
              <span className="ms-auto ps-2 font-medium tabular-nums">
                {row.value}
              </span>
            )}
          </span>
        ))}
      </span>
    ),
  };
}

/** Arrow keys, Home and End go through the marks inside one `data-chart`. */
function step(event: KeyboardEvent) {
  const chart = event.currentTarget.closest("[data-chart]");
  if (!chart) return;
  const marks = [
    ...chart.querySelectorAll<HTMLElement>("[data-chart-mark]"),
  ].filter((mark) => !mark.closest("[hidden]"));
  const now = marks.findIndex((mark) => mark === event.currentTarget);
  const rtl = getComputedStyle(chart).direction === "rtl";
  const to = {
    ArrowRight: now + (rtl ? -1 : 1),
    ArrowLeft: now + (rtl ? 1 : -1),
    ArrowDown: now + 1,
    ArrowUp: now - 1,
    Home: 0,
    End: marks.length - 1,
  }[event.key];
  if (to === undefined) return;
  event.preventDefault();
  marks[Math.max(0, Math.min(to, marks.length - 1))]?.focus();
}

/** A bar that shows the tooltip on hover, focus or tap. */
export function ChartMark({
  label,
  tip,
  className,
  children,
  tabIndex,
  onFocus,
}: {
  /** Everything the tooltip says, for a screen reader. */
  label: string;
  tip: ChartTip;
  className: string;
  children: ReactNode;
  tabIndex?: number;
  onFocus?: () => void;
}) {
  const { props, tooltip } = useChartTip(tip);
  return (
    <button
      type="button"
      data-chart-mark
      aria-label={label}
      tabIndex={tabIndex}
      className={
        "cursor-default border-0 bg-transparent text-start text-inherit focus-visible:outline-2 " +
        className
      }
      {...props}
      // Safari doesn’t focus a tapped button by itself.
      onClick={(event) => event.currentTarget.focus()}
      onFocus={(event) => {
        props.onFocus(event);
        onFocus?.();
      }}
      onKeyDown={(event) => {
        props.onKeyDown(event);
        step(event);
      }}
    >
      {children}
      {tooltip}
    </button>
  );
}
