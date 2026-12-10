import { beforeEach, describe, expect, it, vi } from "vitest";

const getUserSettingMock = vi.hoisted(() => vi.fn());
const getRequestLocaleMock = vi.hoisted(() => vi.fn());

vi.mock("../settings/user-settings.js", () => ({
  getUserSetting: getUserSettingMock,
}));

vi.mock("../server/request-context.js", () => ({
  getRequestLocale: getRequestLocaleMock,
}));

import { resolveUserLocale } from "./user-locale.js";

describe("resolveUserLocale", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserSettingMock.mockResolvedValue(null);
    getRequestLocaleMock.mockReturnValue(undefined);
  });

  it("prefers the locale the user pinned over the requesting browser", async () => {
    getUserSettingMock.mockResolvedValue({ locale: "fr-FR" });
    getRequestLocaleMock.mockReturnValue("de-DE");

    await expect(resolveUserLocale("a@b.test")).resolves.toBe("fr-FR");
  });

  it("never lets the request locale override a pinned locale", async () => {
    getUserSettingMock.mockResolvedValue({ locale: "it-IT" });
    getRequestLocaleMock.mockReturnValue("de-DE");

    await expect(resolveUserLocale("a@b.test")).resolves.toBe("en-US");
  });

  it("maps a pinned regional variant to its built-in locale", async () => {
    getUserSettingMock.mockResolvedValue({ locale: "es-MX" });
    getRequestLocaleMock.mockReturnValue("de-DE");

    await expect(resolveUserLocale("a@b.test")).resolves.toBe("es-ES");
  });

  it("follows the requesting UI when the preference is system", async () => {
    getUserSettingMock.mockResolvedValue({ locale: "system" });
    getRequestLocaleMock.mockReturnValue("de-DE");

    await expect(resolveUserLocale("a@b.test")).resolves.toBe("de-DE");
  });

  it("uses the request locale when there is no user", async () => {
    getRequestLocaleMock.mockReturnValue("ja-JP");

    await expect(resolveUserLocale()).resolves.toBe("ja-JP");
    expect(getUserSettingMock).not.toHaveBeenCalled();
  });

  it("falls back to English with no preference and no request locale", async () => {
    await expect(resolveUserLocale("a@b.test")).resolves.toBe("en-US");
  });

  it("surfaces a settings read failure instead of guessing a locale", async () => {
    getUserSettingMock.mockRejectedValue(new Error("settings unavailable"));

    await expect(resolveUserLocale("a@b.test")).rejects.toThrow(
      "settings unavailable",
    );
  });
});
