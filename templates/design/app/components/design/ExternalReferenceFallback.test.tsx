// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExternalReferenceFallback } from "./ExternalReferenceFallback";
import { ScreenSelectedContext } from "./ScreenSelectedContext";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

let root: Root | null = null;

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  );
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

async function render({
  selected,
  failed = false,
  compact = true,
}: {
  selected: boolean;
  failed?: boolean;
  compact?: boolean;
}) {
  const host = document.createElement("div");
  document.body.append(host);
  const nextRoot = createRoot(host);
  root = nextRoot;
  await act(async () =>
    nextRoot.render(
      <ScreenSelectedContext.Provider value={selected}>
        <ExternalReferenceFallback
          url="https://example.com/"
          failed={failed}
          compact={compact}
          active
          onReferenceChange={() => {}}
        />
      </ScreenSelectedContext.Provider>,
    ),
  );
}

const toolbar = () =>
  document.querySelector("[data-design-frame-recovery-controls]");

describe("ExternalReferenceFallback", () => {
  it("hides the toolbar on a loaded frame that is not selected", async () => {
    await render({ selected: false });
    expect(toolbar()).toBeNull();
  });

  it("shows the toolbar on a loaded frame once it is selected", async () => {
    await render({ selected: true });
    expect(toolbar()?.textContent).toContain(
      "designEditor.referenceCopy.captureAction",
    );
  });

  it("shows recovery for a failed frame even when it is not selected", async () => {
    await render({ selected: false, failed: true, compact: false });
    expect(toolbar()?.textContent).toContain(
      "designEditor.referenceCopy.unavailable",
    );
  });
});
