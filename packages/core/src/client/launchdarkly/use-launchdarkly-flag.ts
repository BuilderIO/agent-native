import { useActionQuery } from "../use-action.js";
import { useSession } from "../use-session.js";

interface GetLaunchDarklyFlagsResult {
  flags?: Record<string, unknown>;
  errors?: Record<string, string>;
}

export interface LaunchDarklyFlagStatus {
  value: boolean;
  status: "loading" | "ready" | "error";
  refetch: () => void;
}

export function useLaunchDarklyFlagStatus(
  key: string,
  defaultValue = false,
): LaunchDarklyFlagStatus {
  const { status: session } = useSession();
  const query = useActionQuery<GetLaunchDarklyFlagsResult>(
    "get-launchdarkly-flags" as never,
    { keys: [key], defaultValue } as never,
    { enabled: session === "authenticated" },
  );
  const refetch = () => void query.refetch();
  if (session === "loading")
    return { value: defaultValue, status: "loading", refetch };
  if (session === "unauthenticated")
    return { value: defaultValue, status: "ready", refetch };
  if (session !== "authenticated" || query.isError)
    return { value: defaultValue, status: "error", refetch };
  if (query.isPending)
    return { value: defaultValue, status: "loading", refetch };
  if (query.data.errors?.[key])
    return { value: defaultValue, status: "error", refetch };
  const value = query.data?.flags?.[key];
  return {
    value: typeof value === "boolean" ? value : defaultValue,
    status: "ready",
    refetch,
  };
}

export function useLaunchDarklyFlag(
  key: string,
  defaultValue = false,
): boolean {
  return useLaunchDarklyFlagStatus(key, defaultValue).value;
}

export function useLaunchDarklyFlags(
  keys: readonly string[],
  defaultValue = false,
): Record<string, boolean> {
  const { status } = useSession();
  const query = useActionQuery<GetLaunchDarklyFlagsResult>(
    "get-launchdarkly-flags" as never,
    { keys, defaultValue } as never,
    { enabled: status === "authenticated" && keys.length > 0 },
  );
  const flags = status === "authenticated" ? (query.data?.flags ?? {}) : {};
  return Object.fromEntries(
    keys.map((key) => [
      key,
      typeof flags[key] === "boolean" ? (flags[key] as boolean) : defaultValue,
    ]),
  );
}
