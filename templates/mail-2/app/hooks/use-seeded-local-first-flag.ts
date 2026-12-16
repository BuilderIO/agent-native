import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useEffect } from "react";

import { verifiedCacheOwner } from "../lib/mail-connection-cache.js";
import {
  readCachedLocalFirstFlag,
  writeCachedLocalFirstFlag,
} from "../lib/mail-local-first-cache.js";

type FlagState = ReturnType<typeof useFeatureFlagState>;

export function useSeededLocalFirstFlag(
  key: string,
  viewerId?: string | null,
): FlagState {
  const flag = useFeatureFlagState(key);
  const owner = viewerId?.trim() || verifiedCacheOwner();
  useEffect(() => {
    if (flag.status === "ready") writeCachedLocalFirstFlag(flag.enabled, owner);
  }, [flag.status, flag.enabled, owner]);
  if (flag.status === "ready") return flag;
  if (flag.status === "unavailable" && !viewerId?.trim()) return flag;
  const seeded = readCachedLocalFirstFlag(owner);
  return seeded === undefined ? flag : { status: "ready", enabled: seeded };
}
