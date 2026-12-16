import { useEffect, useState, type FormEvent } from "react";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";
import {
  createLocalNotificationReply,
  getLocalNotificationReplyAllRecipients,
  saveLocalNotificationReply,
  undoLocalNotificationReply,
  type LocalNotificationFixture,
  type LocalNotificationReplyRecord,
} from "./local-notification-reply-state";

export type LocalNotificationQuickReplyLabels = {
  title: string;
  notification: string;
  sender: string;
  quickReplyAll: string;
  saveLocally: string;
  replySaved: string;
  undoWindow: (seconds: number) => string;
  localOnly: string;
  recipients: string;
  to: string;
  cc: string;
  body: string;
  undo: string;
};

export type LocalNotificationQuickReplyDialogProps = {
  fixture: LocalNotificationFixture;
  labels: LocalNotificationQuickReplyLabels;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function LocalNotificationQuickReplyDialog({
  fixture,
  labels,
  onOpenChange,
  open,
}: LocalNotificationQuickReplyDialogProps) {
  const [composeOpen, setComposeOpen] = useState(false);
  const [body, setBody] = useState("");
  const [localReplies, setLocalReplies] = useState<
    LocalNotificationReplyRecord[]
  >([]);
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [undoAvailable, setUndoAvailable] = useState(false);
  const replyRecipients = getLocalNotificationReplyAllRecipients(fixture);
  const activeReply = localReplies.find((reply) => reply.id === activeReplyId);

  useEffect(() => {
    if (!activeReply || !undoAvailable) return;

    const remainingMs = Math.max(0, activeReply.undoExpiresAt - Date.now());
    const timeout = window.setTimeout(
      () => setUndoAvailable(false),
      remainingMs,
    );
    return () => window.clearTimeout(timeout);
  }, [activeReply, undoAvailable]);

  useEffect(() => {
    setComposeOpen(false);
    setBody("");
  }, [open]);

  useEffect(() => {
    setLocalReplies([]);
    setActiveReplyId(null);
    setUndoAvailable(false);
  }, [fixture.platform]);

  const saveReplyLocally = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const now = Date.now();
    const reply = createLocalNotificationReply(
      fixture,
      body,
      `sample-notification-reply-${now}`,
      now,
    );
    if (!reply) return;

    setLocalReplies((current) => saveLocalNotificationReply(current, reply));
    setActiveReplyId(reply.id);
    setUndoAvailable(true);
    setComposeOpen(false);
    setBody("");
  };

  const undoReply = () => {
    if (!activeReply || !undoAvailable) return;
    setLocalReplies((current) =>
      undoLocalNotificationReply(current, activeReply.id, Date.now()),
    );
    setActiveReplyId(null);
    setUndoAvailable(false);
  };

  const undoSurface = fixture.platform === "ios" ? "toast" : "notification";
  const replyStatus = activeReply ? (
    <div
      className="rounded-md border bg-muted/40 p-3 text-sm"
      data-testid="local-quick-reply-toast"
      data-undo-surface={undoSurface}
      role="status"
    >
      <p className="font-medium">{labels.replySaved}</p>
      {undoAvailable ? (
        <p className="mt-1 text-muted-foreground">
          {labels.undoWindow(fixture.undoMs / 1000)}
        </p>
      ) : null}
      <div
        className="mt-3 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[auto_1fr]"
        data-testid="local-quick-reply-recipients"
      >
        <span className="font-medium">{labels.to}</span>
        <span>{activeReply.to.join(", ")}</span>
        <span className="font-medium">{labels.cc}</span>
        <span>{activeReply.cc.join(", ")}</span>
      </div>
      {activeReply ? (
        <pre
          className="mt-3 whitespace-pre-wrap font-sans"
          data-testid="local-quick-reply-body"
        >
          {activeReply.body}
        </pre>
      ) : null}
      {undoAvailable ? (
        <Button
          className="mt-3 h-8 px-2"
          data-testid="local-quick-reply-undo"
          onClick={undoReply}
          type="button"
          variant="secondary"
        >
          {labels.undo}
        </Button>
      ) : null}
    </div>
  ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-xl"
        data-testid="local-notification-quick-reply"
      >
        <DialogTitle>{labels.title}</DialogTitle>
        <section
          className="grid gap-3 rounded-md border p-4"
          data-testid="local-notification-card"
        >
          <div className="text-xs text-muted-foreground">
            {labels.notification}
          </div>
          <div>
            <p className="font-medium">{labels.sender}</p>
            <p className="text-sm text-muted-foreground">{fixture.subject}</p>
            <p className="mt-2 text-sm">{fixture.preview}</p>
          </div>
          {fixture.platform === "android" ? replyStatus : null}
          {!activeReply && !composeOpen ? (
            <Button
              data-testid="local-notification-quick-reply-all"
              onClick={() => setComposeOpen(true)}
              type="button"
              variant="secondary"
            >
              {labels.quickReplyAll}
            </Button>
          ) : null}
        </section>
        {composeOpen ? (
          <form className="grid gap-3" onSubmit={saveReplyLocally}>
            <p className="text-sm font-medium">{labels.recipients}</p>
            <div
              className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[auto_1fr]"
              data-testid="local-quick-reply-recipients"
            >
              <span className="font-medium">{labels.to}</span>
              <span>{replyRecipients.to.join(", ")}</span>
              <span className="font-medium">{labels.cc}</span>
              <span>{replyRecipients.cc.join(", ")}</span>
            </div>
            <label className="sr-only" htmlFor="local-notification-reply-body">
              {labels.body}
            </label>
            <Textarea
              autoFocus
              id="local-notification-reply-body"
              value={body}
              onChange={(event) => setBody(event.currentTarget.value)}
              placeholder={labels.body}
              data-testid="local-notification-reply-body-input"
            />
            <p className="text-xs text-muted-foreground" role="note">
              {labels.localOnly}
            </p>
            <Button
              data-testid="local-notification-save-reply"
              disabled={!body.trim()}
              type="submit"
            >
              {labels.saveLocally}
            </Button>
          </form>
        ) : null}
        {fixture.platform === "ios" ? replyStatus : null}
      </DialogContent>
    </Dialog>
  );
}
