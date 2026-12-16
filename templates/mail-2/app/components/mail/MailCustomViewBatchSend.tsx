import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";

export function MailCustomViewBatchSend({
  accountEmail,
  drafts,
  onSent,
}: {
  accountEmail: string;
  drafts: readonly {
    draftId: string;
    threadId?: string;
    to: string;
    subject: string;
  }[];
  onSent: (threadIds: string[]) => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<typeof drafts>([]);
  const label = t("mail.customView.sendRemaining");

  async function send() {
    if (pending || selected.length < 2) return;
    setPending(true);
    try {
      const sent: string[] = [];
      let incomplete = false;
      for (const { draftId, threadId } of selected) {
        try {
          const result = await callAction<{ status: string }>(
            "send-gmail-draft",
            { draftId, accountEmail },
            { method: "POST", uiOnly: true },
          );
          if (result.status === "completed" && threadId) sent.push(threadId);
          else incomplete = true;
        } catch {
          incomplete = true;
        }
      }
      onSent(sent);
      if (incomplete) toast.error(t("mail.compose.sendNotSent"));
    } catch {
      toast.error(t("mail.compose.sendFailureGeneric"));
    } finally {
      void client.invalidateQueries({
        queryKey: ["action", "get-custom-view"],
      });
      void client.invalidateQueries({
        queryKey: ["action", "list-gmail-drafts"],
      });
      setPending(false);
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() => setSelected(drafts)}
        >
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent aria-describedby={undefined}>
        <AlertDialogTitle>
          {label} · {selected.length}
        </AlertDialogTitle>
        <ul className="max-h-56 space-y-2 overflow-auto text-sm">
          {selected.map((draft) => (
            <li key={draft.draftId}>
              <strong>{draft.subject}</strong>
              <div className="text-muted-foreground">
                {t("mail.compose.to")}: {draft.to}
              </div>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("mail.compose.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => void send()}>
            {t("mail.compose.send")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
