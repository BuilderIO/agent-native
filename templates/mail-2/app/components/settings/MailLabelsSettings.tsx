import { useT } from "@agent-native/core/client/i18n";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useId, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router";

import type { MailConnectionState } from "../../../shared/mail-connection-state.js";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { MailLabelDeleteDialog } from "../mail/MailLabelDeleteDialog";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";

type Mailbox = MailConnectionState["accounts"][number];
type Label = { id: string; name: string; type?: string };
type LabelList = { labels: Label[]; stale?: { code: string } };

export const MAIL_LABEL_SETTINGS_PAGE = "mail-settings-labels";

export function MailLabelsSettings() {
  const { session } = useSession();
  if (!session?.email) return null;
  return (
    <MailboxLabelsSettings key={session.email} viewerEmail={session.email} />
  );
}

function MailboxLabelsSettings({ viewerEmail }: { viewerEmail: string }) {
  const t = useT();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state } = useLocation();
  const preferred: unknown = state?.labelSettingsMailbox;
  const [selectedEmail, setSelectedEmail] = useState(
    typeof preferred === "string" ? preferred : "",
  );
  const accounts = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    { queryKeyScope: [viewerEmail] },
  );
  const connected = (accounts.data?.accounts ?? []).filter(
    (account) => account.status === "connected",
  );
  const selected =
    connected.find((account) => account.accountEmail === selectedEmail) ??
    (connected.length === 1 ? connected[0] : undefined);
  const create = searchParams.get("new-label") === "1";
  function setCreate(open: boolean) {
    const next = new URLSearchParams(searchParams);
    if (open) next.set("new-label", "1");
    else next.delete("new-label");
    setSearchParams(next, { replace: true });
  }

  return (
    <section className="grid w-full max-w-2xl gap-4" data-mail-label-settings>
      {accounts.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <span>{t("mail.workspace.gmailConnectionCheckFailed")}</span>
          <Button variant="outline" onClick={() => void accounts.refetch()}>
            {t("mail.inbox.tryAgain")}
          </Button>
        </div>
      ) : accounts.isPending ? (
        <p role="status">{t("mail.workspace.checkingGmailConnection")}</p>
      ) : connected.length === 0 ? (
        <p>{t("mail.onboarding.labelsNoAccount")}</p>
      ) : (
        <>
          {connected.length > 1 ? (
            <label className="grid max-w-md gap-2 text-sm font-medium">
              {t("mail.inbox.account")}
              <select
                className="min-w-0 rounded-md border bg-background px-3 py-2"
                value={selected?.accountEmail ?? ""}
                onChange={(event) => setSelectedEmail(event.target.value)}
              >
                <option value="" disabled>
                  {t("mail.inbox.chooseGmailAccount")}
                </option>
                {connected.map((account) => (
                  <option
                    key={account.accountEmail}
                    value={account.accountEmail}
                  >
                    {account.accountEmail}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {selected ? (
            <MailboxLabelList
              key={JSON.stringify([
                selected.accountEmail,
                selected.connectionId,
              ])}
              mailbox={selected}
              viewerEmail={viewerEmail}
              create={create}
              setCreate={setCreate}
            />
          ) : null}
        </>
      )}
    </section>
  );
}

function MailboxLabelList({
  mailbox,
  viewerEmail,
  create,
  setCreate,
}: {
  mailbox: Mailbox;
  viewerEmail: string;
  create: boolean;
  setCreate: (open: boolean) => void;
}) {
  const t = useT();
  const [labelToDelete, setLabelToDelete] = useState<Label | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const labels = useActionQuery<LabelList>(
    "list-gmail-labels",
    { accountEmail: mailbox.accountEmail },
    { queryKeyScope: [viewerEmail, mailbox.connectionId ?? null] },
  );
  const stale = Boolean(labels.data?.stale);
  const userLabels = (labels.data?.labels ?? [])
    .filter((label) => label.type === "user")
    .sort((left, right) => left.name.localeCompare(right.name));
  const refresh = () => void labels.refetch();

  return (
    <>
      {mailbox.canWrite ? (
        <Button className="w-fit" onClick={() => setCreate(true)}>
          <IconPlus size={16} aria-hidden="true" />
          {t("mail.thread.createLabelTitle")}
        </Button>
      ) : null}
      {deleteError ? <p role="alert">{deleteError}</p> : null}
      {labels.isError || stale ? (
        <div
          role={stale ? "status" : "alert"}
          className="flex flex-wrap items-center gap-2"
        >
          <span>
            {t(
              stale
                ? "mail.onboarding.mailboxLabelsPaused"
                : "mail.onboarding.labelsLoadFailed",
            )}
          </span>
          <Button variant="outline" onClick={refresh}>
            {t("mail.inbox.tryAgain")}
          </Button>
        </div>
      ) : null}
      {labels.isPending ? (
        <p role="status">{t("mail.thread.loadingLabels")}</p>
      ) : userLabels.length ? (
        <ul className="divide-y rounded-lg border">
          {userLabels.map((label) => (
            <li
              key={label.id}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span className="min-w-0 break-words text-sm">{label.name}</span>
              {mailbox.canWrite && !stale && !labels.isError ? (
                <Button
                  aria-label={t("mail.thread.deleteLabelAria", {
                    name: label.name,
                  })}
                  onClick={() => {
                    setDeleteError("");
                    setLabelToDelete(label);
                  }}
                  size="icon"
                  variant="ghost"
                >
                  <IconTrash size={16} aria-hidden="true" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : !labels.isError && !stale ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {t("mail.thread.noLabelsAvailable")}
        </p>
      ) : null}
      {create && mailbox.canWrite ? (
        <CreateMailboxLabelDialog
          accountEmail={mailbox.accountEmail}
          onClose={() => setCreate(false)}
          onCreated={refresh}
        />
      ) : null}
      {labelToDelete && mailbox.canWrite ? (
        <MailLabelDeleteDialog
          accountEmail={mailbox.accountEmail}
          label={labelToDelete}
          onClose={() => setLabelToDelete(null)}
          onDeleted={refresh}
          onError={setDeleteError}
        />
      ) : null}
    </>
  );
}

function CreateMailboxLabelDialog({
  accountEmail,
  onClose,
  onCreated,
}: {
  accountEmail: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const t = useT();
  const id = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const create = useActionMutation("create-gmail-label", {
    errorNotification: "caller",
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || create.isPending) return;
    setError("");
    create.mutate(
      { accountEmail, name: name.trim() },
      {
        onSuccess: () => {
          onCreated();
          onClose();
        },
        onError: (cause) =>
          setError(
            actionErrorMessage(cause) ?? t("mail.thread.createLabelFailed"),
          ),
      },
    );
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !create.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("mail.thread.createLabelTitle")}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <label className="grid gap-2 text-sm font-medium" htmlFor={id}>
            {t("mail.labelSettings.name", { defaultValue: "Label name" })}
            <Input
              id={id}
              required
              maxLength={225}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {error ? <p role="alert">{error}</p> : null}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              onClick={onClose}
              disabled={create.isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim() || create.isPending}>
              {t("mail.thread.createLabelConfirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
