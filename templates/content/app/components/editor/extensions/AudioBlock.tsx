import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconCopy,
  IconDownload,
  IconDots,
  IconFileText,
  IconMessageCircle,
  IconMusic,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import {
  type ChangeEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { FileStorageStatusGate } from "@/components/editor/FileStorageStatusGate";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  isSelfContainedMediaSrc,
  useWorkingCopyEditor,
} from "@/lib/working-copies";

import { useChatMedia } from "../chat-media";
import { deleteNodeFromMenu } from "../editor-transaction-meta";
import { useFormMediaSrc } from "../form-canvas/form-media-links";
import { audioUploadErrorMessage, uploadAudioFile } from "../image-upload";
import { MediaDownloadsContext } from "../media-downloads";
import { useEditorEditable } from "../useEditorEditable";
import type { ContentAudioOptions } from "./AudioNode";
import { BrokenMedia } from "./BrokenMedia";
import { WorkingCopyMediaPlaceholder } from "./WorkingCopyMediaPlaceholder";

type AudioSourceTab = "upload" | "link";
type ResizeDirection = "left" | "right";

interface AudioResizeState {
  direction: ResizeDirection;
  maxWidth: number;
  startWidth: number;
  startX: number;
}

const MIN_AUDIO_WIDTH = 260;
function createTranscriptPlaceholder(label: string): string {
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${label} ${id}`;
}

function normalizedAudioWidth(value: unknown): number | null {
  const width =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;
  if (!Number.isFinite(width) || width <= 0) return null;
  return Math.round(width);
}

function clampAudioWidth(width: number, maxWidth: number): number {
  return Math.round(Math.min(Math.max(width, MIN_AUDIO_WIDTH), maxWidth));
}

function audioDownloadName(src: string): string {
  try {
    const pathname = new URL(src).pathname;
    const name = pathname.split("/").filter(Boolean).pop();
    if (name) return decodeURIComponent(name);
  } catch {}

  return "audio";
}

async function downloadAudio(
  src: string,
  copy: {
    started: string;
    opened: string;
  },
) {
  const filename = audioDownloadName(src);

  try {
    const response = await fetch(src);
    if (!response.ok) throw new Error("Download failed");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(copy.started);
  } catch {
    const anchor = document.createElement("a");
    anchor.href = src;
    anchor.download = filename;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    toast.info(copy.opened);
  }
}

async function copyAudio(
  src: string,
  copy: {
    copied: string;
    failed: string;
  },
) {
  if (await writeClipboardText(src)) {
    toast.success(copy.copied);
  } else {
    toast.error(copy.failed);
  }
}

export function AudioBlock({
  node,
  editor,
  selected,
  updateAttributes,
  extension,
  getPos,
}: NodeViewProps) {
  const t = useT();
  const downloads = useContext(MediaDownloadsContext);
  const fileUploadStatus = useFileUploadStatus();
  const fileStorageConfigured =
    fileUploadStatus.isSuccess && fileUploadStatus.data?.configured === true;
  const [isHovered, setIsHovered] = useState(false);
  const [sourcePanelOpen, setSourcePanelOpen] = useState(false);
  const [sourcePanelDismissed, setSourcePanelDismissed] = useState(false);
  const [storageSetupOpen, setStorageSetupOpen] = useState(false);
  const [sourceTab, setSourceTab] = useState<AudioSourceTab>("upload");
  const [audioUrl, setAudioUrl] = useState("");
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emptyBlockRef = useRef<HTMLDivElement>(null);
  const lightboxAudioRef = useRef<HTMLAudioElement>(null);
  const mediaBlockRef = useRef<HTMLDivElement>(null);
  const resizeStateRef = useRef<AudioResizeState | null>(null);
  const hoverHideTimeoutRef = useRef<number | null>(null);
  const options = extension.options as ContentAudioOptions;
  const canMutateMediaNow = () =>
    editor.isEditable && (options.canMutateMedia?.() ?? true);
  const deleteNode = () => deleteNodeFromMenu({ editor, getPos, node });
  const editorEditable = useEditorEditable(editor);
  const isEditable = editorEditable && (options.canMutateMedia?.() ?? true);
  const linkedSrc = useFormMediaSrc(node.attrs.src as string);
  const chatMedia = useChatMedia();
  // A page shown in a chat loads only what its media rules allow, and shows a
  // placeholder for audio they refuse or that fails to load.
  const src =
    chatMedia && linkedSrc ? (chatMedia.src(linkedSrc) ?? "") : linkedSrc;
  const [chatLoadFailed, setChatLoadFailed] = useState<string | null>(null);
  const chatBroken =
    !!chatMedia && !!linkedSrc && (!src || chatLoadFailed === src);
  const workingCopyEditor = useWorkingCopyEditor();
  const localMediaHidden =
    workingCopyEditor && Boolean(src) && !isSelfContainedMediaSrc(src);
  const isUploading = Boolean(node.attrs.uploadId);
  const width = normalizedAudioWidth(node.attrs.width);
  const activeWidth = dragWidth ?? width;
  const controlsVisible = isEditable && (isHovered || selected);

  function clearHoverHideTimeout() {
    if (hoverHideTimeoutRef.current === null) return;
    window.clearTimeout(hoverHideTimeoutRef.current);
    hoverHideTimeoutRef.current = null;
  }

  function showAudioControls() {
    clearHoverHideTimeout();
    setIsHovered(true);
  }

  function hideAudioControlsSoon() {
    clearHoverHideTimeout();
    hoverHideTimeoutRef.current = window.setTimeout(() => {
      setIsHovered(false);
      setMoreMenuOpen(false);
      hoverHideTimeoutRef.current = null;
    }, 450);
  }

  useEffect(() => {
    return clearHoverHideTimeout;
  }, []);

  useEffect(() => {
    if (!sourcePanelOpen && !selected) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        (emptyBlockRef.current?.contains(target) ||
          mediaBlockRef.current?.contains(target))
      ) {
        return;
      }
      setSourcePanelOpen(false);
      setSourcePanelDismissed(true);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [selected, sourcePanelOpen]);

  function handleComment() {
    if (!options.onAudioComment) return;
    const position = typeof getPos === "function" ? getPos() : undefined;
    if (typeof position !== "number") return;
    const coords = editor.view.coordsAtPos(position);
    const wrapper = editor.view.dom.closest(".visual-editor-wrapper");
    const scrollContainer = wrapper?.closest(".flex-1.min-h-0.overflow-auto");
    const containerTop = scrollContainer
      ? scrollContainer.getBoundingClientRect().top
      : 0;
    const scrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
    const offsetTop = coords.top - containerTop + scrollTop;
    options.onAudioComment(editor.view, position, offsetTop);
  }

  function openReplacePanel() {
    if (!canMutateMediaNow()) return;
    setSourceTab("upload");
    setAudioUrl("");
    setSourcePanelDismissed(false);
    setSourcePanelOpen(true);
  }

  function handleLightboxOpenChange(open: boolean) {
    setLightboxOpen(open);
  }

  function openLightbox() {
    setSourcePanelOpen(false);
    setLightboxOpen(true);
  }

  function insertTranscriptPlaceholder() {
    if (!canMutateMediaNow()) return null;
    if (!editor.schema.nodes.notionToggle) return null;
    const position = typeof getPos === "function" ? getPos() : null;
    if (typeof position !== "number") return null;
    const insertAt = position + node.nodeSize;
    const placeholderText = createTranscriptPlaceholder(
      t("editor.media.transcribingAudio"),
    );

    const inserted = editor
      .chain()
      .focus()
      .insertContentAt(
        insertAt,
        `<details open><summary>${t("editor.media.transcript")}</summary><p>${placeholderText}</p></details>`,
      )
      .setNodeSelection(insertAt)
      .scrollIntoView()
      .run();

    return inserted ? placeholderText : null;
  }

  function handleTranscribe() {
    if (!canMutateMediaNow()) return;
    const documentId = options.documentId;
    if (!documentId) {
      toast.error(t("editor.media.currentDocumentMissing"));
      return;
    }

    const placeholderText = insertTranscriptPlaceholder();
    if (!placeholderText) {
      toast.error(t("editor.media.transcriptBlockFailed"));
      return;
    }
    setMoreMenuOpen(false);
    sendToAgentChat({
      message: t("editor.media.transcribeAudioPrompt"),
      context: [
        "The user clicked Transcribe on an audio block in Content.",
        `Document ID: ${documentId}`,
        `Media type: audio`,
        `Media URL: ${src}`,
        `Transcript placeholder text: ${placeholderText}`,
        "Call the transcribe-media action now with documentId, mediaUrl, mediaType, and placeholderText. The Transcript toggle with this exact placeholder was just inserted directly below the audio block for this request; replace only that placeholder with the transcript. Do not skip the action because another transcript already exists elsewhere in the document.",
        "After the action succeeds, do not quote or paste the transcript in chat. Give one short confirmation that the Transcript toggle below the audio block was updated.",
      ].join("\n"),
      submit: true,
    });
    toast.success(t("editor.media.transcriptionStarted"));
  }

  function handleLightboxViewportPointerDown(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    const audio = lightboxAudioRef.current;
    if (!audio) return;

    const audioRect = audio.getBoundingClientRect();
    const rootFontSize = Number.parseFloat(
      window.getComputedStyle(document.documentElement).fontSize,
    );
    const closeBuffer = 4 * (Number.isFinite(rootFontSize) ? rootFontSize : 16);
    const isFarOutsideAudio =
      event.clientX < audioRect.left - closeBuffer ||
      event.clientX > audioRect.right + closeBuffer || // i18n-ignore non-copy geometry expression
      event.clientY < audioRect.top - closeBuffer ||
      event.clientY > audioRect.bottom + closeBuffer;

    if (isFarOutsideAudio) {
      handleLightboxOpenChange(false);
    }
  }

  function audioResizeMaxWidth() {
    const wrapper = mediaBlockRef.current?.closest(".content-editor");
    const maxWidth =
      wrapper?.getBoundingClientRect().width ??
      mediaBlockRef.current?.parentElement?.getBoundingClientRect().width ??
      mediaBlockRef.current?.getBoundingClientRect().width ??
      MIN_AUDIO_WIDTH;
    return Math.max(MIN_AUDIO_WIDTH, Math.floor(maxWidth));
  }

  function handleResizePointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    direction: ResizeDirection,
  ) {
    if (!canMutateMediaNow()) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = mediaBlockRef.current?.getBoundingClientRect();
    if (!rect) return;

    const maxWidth = audioResizeMaxWidth();
    resizeStateRef.current = {
      direction,
      maxWidth,
      startWidth: rect.width,
      startX: event.clientX,
    };
    setDragWidth(clampAudioWidth(rect.width, maxWidth));
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
  }

  useEffect(() => {
    function handlePointerMove(event: PointerEvent) {
      const resizeState = resizeStateRef.current;
      if (!resizeState) return;

      const delta = event.clientX - resizeState.startX;
      const nextWidth =
        resizeState.direction === "right"
          ? resizeState.startWidth + delta
          : resizeState.startWidth - delta;
      setDragWidth(clampAudioWidth(nextWidth, resizeState.maxWidth));
    }

    function handlePointerUp() {
      const resizeState = resizeStateRef.current;
      if (!resizeState) return;

      resizeStateRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setDragWidth((currentWidth) => {
        if (currentWidth && canMutateMediaNow()) {
          updateAttributes({ width: currentWidth });
        }
        return null;
      });
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [updateAttributes]);

  async function handleAudioFilePicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (
      !file ||
      !fileStorageConfigured ||
      !canMutateMediaNow() ||
      options.refuseUpload?.()
    ) {
      return;
    }

    const toastId = toast.loading(t("editor.media.uploadingAudio"));
    try {
      const nextSrc = await uploadAudioFile(file);
      if (editor.isDestroyed || !canMutateMediaNow()) {
        toast.error(t("empty.genericError"), { id: toastId });
        return;
      }
      updateAttributes({ src: nextSrc });
      setSourcePanelOpen(false);
      toast.success(t("editor.media.audioAdded"), { id: toastId });
    } catch (error) {
      toast.error(audioUploadErrorMessage(error), { id: toastId });
    }
  }

  function requestAudioFilePicker() {
    if (!isEditable || isUploading) return;
    if (options.refuseUpload?.()) return;
    if (!fileStorageConfigured) {
      setStorageSetupOpen(true);
      return;
    }
    fileInputRef.current?.click();
  }

  function handleEmbedLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canMutateMediaNow()) return;
    const nextSrc = audioUrl.trim();
    if (!nextSrc) return;

    try {
      const url = new URL(nextSrc);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
    } catch {
      toast.error(t("editor.media.pasteValidAudioUrl"));
      return;
    }

    updateAttributes({ src: nextSrc });
    setAudioUrl("");
    setSourcePanelOpen(false);
  }

  function renderSourcePanel(replace = false) {
    return (
      <div
        className={`media-source-panel ${
          replace ? "media-source-panel--replace" : ""
        }`}
      >
        <div className="media-source-panel__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === "upload"}
            className="media-source-panel__tab"
            onClick={() => setSourceTab("upload")}
          >
            {t("editor.media.upload")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === "link"}
            className="media-source-panel__tab"
            onClick={() => setSourceTab("link")}
          >
            {t("editor.media.link")}
          </button>
        </div>

        {sourceTab === "upload" ? (
          <div className="media-source-panel__body">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={requestAudioFilePicker}
            >
              {t("editor.media.uploadFile")}
            </Button>
            <FileStorageStatusGate
              status={fileUploadStatus}
              open={storageSetupOpen}
              onOpenChange={setStorageSetupOpen}
            />
          </div>
        ) : (
          <form className="media-source-panel__body" onSubmit={handleEmbedLink}>
            <Input
              autoFocus
              type="url"
              value={audioUrl}
              onChange={(event) => setAudioUrl(event.target.value)}
              placeholder={t("editor.media.pasteAudioLink")}
            />
            <Button type="submit" className="w-full">
              {replace
                ? t("editor.media.replaceAudio")
                : t("editor.media.embedAudio")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {t("editor.media.audioLinkHint")}
            </p>
          </form>
        )}
      </div>
    );
  }

  if (localMediaHidden) {
    return <WorkingCopyMediaPlaceholder icon={<IconMusic size={20} />} />;
  }

  if (chatBroken) {
    return (
      <BrokenMedia icon={IconMusic} label={t("editor.media.audioBroken")} />
    );
  }

  if (!src) {
    const showSourcePanel =
      isEditable &&
      !isUploading &&
      !sourcePanelDismissed &&
      (selected || sourcePanelOpen);

    return (
      <NodeViewWrapper className="media-block-wrapper" data-drag-handle>
        <div
          ref={emptyBlockRef}
          className="media-empty-block"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <button
            type="button"
            className="media-empty-block__trigger"
            disabled={isUploading}
            aria-busy={isUploading}
            onClick={() => {
              if (!isEditable || isUploading) return;
              setSourcePanelDismissed(false);
              setSourcePanelOpen(true);
            }}
          >
            <IconMusic size={20} />
            <span>
              {isUploading
                ? t("editor.media.uploadingAudio")
                : t("editor.media.addAudio")}
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            disabled={!fileStorageConfigured}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={handleAudioFilePicked}
          />

          {showSourcePanel ? renderSourcePanel() : null}
        </div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper className="media-block-wrapper" data-drag-handle>
      <div
        ref={mediaBlockRef}
        className={`media-block media-block--audio ${
          selected ? "media-block--selected" : ""
        }`}
        data-resized={activeWidth ? "true" : undefined}
        data-controls-visible={controlsVisible ? "true" : undefined}
        onMouseEnter={showAudioControls}
        onMouseLeave={hideAudioControlsSoon}
        style={activeWidth ? { width: `${activeWidth}px` } : undefined}
      >
        <audio
          src={src}
          className="media-block__content"
          controls
          preload="metadata"
          draggable={false}
          onError={chatMedia ? () => setChatLoadFailed(src) : undefined}
          onDoubleClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            openLightbox();
          }}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          disabled={!fileStorageConfigured}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleAudioFilePicked}
        />

        {isEditable ? (
          <>
            <button
              type="button"
              className="media-block__resize-handle media-block__resize-handle--left"
              data-visible={controlsVisible ? "true" : undefined}
              aria-label={t("editor.media.resizeAudioFromLeft")}
              aria-hidden={!controlsVisible}
              tabIndex={controlsVisible ? 0 : -1}
              onPointerDown={(event) => handleResizePointerDown(event, "left")}
            />
            <button
              type="button"
              className="media-block__resize-handle media-block__resize-handle--right"
              data-visible={controlsVisible ? "true" : undefined}
              aria-label={t("editor.media.resizeAudioFromRight")}
              aria-hidden={!controlsVisible}
              tabIndex={controlsVisible ? 0 : -1}
              onPointerDown={(event) => handleResizePointerDown(event, "right")}
            />

            <div
              className="media-block__toolbar"
              data-visible={controlsVisible ? "true" : undefined}
              aria-hidden={!controlsVisible}
              onMouseEnter={showAudioControls}
              onMouseLeave={hideAudioControlsSoon}
              onMouseDown={(event) => {
                if (
                  event.target instanceof Element &&
                  event.target.closest("[data-media-dropdown-trigger]")
                ) {
                  return;
                }
                event.preventDefault();
              }}
            >
              {options.onAudioComment ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleComment}
                      className="media-block__toolbar-btn"
                      aria-label={t("editor.media.commentOnAudio")}
                    >
                      <IconMessageCircle size={16} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{t("editor.comment")}</TooltipContent>
                </Tooltip>
              ) : null}

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={openLightbox}
                    className="media-block__toolbar-btn"
                    aria-label={t("editor.media.expandAudio")}
                  >
                    <IconArrowsMaximize size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("editor.media.expand")}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadAudio(src, {
                        started: t("editor.media.audioDownloadStarted"),
                        opened: t("editor.media.openedAudioInNewTab"),
                      })
                    }
                    className="media-block__toolbar-btn"
                    aria-label={t("editor.media.downloadAudio")}
                  >
                    <IconDownload size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("editor.media.download")}</TooltipContent>
              </Tooltip>

              <Popover open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="media-block__toolbar-btn"
                    aria-label={t("editor.media.moreAudioActions")}
                    data-media-dropdown-trigger
                    title={t("editor.media.more")}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                  >
                    <IconDots size={18} />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="media-block__dropdown-content"
                  sideOffset={8}
                  role="menu"
                >
                  <div className="media-block__dropdown-label">
                    {t("editor.media.audio")}
                  </div>
                  <div className="media-block__dropdown-group">
                    <button
                      type="button"
                      className="media-block__dropdown-item"
                      role="menuitem"
                      onClick={handleTranscribe}
                    >
                      <span
                        className="media-block__dropdown-icon"
                        aria-hidden="true"
                      >
                        <IconFileText size={18} />
                      </span>
                      <span>{t("editor.media.transcribe")}</span>
                    </button>
                    <button
                      type="button"
                      className="media-block__dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        openReplacePanel();
                      }}
                    >
                      <span
                        className="media-block__dropdown-icon"
                        aria-hidden="true"
                      >
                        <IconRefresh size={18} />
                      </span>
                      <span>{t("editor.media.replace")}</span>
                    </button>
                    <button
                      type="button"
                      className="media-block__dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        void copyAudio(src, {
                          copied: t("editor.media.copiedAudioUrl"),
                          failed: t("editor.media.couldNotCopyAudio"),
                        });
                      }}
                    >
                      <span
                        className="media-block__dropdown-icon"
                        aria-hidden="true"
                      >
                        <IconCopy size={18} />
                      </span>
                      <span>{t("editor.media.copyAudio")}</span>
                    </button>
                  </div>
                  <div
                    className="media-block__dropdown-separator"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    className="media-block__dropdown-item media-block__dropdown-item--danger"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      if (canMutateMediaNow()) deleteNode();
                    }}
                  >
                    <span
                      className="media-block__dropdown-icon"
                      aria-hidden="true"
                    >
                      <IconTrash size={18} />
                    </span>
                    <span>{t("editor.media.delete")}</span>
                  </button>
                </PopoverContent>
              </Popover>
            </div>
          </>
        ) : editorEditable && options.onAudioComment ? (
          <div
            className="media-block__toolbar"
            data-visible={isHovered ? "true" : undefined}
            aria-hidden={!isHovered}
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={handleComment}
                  className="media-block__toolbar-btn"
                  aria-label={t("editor.media.commentOnAudio")}
                >
                  <IconMessageCircle size={16} />
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("editor.comment")}</TooltipContent>
            </Tooltip>
          </div>
        ) : null}

        {isEditable && sourcePanelOpen ? renderSourcePanel(true) : null}

        <Dialog open={lightboxOpen} onOpenChange={handleLightboxOpenChange}>
          <DialogPortal>
            <DialogOverlay className="media-lightbox__overlay" />
            <DialogPrimitive.Content
              className="media-lightbox"
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => event.preventDefault()}
            >
              <DialogTitle className="sr-only">
                {t("editor.media.audioPreview")}
              </DialogTitle>
              <div
                className="media-lightbox__viewport"
                onPointerDown={handleLightboxViewportPointerDown}
              >
                <audio
                  ref={lightboxAudioRef}
                  src={src}
                  className="media-lightbox__audio"
                  controls
                  preload="metadata"
                />
              </div>

              <div
                className="media-lightbox__toolbar"
                aria-label={t("editor.media.audioView")}
              >
                {downloads ? (
                  <>
                    <button
                      type="button"
                      className="media-lightbox__toolbar-btn"
                      aria-label={t("editor.media.downloadAudio")}
                      onClick={() =>
                        void downloadAudio(src, {
                          started: t("editor.media.audioDownloadStarted"),
                          opened: t("editor.media.openedAudioInNewTab"),
                        })
                      }
                    >
                      <IconDownload size={17} />
                    </button>
                    <span className="media-lightbox__separator" aria-hidden />
                  </>
                ) : null}
                <button
                  type="button"
                  className="media-lightbox__toolbar-btn"
                  aria-label={t("editor.media.closeAudioPreview")}
                  onClick={() => handleLightboxOpenChange(false)}
                >
                  <IconArrowsMinimize size={17} />
                </button>
              </div>
            </DialogPrimitive.Content>
          </DialogPortal>
        </Dialog>
      </div>
    </NodeViewWrapper>
  );
}
