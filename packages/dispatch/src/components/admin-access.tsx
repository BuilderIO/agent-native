import { useT } from "@agent-native/core/client/i18n";
import { useAppPermissions, useOrg } from "@agent-native/core/client/org";
import { IconLock } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { dispatchAccessDescriptor } from "../shared/app-roles";
import { ActionQueryError } from "./action-query-error";
import { DispatchShell } from "./dispatch-shell";
import { Skeleton } from "./ui/skeleton";

export type DispatchAdminAccess =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "admin" }
  | { status: "member" };

/**
 * Mirrors `authorizeDispatchAdmin`: organization owners and admins, holders of
 * the Dispatch `administer` permission, or a solo workspace. The server stays
 * the authority; this only keeps admin controls and their queries off screen.
 */
export function useDispatchAdminAccess(): DispatchAdminAccess {
  const orgQuery = useOrg();
  const org = orgQuery.data;
  const orgAdmin =
    !!org && (!org.orgId || org.role === "owner" || org.role === "admin");
  const appAccess = useAppPermissions(
    org && !orgAdmin ? dispatchAccessDescriptor.appId : undefined,
  );

  // React Query keeps data when a background refetch fails; an admin already
  // confirmed by cached data must not be unmounted mid-edit.
  if (orgAdmin || (org && appAccess.can("administer"))) {
    return { status: "admin" };
  }
  if (!org && orgQuery.error) return { status: "error", error: orgQuery.error };
  if (orgQuery.isLoading) return { status: "loading" };
  if (!org) return { status: "member" };
  if (appAccess.error) return { status: "error", error: appAccess.error };
  if (appAccess.isLoading) return { status: "loading" };
  return { status: "member" };
}

/** The queries `useDispatchAdminAccess` reads, and nothing else. */
const ADMIN_ACCESS_QUERY_KEYS = [
  ["org-me"],
  ["org-app-roles"],
  ["action", "list-app-permissions"],
] as const;

export function DispatchAdminGate({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const access = useDispatchAdminAccess();
  if (access.status === "admin") return <>{children}</>;

  return (
    <DispatchShell title={title}>
      {access.status === "loading" ? (
        <div className="space-y-3" data-testid="dispatch-admin-gate-loading">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-48 rounded-lg" />
        </div>
      ) : access.status === "error" ? (
        <AdminAccessError error={access.error} />
      ) : (
        <AdminAccessRestricted />
      )}
    </DispatchShell>
  );
}

function AdminAccessError({ error }: { error: unknown }) {
  const queryClient = useQueryClient();
  return (
    <ActionQueryError
      error={error}
      onRetry={() =>
        Promise.all(
          ADMIN_ACCESS_QUERY_KEYS.map((queryKey) =>
            queryClient.invalidateQueries({ queryKey }),
          ),
        )
      }
    />
  );
}

function AdminAccessRestricted() {
  const t = useT();
  return (
    <div className="rounded-2xl border border-dashed px-6 py-12 text-center">
      <IconLock size={32} className="mx-auto text-muted-foreground/50" />
      <h3 className="mt-3 text-sm font-medium text-foreground">
        {t("dispatch.pages.adminAccessRequired", {
          defaultValue: "Admin access required",
        })}
      </h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        {t("dispatch.pages.adminAccessRequiredDescription", {
          defaultValue:
            "Only workspace admins and Dispatch admins can open this page.",
        })}
      </p>
    </div>
  );
}
