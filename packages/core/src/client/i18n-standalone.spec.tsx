// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { useT } from "./i18n.js";

it("translates first-paint chrome rendered before any i18n provider without a react-i18next warning", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  function Probe() {
    return <span>{useT()("greeting", { defaultValue: "Hi" })}</span>;
  }
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () => root.render(<Probe />));
  expect(container.textContent).toBe("Hi");
  expect(String(warn.mock.calls)).not.toContain("i18next instance");
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
