import type { AgentEngine } from "../agent/engine/types.js";
import { isLaunchDarklyFlagEnabled } from "../launchdarkly/evaluate.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
} from "./request-context.js";

export const AN_USER_ID_HEADER = "x-agent-native-user-id";

const AN_USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

const AN_STUDIO_FLAG_KEY = "an-studio";

export function isAnStudioFlagEnabled(actor: {
  userEmail: string | null | undefined;
  orgId: string | null | undefined;
}): Promise<boolean> {
  return isLaunchDarklyFlagEnabled(
    AN_STUDIO_FLAG_KEY,
    { userEmail: actor.userEmail ?? null, orgId: actor.orgId ?? null },
    false,
  );
}

export function isAnStudioUserId(value: string): boolean {
  return AN_USER_ID_PATTERN.test(value);
}

export interface AnStudioChatIdentity {
  email: string;
  orgId: string | null;
  anUserId: string;
}

export interface AnStudioChatUser {
  email: string;
  orgId: string | null;
}

export interface AnStudioChatHooks {
  assertWithinLimits(user: AnStudioChatUser): Promise<void>;
  recordCredits(user: AnStudioChatUser, credits: number): Promise<void>;
}

let chatHooks: AnStudioChatHooks | null = null;

export function registerAnStudioChatHooks(
  hooks: AnStudioChatHooks,
): () => void {
  chatHooks = hooks;
  return () => {
    if (chatHooks === hooks) chatHooks = null;
  };
}

export function getAnStudioChatHooks(): AnStudioChatHooks | null {
  return chatHooks;
}

async function isAnStudioFlagOnForChat(): Promise<boolean> {
  const userEmail = getRequestUserEmail();
  if (!userEmail || !getRequestContext()?.authUserId || !chatHooks) {
    return false;
  }
  return isAnStudioFlagEnabled({ userEmail, orgId: getRequestOrgId() });
}

export function isAnStudioChatActive(): Promise<boolean> {
  return isAnStudioFlagOnForChat();
}

export async function resolveAnStudioChatIdentity(): Promise<AnStudioChatIdentity | null> {
  const anUserId = getRequestContext()?.authUserId;
  const email = getRequestUserEmail();
  if (!anUserId || !email || !(await isAnStudioFlagOnForChat())) return null;
  return { email, orgId: getRequestOrgId() ?? null, anUserId };
}

const chatEngineIdentities = new WeakMap<object, AnStudioChatIdentity>();

export function tagAnStudioChatEngine(
  engine: AgentEngine,
  identity: AnStudioChatIdentity,
): void {
  chatEngineIdentities.set(engine, identity);
}

export function isAnStudioChatEngine(engine: AgentEngine): boolean {
  return chatEngineIdentities.has(engine);
}
