import { useT } from "@agent-native/core/client/i18n";
import { IconMailOff } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { registerKeyHandler } from "../../lib/key-dispatcher";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  isMailEditableTarget,
  isUnsubscribeShortcut,
} from "./mail-workflow-keyboard";
import {
  findUnsubscribeLink,
  isAllowedUnsubscribeUrl,
  type RankedUnsubscribeLink,
} from "./message-body-links";

import "./thread-unsubscribe-confirm.css";

/**
 * Body-footer unsubscribe action.
 *
 * The button is only offered while the rendered message body still resolves to
 * an eligible external unsubscribe link. Activating it opens the action picker
 * first: the plain unsubscribe, or unsubscribing and bulk-marking-done /
 * bulk-trashing every conversation from the same sender (the two bulk choices
 * are only offered when the workspace supplies a bulk handler). Either choice
 * then opens a confirmation dialog. Activating the confirm never opens the link
 * directly until the captured candidate is re-resolved and still matches, so a
 * body, account or sender change while a dialog is open closes it without ever
 * opening a stale destination.
 *
 * Only the confirmation step is added here. The shared body-link resolver, its
 * own-domain/own-origin filtering and its scheme allowlist are reused
 * unchanged.
 */

/** Confirmation state captured for the link shown when the dialog opened. */
interface CapturedCandidate {
  link: RankedUnsubscribeLink;
  sender: string;
  accountEmail: string | undefined;
  contextKey: string | undefined;
}

type UnsubscribeKind = "plain" | "mark-done" | "trash";

function resolveCandidate(
  html: string | undefined,
  accountEmail: string | undefined,
): RankedUnsubscribeLink | null {
  if (!html) return null;
  const ownDomain = accountEmail?.split("@")[1]?.trim();
  const candidate = findUnsubscribeLink(html, {
    ownDomains: ownDomain ? [ownDomain] : [],
    ownOrigins: typeof window === "undefined" ? [] : [window.location.origin],
  });
  if (!candidate || !isAllowedUnsubscribeUrl(candidate.url)) return null;
  return candidate;
}

/** Split a `List-Unsubscribe` header into its individual destinations. */
function parseHeaderLinks(value: string | undefined): string[] {
  if (!value) return [];
  const links: string[] = [];
  const bracketed = [...value.matchAll(/<([^>]*)>/g)];
  const parts = bracketed.length
    ? bracketed.map((match) => match[1] ?? "")
    : value.split(",");
  for (const part of parts) {
    const trimmed = part.trim().replace(/^</, "").replace(/>$/, "").trim();
    if (trimmed) links.push(trimmed);
  }
  return links;
}

/** A mailto destination needs at least one deliverable address. */
function isDeliverableMailto(value: string): boolean {
  const afterScheme = value.slice("mailto:".length).split("?")[0] ?? "";
  const addresses = afterScheme
    .split(/[;,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (addresses.length === 0) return false;
  return addresses.every((address) => {
    const at = address.lastIndexOf("@");
    if (at <= 0 || at === address.length - 1) return false;
    const domain = address.slice(at + 1);
    return !/\s/.test(address) && domain.includes(".");
  });
}

export function resolveHeaderCandidate(
  listUnsubscribe: string | undefined,
  listUnsubscribePost: boolean | undefined,
  listId: string | undefined,
  accountEmail: string | undefined,
): RankedUnsubscribeLink | null {
  const parsed = parseHeaderLinks(listUnsubscribe);
  if (parsed.length === 0) return null;
  const ownDomain = accountEmail?.split("@")[1]?.trim().toLowerCase();
  const listAddress = listId
    ?.match(/<([^>]*)>/)?.[1]
    ?.trim()
    .toLowerCase();
  // Domain match needs a dot boundary: "notexample.test" must not read as the
  // reader's own "example.test". A miss here falls back to the body, which is
  // the safe direction.
  if (
    ownDomain &&
    (listAddress === ownDomain || listAddress?.endsWith(`.${ownDomain}`))
  )
    return null;
  // An undeliverable mailto destination is dropped from the list entirely, so
  // the first-link fallback can never select one.
  const links = parsed.filter(
    (link) => !link.startsWith("mailto:") || isDeliverableMailto(link),
  );
  if (links.length === 0) return null;
  const mailto = links.find((link) => link.startsWith("mailto:"));
  const https = links.find((link) => link.startsWith("https:"));
  const chosen =
    mailto ?? (listUnsubscribePost ? https : undefined) ?? links[0];
  if (!chosen || !isAllowedUnsubscribeUrl(chosen)) return null;
  return { text: "Unsubscribe", url: chosen, context: "", rank: 1 };
}

export function ThreadUnsubscribeAction({
  html,
  listUnsubscribe,
  listUnsubscribePost,
  listId,
  accountEmail,
  sender,
  contextKey,
  onBulk,
  variant = "text",
  triggerClassName,
  renderTrigger = true,
}: {
  html: string | undefined;
  /** Header-declared destinations, preferred over the rendered body. */
  listUnsubscribe?: string | undefined;
  listUnsubscribePost?: boolean | undefined;
  listId?: string | undefined;
  accountEmail?: string | undefined;
  sender: string;
  contextKey?: string | undefined;
  onBulk?:
    | ((
        kind: "mark-done" | "trash",
        sender: string,
        automatic: boolean,
      ) => boolean)
    | undefined;
  /** "text" for the message footer, "icon" for the hover action row. */
  variant?: "text" | "icon";
  triggerClassName?: string | undefined;
  renderTrigger?: boolean;
}) {
  const t = useT();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"picker" | "confirm">("confirm");
  const [kind, setKind] = useState<UnsubscribeKind>("plain");
  const [captured, setCaptured] = useState<CapturedCandidate | null>(null);
  // Set once a confirm or cancel has settled the current dialog so a second
  // confirm event can never open a second destination.
  const settledRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const resolveLive = useCallback(
    () =>
      resolveHeaderCandidate(
        listUnsubscribe,
        listUnsubscribePost,
        listId,
        accountEmail,
      ) ?? resolveCandidate(html, accountEmail),
    [listUnsubscribe, listUnsubscribePost, listId, html, accountEmail],
  );

  const liveCandidate = useMemo(resolveLive, [resolveLive]);

  // If the live candidate, account or sender stops matching the captured
  // context, close the dialog before paint. Nothing is opened from this path.
  useLayoutEffect(() => {
    if (!open) return;
    if (
      !captured ||
      liveCandidate === null ||
      liveCandidate.url !== captured.link.url ||
      sender !== captured.sender ||
      accountEmail !== captured.accountEmail ||
      contextKey !== captured.contextKey
    ) {
      setOpen(false);
    }
  }, [open, captured, liveCandidate, sender, accountEmail, contextKey]);

  const handleOpen = useCallback(() => {
    if (!liveCandidate) return;
    settledRef.current = false;
    setCaptured({ link: liveCandidate, sender, accountEmail, contextKey });
    setKind("plain");
    setStep(onBulk ? "picker" : "confirm");
    setOpen(true);
  }, [liveCandidate, sender, accountEmail, contextKey, onBulk]);

  useEffect(() => {
    if (!liveCandidate) return;
    return registerKeyHandler(
      (event) => {
        if (!isUnsubscribeShortcut(event, isMailEditableTarget(event.target)))
          return false;
        const ownerCard = triggerRef.current?.closest(".mail-thread-message");
        const targetCard =
          event.target instanceof Element
            ? event.target.closest(".mail-thread-message")
            : null;
        if (ownerCard && targetCard && targetCard !== ownerCard) return false;
        event.preventDefault();
        handleOpen();
        return true;
      },
      { skipWhenOverlayOpen: true },
    );
  }, [liveCandidate, handleOpen]);

  if (!liveCandidate) return null;

  const handlePick = (nextKind: UnsubscribeKind) => {
    setKind(nextKind);
    setStep("confirm");
  };

  const handleCancel = () => {
    settledRef.current = true;
    setOpen(false);
  };

  const handleConfirm = () => {
    if (settledRef.current) return;
    settledRef.current = true;
    const candidate = resolveLive();
    setOpen(false);
    if (!captured || !candidate) return;
    if (candidate.url !== captured.link.url) return;
    if (sender !== captured.sender) return;
    if (accountEmail !== captured.accountEmail) return;
    if (contextKey !== captured.contextKey) return;
    if (!isAllowedUnsubscribeUrl(candidate.url)) return;
    window.open(candidate.url, "_blank", "noopener,noreferrer");
    if (kind !== "plain") onBulk?.(kind, sender, false);
  };

  const title =
    kind === "mark-done"
      ? t("mail.thread.unsubscribeMarkDoneTitle")
      : kind === "trash"
        ? t("mail.thread.unsubscribeTrashTitle")
        : t("mail.thread.unsubscribe");
  const prompt =
    kind === "mark-done"
      ? t("mail.thread.unsubscribeMarkDonePrompt", { sender })
      : kind === "trash"
        ? t("mail.thread.unsubscribeTrashPrompt", { sender })
        : t("mail.thread.unsubscribePrompt", { sender });

  return (
    <>
      {renderTrigger ? (
        <Button
          ref={triggerRef}
          variant="ghost"
          type="button"
          className={
            variant === "icon"
              ? triggerClassName
              : ["mail-message-unsubscribe-action", triggerClassName]
                  .filter(Boolean)
                  .join(" ")
          }
          aria-label={
            variant === "icon" ? t("mail.thread.unsubscribe") : undefined
          }
          data-mail-thread-unsubscribe="trigger"
          onClick={handleOpen}
        >
          {variant === "icon" ? (
            <IconMailOff aria-hidden="true" className="size-4" />
          ) : (
            t("mail.thread.unsubscribe")
          )}
        </Button>
      ) : null}
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          // Escape, a backdrop press and the close affordance all resolve to a
          // cancel. Confirm is never reached from a dismissal.
          if (!nextOpen) handleCancel();
        }}
      >
        <DialogContent
          aria-describedby={bodyId}
          className="mail-thread-unsubscribe"
          data-mail-thread-unsubscribe="dialog"
          hideClose
        >
          {step === "picker" ? (
            <>
              <DialogTitle className="mail-thread-unsubscribe__title">
                {t("mail.thread.unsubscribe")}
              </DialogTitle>
              <div data-mail-thread-unsubscribe="menu">
                <div
                  className="mail-thread-unsubscribe__actions"
                  data-mail-thread-unsubscribe="options"
                  role="listbox"
                >
                  <button
                    className="mail-thread-unsubscribe__action mail-thread-unsubscribe__action--primary"
                    data-mail-thread-unsubscribe="option-plain"
                    role="option"
                    aria-selected="false"
                    onClick={() => handlePick("plain")}
                    type="button"
                  >
                    {t("mail.thread.unsubscribe")}
                  </button>
                  <button
                    className="mail-thread-unsubscribe__action mail-thread-unsubscribe__action--secondary"
                    data-mail-thread-unsubscribe="option-mark-done"
                    role="option"
                    aria-selected="false"
                    onClick={() => handlePick("mark-done")}
                    type="button"
                  >
                    {t("mail.thread.unsubscribeBulkMarkDone", { sender })}
                  </button>
                  <button
                    className="mail-thread-unsubscribe__action mail-thread-unsubscribe__action--secondary"
                    data-mail-thread-unsubscribe="option-trash"
                    role="option"
                    aria-selected="false"
                    onClick={() => handlePick("trash")}
                    type="button"
                  >
                    {t("mail.thread.unsubscribeBulkTrash", { sender })}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <DialogTitle className="mail-thread-unsubscribe__title">
                {title}
              </DialogTitle>
              <div className="mail-thread-unsubscribe__text" id={bodyId}>
                {prompt}
              </div>
              <div className="mail-thread-unsubscribe__actions">
                <button
                  className="mail-thread-unsubscribe__action mail-thread-unsubscribe__action--primary"
                  data-mail-thread-unsubscribe="confirm"
                  onClick={handleConfirm}
                  type="button"
                >
                  {t("mail.thread.unsubscribeConfirm")}
                </button>
                <button
                  className="mail-thread-unsubscribe__action mail-thread-unsubscribe__action--secondary"
                  data-mail-thread-unsubscribe="cancel"
                  onClick={handleCancel}
                  type="button"
                >
                  {t("common.cancel")}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
