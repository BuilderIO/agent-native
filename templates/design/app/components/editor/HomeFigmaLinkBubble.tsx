import {
  actionErrorMessage,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { openAgentSettings } from "@agent-native/toolkit/app/shared";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { IconBrandFigma } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import {
  importResultNotification,
  type ImportResult,
} from "@/lib/design-import";
import { navigateToDesignEditor } from "@/lib/design-open-prefetch";
import { FIGMA_ACCESS_TOKEN_SECRET_KEY } from "@/lib/figma-connection";
import type { FigmaLink } from "@/lib/figma-url";

import { getFigmaFileTitle } from "./FigmaLinkComposerBubble";

export function HomeFigmaLinkBubble({ link }: { link: FigmaLink }) {
  const t = useT();
  const formatters = useFormatters();
  const navigate = useNavigate();
  const importFrame = useActionMutation("import-figma-frame");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const pending = useRef(false);
  const fileTitle =
    getFigmaFileTitle(link) ??
    t(
      link.kind === "frame"
        ? "chat.figmaLink.frameDetected"
        : "chat.figmaLink.fileDetected",
    );

  useEffect(() => {
    setError(undefined);
  }, [link.url]);

  const handleImport = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result: ImportResult = await importFrame.mutateAsync({
        figmaUrl: link.url,
        createNew: true,
      });
      if (!result.designId || !result.files?.length)
        throw new Error(t("designEditor.import.errors.figmaImportFailed"));
      const fidelityWarnings: string[] = [];
      const imageFallbackCount = result.fidelityReport?.imageFallbacks.length;
      if (imageFallbackCount) {
        fidelityWarnings.push(
          t("designEditor.import.figmaImageFallbackWarning", {
            count: formatters.formatNumber(imageFallbackCount),
          }),
        );
      }
      const approximatedCount = result.fidelityReport?.approximated.length;
      if (approximatedCount) {
        fidelityWarnings.push(
          t("designEditor.import.figmaApproximationWarning", {
            count: formatters.formatNumber(approximatedCount),
          }),
        );
      }
      const notification = importResultNotification(
        result,
        t("designEditor.import.figmaUrlSuccess"),
        { fidelityWarnings },
      );
      toast.add({
        ...(notification.variant === "success"
          ? { type: "success" }
          : { color: "warning" }),
        title: notification.title,
        description: notification.description,
      });
      navigateToDesignEditor(navigate, `/design/${result.designId}`);
    } catch (cause) {
      setError(
        actionErrorMessage(cause) ??
          t("designEditor.import.errors.importFailed"),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <Card data-design-home-figma-link className="grid gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <IconBrandFigma className="shrink-0" />
        <Text
          as="p"
          textStyle="label"
          truncate
          className="min-w-0 flex-1"
          title={fileTitle}
        >
          {fileTitle}
        </Text>
        <Button
          type="button"
          size="sm"
          loading={busy}
          onClick={() => void handleImport()}
        >
          {t("home.import")}
        </Button>
      </div>
      {error ? (
        <div className="flex flex-wrap items-center gap-2">
          <Text as="p" role="alert" color="danger" className="min-w-0 flex-1">
            {error}
          </Text>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              openAgentSettings(`secrets:${FIGMA_ACCESS_TOKEN_SECRET_KEY}`)
            }
            color="gray"
          >
            {t("settings.openAgentSettings")}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
