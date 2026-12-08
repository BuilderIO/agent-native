// @vitest-environment happy-dom

import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderUi } from "@/test-utils/render-ui";

import {
  afterNextPaint,
  PAINT_WAIT_LIMIT_MS,
  useShownChoice,
  useViewChangeAfterPaint,
} from "./after-next-paint";

type View = { id: string; sorts: string[] };
type ViewConfig = { activeViewId: string; views: View[] };

const frames: FrameRequestCallback[] = [];

const views: {
  config?: ViewConfig;
  change?: (change: (view: View) => View) => void;
  select?: (viewId: string) => void;
  updatedBy: number[];
} = { updatedBy: [] };

const choice: { shown?: string; show?: (next: string) => void } = {};

beforeEach(() => {
  vi.useFakeTimers();
  frames.length = 0;
  views.updatedBy = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function runFrames() {
  for (const frame of frames.splice(0)) frame(0);
}

function drawFrame() {
  act(() => {
    runFrames();
    vi.advanceTimersByTime(0);
  });
}

function Views({ render }: { render: number }) {
  const [config, setConfig] = useState<ViewConfig>({
    activeViewId: "a",
    views: [
      { id: "a", sorts: [] },
      { id: "b", sorts: [] },
    ],
  });
  views.config = config;
  views.select = (viewId) =>
    setConfig((current) => ({ ...current, activeViewId: viewId }));
  views.change = useViewChangeAfterPaint<View>(
    config.activeViewId,
    (change) => {
      views.updatedBy.push(render);
      setConfig((current) => ({
        ...current,
        views: current.views.map((view) =>
          view.id === current.activeViewId ? change(view) : view,
        ),
      }));
    },
  );
  return null;
}

function Choice({ value }: { value: string }) {
  const [shown, show] = useShownChoice(value);
  choice.shown = shown;
  choice.show = show;
  return null;
}

function sortsIn(viewId: string) {
  return views.config?.views.find((view) => view.id === viewId)?.sorts;
}

function addSort(key: string) {
  return (view: View) => ({ ...view, sorts: [...view.sorts, key] });
}

describe("afterNextPaint", () => {
  it("runs just after the next frame, not before it", () => {
    const apply = vi.fn();
    afterNextPaint(apply);

    vi.advanceTimersByTime(0);
    expect(apply).not.toHaveBeenCalled();

    runFrames();
    expect(apply).not.toHaveBeenCalled();
    vi.advanceTimersByTime(0);
    expect(apply).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(PAINT_WAIT_LIMIT_MS);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it("still runs once in a tab that never draws a frame", () => {
    const apply = vi.fn();
    afterNextPaint(apply);

    vi.advanceTimersByTime(PAINT_WAIT_LIMIT_MS);
    expect(apply).toHaveBeenCalledTimes(1);

    runFrames();
    vi.advanceTimersByTime(0);
    expect(apply).toHaveBeenCalledTimes(1);
  });
});

describe("useViewChangeAfterPaint", () => {
  it("changes the view it was made in, after the next frame", () => {
    renderUi(<Views render={1} />);

    act(() => views.change?.(addSort("effort")));
    expect(sortsIn("a")).toEqual([]);

    drawFrame();
    expect(sortsIn("a")).toEqual(["effort"]);
    expect(sortsIn("b")).toEqual([]);
  });

  it("drops a change when another view is active by the time it lands", () => {
    renderUi(<Views render={1} />);

    act(() => views.change?.(addSort("effort")));
    act(() => views.select?.("b"));
    drawFrame();

    expect(sortsIn("a")).toEqual([]);
    expect(sortsIn("b")).toEqual([]);
    expect(views.updatedBy).toEqual([]);
  });

  it("builds each change on the view as it is when the change lands", () => {
    renderUi(<Views render={1} />);

    act(() => {
      views.change?.(addSort("effort"));
      views.change?.(addSort("name"));
    });
    drawFrame();

    expect(sortsIn("a")).toEqual(["effort", "name"]);
  });

  it("applies the change through the latest render's update", () => {
    const view = renderUi(<Views render={1} />);

    act(() => views.change?.(addSort("effort")));
    view.rerender(<Views render={2} />);
    drawFrame();

    expect(views.updatedBy).toEqual([2]);
    expect(sortsIn("a")).toEqual(["effort"]);
  });
});

describe("useShownChoice", () => {
  it("shows a choice until the next frame, then the value again", () => {
    renderUi(<Choice value="saved" />);

    act(() => choice.show?.("picked"));
    expect(choice.shown).toBe("picked");

    drawFrame();
    expect(choice.shown).toBe("saved");
  });

  it("keeps a newer choice when an older one's frame comes", () => {
    renderUi(<Choice value="saved" />);

    act(() => choice.show?.("first"));
    act(() => runFrames());
    act(() => choice.show?.("second"));
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(choice.shown).toBe("second");

    drawFrame();
    expect(choice.shown).toBe("saved");
  });
});
