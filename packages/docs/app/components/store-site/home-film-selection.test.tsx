// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, assert, expect, it } from "vitest";

import { ShellSettledProvider } from "../../shell-ready";
import {
  selectHomeFilmOpeners,
  useHomeFilmSelection,
} from "./home-film-selection";
import { playerAppsFor } from "./home-media";
import { apps } from "./store-content";

afterEach(cleanup);

it("can open every tab in both intact collections without repeating an app", () => {
  const change = Object.freeze([...playerAppsFor("change")]);
  const mod = Object.freeze([...playerAppsFor("mod")]);
  const first = new Set<string>();
  const second = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const pick = selectHomeFilmOpeners(
      { change, mod },
      i / 500,
      ((i * 37) % 500) / 500,
    );
    const a = change[pick.change];
    const b = mod[pick.mod];
    assert.isDefined(a);
    assert.isDefined(b);
    expect(a.id).not.toBe(b.id);
    first.add(a.id);
    second.add(b.id);
  }
  expect(first).toEqual(new Set(change.map((app) => app.id)));
  expect(second).toEqual(new Set(mod.map((app) => app.id)));
});

it("favors Zen, creative and developer tools and pairs different categories", () => {
  const pool = apps.filter(({ id }) =>
    ["zen", "photocraft", "figcraft", "t3", "readest"].includes(id),
  );
  const category = (index: number) => {
    const app = pool[index];
    assert.isDefined(app);
    return app.id.replace(/^(photo|fig)craft$/, "creative");
  };
  const counts: Record<string, number> = {};
  for (let i = 0; i < 100; i++) {
    const pick = selectHomeFilmOpeners(
      { change: pool, mod: pool },
      i / 100,
      i / 100,
    );
    const group = category(pick.change);
    expect(group).not.toBe(category(pick.mod));
    counts[group] = (counts[group] ?? 0) + 1;
  }
  assert.isDefined(counts.readest);
  for (const group of ["zen", "creative", "t3"]) {
    expect(counts[group]).toBeGreaterThan(counts.readest);
  }
});

it("reserves a lone mod unless both sections only have that app", () => {
  const [first, second] = playerAppsFor("change");
  assert.isDefined(first);
  assert.isDefined(second);
  expect(
    selectHomeFilmOpeners({ change: [first, second], mod: [first] }, 0, 0),
  ).toEqual({ change: 1, mod: 0 });
  expect(
    selectHomeFilmOpeners({ change: [first], mod: [first] }, 0, 0),
  ).toEqual({ change: 0, mod: 0 });
});

function Player({ inView, opener }: { inView: boolean; opener: number }) {
  const { index, select, started } = useHomeFilmSelection(opener, inView);
  return (
    <button onClick={() => select(0)}>
      {index}:{String(started)}
    </button>
  );
}

function view(settled: boolean, inView = false, opener = 3) {
  return (
    <ShellSettledProvider value={settled}>
      <Player inView={inView} opener={opener} />
    </ShellSettledProvider>
  );
}

it("hydrates on the curated poster and keeps the opener once playback starts", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToString(view(false));
  expect(container.textContent).toBe("0:false");
  const { rerender } = render(view(false), { container, hydrate: true });
  expect(container.textContent).toBe("0:false");
  rerender(view(true));
  expect(container.textContent).toBe("3:false");
  rerender(view(true, true));
  expect(container.textContent).toBe("3:true");
  rerender(view(true, false, 1));
  expect(container.textContent).toBe("3:true");
});

it.each(["manual", "visible"])(
  "preserves an early %s selection of tab zero",
  (mode) => {
    const { rerender } = render(view(false, mode === "visible"));
    if (mode === "manual") fireEvent.click(screen.getByRole("button"));
    rerender(view(true));
    expect(screen.getByRole("button").textContent).toBe("0:true");
  },
);
