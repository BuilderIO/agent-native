// @vitest-environment happy-dom

import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BuildMenu } from "./BuildMenu";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

const change: PendingChange = {
  frameId: "f1",
  nodeId: "a",
  anchor: { file: "src/Card.tsx", line: 4, column: 6 },
  property: "color",
  before: "red",
  after: "blue",
  scope: "all-copies",
};

describe("BuildMenu", () => {
  let host: HTMLElement | null = null;
  afterEach(() => {
    host?.remove();
    host = null;
  });

  it("shows each change with its before and after, and dismisses one", async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.append(host);
    const onDismiss = vi.fn();
    const root = createRoot(host);
    await act(async () => {
      root.render(<BuildMenu changes={[change]} onDismiss={onDismiss} />);
    });
    await act(async () => {
      host
        ?.querySelector<HTMLElement>(
          '[data-testid="design-build-menu-trigger"]',
        )
        ?.click();
    });

    expect(document.body.textContent).toContain("red");
    expect(document.body.textContent).toContain("blue");
    await act(async () => {
      document
        .querySelector<HTMLElement>('[aria-label="designEditor.build.dismiss"]')
        ?.click();
    });
    expect(onDismiss).toHaveBeenCalledWith(change);
    await act(async () => root.unmount());
  });
});
