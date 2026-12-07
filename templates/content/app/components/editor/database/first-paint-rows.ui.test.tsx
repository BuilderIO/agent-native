// @vitest-environment happy-dom

import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { renderUi } from "@/test-utils/render-ui";

import { useRowsAfterFirstPaint } from "./first-paint-rows";

type ActEnvironment = { IS_REACT_ACT_ENVIRONMENT?: boolean };

const WINDOW_HEIGHT_PX = 560;
const FIRST_PAINT_ROWS = 24;

const frames: FrameRequestCallback[] = [];
const windowHeight = Object.getOwnPropertyDescriptor(window, "innerHeight");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  frames.length = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: WINDOW_HEIGHT_PX,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (windowHeight) {
    Object.defineProperty(window, "innerHeight", windowHeight);
  } else {
    Reflect.deleteProperty(window, "innerHeight");
  }
});

function runZeroDelayTimers() {
  act(() => {
    vi.advanceTimersByTime(0);
  });
}

function drawFrame() {
  act(() => {
    for (const frame of frames.splice(0)) frame(0);
    vi.advanceTimersByTime(0);
  });
}

function Rows({
  rows,
  enabled = true,
  loading = false,
}: {
  rows: string[];
  enabled?: boolean;
  loading?: boolean;
}) {
  const shown = useRowsAfterFirstPaint(rows, { enabled, loading });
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
    expect(shownRows()).toEqual(rowsUpTo(FIRST_PAINT_ROWS));

    runZeroDelayTimers();
    expect(shownRows()).toEqual(rowsUpTo(FIRST_PAINT_ROWS));

    drawFrame();
    expect(shownRows()).toEqual(rowsUpTo(100));
  });

  it("holds back the first rows that arrive while the table is loading", () => {
    const view = renderUi(<Rows rows={[]} loading />);

    view.rerender(<Rows rows={rowsUpTo(100)} />);
    expect(shownRows()).toEqual(rowsUpTo(FIRST_PAINT_ROWS));

    drawFrame();
    expect(shownRows()).toEqual(rowsUpTo(100));
  });

  it("draws rows in full when they follow a table that loaded empty", () => {
    const view = renderUi(<Rows rows={[]} />);

    view.rerender(<Rows rows={rowsUpTo(100)} />);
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

  it("draws rows in full when the table's first rows fit the window", () => {
    const view = renderUi(<Rows rows={rowsUpTo(5)} />);
    expect(shownRows()).toEqual(rowsUpTo(5));

    view.rerender(<Rows rows={rowsUpTo(100)} />);
    expect(shownRows()).toEqual(rowsUpTo(100));
  });

  it("draws rows in full while turned off, and after it is turned on", () => {
    const view = renderUi(<Rows rows={rowsUpTo(100)} enabled={false} />);
    expect(shownRows()).toEqual(rowsUpTo(100));

    view.rerender(<Rows rows={rowsUpTo(100)} />);
    expect(shownRows()).toEqual(rowsUpTo(100));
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
    onTestFinished(() => {
      act(() => root?.unmount());
      container.remove();
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
    });
    act(() => {
      root = hydrateRoot(container, <Rows rows={rowsUpTo(100)} />);
    });

    expect(shownRows()).toEqual(rowsUpTo(100));
    expect(errors).not.toHaveBeenCalled();
  });
});
