// @vitest-environment happy-dom

import { itemAt } from "@shared/item-at";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import { InteractPickTag } from "./interact-pick-tag";

const unmounts: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const unmount of unmounts.splice(0).reverse()) await unmount();
});

async function render(anchorTop: number) {
  const onSelectStep = vi.fn();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <InteractPickTag
        pick={{
          fileId: "home",
          route: null,
          tag: "div",
          steps: [
            { layerId: "nav", label: "Nav", chainIndex: 2 },
            { layerId: "logo", label: "Logo", chainIndex: 1 },
            { layerId: "mark", label: "Mark", chainIndex: 0 },
          ],
          activeLayerId: "mark",
          selector: "#x",
          anchor: { left: 100, top: anchorTop, width: 40, height: 20 },
        }}
        onSelectStep={onSelectStep}
      />,
    ),
  );
  unmounts.push(() =>
    act(async () => root.unmount()).then(() => host.remove()),
  );
  return { host, onSelectStep };
}

describe("InteractPickTag", () => {
  it("shows the pick's path and selects the step clicked", async () => {
    const { host, onSelectStep } = await render(200);
    const buttons = Array.from(host.querySelectorAll("button"));
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Nav",
      "Logo",
      "Mark",
    ]);
    expect(itemAt(buttons, 2)?.getAttribute("aria-current")).toBe("true");
    await act(async () => itemAt(buttons, 0)?.click());
    expect(onSelectStep).toHaveBeenCalledWith("nav");
  });

  it("sits above the pick, or below it at the top of the window", async () => {
    const above = await render(200);
    const tag = above.host.querySelector<HTMLElement>(
      "[data-interact-pick-tag]",
    );
    expect(parseFloat(tag?.style.top ?? "")).toBeLessThan(200);
    const below = await render(4);
    const low = below.host.querySelector<HTMLElement>(
      "[data-interact-pick-tag]",
    );
    expect(parseFloat(low?.style.top ?? "")).toBeGreaterThan(24);
  });
});
