import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { flushSync } from "react-dom";

const SCROLL_CONTAINER = "[data-data-grid-scroll-container]";
const NEAR_VIEW_MARGIN = "100% 0px";
const ROW_CONTROL = "a[href], button, input, select, textarea, [tabindex]";
const LIGHT_CONTROL = "[data-database-light-control]";

const observers = new WeakMap<Element, IntersectionObserver>();
let viewportObserver: IntersectionObserver | undefined;
const callbacks = new WeakMap<Element, () => void>();

function observerFor(root: Element | null) {
  let observer = root ? observers.get(root) : viewportObserver;
  if (!observer) {
    observer = new IntersectionObserver(
      (entries, current) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          current.unobserve(entry.target);
          const callback = callbacks.get(entry.target);
          callbacks.delete(entry.target);
          callback?.();
        }
      },
      { root, rootMargin: NEAR_VIEW_MARGIN },
    );
    if (root) observers.set(root, observer);
    else viewportObserver = observer;
  }
  return observer;
}

function verticalScroller(row: Element) {
  const scroller = row.closest(SCROLL_CONTAINER);
  return scroller && scroller.scrollHeight > scroller.clientHeight + 1
    ? scroller
    : null;
}

function watchNearView(row: Element, onNear: () => void) {
  const observer = observerFor(verticalScroller(row));
  callbacks.set(row, onNear);
  observer.observe(row);
  return () => {
    callbacks.delete(row);
    observer.unobserve(row);
  };
}

export function useTableRowEngagement() {
  const rowRef = useRef<HTMLElement>(null);
  const [engaged, setEngaged] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const pendingControl = useRef<{ index: number; click: boolean } | null>(null);
  const press = useRef<{ deferred: boolean } | null>(null);

  const engage = useCallback(() => {
    if (press.current) press.current.deferred = true;
    else setEngaged(true);
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (engaged || !row) return;
    return watchNearView(row, engage);
  }, [engaged, engage]);

  useLayoutEffect(() => {
    const pending = pendingControl.current;
    pendingControl.current = null;
    if (!engaged || !pending) return;
    const control =
      rowRef.current?.querySelectorAll<HTMLElement>(ROW_CONTROL)[pending.index];
    if (!control) return;
    if (!control.contains(document.activeElement)) {
      control.focus({ preventScroll: true });
    }
    if (pending.click) control.click();
  }, [engaged]);

  const engageFrom = (target: EventTarget, click: boolean) => {
    if (engaged) return;
    const row = rowRef.current;
    const control =
      target instanceof Element ? target.closest(ROW_CONTROL) : null;
    if (row && control && row.contains(control)) {
      const index = [...row.querySelectorAll(ROW_CONTROL)].indexOf(control);
      pendingControl.current = { index, click };
    }
    setEngaged(true);
  };

  return {
    engaged,
    rowProps: {
      ref: rowRef,
      onPointerEnter: () => {
        if (engaged || press.current) return;
        flushSync(() => setEngaged(true));
      },
      onPointerDownCapture: () => {
        if (engaged || press.current) return;
        const current = { deferred: false };
        press.current = current;
        const end = () => {
          window.removeEventListener("pointerup", end, true);
          window.removeEventListener("pointercancel", end, true);
          setTimeout(() => {
            if (press.current !== current) return;
            press.current = null;
            if (current.deferred) setEngaged(true);
          });
        };
        window.addEventListener("pointerup", end, true);
        window.addEventListener("pointercancel", end, true);
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (press.current) press.current.deferred = true;
        else engageFrom(event.target, false);
      },
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (engaged) return;
        const deferred = press.current?.deferred ?? false;
        press.current = null;
        if (
          event.target instanceof Element &&
          event.target.closest(LIGHT_CONTROL)
        ) {
          event.stopPropagation();
          engageFrom(event.target, true);
        } else if (deferred) {
          setEngaged(true);
        }
      },
    },
  };
}
