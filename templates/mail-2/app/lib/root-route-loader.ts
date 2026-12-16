import {
  getAppConfig,
  resolveAppHomePath,
} from "@agent-native/core/app-config";
import { signInLandingLoader } from "@agent-native/core/client/sign-in-landing";

export function mail2RootRouteLoader(request?: Request) {
  const config = getAppConfig();
  const appsJson = config.workspace?.appsJson;
  // Forward the resolved app config as a whole, never a rebuilt subset: the
  // resolver is part of the contract that reads it, and a hand-built subset
  // silently drops any field the resolver starts to use later. The single
  // assertion below exists only because `exactOptionalPropertyTypes` does not
  // admit a config whose optional keys may be explicitly `undefined`; the
  // resolver reads `homePath` and `workspaceId` and nothing else.
  const appRoute = config.app as Parameters<typeof resolveAppHomePath>[0];
  return signInLandingLoader(
    resolveAppHomePath(
      appRoute,
      appsJson === undefined ? undefined : { appsJson },
    ),
    request,
  );
}
