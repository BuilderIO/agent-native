// @vitest-environment happy-dom

import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderUi } from "@/test-utils/render-ui";

import { SHORTEST_ROW_PX, useRowsAfterFirstPaint } from "./first-paint-rows";

type ActEnvironment = { IS_REACT_ACT_ENVIRONMENT?: boolean };

const frames: FrameRequestCallback[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  frames.length = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function drawFrame() {
  act(() => {
    for (const frame of frames.splice(0)) frame(0);
    vi.advanceTimersByTime(0);
  });
}

function Rows({ rows }: { rows: string[] }) {
  const shown = useRowsAfterFirstPaint(rows);
  return (
    <ul>
      {shown.map((row) => (
        <li key={row}>{row}</li>
      ))}
    </ul>
  );
}

function rowsUpTo(count: number) {
  return Array.from({ length: count }, (_, index) => `Row ${index + 1}`);
}

function shownRows() {
  return [...document.querySelectorAll("li")].map((row) => row.textContent);
}

describe("useRowsAfterFirstPaint", () => {
  it("draws the rows that fill the window first, then every row after the next frame", () => {
    renderUi(<Rows rows={rowsUpTo(100)} />);

    const first = shownRows();
    expect(first.length).toBeLessThan(100);
    expect(first.length * SHORTEST_ROW_PX).toBeGreaterThanOrEqual(
      window.innerHeight,
    );
    expect(first).toEqual(rowsUpTo(first.length));

    drawFrame();
    expect(shownRows()).toEqual(rowsUpTo(100));
  });

  it("draws every row at once when they all fit the window", () => {
    renderUi(<Rows rows={rowsUpTo(5)} />);

    expect(shownRows()).toEqual(rowsUpTo(5));
  });

  it("holds back rows that arrive after an empty table was drawn", () => {
    const view = renderUi(<Rows rows={[]} />);

    view.rerender(<Rows rows={rowsUpTo(100)} />);
    expect(shownRows().length).toBeLessThan(100);

    drawFrame();
    expect(shownRows()).toEqual(rowsUpTo(100));
  });

  it("draws later rows in full once every row has been shown", () => {
    const view = renderUi(<Rows rows={rowsUpTo(100)} />);
    drawFrame();

    view.rerender(<Rows rows={rowsUpTo(200)} />);
    expect(shownRows()).toEqual(rowsUpTo(200));

    view.rerender(<Rows rows={rowsUpTo(200).reverse()} />);
    expect(shownRows()).toEqual(rowsUpTo(200).reverse());
  });

  it("keeps every row of a table drawn on the server", () => {
    const actEnvironment = globalThis as ActEnvironment;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Rows rows={rowsUpTo(100)} />);
    document.body.appendChild(container);
    expect(shownRows()).toEqual(rowsUpTo(100));

    let root: Root | undefined;
    act(() => {
      root = hydrateRoot(container, <Rows rows={rowsUpTo(100)} />);
    });

    expect(shownRows()).toEqual(rowsUpTo(100));
    expect(errors).not.toHaveBeenCalled();
    act(() => root?.unmount());
    container.remove();
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
  });
});
