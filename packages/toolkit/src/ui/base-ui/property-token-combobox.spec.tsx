// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { PropertyNumber } from "./layout-properties.js";
import {
  PropertyTokenCombobox,
  type PropertyTokenOptionGroup,
} from "./property-token-combobox.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function groups(onSelect = vi.fn()): PropertyTokenOptionGroup[] {
  return [
    {
      id: "space",
      label: "Spacing",
      options: [
        { id: "space-1", label: "space-1", detail: "4", onSelect },
        { id: "space-2", label: "space-2", detail: "8", onSelect },
      ],
    },
    {
      id: "presets",
      label: "Presets",
      options: [{ id: "tight", label: "Tight", onSelect }],
    },
  ];
}

function field(props: Partial<Parameters<typeof PropertyTokenCombobox>[0]>) {
  return render(
    <PropertyTokenCombobox groups={groups()} {...props}>
      {(f) => (
        <PropertyNumber
          bare
          label="Gap"
          value={4}
          onEdit={vi.fn()}
          expressions={{}}
          textValue={f.textValue}
          onKeyDown={f.onKeyDown}
          onDraftChange={f.onDraftChange}
          inputProps={f.inputProps}
          apiRef={f.apiRef}
          suffix={f.suffix}
        />
      )}
    </PropertyTokenCombobox>,
  );
}

const input = () => screen.getByRole("combobox", { name: "Gap" });
const key = (name: string) =>
  act(() => {
    fireEvent.keyDown(input(), { key: name });
  });
const typeText = (text: string) =>
  act(() => {
    fireEvent.change(input(), { target: { value: text } });
  });
const optionIds = () =>
  screen
    .queryAllByRole("option")
    .map((o) => o.getAttribute("data-property-token-option"));

it("opens on ArrowDown with headed groups and names the open list", () => {
  field({});
  expect(input().getAttribute("aria-expanded")).toBe("false");
  expect(input().hasAttribute("aria-controls")).toBe(false);
  act(() => input().focus());
  key("ArrowDown");
  expect(input().getAttribute("aria-expanded")).toBe("true");
  expect(optionIds()).toEqual(["space-1", "space-2", "tight"]);
  expect(
    within(screen.getByRole("listbox"))
      .getAllByRole("presentation")
      .map((h) => h.textContent),
  ).toEqual(["Spacing", "Presets"]);
  expect(
    document.getElementById(input().getAttribute("aria-controls") ?? "")?.role,
  ).toBe("listbox");
});

it("filters by the typed text and picks the highlighted row on Enter", () => {
  const onSelect = vi.fn();
  field({ groups: groups(onSelect) });
  act(() => input().focus());
  typeText("tig");
  expect(optionIds()).toEqual(["tight"]);
  key("Enter");
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("hands a function the typed query and lists what it returns", () => {
  const listed = vi.fn(() => groups().slice(1));
  field({ groups: listed });
  act(() => input().focus());
  typeText("x");
  expect(listed).toHaveBeenLastCalledWith("x");
  expect(optionIds()).toEqual(["tight"]);
});

it("moves with ArrowUp and ArrowDown, wrapping, and closes on Escape", () => {
  const scrolled: string[] = [];
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value(this: HTMLElement) {
      scrolled.push(this.getAttribute("data-property-token-option") ?? "");
    },
  });
  field({});
  act(() => input().focus());
  key("ArrowDown");
  key("ArrowUp");
  expect(scrolled.at(-1)).toBe("tight");
  key("ArrowDown");
  expect(scrolled.at(-1)).toBe("space-1");
  key("Escape");
  expect(input().getAttribute("aria-expanded")).toBe("false");
});

it("names a load, a failure and an empty list instead of showing nothing", () => {
  const { rerender } = field({ groups: [], status: "loading" });
  act(() => input().focus());
  typeText("a");
  expect(screen.getByRole("dialog", { name: "Tokens" })).toBeDefined();
  expect(screen.getByRole("listbox").textContent).toBe("Loading");
  expect(
    screen
      .getByRole("option", { name: "Loading" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  rerender(
    <PropertyTokenCombobox groups={[]} status="error">
      {(f) => (
        <PropertyNumber
          bare
          label="Gap"
          value={4}
          onEdit={vi.fn()}
          expressions={{}}
          onKeyDown={f.onKeyDown}
          onDraftChange={f.onDraftChange}
          inputProps={f.inputProps}
          apiRef={f.apiRef}
        />
      )}
    </PropertyTokenCombobox>,
  );
  expect(screen.getByRole("listbox").textContent).toBe("Could not load tokens");
});

it("says no tokens match a query and says none exist otherwise", () => {
  field({});
  act(() => input().focus());
  typeText("zzz");
  expect(screen.getByRole("listbox").textContent).toBe("No matches");
});

it("shows the bound label with Detach first, and detaches on Backspace", () => {
  const detach = vi.fn();
  field({
    bound: { label: "space-1", detach },
    groups: [
      {
        id: "space",
        options: [
          {
            id: "space-1",
            label: "space-1",
            selected: true,
            onSelect: vi.fn(),
          },
        ],
      },
    ],
  });
  expect((input() as HTMLInputElement).value).toBe("space-1");
  act(() => input().focus());
  key("ArrowDown");
  expect(optionIds()).toEqual(["detach", "space-1"]);
  expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe(
    "true",
  );
  key("Escape");
  key("Backspace");
  expect(detach).toHaveBeenCalledTimes(1);
});

it("marks the field data-bound only while a token is bound", () => {
  const bound = () =>
    input().closest(".property-token-combobox")?.hasAttribute("data-bound");
  const view = field({ bound: { label: "space-1", detach: vi.fn() } });
  expect(bound()).toBe(true);
  view.unmount();
  const unbound = field({});
  expect(bound()).toBe(false);
  unbound.unmount();
  field({ bound: { label: "space-1", detach: vi.fn() }, mixed: true });
  expect(bound()).toBe(false);
});

it("never detaches or lists Detach when the selection is mixed", () => {
  const detach = vi.fn();
  field({ bound: { label: "space-1", detach }, mixed: true });
  act(() => input().focus());
  key("Backspace");
  key("ArrowDown");
  expect(detach).not.toHaveBeenCalled();
  expect(optionIds()).not.toContain("detach");
});

it("keeps ArrowDown for the number when there is nothing to list", () => {
  field({ groups: [] });
  act(() => input().focus());
  key("ArrowDown");
  expect(input().getAttribute("aria-expanded")).toBe("false");
});

it("returns focus to the field once the host applies a pick", () => {
  const onSelect = vi.fn();
  const view = (refocusKey: string) => (
    <PropertyTokenCombobox groups={groups(onSelect)} refocusKey={refocusKey}>
      {(f) => (
        <PropertyNumber
          bare
          label="Gap"
          value={4}
          onEdit={vi.fn()}
          expressions={{}}
          onKeyDown={f.onKeyDown}
          onDraftChange={f.onDraftChange}
          inputProps={f.inputProps}
          apiRef={f.apiRef}
        />
      )}
    </PropertyTokenCombobox>
  );
  const { rerender } = render(view("a"));
  act(() => input().focus());
  key("ArrowDown");
  key("Enter");
  expect(onSelect).toHaveBeenCalled();
  expect(document.activeElement).not.toBe(input());
  rerender(view("b"));
  expect(document.activeElement).toBe(input());
});
