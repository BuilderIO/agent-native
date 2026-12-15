import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@agent-native/toolkit/ui/base-ui/field";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { Link } from "@agent-native/toolkit/ui/base-ui/link";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { useEffect, useRef, useState } from "react";

import {
  hydrateImagesFromFig,
  MAX_FIG_UPLOAD_MB,
  validateFigUploadFile,
} from "@/lib/design-file-upload";
import { figmaHydrationErrorMessage } from "@/lib/design-import";
import {
  FigmaFileUrlUsedAsTokenError,
  getFigmaConnectionStatus,
  saveFigmaAccessToken,
} from "@/lib/figma-connection";

interface FigmaHydrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  designId: string;
  fileIds: string[];
  onHydrated: () => void;
}

export function FigmaHydrationDialog({
  open,
  onOpenChange,
  designId,
  fileIds,
  onHydrated,
}: FigmaHydrationDialogProps) {
  const t = useT();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docsUrl, setDocsUrl] = useState<string | null>(null);
  const figInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    getFigmaConnectionStatus()
      .then((status) => {
        if (status.docsUrl) setDocsUrl(status.docsUrl);
      })
      .catch(() => {});
  }, [open]);

  async function handleFigSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const validationError = validateFigUploadFile(file);
    if (validationError) {
      setError(
        t(
          validationError === "too-large"
            ? "designEditor.import.errors.figFileTooLarge"
            : "designEditor.import.figmaHydrationInvalidFig",
          { max: MAX_FIG_UPLOAD_MB },
        ),
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await hydrateImagesFromFig({
        designId,
        file,
        fileIds,
        fallbackErrorMessage: t("designEditor.import.figmaHydrationFigError"),
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      const totalResolved = result.totalResolved ?? 0;
      onOpenChange(false);
      setToken("");
      onHydrated();
      toast.add({
        type: "success",
        title: t("designEditor.import.figmaHydrationSuccess"),
        description: t(
          "designEditor.import.figmaHydrationFigSuccessDescription",
          { count: totalResolved, plural: totalResolved === 1 ? "" : "s" },
        ),
      });
    } catch (err) {
      if (err instanceof FigmaFileUrlUsedAsTokenError) {
        setError(t("designEditor.import.errors.figmaTokenMustBeToken"));
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : t("designEditor.import.figmaHydrationFigError"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const status = await saveFigmaAccessToken(token.trim());
      if (status.docsUrl) setDocsUrl(status.docsUrl);

      let totalResolved = 0;
      for (const fileId of fileIds) {
        const result = await callAction<{
          resolved?: number;
          missing?: number;
        }>("hydrate-figma-paste-images", { fileId });
        totalResolved += result?.resolved ?? 0;
      }

      onOpenChange(false);
      setToken("");
      onHydrated();
      toast.add({
        type: "success",
        title: t("designEditor.import.figmaHydrationSuccess"),
        description: t("designEditor.import.figmaHydrationSuccessDescription", {
          count: totalResolved,
          plural: totalResolved === 1 ? "" : "s",
        }),
      });
    } catch (err) {
      setError(
        figmaHydrationErrorMessage(
          err,
          t("common.genericError"),
          'Token rejected (403). In Figma\'s token settings, enable the "File content" and "Current user" scopes, then generate a new token.',
          t("designEditor.import.errors.figmaTokenMustBeToken"),
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {t("designEditor.import.figmaHydrationDialogTitle")}
            </DialogTitle>
          </DialogHeader>

          <input
            ref={figInputRef}
            type="file"
            accept=".fig"
            className="hidden"
            onChange={(e) => void handleFigSelected(e)}
          />

          <Field invalid={Boolean(error)} className="mt-4">
            <div className="flex items-center justify-between gap-2">
              <FieldLabel>
                {t("designEditor.import.figmaTokenLabel")}
              </FieldLabel>
              {docsUrl ? (
                <Link href={docsUrl} target="_blank" rel="noreferrer">
                  {t("designEditor.import.figmaTokenDocs")}
                </Link>
              ) : null}
            </div>
            <Input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={t("designEditor.import.figmaTokenPlaceholder")}
              autoComplete="new-password"
              disabled={busy}
            />
            {error ? <FieldError match>{error}</FieldError> : null}
          </Field>

          <DialogFooter className="mt-4 justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => figInputRef.current?.click()}
              color="gray"
            >
              {t("designEditor.import.figmaHydrationChooseFig")}
            </Button>
            <Button type="submit" disabled={busy || !token.trim()}>
              {t("designEditor.import.figmaHydrationConnectAndLoad")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
