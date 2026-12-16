import type { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { z } from "zod";

import { outgoingComposeBody } from "../../lib/compose-draft-body";
import {
  actionErrorMessage,
  invalidateForegroundActionQueries,
  type useActionMutation,
} from "../../lib/mail-action-hooks";
import { saveDraftReminder } from "../reminders/compose-draft-reminder";
import type { LocalComposeDeferredSelection } from "./LocalCompose";
import type { LocalMailDraft } from "./LocalCompose";
import { getReplyThreading, parseRecipients } from "./mail-workspace-utils";
import type { InboxThreadItem } from "./types";
import type { MailComposeMode } from "./use-workspace-compose-navigation";
import type { GmailDraftThreading } from "./workspace-composer-shortcut";

type DraftMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "manage-gmail-draft">
>;
type Recipients = { cc: string[]; bcc: string[] };
// The shared action registry reports this result as unknown, so read the draft
// id from a validated payload instead of trusting the shape.
const savedDraftSchema = z
  .object({ draft: z.object({ id: z.string() }).optional() })
  .passthrough();
export function useWorkspaceDraftActions({
  composeReminder,
  ownerEmail,
  skipDraftReminderLoadRef,
  savingGmailDraftRef,
  sendingGmailRef,
  composeBcc,
  composeCc,
  composeMode,
  gmailCanWrite,
  gmailAccountEmail,
  gmailDraftMutation,
  gmailDraftOriginal,
  gmailDraftOriginalRecipients,
  gmailDraftHasAttachments,
  gmailDraftThreading,
  localDraftId,
  queryClient,
  reportGmailActionError,
  selectedItem,
  t,
  threadId,
  composeDraft,
  discardedComposeMode,
  discardedDraft,
  updateParams,
  setComposeNotice,
  setLocalDraftId,
  setGmailActionError,
  setComposeDraft,
  setComposeCc,
  setComposeBcc,
  setGmailDraftThreading,
  setGmailDraftOriginal,
  setGmailDraftOriginalRecipients,
  setGmailDraftHasAttachments,
  setDiscardedDraft,
  setDiscardedComposeMode,
  setComposeMode,
}: {
  composeReminder: Extract<
    LocalComposeDeferredSelection,
    { kind: "remind-me" }
  > | null;
  ownerEmail: string | undefined;
  skipDraftReminderLoadRef: RefObject<string | null>;
  savingGmailDraftRef: RefObject<boolean>;
  sendingGmailRef: RefObject<boolean>;
  composeBcc: string[];
  composeCc: string[];
  composeMode: MailComposeMode;
  gmailCanWrite: boolean | undefined;
  gmailAccountEmail: string | undefined;
  gmailDraftMutation: DraftMutation;
  gmailDraftOriginal: LocalMailDraft | null;
  gmailDraftOriginalRecipients: Recipients | null;
  gmailDraftHasAttachments: boolean;
  gmailDraftThreading: GmailDraftThreading | null;
  localDraftId: string | null;
  queryClient: ReturnType<typeof useQueryClient>;
  reportGmailActionError: (error: unknown) => void;
  selectedItem: InboxThreadItem | null;
  t: (key: string) => string;
  threadId: string | null;
  composeDraft: LocalMailDraft;
  discardedComposeMode: MailComposeMode | null;
  discardedDraft: LocalMailDraft | null;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  setLocalDraftId: Dispatch<SetStateAction<string | null>>;
  setGmailActionError: Dispatch<SetStateAction<string>>;
  setComposeDraft: Dispatch<SetStateAction<LocalMailDraft>>;
  setComposeCc: Dispatch<SetStateAction<string[]>>;
  setComposeBcc: Dispatch<SetStateAction<string[]>>;
  setGmailDraftThreading: Dispatch<SetStateAction<GmailDraftThreading | null>>;
  setGmailDraftOriginal: Dispatch<SetStateAction<LocalMailDraft | null>>;
  setGmailDraftOriginalRecipients: Dispatch<SetStateAction<Recipients | null>>;
  setGmailDraftHasAttachments: Dispatch<SetStateAction<boolean>>;
  setDiscardedDraft: Dispatch<SetStateAction<LocalMailDraft | null>>;
  setDiscardedComposeMode: Dispatch<SetStateAction<MailComposeMode | null>>;
  setComposeMode: Dispatch<SetStateAction<MailComposeMode>>;
}) {
  const saveLocalDraft = useCallback(
    async (
      draft: LocalMailDraft,
      pendingRecipients?: { to: string[]; cc: string[]; bcc: string[] },
    ) => {
      if (savingGmailDraftRef.current || sendingGmailRef.current) return false;
      const to = parseRecipients(draft.to);
      const cc = parseRecipients(
        (pendingRecipients?.cc ?? composeCc).join(", "),
      );
      const bcc = parseRecipients(
        (pendingRecipients?.bcc ?? composeBcc).join(", "),
      );
      if (!to || !cc || !bcc) {
        setComposeNotice(t("mail.compose.invalidRecipients"));
        return false;
      }
      const recipientsUnchanged =
        gmailDraftOriginalRecipients !== null &&
        (pendingRecipients?.cc ?? composeCc).length ===
          gmailDraftOriginalRecipients.cc.length &&
        (pendingRecipients?.cc ?? composeCc).every(
          (email, index) => email === gmailDraftOriginalRecipients.cc[index],
        ) &&
        (pendingRecipients?.bcc ?? composeBcc).length ===
          gmailDraftOriginalRecipients.bcc.length &&
        (pendingRecipients?.bcc ?? composeBcc).every(
          (email, index) => email === gmailDraftOriginalRecipients.bcc[index],
        );
      const contentUnchanged =
        gmailDraftOriginal !== null &&
        draft.to === gmailDraftOriginal.to &&
        draft.subject === gmailDraftOriginal.subject &&
        draft.body === gmailDraftOriginal.body &&
        recipientsUnchanged;
      if (localDraftId && contentUnchanged) {
        if (
          composeReminder &&
          (!ownerEmail ||
            !gmailAccountEmail ||
            !saveDraftReminder(
              ownerEmail,
              gmailAccountEmail,
              localDraftId,
              composeReminder,
            ))
        ) {
          setComposeNotice(
            `${t("mail.compose.draftSavedToGmail")} ${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`,
          );
          return false;
        }
        return true;
      }
      if (!gmailCanWrite || !gmailAccountEmail) {
        setComposeNotice(t("mail.compose.saveDraftError"));
        return false;
      }
      if (localDraftId && gmailDraftHasAttachments) {
        setComposeNotice(t("mail.compose.gmailActionError"));
        return false;
      }
      const threading =
        composeMode === "reply"
          ? (gmailDraftThreading ?? getReplyThreading(selectedItem, threadId))
          : null;
      if (composeMode === "reply" && !threading) {
        setComposeNotice(t("mail.compose.saveDraftError"));
        return false;
      }
      savingGmailDraftRef.current = true;
      try {
        const result = localDraftId
          ? await gmailDraftMutation.mutateAsync({
              operation: "update",
              accountEmail: gmailAccountEmail,
              id: localDraftId,
              to,
              cc,
              bcc,
              subject: draft.subject,
              ...outgoingComposeBody(draft),
              ...(threading ?? {}),
            })
          : await gmailDraftMutation.mutateAsync({
              operation: "create",
              accountEmail: gmailAccountEmail,
              to,
              cc,
              bcc,
              subject: draft.subject,
              ...outgoingComposeBody(draft),
              ...(threading ?? {}),
            });
        const parsedSavedDraft = savedDraftSchema.safeParse(result);
        const savedDraftId =
          (parsedSavedDraft.success
            ? parsedSavedDraft.data.draft?.id
            : undefined) ?? localDraftId;
        if (
          composeReminder &&
          (!savedDraftId ||
            !ownerEmail ||
            !saveDraftReminder(
              ownerEmail,
              gmailAccountEmail,
              savedDraftId,
              composeReminder,
            ))
        ) {
          if (savedDraftId && savedDraftId !== localDraftId) {
            skipDraftReminderLoadRef.current = savedDraftId;
            setLocalDraftId(savedDraftId);
          }
          setComposeNotice(
            `${t("mail.compose.draftSavedToGmail")} ${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`,
          );
          return false;
        }
        if (savedDraftId) setLocalDraftId(savedDraftId);
        setGmailActionError("");
        setComposeNotice(t("mail.compose.draftSavedToGmail"));
        void invalidateForegroundActionQueries(
          queryClient,
          { queryKey: ["action", "list-gmail-drafts"] },
          true,
          { cancelRefetch: false },
        );
        return true;
      } catch (error) {
        reportGmailActionError(error);
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.saveDraftError"),
        );
        return false;
      } finally {
        savingGmailDraftRef.current = false;
      }
    },
    [
      composeReminder,
      ownerEmail,
      composeBcc,
      composeCc,
      composeMode,
      gmailCanWrite,
      gmailAccountEmail,
      gmailDraftMutation,
      gmailDraftOriginal,
      gmailDraftOriginalRecipients,
      gmailDraftHasAttachments,
      gmailDraftThreading,
      localDraftId,
      queryClient,
      reportGmailActionError,
      selectedItem,
      t,
      threadId,
    ],
  );

  const discardCompose = useCallback(async () => {
    if (savingGmailDraftRef.current || sendingGmailRef.current) return;
    const draftToRestore = composeDraft;
    const close = () => {
      setComposeDraft({ to: "", subject: "", body: "" });
      setComposeCc([]);
      setComposeBcc([]);
      setLocalDraftId(null);
      setGmailDraftThreading(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      setDiscardedDraft(draftToRestore);
      setDiscardedComposeMode(composeMode);
      setComposeMode("new");
      setComposeNotice(t("mail.compose.draftDiscarded"));
      updateParams({ compose: null, draftId: null, selectedDraft: null });
    };
    if (!localDraftId) {
      close();
      return;
    }
    if (!gmailCanWrite || !gmailAccountEmail) {
      setComposeNotice(t("mail.compose.discardDraftError"));
      return;
    }
    savingGmailDraftRef.current = true;
    try {
      await gmailDraftMutation.mutateAsync({
        operation: "delete",
        accountEmail: gmailAccountEmail,
        id: localDraftId,
      });
      if (ownerEmail)
        saveDraftReminder(ownerEmail, gmailAccountEmail, localDraftId, null);
      setGmailActionError("");
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
      close();
    } catch (error) {
      reportGmailActionError(error);
      setComposeNotice(
        actionErrorMessage(error) ?? t("mail.compose.discardDraftError"),
      );
    } finally {
      savingGmailDraftRef.current = false;
    }
  }, [
    composeDraft,
    composeMode,
    ownerEmail,
    gmailCanWrite,
    gmailAccountEmail,
    gmailDraftMutation,
    localDraftId,
    queryClient,
    reportGmailActionError,
    t,
    updateParams,
  ]);

  const undoDiscard = useCallback(() => {
    if (!discardedDraft) return;
    setComposeDraft(discardedDraft);
    setComposeCc([]);
    setComposeBcc([]);
    setDiscardedDraft(null);
    setLocalDraftId(null);
    setGmailDraftThreading(null);
    setGmailDraftOriginal(null);
    setGmailDraftOriginalRecipients(null);
    setGmailDraftHasAttachments(false);
    setComposeMode(discardedComposeMode ?? "new");
    setDiscardedComposeMode(null);
    setComposeNotice("");
    updateParams({
      compose: "1",
      draftId: null,
      selectedDraft: null,
      destination: "mail",
    });
  }, [discardedComposeMode, discardedDraft, updateParams]);

  return { saveLocalDraft, discardCompose, undoDiscard };
}
