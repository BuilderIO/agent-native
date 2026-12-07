import type { ChatFirstAppLayoutPreference } from "@agent-native/core/client/agent-chat";

import { tierWorkspaceApps } from "./workspace-app-layout";

export type AppGroupKind = "pinned" | "workspace" | "hosted";

/** Why a group shows no apps: every app is pinned, or it has none. */
export type AppGroupEmptyReason = "all-pinned" | "no-apps";

export interface AppGroup<T> {
  id: AppGroupKind;
  kind: AppGroupKind;
  label: string;
  apps: T[];
  /** Null while the group has apps. */
  emptyReason: AppGroupEmptyReason | null;
}

export interface AppGroupLabels {
  pinned: string;
  workspace: string;
  hosted: string;
}

/**
 * The app groups every surface draws (sidebar, home grid, rail, @ popover):
 * Pinned (only with a pin, in pin order), then the workspace's own apps, then
 * Agent-Native hosted apps (only when there are any). A pinned app leaves its
 * home group, which then says why it is empty.
 */
export function buildAppGroups<
  T extends { id: string; name: string; source?: string | undefined },
>(
  apps: readonly T[],
  layout: ChatFirstAppLayoutPreference,
  labels: AppGroupLabels,
): AppGroup<T>[] {
  const tiers = tierWorkspaceApps(apps, layout);
  const homeCount = (hosted: boolean) =>
    apps.filter((app) => (app.source === "builtin") === hosted).length;
  const group = (
    kind: Exclude<AppGroupKind, "pinned">,
    groupApps: T[],
  ): AppGroup<T> => ({
    id: kind,
    kind,
    label: labels[kind],
    apps: groupApps,
    emptyReason:
      groupApps.length > 0
        ? null
        : homeCount(kind === "hosted") > 0
          ? "all-pinned"
          : "no-apps",
  });

  const groups: AppGroup<T>[] = [];
  if (tiers.pinned.length > 0) {
    groups.push({
      id: "pinned",
      kind: "pinned",
      label: labels.pinned,
      apps: tiers.pinned,
      emptyReason: null,
    });
  }
  groups.push(group("workspace", tiers.apps));
  if (homeCount(true) > 0) groups.push(group("hosted", tiers.hosted));
  return groups;
}
