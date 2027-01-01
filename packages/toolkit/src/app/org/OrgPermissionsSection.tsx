import { useT } from "@agent-native/core/client/i18n";
import {
  useGrantOrgPermission,
  useOrgPermissions,
  useRevokeOrgPermission,
  type OrgPermissionBinding,
  type OrgPermissionPrincipalType,
} from "@agent-native/core/client/org";
import { Skeleton } from "@agent-native/toolkit/design-system";
import { Button } from "@agent-native/toolkit/ui/button";
import { Input } from "@agent-native/toolkit/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/select";
import {
  IconBuilding,
  IconRobot,
  IconTrash,
  IconUser,
  IconUsersGroup,
} from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";

import { ErrorText } from "./TeamPrimitives.js";

function principalIcon(type: OrgPermissionPrincipalType) {
  switch (type) {
    case "org":
      return IconBuilding;
    case "group":
      return IconUsersGroup;
    case "service_principal":
      return IconRobot;
    case "user":
      return IconUser;
  }
}

function bindingKey(binding: OrgPermissionBinding): string {
  return `${binding.appId}:${binding.role}:${binding.principalType}:${binding.principalId}`;
}

export function OrgPermissionsSection() {
  const t = useT();
  const query = useOrgPermissions();
  const grant = useGrantOrgPermission();
  const revoke = useRevokeOrgPermission();

  const data = query.data;
  const catalog = useMemo(() => data?.catalog ?? [], [data?.catalog]);
  const members = useMemo(() => data?.members ?? [], [data?.members]);
  const groups = useMemo(() => data?.groups ?? [], [data?.groups]);

  const [selectedAppId, setSelectedAppId] = useState("");
  const [principalType, setPrincipalType] =
    useState<OrgPermissionPrincipalType>("user");
  const [principalId, setPrincipalId] = useState("");
  const [selectedRole, setSelectedRole] = useState("");

  const appLabels = useMemo(
    () => new Map(catalog.map((entry) => [entry.appId, entry.label])),
    [catalog],
  );

  const selectedApp = useMemo(
    () =>
      catalog.find((entry) => entry.appId === selectedAppId) ?? catalog.at(0),
    [catalog, selectedAppId],
  );

  const assignableRoles = useMemo(
    () =>
      (selectedApp ? selectedApp.relations : []).filter(
        (rel) => rel.classification === "assignable_role",
      ),
    [selectedApp],
  );

  useEffect(() => {
    if (!selectedAppId && catalog[0]) {
      setSelectedAppId(catalog[0].appId);
    }
  }, [catalog, selectedAppId]);

  const isLegacySelectedApp = selectedApp?.source === "legacy";

  useEffect(() => {
    const firstRole = assignableRoles.at(0);
    if (firstRole && !assignableRoles.some((rel) => rel.key === selectedRole)) {
      setSelectedRole(firstRole.key);
    } else if (!firstRole && selectedRole) {
      setSelectedRole("");
    }
  }, [assignableRoles, selectedRole]);

  useEffect(() => {
    if (isLegacySelectedApp && principalType !== "user") {
      setPrincipalType("user");
    }
  }, [isLegacySelectedApp, principalType]);

  useEffect(() => {
    if (!data) return;
    if (principalType === "org") {
      if (principalId !== data.orgId) setPrincipalId(data.orgId);
      return;
    }
    if (principalType === "group") {
      if (!groups.some((group) => group.id === principalId)) {
        setPrincipalId(groups[0]?.id ?? "");
      }
      return;
    }
    if (principalType === "user") {
      if (!members.some((member) => member.email === principalId)) {
        setPrincipalId(members[0]?.email ?? "");
      }
    }
  }, [data, groups, members, principalId, principalType]);

  if (query.isLoading) {
    return (
      <div className="space-y-3 px-5 py-4 sm:px-6" aria-busy="true">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (query.error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"
      >
        <p className="text-sm text-destructive">
          {t("agentChat.orgPermissions.loadFailed", {
            defaultValue: "Couldn't load role bindings.",
          })}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {t("agentChat.common.retry", { defaultValue: "Retry" })}
        </Button>
      </div>
    );
  }

  if (!data?.isAdmin) {
    return null;
  }

  const effectiveAppId = selectedApp ? selectedApp.appId : "";
  const effectivePrincipalId =
    principalType === "org" ? data.orgId : principalId.trim();
  const canGrant =
    Boolean(effectiveAppId) &&
    Boolean(selectedRole) &&
    Boolean(effectivePrincipalId) &&
    !grant.isPending;

  const handleGrant = () => {
    if (!canGrant) return;
    grant.mutate(
      {
        appId: effectiveAppId,
        role: selectedRole,
        principalType,
        principalId: effectivePrincipalId,
      },
      {
        onSuccess: () => {
          if (principalType === "service_principal") {
            setPrincipalId("");
          }
        },
      },
    );
  };

  return (
    <div>
      {catalog.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 px-5 py-4 sm:px-6">
          <Select
            value={effectiveAppId}
            onValueChange={setSelectedAppId}
            disabled={grant.isPending}
          >
            <SelectTrigger
              size="sm"
              className="w-40"
              aria-label={t("agentChat.orgPermissions.app", {
                defaultValue: "App",
              })}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {catalog.map((entry) => (
                <SelectItem key={entry.appId} value={entry.appId}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={principalType}
            onValueChange={(value) => {
              if (
                value !== "org" &&
                value !== "group" &&
                value !== "user" &&
                value !== "service_principal"
              ) {
                return;
              }
              setPrincipalType(value);
              if (value === "org") {
                setPrincipalId(data.orgId);
              } else if (value === "service_principal") {
                setPrincipalId("");
              }
            }}
            disabled={grant.isPending}
          >
            <SelectTrigger
              size="sm"
              className="w-40"
              aria-label={t("agentChat.orgPermissions.principalType", {
                defaultValue: "Principal type",
              })}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="user">
                {t("agentChat.orgPermissions.typeUser", {
                  defaultValue: "Member",
                })}
              </SelectItem>
              {!isLegacySelectedApp ? (
                <>
                  <SelectItem value="group">
                    {t("agentChat.orgPermissions.typeGroup", {
                      defaultValue: "Group",
                    })}
                  </SelectItem>
                  <SelectItem value="org">
                    {t("agentChat.orgPermissions.typeOrg", {
                      defaultValue: "Organization",
                    })}
                  </SelectItem>
                  <SelectItem value="service_principal">
                    {t("agentChat.orgPermissions.typeServicePrincipal", {
                      defaultValue: "Service principal",
                    })}
                  </SelectItem>
                </>
              ) : null}
            </SelectContent>
          </Select>

          {principalType === "org" ? (
            <span className="inline-flex h-8 items-center rounded-md border border-border bg-muted px-2.5 text-xs text-muted-foreground">
              {t("agentChat.orgPermissions.allOrgMembers", {
                defaultValue: "All organization members",
              })}
            </span>
          ) : principalType === "group" ? (
            <Select
              value={principalId}
              onValueChange={setPrincipalId}
              disabled={grant.isPending || groups.length === 0}
            >
              <SelectTrigger
                size="sm"
                className="w-44"
                aria-label={t("agentChat.orgPermissions.principal", {
                  defaultValue: "Principal",
                })}
              >
                <SelectValue
                  placeholder={t("agentChat.orgPermissions.selectGroup", {
                    defaultValue: "Select group",
                  })}
                />
              </SelectTrigger>
              <SelectContent>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : principalType === "user" ? (
            <Select
              value={principalId}
              onValueChange={setPrincipalId}
              disabled={grant.isPending || members.length === 0}
            >
              <SelectTrigger
                size="sm"
                className="w-48"
                aria-label={t("agentChat.orgPermissions.principal", {
                  defaultValue: "Principal",
                })}
              >
                <SelectValue
                  placeholder={t("agentChat.orgPermissions.selectMember", {
                    defaultValue: "Select member",
                  })}
                />
              </SelectTrigger>
              <SelectContent>
                {members.map((member) => (
                  <SelectItem key={member.email} value={member.email}>
                    {member.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={principalId}
              onChange={(event) => setPrincipalId(event.target.value)}
              placeholder={t(
                "agentChat.orgPermissions.servicePrincipalPlaceholder",
                { defaultValue: "service-name" },
              )}
              aria-label={t("agentChat.orgPermissions.principal", {
                defaultValue: "Principal",
              })}
              className="w-44"
              disabled={grant.isPending}
            />
          )}

          <Select
            value={selectedRole}
            onValueChange={setSelectedRole}
            disabled={grant.isPending || assignableRoles.length === 0}
          >
            <SelectTrigger
              size="sm"
              className="w-36"
              aria-label={t("agentChat.orgPermissions.role", {
                defaultValue: "Role",
              })}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {assignableRoles.map((role) => (
                <SelectItem key={role.key} value={role.key}>
                  {role.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            size="sm"
            disabled={!canGrant}
            onClick={handleGrant}
          >
            {t("agentChat.orgPermissions.grant", { defaultValue: "Grant" })}
          </Button>
        </div>
      ) : null}

      {data.bindings.length === 0 ? (
        <p className="border-t border-border/60 px-5 py-4 text-sm text-muted-foreground sm:px-6">
          {t("agentChat.orgPermissions.empty", {
            defaultValue: "No role bindings yet.",
          })}
        </p>
      ) : (
        <ul className="divide-y divide-border/60 border-t border-border/60">
          {data.bindings.map((binding) => {
            const Icon = principalIcon(binding.principalType);
            const appLabel = appLabels.get(binding.appId) ?? binding.appId;
            const principalDisplay =
              binding.principalType === "org"
                ? t("agentChat.orgPermissions.allOrgMembers", {
                    defaultValue: "All organization members",
                  })
                : binding.principalLabel;
            const showCount =
              binding.affectedMemberCount > 1 ||
              binding.principalType === "org" ||
              binding.principalType === "group";
            return (
              <li
                key={bindingKey(binding)}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground"
                  >
                    <Icon size={16} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {principalDisplay}
                      </span>
                      {showCount ? (
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                          {t("agentChat.orgPermissions.memberCount", {
                            count: binding.affectedMemberCount,
                            defaultValue: "{{count}} members",
                          })}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {appLabel}
                  </span>
                  <span className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs font-medium text-foreground">
                    {binding.roleLabel}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    disabled={revoke.isPending}
                    aria-label={t("agentChat.orgPermissions.revokeFor", {
                      role: binding.roleLabel,
                      principal: principalDisplay,
                      app: appLabel,
                      defaultValue:
                        "Revoke {{role}} from {{principal}} on {{app}}",
                    })}
                    onClick={() =>
                      revoke.mutate({
                        appId: binding.appId,
                        role: binding.role,
                        principalType: binding.principalType,
                        principalId: binding.principalId,
                      })
                    }
                  >
                    <IconTrash size={16} />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {grant.error || revoke.error ? (
        <div className="border-t border-border/60 px-5 py-3 sm:px-6">
          <ErrorText error={grant.error ?? revoke.error} />
        </div>
      ) : null}
    </div>
  );
}
