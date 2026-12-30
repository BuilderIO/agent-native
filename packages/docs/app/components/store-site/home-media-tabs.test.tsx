// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";

import { AppPlayer } from "./home-media";

vi.mock("./films/film-stage", () => ({ default: () => null }));

beforeEach(() => {
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPlayer(kind: "change" | "mod") {
  render(
    <MemoryRouter>
      <AppPlayer
        kind={kind}
        label={(app) => app.name}
        intro={null}
        more={{ href: "/apps", label: "Browse" }}
      />
    </MemoryRouter>,
  );
}

it.each(["change", "mod"] as const)(
  "reaches every original %s demo by keyboard among the added tabs",
  (kind) => {
    renderPlayer(kind);
    const all = screen.getAllByRole("tab");
    const opener = screen.getByRole("tab", { selected: true });
    opener.focus();
    // oracle-change: the seed decides which film is open, so start from that tab.
    const start = all.indexOf(opener);
    const tabs = [...all.slice(start), ...all.slice(0, start)];
    const reached = new Set<string>();
    for (const tab of tabs) {
      expect(document.activeElement).toBe(tab);
      expect(tab.getAttribute("aria-selected")).toBe("true");
      reached.add(tab.textContent);
      fireEvent.keyDown(tab, { key: "ArrowRight" });
    }
    expect(document.activeElement).toBe(tabs[0]);
    // oracle-change: Both Zen demos relied on withdrawn browser modifications.
    expect(reached.has("Zen Browser")).toBe(false);
    expect([...reached]).toEqual(
      expect.arrayContaining([
        "T3 Code",
        "Excalidraw",
        "FigCraft",
        "Readest",
        "StackEdit",

        "PhotoCraft",
        "ComfyUI",
      ]),
    );
  },
);

it("moves focus and selection to either end and follows visual arrow direction", () => {
  renderPlayer("change");
  const tabs = screen.getAllByRole("tab");
  const last = tabs.length - 1;
  screen.getByRole("tab", { selected: true }).focus();
  function press(key: string, index: number) {
    fireEvent.keyDown(screen.getByRole("tab", { selected: true }), { key });
    expect(document.activeElement).toBe(tabs[index]);
    expect(screen.getByRole("tab", { selected: true })).toBe(tabs[index]);
  }
  press("End", last);
  press("Home", 0);
  for (const tab of tabs) tab.style.direction = "rtl";
  press("ArrowLeft", 1);
  press("ArrowRight", 0);
});

it("pages the strip without changing the film and reveals the focused offscreen tab", () => {
  renderPlayer("mod");
  const row = screen.getByRole("tablist").parentElement;
  if (!row) throw new Error("Missing tab strip scroll container");
  const [selected] = screen.getAllByRole("tab");
  assert.isDefined(selected);
  fireEvent.click(selected);
  const scrollBy = vi.fn();
  Object.defineProperties(row, {
    clientWidth: { value: 360 },
    scrollWidth: { value: 1080 },
    scrollBy: { value: scrollBy },
  });
  row.getBoundingClientRect = () => new DOMRect(0, 0, 360, 100);
  fireEvent.scroll(row);
  const [back, forward] = screen.getAllByRole("button");
  assert.isDefined(back);
  assert.isDefined(forward);
  expect(back.hasAttribute("disabled")).toBe(true);
  selected.focus();
  fireEvent.click(forward);
  expect(scrollBy).toHaveBeenCalledWith({ left: 360, behavior: "instant" });
  row.scrollLeft = 360;
  selected.getBoundingClientRect = () => new DOMRect(-360, 0, 120, 100);
  fireEvent.scroll(row);
  expect(back.hasAttribute("disabled")).toBe(false);
  expect(screen.getByRole("tab", { selected: true })).toBe(selected);
  fireEvent.keyDown(selected, { key: "Home" });
  expect(scrollBy).toHaveBeenLastCalledWith({
    left: -360,
    behavior: "instant",
  });
});
