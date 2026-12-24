// @vitest-environment happy-dom

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import {
  noteBuildRequested,
  useDesignBuildBatch,
} from "./use-design-build-batch";

let serverBatchId = "old";

vi.mock("@agent-native/core/client/agent-chat", () => ({
  useAgentChatRunningThreads: () => ({ runningThreadIds: new Set() }),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (name: string, params: unknown, options: object) =>
    useQuery({
      queryKey: [name, params],
      queryFn: () => ({
        running: false,
        statusByKey: {},
        batch: {
          batchId: serverBatchId,
          changedFiles: [],
          changes: [],
          outcome: "sent",
        },
      }),
      ...options,
    }),
}));

let seen: string | null | undefined;

function Harness() {
  seen = useDesignBuildBatch("design-1", true).batchId;
  return null;
}

let root: ReturnType<typeof createRoot> | undefined;
afterEach(() => act(() => root?.unmount()));

it("picks up a build started from chat when no chat run events reach this tab", async () => {
  const mounted = createRoot(document.createElement("div"));
  root = mounted;
  await act(async () =>
    mounted.render(
      <QueryClientProvider client={new QueryClient()}>
        <Harness />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(seen).toBe("old"));

  act(() => noteBuildRequested("design-1"));
  serverBatchId = "new";

  await vi.waitFor(() => expect(seen).toBe("new"), { timeout: 4000 });
});
