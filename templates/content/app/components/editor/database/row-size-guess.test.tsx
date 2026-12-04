// @vitest-environment happy-dom
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  ROW_SIZE_GUESS,
  ROWS_TO_SETTLE,
  useRowSizeGuess,
} from "./row-size-guess";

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

function Row({ id, layout }: { id: string; layout: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useRowSizeGuess(ref, layout);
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

function Table({
  groups,
  surface,
  layout,
}: {
  groups: string[][];
  surface: boolean;
  layout: string;
}) {
  const rows = (ids: string[]) =>
    ids.map((id) => <Row key={id} id={id} layout={layout} />);
  return surface ? (
    <div data-database-scroll-surface="table">
      {groups.map((ids) => (
        <section key={ids.join()}>{rows(ids)}</section>
      ))}
    </div>
  ) : (
    <>{rows(groups.flat())}</>
  );
}

function render(
  ids: string[],
  { surface = false, layout = "compact", groups = [ids] } = {},
) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() =>
    root?.render(<Table groups={groups} surface={surface} layout={layout} />),
  );
  return container;
}

function named(count: number) {
  return Array.from({ length: count }, (_, index) => `r${index}`);
}

function cellOf(id: string) {
  return document.querySelector(`[data-row="${id}"]`)?.firstElementChild;
}

function deliver(sizes: Record<string, number>) {
  const entries = Object.entries(sizes).map(([id, height]) => {
    const size: ResizeObserverSize = { blockSize: height, inlineSize: 56 };
    return {
      target: cellOf(id) as Element,
      borderBoxSize: [size] as readonly ResizeObserverSize[],
    } as ResizeObserverEntry;
  });
  resize.callback?.(entries, resize.observer);
}

function flush() {
  while (frames.length) frames.shift()?.(0);
}

function sized(ids: string[], height: number) {
  return Object.fromEntries(ids.map((id) => [id, height]));
}

const guessOn = (element: HTMLElement | null | undefined) =>
  element?.style.getPropertyValue(ROW_SIZE_GUESS);

describe("useRowSizeGuess", () => {
  it("sizes rows not yet drawn from the rows drawn, in the next frame", () => {
    const rows = render(["a", "b", "c"]);

    deliver({ a: 250, c: 270 });
    expect(guessOn(rows)).toBe("");
    expect(frames).toHaveLength(1);
    flush();

    expect(guessOn(rows)).toBe("260px");
  });

  it("counts every report that arrives before the frame", () => {
    const rows = render(["a", "b"]);

    deliver({ a: 250 });
    deliver({ b: 270 });
    expect(frames).toHaveLength(1);
    flush();

    expect(guessOn(rows)).toBe("260px");
  });

  it("keeps refining a guess drawn from too few rows", () => {
    const rows = render(["a", "b", "c", "d"]);
    deliver({ a: 200 });
    flush();
    expect(guessOn(rows)).toBe("200px");

    deliver({ b: 40, c: 40, d: 40 });
    flush();

    expect(guessOn(rows)).toBe("80px");
  });

  it("holds the guess once enough rows are drawn, and stops watching rows once drawn", () => {
    const ids = named(ROWS_TO_SETTLE + 4);
    const rows = render(ids);
    deliver(sized(ids.slice(0, ROWS_TO_SETTLE), 30));
    flush();
    expect(guessOn(rows)).toBe("30px");

    deliver(sized(ids.slice(ROWS_TO_SETTLE), 400));

    expect(frames).toHaveLength(0);
    expect(guessOn(rows)).toBe("30px");
    expect(resize.targets.size).toBe(0);
  });

  it("doesn't watch rows that arrive after the guess holds", () => {
    const ids = named(ROWS_TO_SETTLE);
    render(ids);
    deliver(sized(ids, 30));
    flush();

    render([...ids, "late"]);

    expect(resize.targets.size).toBe(0);
  });

  it("starts over when the rows' layout changes", () => {
    const ids = named(ROWS_TO_SETTLE);
    const rows = render(ids);
    deliver(sized(ids, 30));
    flush();

    render(ids, { layout: "comfortable" });
    expect(resize.targets.size).toBe(ROWS_TO_SETTLE);
    deliver(sized(ids, 50));
    flush();

    expect(guessOn(rows)).toBe("50px");
  });

  it("ignores a row with no height and keeps watching it", () => {
    const rows = render(["a", "b"]);

    deliver({ a: 0 });

    expect(frames).toHaveLength(0);
    expect(guessOn(rows)).toBe("");
    expect(resize.targets.has(cellOf("a") as Element)).toBe(true);
  });

  it("puts the guess on the table's scroll surface, shared by its groups", () => {
    const host = render(["a", "b"], { surface: true, groups: [["a"], ["b"]] });

    deliver({ a: 250, b: 270 });
    flush();

    expect(
      guessOn(
        host.querySelector<HTMLElement>("[data-database-scroll-surface]"),
      ),
    ).toBe("260px");
    for (const section of host.querySelectorAll("section")) {
      expect(guessOn(section)).toBe("");
    }
  });

  it("watches each row's first cell until the row unmounts", () => {
    const rows = render(["a", "b"]);
    expect([...resize.targets]).toEqual(
      [...rows.querySelectorAll("[data-row]")].map(
        (row) => row.firstElementChild,
      ),
    );

    render(["a"]);

    expect(resize.targets.size).toBe(1);
  });
});
