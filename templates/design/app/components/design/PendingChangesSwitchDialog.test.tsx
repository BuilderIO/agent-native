// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { PendingChangesSwitchDialog } from "./PendingChangesSwitchDialog";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe("PendingChangesSwitchDialog before an agent turn", () => {
  it("asks about the turn and lets the user cancel it", async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const onStay = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <PendingChangesSwitchDialog
          beforeTurn
          open
          designId="d1"
          count={2}
          onStay={onStay}
          onDiscard={vi.fn()}
          onBuilt={vi.fn()}
        />,
      );
    });
    expect(document.body.textContent).toContain("designEditor.build.turnTitle");
    await act(async () => {
      Array.from(document.querySelectorAll("button"))
        .find((button) => button.textContent === "designEditor.build.cancel")
        ?.click();
    });
    expect(onStay).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
    host.remove();
  });
});
