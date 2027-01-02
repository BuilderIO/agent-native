// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";

import { useUnsavedPresence } from "./use-unsaved-presence";

describe("what an open tab says of its unsaved changes", () => {
  let doc: Y.Doc;
  let awareness: Awareness;
  let root: Root;
  let clean = true;
  const said = () => awareness.getLocalState()?.holdsUnsaved;

  function Tab() {
    useUnsavedPresence(awareness, doc, () => clean);
    return null;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    clean = true;
    doc = new Y.Doc();
    awareness = new Awareness(doc);
    root = createRoot(document.createElement("div"));
    act(() => root.render(createElement(Tab)));
  });

  afterEach(() => {
    act(() => root.unmount());
    awareness.destroy();
    doc.destroy();
    vi.useRealTimers();
  });

  it("says none while nobody typed in it, whatever other tabs change", () => {
    expect(said()).toBe(false);
    const other = new Y.Doc();
    other.getText("body").insert(0, "Theirs");
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(other), "remote");
    other.destroy();
    expect(said()).toBe(false);
  });

  it("says so in the step that makes an edit, and none only once that is saved", () => {
    const sent: unknown[] = [];
    doc.on("update", () => sent.push(said()));
    doc.getText("body").insert(0, "Mine");
    expect(sent).toEqual([true]);
    clean = false;
    vi.advanceTimersByTime(20_000);
    expect(said()).toBe(true);
    clean = true;
    vi.advanceTimersByTime(4_000);
    expect(said()).toBe(false);
  });

  it("doesn't take an edit for saved before the editor had time to notice it", () => {
    vi.advanceTimersByTime(1_900);
    doc.getText("body").insert(0, "Mine");
    vi.advanceTimersByTime(1_000);
    expect(said()).toBe(true);
  });
});
