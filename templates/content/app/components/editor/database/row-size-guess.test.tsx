// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { ROW_SIZE_GUESS, useRowSizeGuess } from "./row-size-guess";

const resize = {
  callback: null as ResizeObserverCallback | null,
  observer: null as unknown as ResizeObserver,
  targets: new Set<Element>(),
};
const frames: FrameRequestCallback[] = [];

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        resize.callback = callback;
        resize.observer = this as unknown as ResizeObserver;
      }
      observe(target: Element) {
        resize.targets.add(target);
      }
      unobserve(target: Element) {
        resize.targets.delete(target);
      }
      disconnect() {
        resize.targets.clear();
      }
    },
  );
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal("CSS", { supports: () => true });
});

function Row({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useRowSizeGuess(ref);
  return (
    <div ref={ref} data-row={id}>
      <span />
      <span />
    </div>
  );
}

let root: Root | null = null;
let container: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  frames.length = 0;
});

function render(ids: string[]) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <>
        {ids.map((id) => (
          <Row key={id} id={id} />
        ))}
      </>,
    ),
  );
  return container;
}

function report(sizes: Record<string, number>) {
  const entries = Object.entries(sizes).map(([id, height]) => {
    const size: ResizeObserverSize = { blockSize: height, inlineSize: 56 };
    return {
      target: document.querySelector(`[data-row="${id}"]`)
        ?.firstElementChild as Element,
      borderBoxSize: [size] as readonly ResizeObserverSize[],
    } as ResizeObserverEntry;
  });
  resize.callback?.(entries, resize.observer);
  while (frames.length) frames.shift()?.(0);
}

describe("useRowSizeGuess", () => {
  it("sizes rows not yet drawn from the rows that were", () => {
    const rows = render(["a", "b", "c"]);

    report({ a: 250, c: 270 });

    expect(rows.style.getPropertyValue(ROW_SIZE_GUESS)).toBe("260px");
  });

  it("keeps the guess through small changes and follows large ones", () => {
    const rows = render(["a", "b", "c", "d"]);
    report({ a: 250, b: 270 });
    expect(rows.style.getPropertyValue(ROW_SIZE_GUESS)).toBe("260px");

    report({ c: 262 });
    expect(rows.style.getPropertyValue(ROW_SIZE_GUESS)).toBe("260px");

    report({ c: 400, d: 400 });
    expect(rows.style.getPropertyValue(ROW_SIZE_GUESS)).toBe("316px");
  });

  it("ignores a row with no height", () => {
    const rows = render(["a", "b"]);
    report({ a: 0 });

    expect(rows.style.getPropertyValue(ROW_SIZE_GUESS)).toBe("");
    expect(frames).toHaveLength(0);
  });

  it("watches each row's first cell until the row unmounts", () => {
    const rows = render(["a", "b"]);
    expect([...resize.targets]).toEqual(
      [...rows.querySelectorAll("[data-row]")].map(
        (row) => row.firstElementChild,
      ),
    );

    act(() => root?.render(<Row key="a" id="a" />));

    expect(resize.targets.size).toBe(1);
  });
});
