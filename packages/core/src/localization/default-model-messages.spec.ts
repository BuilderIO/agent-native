import { describe, expect, it, vi } from "vitest";

const resolveUserLocaleMock = vi.hoisted(() => vi.fn());

vi.mock("./user-locale.js", () => ({
  resolveUserLocale: resolveUserLocaleMock,
}));

import {
  DEFAULT_MODEL_MESSAGES,
  defaultModelMessagesForUser,
} from "./default-model-messages.js";

describe("defaultModelMessagesForUser", () => {
  it("returns the messages for the locale resolved for the user", async () => {
    resolveUserLocaleMock.mockResolvedValue("de-DE");

    await expect(defaultModelMessagesForUser("a@b.test")).resolves.toBe(
      DEFAULT_MODEL_MESSAGES["de-DE"],
    );
    expect(resolveUserLocaleMock).toHaveBeenCalledWith("a@b.test");
  });

  it("resolves a locale when there is no user", async () => {
    resolveUserLocaleMock.mockResolvedValue("ja-JP");

    await expect(defaultModelMessagesForUser()).resolves.toBe(
      DEFAULT_MODEL_MESSAGES["ja-JP"],
    );
    expect(resolveUserLocaleMock).toHaveBeenCalledWith(undefined);
  });
});
