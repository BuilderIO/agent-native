import {
  actionErrorMessage,
  callAction,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import type { ContentWebhookEventType } from "@shared/content-webhooks";
import { IconCopy, IconTrash } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

import { sourceRelativeTime } from "./source-status-text";

type Translate = ReturnType<typeof useT>;

const PANEL_EVENT_ORDER: readonly ContentWebhookEventType[] = [
  "row.created",
  "source.synced",
  "property.changed",
  "comment.created",
  "comment.resolved",
];

export function webhookEventLabel(
  t: Translate,
  event: ContentWebhookEventType,
) {
  switch (event) {
    case "row.created":
      return t("databaseWebhooks.eventRowCreated");
    case "source.synced":
      return t("databaseWebhooks.eventSourceSynced");
    case "property.changed":
      return t("databaseWebhooks.eventPropertyChanged");
    case "comment.created":
      return t("databaseWebhooks.eventCommentCreated");
    case "comment.resolved":
      return t("databaseWebhooks.eventCommentResolved");
  }
}

export interface DatabaseWebhookDelivery {
  id: string;
  type: string;
  status: string;
  attempts: number;
  lastStatusCode: number | null;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export interface DatabaseWebhook {
  id: string;
  url: string;
  events: ContentWebhookEventType[];
  description: string | null;
  createdBy: string;
  createdAt: string;
  recentDeliveries: DatabaseWebhookDelivery[];
}

const LIST_ACTION = "list-content-webhooks";

async function copySecret(secret: string, t: Translate) {
  try {
    await navigator.clipboard.writeText(secret);
    toast.success(t("databaseWebhooks.copied"));
  } catch {
    toast.error(t("databaseWebhooks.copyFailed"));
  }
}

function addFailedReason(error: unknown, t: Translate) {
  switch ((error as { errorCode?: unknown } | null)?.errorCode) {
    case "WEBHOOK_URL_NOT_ALLOWED":
      return t("databaseWebhooks.urlNotAllowed");
    case "WEBHOOK_LIMIT":
      return t("databaseWebhooks.limitReached");
    default:
      return actionErrorMessage(error);
  }
}

function showSecretToast(secret: string, t: Translate) {
  toast(t("databaseWebhooks.copyNow"), {
    description: secret,
    duration: Number.POSITIVE_INFINITY,
    action: {
      label: t("databaseWebhooks.copySecret"),
      onClick: () => void copySecret(secret, t),
    },
  });
}

export function DatabaseWebhooksPanel({
  databaseId,
  canManage,
}: {
  databaseId: string;
  canManage: boolean;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const list = useActionQuery<{ webhooks: DatabaseWebhook[] }>(
    LIST_ACTION,
    { databaseId },
    { enabled: canManage },
  );
  const [adding, setAdding] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const mounted = useRef(true);
  const unacknowledgedSecret = useRef<string | null>(null);
  const translate = useRef(t);
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const addButton = useRef<HTMLButtonElement | null>(null);
  const focusAddWhenShown = useRef(false);
  const confirmId = useId();
  useEffect(() => {
    translate.current = t;
  }, [t]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const pending = unacknowledgedSecret.current;
      unacknowledgedSecret.current = null;
      if (pending) showSecretToast(pending, translate.current);
    };
  }, []);

  if (!canManage) {
    return (
      <p className="px-1 text-sm text-muted-foreground">
        {t("databaseWebhooks.adminsOnly")}
      </p>
    );
  }

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["action", LIST_ACTION] });
  const webhooks = list.data?.webhooks ?? [];

  const cancelRemove = (webhookId: string) => {
    setConfirmingDelete(null);
    removeButtons.current.get(webhookId)?.focus();
  };

  const remove = async (webhook: DatabaseWebhook) => {
    setDeleting(webhook.id);
    try {
      await callAction("delete-content-webhook", { id: webhook.id });
      const index = webhooks.findIndex(
        (candidate) => candidate.id === webhook.id,
      );
      const others = webhooks.filter(
        (candidate) => candidate.id !== webhook.id,
      );
      const neighbor = others.find(
        (_, position) => position === Math.min(index, others.length - 1),
      );
      const nextFocus =
        (neighbor ? removeButtons.current.get(neighbor.id) : undefined) ??
        addButton.current;
      nextFocus?.focus();
      setConfirmingDelete(null);
      toast.success(t("databaseWebhooks.removed"));
      await refresh();
    } catch (error) {
      toast.error(t("databaseWebhooks.removeFailed"), {
        description: actionErrorMessage(error),
      });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="grid gap-3" data-database-webhooks>
      <p className="px-1 text-xs text-muted-foreground">
        {t("databaseWebhooks.intro")}
      </p>
      {secret ? (
        <WebhookSecretNotice
          secret={secret}
          onDone={() => {
            unacknowledgedSecret.current = null;
            addButton.current?.focus();
            setSecret(null);
          }}
        />
      ) : null}
      {list.isPending ? (
        <div className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          {t("databaseWebhooks.loading")}
        </div>
      ) : list.isError ? (
        <p className="px-1 text-sm text-destructive">
          {t("databaseWebhooks.loadFailed")} {actionErrorMessage(list.error)}
        </p>
      ) : webhooks.length === 0 && !adding ? (
        <p className="px-1 text-sm text-muted-foreground">
          {t("databaseWebhooks.empty")}
        </p>
      ) : (
        <ul className="grid gap-2">
          {webhooks.map((webhook) => (
            <li
              key={webhook.id}
              data-database-webhook={webhook.id}
              className="grid gap-1.5 rounded-md border border-border p-2"
            >
              <div className="flex min-w-0 items-start gap-2">
                <span
                  className="min-w-0 flex-1 break-all font-mono text-xs"
                  title={webhook.url}
                >
                  {webhook.url}
                </span>
                <button
                  ref={(element) => {
                    if (element) removeButtons.current.set(webhook.id, element);
                    else removeButtons.current.delete(webhook.id);
                  }}
                  type="button"
                  aria-label={t("databaseWebhooks.removeWebhook", {
                    url: webhook.url,
                  })}
                  aria-expanded={confirmingDelete === webhook.id}
                  className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setConfirmingDelete(webhook.id)}
                >
                  <IconTrash className="size-3.5" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {webhook.events
                  .map((event) => webhookEventLabel(t, event))
                  .join(" · ")}
              </p>
              <WebhookDeliveries deliveries={webhook.recentDeliveries} />
              {confirmingDelete === webhook.id ? (
                <div
                  role="group"
                  aria-labelledby={`${confirmId}-${webhook.id}`}
                  className="flex flex-wrap items-center gap-2 rounded bg-muted/60 p-1.5 text-xs"
                >
                  <span
                    id={`${confirmId}-${webhook.id}`}
                    className="min-w-0 basis-full"
                  >
                    {t("databaseWebhooks.confirmRemove")}
                  </span>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7"
                    disabled={deleting === webhook.id}
                    onClick={() => void remove(webhook)}
                  >
                    {t("databaseWebhooks.remove")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7"
                    autoFocus
                    disabled={deleting === webhook.id}
                    onClick={() => cancelRemove(webhook.id)}
                  >
                    {t("databaseWebhooks.cancel")}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <AddWebhookForm
          databaseId={databaseId}
          onCancel={() => {
            focusAddWhenShown.current = true;
            setAdding(false);
          }}
          onCreated={async (newSecret) => {
            if (mounted.current) {
              const shown = unacknowledgedSecret.current;
              if (shown) showSecretToast(shown, t);
              unacknowledgedSecret.current = newSecret;
              setAdding(false);
              setSecret(newSecret);
            } else {
              showSecretToast(newSecret, t);
            }
            await refresh();
          }}
        />
      ) : (
        <Button
          ref={(element) => {
            addButton.current = element;
            if (element && focusAddWhenShown.current) {
              focusAddWhenShown.current = false;
              element.focus();
            }
          }}
          size="sm"
          variant="outline"
          className="justify-self-start"
          onClick={() => setAdding(true)}
        >
          {t("databaseWebhooks.add")}
        </Button>
      )}
    </div>
  );
}

function WebhookDeliveries({
  deliveries,
}: {
  deliveries: DatabaseWebhookDelivery[];
}) {
  const t = useT();
  if (deliveries.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {t("databaseWebhooks.noDeliveries")}
      </p>
    );
  }
  return (
    <ul
      className="grid gap-0.5"
      aria-label={t("databaseWebhooks.recentDeliveries")}
    >
      {deliveries.map((delivery) => (
        <li
          key={delivery.id}
          className="flex min-w-0 items-baseline gap-2 text-xs"
        >
          <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">
            {delivery.type}
          </span>
          <span
            className={
              delivery.status === "failed"
                ? "shrink-0 text-destructive"
                : "shrink-0 text-muted-foreground"
            }
            title={delivery.lastError ?? undefined}
          >
            {deliveryStatusText(delivery, t)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function deliveryStatusText(
  delivery: DatabaseWebhookDelivery,
  t: Translate,
) {
  const code = delivery.lastStatusCode;
  if (delivery.status === "delivered") {
    return t("databaseWebhooks.sent", {
      time: sourceRelativeTime(delivery.deliveredAt ?? delivery.createdAt),
    });
  }
  if (delivery.status === "failed") {
    return code === null
      ? t("databaseWebhooks.failed")
      : t("databaseWebhooks.failedWithCode", { code });
  }
  if (delivery.attempts > 0) {
    return code === null
      ? t("databaseWebhooks.retrying")
      : t("databaseWebhooks.retryingWithCode", { code });
  }
  return t("databaseWebhooks.waiting");
}

function AddWebhookForm({
  databaseId,
  onCancel,
  onCreated,
}: {
  databaseId: string;
  onCancel: () => void;
  onCreated: (secret: string) => Promise<void>;
}) {
  const t = useT();
  const urlId = useId();
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<ContentWebhookEventType[]>([
    "row.created",
  ]);
  const [saving, setSaving] = useState(false);
  const urlInput = useRef<HTMLInputElement>(null);
  const [failedSaves, setFailedSaves] = useState(0);
  useEffect(() => {
    if (failedSaves > 0) urlInput.current?.focus();
  }, [failedSaves]);
  const toggle = (event: ContentWebhookEventType, checked: boolean) =>
    setEvents((current) =>
      checked
        ? PANEL_EVENT_ORDER.filter(
            (candidate) => candidate === event || current.includes(candidate),
          )
        : current.filter((candidate) => candidate !== event),
    );
  const canSave = url.trim().startsWith("https://") && events.length > 0;

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const created = await callAction<{ secret: string }>(
        "create-content-webhook",
        { databaseId, url: url.trim(), events },
      );
      await onCreated(created.secret);
    } catch (error) {
      toast.error(t("databaseWebhooks.addFailed"), {
        description: addFailedReason(error, t),
      });
      setFailedSaves((count) => count + 1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="grid gap-3 rounded-md border border-border p-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor={urlId}>{t("databaseWebhooks.url")}</Label>
        <Input
          ref={urlInput}
          id={urlId}
          type="url"
          inputMode="url"
          placeholder="https://example.com/hooks/content"
          value={url}
          autoFocus
          disabled={saving}
          onChange={(event) => setUrl(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {t("databaseWebhooks.urlHint")}
        </p>
      </div>
      <fieldset className="grid gap-1.5" disabled={saving}>
        <legend className="mb-1 text-sm font-medium">
          {t("databaseWebhooks.eventsLegend")}
        </legend>
        {PANEL_EVENT_ORDER.map((event) => (
          <WebhookEventCheckbox
            key={event}
            label={webhookEventLabel(t, event)}
            checked={events.includes(event)}
            onCheckedChange={(checked) => toggle(event, checked)}
          />
        ))}
      </fieldset>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={!canSave || saving}>
          {saving ? <Spinner className="size-3.5" /> : null}
          {t("databaseWebhooks.add")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={saving}
          onClick={onCancel}
        >
          {t("databaseWebhooks.cancel")}
        </Button>
      </div>
    </form>
  );
}

function WebhookEventCheckbox({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
    </div>
  );
}

function WebhookSecretNotice({
  secret,
  onDone,
}: {
  secret: string;
  onDone: () => void;
}) {
  const t = useT();
  return (
    <div
      role="status"
      className="grid gap-2 rounded-md border border-border bg-muted/50 p-2"
      data-webhook-secret
    >
      <p className="text-xs">
        {t("databaseWebhooks.copyNow")} {t("databaseWebhooks.secretUse")}
      </p>
      <div className="flex min-w-0 items-center gap-1">
        <code className="min-w-0 flex-1 select-all break-all rounded bg-background px-1.5 py-1 font-mono text-xs">
          {secret}
        </code>
        <button
          type="button"
          aria-label={t("databaseWebhooks.copySecret")}
          autoFocus
          className="flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => void copySecret(secret, t)}
        >
          <IconCopy className="size-4" />
        </button>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="justify-self-start"
        onClick={onDone}
      >
        {t("databaseWebhooks.done")}
      </Button>
    </div>
  );
}
