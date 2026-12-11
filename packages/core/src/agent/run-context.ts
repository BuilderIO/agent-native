import {
  SKILL_MARKS_SETTING_KEY,
  SKILL_SWITCHES_SETTING_KEY,
} from "../resources/skill-choices.js";
import { getRequestContext } from "../server/request-context.js";
import { orgSettingKey } from "../settings/org-settings.js";
import { getSettingsRaw } from "../settings/store.js";
import { userSettingKey } from "../settings/user-settings.js";
import { agentAppModelDefaultSettingsKey } from "./app-model-defaults.js";
import { DEFAULT_AGENT_ENGINE_SETTING_KEY } from "./default-agent-engine.js";
import { AGENT_LOOP_SETTINGS_KEY } from "./loop-settings.js";

export interface RunScope {
  owner: string | undefined;
  orgId: string | undefined;
  personal: boolean;
  appId: string | undefined;
}

/**
 * What a chat turn reads before its model call, loaded together. Values are
 * as stored: a `null` setting is an absent row.
 */
export interface RunContext {
  readonly scope: Readonly<RunScope>;
  readonly settings: ReadonlyMap<string, string | null>;
}

/**
 * Every settings row a turn reads before the model call, for its scope. A key
 * missing here still reads correctly, one statement later; a key here that
 * nothing reads costs nothing extra.
 */
export function runSettingKeys(scope: RunScope): string[] {
  const { owner, orgId, personal, appId } = scope;
  const scoped = (key: string): string | undefined => {
    if (orgId) return orgSettingKey(orgId, key);
    return owner && personal ? userSettingKey(owner, key) : undefined;
  };
  return [
    DEFAULT_AGENT_ENGINE_SETTING_KEY,
    scoped(DEFAULT_AGENT_ENGINE_SETTING_KEY),
    orgId
      ? orgSettingKey(orgId, AGENT_LOOP_SETTINGS_KEY)
      : owner && userSettingKey(owner, AGENT_LOOP_SETTINGS_KEY),
    owner && userSettingKey(owner, SKILL_SWITCHES_SETTING_KEY),
    orgId && orgSettingKey(orgId, SKILL_MARKS_SETTING_KEY),
    appId ? scoped(agentAppModelDefaultSettingsKey(appId)) : undefined,
  ].filter((key): key is string => typeof key === "string" && key.length > 0);
}

/**
 * Loads the run's context for the request in scope. Reads go through the
 * stores' request caches, so the handler's own reads of the same rows are
 * answered without another statement.
 */
export async function resolveRunContext(options: {
  appId: string | undefined;
}): Promise<RunContext> {
  const request = getRequestContext();
  const scope: RunScope = {
    owner: request?.userEmail,
    orgId: request?.orgId,
    personal: request?.orgScope === "personal",
    appId: options.appId,
  };
  const settings = await getSettingsRaw(runSettingKeys(scope));
  return { scope, settings };
}
