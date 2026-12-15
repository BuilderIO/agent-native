import { actionErrorMessage } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  filterResourceTree,
  type ResourceView,
} from "@agent-native/core/client/resources/resource-views";
import {
  resourceDownloadUrl,
  type ResourceMeta,
  type TreeNode,
} from "@agent-native/core/client/resources/use-resources";
import {
  skillMarkFor,
  useSkillChoices,
  type SkillSource,
} from "@agent-native/core/client/resources/use-skill-choices";
import { Skeleton } from "@agent-native/toolkit/design-system";
import { Alert, AlertDescription } from "@agent-native/toolkit/ui/alert";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/alert-dialog";
import { Badge } from "@agent-native/toolkit/ui/badge";
import { Button } from "@agent-native/toolkit/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@agent-native/toolkit/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@agent-native/toolkit/ui/empty";
import { Spinner } from "@agent-native/toolkit/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/tooltip";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconArrowUpRight,
  IconDots,
  IconDownload,
  IconExternalLink,
  IconInfoCircle,
  IconLock,
  IconTrash,
  type Icon,
} from "@tabler/icons-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useOrgSwitcherAppLinks } from "../org/workspace-app-links.js";
import {
  getCollectionDescriptor,
  getFileIcon,
  getLeafResources,
  type LeafResourceNode,
} from "./ResourceTree.js";
import { skillFlagText, storedSkillFlags } from "./skill-import-files.js";
import {
  RequireSkillDialog,
  SkillColumnHeadings,
  SkillRowControls,
  SkillRowNotes,
  type SkillRowChoice,
  type SkillRowContext,
} from "./SkillChoiceControls.js";

export type ResourceGroupSource = "personal" | "shared" | "workspace";

/** One group on a Settings resource page (Personal, {Org}, From Dispatch). */
export interface ResourceSettingsGroupConfig {
  /** Anchor id, so search hits and links can scroll to the group. */
  id: string;
  view: ResourceView;
  /** Scopes whose rows this group lists; more than one tags each row. */
  sources: readonly ResourceGroupSource[];
  /** Defaults to Personal, the organization name, or From Dispatch. */
  title?: string;
  /** Who the group is for, in a tooltip beside the heading. */
  description?: string | undefined;
  emptyIcon: Icon;
  emptyTitle: string;
  emptyDescription?: string;
  /**
   * The one action that fills the empty group, for viewers who can write to
   * it. While the group is empty it stands in for the heading `action`.
   */
  emptyAction?: ReactNode;
  /** Shown at the right of the group heading. */
  action?: ReactNode;
}

export interface ResourceSourceTree {
  nodes: TreeNode[];
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
}

const DISPATCH_RESOURCE_METADATA_SOURCE = "dispatch-workspace-resource";
const LOCAL_WORKSPACE_RESOURCE_METADATA_SOURCE = "local-workspace-resource";

function metadataSource(resource: ResourceMeta): string | null {
  if (!resource.metadata) return null;
  try {
    const parsed = JSON.parse(resource.metadata) as { source?: unknown };
    return typeof parsed.source === "string" ? parsed.source : null;
  } catch {
    // coercion-ok: unparseable metadata only drops the Dispatch chip; the
    // row stays read-only because only local workspace rows are writable.
    return null;
  }
}

export function isResourceRowReadOnly(
  source: ResourceGroupSource,
  resource: ResourceMeta,
  canEditOrg: boolean,
): boolean {
  if (source === "personal") return false;
  if (source === "shared") return !canEditOrg;
  return metadataSource(resource) !== LOCAL_WORKSPACE_RESOURCE_METADATA_SOURCE;
}

// The download route decodes anything else as base64, and uploads keep only a
// storage URL, so only text rows get a download item.
function isTextResource(resource: ResourceMeta): boolean {
  return (
    resource.mimeType.startsWith("text/") ||
    resource.mimeType === "application/json"
  );
}

/** Every skill file is named SKILL.md, so skills show their own name. */
export function resourceRowLabel(node: LeafResourceNode): string {
  if (node.kind === "skill") {
    return (
      node.skillMeta?.name ||
      node.resource.path.split("/").slice(-2, -1)[0] ||
      node.name
    );
  }
  return node.agentMeta?.name || node.name;
}

interface GroupRow {
  node: LeafResourceNode;
  source: ResourceGroupSource;
  readOnly: boolean;
}

const SKILL_SOURCES = {
  personal: "personal",
  shared: "organization",
  workspace: "workspace",
} as const satisfies Record<ResourceGroupSource, SkillSource>;

function skillRowChoice(row: GroupRow): SkillRowChoice {
  return {
    source: SKILL_SOURCES[row.source],
    path: row.node.resource.path,
    name: resourceRowLabel(row.node),
  };
}

export function ResourceSettingsGroups({
  groups,
  trees,
  canEditOrg,
  orgName,
  deletingId,
  onOpen,
  onRemove,
}: {
  groups: readonly ResourceSettingsGroupConfig[];
  trees: Record<ResourceGroupSource, ResourceSourceTree>;
  canEditOrg: boolean;
  orgName: string | null;
  deletingId: string | null;
  onOpen: (resource: ResourceMeta) => void;
  /** Rejects when the delete failed; the confirm stays open to say so. */
  onRemove: (resource: ResourceMeta) => Promise<void>;
}) {
  const t = useT();
  const hasWorkspaceGroup = groups.some((group) =>
    group.sources.includes("workspace"),
  );
  const dispatchLinks = useOrgSwitcherAppLinks(hasWorkspaceGroup);
  const [removing, setRemoving] = useState<GroupRow | null>(null);
  const hasSkills = groups.some((group) => group.view === "skills");
  const skillChoices = useSkillChoices({ enabled: hasSkills });
  const [requiring, setRequiring] = useState<SkillRowChoice | null>(null);
  const workspaceNodes = trees.workspace.nodes;
  // Each Dispatch skill's name, and whether it's Required, which lets it win
  // over a same-named organization skill that isn't.
  const dispatchNames = useMemo(() => {
    const names = new Map<string, boolean>();
    for (const node of getLeafResources(
      filterResourceTree(workspaceNodes, "skills"),
    )) {
      const name = resourceRowLabel(node);
      const required =
        skillMarkFor(skillChoices.choices, "workspace", node.resource.path) ===
        "required";
      names.set(name, names.get(name) === true || required);
    }
    return names;
  }, [skillChoices.choices, workspaceNodes]);
  const sharedNodes = trees.shared.nodes;
  // A Required organization or Dispatch skill is used instead of anyone's
  // own skill at the same path, or with the same name, since the agent knows
  // skills by name.
  const required = useMemo(() => {
    const paths = new Set<string>();
    const names = new Set<string>();
    for (const [nodes, source] of [
      [sharedNodes, "organization"],
      [workspaceNodes, "workspace"],
    ] as const) {
      for (const node of getLeafResources(
        filterResourceTree(nodes, "skills"),
      )) {
        const { path } = node.resource;
        if (skillMarkFor(skillChoices.choices, source, path) === "required") {
          paths.add(path);
          names.add(resourceRowLabel(node));
        }
      }
    }
    return { paths, names };
  }, [sharedNodes, skillChoices.choices, workspaceNodes]);
  const skillContext = useMemo<SkillRowContext>(
    () => ({
      state: skillChoices,
      orgName,
      dispatchNames,
      requiredPaths: required.paths,
      requiredNames: required.names,
      // The dialog says whom Required changes, so it asks for fresh counts.
      onRequire: (skill) => {
        skillChoices.refreshCounts();
        setRequiring(skill);
      },
    }),
    [dispatchNames, orgName, required, skillChoices],
  );

  const sourceLabel = (source: ResourceGroupSource) =>
    source === "personal"
      ? t("agentChat.settingsResources.personal")
      : source === "shared"
        ? orgName || t("agentChat.settingsResources.organization")
        : t("agentChat.settingsResources.fromDispatch");

  return (
    <div className="flex flex-col gap-8">
      {hasSkills && skillChoices.isError && !skillChoices.isLoaded ? (
        <Alert variant="destructive">
          <IconAlertCircle />
          <AlertDescription>
            {t("agentChat.settingsResources.skills.choicesLoadFailed")}
          </AlertDescription>
        </Alert>
      ) : null}
      {groups.map((group) => {
        const rows: GroupRow[] = group.sources.flatMap((source) =>
          getLeafResources(
            filterResourceTree(trees[source].nodes, group.view),
          ).map((node) => ({
            node,
            source,
            readOnly: isResourceRowReadOnly(source, node.resource, canEditOrg),
          })),
        );
        const isLoading = group.sources.some(
          (source) => trees[source].isLoading,
        );
        const isError = group.sources.some((source) => trees[source].isError);
        const groupReadOnly = group.sources.every(
          (source) =>
            source === "workspace" || (source === "shared" && !canEditOrg),
        );
        const isDispatch =
          group.sources.length === 1 && group.sources[0] === "workspace";
        const emptyAction = groupReadOnly ? undefined : group.emptyAction;
        const showsEmpty = rows.length === 0 && !isLoading && !isError;
        const isSkills = group.view === "skills";
        const showsSkillColumns =
          isSkills &&
          skillChoices.canMark &&
          rows.length > 0 &&
          !group.sources.includes("personal");

        return (
          <section
            key={group.id}
            id={group.id}
            data-resource-group={group.id}
            className="scroll-mt-16"
          >
            <header className="mb-2.5 flex min-h-7 items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                {group.title ?? sourceLabel(group.sources[0])}
              </h2>
              {group.description ? (
                <GroupHint hint={group.description} />
              ) : null}
              {groupReadOnly && (
                <ReadOnlyNote
                  label={t("agentChat.settingsResources.readOnly")}
                  hint={
                    isDispatch
                      ? t("agentChat.settingsResources.editInDispatch")
                      : t("agentChat.settingsResources.readOnlyHint")
                  }
                />
              )}
              <div className="ms-auto flex items-center gap-2">
                {showsEmpty && emptyAction ? null : group.action}
                {isDispatch && dispatchLinks.isWorkspace && (
                  <Button asChild variant="outline" size="xs">
                    <a
                      href={dispatchLinks.dispatchResourcesHref}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("agentChat.settingsResources.openDispatch")}
                      <IconArrowUpRight />
                    </a>
                  </Button>
                )}
              </div>
            </header>
            <div className="overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground">
              {showsSkillColumns ? <SkillColumnHeadings /> : null}
              {rows.length > 0 ? (
                <div className="divide-y divide-border/60">
                  {rows.map((row) => (
                    <ResourceSettingsRow
                      key={row.node.resource.id}
                      row={row}
                      skillContext={isSkills ? skillContext : undefined}
                      scopeLabel={
                        group.sources.length > 1
                          ? sourceLabel(row.source)
                          : undefined
                      }
                      isDeleting={deletingId === row.node.resource.id}
                      onOpen={onOpen}
                      onRemove={() => setRemoving(row)}
                    />
                  ))}
                </div>
              ) : isLoading ? (
                <ResourceRowsSkeleton />
              ) : isError ? (
                <ErrorRow
                  text={t("agentChat.settingsResources.loadFailed")}
                  onRetry={() => {
                    for (const source of group.sources) {
                      if (trees[source].isError) trees[source].retry();
                    }
                  }}
                />
              ) : (
                <SettingsEmpty
                  icon={group.emptyIcon}
                  title={group.emptyTitle}
                  description={group.emptyDescription}
                >
                  {emptyAction}
                </SettingsEmpty>
              )}
            </div>
          </section>
        );
      })}
      <RemoveResourceDialog
        row={removing}
        orgName={orgName}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        onRemove={onRemove}
      />
      {hasSkills ? (
        <RequireSkillDialog
          skill={requiring}
          context={skillContext}
          onOpenChange={(open) => {
            if (!open) setRequiring(null);
          }}
        />
      ) : null}
    </div>
  );
}

function RemoveResourceDialog({
  row,
  orgName,
  onOpenChange,
  onRemove,
}: {
  row: GroupRow | null;
  orgName: string | null;
  onOpenChange: (open: boolean) => void;
  onRemove: (resource: ResourceMeta) => Promise<void>;
}) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const resource = row?.node.resource ?? null;
  const name = resource?.path ?? "";

  useEffect(() => setFailure(null), [resource?.id]);

  const remove = async () => {
    if (!resource || pending) return;
    setPending(true);
    setFailure(null);
    try {
      await onRemove(resource);
      onOpenChange(false);
    } catch (error) {
      setFailure(
        actionErrorMessage(error) ||
          t("agentChat.settingsResources.removeFailed", { name }),
      );
    } finally {
      setPending(false);
    }
  };

  const affects =
    row?.source === "personal"
      ? t("agentChat.settingsModel.affectsYou")
      : row?.source === "shared"
        ? t("agentChat.settingsModel.affectsOrg", {
            org: orgName || t("agentChat.settingsResources.organization"),
          })
        : null;

  return (
    <AlertDialog open={row !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("agentChat.settingsResources.removeTitle", { name })}
          </AlertDialogTitle>
          {affects ? (
            <AlertDialogDescription>{affects}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        {failure ? (
          <Alert variant="destructive">
            <IconAlertCircle />
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            {t("agentChat.settingsResources.cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => void remove()}
          >
            {pending ? <Spinner /> : null}
            {pending
              ? t("agentChat.settingsResources.removing")
              : t("agentChat.settingsResources.remove")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function GroupHint({ hint }: { hint: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={hint}
          className="inline-flex items-center rounded text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <IconInfoCircle className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{hint}</TooltipContent>
    </Tooltip>
  );
}

export function ReadOnlyNote({ label, hint }: { label: string; hint: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="inline-flex items-center gap-1 rounded text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <IconLock className="size-3.5" />
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

function ResourceSettingsRow({
  row,
  scopeLabel,
  skillContext,
  isDeleting,
  onOpen,
  onRemove,
}: {
  row: GroupRow;
  scopeLabel?: string;
  /** Set on the Skills page: each row gets its switch, mark and notes. */
  skillContext?: SkillRowContext;
  isDeleting: boolean;
  onOpen: (resource: ResourceMeta) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const { node, source, readOnly } = row;
  const resource = node.resource;
  const descriptor = getCollectionDescriptor(node);
  const skill =
    skillContext && node.kind === "skill" ? skillRowChoice(row) : null;
  // The Dispatch group's description already says it reaches every app.
  const fromDispatch =
    !skill &&
    source === "workspace" &&
    metadataSource(resource) === DISPATCH_RESOURCE_METADATA_SOURCE;
  const flags = skill ? storedSkillFlags(resource.metadata) : [];

  return (
    <div
      data-resource-row={resource.path}
      className={cn(
        "flex items-center gap-3 px-5 py-4 transition-opacity sm:px-6",
        // On a narrow screen an admin's controls move under the skill's name.
        skill && "flex-wrap gap-y-2",
        isDeleting && "pointer-events-none opacity-40",
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(resource)}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 rounded-md text-start outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          skill && "min-w-40",
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted/60">
          {getFileIcon(node)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">
            {resourceRowLabel(node)}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {skill
              ? node.skillMeta?.description || resource.path
              : descriptor === resource.path
                ? resource.path
                : `${resource.path} · ${descriptor}`}
          </span>
          {skill && skillContext ? (
            <SkillRowNotes skill={skill} context={skillContext} />
          ) : null}
        </span>
      </button>
      {scopeLabel && <Badge variant="outline">{scopeLabel}</Badge>}
      {flags.length > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="outline"
              tabIndex={0}
              data-skill-flagged
              className="gap-1 border-amber-500/40 text-amber-700 dark:text-amber-300"
            >
              <IconAlertTriangle className="size-3" />
              {t("agentChat.settingsResources.skills.flagged", {
                count: flags.length,
              })}
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs space-y-1">
            <p>{t("agentChat.settingsResources.skills.flaggedHint")}</p>
            <ul className="list-disc ps-4">
              {flags.map((flag) => (
                <li key={`${flag.kind}:${flag.path}:${flag.line}`}>
                  {skillFlagText(t, flag)}
                </li>
              ))}
            </ul>
          </TooltipContent>
        </Tooltip>
      )}
      {fromDispatch && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" tabIndex={0}>
              {t("agentChat.settingsResources.allApps")}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            {t("agentChat.settingsResources.allAppsHint")}
          </TooltipContent>
        </Tooltip>
      )}
      <div
        className={
          skill ? "ml-auto flex shrink-0 items-center gap-3" : "contents"
        }
      >
        {skill && skillContext ? (
          <SkillRowControls skill={skill} context={skillContext} />
        ) : null}
        <RowMenuTrigger>
          <DropdownMenuItem onSelect={() => onOpen(resource)}>
            <IconExternalLink className="size-4" />
            {t("agentChat.settingsResources.open")}
          </DropdownMenuItem>
          {isTextResource(resource) && (
            <DropdownMenuItem asChild>
              <a
                href={resourceDownloadUrl(
                  resource.id,
                  node.kind === "skill" ? "skill-zip" : undefined,
                )}
                download
              >
                <IconDownload className="size-4" />
                {t("agentChat.settingsResources.download")}
              </a>
            </DropdownMenuItem>
          )}
          {!readOnly && !resource.inheritedFromAppDefault && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={onRemove}
            >
              <IconTrash className="size-4" />
              {t("agentChat.settingsResources.remove")}
            </DropdownMenuItem>
          )}
        </RowMenuTrigger>
      </div>
    </div>
  );
}

/** A settings row's More actions menu: a ghost icon button and its items. */
export function RowMenuTrigger({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          aria-label={t("agentChat.settingsResources.moreActions")}
        >
          <IconDots />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The empty state of a settings group or list: what's missing and the one
 * action that fills it. Rendered inside the group's card.
 */
export function SettingsEmpty({
  icon: EmptyIcon,
  title,
  description,
  children,
}: {
  icon: Icon;
  title: string;
  description?: string;
  /** The filling action, or a primary and a secondary action. */
  children?: ReactNode;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <EmptyIcon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description ? (
          <EmptyDescription>{description}</EmptyDescription>
        ) : null}
      </EmptyHeader>
      {children ? (
        <EmptyContent>
          <div className="flex flex-wrap justify-center gap-2">{children}</div>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}

/** A group that couldn't load: the message and a Retry. */
export function ErrorRow({
  text,
  onRetry,
}: {
  text: string;
  onRetry?: () => void;
}) {
  const t = useT();
  return (
    <div
      role="alert"
      className="flex items-center gap-3 px-5 py-4 text-sm sm:px-6"
    >
      <IconAlertCircle className="size-4 shrink-0 text-destructive" />
      <span className="min-w-0 flex-1 text-muted-foreground">{text}</span>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={onRetry}
        >
          {t("agentChat.common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

const SKELETON_LABEL_WIDTHS = ["w-40", "w-28"] as const;

export function ResourceRowsSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("agentChat.settingsShell.loading")}
      className="divide-y divide-border/60"
    >
      {SKELETON_LABEL_WIDTHS.map((width) => (
        <div key={width} className="flex items-center gap-3 px-5 py-4 sm:px-6">
          <Skeleton className="size-8 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className={cn("h-3.5", width)} />
            <Skeleton className="h-3 w-52 max-w-[70%]" />
          </div>
          <Skeleton className="size-8 shrink-0 rounded-md" />
        </div>
      ))}
    </div>
  );
}
