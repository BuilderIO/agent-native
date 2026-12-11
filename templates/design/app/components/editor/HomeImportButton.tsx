import {
  actionErrorMessage,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { UploadIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { openDesignPath } from "@/lib/design-editor-route";
import {
  MAX_BROWSER_FIG_BYTES,
  validateFigUploadFile,
} from "@/lib/design-file-upload";
import {
  FIGMA_IMPORT_FORMAT,
  importFormatsAccept,
  requestImportFile,
} from "@/lib/design-import-file-picker";
import type { PreparedFigImport } from "@/lib/fig-client-import";
import {
  claimFigImportToast,
  discardPendingDesignImports,
  FIG_IMPORT_TOAST_ID,
  releaseFigImportToast,
  setPendingDesignImport,
  updateFigImportToast,
} from "@/lib/pending-import";
import {
  FigFileRefusedError,
  figFileRefusalMessage,
  prepareWholeFigImport,
} from "@/pages/design-editor/commands/import-design-file";

const HOME_IMPORT_FORMATS = [FIGMA_IMPORT_FORMAT];

export function useHomeImport() {
  const t = useT();
  const navigate = useNavigate();
  const create = useActionMutation("create-design");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    discardPendingDesignImports();
  }, []);
  const pickFile = () => {
    if (pending.current) return;
    requestImportFile({
      formats: HOME_IMPORT_FORMATS,
      allSupportedLabel: t("designEditor.import.allSupportedFiles"),
      openFallbackInput: () => fileInput.current?.click(),
      onFile: (file) => void importFile(file),
      onError: (error) =>
        toast.add({
          type: "error",
          title: t("designEditor.import.errors.uploadFailed"),
          description:
            error instanceof Error ? error.message : t("common.genericError"),
        }),
    });
  };
  const importFile = async (file: File | undefined) => {
    if (!file || pending.current) return;
    const validationError = validateFigUploadFile(file, {
      maxBytes: MAX_BROWSER_FIG_BYTES,
    });
    if (validationError) {
      toast.add({
        type: "error",
        title:
          validationError === "too-large"
            ? t("designEditor.import.errors.figFileTooLarge")
            : t("designEditor.import.errors.invalidFigFile"),
      });
      return;
    }
    pending.current = true;
    setBusy(true);
    const toastOwner = claimFigImportToast(true);
    updateFigImportToast(
      toastOwner,
      t("designEditor.import.figImportAnalyzing"),
      file.name,
    );
    let prepared: PreparedFigImport | undefined;
    try {
      // Refuse before creating a design the import could never fill.
      try {
        prepared = await prepareWholeFigImport(file);
      } catch (decodeError) {
        // Even a crashed worker stops here: without a decode, nothing shows
        // the upload route would accept the file, and a design created for
        // it would stay empty. File → Import keeps that fallback.
        releaseFigImportToast(toastOwner);
        if (decodeError instanceof FigFileRefusedError) {
          toast.add({
            type: "error",
            title: figFileRefusalMessage(decodeError.refusal, t),
            id: FIG_IMPORT_TOAST_ID,
            description: file.name,
          });
        } else {
          toast.add({
            type: "error",
            title: t("designEditor.import.errors.importFailed"),
            id: FIG_IMPORT_TOAST_ID,
            description:
              decodeError instanceof Error
                ? decodeError.message
                : t("common.genericError"),
            actionProps: {
              children: t("homeContext.retry"),
              onClick: () => {
                toast.close(FIG_IMPORT_TOAST_ID);
                void importFile(file);
              },
            },
          });
        }
        return;
      }
      const result = await create.mutateAsync({
        title: file.name.replace(/\.fig$/i, "") || t("home.untitledDesign"),
        projectType: "prototype",
        creationMethod: "import_figma",
      });
      if (!result.id) throw new Error(t("home.failedToCreateDesign"));
      setPendingDesignImport(result.id, { kind: "file", file, prepared });
      prepared = undefined;
      openDesignPath(navigate, `/design/${result.id}`);
    } catch (cause) {
      releaseFigImportToast(toastOwner);
      const actionMessage = actionErrorMessage(cause);
      // A network or auth failure is not an action error; name it rather
      // than leaving only the generic title.
      const detail =
        !actionMessage &&
        cause instanceof Error &&
        cause.message !== t("home.failedToCreateDesign")
          ? cause.message
          : undefined;
      toast.add({
        type: "error",
        title: actionMessage ?? t("home.failedToCreateDesign"),
        id: FIG_IMPORT_TOAST_ID,
        description: detail,
        actionProps: {
          children: t("homeContext.retry"),
          onClick: () => {
            toast.close(FIG_IMPORT_TOAST_ID);
            void importFile(file);
          },
        },
      });
    } finally {
      prepared?.dispose();
      pending.current = false;
      setBusy(false);
    }
  };
  const input = (
    <input
      ref={fileInput}
      type="file"
      accept={importFormatsAccept(HOME_IMPORT_FORMATS)}
      hidden
      aria-label={t("home.figmaFile")}
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        void importFile(file);
      }}
    />
  );
  return { pickFile, busy, input };
}

export function HomeImportButton({
  variant = "surface",
  size = "md",
}: {
  variant?: "surface" | "outline";
  size?: "sm" | "md";
} = {}) {
  const t = useT();
  const { pickFile, busy, input } = useHomeImport();
  return (
    <>
      {input}
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant={variant}
              color="gray"
              size={size}
              disabled={busy}
              aria-label={t("home.import")}
              onClick={pickFile}
            />
          }
        >
          <UploadIcon />
          <span className="design-home-import-label">{t("home.import")}</span>
        </TooltipTrigger>
        <TooltipPopup>{t("home.figmaFile")}</TooltipPopup>
      </Tooltip>
    </>
  );
}
