import { agentNativePath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { Checkbox } from "@agent-native/toolkit/ui/checkbox";
import { useEffect, useId, useState } from "react";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";

const issueKeys = [
  "tooLong",
  "tooShort",
  "undesiredInformation",
  "didNotMakeSense",
  "sameAsPrompt",
  "wrongLanguage",
  "tooFormal",
  "tooInformal",
  "wrongGreeting",
  "wrongSignoff",
  "personalization",
  "other",
] as const;

type IssueKey = (typeof issueKeys)[number];

export function MailDraftFeedbackDialog({
  open,
  feedback,
  onOpenChange,
}: {
  open: boolean;
  feedback: { bodyText: string; threadId: string | null } | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const commentsId = useId();
  const [issues, setIssues] = useState<Set<IssueKey>>(() => new Set());
  const [comments, setComments] = useState("");
  const [shareContents, setShareContents] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIssues(new Set());
    setComments("");
    setShareContents(true);
    setSubmitError(false);
  }, [open]);

  const submit = async () => {
    if (!feedback || submitting) return;
    setSubmitting(true);
    setSubmitError(false);
    const value = JSON.stringify({
      uiElementVariant: "draft_card",
      reasons: issueKeys
        .filter((key) => issues.has(key))
        .map((key) => t(`mail.askAi.draftFeedback.${key}`)),
      comments: comments.trim(),
      permission: shareContents,
      ...(shareContents ? { draft: feedback.bodyText } : {}),
    });
    try {
      const response = await fetch(
        agentNativePath("/_agent-native/observability/feedback"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            feedbackType: "thumbs_down",
            value,
            ...(feedback.threadId ? { threadId: feedback.threadId } : {}),
          }),
        },
      );
      if (!response.ok) throw new Error("Draft feedback submission failed.");
      onOpenChange(false);
    } catch {
      setSubmitError(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] w-[min(560px,calc(100vw-32px))] overflow-y-auto">
        <DialogTitle>{t("mail.askAi.draftFeedback.title")}</DialogTitle>
        <form
          className="mt-5 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-foreground">
              {t("mail.askAi.draftFeedback.issuesPrompt")}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {issueKeys.map((key) => (
                <label
                  className="flex min-h-8 items-start gap-2 text-sm text-foreground"
                  key={key}
                >
                  <Checkbox
                    aria-label={t(`mail.askAi.draftFeedback.${key}`)}
                    checked={issues.has(key)}
                    disabled={submitting}
                    onCheckedChange={(checked) =>
                      setIssues((current) => {
                        const next = new Set(current);
                        if (checked === true) next.add(key);
                        else next.delete(key);
                        return next;
                      })
                    }
                  />
                  <span>{t(`mail.askAi.draftFeedback.${key}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label
              className="text-sm font-medium text-foreground"
              htmlFor={commentsId}
            >
              {t("mail.askAi.draftFeedback.comments")}
            </label>
            <Textarea
              id={commentsId}
              value={comments}
              disabled={submitting}
              maxLength={2000}
              onChange={(event) => setComments(event.target.value)}
              placeholder={t("mail.askAi.draftFeedback.commentsPlaceholder")}
              rows={3}
            />
          </div>

          <label className="flex items-start gap-2 text-sm text-foreground">
            <Checkbox
              aria-label={t("mail.askAi.draftFeedback.shareContents")}
              checked={shareContents}
              disabled={submitting}
              onCheckedChange={(checked) => setShareContents(checked === true)}
            />
            <span>{t("mail.askAi.draftFeedback.shareContents")}</span>
          </label>

          {submitError ? (
            <p className="text-sm text-destructive" role="alert">
              {t("mail.askAi.draftFeedback.submitFailed")}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              {t("mail.askAi.draftFeedback.cancel")}
            </Button>
            <Button
              disabled={submitting}
              onClick={() => void submit()}
              type="button"
              variant="ghost"
            >
              {t("mail.askAi.draftFeedback.skip")}
            </Button>
            <Button disabled={submitting} type="submit">
              {t(
                submitting
                  ? "mail.askAi.draftFeedback.sending"
                  : "mail.askAi.draftFeedback.send",
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
