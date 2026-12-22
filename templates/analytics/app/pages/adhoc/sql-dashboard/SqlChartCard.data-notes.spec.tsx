// @vitest-environment happy-dom

import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  dataNotes: [] as unknown[],
  dataNotesLoaded: true,
  chart: null as null | ((props: { panel: unknown }) => null),
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useActionQuery: (name: string) => ({
    data:
      name === "list-data-notes" && mocks.dataNotesLoaded
        ? { notes: mocks.dataNotes, editable: true }
        : undefined,
  }),
  useActionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSession: () => ({
    session: { email: "a@example.com", userId: "user-a", orgId: "org-1" },
    status: "authenticated",
  }),
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  sendToAgentChat: vi.fn(),
}));

vi.mock("@/components/dashboard/SqlChartQuery", () => ({
  SqlChart: (props: { panel: unknown }) => mocks.chart?.(props) ?? null,
  ChartFillHeight: ({ children }: { children: unknown }) => children,
}));

import type { SqlPanel } from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import {
  CONNECT_UNDERCOUNT,
  SETUP_INCIDENT,
} from "@shared/annotation-fixtures";

import {
  DashboardAnnotationsProvider,
  type DataNoteActions,
  usePanelDataNotes,
} from "@/components/dashboard/dashboard-annotations-context";
import { useDataNoteLayout } from "@/components/dashboard/data-note-bands";
import { TooltipProvider } from "@/components/ui/tooltip";

import { SqlChartCard } from "./SqlChartCard";

const clicksByStep: SqlPanel = {
  id: "connect-by-step",
  title: "Connect clicks by onboarding step",
  sql: "SELECT step, count(*) FROM events WHERE event = 'builder connect clicked' GROUP BY step",
  source: "first-party",
  chartType: "table",
  width: 1,
};

describe("SqlChartCard data-note flag", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    mocks.dataNotes = [CONNECT_UNDERCOUNT];
    mocks.chart = null;
    mocks.dataNotesLoaded = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const renderCard = async (
    panel: SqlPanel,
    dataNoteActions?: DataNoteActions,
    range: Pick<
      ComponentProps<typeof SqlChartCard>,
      "filters" | "timeRangeFilter" | "timeRangeOverride"
    > = {},
  ) => {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <DashboardAnnotationsProvider
            dashboardId="dash"
            annotations={{}}
            dataNoteActions={dataNoteActions}
          >
            <MemoryRouter>
              <SqlChartCard panel={panel} onRemove={() => {}} {...range} />
            </MemoryRouter>
          </DashboardAnnotationsProvider>
        </TooltipProvider>,
      );
    });
  };

  it("sits beside the panel title, apart from the panel's toolbar", async () => {
    await renderCard(clicksByStep);
    const flag = container.querySelector("[data-data-note-flag]");
    const title = container.querySelector("h3");
    expect(flag?.getAttribute("aria-label")).toBe("dataNotes.flagLabel");
    expect(title?.textContent).toBe(clicksByStep.title);
    expect(flag?.parentElement).toBe(title?.parentElement);
    expect(
      flag?.parentElement?.querySelector(
        '[aria-label="sqlDashboard.panelOptions"]',
      ),
    ).toBeNull();
  });

  const pressEnter = (el: Element) =>
    act(async () => {
      el.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  const menuItem = (text: string) =>
    [...document.querySelectorAll('[role="menuitem"]')].find(
      (el) => el.textContent === text,
    );

  it("lets a keyboard user hide a note on this chart from the chart's menu", async () => {
    const hide = vi.fn();
    await renderCard(clicksByStep, { hide });
    await pressEnter(
      container.querySelector('[aria-label="sqlDashboard.panelOptions"]')!,
    );
    await pressEnter(menuItem("annotations.hideNoteHere")!);
    expect(hide).toHaveBeenCalledWith(CONNECT_UNDERCOUNT.id, clicksByStep.id);
  });

  it("offers no hiding in the chart's menu to a viewer who can't edit the dashboard", async () => {
    await renderCard(clicksByStep, { edit: vi.fn() });
    await pressEnter(
      container.querySelector('[aria-label="sqlDashboard.panelOptions"]')!,
    );
    expect(menuItem("annotations.hideNoteHere")).toBeUndefined();
  });

  it.each([true, false])(
    "offers adding a note only once the list says the notes are the viewer's (loaded: %s)",
    async (loaded) => {
      mocks.dataNotesLoaded = loaded;
      await renderCard(clicksByStep, { add: vi.fn(), hide: vi.fn() });
      await pressEnter(
        container.querySelector('[aria-label="sqlDashboard.panelOptions"]')!,
      );
      expect(menuItem("annotations.addDataNote") !== undefined).toBe(loaded);
    },
  );

  it.each(["stacked-bar", "stacked-area"])(
    "leaves a legacy %s chart's notes to the chart, which draws them on its dates",
    async (chartType) => {
      await renderCard({
        ...clicksByStep,
        sql: "SELECT day, count(*) FROM events WHERE event = 'builder connect clicked' GROUP BY day",
        chartType: chartType as SqlPanel["chartType"],
      });
      expect(container.querySelector("[data-data-note-flag]")).toBeNull();
      expect(container.querySelector("[data-data-note-lines]")).toBeNull();
    },
  );

  describe("in a time range", () => {
    const failuresByStep: SqlPanel = {
      ...clicksByStep,
      id: "failures-by-step",
      title: "Setup failures by step",
      sql: "SELECT step, count(*) FROM events WHERE event = 'builder_connect_failed' AND ('{{timeRange}}' IN ('', 'all') OR ('{{timeRange}}' = '30d' AND day >= CURRENT_DATE - 30) OR ('{{timeRange}}' = '90d' AND day >= CURRENT_DATE - 90)) GROUP BY step",
      chartType: "funnel",
    };
    const listed = () =>
      container.querySelector("[data-data-note-lines]")?.textContent ?? "";

    beforeEach(() => {
      mocks.dataNotes = [SETUP_INCIDENT];
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("lists an Oct 9–13 note under a 90-day view in December, not a 30-day one", async () => {
      await renderCard(failuresByStep, undefined, {
        filters: { timeRange: "90d" },
      });
      expect(listed()).toContain(SETUP_INCIDENT.title);

      await renderCard(failuresByStep, undefined, {
        filters: { timeRange: "30d" },
      });
      expect(listed()).not.toContain(SETUP_INCIDENT.title);
    });

    it("follows the chart's own time range, which it gets in filters, over the dashboard's", async () => {
      await renderCard(failuresByStep, undefined, {
        filters: { timeRange: "90d" },
        timeRangeFilter: {
          id: "timeRange",
          label: "Time range",
          type: "select",
          default: "30d",
          options: [
            { value: "30d", label: "Last 30 days" },
            { value: "90d", label: "Last 90 days" },
          ],
        },
        timeRangeOverride: "90d",
      });
      expect(listed()).toContain(SETUP_INCIDENT.title);
    });

    it("hands the range to a time chart whose x values aren't dates", async () => {
      const rows = [{ step: "Connect" }, { step: "Publish" }];
      mocks.chart = ({ panel }) => {
        useDataNoteLayout(usePanelDataNotes(panel as SqlPanel), rows, "step");
        return null;
      };
      const failuresChart = { ...failuresByStep, chartType: "bar" as const };
      const flag = () => container.querySelector("[data-data-note-flag]");

      await renderCard(failuresChart, undefined, {
        filters: { timeRange: "90d" },
      });
      expect(flag()).not.toBeNull();

      await renderCard(failuresChart, undefined, {
        filters: { timeRange: "30d" },
      });
      expect(flag()).toBeNull();
    });
  });

  describe("on a time chart", () => {
    const clicksOverTime: SqlPanel = { ...clicksByStep, chartType: "line" };
    const plotting = (rows: Record<string, unknown>[], xKey: string) => {
      mocks.chart = ({ panel }) => {
        useDataNoteLayout(usePanelDataNotes(panel as SqlPanel), rows, xKey);
        return null;
      };
    };

    it("flags the notes it lists under a plot whose x values aren't dates", async () => {
      plotting([{ step: "Connect" }, { step: "Publish" }], "step");
      await renderCard(clicksOverTime);
      expect(
        container
          .querySelector("[data-data-note-flag]")
          ?.getAttribute("aria-label"),
      ).toBe("dataNotes.flagLabel");
      expect(container.querySelector("[data-data-note-lines]")).toBeNull();
    });

    it("leaves the flag off when every note shades its dates", async () => {
      plotting(
        [{ day: "2026-10-01" }, { day: "2026-10-02" }, { day: "2026-10-03" }],
        "day",
      );
      await renderCard(clicksOverTime);
      expect(container.querySelector("[data-data-note-flag]")).toBeNull();
    });
  });
});
