import { useEffect, useRef, useState, type CSSProperties } from "react";

import "./mail-loading.css";

const LOADER_DOTS = [0, 1, 2, 3, 4, 5] as const;
const LOADER_VIEWBOX = 20;
const LOADER_DOT_RADIUS = 2.2;
const LOADER_DOT_ORBIT = 7.8;

export function MailCircularLoader({
  size = "small",
  inherit = false,
}: {
  size?: "small" | "medium" | "large";
  /** Draw the dots in the surrounding text color, for a loader inside a button. */
  inherit?: boolean;
}) {
  return (
    <div
      className="mail-circular-loader mail-loading-scope"
      data-size={size}
      data-tone={inherit ? "inherit" : undefined}
      aria-hidden="true"
    >
      <svg
        className="mail-circular-loader-svg"
        viewBox={`0 0 ${LOADER_VIEWBOX} ${LOADER_VIEWBOX}`}
        focusable="false"
      >
        {LOADER_DOTS.map((index) => (
          <g
            key={index}
            transform={`rotate(${index * 60} ${LOADER_VIEWBOX / 2} ${LOADER_VIEWBOX / 2})`}
          >
            <circle
              className="mail-circular-loader-dot"
              cx={LOADER_VIEWBOX / 2}
              cy={LOADER_VIEWBOX / 2 - LOADER_DOT_ORBIT}
              r={LOADER_DOT_RADIUS}
              style={{ "--mail-loader-index": index } as CSSProperties}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

const SPINNER_RECHECK_MS = 1_000;
const SCROLL_DEBOUNCE_MS = 50;

/**
 * The list's loading indicator. It animates while it is inside the scroll
 * container's visible area, rechecking once a second after each scroll.
 */
/**
 * Progress-bar attributes for the list spinner. A hidden spinner is not a
 * progress bar: it must not be announced, and an unsettled-list probe that
 * looks for `[role="progressbar"]` must not see a background refresh.
 */
export function listSpinnerAttributes(visible: boolean, label: string) {
  return visible
    ? ({ role: "progressbar", "aria-label": label } as const)
    : ({} as const);
}

export function MailListSpinner({
  label,
  getContainer,
}: {
  label: string;
  getContainer: () => HTMLElement | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const container = getContainer();
    let recheck: ReturnType<typeof setTimeout> | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const actuallyVisible = () => {
      const spinner = ref.current;
      const root = getContainer();
      return Boolean(
        spinner &&
        root &&
        spinner.getBoundingClientRect().top <=
          root.getBoundingClientRect().bottom,
      );
    };
    const schedule = () => {
      clearTimeout(recheck);
      recheck = setTimeout(() => {
        const next = actuallyVisible();
        setVisible(next);
        if (next) schedule();
      }, SPINNER_RECHECK_MS);
    };
    const onScroll = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        setVisible(true);
        schedule();
      }, SCROLL_DEBOUNCE_MS);
    };
    schedule();
    container?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(recheck);
      clearTimeout(debounce);
      container?.removeEventListener("scroll", onScroll);
    };
  }, [getContainer]);

  return (
    <div className="mail-list-loading mail-loading-scope">
      <div
        ref={ref}
        // A hidden spinner is not a progress bar: expose the role only while it
        // is actually visible, so a background refresh is not announced (or
        // read as an unsettled list) when the rows are already usable.
        {...listSpinnerAttributes(visible, label)}
        className="mail-list-spinner"
        data-visible={visible}
      >
        <MailCircularLoader size="small" />
      </div>
    </div>
  );
}

export function MailSkeleton({
  width,
  height,
  className = "",
  style,
}: {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      className={`mail-skeleton mail-loading-scope ${className}`.trim()}
      style={{ width, height, ...style }}
    />
  );
}
