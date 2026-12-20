// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, beforeEach, expect, it, vi } from "vitest";

import { ShellSettledProvider } from "../../shell-ready";
import { AppPlayer } from "./home-media";

vi.mock(import("./home-film-selection"), async (original) => ({
  ...(await original()),
  selectHomeFilmOpeners: () => ({ change: 1, mod: 0 }),
}));

// Hold the incoming film at its loading frame until the visitor switches back.
vi.mock("./films/film-stage", () => ({
  default: ({ name, playing }: { name: string; playing: boolean }) => (
    <output>
      {name} {playing ? "playing" : "paused"}
    </output>
  ),
}));

function motionPreference(reduce: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduce,
    addEventListener() {},
    removeEventListener() {},
  }));
}

let visibility: (visible: boolean) => void;
beforeEach(() => {
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal(
    "IntersectionObserver",
    class extends Observer {
      constructor(report: (entries: { isIntersecting: boolean }[]) => void) {
        super();
        visibility = (isIntersecting) =>
          act(() => report([{ isIntersecting }]));
      }
    },
  );
  motionPreference(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function player(settled: boolean) {
  return (
    <MemoryRouter>
      <ShellSettledProvider value={settled}>
        <AppPlayer
          kind="change"
          label={(app) => app.name}
          intro={null}
          more={{ href: "/apps", label: "Browse" }}
        />
      </ShellSettledProvider>
    </MemoryRouter>
  );
}

it("waits for visibility and keeps one film when switching back mid-load", async () => {
  const { rerender } = render(player(false));
  const [first, second] = screen.getAllByRole("tab");
  assert.isDefined(first);
  assert.isDefined(second);
  rerender(player(true));
  expect(screen.getByRole("tab", { selected: true })).toBe(second);
  await act(() => vi.dynamicImportSettled());
  expect(screen.queryByRole("status", { hidden: true })).toBeNull();
  visibility(true);
  const opener = await screen.findByText(/playing/);
  expect(screen.getAllByRole("status", { hidden: true })).toEqual([opener]);
  fireEvent.click(first);
  expect(screen.getAllByRole("status", { hidden: true })).toHaveLength(2);
  fireEvent.click(second);
  expect(screen.getAllByRole("status", { hidden: true })).toEqual([opener]);
  visibility(false);
  expect(opener.textContent).toMatch(/paused/);
});

it.each([
  ["click", "playing"],
  ["Home", "paused"],
])(
  "locks an early %s on the selected poster with reduced motion",
  async (input, playback) => {
    motionPreference(true);
    const { rerender } = render(player(false));
    const first = screen.getByRole("tab", { selected: true });
    if (input === "click") fireEvent.click(first);
    else fireEvent.keyDown(first, { key: input });
    rerender(player(true));
    expect(screen.getByRole("tab", { selected: true })).toBe(first);
    const film = await screen.findByText(/paused/);
    visibility(true);
    expect(film.textContent).toMatch(playback);
  },
);
