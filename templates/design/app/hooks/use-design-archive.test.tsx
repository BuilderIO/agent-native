// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useDesignArchive } from "./use-design-archive";

const mocks = vi.hoisted(() => ({
  fail: false,
  calls: [] as Array<{ name: string; id: string }>,
  toast: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: mocks.toast },
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: (name: string) => ({
    mutate: (
      { id }: { id: string },
      options: { onSuccess: () => void; onError: () => void },
    ) => {
      mocks.calls.push({ name, id });
      if (mocks.fail) options.onError();
      else options.onSuccess();
    },
  }),
}));

const KEY = ["action", "list-designs", { archived: false }];
const list = () => ({
  count: 2,
  totalCount: 2,
  totalPages: 1,
  pageSize: 50,
  page: 1,
  designs: [{ id: "a" }, { id: "b" }],
});

function setup() {
  const client = new QueryClient();
  client.setQueryData(KEY, list());
  let api!: ReturnType<typeof useDesignArchive>;
  function Probe() {
    api = useDesignArchive();
    return null;
  }
  const wrapper = (children: ReactNode) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  act(() => {
    createRoot(document.createElement("div")).render(wrapper(<Probe />));
  });
  return { client, api: () => api };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.fail = false;
  mocks.calls = [];
  mocks.toast.mockClear();
});

describe("useDesignArchive", () => {
  it("removes the card at once and announces the archive", () => {
    const { client, api } = setup();
    act(() => api().archive("a"));
    expect(mocks.calls).toEqual([{ name: "archive-design", id: "a" }]);
    const data = client.getQueryData<ReturnType<typeof list>>(KEY);
    expect(data?.designs).toEqual([{ id: "b" }]);
    expect(data?.totalCount).toBe(1);
    expect(mocks.toast).toHaveBeenCalledWith({
      type: "success",
      title: "home.archivedToast",
    });
  });

  it("restores through restore-design-from-archive", () => {
    const { api } = setup();
    act(() => api().restore("b"));
    expect(mocks.calls).toEqual([
      { name: "restore-design-from-archive", id: "b" },
    ]);
    expect(mocks.toast).toHaveBeenCalledWith({
      type: "success",
      title: "home.restoredToast",
    });
  });

  it("puts the card back when the write fails", () => {
    mocks.fail = true;
    const { client, api } = setup();
    act(() => api().archive("a"));
    expect(client.getQueryData(KEY)).toEqual(list());
    expect(mocks.toast).not.toHaveBeenCalled();
  });
});
