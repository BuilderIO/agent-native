// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

import { useStarterMod } from "./use-starter-mod.js";

function Commands() {
  const copy = useStarterMod("clips-copy-chapters");
  const loop = useStarterMod("clips-loop-selection");
  return (
    <>
      {copy && "Copy"}
      {loop && "Loop"}
    </>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps desktop commands out of server HTML even when the guest already has settings", () => {
  vi.stubGlobal("__agentNativeStarterMods", ["clips-copy-chapters"]);
  function CopyStatus() {
    return <button aria-pressed={useStarterMod("clips-copy-chapters")} />;
  }
  expect(renderToStaticMarkup(<CopyStatus />)).toContain(
    'aria-pressed="false"',
  );
});

it("tracks full guest replacements independently and unsubscribes each command on unmount", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const event = "agent-native:starter-mods";
  const add = vi.spyOn(window, "addEventListener");
  const remove = vi.spyOn(window, "removeEventListener");
  const container = document.createElement("div");
  const root = createRoot(container);
  function replace(value: unknown) {
    act(() => {
      vi.stubGlobal("__agentNativeStarterMods", value);
      window.dispatchEvent(new Event(event));
    });
    return container.textContent;
  }
  try {
    vi.stubGlobal("__agentNativeStarterMods", ["clips-loop-selection"]);
    act(() => root.render(<Commands />));
    expect(container.textContent).toBe("Loop");
    expect(replace(["clips-copy-chapters", "clips-loop-selection"])).toBe(
      "CopyLoop",
    );
    expect(replace(["clips-copy-chapters"])).toBe("Copy");
    expect(replace([])).toBe("");
    expect(replace("clips-loop-selection")).toBe("");
    expect(replace(undefined)).toBe("");
  } finally {
    act(() => root.unmount());
  }
  const subscriptions = add.mock.calls.filter(([name]) => name === event);
  expect(subscriptions).toHaveLength(2);
  for (const [, listener] of subscriptions) {
    expect(remove).toHaveBeenCalledWith(event, listener);
  }
});
