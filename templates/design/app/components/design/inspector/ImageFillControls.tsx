import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { FileStorageSetupPopover } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import { ImagePanel } from "@agent-native/toolkit/ui/base-ui/image-panel";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
import { PaintPickerImagePane } from "@agent-native/toolkit/ui/base-ui/paint-picker";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { Cross2Icon } from "@radix-ui/react-icons";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";

import type { StyleChangeMeta } from "../edit-panel/style-change-types";

export type ImageFitMode = "fill" | "fit" | "crop" | "tile";

export interface ImageFillValue {
  url: string;
  fit: ImageFitMode;
}

export interface ImageFillBackgroundStyles {
  backgroundImage: string;
  backgroundSize?: string;
  backgroundRepeat?: string;
  backgroundPosition?: string;
}

type UploadImageResult = {
  url?: string;
  error?: string;
};

let nextImageUploadRequestId = 0;
const imageUploadRequestsByTarget = new Map<
  string,
  { latestId: number; pendingIds: Set<number> }
>();

function beginImageUpload(targetKey: string): number {
  const requestId = ++nextImageUploadRequestId;
  const current = imageUploadRequestsByTarget.get(targetKey) ?? {
    latestId: requestId,
    pendingIds: new Set<number>(),
  };
  current.latestId = requestId;
  current.pendingIds.add(requestId);
  imageUploadRequestsByTarget.set(targetKey, current);
  return requestId;
}

function isLatestImageUpload(targetKey: string, requestId: number): boolean {
  return imageUploadRequestsByTarget.get(targetKey)?.latestId === requestId;
}

function finishImageUpload(targetKey: string, requestId: number): void {
  const current = imageUploadRequestsByTarget.get(targetKey);
  if (!current) return;
  current.pendingIds.delete(requestId);
  if (current.pendingIds.size === 0) {
    imageUploadRequestsByTarget.delete(targetKey);
  }
}

const FIT_MODES: Array<{ mode: ImageFitMode; label: string }> = [
  { mode: "fill", label: "Fill" }, // i18n-ignore image fit mode
  { mode: "fit", label: "Fit" }, // i18n-ignore image fit mode
  { mode: "crop", label: "Crop" }, // i18n-ignore image fit mode
  { mode: "tile", label: "Tile" }, // i18n-ignore image fit mode
];

/**
 * Escape a URL for embedding inside a double-quoted CSS url("...") token.
 * Only `"` and `\` are CSS-significant inside a double-quoted string; newlines
 * must also be stripped. Everything else (parens, commas, single-quotes, etc.)
 * is safe inside double quotes, so we leave it alone to keep the URL intact.
 */
function escapeForQuotedUrl(url: string): string {
  return url.replace(/\\/g, "\\\\").replace(/"/g, "%22").replace(/\r?\n/g, "");
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Image upload did not produce a data URL"));
    reader.onerror = () =>
      reject(reader.error ?? new Error("Image read failed"));
    reader.readAsDataURL(file);
  });
}

const FIT_MARKER_RE =
  /\/\*\s*agent-native-image-fit:(fill|fit|crop|tile)\s*\*\//i;

function imageFitMarker(fit: ImageFitMode): string {
  return `/* agent-native-image-fit:${fit} */`;
}

export function imageFillToCss(value: ImageFillValue): string {
  const url = value.url.trim();
  if (!url) return "transparent";
  const safeUrl = escapeForQuotedUrl(url);
  const image = `url("${safeUrl}")`;
  switch (value.fit) {
    case "fit":
      return `${image} center / contain no-repeat ${imageFitMarker("fit")}`;
    case "tile":
      return `${image} top left / auto repeat ${imageFitMarker("tile")}`;
    case "crop":
      return `${image} center / cover no-repeat ${imageFitMarker("crop")}`;
    case "fill":
    default:
      return `${image} center / cover no-repeat ${imageFitMarker("fill")}`;
  }
}

export function imageFillToBackgroundStyles(
  value: ImageFillValue,
): Record<
  | "backgroundImage"
  | "backgroundSize"
  | "backgroundRepeat"
  | "backgroundPosition",
  string
> {
  const url = value.url.trim();
  if (!url) {
    return {
      backgroundImage: "none",
      backgroundSize: "auto",
      backgroundRepeat: "no-repeat",
      backgroundPosition: "center",
    };
  }
  const safeUrl = escapeForQuotedUrl(url);
  const backgroundImage = `url("${safeUrl}") ${imageFitMarker(value.fit)}`;
  switch (value.fit) {
    case "fit":
      return {
        backgroundImage,
        backgroundSize: "contain",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
      };
    case "tile":
      return {
        backgroundImage,
        backgroundSize: "auto",
        backgroundRepeat: "repeat",
        backgroundPosition: "top left",
      };
    case "crop":
      return {
        backgroundImage,
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
      };
    case "fill":
    default:
      return {
        backgroundImage,
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
      };
  }
}

const URL_RE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)/i;

function normalizeCssLayer(value: string | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

function firstCssLayer(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return "";
  let depth = 0;
  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (char === "(") depth += 1;
    if (char === ")") depth = Math.max(0, depth - 1);
    if (char === "," && depth === 0) return trimmed.slice(0, index).trim();
  }
  return trimmed;
}

function isStartBackgroundPosition(position: string): boolean {
  if (!position) return false;
  const normalized = position
    .replace(/\s+/g, " ")
    .replace(/\b0(?:\.0+)?(?:px|em|rem|%)\b/g, "0")
    .trim();
  const tokens = normalized.split(" ").filter(Boolean);
  if (tokens.length === 1) {
    return tokens[0] === "0" || tokens[0] === "top" || tokens[0] === "left";
  }
  const horizontal = tokens[0];
  const vertical = tokens[1];
  return (
    (horizontal === "left" || horizontal === "0") &&
    (vertical === "top" || vertical === "0")
  );
}

function inferFitFromBackgroundStyles(
  styles: ImageFillBackgroundStyles,
): ImageFitMode | null {
  const size = normalizeCssLayer(firstCssLayer(styles.backgroundSize));
  const repeat = normalizeCssLayer(firstCssLayer(styles.backgroundRepeat));
  const position = normalizeCssLayer(firstCssLayer(styles.backgroundPosition));

  if (size === "contain") return "fit";
  if (repeat === "repeat" || repeat === "repeat-x" || repeat === "repeat-y") {
    return "tile";
  }
  if (size === "auto" && repeat === "repeat") return "tile";
  if (
    isStartBackgroundPosition(position) &&
    (repeat === "repeat" || size === "auto")
  ) {
    return "tile";
  }
  if (size === "cover") return "fill";
  return null;
}

export function parseImageFillCss(value: string): ImageFillValue | null;
export function parseImageFillCss(
  value: ImageFillBackgroundStyles,
): ImageFillValue | null;
export function parseImageFillCss(
  value: string | ImageFillBackgroundStyles,
): ImageFillValue | null {
  const styles = typeof value === "string" ? { backgroundImage: value } : value;
  const match = styles.backgroundImage.match(URL_RE);
  if (!match) return null;
  const url = (match[1] ?? match[2] ?? match[3] ?? "").trim();
  const marker = styles.backgroundImage.match(FIT_MARKER_RE)?.[1] as
    | ImageFitMode
    | undefined;
  if (marker) return { url, fit: marker };
  const inferredFit = inferFitFromBackgroundStyles(styles);
  if (inferredFit) return { url, fit: inferredFit };
  let fit: ImageFitMode = "fill";
  const backgroundImage = styles.backgroundImage;
  if (/contain/i.test(backgroundImage)) fit = "fit";
  else if (
    /repeat(?!\s+no)/i.test(backgroundImage) &&
    !/no-repeat/i.test(backgroundImage)
  )
    fit = "tile";
  else if (/cover/i.test(backgroundImage)) fit = "fill";
  return { url, fit };
}

export function mergeImageFitDraft(
  value: ImageFillValue,
  urlDraft: string,
  fit: ImageFitMode,
): ImageFillValue {
  return { ...value, url: urlDraft.trim(), fit };
}

export interface ImageFillControlsProps {
  value: ImageFillValue;
  onChange: (value: ImageFillValue, meta?: StyleChangeMeta) => void;
  uploadTargetKey?: string;
  disabled?: boolean;
  className?: string;
}

export function ImageFillControls({
  value,
  onChange,
  uploadTargetKey,
  disabled = false,
  className,
}: ImageFillControlsProps) {
  const t = useT();
  const fileUploadStatus = useFileUploadStatus();
  const canUploadImages =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === true;
  const fileStorageMissing =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === false;

  useEffect(() => {
    if (canUploadImages) setStorageSetupOpen(false);
  }, [canUploadImages]);
  const [storageSetupOpen, setStorageSetupOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const latestValueRef = useRef(value);
  const latestOnChangeRef = useRef(onChange);
  const latestUploadTargetKeyRef = useRef(uploadTargetKey);
  const activeUploadRequestIdRef = useRef(0);
  const fallbackUploadTargetKey = useId();
  const unmountedRef = useRef(false);
  latestValueRef.current = value;
  latestOnChangeRef.current = onChange;
  latestUploadTargetKeyRef.current = uploadTargetKey;

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const currentUploadTargetKey = () =>
    latestUploadTargetKeyRef.current ?? fallbackUploadTargetKey;

  const changeImageSource = (next: ImageFillValue) => {
    imageUploadRequestsByTarget.delete(currentUploadTargetKey());
    setUploadingImage(false);
    setUploadError(null);
    onChange(next);
  };

  const requestImageUpload = (event: MouseEvent<HTMLButtonElement>) => {
    if (canUploadImages) return;
    event.preventDefault();
    setStorageSetupOpen(true);
  };

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file || !canUploadImages) return;
    const uploadTargetKey = currentUploadTargetKey();
    const uploadRequestId = beginImageUpload(uploadTargetKey);
    activeUploadRequestIdRef.current = uploadRequestId;
    const onChangeAtStart = latestOnChangeRef.current;
    const valueAtStart = latestValueRef.current;
    const isCurrentLocalUpload = () =>
      !unmountedRef.current &&
      activeUploadRequestIdRef.current === uploadRequestId &&
      currentUploadTargetKey() === uploadTargetKey;
    const reportFailure = (message: string) => {
      if (!isLatestImageUpload(uploadTargetKey, uploadRequestId)) return;
      if (isCurrentLocalUpload()) {
        setUploadError(message);
        return;
      }
      toast.add({
        type: "error",
        title: t("designEditor.import.errors.uploadFailed"),
        description: message,
      });
    };
    setUploadingImage(true);
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const result = (await callAction("upload-image", {
        data: dataUrl,
        filename: file.name,
      })) as UploadImageResult;
      if (result.url) {
        if (isLatestImageUpload(uploadTargetKey, uploadRequestId)) {
          const canUseLatestTargetState = isCurrentLocalUpload();
          const onChange = canUseLatestTargetState
            ? latestOnChangeRef.current
            : onChangeAtStart;
          const value = canUseLatestTargetState
            ? latestValueRef.current
            : valueAtStart;
          onChange(
            { ...value, url: result.url },
            { requirePersistedSourceAcceptance: true },
          );
        }
      } else {
        reportFailure(
          result.error ||
            "File storage is not configured. Connect an upload provider before using local images.",
        );
      }
    } catch (error) {
      reportFailure(
        error instanceof Error ? error.message : t("common.genericError"),
      );
    } finally {
      finishImageUpload(uploadTargetKey, uploadRequestId);
      if (isCurrentLocalUpload()) {
        setUploadingImage(false);
      }
    }
  };

  return (
    <PaintPickerImagePane
      {...(className && { className })}
      footer={
        <>
          <Select
            value={value.fit}
            items={FIT_MODES.map(({ mode, label }) => ({ value: mode, label }))}
            aria-label={"Fill"}
            onValueChange={(v) => {
              if (v === null) return;
              onChange(mergeImageFitDraft(value, value.url, v as ImageFitMode));
            }}
            disabled={disabled}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <InspectorSelectPopup>
              {FIT_MODES.map(({ mode, label }) => (
                <SelectItem key={mode} value={mode}>
                  {label}
                </SelectItem>
              ))}
            </InspectorSelectPopup>
          </Select>
          {value.url && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    aria-label={"Remove image"}
                    disabled={disabled}
                    onClick={() => changeImageSource({ ...value, url: "" })}
                  />
                }
              >
                <Cross2Icon />
              </TooltipTrigger>
              <TooltipPopup>{"Remove image"}</TooltipPopup>
            </Tooltip>
          )}
        </>
      }
    >
      <ImagePanel
        src={value.url ? value.url.trim() : undefined}
        fit={
          value.fit === "fit" ? "fit" : value.fit === "tile" ? "tile" : "fill"
        }
        loading={uploadingImage}
        disabled={disabled}
        labels={{
          name: t("editPanel.labels.image"),
          upload: t("editPanel.colorPicker.chooseImage"),
        }}
        onUploadClick={requestImageUpload}
        makeDisabled
        onFiles={(files) => void handleFiles(files)}
      />
      {uploadError && (
        <Callout role="alert" color="warning">
          <CalloutText>{uploadError}</CalloutText>
        </Callout>
      )}

      <FileStorageSetupPopover
        open={
          storageSetupOpen &&
          (fileStorageMissing || !fileUploadStatus.isSuccess)
        }
        onOpenChange={setStorageSetupOpen}
        onConnected={() => void fileUploadStatus.refetch()}
        {...(!fileUploadStatus.isSuccess || fileUploadStatus.isError
          ? {
              status: "unavailable" as const,
              onRetry: () => void fileUploadStatus.refetch(),
            }
          : { status: "missing" as const })}
      />
    </PaintPickerImagePane>
  );
}
