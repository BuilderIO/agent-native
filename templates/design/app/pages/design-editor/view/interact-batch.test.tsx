// @vitest-environment happy-dom

import type { InteractPin } from "@shared/interact-pins";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InteractBatch } from "../domains/use-interact-batch";
import {
  InteractBatchSummary,
  InteractPinBadges,
  useInteractBatchComposerHeader,
} from "./interact-batch";
import { interactSelectionToolbarPosition } from "./interact-selection-toolbar";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}|${Object.values(options).join("|")}` : key,
}));

const unmounts: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const unmount of unmounts.splice(0).reverse()) await unmount();
});

async function mount(node: ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(node));
  unmounts.push(() =>
    act(async () => root.unmount()).then(() => host.remove()),
  );
  return host;
}

async function click(element: Element | null | undefined) {
  if (!element) throw new Error("expected element is missing");
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function pins(count: number): InteractPin[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `pin-${index + 1}`,
    screenId: "home",
    layerId: `layer-${index + 1}`,
    label: `Layer ${index + 1}`,
    selector: `#l${index + 1}`,
    styles: { fontSize: { from: "16px", to: "18px" } },
  }));
}

function batch(overrides: Partial<InteractBatch> = {}): InteractBatch {
  return {
    pins: pins(8),
    pinRects: {},
    markStyle: null,
    activePin: null,
    setStyle: vi.fn(),
    editText: vi.fn(),
    setNote: vi.fn(),
    remove: vi.fn(),
    focus: vi.fn(),
    saveCount: 8,
    canSave: true,
    save: vi.fn(),
    send: vi.fn(),
    busy: false,
    ...overrides,
  };
}

describe("InteractBatchSummary", () => {
  it("collapses to five numbered badges, then +N and the count", async () => {
    const host = await mount(<InteractBatchSummary batch={batch()} />);
    const badges = host.querySelectorAll("[data-interact-batch-badge]");
    expect(Array.from(badges, (badge) => badge.textContent)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    for (const badge of badges) {
      expect(
        badge.querySelector("[data-interact-pin-number]")?.className,
      ).toContain("size-3.5");
    }
    expect(host.textContent).toContain("designEditor.interactBatch.more|3");
    expect(
      host.querySelector("[data-interact-batch-toggle]")?.textContent,
    ).toBe("designEditor.interactBatch.changes|8");
    expect(host.querySelector("[data-interact-batch-list]")).toBeNull();
  });

  it("jumps to a pin from its badge, and only the toggle opens the list", async () => {
    const value = batch();
    const host = await mount(<InteractBatchSummary batch={value} />);
    const badge = host.querySelector<HTMLButtonElement>(
      '[data-interact-batch-badge="3"]',
    );
    expect(badge?.tagName).toBe("BUTTON");
    expect(badge?.getAttribute("aria-label")).toBe(
      "designEditor.interactBatch.pinLabel|3|Layer 3",
    );
    await click(badge);
    expect(value.focus).toHaveBeenCalledExactlyOnceWith("pin-3");
    expect(host.querySelector("[data-interact-batch-list]")).toBeNull();
    const toggle = host.querySelector("[data-interact-batch-toggle]");
    await click(toggle);
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelector("[data-interact-batch-list]")).not.toBeNull();
    await click(toggle);
    expect(host.querySelector("[data-interact-batch-list]")).toBeNull();
  });

  it("expands to a list where a row jumps to its pin and its × removes it", async () => {
    const value = batch();
    const host = await mount(<InteractBatchSummary batch={value} />);
    await click(host.querySelector("[data-interact-batch-toggle]"));
    const list = host.querySelector("[data-interact-batch-list]");
    expect(list?.className).toContain("max-h-[200px]");
    expect(list?.querySelectorAll("li")).toHaveLength(8);
    await click(host.querySelector('[data-interact-batch-row="3"]'));
    expect(value.focus).toHaveBeenCalledExactlyOnceWith("pin-3");
    expect(value.remove).not.toHaveBeenCalled();
    await click(
      host.querySelector('[aria-label="designEditor.interactBatch.remove|2"]'),
    );
    expect(value.remove).toHaveBeenCalledExactlyOnceWith("pin-2");
  });

  it("saves and sends the batch, and offers no Save when nothing can be saved", async () => {
    const value = batch();
    let host = await mount(<InteractBatchSummary batch={value} />);
    await click(host.querySelector("[data-interact-batch-save]"));
    await click(host.querySelector("[data-interact-batch-send]"));
    expect(value.save).toHaveBeenCalledOnce();
    expect(value.send).toHaveBeenCalledOnce();
    for (const unmount of unmounts.splice(0)) await unmount();
    host = await mount(
      <InteractBatchSummary batch={batch({ canSave: false, saveCount: 0 })} />,
    );
    expect(host.querySelector("[data-interact-batch-save]")).toBeNull();
    expect(host.querySelector("[data-interact-batch-send]")).not.toBeNull();
  });

  it("renders nothing for an empty batch", async () => {
    const host = await mount(
      <InteractBatchSummary batch={batch({ pins: [] })} />,
    );
    expect(host.innerHTML).toBe("");
  });
});

describe("useInteractBatchComposerHeader", () => {
  function Probe({
    active,
    value,
    seen,
  }: {
    active: boolean;
    value: InteractBatch;
    seen: Array<ReactNode>;
  }) {
    const header = useInteractBatchComposerHeader(active, value);
    seen.push(header);
    return <>{header}</>;
  }

  it("gives the composer the summary only while Interact has pins", async () => {
    const seen: ReactNode[] = [];
    let host = await mount(<Probe active value={batch()} seen={seen} />);
    expect(host.querySelector("[data-interact-batch]")).not.toBeNull();
    for (const unmount of unmounts.splice(0)) await unmount();
    host = await mount(<Probe active={false} value={batch()} seen={seen} />);
    expect(seen[seen.length - 1]).toBeNull();
    for (const unmount of unmounts.splice(0)) await unmount();
    host = await mount(
      <Probe active value={batch({ pins: [] })} seen={seen} />,
    );
    expect(seen[seen.length - 1]).toBeNull();
    expect(host.innerHTML).toBe("");
  });

  it("keeps the same element while only pin positions move", async () => {
    const seen: ReactNode[] = [];
    const value = batch();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    unmounts.push(() =>
      act(async () => root.unmount()).then(() => host.remove()),
    );
    await act(async () =>
      root.render(<Probe active value={value} seen={seen} />),
    );
    await act(async () =>
      root.render(
        <Probe
          active
          value={{
            ...value,
            pinRects: { "pin-1": { left: 1, top: 2, width: 3, height: 4 } },
          }}
          seen={seen}
        />,
      ),
    );
    expect(seen).toHaveLength(2);
    expect(seen[1]).toBe(seen[0]);
  });
});

describe("InteractPinBadges", () => {
  it("numbers each pin on the page where it is, and a badge refocuses it", async () => {
    const value = batch({
      pins: pins(2),
      pinRects: { "pin-2": { left: 100, top: 50, width: 40, height: 20 } },
    });
    await mount(<InteractPinBadges batch={value} />);
    const badges = document.querySelectorAll("[data-interact-pin]");
    expect(badges).toHaveLength(1);
    const badge = badges[0] as HTMLElement;
    expect(badge.getAttribute("data-interact-pin")).toBe("2");
    expect(badge.style.left).toBe("100px");
    await click(badge);
    expect(value.focus).toHaveBeenCalledExactlyOnceWith("pin-2");
  });
});

describe("interactSelectionToolbarPosition", () => {
  it("sits below the pick, or above its path tag when the dock would cover it", () => {
    expect(
      interactSelectionToolbarPosition(
        { left: 40, top: 100, width: 200, height: 40 },
        { width: 1280, height: 800 },
      ),
    ).toEqual({ left: 40, top: 148 });
    expect(
      interactSelectionToolbarPosition(
        { left: 1200, top: 600, width: 60, height: 40 },
        { width: 1280, height: 800 },
      ),
    ).toEqual({ left: 1280 - 568 - 8, top: 600 - 32 - 8 - 92 });
  });
});
