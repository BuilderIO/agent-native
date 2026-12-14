import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrgRole } from "@agent-native/core/client/org";
import { parseAgentProfileMetadata } from "@agent-native/core/shared";
import { APP_ACTION_MENU_CONTENT_CLASS } from "@agent-native/toolkit/app/chat/chat-first/app-open-actions";
import { AppStageBadge } from "@agent-native/toolkit/app/shared";
import { ShareButton } from "@agent-native/toolkit/app/sharing";
import {
  IconChevronDown,
  IconChevronRight,
  IconClockHour4,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconFileText,
  IconKey,
  IconShare3,
  IconSettings,
  IconTrash,
  IconUser,
  IconUsersGroup,
  IconWorld,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { cn } from "../lib/utils";
import {
  isPathMountedWorkspaceApp,
  isWorkspaceSsoApp,
  navigateToWorkspaceApp,
  shouldOpenWorkspaceAppInTopWindow,
  workspaceAppDirectHref,
  workspaceAppHref,
  workspaceAppRoute,
  workspaceAppTargetPath,
  type WorkspaceAppSummary,
} from "../lib/workspace-apps";
import { ActionQueryError } from "./action-query-error";
import { AppIcon } from "./app-icon";
import { AppKeysPanel } from "./app-keys-popover";
import { AppListRow } from "./app-list-row";
import { AppOpenActions, appOpenActionLabels } from "./app-open-actions";
import { AppPinButton } from "./app-pin-button";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Skeleton } from "./ui/skeleton";
import { Textarea } from "./ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { AppResourceEffectiveStack } from "./workspace-resource-effective-stack";

const APP_CARD_ACTION_CLASS =
  "size-7 rounded-md p-0 text-muted-foreground transition-[background-color,color] hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent data-[state=open]:text-foreground";

const APP_PREVIEW_WIDTH = 1280;
const APP_PREVIEW_HEIGHT = 800;

function appPreviewUrl(app: WorkspaceAppSummary): string | null {
  if (app.status === "pending") return null;
  const rawUrl = app.url?.trim();
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/**
 * Renders the app at desktop width and scales it to the card. The iframe is
 * inert (no pointer events, no focus, hidden from assistive tech) because the
 * card's own actions are the only interactive surface.
 */
function AppPreview({ app }: { app: WorkspaceAppSummary }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = appPreviewUrl(app);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / APP_PREVIEW_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-muted"
    >
      {src ? (
        <>
          <iframe
            src={src}
            loading="lazy"
            sandbox="allow-scripts"
            tabIndex={-1}
            onLoad={() => setLoaded(true)}
            className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
            style={{
              width: APP_PREVIEW_WIDTH,
              height: APP_PREVIEW_HEIGHT,
              transform: `scale(${scale})`,
            }}
          />
          {loaded ? null : (
            <Skeleton className="absolute inset-0 rounded-none" />
          )}
        </>
      ) : (
        <div className="flex h-full items-center justify-center">
          <AppIcon id={app.id} name={app.name} icon={app.icon} size="md" />
        </div>
      )}
    </div>
  );
}

function normalizeProfileDescription(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "");
}

function normalizeWhenToUseText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "");
}

function parseWhenToUseText(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function deferWorkspaceAppOverlayOpen(
  event: { preventDefault: () => void },
  closeMenu: () => void,
  openOverlay: () => void,
): void {
  event.preventDefault();
  closeMenu();
  if (
    typeof window !== "undefined" &&
    typeof window.requestAnimationFrame === "function"
  ) {
    window.requestAnimationFrame(() => openOverlay());
  } else {
    setTimeout(openOverlay, 0);
  }
}

function consumeWorkspaceAppOverlayFocusRestore(
  pendingOverlayRef: { current: boolean },
  event: { preventDefault: () => void },
): void {
  if (!pendingOverlayRef.current) return;
  pendingOverlayRef.current = false;
  event.preventDefault();
}

export function WorkspaceAppCard({
  app,
  className,
  isPinned = false,
  onTogglePinned,
}: {
  app: WorkspaceAppSummary;
  className?: string;
  isPinned?: boolean;
  onTogglePinned?: () => void;
}) {
  const t = useT();
  const { org, role, isLoading: orgLoading, error: orgError } = useOrgRole();
  const canEditMetadata =
    !orgLoading &&
    !orgError &&
    !!org?.orgId &&
    (role === "owner" || role === "admin");
  const href = workspaceAppHref(app);
  const directHref =
    app.status !== "pending" &&
    !isWorkspaceSsoApp(app) &&
    isPathMountedWorkspaceApp(app)
      ? workspaceAppDirectHref(
          app,
          app.isDispatch ? "/overview" : workspaceAppTargetPath(app),
        )
      : null;
  const isPending = app.status === "pending";
  const pendingLabel = app.statusLabel || "Builder branch";
  const pendingOpenLabel = t("dispatch.pages.openBuilderBranch", {
    defaultValue: "Open in Builder",
  });
  const isArchived = !!app.archived;
  const audience = app.audience ?? "internal";
  const [editOpen, setEditOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [draftName, setDraftName] = useState(app.name);
  const [draftDescription, setDraftDescription] = useState(
    normalizeProfileDescription(app.description || ""),
  );
  const [draftWhenToUse, setDraftWhenToUse] = useState(
    app.whenToUse?.join("\n") ?? "",
  );
  const draftWhenToUseValues = parseWhenToUseText(draftWhenToUse);
  const validProfile = Boolean(
    parseAgentProfileMetadata({
      ...(draftDescription.trim()
        ? { description: draftDescription.trim() }
        : {}),
      whenToUse: draftWhenToUseValues,
    }),
  );

  useEffect(() => {
    if (editOpen) return;
    setDraftName(app.name);
    setDraftDescription(normalizeProfileDescription(app.description || ""));
    setDraftWhenToUse(app.whenToUse?.join("\n") ?? "");
  }, [app.description, app.name, app.whenToUse, editOpen]);

  const archive = useActionMutation("archive-workspace-app", {
    onSuccess: () => toast.success(`Hid ${app.name} from the Apps list`),
    errorLabel: `Could not hide ${app.name}`,
  });
  const unarchive = useActionMutation("unarchive-workspace-app", {
    onSuccess: () => toast.success(`Restored ${app.name} to the Apps list`),
    errorLabel: `Could not restore ${app.name}`,
  });
  const removePending = useActionMutation("remove-pending-workspace-app", {
    onSuccess: () => toast.success(`Removed pending ${app.name}`),
    errorLabel: `Could not remove ${app.name}`,
  });
  const updateMetadata = useActionMutation("update-workspace-app-metadata", {
    onSuccess: () => {
      toast.success(`Updated ${draftName.trim() || app.name}`);
      setEditOpen(false);
    },
    errorLabel: `Could not update ${app.name}`,
  });

  const handleArchive = () => archive.mutate({ appId: app.id });
  const handleUnarchive = () => unarchive.mutate({ appId: app.id });
  const handleRemovePending = () => removePending.mutate({ appId: app.id });
  const handleMetadataSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = draftName.trim();
    if (!name) {
      toast.error("App name is required.");
      return;
    }
    const description = draftDescription.trim();
    const currentDescription = normalizeProfileDescription(
      app.description || "",
    ).trim();
    const currentWhenToUse = app.whenToUse ?? [];
    const nameChanged = name !== app.name.trim();
    const descriptionChanged = description !== currentDescription;
    const whenToUseChanged =
      draftWhenToUseValues.length !== currentWhenToUse.length ||
      draftWhenToUseValues.some(
        (example, index) => example !== currentWhenToUse[index],
      );
    if (
      !parseAgentProfileMetadata({
        ...(description ? { description } : {}),
        whenToUse: draftWhenToUseValues,
      })
    ) {
      return;
    }
    if (!nameChanged && !descriptionChanged && !whenToUseChanged) {
      setEditOpen(false);
      return;
    }
    updateMetadata.mutate({
      appId: app.id,
      ...(nameChanged ? { name } : {}),
      ...(descriptionChanged ? { description } : {}),
      ...(whenToUseChanged ? { whenToUse: draftWhenToUseValues } : {}),
    });
  };

  return (
    <>
      <AppListRow
        className={cn(
          "flex-wrap",
          !href && "opacity-60",
          isArchived && "opacity-70",
          className,
        )}
      >
        <AppPreview app={app} />
        <AppIcon id={app.id} name={app.name} icon={app.icon} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold text-foreground">
              {app.name}
            </h3>
            <AppStageBadge appId={app.id} />
          </div>
          {app.description || isPending ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {app.description || pendingLabel}
            </p>
          ) : null}
          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            {isPending ? (
              <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                <IconClockHour4 size={12} />
                <span className="truncate">{pendingLabel}</span>
              </span>
            ) : null}
            {isArchived ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                <IconEyeOff size={12} />
                Hidden
              </span>
            ) : null}
            {audience === "public" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
                <IconWorld size={12} />
                Public
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onTogglePinned ? (
            <AppPinButton
              appId={app.id}
              name={app.name}
              pinned={isPinned}
              onToggle={onTogglePinned}
            />
          ) : null}
          <WorkspaceAppOpenActions
            app={app}
            href={directHref ?? href}
            openDirectly={Boolean(
              directHref && shouldOpenWorkspaceAppInTopWindow(),
            )}
            pendingOpenLabel={pendingOpenLabel}
          />
          <WorkspaceAppSettings
            app={app}
            canEditMetadata={canEditMetadata}
            isArchived={isArchived}
            isPending={isPending}
            onEdit={() => setEditOpen(true)}
            onKeys={() => setKeysOpen(true)}
            onResources={() => setResourcesOpen(true)}
            onArchive={handleArchive}
            onUnarchive={handleUnarchive}
            onRemovePending={handleRemovePending}
            labels={{
              createdBy: t("agents.dashboardMetadataCreatedBy"),
              owner: t("dispatch.pages.appMetadataOwner"),
              teams: t("dispatch.pages.appMetadataTeams"),
              share: t("share.share", { defaultValue: "Share" }),
            }}
          />
        </div>
      </AppListRow>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit app details</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleMetadataSubmit}>
            <div className="space-y-2">
              <Label htmlFor={`app-name-${app.id}`}>Name</Label>
              <Input
                id={`app-name-${app.id}`}
                value={draftName}
                maxLength={120}
                onChange={(event) => setDraftName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`app-description-${app.id}`}>Description</Label>
              <Textarea
                id={`app-description-${app.id}`}
                value={draftDescription}
                maxLength={1000}
                rows={4}
                onChange={(event) =>
                  setDraftDescription(
                    normalizeProfileDescription(event.target.value),
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`app-when-to-use-${app.id}`}>
                {t("dispatch.pages.appProfileWhenToUse", {
                  defaultValue: "When to use",
                })}
              </Label>
              <Textarea
                id={`app-when-to-use-${app.id}`}
                value={draftWhenToUse}
                aria-invalid={!validProfile}
                rows={3}
                placeholder={t(
                  "dispatch.pages.appProfileWhenToUsePlaceholder",
                  {
                    defaultValue: "One example request per line",
                  },
                )}
                onChange={(event) =>
                  setDraftWhenToUse(normalizeWhenToUseText(event.target.value))
                }
              />
              <p className="text-xs text-muted-foreground">
                {t("dispatch.pages.appProfileWhenToUseHint", {
                  defaultValue:
                    "Add up to 6 examples, with no more than 140 characters each.",
                })}
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateMetadata.isPending || !validProfile}
              >
                {updateMetadata.isPending ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={keysOpen} onOpenChange={setKeysOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Manage keys for {app.name}</DialogTitle>
            <DialogDescription>
              Choose which workspace credentials this app can use.
            </DialogDescription>
          </DialogHeader>
          <AppKeysPanel appId={app.id} appName={app.name} />
          <DialogFooter>
            <Button type="button" onClick={() => setKeysOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AppResourcesDialog
        app={app}
        open={resourcesOpen}
        onOpenChange={setResourcesOpen}
      />
    </>
  );
}

function WorkspaceAppOpenActions({
  app,
  href,
  openDirectly,
  pendingOpenLabel,
}: {
  app: WorkspaceAppSummary;
  href: string | null;
  openDirectly: boolean;
  pendingOpenLabel: string;
}) {
  const t = useT();
  const navigate = useNavigate();
  const appRoute = workspaceAppRoute(app.id);
  const isPending = app.status === "pending";

  if (isPending) {
    return href ? (
      <Button asChild size="sm" variant="outline">
        <a href={href} target="_blank" rel="noreferrer">
          {pendingOpenLabel}
        </a>
      </Button>
    ) : (
      <Button size="sm" variant="outline" disabled>
        {pendingOpenLabel}
      </Button>
    );
  }

  if (!href) {
    return (
      <Button size="sm" variant="outline" disabled>
        {t("dispatch.pages.openApp", { defaultValue: "Open" })}
      </Button>
    );
  }

  return (
    <AppOpenActions
      name={app.name}
      href={href}
      showNewTabOption
      labels={appOpenActionLabels(t, app.name)}
      onOpen={() => {
        if (openDirectly && navigateToWorkspaceApp(href)) return;
        void navigate(appRoute);
      }}
    />
  );
}

type WorkspaceAppMetadataLabels = {
  createdBy: string;
  owner: string;
  teams: string;
  share: string;
};

function WorkspaceAppSettings({
  app,
  canEditMetadata,
  isArchived,
  isPending,
  onEdit,
  onKeys,
  onResources,
  onArchive,
  onUnarchive,
  onRemovePending,
  labels,
}: {
  app: WorkspaceAppSummary;
  canEditMetadata: boolean;
  isArchived: boolean;
  isPending: boolean;
  onEdit: () => void;
  onKeys: () => void;
  onResources: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onRemovePending: () => void;
  labels: WorkspaceAppMetadataLabels;
}) {
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);
  const pendingShareOverlayRef = useRef(false);

  const handleShareOpenChange = (open: boolean) => {
    setShareOpen(open);
    if (open) return;

    const restoreSettingsFocus = () => settingsTriggerRef.current?.focus();
    if (
      typeof window !== "undefined" &&
      typeof window.requestAnimationFrame === "function"
    ) {
      window.requestAnimationFrame(restoreSettingsFocus);
    } else {
      setTimeout(restoreSettingsFocus, 0);
    }
  };

  return (
    <>
      <DropdownMenu open={settingsOpen} onOpenChange={setSettingsOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                ref={settingsTriggerRef}
                aria-label={`Settings for ${app.name}`}
                className={APP_CARD_ACTION_CLASS}
              >
                <IconSettings size={15} />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>App settings</TooltipContent>
        </Tooltip>
        <DropdownMenuContent
          align="end"
          className={cn(APP_ACTION_MENU_CONTENT_CLASS, "min-w-max")}
          onCloseAutoFocus={(event) =>
            consumeWorkspaceAppOverlayFocusRestore(
              pendingShareOverlayRef,
              event,
            )
          }
        >
          {canEditMetadata ? (
            <DropdownMenuItem onSelect={onEdit}>
              <IconEdit size={14} aria-hidden="true" />
              Edit details
            </DropdownMenuItem>
          ) : null}
          {!isPending ? (
            <DropdownMenuItem
              onSelect={(event) =>
                deferWorkspaceAppOverlayOpen(
                  event,
                  () => {
                    pendingShareOverlayRef.current = true;
                    setSettingsOpen(false);
                  },
                  () => setShareOpen(true),
                )
              }
            >
              <IconShare3 size={14} aria-hidden="true" />
              {labels.share}
            </DropdownMenuItem>
          ) : null}
          {!isPending && !isArchived ? (
            <>
              <DropdownMenuItem onSelect={onKeys}>
                <IconKey size={14} aria-hidden="true" />
                Manage keys
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onResources}>
                <IconFileText size={14} aria-hidden="true" />
                Agent resources
              </DropdownMenuItem>
            </>
          ) : null}
          {isPending ? (
            <DropdownMenuItem
              onSelect={onRemovePending}
              className="text-destructive focus:text-destructive"
            >
              <IconTrash size={14} aria-hidden="true" />
              Remove from list
            </DropdownMenuItem>
          ) : isArchived ? (
            <DropdownMenuItem onSelect={onUnarchive}>
              <IconEye size={14} aria-hidden="true" />
              Restore to list
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={onArchive}>
              <IconEyeOff size={14} aria-hidden="true" />
              Hide from list
            </DropdownMenuItem>
          )}
          <WorkspaceAppMetadata app={app} labels={labels} />
        </DropdownMenuContent>
      </DropdownMenu>
      {!isPending && shareOpen ? (
        <ShareButton
          resourceType="workspace-app"
          resourceId={app.id}
          resourceTitle={app.name}
          defaultOpen
          onOpenChange={handleShareOpenChange}
          triggerClassName="sr-only"
        />
      ) : null}
    </>
  );
}

function WorkspaceAppMetadata({
  app,
  labels,
}: {
  app: WorkspaceAppSummary;
  labels: WorkspaceAppMetadataLabels;
}) {
  const trackedText = (value: string | null | undefined): string | null => {
    const normalized = value?.trim();
    return normalized && normalized.toLowerCase() !== "not tracked"
      ? normalized
      : null;
  };
  const rows: Array<{
    id: string;
    icon: typeof IconUser;
    label: string;
    value: string;
  }> = [];

  const createdBy = trackedText(app.createdBy);
  if (createdBy) {
    rows.push({
      id: "created-by",
      icon: IconUser,
      label: labels.createdBy,
      value: createdBy,
    });
  }
  const owner = trackedText(app.owner);
  if (owner) {
    rows.push({
      id: "owner",
      icon: IconUser,
      label: labels.owner,
      value: owner,
    });
  }
  const teams = app.teams
    ?.map(trackedText)
    .filter((team): team is string => Boolean(team))
    .join(", ");
  if (teams) {
    rows.push({
      id: "teams",
      icon: IconUsersGroup,
      label: labels.teams,
      value: teams,
    });
  }

  if (rows.length === 0) return null;

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel className="font-normal">
        <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          {rows.map((row) => (
            <WorkspaceAppMetadataRow key={row.id} {...row} />
          ))}
        </div>
      </DropdownMenuLabel>
    </>
  );
}

function WorkspaceAppMetadataRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof IconUser;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-1.5">
      <Icon className="mt-0.5 h-3 w-3 shrink-0" />
      <span className="shrink-0">{label}</span>
      <span className="min-w-0 truncate text-foreground/80">{value}</span>
    </div>
  );
}

function AppResourcesDialog({
  app,
  open,
  onOpenChange,
}: {
  app: WorkspaceAppSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [inspectedResourceId, setInspectedResourceId] = useState<string | null>(
    null,
  );
  const query = useActionQuery(
    "list-workspace-resources-for-app",
    { appId: app.id },
    { enabled: open },
  );
  const { data, isLoading } = query;

  const resources = ((data as any)?.resources ?? []) as any[];
  const counts = (data as any)?.counts;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) setInspectedResourceId(null);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{app.name} agent resources</DialogTitle>
          <DialogDescription>
            Workspace-scope agent resources are inherited at runtime. App shared
            and personal resources can override them locally.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            All-app agent resources live once at workspace scope and are read by
            each app agent when it builds context. Nothing is copied into this
            app.
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{counts?.total ?? 0} total</Badge>
            <Badge variant="outline">
              {counts?.workspace ?? counts?.global ?? 0} workspace
            </Badge>
            <Badge variant="outline">{counts?.granted ?? 0} granted</Badge>
            <Badge variant="outline">
              {counts?.autoLoaded ?? 0} auto-loaded
            </Badge>
          </div>

          {query.isError ? (
            <ActionQueryError
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          ) : isLoading ? (
            <div className="space-y-2">
              <div className="h-14 rounded-lg border bg-muted/30" />
              <div className="h-14 rounded-lg border bg-muted/30" />
              <div className="h-14 rounded-lg border bg-muted/30" />
            </div>
          ) : resources.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No workspace or granted resources are visible to this app yet.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {resources.map((resource) => {
                const inspected = inspectedResourceId === resource.id;
                return (
                  <div
                    key={resource.id}
                    className="rounded-lg border px-3 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {resource.name}
                          </span>
                          <Badge variant="secondary">{resource.kind}</Badge>
                          <Badge variant="outline">
                            {resource.source === "workspace"
                              ? "All apps"
                              : "Granted"}
                          </Badge>
                          {resource.autoLoaded ? (
                            <Badge variant="outline">Auto-loaded</Badge>
                          ) : null}
                        </div>
                        <div className="mt-1 truncate font-mono text-xs text-muted-foreground">
                          {resource.path}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {resource.source === "grant" ? (
                          <div className="text-right text-[11px] text-muted-foreground">
                            Selected grant
                          </div>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={(event) => {
                            event.stopPropagation();
                            setInspectedResourceId(
                              inspected ? null : resource.id,
                            );
                          }}
                        >
                          {inspected ? (
                            <IconChevronDown size={14} className="mr-1" />
                          ) : (
                            <IconChevronRight size={14} className="mr-1" />
                          )}
                          Stack
                        </Button>
                      </div>
                    </div>

                    {resource.description ? (
                      <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                        {resource.description}
                      </p>
                    ) : null}

                    {inspected ? (
                      <AppResourceEffectiveStack
                        appId={app.id}
                        resource={resource}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
