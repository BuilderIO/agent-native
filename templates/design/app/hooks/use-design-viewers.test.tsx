// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useDesignViewers } from "./use-design-viewers";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  queryEnabled: [] as boolean[],
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    _name: string,
    _params: unknown,
    options: { enabled: boolean },
  ) => {
    mocks.queryEnabled.push(options.enabled);
    return { data: undefined, refetch: vi.fn() };
  },
  useActionMutation: () => ({ mutate: mocks.mutate }),
}));

const SELF = { avatarUrl: undefined, color: undefined };

function render(hasDesign: boolean) {
  function Probe() {
    useDesignViewers("d1", hasDesign, SELF);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
  return {
    unmount: () => act(() => root.unmount()),
    rerender: (next: boolean) => {
      function Next() {
        useDesignViewers("d1", next, SELF);
        return null;
      }
      act(() => root.render(<Next />));
    },
  };
}

describe("useDesignViewers", () => {
  beforeEach(() => {
    mocks.mutate.mockClear();
    mocks.queryEnabled.length = 0;
  });

  it("does not record or list views until the design has loaded", () => {
    const view = render(false);
    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(mocks.queryEnabled).toEqual([false]);

    view.rerender(true);
    expect(mocks.mutate).toHaveBeenCalledTimes(1);
    expect(mocks.queryEnabled).toEqual([false, true]);

    view.unmount();
  });
});
