import {
  actionErrorMessage,
  callAction,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { ChevronDownIcon, Cross2Icon } from "@radix-ui/react-icons";
import { IconPhotoOff } from "@tabler/icons-react";
import { useMemo, useRef, useState } from "react";

import {
  hydrateImagesFromFig,
  MAX_FIG_UPLOAD_MB,
  validateFigUploadFile,
} from "@/lib/design-file-upload";
import {
  listMissingFigmaImages,
  type MissingFigmaImage,
} from "@/lib/figma-missing-images";

interface FigmaPasteImagesNoticeProps {
  count: number;
  designId: string;
  fileIds: string[];
  getScreenContent: (fileId: string) => string;
  uploadImage: (file: File) => Promise<string>;
  onConnect: () => void;
  onDismissForever: () => void;
  onHydrated: () => void;
  onClose: () => void;
}

function isImageFile(file: File) {
  return file.type.startsWith("image/") || /\.svg$/i.test(file.name);
}

// The screen no longer carries this placeholder, so there is nothing left to fill on it.
function isAlreadyFilledError(error: unknown): boolean {
  const code = (error as { errorCode?: unknown } | null)?.errorCode;
  return code === "no_missing_images" || code === "not_found";
}

export function FigmaPasteImagesNotice({
  count,
  designId,
  fileIds,
  getScreenContent,
  uploadImage,
  onConnect,
  onDismissForever,
  onHydrated,
  onClose,
}: FigmaPasteImagesNoticeProps) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filled, setFilled] = useState<ReadonlySet<string>>(() => new Set());
  // A hash whose upload filled some screens before one failed; a retry reuses its URL so every screen gets the same image.
  const partialFillsRef = useRef(
    new Map<string, { imageUrl: string; fileIds: Set<string> }>(),
  );
  const figInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  // The chooser can dismiss the popover, so the target outlives the list.
  const uploadTargetRef = useRef<{
    image: MissingFigmaImage;
    othersMissing: number;
  } | null>(null);
  const [noticeEl, setNoticeEl] = useState<HTMLDivElement | null>(null);

  const missingImages = useMemo(
    () =>
      expanded
        ? listMissingFigmaImages(
            fileIds.map((fileId) => ({
              fileId,
              html: getScreenContent(fileId),
            })),
          ).filter((image) => !filled.has(image.hash))
        : [],
    [expanded, fileIds, filled, getScreenContent],
  );
  const remaining = Math.max(0, count - filled.size);

  function chooseImage(image: MissingFigmaImage) {
    const target = { image, othersMissing: missingImages.length - 1 };
    if (partialFillsRef.current.has(image.hash)) {
      void fillImage(target, null);
      return;
    }
    uploadTargetRef.current = target;
    imageInputRef.current?.click();
  }

  async function handleImageSelected(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    const target = uploadTargetRef.current;
    uploadTargetRef.current = null;
    if (!file || !target) return;
    if (!isImageFile(file)) {
      toast.add({
        type: "error",
        title: t("designEditor.import.figmaPasteUploadImageInvalid"),
      });
      return;
    }
    await fillImage(target, file);
  }

  async function fillImage(
    target: { image: MissingFigmaImage; othersMissing: number },
    file: File | null,
  ) {
    const { hash } = target.image;
    setBusy(true);
    const loadingToastId = toast.add({
      type: "loading",
      title: t("designEditor.toasts.imageUploading"),
      timeout: 0,
    });
    let wroteAny = false;
    try {
      const partial = partialFillsRef.current.get(hash);
      const imageUrl =
        partial?.imageUrl ?? (file ? await uploadImage(file) : "");
      // uploadImage already surfaced why: storage setup or an upload error.
      if (!imageUrl) return;
      const filledFileIds = partial?.fileIds ?? new Set<string>();
      let firstError: unknown = null;
      for (const fileId of target.image.fileIds) {
        if (filledFileIds.has(fileId)) continue;
        try {
          await callAction("fill-figma-paste-image", {
            fileId,
            hash,
            imageUrl,
          });
          wroteAny = true;
        } catch (error) {
          if (!isAlreadyFilledError(error)) {
            firstError ??= error;
            continue;
          }
        }
        filledFileIds.add(fileId);
      }
      if (firstError) {
        if (filledFileIds.size > 0) {
          partialFillsRef.current.set(hash, {
            imageUrl,
            fileIds: filledFileIds,
          });
        }
        throw firstError;
      }
      partialFillsRef.current.delete(hash);
      setFilled((current) => new Set(current).add(hash));
      toast.add({
        type: "success",
        title: t("designEditor.import.figmaPasteUploadImageSuccess"),
      });
      if (target.othersMissing <= 0) onClose();
    } catch (error) {
      toast.add({
        type: "error",
        title: t("designEditor.import.figmaPasteUploadImageError"),
        description:
          actionErrorMessage(error) ??
          (error instanceof Error ? error.message : t("common.genericError")),
      });
    } finally {
      if (wroteAny) onHydrated();
      toast.close(loadingToastId);
      setBusy(false);
    }
  }

  async function handleFigSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const validationError = validateFigUploadFile(file);
    if (validationError) {
      toast.add({
        type: "error",
        title: t(
          validationError === "too-large"
            ? "designEditor.import.errors.figFileTooLarge"
            : "designEditor.import.figmaHydrationInvalidFig",
          { max: MAX_FIG_UPLOAD_MB },
        ),
      });
      return;
    }
    setBusy(true);
    try {
      const result = await hydrateImagesFromFig({
        designId,
        file,
        fileIds,
        fallbackErrorMessage: t("designEditor.import.figmaHydrationFigError"),
      });
      if (result.error) {
        toast.add({ type: "error", title: result.error });
        return;
      }
      const resolved = result.totalResolved ?? 0;
      onHydrated();
      onClose();
      toast.add({
        type: "success",
        title: t("designEditor.import.figmaHydrationSuccess"),
        description: t(
          "designEditor.import.figmaHydrationFigSuccessDescription",
          { count: resolved, plural: resolved === 1 ? "" : "s" },
        ),
      });
    } catch (error) {
      toast.add({
        type: "error",
        title: t("designEditor.import.figmaHydrationFigError"),
        description:
          error instanceof Error ? error.message : t("common.genericError"),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Callout ref={setNoticeEl} variant="surface" color="gray">
      <input
        ref={figInputRef}
        type="file"
        accept=".fig"
        className="hidden"
        onChange={(event) => void handleFigSelected(event)}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*,.svg"
        className="hidden"
        onChange={(event) => void handleImageSelected(event)}
      />
      <CalloutIcon>
        <IconPhotoOff />
      </CalloutIcon>
      <CalloutText className="min-w-0 flex-1 truncate">
        {t("designEditor.import.figmaPasteImagesNeedToken", {
          count: remaining,
          plural: remaining === 1 ? "" : "s",
        })}
      </CalloutText>
      <CalloutActions>
        <Menu open={expanded} onOpenChange={setExpanded}>
          <MenuTrigger
            render={
              <IconButton
                variant="ghost"
                color="gray"
                aria-label={t("designEditor.import.figmaHydrationDialogTitle")}
              />
            }
          >
            <ChevronDownIcon />
          </MenuTrigger>
          <MenuPopup size="sm" container={noticeEl} side="top" align="end">
            {missingImages.length === 1 ? (
              <MenuItem
                disabled={busy}
                onClick={() => chooseImage(missingImages[0]!)}
              >
                {t("designEditor.import.figmaPasteUploadImage")}
              </MenuItem>
            ) : missingImages.length > 1 ? (
              <>
                {missingImages.map((image, index) => (
                  <MenuItem
                    key={image.hash}
                    disabled={busy}
                    onClick={() => chooseImage(image)}
                  >
                    {t("designEditor.import.figmaPasteUploadImageFor", {
                      name:
                        image.layerName ??
                        t("designEditor.import.figmaPasteImageFallbackName", {
                          index: index + 1,
                        }),
                    })}
                  </MenuItem>
                ))}
                <MenuSeparator />
              </>
            ) : null}
            <MenuItem
              disabled={busy}
              onClick={() => figInputRef.current?.click()}
            >
              {t("designEditor.import.figmaHydrationChooseFig")}…
            </MenuItem>
            <MenuItem
              disabled={busy}
              onClick={() => {
                onClose();
                onConnect();
              }}
            >
              {t("designEditor.import.figmaHydrationConnectAndLoad")}…
            </MenuItem>
            <MenuItem
              onClick={() => {
                onDismissForever();
                onClose();
              }}
            >
              {t("designEditor.import.figmaPasteImagesDontShowAgain")}
            </MenuItem>
          </MenuPopup>
        </Menu>
        <IconButton
          variant="ghost"
          color="gray"
          aria-label={t("home.cancel")}
          onClick={onClose}
        >
          <Cross2Icon />
        </IconButton>
      </CalloutActions>
    </Callout>
  );
}
