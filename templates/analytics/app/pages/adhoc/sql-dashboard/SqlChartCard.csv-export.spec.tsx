// @vitest-environment happy-dom

import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useActionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSession: () => ({
    session: { userId: "test-user", orgId: "test-org" },
    status: "authenticated",
  }),
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  sendToAgentChat: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({
    formatDate: (value: string) => value,
    formatRelativeTime: (value: number, unit: Intl.RelativeTimeFormatUnit) =>
      `${value} ${unit}`,
  }),
}));

vi.mock("@dnd-kit/core", () => ({
  useDraggable: () => ({
    attributes: {},
    listeners: {},
    setActivatorNodeRef: () => {},
    setNodeRef: () => {},
  }),
}));

// A chart whose rows are already cached registers its export on its first
// effect, before the card's own effects run.
vi.mock("@/components/dashboard/SqlChartQuery", () => ({
  ChartFillHeight: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  SqlChart: ({
    onExportCsvChange,
  }: {
    onExportCsvChange?: (handler: (() => void) | null) => void;
  }) => {
    useEffect(() => {
      onExportCsvChange?.(() => {});
      return () => onExportCsvChange?.(null);
    }, [onExportCsvChange]);
    return <div data-testid="chart-body" />;
  },
}));

vi.mock("./ViewSqlPopover", () => ({
  ViewSqlPopover: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
}));

vi.mock("@/components/ui/dropdown-menu", () => {
  const Passthrough = ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  );
  return {
    DropdownMenu: Passthrough,
    DropdownMenuContent: Passthrough,
    DropdownMenuLabel: Passthrough,
    DropdownMenuRadioGroup: Passthrough,
    DropdownMenuRadioItem: Passthrough,
    DropdownMenuSeparator: () => null,
    DropdownMenuSub: Passthrough,
    DropdownMenuSubContent: Passthrough,
    DropdownMenuSubTrigger: Passthrough,
    DropdownMenuTrigger: Passthrough,
    DropdownMenuItem: ({
      children,
      disabled,
    }: {
      children?: React.ReactNode;
      disabled?: boolean;
    }) => (
      <div role="menuitem" aria-disabled={disabled ? "true" : "false"}>
        {children}
      </div>
    ),
  };
});

import type { SqlPanel } from "@agent-native/toolkit/dashboard/sql-dashboard-types";

import { TooltipProvider } from "@/components/ui/tooltip";

import { SqlChartCard } from "./SqlChartCard";

const panel: SqlPanel = {
  id: "daily-signups",
  title: "Daily signups",
  sql: "SELECT day, signups FROM signups",
  source: "bigquery",
  chartType: "line",
  width: 2,
  config: { xKey: "day", yKeys: ["signups"] },
};

describe("SqlChartCard CSV download", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("keeps a chart's export that registers on mount", async () => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <MemoryRouter>
            <SqlChartCard
              panel={panel}
              onRemove={() => {}}
              dashboardId="dashboard-1"
              eagerLoad
            />
          </MemoryRouter>
        </TooltipProvider>,
      );
    });

    const download = [
      ...container.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ].find((item) => item.textContent === "sqlDashboard.downloadCsv");
    expect(download?.getAttribute("aria-disabled")).toBe("false");
  });
});
