import {
  useAppCapabilities,
  useAppPermissions,
} from "@agent-native/core/client/org";
import type { ReactNode } from "react";

export function RequirePermission({
  appId,
  permission,
  children,
  fallback = null,
  loadingFallback,
}: {
  appId: string | undefined;
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
  loadingFallback?: ReactNode;
}) {
  const capabilities = useAppCapabilities(appId);
  const access = useAppPermissions(appId);

  if (capabilities.isLoading) {
    return loadingFallback ?? fallback;
  }
  if (capabilities.error) {
    return fallback;
  }
  if (capabilities.hasCatalogEntry) {
    return capabilities.can(permission) ? children : fallback;
  }
  if (access.isLoading) {
    return loadingFallback ?? fallback;
  }
  return access.can(permission) ? children : fallback;
}
