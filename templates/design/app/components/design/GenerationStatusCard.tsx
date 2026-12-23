import { useT } from "@agent-native/core/client/i18n";
import { isAttachmentOnlyMessage } from "@agent-native/core/shared";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { ReloadIcon } from "@radix-ui/react-icons";

export interface GenerationStatusCardProps {
  issue: string | null;
  retryablePrompt: string | null;
  canRetry: boolean;
  isNotice?: boolean;
  onRetry: () => void;
}

export function GenerationStatusCard({
  issue,
  retryablePrompt,
  canRetry,
  isNotice = false,
  onRetry,
}: GenerationStatusCardProps) {
  const t = useT();
  const visiblePrompt = isAttachmentOnlyMessage(retryablePrompt ?? undefined)
    ? null
    : retryablePrompt;
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-8 py-10">
      <div className="flex w-full max-w-md flex-col items-center text-center">
        <p
          role={isNotice ? "status" : "alert"}
          className={`mb-3 text-sm font-medium ${isNotice ? "text-fg-subtle" : "text-fg-danger"}`}
        >
          {issue}
        </p>
        {visiblePrompt ? (
          <p className="mx-auto mb-4 max-w-sm text-xs italic text-fg-subtle">
            {`"${visiblePrompt}"`}
          </p>
        ) : null}
        {canRetry ? (
          <Button size="sm" onClick={onRetry}>
            <ReloadIcon className="h-3.5 w-3.5" />
            {t("designEditor.tryAgain")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
