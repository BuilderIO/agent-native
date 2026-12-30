// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  DictionaryEntry,
  SourceIndexStatus,
} from "../components/semantic-layer/types";

const SOURCE_INDEX_WARNING =
  "Generated source entries may be missing; saved entries are still available.";

const mocks = vi.hoisted(() => {
  const state = {
    entries: [] as DictionaryEntry[],
    dbtMetrics: {
      status: "available",
      metrics: [] as Array<{ name: string; description?: string }>,
    },
    dictionaryArgs: [] as Array<Record<string, unknown>>,
    sources: [] as Array<{ id: string; label: string; status: string }>,
    sourceIndexStatus: "available" as SourceIndexStatus,
    scanCoverage: {
      unsafeEntriesOmitted: 1 as number | null,
      unsafeFieldsOmitted: 2 as number | null,
      truncatedFields: 3 as number | null,
      unresolvedTrackingCallSites: 2 as number | null,
    },
    canManageOrg: true,
    mutateAsync: vi.fn(async (_input: Record<string, unknown>) => ({
      success: true,
    })),
    page: () => ({
      results: state.entries,
      nextPage: null,
      sourceIndexStatus: state.sourceIndexStatus,
    }),
  };
  return state;
});

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: async (name: string, args: Record<string, unknown>) => {
    if (name !== "list-data-dictionary") {
      throw new Error(`Unexpected action: ${name}`);
    }
    mocks.dictionaryArgs.push(args);
    return mocks.page();
  },
  useActionQuery: (name: string) => {
    if (name === "list-data-dictionary") {
      return { data: mocks.page(), isLoading: false, isError: false };
    }
    if (name === "list-dbt-semantic-metrics") {
      return { data: mocks.dbtMetrics, isLoading: false, isError: false };
    }
    if (name === "get-brain-overview") {
      return {
        data: {
          index: {
            state: "current",
            entryCount: mocks.entries.length,
            generatedAt: null,
          },
          sources: mocks.sources,
        },
        isLoading: false,
      };
    }
    if (name === "get-data-dictionary-index-status") {
      return {
        data: {
          status: "available",
          generatedAt: "2026-10-09T00:00:00.000Z",
          entryCount: mocks.entries.length,
          scanCoverage: mocks.scanCoverage,
          sources: [{ id: "dbt" }],
          sourceCounts: [{ source: "dbt", entryCount: 1 }],
          ageDays: 1,
          staleAfterDays: 90,
          stale: false,
        },
        isLoading: false,
        isError: false,
      };
    }
    return { data: undefined, isLoading: false, isError: false };
  },
  useActionMutation: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) =>
    key === "dataDictionary.generatedEntriesMayBeMissing"
      ? SOURCE_INDEX_WARNING
      : key,
  useFormatters: () => ({
    formatDate: () => "",
    formatRelativeTime: () => "1 day ago",
    formatNumber: (value: number) => String(value),
  }),
}));

vi.mock("@agent-native/core/client/org", () => ({
  useOrgRole: () => ({
    org: { orgId: "org-1" },
    canManageOrg: mocks.canManageOrg,
    isLoading: false,
  }),
}));

vi.mock("@agent-native/toolkit/app/chat", () => ({
  useSendToAgentChat: () => ({ send: vi.fn() }),
}));

// Radix tooltips need a TooltipProvider that this page does not mount.
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: any) => <div>{children}</div>,
  TooltipContent: () => null,
  TooltipTrigger: ({ children }: any) => <span>{children}</span>,
}));

// Radix portals the sheet into document.body; rendering it inline keeps every query inside the container.
vi.mock("@/components/ui/sheet", () => ({
  Sheet: ({ open, children }: any) => (open ? <div>{children}</div> : null),
  SheetContent: ({ children, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
  SheetHeader: ({ children, ...props }: any) => (
    <div {...props}>{children}</div>
  ),
  SheetTitle: ({ children }: any) => <h2>{children}</h2>,
}));

const { default: SemanticLayer } = await import("./SemanticLayer");

function setField(selector: string, value: string) {
  const field = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    selector,
  );
  if (!field) throw new Error(`No field matches ${selector}`);
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (!setter) throw new Error("No native value setter");
  setter.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("SemanticLayer", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    mocks.sourceIndexStatus = "available";
    mocks.sources = [];
    mocks.scanCoverage = {
      unsafeEntriesOmitted: 1,
      unsafeFieldsOmitted: 2,
      truncatedFields: 3,
      unresolvedTrackingCallSites: 2,
    };
    mocks.canManageOrg = true;
    mocks.entries = [
      {
        id: "index-model-deprecated",
        metric: "Legacy model",
        definition: "A retired model.",
        status: "deprecated",
        sourceIndex: true,
        aiGenerated: true,
      },
      {
        id: "index-model-active",
        metric: "Current model",
        definition: "A current model.",
        status: "active",
        sourceIndex: true,
        aiGenerated: true,
      },
    ];
    mocks.dbtMetrics = { status: "available", metrics: [] };
    mocks.dictionaryArgs = [];
    mocks.mutateAsync.mockClear();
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
  });

  // Rows arrive through React Query, which notifies on a timer, so poll inside separate act scopes.
  // The source-index row is also an article, so wait for the definitions skeleton to clear instead.
  async function renderPage() {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <SemanticLayer />
          </QueryClientProvider>
        </MemoryRouter>,
      );
    });
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (!container.querySelector('[role="status"]')) return;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    }
    throw new Error("Definitions did not finish loading");
  }

  function row(metric: string) {
    const heading = [...container.querySelectorAll("h3")].find(
      (element) => element.textContent === metric,
    );
    const article = heading?.closest("article");
    if (!article) throw new Error(`No row for ${metric}`);
    return article;
  }

  function buttonWithText(text: string) {
    const button = [...container.querySelectorAll("button")].find(
      (element) => element.textContent?.trim() === text,
    );
    if (!button) throw new Error(`No button labelled ${text}`);
    return button;
  }

  it("lists live dbt metrics read-only and leaves dbt index entries out of definitions", async () => {
    mocks.dbtMetrics = {
      status: "available",
      metrics: [
        { name: "nbms_created", description: "New business meetings." },
      ],
    };
    await renderPage();

    const dbtRow = row("nbms_created");
    expect(dbtRow.textContent).toContain("New business meetings.");
    expect(dbtRow.querySelector("button")).toBeNull();
    expect(mocks.dictionaryArgs[0]).toMatchObject({
      excludeSourceKind: "dbt",
    });
  });

  it("says dbt metrics failed to load instead of showing an empty list", async () => {
    mocks.dbtMetrics = { status: "failed", metrics: [] };
    await renderPage();

    expect(container.textContent).toContain("semanticLayer.dbtLoadFailed");
    expect(container.textContent).not.toContain("semanticLayer.dbtEmpty");
  });

  it("labels deprecated entries with the deprecated status", async () => {
    await renderPage();

    expect(row("Legacy model").textContent).toContain(
      "dataDictionary.deprecated",
    );
    expect(row("Current model").textContent).not.toContain(
      "dataDictionary.deprecated",
    );
  });

  it("shows unresolved tracking coverage in the index status panel", async () => {
    await renderPage();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Manage semanticLayer.sourceIndex"]',
        )
        ?.click();
    });

    expect(container.textContent).toContain(
      "indexPanel.unresolvedTrackingCallSites",
    );
    expect(container.textContent).toContain("indexPanel.unsafeEntriesOmitted");
    expect(container.textContent).toContain("indexPanel.unsafeFieldsOmitted");
    expect(container.textContent).toContain("indexPanel.truncatedFields");
    expect(container.textContent).toContain(
      "indexPanel.sourceIndexCoverageCaveat",
    );
    expect(container.textContent).toContain(
      "indexPanel.dynamicTrackingCoverageCaveat",
    );
    expect(container.textContent).toContain("2");
  });

  it("sends the dbt row to its Settings › Integrations page, labelled Manage while its state is unknown", async () => {
    mocks.sources = [{ id: "dbt", label: "dbt Cloud", status: "unknown" }];
    await renderPage();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Manage semanticLayer.sourceIndex"]',
        )
        ?.click();
    });

    // oracle-change: the dbt row no longer expands a form in place; it links to Settings › Integrations.
    const manageDbt = container.querySelector<HTMLAnchorElement>(
      'a[href="/settings/integrations/dbt"]',
    );
    if (!manageDbt) throw new Error("No dbt Manage link");
    expect(manageDbt.textContent.trim()).toBe("dataSources.manage");
  });

  it("shows legacy unresolved tracking coverage as unavailable", async () => {
    mocks.scanCoverage = {
      unsafeEntriesOmitted: null,
      unsafeFieldsOmitted: null,
      truncatedFields: null,
      unresolvedTrackingCallSites: null,
    };
    await renderPage();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Manage semanticLayer.sourceIndex"]',
        )
        ?.click();
    });

    expect(container.textContent).toContain(
      "indexPanel.unresolvedTrackingCallSitesUnavailable",
    );
    expect(container.textContent).toContain("indexPanel.unsafeEntriesOmitted");
    expect(container.textContent).toContain("indexPanel.unsafeFieldsOmitted");
    expect(container.textContent).toContain("indexPanel.truncatedFields");
  });

  it.each(["unavailable", "invalid"] as const)(
    "warns when the generated source index is %s",
    async (sourceIndexStatus) => {
      mocks.sourceIndexStatus = sourceIndexStatus;

      await renderPage();

      expect(container.textContent).toContain(SOURCE_INDEX_WARNING);
    },
  );

  it.each(["available", "not-configured"] as const)(
    "does not show an index warning when the source index is %s",
    async (sourceIndexStatus) => {
      mocks.sourceIndexStatus = sourceIndexStatus;

      await renderPage();

      expect(container.textContent).not.toContain(SOURCE_INDEX_WARNING);
    },
  );

  it("passes the deprecated lifecycle through the edit save", async () => {
    await renderPage();

    const editButton = row("Legacy model").querySelector("button");
    expect(editButton).not.toBeNull();
    await act(async () => {
      editButton?.click();
    });

    await act(async () => {
      buttonWithText("dataDictionary.saveEntry").click();
    });

    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "index-model-deprecated",
        status: "deprecated",
      }),
    );
  });

  it("saves a same-name definition under the stored entry id without trust flags", async () => {
    mocks.entries = [
      {
        id: "model-revenue",
        metric: "Revenue",
        definition: "Recognized revenue.",
        status: "active",
        approved: true,
        aiGenerated: false,
      },
    ];
    await renderPage();

    await act(async () => {
      buttonWithText("semanticLayer.addDefinition").click();
    });
    await act(async () => {
      setField(
        'input[placeholder="dataDictionary.metricPlaceholder"]',
        "revenue",
      );
    });
    await act(async () => {
      setField(
        'textarea[placeholder="dataDictionary.definitionPlaceholder"]',
        "Revenue net of refunds.",
      );
    });
    expect(container.textContent).toContain("dataDictionary.sameNameNote");

    await act(async () => {
      buttonWithText("dataDictionary.saveEntry").click();
    });

    const payload = mocks.mutateAsync.mock.lastCall?.[0];
    expect(payload).toMatchObject({
      id: "model-revenue",
      metric: "revenue",
    });
    expect(payload).not.toHaveProperty("approved");
    expect(payload).not.toHaveProperty("aiGenerated");
  });
});
