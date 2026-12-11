import {
  useAgentEngineConfigured,
  type AgentEngineConfiguredState,
} from "@agent-native/core/client/agent-chat";
// i18n-raw-literal-disable-file — new Design Studio panel; UI strings are localized when this feature is finalized in the follow-up PR.
import { agentNativePath } from "@agent-native/core/client/api-path";
import {
  useActionQuery,
  useActionMutation,
  useChangeVersions,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import {
  EmbeddedApp,
  type EmbeddedAppRef,
} from "@agent-native/core/embedding/react";
import { BuilderSetupCard } from "@agent-native/toolkit/app/chat/chat/run-recovery";
import { EmbeddedExtension } from "@agent-native/toolkit/app/extensions";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  Button,
  IconButtonLink,
} from "@agent-native/toolkit/ui/base-ui/button";
import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@agent-native/toolkit/ui/base-ui/collapsible";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import {
  SegmentedTabsList,
  SegmentedTabsTab,
  Tabs,
  TabsPanel,
} from "@agent-native/toolkit/ui/base-ui/tabs";
import { TextArea } from "@agent-native/toolkit/ui/base-ui/text-area";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  ChatBubbleIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  FigmaLogoIcon,
  ImageIcon,
  MagnifyingGlassIcon,
  MixerHorizontalIcon,
  ViewGridIcon,
} from "@radix-ui/react-icons";
import { IconAssembly, IconPuzzle } from "@tabler/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type DragEvent as ReactDragEvent,
} from "react";

import { sendToDesignAgentChat } from "@/lib/agent-chat";
import { cn } from "@/lib/utils";

import type { ElementInfo } from "./types";

export const DESIGN_EDITOR_EXTENSION_SLOT_ID = "design.editor.inspector";

interface SlotInstall {
  installId: string;
  extensionId: string;
  name: string;
  description: string;
  icon: string | null;
  updatedAt: string;
  position: number;
  config: string | null;
}

interface AvailableExtension {
  extensionId: string;
  name: string;
  description: string;
  icon: string | null;
  config: string | null;
}

export interface DesignExtensionSlotContext extends Record<string, unknown> {
  designId: string;
  designTitle: string | null;
  activeFileId: string | null;
  activeFilename: string | null;
  activeFileUpdatedAt: string | null;
  activeContent: string;
  viewMode: "single" | "overview";
  zoom: number;
  screens: Array<{
    id: string;
    filename: string;
    fileType?: string | null;
  }>;
  selectedScreenIds: string[];
  selectedElement: ElementInfo | null;
  mode: string;
  activeTool: string;
  tweakValues: Record<string, string | number | boolean>;
  onAssetInserted?: (selection: {
    fileId?: string;
    nodeId?: string;
    selector?: string;
    title?: string;
  }) => void;
}

interface DesignExtensionsPanelProps {
  context: DesignExtensionSlotContext;
  className?: string;
  hideAssetLibrary?: boolean;
  title?: string;
  enableExtensionDiscovery?: boolean;
}

type CreateExtensionSubmitHandler = (text: string) => void;

type FirstPartyExtId = "design.asset-library" | "design.token-auditor";

type ToolSourceFilter = "all" | "built-in" | "extensions";
type ToolCategoryFilter = "all" | "shader" | "tokens" | "plugins";

type FirstPartyRow = {
  id: FirstPartyExtId;
  label: string;
  description: string;
  category: ToolCategoryFilter;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  panel: React.ReactNode;
};

const DEFAULT_ASSETS_PICKER_URL =
  "https://assets.agent-native.com/library?__an_picker=1&mediaType=image&layout=vertical";
const SHOW_FIGMA_ASSET_TAB = true;

interface PickedAssetPayload {
  url?: unknown;
  previewUrl?: unknown;
  downloadUrl?: unknown;
  embedUrl?: unknown;
  altText?: unknown;
  title?: unknown;
  assetId?: unknown;
  mimeType?: unknown;
}

function assetsPickerUrl(): string {
  const configured =
    (typeof import.meta !== "undefined" &&
      (import.meta as { env?: Record<string, string> }).env
        ?.VITE_AGENT_NATIVE_ASSETS_PICKER_URL) ||
    DEFAULT_ASSETS_PICKER_URL;
  try {
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://assets.agent-native.com";
    const url = new URL(configured, base);
    if (url.pathname === "/picker") url.pathname = "/library";
    url.searchParams.set("__an_picker", "1");
    url.searchParams.set(
      "mediaType",
      url.searchParams.get("mediaType") || "image",
    );
    url.searchParams.set("layout", "vertical");
    url.searchParams.set("embedded", "1");
    url.searchParams.set("callerAppId", "design");
    return url.toString();
  } catch {
    return configured;
  }
}

function pickedAssetString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function pickedAssetImageSource(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as PickedAssetPayload;
  return (
    pickedAssetString(p.url) ??
    pickedAssetString(p.previewUrl) ??
    pickedAssetString(p.downloadUrl) ??
    pickedAssetString(p.embedUrl)
  );
}

function buildExtensionCreateContext(
  prompt: string,
  context: DesignExtensionSlotContext,
): string {
  const selectedElement = context.selectedElement
    ? JSON.stringify(context.selectedElement, null, 2)
    : "No element is currently selected.";
  return [
    `The user is in the Design editor Tools panel for design id "${context.designId}"${context.designTitle ? ` (title: "${context.designTitle}")` : ""}.`,
    context.activeFileId
      ? `Active screen: "${context.activeFilename ?? context.activeFileId}" (file id: "${context.activeFileId}").`
      : "There is no active screen yet.",
    `Create a persisted extension for the Design editor inspector slot "${DESIGN_EDITOR_EXTENSION_SLOT_ID}".`,
    `User request: "${prompt}"`,
    "",
    "After create-extension succeeds, call add-extension-slot-target with this slot id, then install-extension with this slot id so the extension appears in the editor panel immediately.",
    'If create-extension opens the standalone extension editor, call navigate with view "editor", the current design id, and leftPanel "tools" after install so the user returns to this inline panel.',
    "",
    "The extension will receive window.slotContext and onSlotContext updates with the current design selection:",
    JSON.stringify(
      {
        designId: context.designId,
        designTitle: context.designTitle,
        activeFileId: context.activeFileId,
        activeFilename: context.activeFilename,
        viewMode: context.viewMode,
        zoom: context.zoom,
        screens: context.screens,
        selectedScreenIds: context.selectedScreenIds,
        mode: context.mode,
        activeTool: context.activeTool,
        tweakValues: context.tweakValues,
      },
      null,
      2,
    ),
    "",
    "Current selected element:",
    selectedElement,
    "",
    "Design extension behavior guidelines:",
    "- Use appAction() for reads and deterministic app actions when appropriate.",
    "- Use agentNative.chat.send(message, { context }) for AI-driven style, copy, layout, or artboard changes.",
    "- When sending a prompt to the agent, include designId, activeFileId or activeFilename, selectedElement.selector, selectedElement.sourceId, and the requested change.",
    "- Tell the agent to call view-screen first, then prefer apply-visual-edit for selected element style/class/text/move changes.",
    "- Use update-design or generate-design with canvasFrames for overview artboard placement changes.",
    "- Keep the extension compact enough for a right-side inspector panel and use semantic Tailwind colors.",
  ].join("\n");
}

function useSlotInstalls(slotId: string) {
  const versions = useChangeVersions(["action"]);
  return useQuery<SlotInstall[]>({
    queryKey: ["design-editor-extension-slot", slotId, versions],
    queryFn: async () => {
      const res = await fetch(
        agentNativePath(
          `/_agent-native/slots/${encodeURIComponent(slotId)}/installs`,
        ),
      );
      if (!res.ok) {
        throw new Error(`Failed to load installed extensions: ${res.status}`);
      }
      return res.json();
    },
    placeholderData: (prev) => prev,
  });
}

function useAvailableExtensions(slotId: string, enabled: boolean) {
  const versions = useChangeVersions(["action"]);
  return useQuery<AvailableExtension[]>({
    queryKey: ["design-editor-extension-slot-available", slotId, versions],
    queryFn: async () => {
      const res = await fetch(
        agentNativePath(
          `/_agent-native/slots/${encodeURIComponent(slotId)}/available`,
        ),
      );
      if (!res.ok) {
        throw new Error(`Failed to load available extensions: ${res.status}`);
      }
      return res.json();
    },
    enabled,
    placeholderData: (prev) => prev,
  });
}

export async function installExtensionRequest(
  slotId: string,
  extensionId: string,
  queryClient: {
    invalidateQueries: (options: { queryKey: unknown[] }) => Promise<unknown>;
  },
): Promise<void> {
  const res = await fetch(
    agentNativePath(
      `/_agent-native/slots/${encodeURIComponent(slotId)}/install`,
    ),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extensionId }),
    },
  );
  if (!res.ok) throw new Error(`Install failed: ${res.status}`);
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: ["design-editor-extension-slot"],
    }),
    queryClient.invalidateQueries({
      queryKey: ["design-editor-extension-slot-available"],
    }),
  ]);
}

interface FirstPartyRowProps {
  id: FirstPartyExtId;
  label: string;
  description: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function FirstPartyExtRow({
  label,
  description,
  icon,
  badge,
  isOpen,
  onToggle,
  children,
}: FirstPartyRowProps) {
  return (
    <Collapsible open={isOpen} onOpenChange={onToggle}>
      <Item render={<CollapsibleTrigger />}>
        <ItemMedia framed>{icon}</ItemMedia>
        <ItemContent>
          <ItemTitle>{label}</ItemTitle>
          <ItemDescription>{description}</ItemDescription>
        </ItemContent>
        {badge}
      </Item>
      <CollapsiblePanel className="mb-2 mt-1 rounded-control border border-line bg-surface-app">
        {isOpen ? children : null}
      </CollapsiblePanel>
    </Collapsible>
  );
}

function ToolFilterMenu<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const selected = options.find((option) => option.value === value);
  const triggerLabel =
    value === "all"
      ? label === "Category"
        ? "All categories"
        : `All ${label.toLowerCase()}s`
      : (selected?.label ?? label);
  return (
    <Menu>
      <MenuTrigger
        render={<Button type="button" variant="outline" color="gray" />}
      >
        <MixerHorizontalIcon />
        <span>{triggerLabel}</span>
        <ChevronDownIcon />
      </MenuTrigger>
      <MenuPopup size="sm" align="start">
        {options.map((option) => (
          <MenuItem key={option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}

export interface ResolvedScreenDropPoint {
  screenId: string;
  x: number;
  y: number;
}

interface AssetLibraryPanelProps {
  context: DesignExtensionSlotContext;
  /**
   * Optional viewport-point → screen-content-point resolver, supplied by the
   * DesignEditor owner. This panel only has `context.zoom`/`viewMode`/
   * `screens` (id/filename/fileType) — it does NOT have per-screen overview
   * frame geometry or camera pan/offset, so it cannot do this conversion
   * itself (see the report for why: that state lives in DesignEditor's
   * MultiScreenCanvas-facing camera/frame-geometry state, which this panel
   * does not own and this change does not touch).
   *
   * Contract: given a viewport point (`event.clientX`/`clientY` from a native
   * HTML5 drag event), return the screen id plus the point converted into
   * that screen's own content px (the same space
   * `insert-design-native-asset`'s `x`/`y` expect — NOT viewport px), or
   * `null` when the point isn't over any screen (e.g. dropped on empty
   * overview canvas, over the board surface, or the editor is in
   * single-screen mode and the point is outside that screen's iframe).
   *
   * When omitted by another host, this panel falls back to sending the raw
   * viewport point as `x`/`y` with no `screenId`, which the action already
   * handles safely
   * (a raw client point rarely lands inside a real screen's small content
   * bounds, and even when it coincidentally does, worst case is an
   * imprecisely-placed insert — never a crash or data loss; see
   * isUsableDropPosition's fallback-to-append behavior in that action for
   * the "can't convert" case generally).
   */
  resolveScreenPoint?: (point: {
    clientX: number;
    clientY: number;
  }) => ResolvedScreenDropPoint | null;
}

type FigmaLibraryAsset = {
  id: string;
  kind: "component" | "component_set";
  fileKey: string;
  nodeId: string | null;
  componentKey: string | null;
  name: string;
  description: string | null;
  thumbnailUrl: string | null;
  renderUrl: string | null;
  insertUrl: string | null;
  sourceUrl: string | null;
  containingFrame: { name: string | null; nodeId: string | null } | null;
  updatedAt: string | null;
};

type FigmaLibraryResponse = {
  fileKey: string;
  total: number;
  returned: number;
  assets: FigmaLibraryAsset[];
};

type DesignNativeAssetKind =
  | "section-frame"
  | "text-block"
  | "button"
  | "card"
  | "input"
  | "nav-bar"
  | "hero"
  | "feature-grid";

type DesignNativeAsset = {
  kind: DesignNativeAssetKind;
  title: string;
  description: string;
  category: "primitive" | "component" | "layout";
  componentName: string;
};

type DesignNativeAssetsResponse = {
  source: "design-native";
  assets: DesignNativeAsset[];
};

const NATIVE_ASSET_CATEGORY_LABELS: Record<
  DesignNativeAsset["category"],
  string
> = {
  primitive: "Primitive",
  component: "Component",
  layout: "Layout",
};

export function AssetLibraryPanel({
  context,
  resolveScreenPoint,
}: AssetLibraryPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [assetPickerReady, setAssetPickerReady] = useState(false);
  const [nativeSearchQuery, setNativeSearchQuery] = useState("");
  const [draggedNativeAsset, setDraggedNativeAsset] =
    useState<DesignNativeAsset | null>(null);
  const [dropOverlayLeft, setDropOverlayLeft] = useState<number | null>(null);
  const [figmaFileInput, setFigmaFileInput] = useState("");
  const [figmaQueryInput, setFigmaQueryInput] = useState("");
  const [figmaRequest, setFigmaRequest] = useState<{
    fileUrl: string;
    query?: string;
  } | null>(null);
  const nativeAssets = useActionQuery<DesignNativeAssetsResponse>(
    "list-design-native-assets",
  );
  const insertNativeAsset = useActionMutation("insert-design-native-asset");
  const insertAsset = useActionMutation("insert-asset");
  const insertFigmaAsset = useActionMutation("insert-figma-library-asset");
  const figmaAssets = useActionQuery<FigmaLibraryResponse>(
    "list-figma-library-assets",
    figmaRequest
      ? {
          fileUrl: figmaRequest.fileUrl,
          query: figmaRequest.query,
          limit: 48,
          renderFormat: "svg",
        }
      : undefined,
    { enabled: Boolean(figmaRequest) },
  );
  const filteredNativeAssets = useMemo(() => {
    const assets = nativeAssets.data?.assets ?? [];
    const query = nativeSearchQuery.trim().toLowerCase();
    if (!query) return assets;
    return assets.filter((asset) =>
      [
        asset.title,
        asset.description,
        asset.componentName,
        asset.category,
        NATIVE_ASSET_CATEGORY_LABELS[asset.category],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [nativeAssets.data?.assets, nativeSearchQuery]);
  const canInsertNativeAssets = Boolean(context.activeFileId);
  const notifyAssetInserted = useCallback(
    (result: unknown, title: string) => {
      if (!result || typeof result !== "object") return;
      const row = result as Record<string, unknown>;
      context.onAssetInserted?.({
        fileId: typeof row.fileId === "string" ? row.fileId : undefined,
        nodeId:
          typeof row.insertedNodeId === "string"
            ? row.insertedNodeId
            : undefined,
        selector:
          typeof row.insertedSelector === "string"
            ? row.insertedSelector
            : undefined,
        title,
      });
    },
    [context],
  );

  const handleReady = useCallback(
    (_payload: unknown, _event: MessageEvent, ref: EmbeddedAppRef) => {
      setAssetPickerReady(true);
      ref.postMessage("configure", {
        mediaType: "image",
        layout: "vertical",
        callerAppId: "design",
      });
    },
    [],
  );

  const handleMessage = useCallback(
    (name: string, payload: unknown) => {
      if (name === "close") {
        setAssetPickerReady(false);
        return;
      }
      if (name !== "chooseImage" && name !== "chooseAsset") return;

      const url = pickedAssetImageSource(payload);
      if (!url) {
        toast.add({
          type: "error",
          title: "No image URL returned from Assets picker.",
        });
        return;
      }

      const p = payload as PickedAssetPayload;
      const title = pickedAssetString(p.title) ?? undefined;
      const altText = pickedAssetString(p.altText) ?? undefined;
      const assetId = pickedAssetString(p.assetId) ?? undefined;
      const mimeType = pickedAssetString(p.mimeType) ?? "";
      const mediaType = mimeType.startsWith("video/") ? "video" : "image";

      insertAsset.mutate(
        {
          assetUrl: url,
          assetId,
          title,
          altText,
          mediaType: mediaType as "image" | "video",
          designId: context.designId || undefined,
          fileId: context.activeFileId || undefined,
        },
        {
          onSuccess: (result) => {
            notifyAssetInserted(result, title ?? altText ?? "Asset");
            toast.add({
              type: "success",
              title: "Asset inserted into design.",
            });
          },
          onError: (error) => {
            reportWriteFailure(error, { label: "Failed to insert asset." });
          },
        },
      );
    },
    [context.designId, context.activeFileId, insertAsset, notifyAssetInserted],
  );

  const handleInsertNativeAsset = useCallback(
    (
      asset: DesignNativeAsset,
      dropPosition?: { x: number; y: number; screenId?: string },
    ) => {
      if (!context.activeFileId) {
        toast.add({
          type: "error",
          title: "Open a design screen first to insert assets.",
        });
        return;
      }
      insertNativeAsset.mutate(
        {
          kind: asset.kind,
          designId: context.designId || undefined,
          fileId: context.activeFileId || undefined,
          screenId: dropPosition?.screenId,
          x: dropPosition?.x,
          y: dropPosition?.y,
        },
        {
          onSuccess: (result) => {
            notifyAssetInserted(result, asset.title);
            toast.add({
              type: "success",
              title: `${asset.title} inserted into design.`,
            });
          },
          onError: (error) => {
            toast.add({
              type: "error",
              title: error.message || "Failed to insert Design asset.",
            });
          },
        },
      );
    },
    [
      context.activeFileId,
      context.designId,
      insertNativeAsset,
      notifyAssetInserted,
    ],
  );

  const clearNativeAssetDrag = useCallback(() => {
    setDraggedNativeAsset(null);
    setDropOverlayLeft(null);
  }, []);

  useEffect(() => {
    if (!draggedNativeAsset) return;
    window.addEventListener("dragend", clearNativeAssetDrag);
    return () => window.removeEventListener("dragend", clearNativeAssetDrag);
  }, [clearNativeAssetDrag, draggedNativeAsset]);

  const handleNativeAssetDragStart = (
    event: ReactDragEvent<HTMLDivElement>,
    asset: DesignNativeAsset,
  ) => {
    if (!canInsertNativeAssets || insertNativeAsset.isPending) {
      event.preventDefault();
      return;
    }
    setDraggedNativeAsset(asset);
    setDropOverlayLeft(panelRef.current?.getBoundingClientRect().right ?? 0);
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", asset.title);
  };

  const handleNativeAssetDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!draggedNativeAsset) return;
    const resolved = resolveScreenPoint?.({
      clientX: event.clientX,
      clientY: event.clientY,
    });
    if (resolveScreenPoint && !resolved) {
      clearNativeAssetDrag();
      return;
    }
    handleInsertNativeAsset(
      draggedNativeAsset,
      resolved
        ? { x: resolved.x, y: resolved.y, screenId: resolved.screenId }
        : { x: event.clientX, y: event.clientY },
    );
    clearNativeAssetDrag();
  };

  const handleBrowseFigma = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fileUrl = figmaFileInput.trim();
    if (!fileUrl) return;
    const query = figmaQueryInput.trim();
    setFigmaRequest({ fileUrl, query: query || undefined });
  };

  const handleInsertFigmaAsset = (asset: FigmaLibraryAsset) => {
    const renderUrl = asset.insertUrl ?? asset.renderUrl ?? asset.thumbnailUrl;
    if (!renderUrl) {
      toast.add({
        type: "error",
        title: "Figma did not return an insertable render URL.",
      });
      return;
    }
    insertFigmaAsset.mutate(
      {
        renderUrl,
        fileKey: asset.fileKey,
        nodeId: asset.nodeId ?? undefined,
        componentKey: asset.componentKey ?? undefined,
        kind: asset.kind,
        name: asset.name,
        description: asset.description ?? undefined,
        sourceUrl: asset.sourceUrl ?? undefined,
        designId: context.designId || undefined,
        fileId: context.activeFileId || undefined,
      },
      {
        onSuccess: (result) => {
          notifyAssetInserted(result, asset.name);
          toast.add({
            type: "success",
            title: "Figma asset inserted into design.",
          });
        },
        onError: (error) => {
          toast.add({
            type: "error",
            title: error.message || "Failed to insert Figma asset.",
          });
        },
      },
    );
  };

  return (
    <div ref={panelRef} className="flex min-h-0 flex-1 flex-col">
      <Tabs defaultValue="native" className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-line-subtle px-2 py-1.5">
          <SegmentedTabsList className="w-full">
            <SegmentedTabsTab value="native">
              <ViewGridIcon />
              Design
            </SegmentedTabsTab>
            <SegmentedTabsTab value="media">
              <ImageIcon />
              Media
            </SegmentedTabsTab>
            {SHOW_FIGMA_ASSET_TAB ? (
              <SegmentedTabsTab value="figma">
                <FigmaLogoIcon />
                Figma
              </SegmentedTabsTab>
            ) : null}
          </SegmentedTabsList>
        </div>

        <TabsPanel
          value="native"
          className="m-0 min-h-0 flex-1 overflow-y-auto p-2.5"
        >
          {nativeAssets.isLoading && (
            <div className="flex flex-col gap-1.5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-16">
                  <Skeleton />
                </div>
              ))}
            </div>
          )}

          {nativeAssets.isError && (
            <Callout color="warning">
              <CalloutText>{nativeAssets.error.message}</CalloutText>
            </Callout>
          )}

          {!nativeAssets.isLoading && nativeAssets.data && (
            <div className="flex flex-col gap-2">
              <p className="type-caption text-fg-muted">
                Drag Design elements into the canvas to add them to the current
                screen.
              </p>
              <Input
                value={nativeSearchQuery}
                onChange={(event) => setNativeSearchQuery(event.target.value)}
                placeholder="Search Design assets"
              >
                <InputSlot side="left">
                  <MagnifyingGlassIcon />
                </InputSlot>
              </Input>
              {filteredNativeAssets.length === 0 ? (
                <Callout color="gray">
                  <CalloutText>No Design assets match this search.</CalloutText>
                </Callout>
              ) : (
                <div role="list" className="flex flex-col gap-1.5">
                  {filteredNativeAssets.map((asset) => (
                    <Item
                      key={asset.kind}
                      variant="outline"
                      role="listitem"
                      aria-disabled={
                        !canInsertNativeAssets || insertNativeAsset.isPending
                      }
                      draggable={
                        canInsertNativeAssets && !insertNativeAsset.isPending
                      }
                      onDragStart={(event) =>
                        handleNativeAssetDragStart(event, asset)
                      }
                      onDragEnd={clearNativeAssetDrag}
                      className={cn(
                        canInsertNativeAssets && !insertNativeAsset.isPending
                          ? "cursor-grab active:cursor-grabbing"
                          : "cursor-not-allowed opacity-50",
                      )}
                    >
                      <ItemMedia framed>
                        <ViewGridIcon />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>
                          {asset.title}
                          <Badge variant="outline" color="gray">
                            {NATIVE_ASSET_CATEGORY_LABELS[asset.category]}
                          </Badge>
                        </ItemTitle>
                        <ItemDescription>{asset.description}</ItemDescription>
                      </ItemContent>
                    </Item>
                  ))}
                </div>
              )}
            </div>
          )}
        </TabsPanel>

        <TabsPanel
          value="media"
          className="m-0 flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="relative min-h-135 flex-1 overflow-hidden bg-surface-app">
            {!assetPickerReady && (
              <div className="absolute inset-0 z-10 p-2.5">
                <Skeleton />
              </div>
            )}
            <EmbeddedApp
              url={assetsPickerUrl()}
              title="Assets picker"
              onLoad={() => setAssetPickerReady(true)}
              onReady={handleReady}
              onMessage={handleMessage}
              className="h-full w-full"
            />
          </div>
        </TabsPanel>

        {SHOW_FIGMA_ASSET_TAB ? (
          <TabsPanel
            value="figma"
            className="m-0 min-h-0 flex-1 overflow-y-auto p-2.5"
          >
            <form
              className="flex flex-col gap-1.5"
              onSubmit={handleBrowseFigma}
            >
              <Input
                value={figmaFileInput}
                onChange={(event) => setFigmaFileInput(event.target.value)}
                placeholder="Figma file URL or key"
              />
              <div className="flex gap-1.5">
                <Input
                  value={figmaQueryInput}
                  onChange={(event) => setFigmaQueryInput(event.target.value)}
                  placeholder="Search components"
                  className="min-w-0 flex-1"
                />
                <Button
                  type="submit"
                  disabled={!figmaFileInput.trim() || figmaAssets.isFetching}
                >
                  <MagnifyingGlassIcon />
                  {figmaAssets.isFetching ? "Loading" : "Browse"}
                </Button>
              </div>
            </form>

            {figmaAssets.isError && (
              <Callout color="warning" className="mt-2">
                <CalloutText>{figmaAssets.error.message}</CalloutText>
              </Callout>
            )}

            {figmaAssets.isFetching && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="aspect-square">
                    <Skeleton />
                  </div>
                ))}
              </div>
            )}

            {!figmaAssets.isFetching &&
              figmaAssets.data &&
              figmaAssets.data.assets.length === 0 && (
                <Callout color="gray" className="mt-2">
                  <CalloutText>
                    No components matched this Figma file and search.
                  </CalloutText>
                </Callout>
              )}

            {!figmaAssets.isFetching &&
              figmaAssets.data &&
              figmaAssets.data.assets.length > 0 && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <div className="type-caption flex items-center justify-between gap-2 text-fg-muted">
                    <span>
                      {figmaAssets.data.returned} of {figmaAssets.data.total}
                    </span>
                    <span className="truncate">{figmaAssets.data.fileKey}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {figmaAssets.data.assets.map((asset) => {
                      const preview = asset.thumbnailUrl ?? asset.renderUrl;
                      const canInsert = Boolean(
                        context.activeFileId &&
                        (asset.insertUrl ??
                          asset.renderUrl ??
                          asset.thumbnailUrl),
                      );
                      return (
                        <div
                          key={asset.id}
                          className="overflow-hidden rounded-control border border-line bg-surface-app"
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            color="gray"
                            className="aspect-square h-auto w-full"
                            disabled={!canInsert || insertFigmaAsset.isPending}
                            onClick={() => handleInsertFigmaAsset(asset)}
                          >
                            {preview ? (
                              <img
                                src={preview}
                                alt={asset.name}
                                className="size-full object-contain p-2"
                                loading="lazy"
                              />
                            ) : (
                              <span className="flex size-full items-center justify-center text-fg-muted">
                                <ViewGridIcon />
                              </span>
                            )}
                          </Button>
                          <div className="border-t border-line-subtle px-1.5 py-1">
                            <div className="flex items-center gap-1">
                              <span className="type-label-small min-w-0 flex-1 truncate">
                                {asset.name}
                              </span>
                              {asset.sourceUrl && (
                                <IconButtonLink
                                  href={asset.sourceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  variant="ghost"
                                  color="gray"
                                  size="sm"
                                  aria-label="Open in Figma"
                                >
                                  <ExternalLinkIcon />
                                </IconButtonLink>
                              )}
                            </div>
                            <p className="type-caption mt-0.5 truncate text-fg-muted">
                              {asset.kind === "component_set"
                                ? "Component set"
                                : "Component"}
                              {asset.containingFrame?.name
                                ? ` · ${asset.containingFrame.name}`
                                : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
          </TabsPanel>
        ) : null}
      </Tabs>

      {draggedNativeAsset && dropOverlayLeft !== null ? (
        <div
          className="fixed bottom-0 right-0 top-0 z-[120] cursor-copy"
          style={{ left: dropOverlayLeft }}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }}
          onDrop={handleNativeAssetDrop}
        >
          <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-xl border border-dashed border-fill-brand bg-fill-brand-subtle text-fg-brand">
            <div className="type-label rounded-control border border-line bg-surface-raised px-3 py-2 shadow-sm">
              Drop to add {draggedNativeAsset.title} to this design
            </div>
          </div>
        </div>
      ) : null}

      {!context.activeFileId && (
        <Callout color="warning">
          <CalloutText>
            Open a design screen first to insert assets.
          </CalloutText>
        </Callout>
      )}
    </div>
  );
}

interface TokenAuditorPanelProps {
  context: DesignExtensionSlotContext;
}

function TokenAuditorPanel({ context }: TokenAuditorPanelProps) {
  const t = useT();

  const handleAskAgent = () => {
    sendToDesignAgentChat({
      message:
        "Run a token audit on the active design: index CSS custom properties, surface any hard-coded colours that should be tokens, flag clashes, and suggest fixes.",
      context: [
        `Design id: ${context.designId}`,
        context.activeFileId ? `Active file id: ${context.activeFileId}` : null,
        "Call index-design-tokens to parse CSS vars, then preview-design-token-edit for suggested changes.",
      ]
        .filter(Boolean)
        .join("\n"),
      submit: true,
      openSidebar: true,
    });
  };

  return (
    <div className="p-2.5">
      <p className="type-caption mb-2 text-fg-muted">
        Index CSS custom property usage across the active design, surface
        hard-coded colours that should be tokens, and flag clashes.
      </p>
      <div className="type-caption mb-1.5 text-fg-muted">
        Token reads and tweaks are available for all source types. Source
        write-back (globals.css / tailwind.config) is gated on bridge hardening.
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button type="button" onClick={handleAskAgent}>
          <ChatBubbleIcon />
          {t("designEditor.askAgent") || "Ask agent"}
        </Button>
      </div>
    </div>
  );
}

export function DesignExtensionsPanel({
  context,
  className,
  hideAssetLibrary = false,
  title,
  enableExtensionDiscovery = false,
}: DesignExtensionsPanelProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const providerStatus = useAgentEngineConfigured();
  const providerReady = providerStatus.state === "configured";
  const [createOpen, setCreateOpen] = useState(false);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<ToolSourceFilter>("all");
  const [categoryFilter, setCategoryFilter] =
    useState<ToolCategoryFilter>("all");
  const [openFirstParty, setOpenFirstParty] = useState<FirstPartyExtId | null>(
    null,
  );
  const slotId = DESIGN_EDITOR_EXTENSION_SLOT_ID;
  const {
    data: installs = [],
    isLoading,
    isError: installsErrored,
  } = useSlotInstalls(slotId);
  const { data: available = [], isError: availableErrored } =
    useAvailableExtensions(slotId, enableExtensionDiscovery);
  const installedIds = useMemo(
    () => new Set(installs.map((install) => install.extensionId)),
    [installs],
  );
  const installable = available.filter(
    (extension) => !installedIds.has(extension.extensionId),
  );

  const toggleFirstParty = (id: FirstPartyExtId) => {
    setOpenFirstParty((prev) => (prev === id ? null : id));
  };

  const refreshProviderStatus = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("agent-engine:configured-changed"));
    }
  }, []);

  const submitCreatePrompt: CreateExtensionSubmitHandler = (text: string) => {
    if (!providerReady) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    sendToDesignAgentChat({
      message: text,
      context: buildExtensionCreateContext(trimmed, context),
      submit: true,
      openSidebar: true,
      newTab: true,
    });
    setCreateOpen(false);
  };

  const installExtension = async (extensionId: string) => {
    setInstallingId(extensionId);
    try {
      // Awaits both slot queries' refetch, not just firing invalidation —
      // see installExtensionRequest's doc comment for the duplicate-install
      // race this closes: installingId (and therefore the disabled Install
      // button) must stay set until the "Available" list has actually
      // dropped this extension, not just until the POST resolves.
      await installExtensionRequest(slotId, extensionId, queryClient);
    } catch (error) {
      reportWriteFailure(error, {
        label: t("designEditor.extensionsInstallError"),
      });
    } finally {
      setInstallingId(null);
    }
  };

  const allFirstPartyRows: FirstPartyRow[] = [
    {
      id: "design.asset-library",
      label: "Asset Library",
      description: "Browse & insert assets into the active screen",
      category: "plugins",
      icon: <ImageIcon />,
      panel: <AssetLibraryPanel context={context} />,
    },
    {
      id: "design.token-auditor",
      label: "Token Auditor",
      description: "Audit CSS token usage, flag clashes",
      category: "tokens",
      icon: <IconAssembly />,
      panel: <TokenAuditorPanel context={context} />,
    },
  ];
  const firstPartyRows = allFirstPartyRows.filter(
    (row) => !hideAssetLibrary || row.id !== "design.asset-library",
  );
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const sourceMatches = (source: ToolSourceFilter) =>
    !enableExtensionDiscovery ||
    sourceFilter === "all" ||
    sourceFilter === source;
  const categoryMatches = (category: ToolCategoryFilter) =>
    categoryFilter === "all" || categoryFilter === category;
  const textMatches = (name: string, description?: string | null) => {
    if (!normalizedSearch) return true;
    return `${name} ${description ?? ""}`
      .toLowerCase()
      .includes(normalizedSearch);
  };
  const visibleFirstPartyRows = firstPartyRows.filter(
    (row) =>
      sourceMatches("built-in") &&
      categoryMatches(row.category) &&
      textMatches(row.label, row.description),
  );
  const visibleInstalls = installs.filter(
    (install) =>
      sourceMatches("extensions") &&
      categoryMatches("plugins") &&
      textMatches(install.name, install.description),
  );
  const visibleInstallable = enableExtensionDiscovery
    ? installable.filter(
        (extension) =>
          sourceMatches("extensions") &&
          categoryMatches("plugins") &&
          textMatches(extension.name, extension.description),
      )
    : [];
  const hasAnyVisibleTool =
    visibleFirstPartyRows.length > 0 ||
    visibleInstalls.length > 0 ||
    visibleInstallable.length > 0;
  const showPluginsEmptyState =
    enableExtensionDiscovery &&
    !hasAnyVisibleTool &&
    categoryFilter === "plugins" &&
    !normalizedSearch &&
    sourceFilter !== "built-in";

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div className="flex min-h-8 shrink-0 items-center gap-2 border-b border-line-subtle px-3">
        <h3 className="type-label min-w-0 flex-1 truncate text-fg">
          {title ?? t("designEditor.extensions")}
        </h3>
        {enableExtensionDiscovery ? (
          <CreateExtensionPopover
            open={createOpen}
            onOpenChange={setCreateOpen}
            onSubmit={submitCreatePrompt}
            providerStatus={providerStatus.state}
            onProviderConnected={refreshProviderStatus}
            onRetryProvider={refreshProviderStatus}
          />
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-3">
        <Input
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search all tools"
          className="mb-3"
        >
          <InputSlot side="left">
            <MagnifyingGlassIcon />
          </InputSlot>
        </Input>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {enableExtensionDiscovery ? (
            <ToolFilterMenu
              label="Source"
              value={sourceFilter}
              onChange={setSourceFilter}
              options={[
                { value: "all", label: "Source" },
                { value: "built-in", label: "Built-in" },
                { value: "extensions", label: "Extensions" },
              ]}
            />
          ) : null}
          <ToolFilterMenu
            label="Category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: "all", label: "Category" },
              { value: "shader", label: "Shaders" },
              { value: "tokens", label: "Tokens" },
              ...(enableExtensionDiscovery
                ? [{ value: "plugins" as const, label: "Plugins" }]
                : []),
            ]}
          />
        </div>

        {(installsErrored ||
          (enableExtensionDiscovery && availableErrored)) && (
          <Callout color="warning" className="mb-3">
            <CalloutText>
              Couldn&apos;t load extensions. Built-in tools are still available
              below — check your connection and try again.
            </CalloutText>
          </Callout>
        )}

        {isLoading ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-12">
                <Skeleton />
              </div>
            ))}
          </div>
        ) : (
          <>
            {visibleInstalls.length > 0 ? (
              <div className="mb-6">
                <p className="type-label mb-2 text-fg-muted">Recents</p>
                <div className="flex flex-col gap-2">
                  {visibleInstalls.map((install) => (
                    <EmbeddedExtension
                      key={install.installId}
                      extensionId={install.extensionId}
                      slotId={slotId}
                      context={context}
                      initialHeight={180}
                      className="overflow-hidden rounded-control border border-line bg-surface-app"
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {visibleFirstPartyRows.length > 0 ? (
              <div className="mb-6">
                <p className="type-label mb-2 text-fg-muted">Suggested</p>
                <div className="flex flex-col gap-1">
                  {visibleFirstPartyRows.map((row) => (
                    <FirstPartyExtRow
                      key={row.id}
                      id={row.id}
                      label={row.label}
                      description={row.description}
                      icon={row.icon}
                      badge={row.badge}
                      isOpen={openFirstParty === row.id}
                      onToggle={() => toggleFirstParty(row.id)}
                    >
                      {row.panel}
                    </FirstPartyExtRow>
                  ))}
                </div>
              </div>
            ) : null}

            {visibleInstallable.length > 0 ? (
              <div className="border-t border-line-subtle pt-4">
                <p className="type-label mb-2 text-fg-muted">Available</p>
                <div className="flex flex-col gap-1">
                  {visibleInstallable.map((extension) => (
                    <Item
                      key={extension.extensionId}
                      render={
                        <button
                          type="button"
                          disabled={installingId === extension.extensionId}
                        />
                      }
                      onClick={() => installExtension(extension.extensionId)}
                    >
                      <ItemMedia framed>
                        <IconPuzzle />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>{extension.name}</ItemTitle>
                        <ItemDescription>
                          {extension.description || "Extension"}
                        </ItemDescription>
                      </ItemContent>
                      <Badge variant="soft" color="gray">
                        {t("designEditor.extensionsInstall")}
                      </Badge>
                    </Item>
                  ))}
                </div>
              </div>
            ) : null}

            {!hasAnyVisibleTool ? (
              <div className="py-12 text-center">
                <div className="mx-auto mb-3 flex size-9 items-center justify-center rounded-control bg-fill-neutral text-fg-muted">
                  <MagnifyingGlassIcon />
                </div>
                <p className="type-label text-fg">
                  {showPluginsEmptyState
                    ? "No plugins installed"
                    : "No tools found"}
                </p>
                <p className="type-body-small mx-auto mt-1 max-w-52 text-fg-muted">
                  {showPluginsEmptyState
                    ? "Create a plugin or clear the Category filter to browse built-in tools."
                    : "Try another search or clear the filters."}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function CreateExtensionPopover({
  open,
  onOpenChange,
  onSubmit,
  providerStatus,
  onProviderConnected,
  onRetryProvider,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: CreateExtensionSubmitHandler;
  providerStatus: AgentEngineConfiguredState;
  onProviderConnected: () => void;
  onRetryProvider: () => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const providerReady = providerStatus === "configured";
  const canSubmit = providerReady && draft.trim().length > 0;
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!providerReady || !canSubmit) return;
    onSubmit(draft);
    setDraft("");
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            color="gray"
            aria-label={t("designEditor.addExtension")}
          />
        }
      >
        Create
      </PopoverTrigger>
      <PopoverPopup align="end" sideOffset={8} className="w-80 p-3">
        <div className="flex flex-col gap-3">
          {providerReady ? null : providerStatus === "missing" ? (
            <BuilderSetupCard
              fullWidth
              layout="sidebar"
              onConnected={onProviderConnected}
            />
          ) : providerStatus === "unavailable" ? (
            <Callout color="gray" role="status">
              <CalloutText>
                {t("agentChat.setup.providerStatusUnavailable")}
              </CalloutText>
              <Button
                type="button"
                variant="ghost"
                color="gray"
                size="sm"
                onClick={onRetryProvider}
              >
                {t("agentChat.common.retry")}
              </Button>
            </Callout>
          ) : null}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <p className="type-label-large px-0.5 text-fg">
              {t("designEditor.extensionsPromptTitle")}
            </p>
            <TextArea
              autoFocus
              value={draft}
              onValueChange={setDraft}
              placeholder={t("designEditor.extensionsPlaceholder")}
              disabled={!providerReady && providerStatus !== "unknown"}
              rows={4}
              className="resize-none"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                color="gray"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!canSubmit}>
                Create
              </Button>
            </div>
          </form>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
