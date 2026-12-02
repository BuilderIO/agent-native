import { useFormatters, useT } from "@agent-native/core/client/i18n";
import {
  ChatBubbleIcon,
  CursorArrowIcon,
  TrashIcon,
} from "@radix-ui/react-icons";

import { Button } from "@/components/ui/button";

import { PanelSection } from "./panel-primitives";

export interface AppFrameOrigin {
  page: string;
  width?: number;
  capturedAt?: string;
  onAskAgent?: () => void;
  onOpenInInteract?: () => void;
  onDelete?: () => void;
}

const BUTTON_CLASS =
  "h-6 min-w-0 flex-1 gap-1 border-[var(--design-editor-control-border)] bg-[var(--design-editor-control-bg)] px-2 text-[11px] shadow-none hover:bg-[var(--design-editor-panel-raised-bg)]";

export function AppFrameOriginSection({ origin }: { origin: AppFrameOrigin }) {
  const t = useT();
  const { formatDate } = useFormatters();
  const details = [
    origin.page,
    origin.width === undefined
      ? null
      : t("designEditor.interactCapture.originWidth", { width: origin.width }),
    origin.capturedAt
      ? formatDate(origin.capturedAt, {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : null,
  ].filter((detail) => detail !== null);
  return (
    <PanelSection title={t("designEditor.interactCapture.origin")}>
      <div
        data-app-frame-origin
        className="design-sidebar-property-group space-y-2"
      >
        <div className="space-y-0.5 text-[11px] leading-4 text-foreground">
          {details.map((detail) => (
            <p key={detail} className="truncate" title={detail}>
              {detail}
            </p>
          ))}
        </div>
        <div className="flex min-w-0 gap-1">
          {origin.onAskAgent ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className={BUTTON_CLASS}
              onClick={origin.onAskAgent}
            >
              <ChatBubbleIcon className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("designEditor.interactCapture.askAgent")}
              </span>
            </Button>
          ) : null}
          {origin.onOpenInInteract ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className={BUTTON_CLASS}
              onClick={origin.onOpenInInteract}
            >
              <CursorArrowIcon className="size-3.5 shrink-0" />
              <span className="truncate">
                {t("designEditor.interactCapture.openInInteract")}
              </span>
            </Button>
          ) : null}
          {origin.onDelete ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-label={t("designEditor.interactCapture.deleteFrame")}
              title={t("designEditor.interactCapture.deleteFrame")}
              className={`${BUTTON_CLASS} flex-none hover:text-destructive`}
              onClick={origin.onDelete}
            >
              <TrashIcon className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>
    </PanelSection>
  );
}
