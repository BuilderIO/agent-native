// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MultiScreenCanvas } from "./MultiScreenCanvas";
import { useScreenSelected } from "./ScreenSelectedContext";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

function Probe({ frame }: { frame: string }) {
  return (
    <span data-probe={frame} data-selected={String(useScreenSelected())} />
  );
}

describe("MultiScreenCanvas screen selection context", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 1600, 900),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  async function render(selectedScreenIds: string[]) {
    await act(async () =>
      root.render(
        <MultiScreenCanvas
          screens={[
            {
              id: "page",
              filename: "Page",
              content: "<!doctype html><html><body></body></html>",
              breakpointWidths: [768],
              activeBreakpointWidth: 768,
            },
          ]}
          zoom={100}
          activeId="page"
          selection={{ selectedScreenIds }}
          editableScreenIds={new Set(["page"])}
          renderScreenContent={() => <Probe frame="primary" />}
          breakpoints={{
            renderBreakpointContent: () => <Probe frame="breakpoint" />,
          }}
          onPick={() => {}}
        />,
      ),
    );
  }

  const selected = (frame: string) =>
    container
      .querySelector(`[data-probe="${frame}"]`)
      ?.getAttribute("data-selected");

  it("tells both frames their screen is selected while a breakpoint is the target", async () => {
    await render(["page"]);
    expect(selected("primary")).toBe("true");
    expect(selected("breakpoint")).toBe("true");
  });

  it("tells both frames their screen is not selected", async () => {
    await render([]);
    expect(selected("primary")).toBe("false");
    expect(selected("breakpoint")).toBe("false");
  });
});
