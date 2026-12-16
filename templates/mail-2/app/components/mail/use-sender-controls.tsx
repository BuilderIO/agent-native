import { useT } from "@agent-native/core/client/i18n";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import {
  actionErrorMessage,
  useActionMutation,
} from "../../lib/mail-action-hooks";
import {
  readMailSettings,
  saveMailSetting,
} from "../settings/mail-settings-store";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { AutoDismissMailNotification } from "./AutoDismissMailNotification";
import { MailNotification } from "./MailNotification";

type Pending =
  | {
      kind: "unsubscribe" | "unsubscribe-mark-done" | "unsubscribe-trash";
      sender: string;
      listUnsubscribe: string;
      listUnsubscribePost: boolean;
    }
  | { kind: "sender" | "domain"; value: string };

type UnsubscribeResult = {
  method: "one-click" | "mailto" | "link";
  url?: string;
};

/**
 * Unsubscribe and block commands for the palette. Each one confirms first,
 * then runs the matching action and reports the outcome in a notice. The hook
 * lives in the workspace because the palette unmounts as soon as a row runs.
 */
export function useSenderControls(
  accountEmail: string | null | undefined,
  onUnsubscribeBulk?: (
    kind: "mark-done" | "trash",
    sender: string,
    automatic: boolean,
  ) => boolean,
) {
  const t = useT();
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState<{
    message: string;
    failed: boolean;
  } | null>(null);
  const unsubscribeMutation = useActionMutation("unsubscribe-gmail-sender");
  const blockMutation = useActionMutation("block-gmail-sender");
  useEffect(() => setPending(null), [accountEmail]);

  const unsubscribe = useCallback(
    (input: {
      sender: string;
      listUnsubscribe: string;
      listUnsubscribePost: boolean;
    }) => setPending({ kind: "unsubscribe", ...input }),
    [],
  );
  const unsubscribeBulk = useCallback(
    (input: {
      kind: "mark-done" | "trash";
      sender: string;
      listUnsubscribe: string;
      listUnsubscribePost: boolean;
    }) => {
      const { kind, ...rest } = input;
      setPending({
        kind: kind === "trash" ? "unsubscribe-trash" : "unsubscribe-mark-done",
        ...rest,
      });
    },
    [],
  );
  const blockSender = useCallback(
    (email: string) => setPending({ kind: "sender", value: email }),
    [],
  );
  const blockDomain = useCallback(
    (domain: string) => setPending({ kind: "domain", value: domain }),
    [],
  );

  const confirm = () => {
    const current = pending;
    setPending(null);
    if (!current) return;
    if (!accountEmail) {
      setNotice({
        message: t("mail.workspace.accountUnresolved"),
        failed: true,
      });
      return;
    }
    if ("sender" in current) {
      const bulkKind =
        current.kind === "unsubscribe-mark-done"
          ? "mark-done"
          : current.kind === "unsubscribe-trash"
            ? "trash"
            : null;
      unsubscribeMutation.mutate(
        {
          accountEmail,
          listUnsubscribe: current.listUnsubscribe,
          listUnsubscribePost: current.listUnsubscribePost,
        },
        {
          onSuccess: (data: unknown) => {
            const result = data as UnsubscribeResult;
            if (result.method === "link" && result.url)
              window.open(result.url, "_blank", "noopener,noreferrer");
            if (
              bulkKind &&
              onUnsubscribeBulk?.(
                bulkKind,
                current.sender,
                result.method !== "link",
              )
            )
              return;
            setNotice({
              message: t("mail.thread.unsubscribed"),
              failed: false,
            });
          },
          onError: (error: unknown) =>
            setNotice({
              message:
                actionErrorMessage(error) ?? t("mail.thread.unsubscribeFailed"),
              failed: true,
            }),
        },
      );
      return;
    }
    blockMutation.mutate(
      { accountEmail, kind: current.kind, value: current.value },
      {
        onSuccess: () => {
          const blocked = readMailSettings().blockedSenders;
          if (!blocked.includes(current.value))
            saveMailSetting("blockedSenders", [...blocked, current.value]);
          setNotice({
            message: t("mail.thread.blocked", { target: current.value }),
            failed: false,
          });
        },
        onError: (error: unknown) =>
          setNotice({
            message: actionErrorMessage(error) ?? t("mail.thread.blockFailed"),
            failed: true,
          }),
      },
    );
  };

  const target =
    pending && "sender" in pending ? pending.sender : pending?.value;
  const overlay: ReactNode = (
    <>
      {pending && target ? (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setPending(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pending.kind === "unsubscribe"
                  ? t("mail.thread.unsubscribe")
                  : pending.kind === "unsubscribe-mark-done"
                    ? t("mail.thread.unsubscribeMarkDoneTitle")
                    : pending.kind === "unsubscribe-trash"
                      ? t("mail.thread.unsubscribeTrashTitle")
                      : pending.kind === "sender"
                        ? t("mail.thread.blockSenderTitle")
                        : t("mail.thread.blockDomainTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pending.kind === "unsubscribe"
                  ? t("mail.thread.unsubscribePrompt", { sender: target })
                  : pending.kind === "unsubscribe-mark-done"
                    ? t("mail.thread.unsubscribeMarkDonePrompt", {
                        sender: target,
                      })
                    : pending.kind === "unsubscribe-trash"
                      ? t("mail.thread.unsubscribeTrashPrompt", {
                          sender: target,
                        })
                      : t("mail.thread.blockPrompt", { target })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={confirm}>
                {pending.kind === "sender" || pending.kind === "domain"
                  ? t("mail.thread.blockConfirm")
                  : t("mail.thread.unsubscribeConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
      {notice ? (
        notice.failed ? (
          <MailNotification
            message={notice.message}
            role="alert"
            onDismiss={() => setNotice(null)}
          />
        ) : (
          <AutoDismissMailNotification
            message={notice.message}
            onDismiss={() => setNotice(null)}
          />
        )
      ) : null}
    </>
  );

  return { unsubscribe, unsubscribeBulk, blockSender, blockDomain, overlay };
}
