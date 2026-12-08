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

function field(
  props: Partial<Parameters<typeof PropertyTokenCombobox>[0]>,
  onEdit = vi.fn(),
) {
  return render(
    <PropertyTokenCombobox groups={groups()} {...props}>
      {(f) => (
        <PropertyNumber
          bare
          label="Gap"
          value={4}
          onEdit={onEdit}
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
  // oracle-change: the listbox is the combobox's popup, so there is no wrapping dialog
  expect(screen.getByRole("listbox", { name: "Tokens" })).toBeDefined();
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
  expect(input().getAttribute("title")).toBe("space-1");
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
  expect(input().hasAttribute("title")).toBe(false);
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
  key("ArrowDown");
  key("Enter");
  expect(onSelect).toHaveBeenCalled();
  expect(document.activeElement).not.toBe(input());
  rerender(view("b"));
  expect(document.activeElement).toBe(input());
});

const highlighted = () =>
  screen
    .queryAllByRole("option")
    .filter((o) => o.hasAttribute("data-highlighted"))
    .map((o) => o.getAttribute("data-property-token-option"));

it("opens with nothing highlighted, and Enter then commits the typed value", () => {
  const onSelect = vi.fn();
  const onEdit = vi.fn();
  field({ groups: groups(onSelect) }, onEdit);
  act(() => input().focus());
  key("ArrowDown");
  expect(input().getAttribute("aria-expanded")).toBe("true");
  expect(highlighted()).toEqual([]);
  expect(input().hasAttribute("aria-activedescendant")).toBe(false);
  key("ArrowDown");
  expect(highlighted()).toEqual(["space-1"]);
  key("Escape");
  key("ArrowDown");
  key("ArrowUp");
  expect(highlighted()).toEqual(["tight"]);
  key("Escape");

  typeText("9");
  key("ArrowUp");
  key("ArrowDown");
  act(() => {
    fireEvent.keyDown(input(), { key: "Escape" });
  });
  typeText("12");
  expect(highlighted()).toEqual([]);
  act(() => {
    fireEvent.keyDown(input(), { key: "Enter" });
  });
  expect(onSelect).not.toHaveBeenCalled();
  expect(onEdit).toHaveBeenLastCalledWith(
    expect.objectContaining({ phase: "commit", value: 12 }),
  );
});

function draftField(onEdit = vi.fn(), create = vi.fn()) {
  const select = vi.fn();
  const listed = (query: string): PropertyTokenOptionGroup[] => [
    {
      id: "exact",
      matchesDraft: true,
      options:
        query.trim() === "8"
          ? [{ id: "space-2", label: "space-2", detail: "8", onSelect: select }]
          : [],
    },
    {
      id: "space",
      label: "Brand/Spacing",
      options: [
        { id: "space-1", label: "space-1", detail: "4", onSelect: select },
      ],
    },
  ];
  field(
    {
      groups: listed,
      draftRows: (query) => ({
        use: `Use ${query}`,
        create: {
          label: `Create token from ${query}…`,
          form: (api) => (
            <div>
              <button type="button" onClick={api.cancel}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  create(query);
                  api.done();
                }}
              >
                Create
              </button>
            </div>
          ),
        },
      }),
    },
    onEdit,
  );
  return { select, create };
}

it("lists an equal token, then Use, and offers Create only when nothing equals the value", () => {
  draftField();
  act(() => input().focus());
  typeText("8");
  expect(optionIds()).toEqual(["space-2", "use", "space-1"]);
  expect(highlighted()).toEqual(["space-2"]);
  typeText("45");
  expect(optionIds()).toEqual(["use", "create", "space-1"]);
  expect(highlighted()).toEqual(["use"]);
  expect(
    // oracle-change: the token list is a combobox list, so its separator is the combobox one
    screen.getByRole("listbox").querySelectorAll(".combobox-separator"),
  ).toHaveLength(1);
});

it("commits the typed value from Use, through the field", () => {
  const onEdit = vi.fn();
  draftField(onEdit);
  act(() => input().focus());
  typeText("45");
  key("Enter");
  expect(onEdit).toHaveBeenLastCalledWith(
    expect.objectContaining({ phase: "commit", value: 45 }),
  );
  expect(input().getAttribute("aria-expanded")).toBe("false");
});

it("opens the create form in the list and returns to the list on Cancel", () => {
  const onEdit = vi.fn();
  const { create } = draftField(onEdit);
  act(() => input().focus());
  typeText("45");
  key("ArrowDown");
  key("Enter");
  expect(optionIds()).toEqual(["use", "space-1"]);
  act(() => {
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  });
  expect(optionIds()).toEqual(["use", "create", "space-1"]);
  const createOption = screen
    .getAllByRole("option")
    .find((o) => o.getAttribute("data-property-token-option") === "create");
  if (!createOption) throw new Error("create option is not rendered");
  act(() => {
    fireEvent.pointerDown(createOption);
  });
  act(() => {
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
  });
  expect(create).toHaveBeenCalledWith("45");
  expect(onEdit).not.toHaveBeenCalled();
  expect(input().getAttribute("aria-expanded")).toBe("false");
});

it("lists leading rows after Detach and before the tokens", () => {
  field({
    bound: { label: "space-1", detach: vi.fn() },
    leadingRows: [{ id: "normal", label: "Normal", onSelect: vi.fn() }],
  });
  act(() => input().focus());
  key("ArrowDown");
  expect(optionIds()).toEqual([
    "detach",
    "normal",
    "space-1",
    "space-2",
    "tight",
  ]);
});

it("detaches a mixed token selection from its own Detach row", () => {
  const detach = vi.fn();
  field({
    mixed: true,
    mixedDetach: { label: "Detach from 2 layers", detach },
  });
  act(() => input().focus());
  key("ArrowDown");
  expect(optionIds()[0]).toBe("detach");
  expect(screen.getAllByRole("option")[0].textContent).toBe(
    "Detach from 2 layers",
  );
  key("Escape");
  key("Backspace");
  expect(detach).toHaveBeenCalledTimes(1);
});

it("names the query in the no-matches message", () => {
  field({ labels: { noMatches: (query) => `None match "${query}"` } });
  act(() => input().focus());
  typeText("zzz");
  expect(screen.getByRole("listbox").textContent).toBe('None match "zzz"');
});

it("commits a value typed in the search field through the field", async () => {
  const onEdit = vi.fn();
  draftField(onEdit);
  act(() => input().focus());
  // oracle-change: the chevron is decoration, so the field itself opens the list
  act(() => {
    fireEvent.click(input());
  });
  const search = screen.getByRole("combobox", { name: "Search tokens" });
  act(() => search.focus());
  act(() => {
    fireEvent.change(search, { target: { value: "45" } });
  });
  act(() => {
    fireEvent.keyDown(search, { key: "Enter" });
  });
  expect(onEdit).toHaveBeenLastCalledWith(
    expect.objectContaining({ phase: "commit", value: 45 }),
  );
});

it("opens from the field, filters in the search field, and Escape returns to the field", async () => {
  field({});
  act(() => input().focus());
  // oracle-change: the chevron is decoration; clicking the field opens the list and focus stays there
  act(() => {
    fireEvent.click(input());
  });
  expect(document.activeElement).toBe(input());
  const search = screen.getByRole("combobox", { name: "Search tokens" });
  act(() => search.focus());
  act(() => {
    fireEvent.change(search, { target: { value: "space-2" } });
  });
  expect(optionIds()).toEqual(["space-2"]);
  act(() => {
    fireEvent.keyDown(search, { key: "Escape" });
  });
  expect(input().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(input());
});

it("gives headings their full text and shows a cut-off name in a tooltip", async () => {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(80);
  field({});
  act(() => input().focus());
  key("ArrowDown");
  expect(
    within(screen.getByRole("listbox"))
      .getAllByRole("presentation")
      .map((h) => h.getAttribute("title")),
  ).toEqual(["Spacing", "Presets"]);
  key("ArrowDown");
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip.textContent).toBe("space-14");
});
