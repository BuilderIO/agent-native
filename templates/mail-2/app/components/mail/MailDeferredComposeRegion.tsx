import { useT } from "@agent-native/core/client/i18n";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";

import "../compose/local-compose-base.css";
import { preloadComposeRichBody } from "../compose/DeferredComposeRichBody";
import { MailSkeleton } from "./mail-loading";
import type { MailComposeRegion as MailComposeRegionComponent } from "./MailComposeRegion";

let loadedRegion: typeof MailComposeRegionComponent | undefined;
let loadingRegion: Promise<typeof MailComposeRegionComponent> | undefined;

export function preloadMailComposeRegion() {
  void preloadComposeRichBody().catch(() => {});
  if (loadingRegion) return loadingRegion;
  const attempt = import("./MailComposeRegion").then(
    ({ MailComposeRegion }) => {
      loadedRegion = MailComposeRegion;
      return MailComposeRegion;
    },
  );
  loadingRegion = attempt;
  void attempt.catch(() => {
    if (loadingRegion === attempt) loadingRegion = undefined;
  });
  return attempt;
}

const LazyMailComposeRegion = lazy(() =>
  preloadMailComposeRegion().then((Region) => ({ default: Region })),
);

type MailDeferredComposeRegionProps = ComponentProps<
  typeof MailComposeRegionComponent
>;

export function MailComposePaneFallback({
  autoFocusComposeRecipient,
  autoFocusInlineBody,
  composeInThread,
  composeMode,
  composeDraft,
  setComposeDraft,
  pendingRecipients,
  setPendingRecipients,
}: Pick<
  MailDeferredComposeRegionProps,
  | "autoFocusComposeRecipient"
  | "composeInThread"
  | "composeMode"
  | "composeDraft"
  | "setComposeDraft"
  | "pendingRecipients"
  | "setPendingRecipients"
> & {
  autoFocusInlineBody:
    | MailDeferredComposeRegionProps["autoFocusInlineBody"]
    | undefined;
}) {
  const t = useT();
  const toRef = useRef<HTMLInputElement>(null);
  const focusRecipient =
    composeMode !== "reply" && autoFocusComposeRecipient === true;
  useEffect(() => {
    if (focusRecipient) toRef.current?.focus();
  }, [focusRecipient]);
  const popout =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("popout") === "1";
  const windowMode = popout ? "pop-out" : composeInThread ? "inline" : "pane";
  const className = [
    "mail-compose-overlay",
    windowMode === "inline" && "mail-compose-overlay--inline",
    composeMode !== "reply" && "mail-compose-overlay--new",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      aria-label={t("mail.compose.title")}
      aria-busy="true"
      className={className}
      data-window-mode={windowMode}
    >
      <section
        className="mail-compose-root"
        data-subject="true"
        data-passive-open={autoFocusInlineBody === false ? "true" : undefined}
      >
        <div className="mail-compose-recipient">
          <span>{t("mail.compose.to")}</span>
          <input
            ref={toRef}
            aria-label={t("mail.compose.to")}
            className="mail-compose-recipient-input"
            data-composer-field="to"
            value={pendingRecipients.to}
            onChange={(event) => {
              const to = event.currentTarget.value;
              setPendingRecipients((current) => ({ ...current, to }));
            }}
          />
        </div>
        <input
          aria-label={t("mail.compose.subject")}
          className="mail-compose-subject"
          data-composer-field="subject"
          placeholder={t("mail.compose.subject")}
          value={composeDraft.subject}
          onChange={(event) => {
            const subject = event.currentTarget.value;
            setComposeDraft((current) => ({ ...current, subject }));
          }}
        />
        <textarea
          aria-label={t("mail.compose.messageBody")}
          className="mail-compose-editor"
          data-composer-field="body"
          aria-busy={composeDraft.bodyHtml ? true : undefined}
          readOnly={Boolean(composeDraft.bodyHtml)}
          placeholder={t("mail.compose.aiHint")}
          value={composeDraft.body}
          onChange={(event) => {
            const body = event.currentTarget.value;
            setComposeDraft((current) => ({ ...current, body }));
          }}
        />
        <footer className="mail-compose-footer">
          <MailSkeleton width={96} height={30} />
        </footer>
      </section>
    </div>
  );
}

export function MailDeferredComposeRegion(
  props: MailDeferredComposeRegionProps,
) {
  const [Region] = useState(() => loadedRegion ?? LazyMailComposeRegion);
  return (
    <LazyChunkErrorBoundary fallback={<LazyChunkRetryFallback />}>
      <Suspense
        fallback={
          <MailComposePaneFallback
            autoFocusComposeRecipient={props.autoFocusComposeRecipient}
            autoFocusInlineBody={props.autoFocusInlineBody}
            composeDraft={props.composeDraft}
            composeInThread={props.composeInThread}
            composeMode={props.composeMode}
            pendingRecipients={props.pendingRecipients}
            setComposeDraft={props.setComposeDraft}
            setPendingRecipients={props.setPendingRecipients}
          />
        }
      >
        <Region {...props} />
      </Suspense>
    </LazyChunkErrorBoundary>
  );
}
