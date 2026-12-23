import { trackEvent } from "@agent-native/core/client/analytics";
import { appApiPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";
import {
  type AgentChatContextItem,
  type ComposerContextMenuItem,
  type ComposerContextSnapshot,
  type ComposerDraftSnapshot,
  type PromptComposerProps,
  type PromptComposerSubmitOptions,
  type TiptapComposerHandle,
} from "@agent-native/toolkit/app/chat/composer/index";
import { AgentMark } from "@agent-native/toolkit/app/shared";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared";
import { useEagerFileUploads } from "@agent-native/toolkit/composer/use-eager-file-uploads";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { Toggle } from "@agent-native/toolkit/ui/base-ui/toggle";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { ColorWheelIcon, ViewGridIcon } from "@radix-ui/react-icons";
import type { DesignHarnessOptions } from "@shared/design-harness/options";
import { IconArrowsSplit, IconArtboard } from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  type ComponentType,
  type ReactNode,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

import {
  TemplatePickerControl,
  type PromptTemplateOption,
} from "@/components/editor/design-start-pickers";

export type { PromptTemplateOption } from "@/components/editor/design-start-pickers";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Dialog, DialogPopup } from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  Popover,
  PopoverPopup,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";

import {
  isVisualImageAttachment,
  MissingVisualImagePayloadError,
} from "@/lib/chat-image-attachments";
import { createDesignPromptAttachmentAdapter } from "@/lib/prompt-attachment-adapter";
import { preparePromptImageAttachment } from "@/lib/prompt-image-optimization";
import {
  MAX_IMAGE_ATTACHMENT_BYTES,
  MAX_IMAGE_ATTACHMENT_MB,
  MAX_TOTAL_IMAGE_ATTACHMENT_BYTES,
  MAX_TOTAL_IMAGE_ATTACHMENT_MB,
  capExtractedUploadText,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_FILES_PER_REQUEST,
  MAX_UPLOAD_MB,
} from "@/lib/upload-limits";
import { cn } from "@/lib/utils";

export interface UploadedFile {
  path: string;
  originalName: string;
  filename: string;
  type: string;
  size: number;
  textContent?: string;
  textTruncated?: boolean;
  textUnreadable?: boolean;
  textUnsupported?: boolean;
  dataUrl?: string;
}

function promptAttachmentSizeLimit(
  files: readonly File[],
): "images" | "attachments" | null {
  const images = files.filter(isVisualImageAttachment);
  if (
    images.some((file) => file.size > MAX_IMAGE_ATTACHMENT_BYTES) ||
    images.reduce((sum, file) => sum + file.size, 0) >
      MAX_TOTAL_IMAGE_ATTACHMENT_BYTES
  ) {
    return "images";
  }
  if (
    files
      .filter((file) => !isVisualImageAttachment(file))
      .reduce((sum, file) => sum + file.size, 0) > MAX_UPLOAD_BYTES
  ) {
    return "attachments";
  }
  return null;
}

function splitUploadBatches<T extends { file: File }>(
  files: readonly T[],
): T[][] {
  const batches: T[][] = [];
  let batch: T[] = [];
  let batchBytes = 0;
  for (const item of files) {
    if (
      batch.length > 0 &&
      (batch.length >= MAX_UPLOAD_FILES_PER_REQUEST ||
        batchBytes + item.file.size > MAX_UPLOAD_BYTES)
    ) {
      batches.push(batch);
      batch = [];
      batchBytes = 0;
    }
    batch.push(item);
    batchBytes += item.file.size;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

const MAX_TOTAL_CHAT_IMAGE_DATA_URL_BYTES = 3_000_000;
const DEFAULT_MAX_CHAT_IMAGE_DATA_URL_BYTES = 1_250_000;

const loadPromptComposer = () =>
  import("@agent-native/toolkit/composer").then(({ PromptComposer }) => ({
    default: PromptComposer,
  }));
const LazyPromptComposer = lazy(loadPromptComposer);
export function preloadPromptComposer() {
  void loadPromptComposer().catch(() => {});
}

export type PromptCreationMode = "design" | "app";

export type DesignSubmitOptions = PromptComposerSubmitOptions & {
  designOptions?: DesignHarnessOptions;
};

interface PromptPopoverProps {
  showDesignControls?: boolean;
  composerComponent?: ComponentType<PromptComposerProps>;
  inline?: boolean;
  submissionIdentity?: string;
  contextItems?: AgentChatContextItem[];
  contextMenuItems?: ComposerContextMenuItem[];
  includeDefaultMentionSearch?: boolean;
  onRemoveContextItem?: (key: string) => void;
  onRetryContextItem?: (key: string) => void;
  onPasteContext?: (clipboard: DataTransfer) => boolean;
  onSubmitError?: () => void;
  beforeSubmitContext?: (
    snapshot: ComposerContextSnapshot | undefined,
  ) => Promise<ComposerContextSnapshot | undefined>;
  composerRef?: React.Ref<TiptapComposerHandle>;
  initialText?: string | undefined;
  initialTextKey?: number | undefined;
  initialTextOverridesSavedDraft?: boolean;
  onPromptTextChange?: (text: string) => void;
  /** Row rendered inside the composer frame, above the editor. */
  composerHeaderSlot?: ReactNode;
  disabled?: boolean;
  submissionDisabled?: boolean;
  showModelSelector?: boolean;
  modelStatusChecksEnabled?: boolean;
  requireAgentEngine?: boolean;
  showMissingApiKeySetup?: boolean;
  hideProviderStatusNotice?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  placeholder?: string;
  onSkip?: () => void | boolean | Promise<void | boolean>;
  skipLabel?: string;
  showInlineSkip?: boolean;
  offerStartChoice?: boolean;
  onSubmit: (
    prompt: string,
    files: UploadedFile[],
    options: DesignSubmitOptions,
  ) => void | Promise<void>;
  onBeforeSubmit?: (
    draft?: ComposerDraftSnapshot,
  ) => boolean | Promise<boolean>;
  loading?: boolean;
  anchorRef?: React.RefObject<HTMLElement | null>;
  centered?: boolean;
  templateOptions?: PromptTemplateOption[];
  templatesLoading?: boolean;
  selectedTemplateId?: string | null;
  onTemplateChange?: (id: string | null) => void;
  creationMode?: PromptCreationMode;
  onCreationModeChange?: (mode: PromptCreationMode) => void;
  /**
   * Scopes the composer's localStorage draft key so an abandoned draft in
   * this popover never bleeds into a different popover instance (e.g. the
   * "generate design" and "tweak" popovers both mount unscoped composers
   * that would otherwise share the same global draft key). Defaults to a
   * scope derived from `title`, which is already distinct across the
   * current call sites; pass an explicit value (e.g. including a design id)
   * for finer isolation between instances that share the same title. The
   * popover further suffixes whatever scope it resolves with the active
   * org id (see `PromptPopover`'s `orgScopedDraftScope`), so an abandoned
   * draft never survives switching accounts either — callers never need to
   * fold the org id in themselves.
   */
  draftScope?: string;
  scopeDraftsToOrg?: boolean;
}

function isNestedPromptPopoverTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        "[data-agent-native-composer-popover],[data-agent-native-prompt-select],[data-agent-native-template-popover]",
      ),
    )
  );
}

function hasOpenNestedPromptPopoverSurface() {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector(
      ':is([data-agent-native-composer-popover],[data-agent-native-prompt-select],[data-agent-native-template-popover]):is([data-state="open"],[data-open])',
    ),
  );
}

export default function PromptPopover({
  composerComponent,
  inline = false,
  showDesignControls = false,
  submissionIdentity,
  contextItems,
  contextMenuItems,
  includeDefaultMentionSearch,
  onRemoveContextItem,
  onRetryContextItem,
  onPasteContext,
  onSubmitError,
  beforeSubmitContext,
  composerRef,
  initialText,
  initialTextKey,
  initialTextOverridesSavedDraft = false,
  onPromptTextChange,
  composerHeaderSlot,
  disabled = false,
  submissionDisabled = false,
  showModelSelector,
  modelStatusChecksEnabled,
  requireAgentEngine,
  showMissingApiKeySetup,
  hideProviderStatusNotice,
  open,
  onOpenChange: onPopoverOpenChange,
  title,
  placeholder,
  onSkip,
  skipLabel,
  showInlineSkip = false,
  offerStartChoice = false,
  onSubmit,
  onBeforeSubmit,
  loading = false,
  anchorRef,
  centered = false,
  templateOptions = [],
  templatesLoading = false,
  selectedTemplateId,
  onTemplateChange,
  creationMode,
  onCreationModeChange,
  draftScope,
  scopeDraftsToOrg = true,
}: PromptPopoverProps) {
  const t = useT();
  const attachmentLimitMessage = t("promptDialog.attachmentsTooLarge", {
    max: MAX_UPLOAD_MB,
  });
  const imageAttachmentLimitMessage = t(
    "promptDialog.imageAttachmentTooLarge",
    {
      perFile: MAX_IMAGE_ATTACHMENT_MB,
      total: MAX_TOTAL_IMAGE_ATTACHMENT_MB,
    },
  );
  const attachmentAdapter = useMemo(
    () =>
      createDesignPromptAttachmentAdapter(
        attachmentLimitMessage,
        imageAttachmentLimitMessage,
      ),
    [attachmentLimitMessage, imageAttachmentLimitMessage],
  );
  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!inline) onPopoverOpenChange(nextOpen);
    },
    [inline, onPopoverOpenChange],
  );
  const { data: org, isPending: orgPending } = useOrg({
    enabled: scopeDraftsToOrg,
  });
  const baseDraftScope = draftScope ?? title;
  const orgScopedDraftScope = scopeDraftsToOrg
    ? orgPending
      ? `${baseDraftScope}:pending`
      : `${baseDraftScope}:${org?.orgId ?? "none"}`
    : `${baseDraftScope}:anonymous`;
  const [experimentScope, setExperimentScope] = useState<string | null>(null);
  const experiment =
    showDesignControls && experimentScope === orgScopedDraftScope;
  const recoveryScope = `${orgScopedDraftScope}:${submissionIdentity ?? ""}`;
  const draftScopeRef = useRef(recoveryScope);
  draftScopeRef.current = recoveryScope;
  const [showStartChoice, setShowStartChoice] = useState(offerStartChoice);
  const [skipInFlight, setSkipInFlight] = useState(false);
  const skipInFlightRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const draftTextRef = useRef<string | undefined>(undefined);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [restoredPrompt, setRestoredPrompt] = useState<{
    text: string;
    initialTextKey: number | undefined;
    revision: number;
    draftScope: string;
  }>();
  const restorePromptText = useCallback(
    (text: string) => {
      setRestoredPrompt((current) => ({
        text,
        initialTextKey,
        draftScope: recoveryScope,
        revision: (current?.revision ?? 0) + 1,
      }));
    },
    [initialTextKey, recoveryScope],
  );
  const activeRestoredPrompt =
    restoredPrompt?.initialTextKey === initialTextKey &&
    restoredPrompt?.draftScope === recoveryScope
      ? restoredPrompt
      : undefined;
  useEffect(() => {
    if (open) return;
    if (submittingRef.current) return;
    setShowStartChoice(offerStartChoice);
    skipInFlightRef.current = false;
    setSkipInFlight(false);
  }, [open]);
  useEffect(() => {
    if (open) return;
    setTemplatePickerOpen(false);
    if (submittingRef.current) return;
    setRestoredPrompt(undefined);
  }, [open]);

  const deleteUploadedFile = useCallback(async (file: UploadedFile) => {
    const response = await fetch(appApiPath("/api/uploads"), {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ path: file.path }),
    });
    if (!response.ok) {
      throw new Error(`Upload cleanup failed (${response.status})`);
    }
  }, []);
  const uploadFilesToServer = useCallback(
    async (files: File[]): Promise<UploadedFile[]> => {
      if (files.length === 0) return [];
      const sizeLimit = promptAttachmentSizeLimit(files);
      if (sizeLimit === "images") throw new Error(imageAttachmentLimitMessage);
      if (sizeLimit === "attachments") throw new Error(attachmentLimitMessage);
      const imageFiles = files.filter(isVisualImageAttachment);
      const imageFileCount = imageFiles.length || 1;
      const maxImageDataUrlBytes = Math.min(
        DEFAULT_MAX_CHAT_IMAGE_DATA_URL_BYTES,
        Math.floor(MAX_TOTAL_CHAT_IMAGE_DATA_URL_BYTES / imageFileCount),
      );
      const preparedFiles: Array<{
        sourceIndex: number;
        file: File;
        dataUrl: string | null;
      }> = [];
      for (const [sourceIndex, file] of files.entries()) {
        if (!isVisualImageAttachment(file)) {
          preparedFiles.push({ sourceIndex, file, dataUrl: null });
          continue;
        }
        const prepared = await preparePromptImageAttachment(
          file,
          maxImageDataUrlBytes,
        );
        if (!prepared) throw new MissingVisualImagePayloadError();
        preparedFiles.push({
          sourceIndex,
          file: prepared.file,
          dataUrl: prepared.dataUrl,
        });
      }
      if (preparedFiles.some(({ file }) => file.size > MAX_UPLOAD_BYTES)) {
        throw new Error(attachmentLimitMessage);
      }
      const uploadedFiles: UploadedFile[] = [];
      try {
        for (const batch of splitUploadBatches(preparedFiles)) {
          const formData = new FormData();
          batch.forEach(({ file }) => formData.append("files", file));
          const res = await fetch(appApiPath("/api/uploads"), {
            method: "POST",
            body: formData,
          });
          if (!res.ok) {
            // coercion-ok: error responses may be non-JSON; the HTTP status is still thrown below.
            const body = await res.json().catch(() => null);
            throw new Error(
              typeof body?.error === "string"
                ? body.error
                : `Upload failed (${res.status})`,
            );
          }
          const uploaded = (await res.json()) as UploadedFile[];
          if (!Array.isArray(uploaded) || uploaded.length !== batch.length) {
            throw new Error(t("promptDialog.failedToUploadFile"));
          }
          uploadedFiles.push(
            ...uploaded.map((uploadedFile, batchIndex) => {
              const prepared = batch[batchIndex]!;
              const originalFile = files[prepared.sourceIndex];
              return {
                ...uploadedFile,
                ...(originalFile?.type
                  ? {
                      type: prepared.file.type || originalFile.type,
                    }
                  : {}),
                ...(prepared.file !== originalFile && originalFile
                  ? { originalName: originalFile.name }
                  : {}),
                ...(prepared.dataUrl ? { dataUrl: prepared.dataUrl } : {}),
              };
            }),
          );
        }
        return capExtractedUploadText(uploadedFiles);
      } catch (error) {
        const cleanupResults = await Promise.allSettled(
          uploadedFiles.map(deleteUploadedFile),
        );
        if (cleanupResults.some((result) => result.status === "rejected")) {
          console.error(
            "Prompt attachment upload cleanup failed",
            cleanupResults,
          );
        }
        throw error;
      }
    },
    [
      attachmentLimitMessage,
      deleteUploadedFile,
      imageAttachmentLimitMessage,
      t,
    ],
  );
  const handleRetainedFilesAbandoned = useCallback(
    (_files: readonly File[], discard: () => void) => {
      if (!submittingRef.current) discard();
    },
    [],
  );
  const {
    commitFiles,
    discardFiles,
    retainFiles,
    syncFiles,
    uploadFiles,
    uploading,
    reset: resetEagerUploads,
  } = useEagerFileUploads(uploadFilesToServer, {
    onDiscard: deleteUploadedFile,
    onRetainedFilesAbandoned: handleRetainedFilesAbandoned,
  });

  useEffect(() => {
    if (!open) {
      if (!submitting) {
        setSubmitting(false);
        resetEagerUploads();
      }
    }
  }, [open, resetEagerUploads, submitting]);

  const handleAttachmentsChange = useCallback(
    (files: File[]) => {
      syncFiles(files);
    },
    [syncFiles],
  );

  const handleSubmit = useCallback(
    async (
      text: string,
      files: File[],
      _references: unknown,
      options: PromptComposerSubmitOptions,
    ) => {
      if (submittingRef.current) return;
      const recoveryText =
        text === ATTACHMENT_ONLY_MESSAGE && files.length > 0
          ? (draftTextRef.current ?? "")
          : inline
            ? (draftTextRef.current ?? text)
            : text;
      const submissionScope = recoveryScope;
      submittingRef.current = true;
      setSubmitting(true);
      onOpenChange(false);
      let uploaded: UploadedFile[];
      let submissionOptions = options;
      try {
        const sizeLimit = promptAttachmentSizeLimit(files);
        if (sizeLimit === "images")
          throw new Error(imageAttachmentLimitMessage);
        if (sizeLimit === "attachments")
          throw new Error(attachmentLimitMessage);
        if (beforeSubmitContext)
          submissionOptions = {
            ...options,
            contextItems: await beforeSubmitContext(options.contextItems),
          };
        uploaded = await uploadFiles(files);
        if (
          uploaded.some(
            (file) => !Number.isSafeInteger(file.size) || file.size < 0,
          )
        ) {
          throw new Error(t("promptDialog.failedToUploadFile"));
        }
        if (uploaded.some((file) => file.size > MAX_UPLOAD_BYTES)) {
          throw new Error(attachmentLimitMessage);
        }
        if (draftScopeRef.current !== submissionScope)
          throw new Error(t("promptDialog.failedToSubmitPrompt"));
      } catch (error) {
        discardFiles(files);
        setSubmitting(false);
        submittingRef.current = false;
        onOpenChange(true);
        if (draftScopeRef.current === submissionScope)
          restorePromptText(recoveryText);
        onSubmitError?.();
        toast.add({
          type: "error",
          title:
            error instanceof MissingVisualImagePayloadError
              ? t("promptDialog.imageAttachmentUnavailable")
              : error instanceof Error
                ? error.message
                : t("promptDialog.failedToUploadFile"),
        });
        throw error;
      }
      try {
        retainFiles(files);
        await onSubmit(
          text,
          uploaded,
          experiment
            ? { ...submissionOptions, designOptions: { experiment: true } }
            : submissionOptions,
        );
        commitFiles(files);
        setSubmitting(false);
        submittingRef.current = false;
      } catch (error) {
        discardFiles(files);
        setSubmitting(false);
        submittingRef.current = false;
        onOpenChange(true);
        if (draftScopeRef.current === submissionScope)
          restorePromptText(recoveryText);
        onSubmitError?.();
        toast.add({
          type: "error",
          title:
            error instanceof MissingVisualImagePayloadError
              ? t("promptDialog.imageAttachmentUnavailable")
              : error instanceof Error
                ? error.message
                : t("promptDialog.failedToSubmitPrompt"),
        });
        throw error;
      }
    },
    [
      experiment,
      commitFiles,
      discardFiles,
      onOpenChange,
      onSubmit,
      onSubmitError,
      beforeSubmitContext,
      attachmentLimitMessage,
      imageAttachmentLimitMessage,
      recoveryScope,
      inline,
      retainFiles,
      restorePromptText,
      t,
      uploadFiles,
    ],
  );

  const hasLiveVirtualAnchor = !centered && Boolean(anchorRef?.current);
  const anchorModeWhileOpenRef = useRef(hasLiveVirtualAnchor);
  if (open) {
    anchorModeWhileOpenRef.current = hasLiveVirtualAnchor;
  }
  const hasVirtualAnchor = open
    ? hasLiveVirtualAnchor
    : anchorModeWhileOpenRef.current;

  const latestAnchorRef = useRef(anchorRef);
  latestAnchorRef.current = anchorRef;
  const lastAnchorRectRef = useRef<DOMRect | null>(null);
  const [virtualAnchorRef] = useState<
    React.RefObject<{ getBoundingClientRect: () => DOMRect }>
  >(() => ({
    current: {
      getBoundingClientRect: () => {
        const el = latestAnchorRef.current?.current;
        if (el?.isConnected) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 || rect.height > 0) {
            lastAnchorRectRef.current = rect;
            return rect;
          }
        }
        return (
          lastAnchorRectRef.current ??
          new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0)
        );
      },
    },
  }));
  const fixedAnchorRef = useRef<HTMLSpanElement>(null);
  const creationModeToggle =
    creationMode && onCreationModeChange ? (
      <CreationModeToggle
        mode={creationMode}
        onChange={onCreationModeChange}
        disabled={loading || uploading || submitting}
      />
    ) : null;
  const Composer = composerComponent ?? LazyPromptComposer;
  const promptComposer = (
    <Composer
      key={
        inline ? orgScopedDraftScope : (placeholder ?? t("home.describeBuild"))
      }
      autoFocus
      attachmentsEnabled
      attachmentAdapter={attachmentAdapter}
      inlineTextAttachments={false}
      maxDocumentAttachmentBytes={MAX_UPLOAD_BYTES}
      disabled={
        disabled ||
        loading ||
        submitting ||
        (inline && scopeDraftsToOrg && orgPending)
      }
      submissionDisabled={submissionDisabled}
      submitting={submitting}
      layoutVariant={inline ? "hero" : undefined}
      className={inline ? "design-home-prompt-composer-area" : undefined}
      voiceEnabled
      voiceChatEnabled={false}
      composerRef={composerRef}
      ariaLabel={placeholder ?? t("home.describeBuild")}
      showModelSelector={showModelSelector}
      modelStatusChecksEnabled={modelStatusChecksEnabled}
      requireAgentEngine={requireAgentEngine}
      showMissingApiKeySetup={showMissingApiKeySetup}
      hideProviderStatusNotice={hideProviderStatusNotice}
      placeholder={placeholder ?? t("home.describeBuild")}
      onSubmit={handleSubmit}
      onBeforeSubmit={onBeforeSubmit}
      onTextChange={(text) => {
        draftTextRef.current = text;
        onPromptTextChange?.(text);
      }}
      headerSlot={composerHeaderSlot}
      contextItems={contextItems}
      onRemoveContextItem={onRemoveContextItem}
      onRetryContextItem={onRetryContextItem}
      onPasteContext={onPasteContext}
      onAttachmentsChange={handleAttachmentsChange}
      draftScope={orgScopedDraftScope}
      initialText={activeRestoredPrompt?.text ?? initialText}
      initialTextKey={
        activeRestoredPrompt
          ? `restore:${initialTextKey ?? 0}:${activeRestoredPrompt.revision}`
          : `seed:${initialTextKey ?? 0}`
      }
      initialTextOverridesSavedDraft={initialTextOverridesSavedDraft}
      contextMenuItems={contextMenuItems ?? []}
      {...(includeDefaultMentionSearch === undefined
        ? {}
        : { includeDefaultMentionSearch })}
      // Inside the composer so an attached setup card above meets the box directly.
      toolbarSlot={
        showDesignControls ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Toggle
                  type="button"
                  size="md"
                  radius="full"
                  color={experiment ? "accent" : "gray"}
                  aria-label={t("promptDialog.experiment")}
                  aria-description={t("promptDialog.experimentHint")}
                  pressed={experiment}
                  onPressedChange={(enabled) =>
                    setExperimentScope(enabled ? orgScopedDraftScope : null)
                  }
                  disabled={
                    disabled ||
                    loading ||
                    submitting ||
                    uploading ||
                    (scopeDraftsToOrg && orgPending)
                  }
                />
              }
            >
              <IconArrowsSplit aria-hidden="true" />
              {t("promptDialog.experiment")}
            </TooltipTrigger>
            <TooltipPopup side="top">
              {t("promptDialog.experimentHint")}
            </TooltipPopup>
          </Tooltip>
        ) : inline ? (
          creationModeToggle
        ) : undefined
      }
    />
  );

  const content = (
    <>
      {!inline && (
        <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
          <Text weight="medium">{title}</Text>
          {creationModeToggle}
        </div>
      )}

      {showStartChoice ? (
        <div className="grid grid-cols-2 gap-2 px-3.5 pt-1 pb-3.5">
          <Item
            variant="soft"
            render={
              <button
                type="button"
                data-start-with-ai
                disabled={loading}
                onClick={() => {
                  trackEvent("design_start_mode_selected", {
                    app_name: "design",
                    template_name: "design",
                    mode: "ai",
                  });
                  setShowStartChoice(false);
                  requestAnimationFrame(() => {
                    const composer = document.querySelector<HTMLElement>(
                      "[data-agent-native-prompt-popover] .ProseMirror",
                    );
                    composer?.focus();
                  });
                }}
              />
            }
          >
            <ItemMedia>
              <AgentMark />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{t("promptDialog.startWithAi")}</ItemTitle>
              <ItemDescription>
                {t("promptDialog.startWithAiHint")}
              </ItemDescription>
            </ItemContent>
          </Item>
          <Item
            variant="outline"
            render={
              <button
                type="button"
                data-start-blank-canvas
                disabled={loading || skipInFlight || submissionDisabled}
                onClick={() => {
                  if (loading || skipInFlightRef.current) return;
                  trackEvent("design_start_mode_selected", {
                    app_name: "design",
                    template_name: "design",
                    mode: "blank_canvas",
                  });
                  skipInFlightRef.current = true;
                  setSkipInFlight(true);
                  onOpenChange(false);
                  void (async () => {
                    try {
                      await onSkip?.();
                    } catch {
                      skipInFlightRef.current = false;
                      setSkipInFlight(false);
                      onOpenChange(true);
                    }
                  })();
                }}
              />
            }
          >
            <ItemMedia>
              <IconArtboard />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{t("promptDialog.startBlankCanvas")}</ItemTitle>
              <ItemDescription>
                {t("promptDialog.startBlankCanvasHint")}
              </ItemDescription>
            </ItemContent>
          </Item>
        </div>
      ) : null}

      <div className={cn(!inline && "px-2 pb-2", showStartChoice && "hidden")}>
        <LazyChunkErrorBoundary fallback={<LazyChunkRetryFallback />}>
          <Suspense
            fallback={
              <Card
                aria-busy="true"
                className="flex min-h-36 flex-col justify-between gap-3"
              >
                <Skeleton className="h-16 w-full" />
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="size-8" />
                  <Skeleton className="h-8 w-24" />
                </div>
              </Card>
            }
          >
            {promptComposer}
          </Suspense>
        </LazyChunkErrorBoundary>
      </div>
      {!inline && !showStartChoice && onTemplateChange && (
        <div className="border-t border-line-subtle px-3.5 py-2.5">
          <TemplatePickerControl
            open={templatePickerOpen}
            onOpenChange={setTemplatePickerOpen}
            options={templateOptions}
            loading={templatesLoading}
            selectedId={selectedTemplateId ?? null}
            onChange={onTemplateChange}
          />
        </div>
      )}

      {/* The chooser already offers the blank path as a peer, so the corner
            link would be a second, quieter way to do the same thing. */}
      {onSkip &&
        skipLabel &&
        (!inline || showInlineSkip) &&
        !offerStartChoice && (
          <div
            className={cn(
              "flex justify-end px-3.5 py-2",
              !inline && "border-t border-line-subtle",
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading || skipInFlight || submissionDisabled}
              onClick={() => {
                if (loading || skipInFlightRef.current) return;
                skipInFlightRef.current = true;
                setSkipInFlight(true);
                void (async () => {
                  try {
                    const shouldClose = await onSkip();
                    if (shouldClose !== false) onOpenChange(false);
                  } catch {
                    skipInFlightRef.current = false;
                    setSkipInFlight(false);
                  }
                })();
              }}
            >
              {skipLabel}
            </Button>
          </div>
        )}
    </>
  );

  if (inline)
    return (
      <div data-design-inline-prompt data-agentkit-composer-size="large">
        {content}
      </div>
    );

  const handleOpenChange = (
    nextOpen: boolean,
    details: { reason: string; event: Event; cancel: () => void },
  ) => {
    if (
      !nextOpen &&
      details.reason === "outside-press" &&
      (isNestedPromptPopoverTarget(details.event.target) ||
        hasOpenNestedPromptPopoverSurface())
    ) {
      details.cancel();
      return;
    }
    onOpenChange(nextOpen);
  };

  if (centered)
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogPopup
          showClose={false}
          finalFocus={false}
          data-agent-native-prompt-popover
          aria-describedby={undefined}
          className="p-0 max-w-105"
        >
          {content}
        </DialogPopup>
      </Dialog>
    );

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      {hasVirtualAnchor ? null : (
        <span
          ref={fixedAnchorRef}
          aria-hidden="true"
          className="fixed left-3 top-3 size-px"
        />
      )}
      <PopoverPopup
        side="bottom"
        align="center"
        sideOffset={12}
        collisionPadding={12}
        anchor={
          hasVirtualAnchor ? () => virtualAnchorRef.current : fixedAnchorRef
        }
        finalFocus={false}
        data-agent-native-prompt-popover
        className="p-0 w-[min(420px,calc(100vw-24px))]"
      >
        {content}
      </PopoverPopup>
    </Popover>
  );
}

function CreationModeToggle({
  mode,
  onChange,
  disabled,
}: {
  mode: "design" | "app";
  onChange: (mode: "design" | "app") => void;
  disabled?: boolean;
}) {
  return (
    <SegmentedControl
      size="sm"
      aria-label={
        "Design or full app" /* i18n-ignore compact new-design mode toggle, flag-gated */
      }
      value={mode}
      disabled={disabled}
      onValueChange={(next) => {
        const nextMode = next === "app" ? "app" : "design";
        trackEvent("design_start_mode_selected", {
          app_name: "design",
          template_name: "design",
          mode: nextMode,
        });
        onChange(nextMode);
      }}
    >
      <SegmentedControlItem value="design">
        <ColorWheelIcon />
        {"Design" /* i18n-ignore compact new-design mode toggle, flag-gated */}
      </SegmentedControlItem>
      <SegmentedControlItem value="app">
        <ViewGridIcon />
        {
          "Full app" /* i18n-ignore compact new-design mode toggle, flag-gated */
        }
      </SegmentedControlItem>
    </SegmentedControl>
  );
}
