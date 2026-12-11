// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockTreeLayout } from "./LayersPanel.test-utils";
import { TokensPanel } from "./TokensPanel";

const mocks = vi.hoisted(() => ({
  applyMutateAsync: vi.fn(),
  renameMutateAsync: vi.fn(),
  reorder: vi.fn(),
  importMutateAsync: vi.fn(),
  tokensData: {
    designId: "design-1",
    tokenCount: 3,
    tokens: [] as Record<string, string>[],
    groups: [
      {
        group: "color",
        tokens: [
          {
            name: "Accent",
            cssVar: "--accent",
            value: "#ff0000",
            type: "color",
            source: "design.md",
          },
          {
            name: "Surface",
            cssVar: "--surface",
            value: "#ffffff",
            type: "color",
            source: "design.md",
          },
        ],
      },
      {
        group: "spacing",
        tokens: [
          {
            name: "Gap",
            cssVar: "--gap",
            value: "8px",
            type: "spacing",
            source: "design.md",
          },
        ],
      },
    ],
  },
}));

mocks.tokensData.tokens = mocks.tokensData.groups.flatMap(
  (group) => group.tokens,
);

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({
    data: mocks.tokensData,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useActionMutation: (action: string) =>
    action === "reorder-design-tokens"
      ? { mutate: mocks.reorder, isPending: false }
      : action === "import-design-tokens"
        ? { mutateAsync: mocks.importMutateAsync, isPending: false }
        : action === "rename-design-token"
          ? { mutateAsync: mocks.renameMutateAsync, isPending: false }
          : { mutateAsync: mocks.applyMutateAsync, isPending: false },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${JSON.stringify(options)}` : key,
}));

vi.mock("./TokenColorPicker", () => ({
  TokenColorPicker: ({ name }: { name: string }) => (
    <button type="button" aria-label={`swatch ${name}`} />
  ),
}));

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  mockTreeLayout();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(0), 0),
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.applyMutateAsync.mockResolvedValue({});
  mocks.renameMutateAsync.mockResolvedValue({});
  act(() =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <TokensPanel designId="design-1" />
        </TooltipProvider>
      </QueryClientProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function button(label: string) {
  return container.querySelector<HTMLButtonElement>(
    `button[aria-label="${label}"]`,
  );
}

async function openMenu(label: string) {
  const trigger = button(label);
  if (!trigger) throw new Error(`no button labelled ${label}`);
  await act(async () => {
    trigger.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerType: "mouse",
        button: 0,
      }),
    );
    trigger.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true, button: 0 }),
    );
    trigger.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerType: "mouse",
        button: 0,
      }),
    );
    trigger.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, button: 0 }),
    );
    trigger.click();
  });
}

function menuItem(label: string) {
  return Array.from(
    document.body.querySelectorAll<HTMLElement>(
      '[role="menuitem"], [role="menuitemradio"]',
    ),
  ).find((el) => el.textContent === label);
}

async function findMenuItem(label: string) {
  await vi.waitFor(() => expect(menuItem(label)).toBeDefined());
  const item = menuItem(label);
  if (!item) throw new Error(`no menu item ${label}`);
  return item;
}

function rows() {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[role="treeitem"]'),
  );
}

function row(name: string) {
  return rows().find((el) => el.getAttribute("aria-label") === name);
}

function setInputValue(input: HTMLInputElement, next: string) {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.call(input, next);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function key(target: Element, name: string) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, bubbles: true }),
  );
}

// oracle-change: the Tokens list is the File tab's section and layer tree, so the count header, draft row and custom grid became a section header, tree rows and in-place editors
describe("Tokens panel header", () => {
  // oracle-change: the Tokens tab has one compact header again, with the muted count and the actions, not a collapsible section title
  it("shows the muted count with search, sort, import and new-token buttons", () => {
    expect(
      container.querySelector(".page-header-title")?.textContent,
    ).toContain("designEditor.tokens.count");
    expect(button("designEditor.tokens.search")).not.toBeNull();
    expect(button("designEditor.tokens.sort.label")).not.toBeNull();
    expect(button("designEditor.tokens.import")).not.toBeNull();
    expect(button("designEditor.tokens.newToken")).not.toBeNull();
  });

  it("opens the import menu with its four sources", async () => {
    await openMenu("designEditor.tokens.import");
    for (const name of [
      "importDtcg",
      "importCssOrTailwind",
      "importClipboard",
      "importFromDesign",
    ]) {
      await findMenuItem(`designEditor.tokens.${name}`);
    }
  });

  it("adds a typed token from the new-token menu", async () => {
    await openMenu("designEditor.tokens.newToken");
    const item = await findMenuItem("designEditor.tokens.types.opacity");
    await act(() => item.click());
    await vi.waitFor(() =>
      expect(mocks.applyMutateAsync).toHaveBeenCalledWith({
        designId: "design-1",
        edits: [
          expect.objectContaining({ cssVar: "--opacity-1", type: "opacity" }),
        ],
      }),
    );
  });
});

describe("Tokens panel list", () => {
  it("lists groups at level 1 and tokens at level 2 under their stored names", () => {
    expect(row("Colors")?.getAttribute("aria-level")).toBe("1");
    const accent = row("accent");
    expect(accent?.getAttribute("aria-level")).toBe("2");
    expect(accent?.className).toContain("layer-tree-row");
    expect(row("surface")).toBeDefined();
    expect(row("gap")).toBeDefined();
  });

  it("collapses a group from its disclosure", async () => {
    const disclosure = row("Colors")?.querySelector<HTMLButtonElement>(
      ".layer-tree-disclosure button",
    );
    await act(() => disclosure?.click());
    expect(row("accent")).toBeUndefined();
    expect(row("gap")).toBeDefined();
  });
});

describe("Tokens panel editing", () => {
  it("renames a token in place and commits through the rename action", async () => {
    await act(() =>
      row("accent")?.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true }),
      ),
    );
    const field = container.querySelector<HTMLInputElement>(
      'input[aria-label="designEditor.tokens.menu.rename"]',
    );
    if (!field) throw new Error("expected a name field");
    await act(() => setInputValue(field, "brand-red"));
    await act(() => key(field, "Enter"));
    expect(mocks.renameMutateAsync).toHaveBeenCalledWith({
      designId: "design-1",
      from: "--accent",
      to: "--brand-red",
    });
  });

  it("keeps the old name and renames nothing when the new one is taken", async () => {
    await act(() =>
      row("accent")?.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true }),
      ),
    );
    const field = container.querySelector<HTMLInputElement>(
      'input[aria-label="designEditor.tokens.menu.rename"]',
    );
    if (!field) throw new Error("expected a name field");
    await act(() => setInputValue(field, "surface"));
    await act(() => key(field, "Enter"));
    expect(mocks.renameMutateAsync).not.toHaveBeenCalled();
  });

  it("edits a value in place on Enter and drops it on Escape", async () => {
    const valueButton = () =>
      container.querySelector<HTMLButtonElement>(
        'button[aria-label^="designEditor.tokens.valueFor"][aria-label*="gap"]',
      );
    await act(() => valueButton()?.click());
    const field = container.querySelector<HTMLInputElement>(
      'input[aria-label^="designEditor.tokens.valueFor"]',
    );
    if (!field) throw new Error("expected a value field");
    await act(() => setInputValue(field, "12px"));
    await act(() => key(field, "Enter"));
    expect(mocks.applyMutateAsync).toHaveBeenCalledWith({
      designId: "design-1",
      edits: [{ cssVar: "--gap", value: "12px" }],
    });

    mocks.applyMutateAsync.mockClear();
    await act(() => valueButton()?.click());
    const again = container.querySelector<HTMLInputElement>(
      'input[aria-label^="designEditor.tokens.valueFor"]',
    );
    if (!again) throw new Error("expected a value field");
    await act(() => setInputValue(again, "99px"));
    await act(() => key(again, "Escape"));
    expect(mocks.applyMutateAsync).not.toHaveBeenCalled();
  });
});

describe("Tokens panel sort", () => {
  it("moves a token to its group's boundary without changing other groups", async () => {
    const accent = row("accent");
    if (!accent) throw new Error("Missing accent token");
    await act(() => key(accent, "["));
    expect(mocks.reorder).not.toHaveBeenCalled();
    await act(() => key(accent, "]"));
    expect(mocks.reorder).toHaveBeenCalledWith({
      designId: "design-1",
      cssVars: ["--surface", "--accent", "--gap"],
    });
  });

  it("sorts a group by name, descending", async () => {
    await openMenu("designEditor.tokens.sort.label");
    await act(async () =>
      (await findMenuItem("designEditor.tokens.sort.name")).click(),
    );
    await act(async () =>
      (await findMenuItem("designEditor.tokens.sort.desc")).click(),
    );
    const order = rows()
      .map((el) => el.getAttribute("aria-label"))
      .filter((name) => name === "accent" || name === "surface");
    expect(order).toEqual(["surface", "accent"]);
  });
});

describe("Tokens panel search", () => {
  it("opens the Layers-style field, filters, and closes on Escape when empty", async () => {
    expect(container.querySelector('input:not([type="file"])')).toBeNull();
    await act(async () => {
      button("designEditor.tokens.search")?.click();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
    const field = container.querySelector<HTMLInputElement>(
      'input:not([type="file"])',
    );
    if (!field) throw new Error("expected the search field");
    expect(field.placeholder).toBe("designEditor.tokens.search");
    expect(document.activeElement).toBe(field);

    await act(() => setInputValue(field, "gap"));
    expect(row("gap")).toBeDefined();
    expect(row("accent")).toBeUndefined();

    await act(() => setInputValue(field, ""));
    await act(() => key(field, "Escape"));
    expect(container.querySelector('input:not([type="file"])')).toBeNull();
  });
});
