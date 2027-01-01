import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { closeDbExec } from "../db/client.js";
import {
  appOrgSettingSubkey,
  appSettingKey,
  appUserSettingSubkey,
  deleteAppOrgSetting,
  deleteAppSetting,
  deleteAppUserSetting,
  getAppOrgSetting,
  getAppSetting,
  getAppUserSetting,
  listAppOrgSettings,
  listAppSettings,
  putAppOrgSetting,
  putAppSetting,
  putAppUserSetting,
} from "./app-settings.js";
import { deleteAllOrgSettings } from "./org-settings.js";
import { getSetting } from "./store.js";

afterEach(async () => {
  await closeDbExec();
  resetAppConfigForTests();
  vi.unstubAllEnvs();
});

describe("app-scoped settings", () => {
  it("isolates app, app-user, and app-org settings across dedicated schemas in one database", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");

    defineAppConfig({ database: { schema: "app_forms" } });
    expect(appSettingKey("theme")).toBe("a:app_forms:theme");
    expect(appUserSettingSubkey("sidebar")).toBe("a:app_forms:sidebar");
    expect(appOrgSettingSubkey("webhook")).toBe("a:app_forms:webhook");

    await putAppSetting("theme", { mode: "dark" });
    await putAppSetting("other", { ok: true });
    await putAppUserSetting("alice@example.com", "sidebar", { open: true });
    await putAppOrgSetting("org_1", "webhook", {
      url: "https://forms.example",
    });
    await putAppOrgSetting("org_1", "webhook_v2", {
      url: "https://forms2.example",
    });

    // Switch active app config to app_mail on the same shared DB
    resetAppConfigForTests();
    defineAppConfig({ database: { schema: "app_mail" } });
    await putAppSetting("theme", { mode: "light" });
    await putAppUserSetting("alice@example.com", "sidebar", { open: false });
    await putAppOrgSetting("org_1", "webhook", { url: "https://mail.example" });

    expect(await getAppSetting("theme")).toEqual({ mode: "light" });
    expect(await getAppUserSetting("alice@example.com", "sidebar")).toEqual({
      open: false,
    });
    expect(await getAppOrgSetting("org_1", "webhook")).toEqual({
      url: "https://mail.example",
    });

    // Verify app_forms values are untouched and raw keys keep u:/o: prefixes
    expect(await getAppSetting("theme", { appScope: "app_forms" })).toEqual({
      mode: "dark",
    });
    expect(
      await getAppUserSetting("alice@example.com", "sidebar", {
        appScope: "app_forms",
      }),
    ).toEqual({ open: true });
    expect(
      await getAppOrgSetting("org_1", "webhook", { appScope: "app_forms" }),
    ).toEqual({ url: "https://forms.example" });
    expect(await getSetting("u:alice@example.com:a:app_forms:sidebar")).toEqual(
      { open: true },
    );
    expect(await getSetting("o:org_1:a:app_forms:webhook")).toEqual({
      url: "https://forms.example",
    });

    expect(await listAppSettings(undefined, { appScope: "app_forms" })).toEqual(
      {
        theme: { mode: "dark" },
        other: { ok: true },
      },
    );
    expect(
      await listAppOrgSettings("org_1", "webhook", { appScope: "app_forms" }),
    ).toEqual({
      webhook: { url: "https://forms.example" },
      webhook_v2: { url: "https://forms2.example" },
    });

    expect(await deleteAppSetting("theme", { appScope: "app_forms" })).toBe(
      true,
    );
    expect(
      await deleteAppUserSetting("alice@example.com", "sidebar", {
        appScope: "app_forms",
      }),
    ).toBe(true);
    expect(
      await deleteAppOrgSetting("org_1", "webhook", { appScope: "app_forms" }),
    ).toBe(true);
    // deleteAllOrgSettings still wipes remaining app-org rows under o:org_1:
    expect(await deleteAllOrgSettings("org_1")).toBeGreaterThanOrEqual(2);
    expect(await getAppOrgSetting("org_1", "webhook")).toBeNull();
  });

  it("throws loudly when no schema, app slug/id, or explicit appScope is configured", () => {
    resetAppConfigForTests();
    expect(() => appSettingKey("theme")).toThrow(
      /cannot resolve app settings scope/i,
    );
    expect(appSettingKey("theme", "custom")).toBe("a:custom:theme");
  });
});
