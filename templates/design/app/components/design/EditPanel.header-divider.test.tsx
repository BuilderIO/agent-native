// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { EditPanel } from "./EditPanel";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: { error: vi.fn(), success: vi.fn() },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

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

it("places the first section directly under the screen header", () => {
  act(() =>
    root.render(
      <EditPanel
        selectedElement={null}
        selectedScreenGeometry={{
          id: "screen-1",
          title: "Pricing",
          x: 0,
          y: 0,
          width: 1440,
          height: 900,
        }}
        selectedScreenRoute="/pricing"
        selectedScreenSource={{
          sourceType: "url",
          url: "http://localhost:3000/pricing",
        }}
        viewMode="overview"
        mode="edit"
        onStyleChange={vi.fn()}
        readOnly={false}
      />,
    ),
  );

  const header = container.querySelector<HTMLElement>(
    "[data-design-inspector-header]",
  )!;
  expect(header.textContent).toContain("Pricing");
  expect(header.textContent).toContain("/pricing");

  const sections = Array.from(
    container.querySelectorAll<HTMLElement>("[data-design-inspector-section]"),
  );
  expect(sections.length).toBeGreaterThan(1);
  // oracle-change: the section divider moved from a CSS box-shadow rule to inspector section markup, so it no longer reads computed styles
  expect(header.nextElementSibling).toBe(sections[0]);
});
