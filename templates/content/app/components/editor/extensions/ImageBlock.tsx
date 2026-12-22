import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import {
  EmbeddedApp,
  type EmbeddedAppRef,
} from "@agent-native/core/embedding/react";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  IconArrowsMaximize,
  IconCopy,
  IconDownload,
  IconDots,
  IconHierarchy2,
  IconLoader2,
  IconMessageCircle,
  IconPhoto,
  IconRefresh,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import {
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { FileStorageStatusGate } from "@/components/editor/FileStorageStatusGate";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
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
import { createImagePickerId, pickedAssetImageFile } from "../image-upload";
import {
  releaseImageUploadPreview,
  retryImageUpload,
  useFinishedImageUpload,
  useImageUploadPreview,
} from "../image-upload-previews";
import { downloadImage, ImageLightbox, usePageImage } from "../ImageLightbox";
import { MediaDownloadsContext } from "../media-downloads";
import { imageDisplaySrc } from "../private-media-src";
import { storedBodyImageFailed } from "../stored-body-images";
import { useEditorEditable } from "../useEditorEditable";
import type { ContentImageOptions } from "./ImageNode";
import { useQuietAltText } from "./use-quiet-alt-text";
import { WorkingCopyMediaPlaceholder } from "./WorkingCopyMediaPlaceholder";

type ImageSourceTab = "upload" | "assets" | "link";
type ResizeDirection = "left" | "right";

interface ImageResizeState {
  direction: ResizeDirection;
  maxWidth: number;
  startWidth: number;
  startX: number;
}

const MIN_IMAGE_WIDTH = 160;
const MAX_AGENT_IMAGE_DIMENSION = 1600;
const ALT_TEXT_CONTEXT_WORD_LIMIT = 250;
const DEFAULT_ASSETS_PICKER_URL = "https://assets.agent-native.com/picker";
/** What the Assets picker answers with the file of an image chosen in it. */
const ASSETS_IMAGE_FILE_REQUEST = "imageFile";
interface PickedAssetImagePayload {
  assetId?: unknown;
  url?: unknown;
  previewUrl?: unknown;
  downloadUrl?: unknown;
  embedUrl?: unknown;
  altText?: unknown;
  title?: unknown;
}

function assetsPickerUrl() {
  return (
    import.meta.env.VITE_AGENT_NATIVE_ASSETS_PICKER_URL ||
    DEFAULT_ASSETS_PICKER_URL
  );
}

function pickedAssetString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function pickedAssetImageSource(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const image = payload as PickedAssetImagePayload;
  return (
    pickedAssetString(image.url) ??
    pickedAssetString(image.previewUrl) ??
    pickedAssetString(image.downloadUrl) ??
    pickedAssetString(image.embedUrl)
  );
}

function pickedAssetImageAlt(payload: unknown) {
  if (!payload || typeof payload !== "object") return null;
  const image = payload as PickedAssetImagePayload;
  return pickedAssetString(image.altText) ?? pickedAssetString(image.title);
}

function pickedAssetId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  return pickedAssetString((payload as PickedAssetImagePayload).assetId);
}

interface AssetsPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  title: string;
  embeddedTitle: string;
  loadingLabel: string;
  onReady: (payload: unknown, event: MessageEvent, ref: EmbeddedAppRef) => void;
  onMessage: (name: string, payload: unknown) => void;
}

function AssetsPickerDialog({
  open,
  onOpenChange,
  url,
  title,
  embeddedTitle,
  loadingLabel,
  onReady,
  onMessage,
}: AssetsPickerDialogProps) {
  const [pickerReady, setPickerReady] = useState(false);

  useEffect(() => {
    if (open) setPickerReady(false);
  }, [open, url]);

  function handleReady(
    payload: unknown,
    event: MessageEvent,
    ref: EmbeddedAppRef,
  ) {
    setPickerReady(true);
    onReady(payload, event, ref);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(86vh,760px)] w-[min(96vw,1040px)] max-w-none flex-col gap-0 overflow-hidden p-0">
        <div className="flex h-12 shrink-0 items-center border-b px-4">
          <DialogTitle className="text-base">{title}</DialogTitle>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
          {!pickerReady && <AssetsPickerSkeleton loadingLabel={loadingLabel} />}
          <EmbeddedApp
            url={url}
            title={embeddedTitle}
            className={`absolute inset-0 h-full w-full border-0 bg-background transition-opacity duration-150 ${
              pickerReady ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
            onReady={handleReady}
            onMessage={onMessage}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AssetsPickerSkeleton({ loadingLabel }: { loadingLabel: string }) {
  return (
    <div
      className="absolute inset-0 flex flex-col gap-5 p-5"
      role="status"
      aria-label={loadingLabel}
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 flex-1 rounded-md" />
        <Skeleton className="h-9 w-24 rounded-md" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex min-w-0 flex-col gap-2">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <Skeleton className="h-3 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

function normalizedImageWidth(value: unknown): number | null {
  const width =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;
  if (!Number.isFinite(width) || width <= 0) return null;
  return Math.round(width);
}

function clampImageWidth(width: number, maxWidth: number): number {
  return Math.round(Math.min(Math.max(width, MIN_IMAGE_WIDTH), maxWidth));
}

async function blobToPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Canvas unavailable");
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  const pngBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (!pngBlob) throw new Error("Image conversion failed");
  return pngBlob;
}

async function copyImage(
  src: string,
  copy: {
    copied: string;
    urlCopied: string;
    failed: string;
  },
) {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      throw new Error("Image clipboard unavailable");
    }

    const response = await fetch(src);
    if (!response.ok) throw new Error("Copy failed");
    const blob = await response.blob();
    const clipboardItem = ClipboardItem as typeof ClipboardItem & {
      supports?: (type: string) => boolean;
    };
    const originalType = blob.type || "image/png";
    const canCopyOriginalType =
      originalType.startsWith("image/") &&
      (!clipboardItem.supports || clipboardItem.supports(originalType));
    const imageBlob = canCopyOriginalType ? blob : await blobToPng(blob);
    const imageType = canCopyOriginalType ? originalType : "image/png";

    await navigator.clipboard.write([
      new ClipboardItem({ [imageType]: imageBlob }),
    ]);
    toast.success(copy.copied);
  } catch {
    if (await writeClipboardText(new URL(src, window.location.href).href)) {
      toast.info(copy.urlCopied);
    } else {
      toast.error(copy.failed);
    }
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image"));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Image read failed"));
    reader.readAsDataURL(blob);
  });
}

async function imageBlobToAgentDataUrl(blob: Blob): Promise<string> {
  if (!blob.type.startsWith("image/")) {
    throw new Error("Unsupported image type");
  }

  if (typeof createImageBitmap !== "function") {
    return await blobToDataUrl(blob);
  }

  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(
    1,
    MAX_AGENT_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return await blobToDataUrl(blob);
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
  if (!dataUrl || dataUrl === "data:,") return await blobToDataUrl(blob);
  return dataUrl;
}

async function imageDataUrlForAgent(src: string): Promise<string | null> {
  if (src.startsWith("data:image/")) return src;

  try {
    const response = await fetch(src);
    if (!response.ok) throw new Error("Image fetch failed");
    const blob = await response.blob();
    return await imageBlobToAgentDataUrl(blob);
  } catch {
    return null;
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function takeLastWords(value: string, limit: number): string {
  const matches = Array.from(value.matchAll(/\S+/g));
  if (matches.length <= limit) return value.trim();

  const firstIncluded = matches[matches.length - limit];
  return value.slice(firstIncluded.index).trim();
}

function takeFirstWords(value: string, limit: number): string {
  const matches = Array.from(value.matchAll(/\S+/g));
  if (matches.length <= limit) return value.trim();

  const lastIncluded = matches[limit - 1];
  return value.slice(0, lastIncluded.index + lastIncluded[0].length).trim();
}

function imageOccurrenceIndex({
  editor,
  getPos,
  src,
}: {
  editor: NodeViewProps["editor"];
  getPos: NodeViewProps["getPos"];
  src: string;
}) {
  const currentPosition = typeof getPos === "function" ? getPos() : null;
  let occurrenceIndex = 0;
  let matchingIndex = 0;

  editor.state.doc.descendants((child, position) => {
    if (child.type.name !== "image" || child.attrs.src !== src) return;
    if (position === currentPosition) {
      occurrenceIndex = matchingIndex;
      return false;
    }
    matchingIndex += 1;
  });

  return occurrenceIndex;
}

function imageMarkdownCandidates(markdown: string, src: string) {
  const escapedSrc = escapeRegExp(src);
  const escapedHtmlSrc = escapeRegExp(escapeHtmlAttribute(src));
  const candidates: Array<{ index: number; text: string }> = [];
  const patterns = [
    new RegExp(
      `<img\\b[^>]*\\bsrc=["'](?:${escapedSrc}|${escapedHtmlSrc})["'][^>]*\\/?>`,
      "g",
    ),
    new RegExp(`!\\[[^\\]]*\\]\\(${escapedSrc}(?:\\s+"[^"]*")?\\)`, "g"),
  ];

  for (const pattern of patterns) {
    for (const match of markdown.matchAll(pattern)) {
      if (match.index === undefined) continue;
      candidates.push({ index: match.index, text: match[0] });
    }
  }

  return candidates.sort((a, b) => a.index - b.index);
}

function buildAltTextArticleContext({
  editor,
  getPos,
  src,
}: {
  editor: NodeViewProps["editor"];
  getPos: NodeViewProps["getPos"];
  src: string;
}): string | null {
  const markdownStorage = (editor.storage as any)?.markdown;
  const getMarkdown = markdownStorage?.getMarkdown;
  if (typeof getMarkdown !== "function") return null;

  const markdown = String(getMarkdown.call(markdownStorage) ?? "");
  if (!markdown.trim()) return null;

  const candidates = imageMarkdownCandidates(markdown, src);
  if (!candidates.length) return null;

  const occurrence = imageOccurrenceIndex({ editor, getPos, src });
  const image = candidates[Math.min(occurrence, candidates.length - 1)];
  const imageEnd = image.index + image.text.length;
  const before = takeLastWords(
    markdown.slice(0, image.index),
    ALT_TEXT_CONTEXT_WORD_LIMIT,
  );
  const after = takeFirstWords(
    markdown.slice(imageEnd),
    ALT_TEXT_CONTEXT_WORD_LIMIT,
  );

  return [
    before,
    "<!-- IMAGE TO DESCRIBE START -->", // i18n-ignore agent prompt marker
    image.text, // i18n-ignore user-authored markdown image text
    "<!-- IMAGE TO DESCRIBE END -->", // i18n-ignore agent prompt marker
    after,
  ]
    .filter((part) => part.trim())
    .join("\n\n");
}

/**
 * Sets or clears a block's upload id outside undo history, like the upload's
 * own steps. Undo bringing back a picker id would hold the page's saves, and
 * taking one back would stop the upload it starts.
 */
function setUploadIdOutsideHistory(
  editor: NodeViewProps["editor"],
  position: number,
  uploadId: string | null,
) {
  editor.view.dispatch(
    editor.state.tr
      .setNodeAttribute(position, "uploadId", uploadId)
      .setMeta("addToHistory", false),
  );
}

export function ImageBlock({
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
  const [sourceTab, setSourceTab] = useState<ImageSourceTab>("upload");
  const [assetsPickerOpen, setAssetsPickerOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [altPopoverOpen, setAltPopoverOpen] = useState(false);
  const [altDraft, setAltDraft] = useState("");
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const focusImage = useCallback(
    (image: HTMLImageElement) => {
      const position = typeof getPos === "function" ? getPos() : undefined;
      if (editor.isEditable && typeof position === "number") {
        editor.commands.setNodeSelection(position);
        editor.view.focus();
      } else {
        image.focus({ preventScroll: true });
      }
      image.scrollIntoView({ block: "nearest" });
    },
    [editor, getPos],
  );
  const [pageImage, setPageImage] = usePageImage(focusImage);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isGeneratingAlt, setIsGeneratingAlt] = useState(false);
  const altInputRef = useRef<HTMLInputElement>(null);
  const emptyBlockRef = useRef<HTMLDivElement>(null);
  const mediaBlockRef = useRef<HTMLDivElement>(null);
  const resizeStateRef = useRef<ImageResizeState | null>(null);
  const assetsPickerRef = useRef<EmbeddedAppRef | null>(null);
  // The copy of a picked image under way; closing the picker clears it.
  const assetCopyRef = useRef<object | null>(null);
  const options = extension.options as ContentImageOptions;
  const canMutateMediaNow = () =>
    editor.isEditable && (options.canMutateMedia?.() ?? true);
  const deleteNode = () => deleteNodeFromMenu({ editor, getPos, node });
  const editorEditable = useEditorEditable(editor);
  const isEditable = editorEditable && (options.canMutateMedia?.() ?? true);
  const src = useFormMediaSrc(node.attrs.src as string);
  const chatMedia = useChatMedia();
  // A page shown in a chat loads only what its media rules allow; a source
  // they refuse shows the same placeholder as a picture that failed to load.
  const chatSrc = chatMedia && src ? chatMedia.src(src) : null;
  const chatRefused = !!chatMedia && !!src && !chatSrc;
  const displaySrc = chatMedia ? (chatSrc ?? "") : imageDisplaySrc(src);
  const workingCopyEditor = useWorkingCopyEditor();
  const localMediaHidden =
    workingCopyEditor && Boolean(src) && !isSelfContainedMediaSrc(src);
  const alt = (node.attrs.alt as string) || "";
  const quietAlt = useQuietAltText({ currentAlt: alt });
  const altRunBusy = isGeneratingAlt || quietAlt.state.phase === "running";
  const isUploading = String(node.attrs.uploadId ?? "").startsWith(
    "image-upload-",
  );
  // Only the tab uploading the image has its preview; any other shows the
  // block as the page has it.
  const uploadPreview = useImageUploadPreview(node.attrs.uploadId);
  const uploadFailure = uploadPreview?.failure ?? null;
  // A block can come back carrying an upload this tab has let go of, such as
  // through undo. Nothing will finish it, so it drops the id and shows what
  // the page holds; leaving undo history alone, so undo can't bring it back.
  const uploadFinished = useFinishedImageUpload(node.attrs.uploadId);
  useEffect(() => {
    if (!uploadFinished || !isEditable || typeof getPos !== "function") return;
    const position = getPos();
    if (typeof position !== "number") return;
    setUploadIdOutsideHistory(editor, position, null);
  }, [editor, getPos, isEditable, uploadFinished]);
  // A file this browser can't draw, such as HEIC outside Safari, leaves the
  // block in its plain uploading state.
  const [undrawablePreview, setUndrawablePreview] = useState<string | null>(
    null,
  );
  const previewUrl =
    uploadPreview?.url && uploadPreview.url !== undrawablePreview
      ? uploadPreview.url
      : null;
  const width = normalizedImageWidth(node.attrs.width);
  const activeWidth = dragWidth ?? width;
  const controlsVisible = isEditable && (isHovered || selected);
  // A source the stored body on screen failed to load starts failed, so the
  // block keeps the stored body's height; it still loads the source itself,
  // since that failure may belong to another block or have passed.
  const [failure, setFailure] = useState<{
    src: string;
    ownLoad: boolean;
  } | null>(() =>
    storedBodyImageFailed(src) ? { src, ownLoad: false } : null,
  );
  if (failure && failure.src !== src) setFailure(null);
  const imageLoadFailed = chatRefused || failure?.src === src;
  const awaitingOwnLoad =
    !chatRefused && failure?.src === src && !failure.ownLoad;

  useEffect(() => {
    if (!awaitingOwnLoad || localMediaHidden) return;
    const probe = new Image();
    probe.onload = () => setFailure(null);
    probe.onerror = () => setFailure({ src, ownLoad: true });
    probe.src = displaySrc;
    return () => {
      probe.onload = null;
      probe.onerror = null;
    };
  }, [awaitingOwnLoad, displaySrc, localMediaHidden, src]);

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
      const position = typeof getPos === "function" ? getPos() : undefined;
      if (
        !src &&
        typeof position === "number" &&
        String(node.attrs.uploadId ?? "").startsWith("image-picker-")
      ) {
        setUploadIdOutsideHistory(editor, position, null);
      }
      setSourcePanelOpen(false);
      setSourcePanelDismissed(true);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [editor, getPos, node.attrs.uploadId, selected, sourcePanelOpen, src]);

  function handleComment() {
    if (!options.onImageComment) return;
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
    options.onImageComment(editor.view, position, offsetTop);
  }

  function openAltEditor() {
    setAltDraft(alt);
    setAltPopoverOpen(true);
  }

  function openReplacePanel() {
    setSourceTab("upload");
    setImageUrl("");
    setSourcePanelDismissed(false);
    setSourcePanelOpen(true);
  }

  function openAssetsPicker() {
    if (options.refuseUpload?.()) return;
    setAssetsPickerOpen(true);
    setSourcePanelOpen(false);
    setSourcePanelDismissed(true);
  }

  function openLightbox() {
    setSourcePanelOpen(false);
    setLightboxOpen(true);
  }

  function updateAltText(nextAlt: string) {
    if (!canMutateMediaNow()) return;
    if (quietAlt.state.phase === "running") quietAlt.keepTypedAlt();
    setAltDraft(nextAlt);
    updateAttributes({ alt: nextAlt });
  }

  async function handleGenerateAltText() {
    if (!canMutateMediaNow() || altRunBusy) return;
    const documentId = options.documentId;
    if (!documentId) {
      toast.error(t("editor.media.currentDocumentMissing"));
      return;
    }

    setIsGeneratingAlt(true);
    let imageDataUrl: string | null;
    try {
      imageDataUrl = await imageDataUrlForAgent(displaySrc);
    } finally {
      setIsGeneratingAlt(false);
    }
    if (editor.isDestroyed || !canMutateMediaNow()) return;
    const imageOccurrence = imageOccurrenceIndex({ editor, getPos, src });
    const articleContext = buildAltTextArticleContext({
      editor,
      getPos,
      src,
    });
    await quietAlt.start({
      documentId,
      message: t("editor.media.generateAltTextPrompt"),
      instructions: [
        "The user clicked the alt text generator for an image block in Content. This runs quietly: the user is not watching this chat, so do the work without asking questions.",
        `Document ID: ${documentId}`,
        `Image URL: ${src}`,
        `Image occurrence for this URL: ${imageOccurrence}`,
        `Current alt text, as a JSON string: ${JSON.stringify(alt)}`,
        articleContext
          ? `Article context around this image, in markdown. The target image is marked with IMAGE TO DESCRIBE comments. Use up to this context to understand the image's purpose in the article, but do not invent details that are not visible in the image:\n\n${articleContext}`
          : "Article context could not be serialized from the editor.",
        imageDataUrl
          ? "The image contents are attached to this message."
          : "The browser could not attach the image contents, so use the image URL and surrounding document context.",
        "Generate concise, useful alt text for accessibility. Use the attached image as the source of truth and the article context only for disambiguation. Then call set-image-alt-text with documentId, imageUrl, altText, imageOccurrence, and expectedAltText set to the current alt text above, so the generated text is applied to this exact image and alt text the user typed in the meantime is kept. Keep the alt text factual and avoid phrases like 'image of' unless needed for clarity.",
        "If the user asks for changes later in this chat, call set-image-alt-text again for the same image, without expectedAltText.",
        "After the action succeeds, do not repeat the alt text in chat. Give one short confirmation that the image alt text was updated.",
      ].join("\n"),
      imageDataUrl,
      imageUrl: src,
      imageOccurrence,
      altAtStart: alt,
    });
  }

  function renderAltTextStatus() {
    const { state } = quietAlt;
    const message = altRunBusy
      ? t("editor.media.generatingAltText")
      : state.phase === "done"
        ? t("editor.media.altTextAdded")
        : state.phase === "kept"
          ? t("editor.media.keptYourAltText")
          : state.phase === "failed"
            ? state.reason === "setup"
              ? t("editor.media.altTextNeedsAiSetup")
              : t("editor.media.altTextGenerationFailed")
            : "";
    const actionButton = (label: string, onClick: () => void) => (
      <button
        type="button"
        className="media-block__alt-status-action"
        onClick={onClick}
      >
        {label}
      </button>
    );
    return (
      <>
        <span className="sr-only" role="status">
          {message}
        </span>
        {message ? (
          <div className="media-block__alt-status" data-phase={state.phase}>
            {altRunBusy ? (
              <IconLoader2 size={14} className="animate-spin" aria-hidden />
            ) : null}
            <span className="media-block__alt-status-text" aria-hidden>
              {message}
            </span>
            {state.phase === "done"
              ? actionButton(t("editor.media.editAltTextInChat"), () =>
                  quietAlt.openChat(),
                )
              : null}
            {state.phase === "failed" ? (
              <>
                {actionButton(
                  t("editor.media.tryAgain"),
                  () => void handleGenerateAltText(),
                )}
                {actionButton(t("editor.media.openChat"), () =>
                  quietAlt.openChat(),
                )}
              </>
            ) : null}
            {altRunBusy ? null : (
              <button
                type="button"
                className="media-block__alt-status-dismiss"
                aria-label={t("editor.media.dismissAltTextStatus")}
                onClick={() => quietAlt.dismiss()}
              >
                <IconX size={14} />
              </button>
            )}
          </div>
        ) : null}
      </>
    );
  }

  // A block that goes away mid-copy drops the copy without an error.
  useEffect(
    () => () => {
      assetCopyRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!altPopoverOpen) return;
    window.setTimeout(() => altInputRef.current?.focus(), 0);
  }, [altPopoverOpen]);

  useEffect(() => {
    if (!altPopoverOpen) return;
    setAltDraft(alt);
  }, [alt, altPopoverOpen]);

  function imageResizeMaxWidth() {
    const wrapper = mediaBlockRef.current?.closest(".content-editor");
    const maxWidth =
      wrapper?.getBoundingClientRect().width ??
      mediaBlockRef.current?.parentElement?.getBoundingClientRect().width ??
      mediaBlockRef.current?.getBoundingClientRect().width ??
      MIN_IMAGE_WIDTH;
    return Math.max(MIN_IMAGE_WIDTH, Math.floor(maxWidth));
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

    const maxWidth = imageResizeMaxWidth();
    resizeStateRef.current = {
      direction,
      maxWidth,
      startWidth: rect.width,
      startX: event.clientX,
    };
    setDragWidth(clampImageWidth(rect.width, maxWidth));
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
      setDragWidth(clampImageWidth(nextWidth, resizeState.maxWidth));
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

  function restoreEmptyPlaceholderSelection() {
    if (src || typeof getPos !== "function") return;
    const position = getPos();
    if (typeof position !== "number") return;
    editor.chain().focus().setNodeSelection(position).run();
  }

  function handleImageFileSelectionStart() {
    if (!canMutateMediaNow()) return;
    if (options.refuseUpload?.()) return;
    if (isUploading) return;
    // Private uploads report missing private storage from their own route.
    if (!fileStorageConfigured && !options.usesPrivateImageUploads?.()) {
      setStorageSetupOpen(true);
      return;
    }
    if (typeof getPos !== "function") return;
    const position = getPos();
    if (typeof position !== "number") return;
    // Another tab's failed upload leaves its id here, which isn't this pick's.
    const currentId = String(node.attrs.uploadId ?? "");
    const pickerId = currentId.startsWith("image-picker-")
      ? currentId
      : createImagePickerId();
    if (pickerId !== currentId) {
      setUploadIdOutsideHistory(editor, position, pickerId);
    }
    options.onImageFilePickerRequest?.({
      pickerId,
      position,
      attrs: { ...node.attrs, uploadId: pickerId },
    });
  }

  function handleEmbedLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canMutateMediaNow()) return;
    const nextSrc = imageUrl.trim();
    if (!nextSrc) return;

    try {
      const url = new URL(nextSrc);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Invalid protocol");
      }
    } catch {
      toast.error(t("editor.media.pasteValidImageUrl"));
      return;
    }

    updateAttributes({ src: nextSrc, alt, assetId: null, uploadId: null });
    setImageUrl("");
    setSourcePanelOpen(false);
  }

  function handleAssetsPickerReady(
    _payload: unknown,
    _event: MessageEvent,
    ref: EmbeddedAppRef,
  ) {
    assetsPickerRef.current = ref;
    ref.postMessage("configure", {
      prompt: alt.trim() || undefined,
      query: alt.trim() || undefined,
    });
  }

  function handleAssetsPickerMessage(name: string, payload: unknown) {
    if (!canMutateMediaNow()) return;
    if (name === "close") {
      assetCopyRef.current = null;
      setAssetsPickerOpen(false);
      if (!src) {
        updateAttributes({ uploadId: null });
        restoreEmptyPlaceholderSelection();
      }
      return;
    }

    if (name !== "chooseImage") return;
    const nextSrc = pickedAssetImageSource(payload);
    if (!nextSrc) {
      toast.error(t("editor.media.assetsMissingImageUrl"));
      return;
    }
    const nextAlt = pickedAssetImageAlt(payload) ?? alt;
    const assetId = pickedAssetId(payload);
    const picker = assetsPickerRef.current;
    const canStoreImage =
      fileStorageConfigured || Boolean(options.usesPrivateImageUploads?.());
    if (assetId && picker && canStoreImage && options.onPickedImageFile) {
      void copyPickedAssetImage(picker, assetId, nextSrc, nextAlt);
      return;
    }
    linkPickedAssetImage(nextSrc, nextAlt, assetId);
  }

  // Assets' link only loads for people in that library, so the page keeps its
  // own copy of the image, which follows the page's sharing like an upload.
  async function copyPickedAssetImage(
    picker: EmbeddedAppRef,
    assetId: string,
    nextSrc: string,
    nextAlt: string,
  ) {
    // A later pick replaces a copy still under way: the last image chosen wins.
    const copy = {};
    assetCopyRef.current = copy;
    let answer: unknown;
    try {
      answer = await picker.request(ASSETS_IMAGE_FILE_REQUEST, { assetId });
    } catch {
      // Closing the picker mid-copy cancels the copy without an error.
      if (assetCopyRef.current === copy) {
        assetCopyRef.current = null;
        toast.error(t("editor.media.assetsCopyFailed"));
      }
      return;
    }
    if (assetCopyRef.current !== copy) return;
    assetCopyRef.current = null;
    const file = pickedAssetImageFile(answer);
    // A picker from before Assets sent files: link the image, as it used to.
    if (!file) {
      linkPickedAssetImage(nextSrc, nextAlt, assetId);
      return;
    }
    const target = pickedImageTarget();
    if (!target) return;
    const { position, current } = target;
    setAssetsPickerOpen(false);
    const pickerId = String(current.attrs.uploadId || createImagePickerId());
    if (!current.attrs.uploadId) updateAttributes({ uploadId: pickerId });
    options.onPickedImageFile?.(
      { pickerId, position, attrs: { ...current.attrs, uploadId: pickerId } },
      file,
      { alt: nextAlt, assetId },
      // With nowhere to keep a copy, link the image, as before Assets sent
      // files; uploads don't work on such a page either.
      () => linkPickedAssetImage(nextSrc, nextAlt, assetId),
    );
  }

  // This image, while the author may still change it. A copy can finish after
  // they start suggesting or the block is gone.
  function pickedImageTarget() {
    if (editor.isDestroyed || !canMutateMediaNow()) return null;
    if (typeof getPos !== "function") return null;
    const position = getPos();
    if (typeof position !== "number") return null;
    const current = editor.state.doc.nodeAt(position);
    return current?.type.name === "image" ? { position, current } : null;
  }

  function linkPickedAssetImage(
    nextSrc: string,
    nextAlt: string,
    assetId: string | null,
  ) {
    if (!pickedImageTarget()) return;
    updateAttributes({
      src: nextSrc,
      alt: nextAlt,
      assetId,
      uploadId: null,
    });
    setAssetsPickerOpen(false);
    toast.success(t("editor.media.imageAdded"));
  }

  function handleAssetsPickerOpenChange(open: boolean) {
    if (!open) assetCopyRef.current = null;
    setAssetsPickerOpen(open);
    if (!open && !src) {
      updateAttributes({ uploadId: null });
      restoreEmptyPlaceholderSelection();
    }
  }

  function renderAssetsPickerDialog() {
    return (
      <AssetsPickerDialog
        open={assetsPickerOpen}
        onOpenChange={handleAssetsPickerOpenChange}
        url={assetsPickerUrl()}
        title={t("editor.media.assets")}
        embeddedTitle={t("editor.media.assetsImagePicker")}
        loadingLabel={t("editor.media.loadingAssetsPicker")}
        onReady={handleAssetsPickerReady}
        onMessage={handleAssetsPickerMessage}
      />
    );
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
            disabled={isUploading}
            className="media-source-panel__tab"
            onClick={() => setSourceTab("upload")}
          >
            {t("editor.media.upload")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === "assets"}
            disabled={isUploading}
            className="media-source-panel__tab"
            onClick={() => setSourceTab("assets")}
          >
            {t("editor.media.assets")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === "link"}
            disabled={isUploading}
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
              disabled={isUploading}
              onClick={handleImageFileSelectionStart}
            >
              {t("editor.media.uploadFile")}
            </Button>
            <FileStorageStatusGate
              status={fileUploadStatus}
              open={storageSetupOpen}
              onOpenChange={setStorageSetupOpen}
            />
          </div>
        ) : sourceTab === "assets" ? (
          <div className="media-source-panel__body">
            <Button
              type="button"
              className="w-full"
              disabled={isUploading}
              onClick={openAssetsPicker}
            >
              {t("editor.media.chooseFromAssets")}
            </Button>
          </div>
        ) : (
          <form className="media-source-panel__body" onSubmit={handleEmbedLink}>
            <Input
              autoFocus
              type="url"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              placeholder={t("editor.media.pasteImageLink")}
            />
            <Button type="submit" className="w-full" disabled={isUploading}>
              {replace
                ? t("editor.media.replaceImage")
                : t("editor.media.embedImage")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {t("editor.media.imageLinkHint")}
            </p>
          </form>
        )}
      </div>
    );
  }

  function handleRemoveFailedUpload() {
    if (!canMutateMediaNow()) return;
    const uploadId = node.attrs.uploadId;
    // A replaced image goes back to what it showed; a new block goes away.
    if (src) updateAttributes({ uploadId: null });
    else deleteNode();
    releaseImageUploadPreview(uploadId);
  }

  function renderUploadFailure(onPreview: boolean, overPageImage = false) {
    // Over the image the page still holds, a broken upload reads as a failed
    // one, since the image on show is fine.
    const message =
      uploadFailure === "render" && !overPageImage
        ? t("editor.media.imageBroken")
        : t("editor.media.imageUploadFailed");
    const handleRetry = () => {
      if (canMutateMediaNow()) retryImageUpload(node.attrs.uploadId);
    };
    const retryLabel = (
      <>
        <IconRefresh size={14} aria-hidden />
        {t("editor.media.retryImageUpload")}
      </>
    );
    const removeLabel = (
      <>
        <IconTrash size={14} aria-hidden />
        {t("editor.media.removeImage")}
      </>
    );
    const actions = !isEditable ? null : onPreview ? (
      <div className="media-block__upload-failure-actions">
        <button
          type="button"
          className="media-block__btn"
          onClick={handleRetry}
        >
          {retryLabel}
        </button>
        <button
          type="button"
          className="media-block__btn"
          onClick={handleRemoveFailedUpload}
        >
          {removeLabel}
        </button>
      </div>
    ) : (
      <div className="media-block__upload-failure-actions">
        <Button type="button" size="sm" variant="outline" onClick={handleRetry}>
          {retryLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleRemoveFailedUpload}
        >
          {removeLabel}
        </Button>
      </div>
    );

    if (onPreview) {
      return (
        <div className="media-block__upload-failure">
          <span className="media-block__upload-failure-text">{message}</span>
          {actions}
        </div>
      );
    }
    return (
      <div className="media-empty-block__trigger media-empty-block__trigger--static">
        <IconPhoto size={20} aria-hidden />
        <span>{message}</span>
        <span className="media-empty-block__note">{actions}</span>
      </div>
    );
  }

  if (localMediaHidden) {
    return <WorkingCopyMediaPlaceholder icon={<IconPhoto size={20} />} />;
  }

  // The picked file, drawn while it uploads, or kept after a failed upload
  // with Retry and Remove.
  if (uploadPreview && (uploadFailure || (isUploading && previewUrl))) {
    return (
      <NodeViewWrapper
        className="media-block-wrapper"
        data-drag-handle
        data-image-upload-id={node.attrs.uploadId || undefined}
      >
        {previewUrl ? (
          <div
            className="media-block media-block--upload"
            data-failed={uploadFailure ? "true" : undefined}
            style={activeWidth ? { width: `${activeWidth}px` } : undefined}
          >
            <img
              src={previewUrl}
              alt={alt || ""}
              className="media-block__content"
              data-upload-preview="true"
              draggable={false}
              onError={() => setUndrawablePreview(previewUrl)}
            />
            {isUploading && src ? (
              // The uploaded copy loads unseen beneath the preview; the editor
              // swaps it in once it has drawn.
              <img
                src={displaySrc}
                alt=""
                aria-hidden
                className="media-block__staged-upload"
                draggable={false}
              />
            ) : null}
            {isUploading ? (
              <span
                className="media-block__upload-status"
                role="status"
                aria-label={t("editor.media.uploadingImage")}
              >
                <IconLoader2 size={16} className="animate-spin" aria-hidden />
              </span>
            ) : null}
            {uploadFailure ? renderUploadFailure(true) : null}
          </div>
        ) : src ? (
          // The browser couldn't draw the picked file, so a failed replacement
          // keeps showing the image the page still holds.
          <div
            className="media-block media-block--upload"
            data-failed="true"
            style={activeWidth ? { width: `${activeWidth}px` } : undefined}
          >
            <img
              src={displaySrc}
              alt={alt || ""}
              className="media-block__content"
              draggable={false}
            />
            {renderUploadFailure(true, true)}
          </div>
        ) : (
          <div className="media-empty-block">{renderUploadFailure(false)}</div>
        )}
      </NodeViewWrapper>
    );
  }

  if (!src && !isEditable) {
    // A read-only page can't add an image, so say what's missing instead.
    return (
      <NodeViewWrapper className="media-block-wrapper" data-drag-handle>
        <div
          className="media-empty-block__trigger media-empty-block__trigger--static"
          role="img"
          aria-label={alt || t("editor.media.imageUnavailable")}
        >
          <IconPhoto size={20} />
          <span>{alt || t("editor.media.imageUnavailable")}</span>
          {alt ? (
            <span className="media-empty-block__note">
              {t("editor.media.imageUnavailable")}
            </span>
          ) : null}
        </div>
      </NodeViewWrapper>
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
            <IconPhoto size={20} />
            <span>
              {isUploading
                ? t("editor.media.uploadingImage")
                : t("editor.media.addImage")}
            </span>
          </button>

          {showSourcePanel ? renderSourcePanel() : null}
          {renderAssetsPickerDialog()}
        </div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      className="media-block-wrapper"
      data-drag-handle
      data-image-upload-id={node.attrs.uploadId || undefined}
    >
      <div
        ref={mediaBlockRef}
        className={`media-block ${selected ? "media-block--selected" : ""}`}
        data-resized={activeWidth ? "true" : undefined}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setMoreMenuOpen(false);
        }}
        style={activeWidth ? { width: `${activeWidth}px` } : undefined}
      >
        {imageLoadFailed ? (
          <div
            className="media-block__broken"
            role="img"
            aria-label={alt || t("editor.media.imageBroken")}
          >
            <IconPhoto className="media-block__broken-icon" aria-hidden />
            <div className="media-block__broken-copy">
              <span className="media-block__broken-title">
                {t("editor.media.imageBroken")}
              </span>
              {alt.trim() ? (
                <span className="media-block__broken-alt">{alt}</span>
              ) : null}
            </div>
          </div>
        ) : (
          <img
            ref={setPageImage}
            src={displaySrc}
            alt={alt || ""}
            className="media-block__content"
            tabIndex={editorEditable ? undefined : -1}
            draggable={false}
            onLoad={() => setFailure(null)}
            onError={() => setFailure({ src, ownLoad: true })}
            onDoubleClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              openLightbox();
            }}
          />
        )}

        {isEditable && (alt.trim() || altPopoverOpen) ? (
          <Popover open={altPopoverOpen} onOpenChange={setAltPopoverOpen}>
            <Tooltip delayDuration={350}>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="media-block__alt-badge"
                    aria-label={t("editor.media.viewAndEditAltText")}
                    onClick={() => setAltDraft(alt)}
                  >
                    ALT
                  </button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent className="media-block__alt-tooltip" side="top">
                {alt.trim() ? (
                  <span className="media-block__alt-tooltip-text">{alt}</span>
                ) : null}
                <span className="media-block__alt-tooltip-help">
                  {t("editor.media.clickToEditAltText")}
                </span>
              </TooltipContent>
            </Tooltip>
            <PopoverContent
              align="end"
              className="media-block__alt-popover"
              side="bottom"
              sideOffset={8}
            >
              <div className="media-block__alt-popover-copy">
                {t("editor.media.addAltTextDescription")}
              </div>
              <button
                type="button"
                className="media-block__alt-popover-close"
                aria-label={t("editor.media.closeAltTextEditor")}
                onClick={() => setAltPopoverOpen(false)}
              >
                <IconX size={20} />
              </button>
              <div className="media-block__alt-input-row">
                <Input
                  ref={altInputRef}
                  value={altDraft}
                  onChange={(event) => updateAltText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" || event.key === "Enter") {
                      event.preventDefault();
                      setAltPopoverOpen(false);
                    }
                  }}
                  placeholder={t("editor.media.describeThisImage")}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="media-block__alt-generate"
                      aria-label={t("editor.media.generateAltText")}
                      aria-busy={altRunBusy}
                      aria-disabled={altRunBusy}
                      onClick={() => void handleGenerateAltText()}
                    >
                      {altRunBusy ? (
                        <IconLoader2
                          size={18}
                          className="animate-spin"
                          aria-hidden
                        />
                      ) : (
                        <IconHierarchy2 size={18} />
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("editor.media.generateAltText")}
                  </TooltipContent>
                </Tooltip>
              </div>
            </PopoverContent>
          </Popover>
        ) : null}

        {isEditable ? renderAltTextStatus() : null}

        {isEditable && (
          <>
            <button
              type="button"
              className="media-block__resize-handle media-block__resize-handle--left"
              data-visible={controlsVisible ? "true" : undefined}
              aria-label={t("editor.media.resizeImageFromLeft")}
              aria-hidden={!controlsVisible}
              tabIndex={controlsVisible ? 0 : -1}
              onPointerDown={(event) => handleResizePointerDown(event, "left")}
            />
            <button
              type="button"
              className="media-block__resize-handle media-block__resize-handle--right"
              data-visible={controlsVisible ? "true" : undefined}
              aria-label={t("editor.media.resizeImageFromRight")}
              aria-hidden={!controlsVisible}
              tabIndex={controlsVisible ? 0 : -1}
              onPointerDown={(event) => handleResizePointerDown(event, "right")}
            />

            <div
              className="media-block__toolbar"
              data-visible={controlsVisible ? "true" : undefined}
              aria-hidden={!controlsVisible}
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
              {options.onImageComment ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleComment}
                      className="media-block__toolbar-btn"
                      aria-label={t("editor.media.commentOnImage")}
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
                    aria-label={t("editor.media.expandImage")}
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
                      void downloadImage(displaySrc, alt, {
                        started: t("editor.media.imageDownloadStarted"),
                        opened: t("editor.media.openedImageInNewTab"),
                      })
                    }
                    className="media-block__toolbar-btn"
                    aria-label={t("editor.media.downloadImage")}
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
                    aria-label={t("editor.media.moreImageActions")}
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
                    {t("editor.media.image")}
                  </div>
                  <div className="media-block__dropdown-group">
                    <button
                      type="button"
                      className="media-block__dropdown-item"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        openAltEditor();
                      }}
                    >
                      <span
                        className="media-block__dropdown-icon media-block__dropdown-icon--text"
                        aria-hidden="true"
                      >
                        ALT
                      </span>
                      <span>{t("editor.media.altText")}</span>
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
                        void copyImage(displaySrc, {
                          copied: t("editor.media.imageCopied"),
                          urlCopied: t("editor.media.copiedImageUrl"),
                          failed: t("editor.media.couldNotCopyImage"),
                        });
                      }}
                    >
                      <span
                        className="media-block__dropdown-icon"
                        aria-hidden="true"
                      >
                        <IconCopy size={18} />
                      </span>
                      <span>{t("editor.media.copyImage")}</span>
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
        )}

        {!isEditable && !(chatMedia && imageLoadFailed) ? (
          <div
            className="media-block__toolbar"
            data-visible={isHovered ? "true" : undefined}
            aria-hidden={!isHovered}
          >
            {editorEditable && options.onImageComment ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={handleComment}
                    className="media-block__toolbar-btn"
                    aria-label={t("editor.media.commentOnImage")}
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
                  aria-label={t("editor.media.expandImage")}
                >
                  <IconArrowsMaximize size={16} />
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("editor.media.expand")}</TooltipContent>
            </Tooltip>

            {downloads ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadImage(displaySrc, alt, {
                        started: t("editor.media.imageDownloadStarted"),
                        opened: t("editor.media.openedImageInNewTab"),
                      })
                    }
                    className="media-block__toolbar-btn"
                    aria-label={t("editor.media.downloadImage")}
                  >
                    <IconDownload size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("editor.media.download")}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        ) : null}

        {isEditable && sourcePanelOpen ? renderSourcePanel(true) : null}
        {renderAssetsPickerDialog()}

        <ImageLightbox
          open={lightboxOpen}
          onOpenChange={setLightboxOpen}
          src={displaySrc}
          alt={alt || ""}
          origin={pageImage}
        />
      </div>
    </NodeViewWrapper>
  );
}
