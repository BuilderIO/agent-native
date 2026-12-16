import { OptionalPeerDependencyError } from "../shared/optional-peer.js";
import { getLaunchDarklyClient } from "./client.js";
import { buildLaunchDarklyContext, type LaunchDarklyActor } from "./context.js";

export async function getLaunchDarklyVariation<T>(
  flagKey: string,
  actor: LaunchDarklyActor,
  defaultValue: T,
): Promise<T> {
  try {
    const client = await getLaunchDarklyClient();
    if (!client) return defaultValue;
    const context = buildLaunchDarklyContext(actor);
    return (await client.variation(flagKey, context, defaultValue)) as T;
  } catch (error) {
    if (error instanceof OptionalPeerDependencyError) throw error;
    console.warn(`[launchdarkly] failed to evaluate flag "${flagKey}"`, error);
    return defaultValue;
  }
}

export async function isLaunchDarklyFlagEnabled(
  flagKey: string,
  actor: LaunchDarklyActor,
  defaultValue = false,
): Promise<boolean> {
  try {
    const client = await getLaunchDarklyClient();
    if (!client) return defaultValue;
    const context = buildLaunchDarklyContext(actor);
    return await client.boolVariation(flagKey, context, defaultValue);
  } catch (error) {
    if (error instanceof OptionalPeerDependencyError) throw error;
    console.warn(`[launchdarkly] failed to evaluate flag "${flagKey}"`, error);
    return defaultValue;
  }
}

export async function readLaunchDarklyFlag(
  flagKey: string,
  actor: LaunchDarklyActor,
  defaultValue = false,
): Promise<boolean> {
  const client = await getLaunchDarklyClient();
  if (!client) return defaultValue;
  const detail = await client.boolVariationDetail(
    flagKey,
    buildLaunchDarklyContext(actor),
    defaultValue,
  );
  if (
    detail.reason?.kind === "ERROR" &&
    detail.reason.errorKind !== "FLAG_NOT_FOUND"
  )
    throw new Error(
      `LaunchDarkly could not evaluate "${flagKey}": ${detail.reason.errorKind}`,
    );
  return detail.value;
}

export async function getAllLaunchDarklyFlags(
  actor: LaunchDarklyActor,
): Promise<Record<string, unknown>> {
  try {
    const client = await getLaunchDarklyClient();
    if (!client) return {};
    const context = buildLaunchDarklyContext(actor);
    const state = await client.allFlagsState(context);
    return state.valid ? state.allValues() : {};
  } catch (error) {
    if (error instanceof OptionalPeerDependencyError) throw error;
    console.warn("[launchdarkly] failed to evaluate all flags", error);
    return {};
  }
}
