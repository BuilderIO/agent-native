import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { withBuilderUtmTrackingParams } from "@agent-native/core/shared";
import {
  BuilderConnectPopover,
  useBuilderConnectFlow,
} from "@agent-native/toolkit/app/settings";
import {
  Button,
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import { SelectionLabel } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
import { Code } from "@agent-native/toolkit/ui/base-ui/code";
import { DesignPropertySection } from "@agent-native/toolkit/ui/base-ui/design-property-inspector";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  InspectorGrid,
  InspectorSelectPopup,
} from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Switch } from "@agent-native/toolkit/ui/base-ui/switch";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ArrowRightIcon,
  CodeIcon,
  Component1Icon,
  ExternalLinkIcon,
  LinkBreak2Icon,
  ReloadIcon,
} from "@radix-ui/react-icons";
import {
  buildCodeLayerProjection,
  type CodeLayerNode,
  type CodeLayerProjection,
} from "@shared/code-layer";
import {
  COMPONENT_ARCHIVE_ATTR,
  readComponentArchivePointer,
} from "@shared/component-archive";
import {
  COMPONENT_ID_ATTR,
  COMPONENT_OVERRIDES_ATTR,
  COMPONENT_REF_ATTR,
  componentSelectionTone,
  componentNodeIdMatches,
  propNameToDataAttribute,
} from "@shared/component-model";
import { IconArrowsLeftRight } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { LocalhostWriteConsentPayload } from "../LocalhostWriteConsentDialog";
import { findCanvasIframeForScreen } from "../multi-screen/iframe-targeting";
import {
  canRebuildAlpineDataLosslessly,
  isBooleanPropValue,
  parseAlpineDataObject,
  replaceAlpineDataKeyValue,
  serializeAlpineDataObject,
} from "./code-inspect-helpers";

const DETACH_SHORTCUT = "⌥⌘B";

function isLocalhostWriteConsentError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "LocalWriteConsentRequiredError" ||
      error.name === "WriteConsentRequiredError" ||
      /write-consent grant|grant expired/i.test(error.message))
  );
}

interface ConnectBuilderAppResult {
  connected: boolean;
  builderEnabled: boolean;
  connectUrl: string;
  appHost: string;
  branchProjectId?: string;
  cta: {
    kind: "connect-builder" | "configure-project";
    label: string;
    description: string;
    primaryAction: string;
    connectUrl: string;
  } | null;
  message: string;
}

/**
 * Inline "Make it real" upgrade card.
 *
 * Rendered wherever a real-app-only control is reached on an inline design
 * (Component source jump, token write-back, live captures, etc.).  Queries
 * `connect-builder-app` to determine the current connection state, then
 * offers the appropriate CTA:
 *
 *   - Not connected → "Use Builder.io" button (starts one-click activation)
 *   - Connected, no project → "Open Builder settings" (configure project ID)
 *   - Fully enabled → "Make it real" button (calls migrate-inline-design-to-app)
 *
 * The card is progressively disclosed: it only mounts when a gated control is
 * actually reached, so it never appears for users who are already on a real-app
 * source (`localhost` / `fusion`) or whose `sourceCapabilities` already include
 * the needed capability.
 *
 * Matches the design-editor panel chrome: dashed-border, accent tint, small
 * text at 10px — same idiom as the existing `ctaRequired` block in
 * ComponentSection.
 */
function MakeItRealCard({
  designId,
  featureLabel,
}: {
  designId: string;
  featureLabel: string;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data, isLoading } = useActionQuery<ConnectBuilderAppResult>(
    "connect-builder-app",
    { designId },
  );
  const builderConnect = useBuilderConnectFlow({
    popupUrl:
      data?.cta?.kind === "connect-builder" ? data.cta.connectUrl : undefined,
    provisionAccount: true,
    trackingSource: "design_editor_make_real",
    trackingFlow: "design_migration",
    onConnected: () => {
      if (data?.cta?.kind === "connect-builder") {
        void queryClient.invalidateQueries({
          queryKey: ["action", "connect-builder-app", { designId }],
        });
      }
    },
  });

  const migrateMutation = useActionMutation("migrate-inline-design-to-app", {
    errorNotification: "caller",
  });

  if (isLoading || !data) {
    return (
      <div className="flex items-center rounded-control bg-fill-neutral px-2 py-1">
        <Skeleton className="w-28" />
      </div>
    );
  }

  const cta = data.cta;

  if (!cta) return null;

  const isPending = migrateMutation.isPending;
  const migrateError = migrateMutation.error;

  const handlePrimary = () => {
    if (cta.kind === "configure-project") {
      window.open(cta.connectUrl, "_blank", "noopener,noreferrer");
      return;
    }
  };

  const handleMigrate = () => {
    migrateMutation.mutate({ designId });
  };

  const migrateResult = migrateMutation.data as
    | {
        status: "processing";
        branchName?: string;
        url?: string;
        message?: string;
      }
    | undefined;

  if (migrateResult?.status === "processing" && migrateResult.url) {
    return (
      <div className="flex items-center gap-2 rounded-control border border-line bg-fill-neutral px-2 py-1.5">
        <Spinner className="shrink-0 text-fg-brand" />
        <p className="type-body-small min-w-0 flex-1 truncate text-fg-muted">
          {migrateResult.message ??
            `Generating ${migrateResult.branchName ?? "React app"}.`}
        </p>
        <ButtonLink
          href={withBuilderUtmTrackingParams(migrateResult.url, {
            campaign: "product",
            content: "design_migration",
          })}
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          size="sm"
          className="shrink-0"
        >
          {t("designEditor.makeItRealCard.open")}
          <ExternalLinkIcon />
        </ButtonLink>
      </div>
    );
  }

  const summary =
    cta.kind === "configure-project"
      ? `Choose a Builder project to enable ${featureLabel}.`
      : `Use Builder.io (free tier available) to enable ${featureLabel}.`;
  const primaryLabel =
    cta.kind === "configure-project"
      ? t("designEditor.makeItRealCard.choose")
      : t("designEditor.makeItRealCard.connect");

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 rounded-control border border-dashed border-line bg-fill-neutral px-2 py-1.5">
        <span
          className="size-1.5 shrink-0 rounded-full bg-fill-brand"
          aria-hidden="true"
        />
        <p
          className="type-body-small min-w-0 flex-1 truncate text-fg-muted"
          title={summary}
        >
          {summary}
        </p>
        {cta.kind === "connect-builder" ? (
          <BuilderConnectPopover flow={builderConnect}>
            <Button
              type="button"
              size="sm"
              title={cta.primaryAction}
              className="shrink-0"
            >
              {primaryLabel}
              <ArrowRightIcon />
            </Button>
          </BuilderConnectPopover>
        ) : (
          <Button
            type="button"
            size="sm"
            onClick={handlePrimary}
            title={cta.primaryAction}
            className="shrink-0"
          >
            {primaryLabel}
            <ArrowRightIcon />
          </Button>
        )}

        {/* When Builder is fully connected, also offer direct migration */}
        {data.connected && data.builderEnabled && (
          <Button
            type="button"
            variant="ghost"
            color="gray"
            size="sm"
            onClick={handleMigrate}
            disabled={isPending}
            className="shrink-0"
          >
            {isPending ? (
              <>
                <Spinner />
                {t("designEditor.makeItRealCard.generating")}
              </>
            ) : (
              <>{t("designEditor.makeItRealCard.generate")}</>
            )}
          </Button>
        )}
      </div>
      {migrateError ? (
        <p className="px-2 type-caption text-fg-danger">
          {migrateError instanceof Error
            ? migrateError.message
            : t("designEditor.makeItRealCard.migrationFailed")}
        </p>
      ) : null}
    </div>
  );
}

interface ComponentDetailsResult {
  nodeId: string;
  name: string;
  sourceType: string;
  isMain?: boolean;
  canRestore?: boolean;
  observedProps: Array<{ name: string; value: string }>;
  literalProps?: Array<{ name: string; value: string }>;
  persistedVariants: Record<string, string[]>;
  sourceLocation?: { filePath: string; exportName?: string } | null;
  instance?: {
    alpineData?: string | null;
    nodeId?: string;
    selector?: string;
    componentId?: string;
    componentRef?: string;
  } | null;
  capabilities: {
    canResolveToFile: boolean;
    hasFullIndex: boolean;
    canEditProps: boolean;
    ctaRequired: boolean;
    ctaMessage?: string;
  };
}

export interface ComponentLocalSource {
  connectionId: string;
  path: string;
  line: number;
  column: number;
  positionPrecision?: "authored" | "transformed" | "unknown";
  runtimeMultiplicity?: number;
  scope?:
    | "single-instance"
    | "repeated-render"
    | "shared-component-definition"
    | "unknown";
  expectedVersionHash?: string;
  expectedValue?: string;
  propStamps?: Array<{ name: string; value: string }>;
}

export interface RuntimeComponentDetails {
  name: string;
  nodeId: string;
  selector: string;
  props: Array<{ name: string; value: string }>;
  literalProps?: Array<{ name: string; value: string }>;
  alpineData?: string | null;
  componentId?: string;
  componentRef?: string;
  isMain?: boolean;
  sourceLocation?: { filePath: string; exportName?: string };
  local?: ComponentLocalSource;
}

interface SwapComponentInstanceResult {
  swapped?: boolean;
  conflict?: boolean;
  ctaRequired?: boolean;
  ctaMessage?: string;
  error?: string;
  note?: string;
  fromComponent?: string;
  toComponent?: string;
  fileId?: string;
  content?: string;
  updatedAt?: string;
}

interface DetachComponentInstanceResult {
  detached?: boolean;
  conflict?: boolean;
  ctaRequired?: boolean;
  ctaMessage?: string;
  error?: string;
  note?: string;
  fileId?: string;
  content?: string;
  updatedAt?: string;
}

export type PropRow = {
  name: string;
  value: string;
  literalValue?: string;
  options?: string[];
  surface: "alpineData" | "attribute";
};

export function componentInstanceHasLocalOverrides(
  projection: CodeLayerProjection,
  root: CodeLayerNode | null | undefined,
): boolean {
  if (
    !root?.dataAttributes[COMPONENT_REF_ATTR] ||
    root.dataAttributes[COMPONENT_ID_ATTR]
  ) {
    return false;
  }
  const nodesById = new Map(projection.nodes.map((node) => [node.id, node]));
  return projection.nodes.some((node) => {
    const raw = node.dataAttributes[COMPONENT_OVERRIDES_ATTR];
    if (typeof raw !== "string" || !raw.trim()) return false;
    let current: CodeLayerNode | undefined = node;
    const visited = new Set<string>();
    while (current && !visited.has(current.id)) {
      if (current.id === root.id) {
        try {
          const parsed = JSON.parse(decodeURIComponent(raw)) as unknown;
          return !Array.isArray(parsed) || parsed.length > 0;
        } catch {
          return true;
        }
      }
      visited.add(current.id);
      current = current.parentId ? nodesById.get(current.parentId) : undefined;
    }
    return false;
  });
}

export function buildComponentPropRows(data: {
  instance?: { alpineData?: string | null } | null;
  observedProps: Array<{ name: string; value: string }>;
  persistedVariants: Record<string, string[]>;
  literalProps?: Array<{ name: string; value: string }>;
}): PropRow[] {
  const {
    observedProps,
    persistedVariants,
    instance,
    literalProps = [],
  } = data;
  const alpineData = parseAlpineDataObject(instance?.alpineData);
  const literalValues = new Map(
    literalProps.map(({ name, value }) => [name, value]),
  );

  const rows: PropRow[] = [];
  const seen = new Set<string>();

  if (alpineData) {
    for (const [key, value] of Object.entries(alpineData)) {
      rows.push({
        name: key,
        value,
        options: persistedVariants[key],
        surface: "alpineData",
      });
      seen.add(key);
    }
  }

  for (const prop of observedProps) {
    if (seen.has(prop.name)) continue;
    rows.push({
      name: prop.name,
      value: prop.value,
      ...(literalValues.has(prop.name)
        ? { literalValue: literalValues.get(prop.name) }
        : {}),
      options: persistedVariants[prop.name],
      surface: "attribute",
    });
    seen.add(prop.name);
  }

  for (const prop of literalProps) {
    if (seen.has(prop.name)) continue;
    rows.push({
      name: prop.name,
      value: prop.value,
      literalValue: prop.value,
      options: persistedVariants[prop.name],
      surface: "attribute",
    });
    seen.add(prop.name);
  }

  for (const [group, options] of Object.entries(persistedVariants)) {
    if (seen.has(group)) continue;
    rows.push({
      name: group,
      value: literalValues.get(group) ?? options[0] ?? "",
      ...(literalValues.has(group)
        ? { literalValue: literalValues.get(group) }
        : {}),
      options,
      surface: "attribute",
    });
    seen.add(group);
  }

  return rows;
}

export function isMessageFromOwnPreviewIframe(
  source: MessageEventSource | null,
): boolean {
  if (typeof document === "undefined" || !source) return false;
  return Array.from(
    document.querySelectorAll<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    ),
  ).some((iframe) => iframe.contentWindow === source);
}

export function ComponentSection({
  designId,
  fileId,
  boardFileId,
  previewFrameId,
  activeContent,
  activeFileUpdatedAt,
  getExpectedFiles,
  componentDetailsReady = true,
  nodeId,
  swapPickerRequest = 0,
  hasLocalOverrides = false,
  onResetOverrides,
  onRestoreComponent,
  onGoToMainComponent,
  onComponentPropApplied,
  sourceCapabilities = [],
  runtime,
  requestLocalhostWrite,
}: {
  designId: string;
  fileId?: string;
  boardFileId?: string;
  previewFrameId?: string;
  activeContent?: string;
  activeFileUpdatedAt?: string | null;
  getExpectedFiles?: () => Promise<
    Array<{ fileId: string; versionHash: string }>
  >;
  componentDetailsReady?: boolean;
  nodeId: string;
  swapPickerRequest?: number;
  hasLocalOverrides?: boolean;
  onResetOverrides?: () => void;
  onRestoreComponent?: () => void;
  onGoToMainComponent?: () => void;
  onComponentPropApplied?: (
    fileId: string,
    content: string,
    updatedAt?: string,
  ) => void;
  sourceCapabilities?: string[];
  runtime?: RuntimeComponentDetails;
  requestLocalhostWrite?: (opts: {
    files: string[];
    onGranted: LocalhostWriteConsentPayload["onGranted"];
    onCancel?: () => void;
  }) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [runtimePropOverride, setRuntimePropOverride] = useState<Array<{
    name: string;
    value: string;
  }> | null>(null);
  const effectiveRuntime = runtime
    ? {
        ...runtime,
        props: runtimePropOverride ?? runtime.props,
      }
    : undefined;
  const propPreviewStateRef = useRef(
    new Map<string, { generation: number; authoritativeValue: string }>(),
  );
  useEffect(() => {
    setRuntimePropOverride(null);
    propPreviewStateRef.current.clear();
  }, [nodeId, runtime?.nodeId, runtime?.props]);
  const detailsParams = {
    designId,
    nodeId,
    ...(fileId ? { fileId } : {}),
    ...(effectiveRuntime ? { runtime: effectiveRuntime } : {}),
  };
  const detailsKey = ["action", "get-component-details", detailsParams];
  const latestSourceRef = useRef<{
    content: string;
    revision?: string | null;
  }>({
    content: activeContent ?? "",
    revision: activeFileUpdatedAt ?? null,
  });
  const componentDetailsReadyRef = useRef(componentDetailsReady);
  componentDetailsReadyRef.current = componentDetailsReady;

  useEffect(() => {
    latestSourceRef.current = {
      content: activeContent ?? "",
      revision: activeFileUpdatedAt ?? null,
    };
  }, [activeContent, activeFileUpdatedAt, fileId, nodeId]);

  const { data, isLoading, error, refetch } =
    useActionQuery<ComponentDetailsResult>(
      "get-component-details",
      detailsParams,
      { refetchOnMount: "always", enabled: componentDetailsReady },
    );
  const sourceRestoreState = useMemo<
    "unreadable" | "absent" | "invalid" | "valid"
  >(() => {
    if (typeof activeContent !== "string") return "unreadable";
    try {
      const node = buildCodeLayerProjection(activeContent, {
        source: {
          kind: "design-file",
          designId,
          ...(fileId ? { fileId } : {}),
        },
      }).nodes.find((candidate) => componentNodeIdMatches(candidate, nodeId));
      if (!node) return "absent";
      const componentRef = node.dataAttributes[COMPONENT_REF_ATTR]?.trim();
      if (!componentRef) return "absent";
      const archive = readComponentArchivePointer(
        node.dataAttributes[COMPONENT_ARCHIVE_ATTR],
      );
      if (archive.status === "absent") return "absent";
      if (archive.status === "invalid") return "invalid";
      return archive.pointer.componentId === componentRef ? "valid" : "invalid";
    } catch {
      return "unreadable";
    }
  }, [activeContent, designId, fileId, nodeId]);

  const openSourceMutation = useActionMutation("open-component-source");
  const applyPropMutation = useActionMutation("apply-component-prop-edit");
  const detachMutation = useActionMutation("detach-component-instance");
  const swapMutation = useActionMutation("swap-component-instance");

  const [swapPickerOpen, setSwapPickerOpen] = useState(false);
  const [swapQuery, setSwapQuery] = useState("");
  useEffect(() => {
    if (swapPickerRequest > 0) setSwapPickerOpen(true);
  }, [swapPickerRequest]);
  const componentName = data?.name;
  const { data: swapCatalog, isLoading: swapCatalogLoading } = useActionQuery(
    "list-design-components",
    { designId, excludeName: componentName },
    { enabled: swapPickerOpen && Boolean(componentName) },
  );
  const swapCandidates = (swapCatalog?.components ?? []).filter((c) =>
    c.name.toLowerCase().includes(swapQuery.trim().toLowerCase()),
  );

  const refreshAfterInstanceMutation = (result: {
    fileId?: string;
    content?: string;
    updatedAt?: string;
  }) => {
    if (
      typeof result.fileId === "string" &&
      typeof result.content === "string"
    ) {
      latestSourceRef.current = {
        content: result.content,
        revision: result.updatedAt ?? latestSourceRef.current.revision,
      };
      onComponentPropApplied?.(result.fileId, result.content, result.updatedAt);
    }
    void queryClient.invalidateQueries({ queryKey: ["action", "get-design"] });
    void queryClient.invalidateQueries({ queryKey: detailsKey });
  };

  const sourceForMutation = () => {
    if (effectiveRuntime?.local) return undefined;
    const latestSource = latestSourceRef.current;
    return latestSource.content
      ? {
          currentContent: latestSource.content,
          ...(latestSource.revision ? { revision: latestSource.revision } : {}),
        }
      : undefined;
  };

  const handleDetachInstance = () => {
    const source = sourceForMutation();
    detachMutation.mutate(
      {
        designId,
        nodeId,
        ...(fileId ? { fileId } : {}),
        ...(source ? { source } : {}),
      },
      {
        onSuccess: (result: DetachComponentInstanceResult) => {
          if (result.conflict || result.ctaRequired) {
            toast.add({
              type: "error",
              title:
                result.error ??
                result.ctaMessage ??
                t("designEditor.componentInstances.detachFailed"),
            });
            return;
          }
          if (result.detached) {
            toast.add({
              title:
                result.note ?? t("designEditor.componentInstances.detached"),
            });
            refreshAfterInstanceMutation(result);
          }
        },
        onError: (error) =>
          reportWriteFailure(error, {
            label: t("designEditor.componentInstances.detachFailed"),
          }),
      },
    );
  };

  const handleSwapInstance = (targetComponentName: string) => {
    const source = sourceForMutation();
    swapMutation.mutate(
      {
        designId,
        nodeId,
        ...(fileId ? { fileId } : {}),
        targetComponentName,
        ...(source ? { source } : {}),
      },
      {
        onSuccess: (result: SwapComponentInstanceResult) => {
          if (result.conflict || result.ctaRequired) {
            toast.add({
              type: "error",
              title:
                result.error ??
                result.ctaMessage ??
                t("designEditor.componentInstances.swapFailed"),
            });
            return;
          }
          if (result.swapped) {
            toast.add({
              title:
                result.note ??
                t("designEditor.componentInstances.swappedFor", {
                  name: targetComponentName,
                }),
            });
            setSwapPickerOpen(false);
            setSwapQuery("");
            refreshAfterInstanceMutation(result);
          }
        },
        onError: (error) =>
          reportWriteFailure(error, {
            label: t("designEditor.componentInstances.swapFailed"),
          }),
      },
    );
  };

  const postComponentPropPreview = useCallback(
    (attribute: string, value: string) => {
      if (typeof document === "undefined") return;

      const targetFrameId = previewFrameId ?? fileId;
      if (!targetFrameId) return;
      const iframe = findCanvasIframeForScreen(
        document.body,
        targetFrameId,
        boardFileId,
      );
      iframe?.contentWindow?.postMessage(
        {
          type: "style-change",
          selector: data?.instance?.selector ?? "",
          nodeId: data?.instance?.nodeId ?? nodeId,
          attributeOverrides: { [attribute]: value },
        },
        "*",
      );
    },
    [
      data?.instance?.nodeId,
      data?.instance?.selector,
      boardFileId,
      fileId,
      nodeId,
      previewFrameId,
    ],
  );

  const updateLocalSourceCache = (content: unknown, versionHash: unknown) => {
    if (
      !effectiveRuntime?.local ||
      (typeof content !== "string" && typeof versionHash !== "string")
    )
      return;
    queryClient.setQueryData(
      [
        "action",
        "read-local-file",
        {
          designId,
          connectionId: effectiveRuntime.local.connectionId,
          path: effectiveRuntime.local.path,
        },
      ],
      (previous: { content?: string; versionHash?: string } | undefined) => ({
        ...previous,
        ...(typeof content === "string" ? { content } : {}),
        ...(typeof versionHash === "string" ? { versionHash } : {}),
      }),
    );
  };

  const updateRuntimeProp = (propName: string | undefined, value: string) => {
    if (!effectiveRuntime || !propName) return;
    setRuntimePropOverride((previous) => {
      const props = previous ?? effectiveRuntime.props;
      const index = props.findIndex((prop) => prop.name === propName);
      if (index === -1) return [...props, { name: propName, value }];
      return props.map((prop, propIndex) =>
        propIndex === index ? { ...prop, value } : prop,
      );
    });
  };

  const persistPropEdit = (
    edit:
      | { kind: "alpineData"; value: string }
      | {
          kind: "attribute";
          attribute: string;
          value: string;
          expectedValue?: string;
          previewValue?: string;
          propName?: string;
        },
  ) => {
    const previousPreviewValue =
      edit.kind === "attribute"
        ? (edit.previewValue ?? edit.expectedValue ?? "")
        : undefined;
    const previewGeneration =
      edit.kind === "attribute"
        ? (propPreviewStateRef.current.get(edit.attribute)?.generation ?? 0) + 1
        : undefined;
    if (edit.kind === "attribute") {
      const previous = propPreviewStateRef.current.get(edit.attribute);
      propPreviewStateRef.current.set(edit.attribute, {
        generation: previewGeneration!,
        authoritativeValue:
          previous?.authoritativeValue ?? previousPreviewValue!,
      });
    }
    const rollbackPreview = () => {
      if (edit.kind !== "attribute") return;
      const current = propPreviewStateRef.current.get(edit.attribute);
      if (!current || current.generation !== previewGeneration) return;
      postComponentPropPreview(edit.attribute, current.authoritativeValue);
    };
    if (edit.kind === "attribute") {
      postComponentPropPreview(edit.attribute, edit.value);
    }
    const latestSource = latestSourceRef.current;
    const mutationSource = effectiveRuntime?.local
      ? {
          local: {
            ...effectiveRuntime.local,
            ...(edit.kind === "attribute" && edit.expectedValue !== undefined
              ? { expectedValue: edit.expectedValue }
              : {}),
          },
        }
      : latestSource.content
        ? {
            currentContent: latestSource.content,
            ...(latestSource.revision
              ? { revision: latestSource.revision }
              : {}),
          }
        : undefined;
    const payload = {
      designId,
      nodeId,
      ...(fileId ? { fileId } : {}),
      edit:
        edit.kind === "attribute"
          ? {
              kind: "attribute" as const,
              attribute: edit.attribute,
              value: edit.value,
            }
          : edit,
      ...(mutationSource ? { source: mutationSource } : {}),
    };
    const submit = (
      retriedAfterConsent = false,
      request: Parameters<typeof applyPropMutation.mutate>[0] = payload,
    ) => {
      applyPropMutation.mutate(request, {
        onSuccess: (result) => {
          const response = result as {
            content?: unknown;
            fileId?: unknown;
            updatedAt?: unknown;
            conflict?: unknown;
            ctaRequired?: unknown;
            persisted?: unknown;
            error?: unknown;
            source?: {
              connectionId?: unknown;
              path?: unknown;
              versionHash?: unknown;
            };
            result?: { status?: unknown; message?: unknown };
          };
          const resultStatus = response.result?.status;
          updateLocalSourceCache(
            response.content,
            response.source?.versionHash,
          );
          if (
            response.conflict ||
            response.ctaRequired ||
            response.persisted === false ||
            (typeof resultStatus === "string" && resultStatus !== "applied")
          ) {
            rollbackPreview();
            toast.add({
              type: "error",
              title:
                typeof response.error === "string"
                  ? response.error
                  : t("designEditor.toasts.componentCreateFailed"),
            });
            return;
          }
          if (edit.kind === "attribute") {
            const current = propPreviewStateRef.current.get(edit.attribute);
            if (current) {
              propPreviewStateRef.current.set(edit.attribute, {
                ...current,
                authoritativeValue: edit.value,
              });
            }
            updateRuntimeProp(edit.propName, edit.value);
          }
          if (
            typeof response.fileId === "string" &&
            typeof response.content === "string"
          ) {
            const updatedAt =
              typeof response.updatedAt === "string"
                ? response.updatedAt
                : undefined;
            latestSourceRef.current = {
              content: response.content,
              revision: updatedAt ?? latestSourceRef.current.revision,
            };
            onComponentPropApplied?.(
              response.fileId,
              response.content,
              updatedAt,
            );
          }
        },
        onError: (error: unknown) => {
          if (
            !retriedAfterConsent &&
            effectiveRuntime?.local &&
            requestLocalhostWrite &&
            isLocalhostWriteConsentError(error)
          ) {
            requestLocalhostWrite({
              files: [effectiveRuntime.local.path],
              onGranted: () => submit(true, request),
              onCancel: rollbackPreview,
            });
            return;
          }
          rollbackPreview();
          toast.add({
            type: "error",
            title:
              error instanceof Error
                ? error.message
                : t("designEditor.toasts.componentCreateFailed"),
          });
        },
        onSettled: () => {
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-design"],
          });
          void queryClient.invalidateQueries({ queryKey: detailsKey });
        },
      });
    };
    if (
      !getExpectedFiles ||
      !mutationSource ||
      !("currentContent" in mutationSource)
    ) {
      submit();
      return;
    }
    getExpectedFiles().then(
      (expectedFiles) =>
        submit(false, {
          ...payload,
          source: { ...mutationSource, expectedFiles },
        }),
      (error: unknown) => {
        rollbackPreview();
        toast.add({
          type: "error",
          title:
            error instanceof Error
              ? error.message
              : t("designEditor.toasts.componentCreateFailed"),
        });
      },
    );
  };

  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleMessage = (event: MessageEvent) => {
      if (
        (event.data as { type?: unknown } | null)?.type !== "element-select"
      ) {
        return;
      }
      if (!isMessageFromOwnPreviewIframe(event.source)) return;
      if (componentDetailsReadyRef.current) void refetch();
    };
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [refetch]);

  if (isLoading || (!componentDetailsReady && !data)) {
    return (
      <DesignPropertySection title={<Skeleton className="w-24" />}>
        <Skeleton className="w-full" />
        <Skeleton className="w-3/4" />
      </DesignPropertySection>
    );
  }

  if (error || !data) return null;

  const {
    name,
    sourceType,
    sourceLocation,
    observedProps,
    persistedVariants,
    instance,
    capabilities,
    canRestore: serverCanRestore,
  } = data;
  const selectionTone = componentSelectionTone({
    componentId: instance?.componentId,
    componentName: name,
    componentRef: instance?.componentRef,
    variant: observedProps.find(({ name }) => name === "variant")?.value,
  });
  const canRestore =
    sourceRestoreState === "unreadable"
      ? serverCanRestore
      : sourceRestoreState === "valid";

  const isInline = sourceType === "inline";
  const editingSupported =
    (isInline || Boolean(effectiveRuntime?.local)) && capabilities.canEditProps;
  // Cached details can predate a pending save; an edit built from them
  // rewrites the source over that save.
  const editingEnabled = editingSupported && componentDetailsReady;
  const alpineData = parseAlpineDataObject(instance?.alpineData);

  const rows: PropRow[] = buildComponentPropRows({
    instance,
    observedProps,
    persistedVariants,
    literalProps: data.literalProps ?? effectiveRuntime?.literalProps,
  });

  const hasRows = rows.length > 0;

  const commitProp = (row: PropRow, nextValue: string) => {
    if (!editingEnabled || nextValue === row.value) return;

    if (row.surface === "alpineData") {
      const original = instance?.alpineData ?? "";
      const surgical = replaceAlpineDataKeyValue(original, row.name, nextValue);

      let serialized: string;
      if (surgical != null) {
        serialized = surgical;
      } else if (canRebuildAlpineDataLosslessly(original)) {
        const nextData = { ...(alpineData ?? {}), [row.name]: nextValue };
        serialized = serializeAlpineDataObject(nextData);
      } else {
        toast.add({
          type: "error",
          title: t("designEditor.componentProps.alpineTooComplexToEdit"),
        });
        return;
      }

      const nextSerialized = serialized;
      persistPropEdit({ kind: "alpineData", value: nextSerialized });
    } else {
      persistPropEdit({
        kind: "attribute",
        attribute: propNameToDataAttribute(row.name),
        value: nextValue,
        expectedValue: row.literalValue,
        previewValue: row.value,
        propName: row.name,
      });
    }
  };

  const canJumpToSource =
    capabilities.canResolveToFile &&
    Boolean(sourceLocation?.filePath) &&
    sourceCapabilities.includes("resolveNodeToFile");

  const sourceChip = sourceLocation?.exportName
    ? `${sourceLocation.exportName} — ${sourceLocation.filePath}`
    : (sourceLocation?.filePath ?? null);

  return (
    <DesignPropertySection
      data-testid="component-section"
      title={
        <span className="flex min-w-0 items-center gap-2">
          <SelectionLabel
            variant="ghost"
            showTone
            tone={selectionTone}
            className="shrink-0"
            aria-hidden="true"
          >
            <span className="block size-2 rotate-45 bg-current" />
          </SelectionLabel>
          <span className="min-w-0 flex-1 truncate">{name}</span>
        </span>
      }
      actions={
        <div className="flex shrink-0 items-center gap-1">
          <>
            {isInline && !data.isMain && (
              <>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <IconButton
                        type="button"
                        variant="ghost"
                        color="gray"
                        disabled={
                          canRestore
                            ? !onRestoreComponent
                            : !onGoToMainComponent
                        }
                        aria-label={t(
                          canRestore
                            ? "designEditor.componentInstances.restore"
                            : "designEditor.componentInstances.goToMain",
                        )}
                        onClick={
                          canRestore ? onRestoreComponent : onGoToMainComponent
                        }
                      />
                    }
                  >
                    {canRestore ? <ReloadIcon /> : <Component1Icon />}
                  </TooltipTrigger>
                  <TooltipPopup>
                    {t(
                      canRestore
                        ? "designEditor.componentInstances.restore"
                        : "designEditor.componentInstances.goToMain",
                    )}
                  </TooltipPopup>
                </Tooltip>

                <Popover
                  open={swapPickerOpen}
                  onOpenChange={(open) => {
                    setSwapPickerOpen(open);
                    if (!open) setSwapQuery("");
                  }}
                >
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <PopoverTrigger
                          render={
                            <IconButton
                              type="button"
                              variant="ghost"
                              color="gray"
                              disabled={
                                !editingEnabled || swapMutation.isPending
                              }
                              aria-label={t(
                                "designEditor.componentInstances.swap",
                              )}
                            />
                          }
                        />
                      }
                    >
                      <IconArrowsLeftRight />
                    </TooltipTrigger>
                    <TooltipPopup>
                      {t("designEditor.componentInstances.swap")}
                    </TooltipPopup>
                  </Tooltip>
                  <PopoverPopup align="end" className="w-56">
                    <Input
                      autoFocus
                      value={swapQuery}
                      onChange={(e) => setSwapQuery(e.target.value)}
                      placeholder={t(
                        "designEditor.componentInstances.searchComponents",
                      )}
                      className="mb-1.5"
                    />
                    <div className="max-h-52 overflow-y-auto">
                      {swapCatalogLoading ? (
                        <div className="px-2 py-1.5 text-fg-muted">
                          {t("designEditor.componentInstances.loading")}
                        </div>
                      ) : swapCandidates.length === 0 ? (
                        <div className="px-2 py-1.5 text-fg-muted">
                          {t(
                            "designEditor.componentInstances.noOtherComponents",
                          )}
                        </div>
                      ) : (
                        swapCandidates.map((candidate) => (
                          <Button
                            key={candidate.name}
                            type="button"
                            variant="ghost"
                            color="gray"
                            disabled={swapMutation.isPending}
                            onClick={() => handleSwapInstance(candidate.name)}
                            className="w-full justify-between"
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {candidate.name}
                            </span>
                            <span className="type-body-small shrink-0 text-fg-muted">
                              {candidate.instanceCount}
                            </span>
                          </Button>
                        ))
                      )}
                    </div>
                  </PopoverPopup>
                </Popover>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <IconButton
                        type="button"
                        variant="ghost"
                        color="gray"
                        disabled={!editingEnabled || detachMutation.isPending}
                        aria-label={t("designEditor.componentInstances.detach")}
                        onClick={handleDetachInstance}
                      />
                    }
                  >
                    <LinkBreak2Icon />
                  </TooltipTrigger>
                  <TooltipPopup>
                    {t("designEditor.componentInstances.detach")}
                    <span className="ms-1.5 text-fg-subtle">
                      {DETACH_SHORTCUT}
                    </span>
                  </TooltipPopup>
                </Tooltip>
                {hasLocalOverrides && onResetOverrides ? (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <IconButton
                          type="button"
                          variant="ghost"
                          color="gray"
                          disabled={
                            !editingEnabled || applyPropMutation.isPending
                          }
                          aria-label={t(
                            "editPanel.interactionStates.resetOverride",
                          )}
                          onClick={onResetOverrides}
                        />
                      }
                    >
                      <ReloadIcon />
                    </TooltipTrigger>
                    <TooltipPopup>
                      {t("editPanel.interactionStates.resetOverride")}
                    </TooltipPopup>
                  </Tooltip>
                ) : null}
              </>
            )}
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    disabled={!canJumpToSource}
                    aria-label={t("designEditor.componentSource.editSource")}
                    onClick={() => {
                      openSourceMutation.mutate({
                        designId,
                        nodeId,
                        ...(fileId ? { fileId } : {}),
                      });
                    }}
                  />
                }
              >
                <ExternalLinkIcon />
              </TooltipTrigger>
              <TooltipPopup>
                {canJumpToSource
                  ? t("designEditor.componentSource.editSource")
                  : (capabilities.ctaMessage ??
                    t("designEditor.componentSource.needsConnectedApp"))}
              </TooltipPopup>
            </Tooltip>
          </>
        </div>
      }
    >
      <>
        {sourceChip && (
          <div
            className="flex items-center gap-1 rounded-control bg-fill-neutral px-2 py-1"
            title={sourceChip}
          >
            <CodeIcon className="size-3 shrink-0 text-fg-subtle" />
            <Code className="min-w-0 flex-1 truncate text-fg-muted">
              {sourceChip}
            </Code>
          </div>
        )}

        {/* Typed prop controls. Inline/Alpine designs are editable and persist
            through apply-component-prop-edit; real-app sources are read-only
            until the deeper source-prop controls land. */}
        {hasRows && (
          <div className="flex min-w-0 flex-col gap-2">
            <p className="type-label-small uppercase text-fg-subtle">
              {t("designEditor.componentProps.label")}
            </p>
            {rows.map((row) => {
              const options = row.options ?? [];
              const hasOptions = options.length > 0;
              const isBoolean = !hasOptions && isBooleanPropValue(row.value);
              const disabled = !editingEnabled || applyPropMutation.isPending;
              return (
                <InspectorGrid key={row.name} className="items-center">
                  <span className="type-body-small min-w-0 truncate capitalize text-fg-muted">
                    {row.name}
                  </span>
                  <div className="col-span-2 min-w-0">
                    {hasOptions ? (
                      <Select
                        value={row.value || options[0] || ""}
                        items={options.map((opt) => ({
                          value: opt,
                          label: opt,
                        }))}
                        aria-label={row.name}
                        onValueChange={(v) => {
                          if (v !== null) commitProp(row, v);
                        }}
                        disabled={disabled}
                      >
                        <SelectTrigger className="w-full min-w-0">
                          <SelectValue />
                        </SelectTrigger>
                        <InspectorSelectPopup>
                          {options.map((opt) => (
                            <SelectItem key={opt} value={opt}>
                              {opt}
                            </SelectItem>
                          ))}
                        </InspectorSelectPopup>
                      </Select>
                    ) : isBoolean ? (
                      <div className="flex min-w-0 items-center">
                        <Switch
                          checked={row.value.trim().toLowerCase() === "true"}
                          onCheckedChange={(checked) =>
                            commitProp(row, checked ? "true" : "false")
                          }
                          disabled={disabled}
                          aria-label={row.name}
                        />
                      </div>
                    ) : (
                      <Input
                        defaultValue={row.value}
                        key={`${row.name}:${row.value}`}
                        disabled={disabled}
                        onBlur={(e) => commitProp(row, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        aria-label={row.name}
                        className="w-full min-w-0"
                      />
                    )}
                  </div>
                </InspectorGrid>
              );
            })}
          </div>
        )}

        {capabilities.ctaRequired && !editingSupported && (
          <MakeItRealCard
            designId={designId}
            featureLabel="component source jump and typed prop metadata"
          />
        )}
      </>
    </DesignPropertySection>
  );
}
