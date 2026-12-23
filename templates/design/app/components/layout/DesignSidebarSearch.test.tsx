// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignSidebarSearch } from "./DesignSidebarSearch";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  query: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: { time?: string }) =>
    values?.time ? `${key} ${values.time}` : key,
  useLocale: () => ({ locale: "en-US" }),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (...args: unknown[]) => mocks.query(...args),
}));
vi.mock("react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/components/design/DesignThumbnail", () => ({
  DesignThumbnail: () => null,
}));

const DESIGNS = [
  { id: "one", title: "Launch page", updatedAt: "2026-12-04T10:00:00Z" },
  { id: "two", title: "Pricing", updatedAt: "2026-12-04T09:00:00Z" },
];

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.query.mockReset();
  mocks.query.mockImplementation(
    (_name: string, params: { search?: string }) => ({
      isLoading: false,
      data: {
        designs: DESIGNS.filter((design) =>
          design.title
            .toLowerCase()
            .includes((params.search ?? "").toLowerCase()),
        ),
      },
    }),
  );
});
let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

function mount() {
  act(() => root.render(<DesignSidebarSearch />));
}

function press(key: string, target: Element = field()) {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

function options() {
  return document.querySelectorAll('[role="option"]');
}

function field(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('[role="combobox"]');
  if (!input) throw new Error("search field is not mounted");
  return input;
}

function focusField() {
  act(() => field().focus());
}

function type(text: string) {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.call(field(), text);
  field().dispatchEvent(
    new InputEvent("input", { bubbles: true, inputType: "insertText" }),
  );
}

describe("DesignSidebarSearch", () => {
  it("lists recent designs when the field takes focus", async () => {
    mount();
    focusField();
    expect(document.body.textContent).toContain("navigation.searchRecents");
    expect(options()).toHaveLength(2);
  });

  it("searches by title after the debounce and opens the active row with Enter", () => {
    vi.useFakeTimers();
    try {
      mount();
      focusField();
      act(() => type("pri"));
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(mocks.query).toHaveBeenLastCalledWith(
        "list-designs",
        expect.objectContaining({ search: "pri", pageSize: 8 }),
        expect.anything(),
      );
      press("Enter");
      expect(mocks.navigate).toHaveBeenCalledWith("/design/two");
    } finally {
      vi.useRealTimers();
    }
  });

  it("moves the active row with the arrow keys", () => {
    mount();
    focusField();
    press("ArrowDown");
    press("ArrowDown");
    press("Enter");
    expect(mocks.navigate).toHaveBeenCalledWith("/design/two");
  });

  it("closes on Escape and focuses from the slash key outside a text field", () => {
    mount();
    focusField();
    expect(field().getAttribute("aria-expanded")).toBe("true");
    press("Escape");
    expect(field().getAttribute("aria-expanded")).toBe("false");
    act(() => field().blur());
    press("/", document.body);
    expect(document.activeElement).toBe(field());
  });
});
