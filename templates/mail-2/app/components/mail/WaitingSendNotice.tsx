import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../ui/button";

export function WaitingSendNotice({
  unconfirmed,
  onSeeEarlier,
  onUndo,
}: {
  unconfirmed: boolean;
  onSeeEarlier?: (() => void) | undefined;
  onUndo: () => void;
}) {
  const t = useT();
  return (
    <div
      aria-atomic="true"
      aria-live="polite"
      data-floating-window
      role="status"
      className="mail-waiting-send fixed bottom-4 left-1/2 z-[1000] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-md"
    >
      <span>
        {t(
          unconfirmed
            ? "mail.compose.waitingForUnconfirmedSend"
            : "mail.compose.waitingForEarlierSend",
        )}
      </span>
      {unconfirmed && onSeeEarlier ? (
        <Button
          className="mail-waiting-send-earlier shrink-0"
          size="sm"
          type="button"
          variant="ghost"
          onClick={onSeeEarlier}
        >
          {t("mail.compose.seeEarlierMessage")}
        </Button>
      ) : null}
      <Button
        className="mail-waiting-send-undo shrink-0"
        size="sm"
        type="button"
        variant="ghost"
        onClick={onUndo}
      >
        {t("mail.compose.undo")}
      </Button>
    </div>
  );
}
