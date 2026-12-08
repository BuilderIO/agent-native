// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, values?: Record<string, string>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key,
}));

const TOKEN_QUERY = vi.hoisted(() => ({
  isError: false,
  data: {
    tokens: [
      { name: "Space 1", cssVar: "--space-1", value: "4px", type: "spacing" },
      {
        name: "Space 14",
        cssVar: "--space-14",
        value: "56px",
        type: "spacing",
      },
      {
        name: "Space Page",
        cssVar: "--space-page",
        value: "var(--space-14)",
        type: "spacing",
      },
      {
        name: "Container Sm",
        cssVar: "--container-sm",
        value: "640px",
        type: "container",
      },
      {
        name: "Font Size Base",
        cssVar: "--font-size-base",
        value: "16px",
        type: "font-size",
      },
      {
        name: "Font Size 4xl",
        cssVar: "--font-size-4xl",
        value: "36px",
        type: "font-size",
        source: "starter-tokens.dtcg.json",
      },
      {
        name: "Font Size Sm",
        cssVar: "--font-size-sm",
        value: "14px",
        type: "font-size",
        source: "starter-tokens.dtcg.json",
      },
    ],
  },
}));

const MUTATIONS = vi.hoisted(() => ({
  apply: vi.fn(async () => ({ resolvedCssVars: {} })),
  remove: vi.fn(async () => ({ deleted: true })),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => TOKEN_QUERY,
  useActionMutation: (name: string) => ({
    mutateAsync:
      name === "delete-design-token" ? MUTATIONS.remove : MUTATIONS.apply,
  }),
}));

import {
  toast,
  type ToastOptions,
} from "@agent-native/toolkit/ui/base-ui/toast";

import { DesignColorTokensProvider } from "../edit-panel/design-color-tokens";
import {
  InspectorEditProvider,
  type InspectorEditContextValue,
} from "../edit-panel/inspector-edit-context";
import type { ElementInfo } from "../types";
import { TokenScrubInput, type TokenFieldBinding } from "./TokenScrubInput";

// oracle-change(templates/design/app/components/design/inspector/ScrubInput.gesture.test.ts): the scrub field is now a Base UI number field that owns pending-commit handling and gestures

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function render(authored: string | undefined, value = 116) {
  const onChange = vi.fn();
  const binding: TokenFieldBinding = {
    accepts: ["container", "spacing"],
    authored,
    onBind: vi.fn(),
    onDetach: vi.fn(),
  };
  act(() =>
    root.render(
      <DesignColorTokensProvider designId="design-1">
        <TokenScrubInput
          label="W"
          ariaLabel="Width"
          value={value}
          onChange={onChange}
          unit="px"
          tokenBinding={binding}
        />
      </DesignColorTokensProvider>,
    ),
  );
  const input = container.querySelector<HTMLInputElement>(
    'input[aria-label="Width"]',
  );
  if (!input) throw new Error("missing field");
  return { input, onChange, binding };
}

function key(
  input: HTMLInputElement,
  name: string,
  init: KeyboardEventInit = {},
) {
  act(() => {
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: name, bubbles: true, ...init }),
    );
  });
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function options() {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[role="option"]'),
  ).map((option) => option.getAttribute("data-property-token-option"));
}

function headings() {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="listbox"] [role="presentation"]',
    ),
  ).map((heading) => heading.textContent);
}

describe("TokenScrubInput", () => {
  it("lets ↓ and ↑ nudge the number when no token matches the field", () => {
    const onChange = vi.fn();
    act(() =>
      root.render(
        <DesignColorTokensProvider designId="design-1">
          <TokenScrubInput
            label="O"
            ariaLabel="Opacity"
            value={80}
            onChange={onChange}
            unit="%"
            tokenBinding={{
              accepts: ["opacity"],
              authored: undefined,
              onBind: vi.fn(),
              onDetach: vi.fn(),
            }}
          />
        </DesignColorTokensProvider>,
      ),
    );
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="Opacity"]',
    );
    if (!input) throw new Error("missing field");
    act(() => input.focus());
    key(input, "ArrowDown");
    expect(onChange).toHaveBeenLastCalledWith(79, expect.anything());
    key(input, "ArrowDown");
    expect(onChange).toHaveBeenLastCalledWith(78, expect.anything());
    key(input, "ArrowUp");
    expect(onChange).toHaveBeenLastCalledWith(79, expect.anything());
  });

  it("opens on ↓ with the accepted tokens grouped, aliases before scales", () => {
    const { input } = render(undefined);
    act(() => input.focus());
    key(input, "ArrowDown");

    // oracle-change: the chevron is decoration; the field is the combobox that reports it is open
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(options()).toEqual([
      "container-sm",
      "space-page",
      "space-1",
      "space-14",
    ]);
    expect(headings()).toEqual([
      "designEditor.tokens.field.heading:designEditor.tokens.library.thisFile,designEditor.tokens.field.primitives:designEditor.tokens.types.container",
      "designEditor.tokens.field.heading:designEditor.tokens.library.thisFile,designEditor.tokens.types.spacing",
      "designEditor.tokens.field.heading:designEditor.tokens.library.thisFile,designEditor.tokens.field.primitives:designEditor.tokens.types.spacing",
    ]);
  });

  it("filters by a typed name and binds the highlighted token on Enter", () => {
    const { input, binding, onChange } = render(undefined);
    act(() => input.focus());
    type(input, "page");

    expect(options()).toEqual(["space-page"]);
    key(input, "Enter");

    expect(binding.onBind).toHaveBeenCalledWith("--space-page", "56px");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows a bound field's exact token name with Detach first", () => {
    const { input, binding } = render("var(--space-page)", 56);
    expect(input.value).toBe("space-page");

    act(() => input.focus());
    key(input, "ArrowDown", { altKey: true });
    expect(options()[0]).toBe("detach");
    expect(
      document
        .querySelector('[data-property-token-option="space-page"]')
        ?.getAttribute("aria-selected"),
    ).toBe("true");

    key(input, "Escape");
    act(() => input.focus());
    key(input, "Backspace");
    expect(binding.onDetach).toHaveBeenCalledWith("56px");
  });

  it("marks only a bound field as bound, for the brand-ink name", () => {
    const bound = render("var(--space-page)", 56).input;
    expect(
      bound.closest(".property-token-combobox")?.hasAttribute("data-bound"),
    ).toBe(true);

    const plain = render("56px", 56).input;
    expect(
      plain.closest(".property-token-combobox")?.hasAttribute("data-bound"),
    ).toBe(false);
  });

  it("commits a typed number as a custom value", () => {
    const { input, binding, onChange } = render("var(--space-page)", 56);
    act(() => input.focus());
    type(input, "72");
    key(input, "Enter");

    expect(onChange).toHaveBeenCalledWith(
      72,
      expect.objectContaining({ phase: "commit" }),
    );
    expect(binding.onBind).not.toHaveBeenCalled();
  });

  it("commits a number typed after ↓ opened the list", async () => {
    const { input, binding, onChange } = render(undefined);
    act(() => input.focus());
    key(input, "ArrowDown");
    type(input, "30");
    key(input, "Enter");

    await vi.waitFor(() => expect(options()).toEqual([]));
    expect(onChange).toHaveBeenCalledWith(
      30,
      expect.objectContaining({ phase: "commit" }),
    );
    expect(binding.onBind).not.toHaveBeenCalled();
  });

  it("says the token list failed to load instead of showing it empty", () => {
    const data = TOKEN_QUERY.data;
    Object.assign(TOKEN_QUERY, { data: undefined, isError: true });
    try {
      const { input } = render(undefined);
      act(() => input.focus());
      key(input, "ArrowDown");

      expect(document.querySelector('[role="listbox"]')?.textContent).toBe(
        "editPanel.colorPicker.tokensFailed",
      );
    } finally {
      Object.assign(TOKEN_QUERY, { data, isError: false });
    }
  });

  it("returns focus to the field once a picked token is applied", () => {
    const { input } = render(undefined);
    act(() => input.focus());
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    key(input, "Enter");
    expect(document.activeElement).not.toBe(input);

    render("var(--container-sm)", 640);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("container-sm");
  });

  it("returns focus to the field after a preset is picked", () => {
    const onSelect = vi.fn();
    const renderWithPreset = (authored: string) =>
      act(() =>
        root.render(
          <DesignColorTokensProvider designId="design-1">
            <TokenScrubInput
              label="Size"
              ariaLabel="Size"
              value={16}
              onChange={vi.fn()}
              unit="px"
              tokenBinding={{
                accepts: ["breakpoint"],
                authored,
                onBind: vi.fn(),
                onDetach: vi.fn(),
                extraGroups: [
                  {
                    key: "scale",
                    items: [{ key: "24", label: "24", onSelect }],
                  },
                ],
              }}
            />
          </DesignColorTokensProvider>,
        ),
      );
    renderWithPreset("16px");
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="Size"]',
    );
    if (!input) throw new Error("missing field");
    act(() => input.focus());
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    key(input, "Enter");
    expect(onSelect).toHaveBeenCalled();

    renderWithPreset("24px");
    expect(document.activeElement).toBe(input);
  });

  it("is a combobox that names its list only while the list is open", () => {
    const { input } = render(undefined);
    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.hasAttribute("aria-controls")).toBe(false);

    act(() => input.focus());
    key(input, "ArrowDown");
    const listId = input.getAttribute("aria-controls");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(
      listId && document.getElementById(listId)?.getAttribute("role"),
    ).toBe("listbox");
  });

  it("scrolls the keyboard-highlighted token into view", () => {
    const scrolled: string[] = [];
    vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(
      function (this: HTMLElement) {
        scrolled.push(this.getAttribute("data-property-token-option") ?? "");
      },
    );
    const { input } = render(undefined);
    act(() => input.focus());
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    key(input, "ArrowDown");

    expect(scrolled[scrolled.length - 1]).toBe("space-1");
    vi.restoreAllMocks();
  });

  it("applies Mixed+2 as a relative change on a mixed selection", () => {
    const onChange = vi.fn();
    act(() =>
      root.render(
        <DesignColorTokensProvider designId="design-1">
          <TokenScrubInput
            label="Size"
            ariaLabel="Size"
            value={16}
            mixed
            onChange={onChange}
            unit="px"
            tokenBinding={{
              accepts: ["font-size"],
              authored: undefined,
              onBind: vi.fn(),
              onDetach: vi.fn(),
            }}
          />
        </DesignColorTokensProvider>,
      ),
    );
    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="Size"]',
    );
    if (!input) throw new Error("missing field");
    act(() => input.focus());
    type(input, "Mixed+2");
    key(input, "Enter");
    act(() => input.blur());

    expect(onChange).toHaveBeenCalledWith(
      18,
      expect.objectContaining({
        relativeExpression: expect.objectContaining({ expression: "Mixed+2" }),
      }),
    );
  });

  it("keeps ↑ nudging the value", () => {
    const { input, onChange } = render(undefined);
    act(() => input.focus());
    key(input, "ArrowUp");
    expect(onChange).toHaveBeenCalledWith(
      117,
      expect.objectContaining({ phase: "commit" }),
    );
  });

  describe("font size", () => {
    function renderSize(
      binding: Partial<TokenFieldBinding> = {},
      inspector: InspectorEditContextValue = { targets: [] },
      mixed = false,
    ) {
      const full: TokenFieldBinding = {
        accepts: ["font-size"],
        authored: "20px",
        onBind: vi.fn(),
        onDetach: vi.fn(),
        ...binding,
      };
      const onChange = vi.fn();
      act(() =>
        root.render(
          <DesignColorTokensProvider designId="design-1">
            <InspectorEditProvider value={inspector}>
              <TokenScrubInput
                label="Size"
                ariaLabel="Size"
                value={20}
                mixed={mixed}
                onChange={onChange}
                unit="px"
                tokenBinding={full}
              />
            </InspectorEditProvider>
          </DesignColorTokensProvider>,
        ),
      );
      const input = container.querySelector<HTMLInputElement>(
        'input[aria-label="Size"]',
      );
      if (!input) throw new Error("missing field");
      return { input, binding: full, onChange };
    }

    function lastToast(spy: {
      mock: { calls: [ToastOptions][] };
    }): ToastOptions | undefined {
      return spy.mock.calls[spy.mock.calls.length - 1]?.[0];
    }

    function layer(id: string, fontSize: string): ElementInfo {
      return {
        tagName: "p",
        selector: `[data-agent-native-node-id="${id}"]`,
        classes: [],
        computedStyles: { fontSize: "16px" },
        inlineStyles: { fontSize },
        boundingRect: { x: 0, y: 0, width: 10, height: 10 },
        sourceLayerIdentity: { screenId: "screen", nodeId: id },
        isFlexChild: false,
        isFlexContainer: false,
      };
    }

    it("lists the token that equals a typed number first, then Use, and no Create", () => {
      const { input } = renderSize();
      act(() => input.focus());
      type(input, "36");
      expect(options()).toEqual(["font-size-4xl", "use"]);
      type(input, "45");
      expect(options()).toEqual(["use", "create"]);
      expect(
        document.querySelector('[data-property-token-option="use"]')
          ?.textContent,
      ).toBe("designEditor.tokens.field.use:45");
    });

    it("heads each group with its library and type", () => {
      const { input } = renderSize();
      act(() => input.focus());
      key(input, "ArrowDown");
      expect(headings()).toEqual([
        "designEditor.tokens.field.heading:designEditor.tokens.library.thisFile,designEditor.tokens.field.primitives:designEditor.tokens.types.fontSize",
        "designEditor.tokens.field.heading:designEditor.tokens.library.starter,designEditor.tokens.field.primitives:designEditor.tokens.types.fontSize",
      ]);
    });

    it("creates a token into the chosen library and binds the field to it", async () => {
      const toastAdd = vi.spyOn(toast, "add").mockReturnValue("token-undo");
      const undo = vi.fn(() => true);
      const { input, binding } = renderSize(
        {},
        {
          targets: [],
          trackUndoableEdit: (edit) => {
            edit();
            return { undo };
          },
        },
      );
      act(() => input.focus());
      type(input, "45");
      key(input, "ArrowDown");
      key(input, "Enter");
      const name = document.querySelector<HTMLInputElement>(
        'input[aria-label="designEditor.tokens.name"]',
      );
      expect(name?.value).toBe("font-size-45");
      expect(name?.selectionStart).toBe("font-size-".length);
      expect(
        document.querySelector(
          '[aria-label="designEditor.tokens.field.library"]',
        )?.textContent,
      ).toBe("designEditor.tokens.library.starter");
      const create = Array.from(document.querySelectorAll("button")).find(
        (button) => button.textContent === "designEditor.tokens.field.create",
      );
      await act(async () => create?.click());

      expect(MUTATIONS.apply).toHaveBeenCalledWith({
        designId: "design-1",
        edits: [
          {
            cssVar: "--font-size-45",
            value: "45px",
            type: "font-size",
            source: "starter-tokens.dtcg.json",
          },
        ],
      });
      expect(binding.onBind).toHaveBeenCalledWith("--font-size-45", "45px");
      const raised = lastToast(toastAdd);
      expect(raised).toMatchObject({
        id: "token-undo",
        title: "designEditor.tokens.field.created:font-size-45",
        description:
          "designEditor.tokens.field.createdIn:designEditor.tokens.library.starter,Size",
      });
      await act(async () =>
        (raised?.actionProps as { onClick: () => void }).onClick(),
      );
      expect(undo).toHaveBeenCalledTimes(1);
      expect(MUTATIONS.remove).toHaveBeenCalledWith({
        designId: "design-1",
        cssVar: "--font-size-45",
        force: true,
      });
      toastAdd.mockRestore();
    });

    it("keeps the create form open and says so when the token can't be saved", async () => {
      MUTATIONS.apply.mockRejectedValueOnce(new Error("offline"));
      const { input, binding } = renderSize();
      act(() => input.focus());
      type(input, "45");
      key(input, "ArrowDown");
      key(input, "Enter");
      const create = Array.from(document.querySelectorAll("button")).find(
        (button) => button.textContent === "designEditor.tokens.field.create",
      );
      await act(async () => create?.click());
      expect(binding.onBind).not.toHaveBeenCalled();
      expect(document.querySelector('[role="alert"]')?.textContent).toBe(
        "designEditor.tokens.addFailed:offline",
      );
    });

    it("refuses a taken name with the Tokens panel's message", async () => {
      const { input, binding } = renderSize();
      act(() => input.focus());
      type(input, "45");
      key(input, "ArrowDown");
      key(input, "Enter");
      const name = document.querySelector<HTMLInputElement>(
        'input[aria-label="designEditor.tokens.name"]',
      );
      if (!name) throw new Error("missing name");
      type(name, "font-size-4xl");
      await act(async () => {
        name.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
      expect(document.querySelector('[role="alert"]')?.textContent).toBe(
        "designEditor.tokens.nameError.taken",
      );
      expect(binding.onBind).not.toHaveBeenCalled();
    });

    it("lists a leading row after Detach and before the tokens", () => {
      const { input } = renderSize({
        authored: "var(--font-size-sm)",
        leadingRows: [{ key: "normal", label: "Normal", onSelect: vi.fn() }],
      });
      act(() => input.focus());
      key(input, "ArrowDown");
      expect(options()).toEqual([
        "detach",
        "normal",
        "font-size-base",
        "font-size-4xl",
        "font-size-sm",
      ]);
    });

    it("raises a Detached toast whose Undo runs the tracked edit", () => {
      const toastAdd = vi.spyOn(toast, "add").mockReturnValue("token-undo");
      const undo = vi.fn(() => true);
      const { input, binding } = renderSize(
        { authored: "var(--font-size-sm)" },
        {
          targets: [],
          trackUndoableEdit: (edit) => {
            edit();
            return { undo };
          },
        },
      );
      act(() => input.focus());
      key(input, "Backspace");
      expect(binding.onDetach).toHaveBeenCalledWith("14px");
      const raised = lastToast(toastAdd);
      expect(raised).toMatchObject({
        id: "token-undo",
        title: "designEditor.tokens.field.detached:font-size-sm",
      });
      (raised?.actionProps as { onClick: () => void }).onClick();
      expect(undo).toHaveBeenCalledTimes(1);
      toastAdd.mockRestore();
    });

    it("says Mixed tokens and detaches each layer to its own value", () => {
      const toastAdd = vi.spyOn(toast, "add").mockReturnValue("token-undo");
      const commitByTarget = vi.fn(() => true);
      const layers: [string, string][] = [
        ["a", "var(--font-size-sm)"],
        ["b", "var(--font-size-4xl)"],
      ];
      const targets = layers.map(([id, fontSize]) => ({
        fileId: "screen",
        layerId: id,
        elementInfo: layer(id, fontSize),
      }));
      const { input, binding } = renderSize(
        { authored: "Mixed", property: "fontSize", mixedTokens: true },
        { targets, commitByTarget },
      );
      expect(input.placeholder).toBe("designEditor.tokens.field.mixedTokens");
      act(() => input.focus());
      key(input, "ArrowDown");
      expect(options()[0]).toBe("detach");
      expect(
        document.querySelector('[data-property-token-option="detach"]')
          ?.textContent,
      ).toBe("designEditor.tokens.field.detachFromLayers:2");
      expect(
        document.querySelectorAll('[role="option"][aria-selected="true"]'),
      ).toHaveLength(0);
      key(input, "Escape");
      key(input, "Backspace");
      expect(commitByTarget).toHaveBeenCalledWith([
        { fileId: "screen", layerId: "a", styles: { fontSize: "14px" } },
        { fileId: "screen", layerId: "b", styles: { fontSize: "36px" } },
      ]);
      expect(binding.onDetach).not.toHaveBeenCalled();
      expect(lastToast(toastAdd)).toMatchObject({
        title: "designEditor.tokens.field.detachedFromLayers:size,2",
      });
      toastAdd.mockRestore();
    });
  });
});
