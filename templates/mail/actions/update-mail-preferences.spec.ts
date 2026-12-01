import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getRequestUserEmail: vi.fn(),
  mutateUserSetting: vi.fn(),
  getUserSetting: vi.fn(),
  readListSummaries: vi.fn(),
  writeListSummaries: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestUserEmail: mocks.getRequestUserEmail,
}));

vi.mock("@agent-native/core/settings", () => ({
  mutateUserSetting: mocks.mutateUserSetting,
  getUserSetting: mocks.getUserSetting,
}));

vi.mock("../server/lib/list-summaries.js", () => ({
  readListSummaries: mocks.readListSummaries,
  writeListSummaries: mocks.writeListSummaries,
  listSummariesSettings: (state: { status: string; blocked?: string }) =>
    state.blocked
      ? { listSummaries: state.status, listSummariesBlocked: state.blocked }
      : { listSummaries: state.status },
}));

import action from "./update-mail-preferences";

describe("update-mail-preferences action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRequestUserEmail.mockReturnValue("owner@example.com");
    mocks.readListSummaries.mockResolvedValue({ status: "unasked" });
    mocks.writeListSummaries.mockImplementation(async (_owner, enabled) => ({
      status: enabled ? "on" : "off",
    }));
    mocks.mutateUserSetting.mockImplementation(async (_email, _key, updater) =>
      updater({
        email: "owner@example.com",
        pinnedLabels: ["important", "travel"],
        theme: "dark",
        signature: "Best",
      }),
    );
  });

  it("rebases a stale pinned-label write against the latest stored row", async () => {
    const result = await action.run({
      pinnedLabels: ["important", "sent"],
      pinnedLabelsBase: ["important"],
      theme: "light",
      requestSource: "tab-1",
    });

    expect(mocks.mutateUserSetting).toHaveBeenCalledWith(
      "owner@example.com",
      "mail-settings",
      expect.any(Function),
      { requestSource: "tab-1" },
    );
    expect(result).toEqual(
      expect.objectContaining({
        email: "owner@example.com",
        pinnedLabels: ["important", "travel", "sent"],
        theme: "light",
      }),
    );
  });

  it("preserves existing pinned labels when updating a different field", async () => {
    mocks.mutateUserSetting.mockImplementation(async (_email, _key, fn) => {
      return fn({
        email: "owner@example.com",
        pinnedLabels: ["important", "starred"],
        theme: "dark",
      });
    });

    const result = await action.run({
      density: "compact",
      requestSource: "tab-2",
    });

    expect(result).toEqual(
      expect.objectContaining({
        pinnedLabels: ["important", "starred"],
        density: "compact",
      }),
    );
  });

  it("adds a new pin without losing an unrelated concurrent pin", async () => {
    const first = await action.run({
      pinnedLabels: ["important", "travel"],
      pinnedLabelsBase: ["important"],
      requestSource: "tab-a",
    });
    const second = await action.run({
      pinnedLabels: ["important", "sent"],
      pinnedLabelsBase: ["important"],
      requestSource: "tab-b",
    });

    expect(first.pinnedLabels).toEqual(["important", "travel"]);
    expect(second.pinnedLabels).toEqual(["important", "travel", "sent"]);
  });

  it("honors an explicit unpin while preserving a concurrent pin", async () => {
    const result = await action.run({
      pinnedLabels: [],
      pinnedLabelsBase: ["important"],
      requestSource: "tab-2",
    });

    expect(result.pinnedLabels).toEqual(["travel"]);
  });

  it("persists autocomplete without disturbing other mail preferences", async () => {
    const result = await action.run({
      autocompleteEnabled: true,
      requestSource: "tab-autocomplete",
    });

    expect(result).toEqual(
      expect.objectContaining({
        autocompleteEnabled: true,
        pinnedLabels: ["important", "travel"],
        theme: "dark",
      }),
    );
  });

  it("persists whether the All tab is visible", async () => {
    const result = await action.run({
      showAllTab: false,
      requestSource: "tab-all",
    });

    expect(result).toEqual(
      expect.objectContaining({ showAllTab: false, theme: "dark" }),
    );
  });

  it("switches a panel widget without resetting the other switches", async () => {
    mocks.mutateUserSetting.mockImplementation(async (_email, _key, updater) =>
      updater({
        email: "owner@example.com",
        theme: "dark",
        contactPanelWidgets: { notes: false, attachments: true, recent: true },
      }),
    );

    const result = await action.run({
      contactPanelWidgets: { recent: false },
      requestSource: "tab-widgets",
    });

    expect(result.contactPanelWidgets).toEqual({
      meetings: true,
      notes: false,
      attachments: true,
      recent: false,
    });
    expect(result.theme).toBe("dark");
  });

  it("stores the list summaries answer outside the preferences row", async () => {
    mocks.getUserSetting.mockResolvedValue({ email: "owner@example.com" });

    const result = await action.run({ listSummaries: "on" });

    expect(mocks.writeListSummaries).toHaveBeenCalledWith(
      "owner@example.com",
      true,
    );
    expect(mocks.mutateUserSetting).not.toHaveBeenCalled();
    expect(result).toEqual(
      expect.objectContaining({
        email: "owner@example.com",
        listSummaries: "on",
      }),
    );
  });

  it("leaves list summaries unanswered when the preferences read fails", async () => {
    mocks.getUserSetting.mockRejectedValue(new Error("database is down"));

    await expect(action.run({ listSummaries: "on" })).rejects.toThrow(
      "database is down",
    );
    expect(mocks.writeListSummaries).not.toHaveBeenCalled();
  });

  it("stores Off even when the preferences read fails", async () => {
    mocks.getUserSetting.mockRejectedValue(new Error("database is down"));

    await expect(action.run({ listSummaries: "off" })).rejects.toThrow(
      "database is down",
    );
    expect(mocks.writeListSummaries).toHaveBeenCalledWith(
      "owner@example.com",
      false,
    );
  });

  it("saves nothing when the list summaries state cannot be read", async () => {
    mocks.readListSummaries.mockRejectedValue(new Error("database is down"));

    await expect(action.run({ theme: "light" })).rejects.toThrow(
      "database is down",
    );
    expect(mocks.mutateUserSetting).not.toHaveBeenCalled();
  });

  it("reports list summaries with every other preference write", async () => {
    const result = await action.run({ theme: "light" });

    expect(mocks.writeListSummaries).not.toHaveBeenCalled();
    expect(result).toEqual(
      expect.objectContaining({ theme: "light", listSummaries: "unasked" }),
    );
  });
});
