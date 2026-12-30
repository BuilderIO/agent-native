// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  APP_SELECTION_MESSAGE_TYPE,
  APP_SELECTION_REQUEST_EVENT,
  normalizeAppSelection,
  publishAppSelection,
  useAppSelection,
  type AppSelection,
} from "./app-selection.js";

const screen: AppSelection = {
  id: "screen-1",
  documentId: "design-1",
  title: "Home",
  kind: "screen",
  metadata: { count: 2, locked: false, label: "a" },
};

describe("app selection", () => {
  beforeAll(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
  });

  const postMessage = vi.spyOn(window, "postMessage");

  beforeEach(() => {
    postMessage.mockClear();
    publishAppSelection(null);
    postMessage.mockClear();
  });

  afterEach(() => {
    postMessage.mockClear();
  });

  it("posts the selection to this origin and null on deselect", () => {
    publishAppSelection(screen);
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: APP_SELECTION_MESSAGE_TYPE, data: screen },
      window.location.origin,
    );
    publishAppSelection(null);
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: APP_SELECTION_MESSAGE_TYPE, data: null },
      window.location.origin,
    );
    expect(postMessage).toHaveBeenCalledTimes(2);
  });

  it("does not repost an unchanged selection", () => {
    publishAppSelection(screen);
    publishAppSelection({ ...screen });
    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it("posts the current selection again on a selection request", () => {
    publishAppSelection(screen);
    postMessage.mockClear();
    window.dispatchEvent(new Event(APP_SELECTION_REQUEST_EVENT));
    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: APP_SELECTION_MESSAGE_TYPE, data: screen },
      window.location.origin,
    );
  });

  it("answers a request with null when nothing is selected", () => {
    window.dispatchEvent(new Event(APP_SELECTION_REQUEST_EVENT));
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: APP_SELECTION_MESSAGE_TYPE, data: null },
      window.location.origin,
    );
  });

  it("rejects selections the host cannot identify", () => {
    expect(() => publishAppSelection({ ...screen, id: " " })).toThrow(
      /id must be a non-empty string/,
    );
    expect(() => publishAppSelection({ ...screen, documentId: "" })).toThrow(
      /documentId/,
    );
    expect(() =>
      normalizeAppSelection({
        ...screen,
        metadata: { bad: {} as unknown as string },
      }),
    ).toThrow(/metadata "bad"/);
    expect(() =>
      normalizeAppSelection({ ...screen, metadata: { bad: Infinity } }),
    ).toThrow(/metadata "bad"/);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("shortens long titles", () => {
    const normalized = normalizeAppSelection({
      ...screen,
      title: "x".repeat(500),
    });
    expect(normalized?.title).toHaveLength(200);
    expect(normalized?.title.endsWith("...")).toBe(true);
  });

  it("publishes from a hook on change and clears on unmount", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    function Probe({ selection }: { selection: AppSelection | null }) {
      useAppSelection(selection);
      return null;
    }
    const render = (selection: AppSelection | null) =>
      act(() => root.render(<Probe selection={selection} />));
    const lastData = () => postMessage.mock.lastCall?.[0].data;

    render(screen);
    expect(lastData()).toEqual(screen);
    render({ ...screen });
    expect(postMessage).toHaveBeenCalledTimes(1);
    render(null);
    expect(lastData()).toBeNull();
    render(screen);
    postMessage.mockClear();
    act(() => root.unmount());
    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(lastData()).toBeNull();
  });
});
