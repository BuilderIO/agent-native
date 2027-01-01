import { getAppConfig } from "../app-config/index.js";
import { DEFAULT_DB_SCHEMA } from "../db/schema-name.js";
import {
  deleteOrgSetting,
  getOrgSetting,
  getOrgSettingEntry,
  listOrgSettings,
  mutateOrgSetting,
  putOrgSetting,
} from "./org-settings.js";
import {
  deleteSetting,
  getSetting,
  getSettingEntry,
  listSettingsByPrefix,
  mutateSetting,
  putSetting,
  type OrgSettingWriteOptions,
  type SettingEntry,
  type StoreMutationOptions,
  type StoreReadOptions,
  type StoreWriteOptions,
  type UserSettingMutationOptions,
  type UserSettingWriteOptions,
} from "./store.js";
import {
  deleteUserSetting,
  getUserSetting,
  getUserSettingEntry,
  mutateUserSetting,
  putUserSetting,
} from "./user-settings.js";

const APP_PREFIX_RE = /^a:([^:]+):(.+)$/;

export interface AppScopeOption {
  /** Override the app namespace (defaults to database.schema, then app.slug/id). */
  appScope?: string;
}

export function resolveAppSettingsScope(explicitScope?: string): string {
  const override = explicitScope?.trim();
  if (override) return encodeURIComponent(override);
  const config = getAppConfig();
  if (config.database.schema !== DEFAULT_DB_SCHEMA) {
    return encodeURIComponent(config.database.schema);
  }
  const fallback = config.app.slug ?? config.app.id;
  if (!fallback) {
    throw new Error(
      "Cannot resolve app settings scope: configure database.schema, app.slug, app.id, or pass appScope explicitly.",
    );
  }
  return encodeURIComponent(fallback);
}

/** The row key `getAppSetting` reads for `key`. */
export function appSettingKey(key: string, appScope?: string): string {
  return `a:${resolveAppSettingsScope(appScope)}:${key}`;
}

/** The user-setting subkey `getAppUserSetting` stores under `u:<email>:`. */
export function appUserSettingSubkey(key: string, appScope?: string): string {
  return appSettingKey(key, appScope);
}

/** The org-setting subkey `getAppOrgSetting` stores under `o:<orgId>:`. */
export function appOrgSettingSubkey(key: string, appScope?: string): string {
  return appSettingKey(key, appScope);
}

export async function getAppSetting(
  key: string,
  options?: StoreReadOptions & AppScopeOption,
): Promise<Record<string, unknown> | null> {
  return getSetting(appSettingKey(key, options?.appScope), options);
}

export async function getAppSettingEntry(
  key: string,
  options?: StoreReadOptions & AppScopeOption,
): Promise<SettingEntry> {
  return getSettingEntry(appSettingKey(key, options?.appScope), options);
}

export async function putAppSetting(
  key: string,
  value: Record<string, unknown>,
  options?: StoreWriteOptions & AppScopeOption,
): Promise<void> {
  return putSetting(appSettingKey(key, options?.appScope), value, options);
}

export async function mutateAppSetting(
  key: string,
  updater: (
    current: Record<string, unknown> | null,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>,
  options?: StoreMutationOptions & AppScopeOption,
): Promise<Record<string, unknown>> {
  return mutateSetting(appSettingKey(key, options?.appScope), updater, options);
}

export async function deleteAppSetting(
  key: string,
  options?: StoreWriteOptions & AppScopeOption,
): Promise<boolean> {
  return deleteSetting(appSettingKey(key, options?.appScope), options);
}

export async function listAppSettings(
  subPrefix?: string,
  options?: { limit?: number } & AppScopeOption,
): Promise<Record<string, Record<string, unknown>>> {
  const scope = resolveAppSettingsScope(options?.appScope);
  const scoped = await listSettingsByPrefix(
    `a:${scope}:${subPrefix ?? ""}`,
    options,
  );
  const out: Record<string, Record<string, unknown>> = {};
  for (const { key: fullKey, value } of scoped) {
    const match = APP_PREFIX_RE.exec(fullKey);
    if (!match || match[1] !== scope) continue;
    const key = match[2];
    if (!key || (subPrefix && !key.startsWith(subPrefix))) continue;
    out[key] = value;
  }
  return out;
}

export async function getAppUserSetting(
  email: string,
  key: string,
  options?: StoreReadOptions & AppScopeOption,
): Promise<Record<string, unknown> | null> {
  return getUserSetting(
    email,
    appUserSettingSubkey(key, options?.appScope),
    options,
  );
}

export async function getAppUserSettingEntry(
  email: string,
  key: string,
  options?: StoreReadOptions & AppScopeOption,
): Promise<SettingEntry> {
  return getUserSettingEntry(
    email,
    appUserSettingSubkey(key, options?.appScope),
    options,
  );
}

export async function putAppUserSetting(
  email: string,
  key: string,
  value: Record<string, unknown>,
  options?: UserSettingWriteOptions & AppScopeOption,
): Promise<void> {
  return putUserSetting(
    email,
    appUserSettingSubkey(key, options?.appScope),
    value,
    options,
  );
}

export async function mutateAppUserSetting(
  email: string,
  key: string,
  updater: (
    current: Record<string, unknown> | null,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>,
  options?: UserSettingMutationOptions & AppScopeOption,
): Promise<Record<string, unknown>> {
  return mutateUserSetting(
    email,
    appUserSettingSubkey(key, options?.appScope),
    updater,
    options,
  );
}

export async function deleteAppUserSetting(
  email: string,
  key: string,
  options?: UserSettingWriteOptions & AppScopeOption,
): Promise<boolean> {
  return deleteUserSetting(
    email,
    appUserSettingSubkey(key, options?.appScope),
    options,
  );
}

export async function getAppOrgSetting(
  orgId: string,
  key: string,
  options?: StoreReadOptions & AppScopeOption,
): Promise<Record<string, unknown> | null> {
  return getOrgSetting(
    orgId,
    appOrgSettingSubkey(key, options?.appScope),
    options,
  );
}

export async function getAppOrgSettingEntry(
  orgId: string,
  key: string,
  options?: StoreReadOptions & AppScopeOption,
): Promise<SettingEntry> {
  return getOrgSettingEntry(
    orgId,
    appOrgSettingSubkey(key, options?.appScope),
    options,
  );
}

export async function putAppOrgSetting(
  orgId: string,
  key: string,
  value: Record<string, unknown>,
  options?: OrgSettingWriteOptions & AppScopeOption,
): Promise<void> {
  return putOrgSetting(
    orgId,
    appOrgSettingSubkey(key, options?.appScope),
    value,
    options,
  );
}

export async function mutateAppOrgSetting(
  orgId: string,
  key: string,
  updater: (
    current: Record<string, unknown> | null,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>,
  options?: OrgSettingMutationOptionsFallback & AppScopeOption,
): Promise<Record<string, unknown>> {
  return mutateOrgSetting(
    orgId,
    appOrgSettingSubkey(key, options?.appScope),
    updater,
    options,
  );
}

type OrgSettingMutationOptionsFallback = OrgSettingWriteOptions;

export async function deleteAppOrgSetting(
  orgId: string,
  key: string,
  options?: OrgSettingWriteOptions & AppScopeOption,
): Promise<boolean> {
  return deleteOrgSetting(
    orgId,
    appOrgSettingSubkey(key, options?.appScope),
    options,
  );
}

export async function listAppOrgSettings(
  orgId: string,
  subPrefix?: string,
  options?: { limit?: number } & AppScopeOption,
): Promise<Record<string, Record<string, unknown>>> {
  const scopePrefix = appOrgSettingSubkey("", options?.appScope);
  const rows = await listOrgSettings(
    orgId,
    `${scopePrefix}${subPrefix ?? ""}`,
    options,
  );
  const out: Record<string, Record<string, unknown>> = {};
  for (const [fullSubkey, value] of Object.entries(rows)) {
    if (!fullSubkey.startsWith(scopePrefix)) continue;
    out[fullSubkey.slice(scopePrefix.length)] = value;
  }
  return out;
}
