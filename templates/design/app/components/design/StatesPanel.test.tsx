// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

import { StatesPanel } from "./StatesPanel";

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({
    data: { states: [{ id: "s1", name: "Expanded", kind: "state" }] },
  }),
  useActionMutation: () => ({}),
}));

it("opens state options from the keyboard without applying the state", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const select = vi.fn();
  try {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <StatesPanel
            designId="d1"
            activeStateId={null}
            activeBreakpointId="auto"
            breakpoints={[]}
            onStateSelect={select}
            onBreakpointSelect={vi.fn()}
          />
        </TooltipProvider>,
      );
    });
    const trigger = must(
      host.querySelector<HTMLButtonElement>(
        '[aria-label="Options for Expanded"]',
      ),
    );
    await act(async () => {
      trigger.focus();
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
      trigger.click();
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(select).not.toHaveBeenCalled();
    const apply = must(
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
        (item) => item.textContent === "Apply state",
      ),
    );
    await act(async () => apply.click());
    expect(select).toHaveBeenCalledExactlyOnceWith(
      "s1",
      expect.objectContaining({ name: "Expanded" }),
    );
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
