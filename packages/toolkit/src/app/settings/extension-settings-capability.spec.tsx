// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  areExtensionSettingsEnabled,
  useAgentSettingsTabs,
  type AgentSettingsTabsOptions,
} from "./SettingsPanel.js";

const LIST_URL = "/_agent-native/extensions";
const LIST_WITH_HIDDEN_URL = `${LIST_URL}?includeGloballyHidden=true`;

type Reply = unknown[] | "error" | "pending";

const own = { id: "own", name: "Own", canDelete: true };
const shared = { id: "shared", name: "Shared", canDelete: false };
const hidden = { id: "hidden", name: "Hidden", globallyHidden: true };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("areExtensionSettingsEnabled", () => {
  it("keeps extension management out of Settings by default", () => {
    expect(areExtensionSettingsEnabled()).toBe(false);
    expect(areExtensionSettingsEnabled({ extensionTools: false })).toBe(false);
  });

  it("allows hosts to opt into extension management", () => {
    expect(areExtensionSettingsEnabled({ extensionTools: true })).toBe(true);
    expect(areExtensionSettingsEnabled({ extensionTools: "existing" })).toBe(
      true,
    );
  });
});

describe("the Extensions settings page", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let extensionRequests: string[];

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    extensionRequests = [];
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  function Tabs(props: { options: AgentSettingsTabsOptions }) {
    const tabs = useAgentSettingsTabs(props.options);
    return <output>{tabs.map((tab) => tab.id).join(" ")}</output>;
  }

  async function renderTabs(
    extensionTools: AgentSettingsTabsOptions["extensionTools"],
    replies: { list?: Reply; withHidden?: Reply } = {},
  ) {
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.includes(LIST_URL)) return Promise.resolve(json({}, 404));
      extensionRequests.push(url.slice(url.indexOf(LIST_URL)));
      const reply = url.endsWith(LIST_WITH_HIDDEN_URL)
        ? replies.withHidden
        : replies.list;
      if (reply === "pending") return new Promise<Response>(() => {});
      if (reply === "error") return Promise.resolve(json({}, 500));
      return Promise.resolve(json(reply ?? []));
    });
    await act(async () => {
      root.render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <Tabs options={{ extensionTools }} />
          </QueryClientProvider>
        </MemoryRouter>,
      );
    });
  }

  function hasPage() {
    return container
      .querySelector("output")!
      .textContent!.split(" ")
      .includes("extensions");
  }

  async function settled(count: number) {
    await vi.waitFor(async () => {
      await act(async () => {});
      expect(extensionRequests).toHaveLength(count);
      expect(queryClient.isFetching({ queryKey: ["extensions"] })).toBe(0);
    });
    // React Query tells components about a finished request in a later timer.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it("is hidden from someone without extensions", async () => {
    await renderTabs("existing", { list: [], withHidden: [] });
    await settled(2);

    expect(extensionRequests).toEqual([LIST_URL, LIST_WITH_HIDDEN_URL]);
    expect(hasPage()).toBe(false);
  });

  it.each([
    ["their own extension", own],
    ["an extension shared with them", shared],
  ])("is shown to someone with %s", async (_label, extension) => {
    await renderTabs("existing", { list: [extension] });
    await settled(1);

    expect(hasPage()).toBe(true);
  });

  it("is shown when the only extension is hidden for everyone", async () => {
    await renderTabs("existing", { list: [], withHidden: [hidden] });
    await settled(2);

    expect(hasPage()).toBe(true);
  });

  it("stays reachable when the check fails", async () => {
    await renderTabs("existing", { list: "error" });
    await settled(1);

    expect(hasPage()).toBe(true);
  });

  it("stays reachable when only the check for hidden ones fails", async () => {
    await renderTabs("existing", { list: [], withHidden: "error" });
    await settled(2);

    expect(hasPage()).toBe(true);
  });

  it("stays reachable while the check is loading", async () => {
    await renderTabs("existing", { list: "pending" });
    expect(hasPage()).toBe(true);
  });

  it("stays reachable while the check for hidden ones is loading", async () => {
    await renderTabs("existing", { list: [], withHidden: "pending" });
    await vi.waitFor(() => expect(extensionRequests).toHaveLength(2));

    expect(hasPage()).toBe(true);
  });

  it("is always shown, without a check, by apps that create extensions", async () => {
    await renderTabs(true);

    expect(hasPage()).toBe(true);
    expect(extensionRequests).toEqual([]);
  });

  it("is absent, without a check, in every other app", async () => {
    await renderTabs(undefined);

    expect(hasPage()).toBe(false);
    expect(extensionRequests).toEqual([]);
  });
});
