// @vitest-environment happy-dom

import type { UserSettings } from "@shared/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  settings: undefined as Partial<UserSettings> | undefined,
  mutate: vi.fn(),
  reportWriteFailure: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/navigation", () => ({
  buildSettingsRoute: (section: string) => `/settings/${section}`,
}));

vi.mock("@agent-native/core/client/write-failure", () => ({
  reportWriteFailure: mocks.reportWriteFailure,
}));

vi.mock("@agent-native/toolkit/app/settings", () => ({
  BuilderConnectPopover: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
  useBuilderConnectFlow: () => ({ connecting: false, error: null }),
}));

vi.mock("react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock("@/hooks/use-emails", () => ({
  useSettings: () => ({ data: mocks.settings }),
  useUpdateSettings: () => ({ mutate: mocks.mutate }),
}));

import { ListSummariesNotice } from "./ListSummariesNotice";

beforeEach(() => {
  mocks.settings = undefined;
  mocks.mutate.mockReset();
  mocks.reportWriteFailure.mockReset();
});

afterEach(cleanup);

describe("ListSummariesNotice", () => {
  it("asks once and stores either answer", () => {
    mocks.settings = { listSummaries: "unasked" };
    render(<ListSummariesNotice />);

    expect(screen.getByText("mail.listSummaries.ask")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "mail.listSummaries.turnOn" }),
    );
    expect(mocks.mutate).toHaveBeenLastCalledWith(
      { listSummaries: "on" },
      expect.any(Object),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "mail.listSummaries.notNow" }),
    );
    expect(mocks.mutate).toHaveBeenLastCalledWith(
      { listSummaries: "off" },
      expect.any(Object),
    );
  });

  it("reports a failed answer instead of dropping it", () => {
    mocks.settings = { listSummaries: "unasked" };
    render(<ListSummariesNotice />);

    fireEvent.click(
      screen.getByRole("button", { name: "mail.listSummaries.turnOn" }),
    );
    const error = new Error("offline");
    mocks.mutate.mock.calls[0]?.[1]?.onError(error);

    expect(mocks.reportWriteFailure).toHaveBeenCalledWith(error, {
      label: "settings.listSummariesSaveFailed",
    });
  });

  it("asks for a model while summaries are on without one", () => {
    mocks.settings = {
      listSummaries: "on",
      listSummariesBlocked: "no_ai_model",
    };
    render(<ListSummariesNotice />);

    expect(screen.getByText("mail.summary.needsModel")).toBeTruthy();
    expect(screen.queryByText("mail.listSummaries.ask")).toBeNull();
  });

  it("shows nothing once answered, or before settings load", () => {
    const { rerender } = render(<ListSummariesNotice />);
    expect(screen.queryByRole("status")).toBeNull();

    mocks.settings = { listSummaries: "on" };
    rerender(<ListSummariesNotice />);
    expect(screen.queryByRole("status")).toBeNull();

    mocks.settings = { listSummaries: "off", listSummariesBlocked: undefined };
    rerender(<ListSummariesNotice />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});
