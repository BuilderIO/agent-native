import {
  BUILDER_AGENT_NOT_CONNECTED_ERROR_CODE,
  isFrameworkRouteError,
  startBuilderAgentsRun,
} from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import {
  IconPackageExport,
  IconCode,
  IconExternalLink,
} from "@tabler/icons-react";
import { useEffect, useState, type ReactNode } from "react";

import { Card } from "../../../ui/base-ui/card.js";
import {
  Dialog,
  DialogPopup,
  DialogDescription,
  DialogTitle,
} from "../../../ui/base-ui/dialog.js";
import { Skeleton, Spinner } from "../../agentkit/react/controls.js";
import { DESKTOP_DOWNLOAD_URL } from "../../desktop-download.js";
import {
  BuilderConnectPopover as DeferredBuilderConnectPopover,
  useBuilderConnectFlow,
} from "../../settings/index.js";

const OPTION_ROW_CLASS = "flex w-full items-start gap-3 text-start";

export interface CodeRequiredDialogProps {
  open: boolean;
  onClose: () => void;
  featureLabel?: string;
}

export function CodeRequiredDialog({
  open,
  onClose,
  featureLabel,
}: CodeRequiredDialogProps) {
  const t = useT();
  const builderFlow = useBuilderConnectFlow({
    provisionAccount: true,
    trackingSource: "code_required_dialog",
    trackingFlow: "background_agent",
  });
  const builderConnected = builderFlow.statusResolved && builderFlow.configured;
  const cloudAgentsAvailable =
    builderFlow.statusResolved &&
    builderFlow.builderEnabled &&
    builderFlow.codeChangeConfigured;
  // An unreadable status falls through to the connect option rather than
  // holding the placeholder forever.
  const statusPending =
    !builderFlow.statusResolved && !builderFlow.statusUnavailable;
  const [submitting, setSubmitting] = useState(false);
  // Builder can accept a run without returning a branch page.
  const [started, setStarted] = useState<{ url: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSubmitting(false);
      setStarted(null);
      setError(null);
    }
  }, [open]);

  const handleBuilderAgent = async () => {
    if (!builderConnected) {
      window.dispatchEvent(new Event("agent-panel:open-settings"));
      onClose();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const receipt = await startBuilderAgentsRun({
        userMessage: featureLabel || t("codeRequired.defaultFeature"),
      });
      setStarted({ url: receipt.url });
    } catch (err) {
      setError(
        !isFrameworkRouteError(err)
          ? t("codeRequired.branchError")
          : err.errorCode === BUILDER_AGENT_NOT_CONNECTED_ERROR_CODE
            ? t("agentChat.codeRequired.builderAgentNotConnected")
            : err.kind === "http"
              ? err.serverMessage ||
                t("agentChat.codeRequired.requestFailed", {
                  status: err.status,
                })
              : t("codeRequired.branchError"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPopup
        style={{ maxWidth: "29rem" }}
        closeLabel={t("codeRequired.close")}
      >
        <div className="flex items-start gap-3 pe-6">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-fill-neutral text-fg-muted">
            <IconPackageExport size={20} aria-hidden />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <DialogTitle>{t("codeRequired.title")}</DialogTitle>
            <DialogDescription>
              {featureLabel
                ? t("codeRequired.subtitleWithFeature", {
                    feature: featureLabel,
                  })
                : t("codeRequired.subtitle")}
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Card
            render={
              <a href={DESKTOP_DOWNLOAD_URL} target="_blank" rel="noreferrer" />
            }
            className={OPTION_ROW_CLASS}
          >
            <OptionRowContent
              icon={<IconCode size={20} />}
              title={t("codeRequired.desktopTitle")}
              description={t("codeRequired.desktopDescription")}
            />
          </Card>

          {statusPending ? (
            <div
              className="flex items-start gap-3 rounded-md border border-line p-3"
              aria-hidden
            >
              <Skeleton className="size-5 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-11/12" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            </div>
          ) : builderConnected && cloudAgentsAvailable ? (
            <Card
              render={<button type="button" disabled={submitting} />}
              className={OPTION_ROW_CLASS}
              aria-busy={submitting || undefined}
              onClick={() => void handleBuilderAgent()}
            >
              <OptionRowContent
                icon={
                  submitting ? (
                    <Spinner className="size-5" />
                  ) : (
                    <IconExternalLink size={20} />
                  )
                }
                title={t("codeRequired.builderAgentTitle")}
                description={t("codeRequired.builderAgentDescription")}
              />
            </Card>
          ) : builderConnected ? (
            <div className="flex items-start gap-3 rounded-md border border-line p-3 [&_svg]:size-5">
              <OptionRowContent
                icon={<IconExternalLink size={20} />}
                title={t("codeRequired.codeChangeTitle")}
                description={t("codeRequired.fallbackDetail")}
                badge={t("codeRequired.codeChangeBadge")}
              />
            </div>
          ) : (
            <DeferredBuilderConnectPopover flow={builderFlow}>
              <Card
                render={
                  <button type="button" disabled={builderFlow.connecting} />
                }
                className={OPTION_ROW_CLASS}
                aria-busy={builderFlow.connecting || undefined}
              >
                <OptionRowContent
                  icon={
                    builderFlow.connecting ? (
                      <Spinner className="size-5" />
                    ) : (
                      <IconExternalLink size={20} />
                    )
                  }
                  title={t("codeRequired.connectBuilderTitle")}
                  description={t("codeRequired.connectBuilderDescription")}
                  badge={t("codeRequired.setupRequired")}
                />
              </Card>
            </DeferredBuilderConnectPopover>
          )}
        </div>

        {started && (
          <div className="flex flex-col gap-1 rounded-md border border-status-success-line bg-status-success-subtle p-3">
            <span className="text-sm font-semibold">
              {t("codeRequired.branchCreated")}
            </span>
            {started.url ? (
              <a
                href={started.url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-xs text-fg-brand hover:underline"
              >
                {started.url}
              </a>
            ) : null}
          </div>
        )}

        {error && (
          <p className="text-xs text-status-danger-fg" role="alert">
            {error}
          </p>
        )}
      </DialogPopup>
    </Dialog>
  );
}

function OptionRowContent({
  icon,
  title,
  description,
  badge,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  badge?: string;
}) {
  return (
    <>
      <span className="mt-0.5 flex shrink-0 text-fg-brand">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-fg">{title}</span>
        {description ? (
          <span className="text-xs leading-normal text-fg-muted">
            {description}
          </span>
        ) : null}
      </span>
      {badge ? (
        <span className="shrink-0 rounded-full bg-fill-brand/10 px-2 py-0.5 text-xs font-medium text-fg-brand">
          {badge}
        </span>
      ) : null}
    </>
  );
}
