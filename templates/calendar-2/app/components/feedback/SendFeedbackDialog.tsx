import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { CALENDAR_FEEDBACK_MESSAGE_MAX_LENGTH } from "@shared/calendar-feedback";
import { useEffect, useRef } from "react";

import {
  clearFeedbackDraft,
  getFeedbackDraft,
  setFeedbackDraft,
  useFeedbackDraft,
} from "@/components/feedback/feedback-draft";
import { useFormDialog } from "@/components/house/dialogs";
import { Button, Textarea } from "@/components/house/forms";
import { useActionMutation } from "@/lib/calendar-action-hooks";

export interface SendFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SendFeedbackDialog({
  open,
  onOpenChange,
}: SendFeedbackDialogProps) {
  const {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
  } = useFormDialog();
  const t = useT();
  const draft = useFeedbackDraft();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const sendFeedback = useActionMutation("send-feedback");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open]);

  const canSend = draft.trim().length > 0 && !sendFeedback.isPending;

  function send(submitted: string) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    sendFeedback.mutate(
      { message: submitted },
      {
        onSuccess: () => {
          submittingRef.current = false;
          // Only clear and close when the draft is still what we sent. Edits
          // made while the request was pending (or after a dismiss/reopen) are
          // newer than the submitted snapshot and are preserved for a retry.
          if (getFeedbackDraft().trim() === submitted) {
            clearFeedbackDraft();
            if (mountedRef.current) onOpenChange(false);
          }
          sonnerToast.success(t("calendarStudio.feedbackSaved"), {
            description: t("calendarStudio.feedbackSavedMessage"),
          });
        },
        onError: () => {
          submittingRef.current = false;
          // Keep the dialog and draft, and offer a retry from the toast. The retry re-reads the
          // latest draft so any edits made while the request was pending are the ones resent.
          sonnerToast.error(t("calendarStudio.feedbackSendFailedTitle"), {
            description: t("calendarStudio.feedbackSendFailedMessage"),
            action: {
              label: t("calendarStudio.retry"),
              onClick: () => {
                const next = getFeedbackDraft().trim();
                if (next) send(next);
              },
            },
          });
        },
      },
    );
  }

  function submit() {
    if (!canSend || submittingRef.current) return;
    send(draft.trim());
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      onOpenChange(true);
      return;
    }
    const hadDraft =
      !submittingRef.current && getFeedbackDraft().trim().length > 0;
    onOpenChange(false);
    if (!hadDraft) return;
    sonnerToast(t("calendarStudio.feedbackDraftSavedTitle"), {
      description: t("calendarStudio.feedbackDraftSavedMessage"),
      action: {
        label: t("calendarStudio.feedbackContinueEditing"),
        onClick: () => onOpenChange(true),
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent closeLabel={t("calendarStudio.feedbackClose")}>
        <DialogHeader>
          <DialogTitle>{t("calendarStudio.feedbackTitle")}</DialogTitle>
          <DialogDescription>
            {t("calendarStudio.feedbackDescription")}
          </DialogDescription>
        </DialogHeader>
        <label className="sr-only" htmlFor="calendar-feedback-message">
          {t("calendarStudio.feedbackMessageLabel")}
        </label>
        <Textarea
          id="calendar-feedback-message"
          maxLength={CALENDAR_FEEDBACK_MESSAGE_MAX_LENGTH}
          onChange={(event) => setFeedbackDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder={t("calendarStudio.feedbackPlaceholder")}
          ref={textareaRef}
          value={draft}
        />
        <DialogFooter>
          <Button disabled={!canSend} onClick={submit} type="button">
            {t("calendarStudio.feedbackSend")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
