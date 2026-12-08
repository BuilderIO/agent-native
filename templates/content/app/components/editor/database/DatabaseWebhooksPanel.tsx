import {
  actionErrorMessage,
  callAction,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import type { ContentWebhookEventType } from "@shared/content-webhooks";
import { IconCopy, IconTrash } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

import { sourceRelativeTime } from "./source-status-text";

export const WEBHOOK_EVENT_LABELS: Record<ContentWebhookEventType, string> = {
  "row.created": "A row is added",
  "source.synced": "A source syncs changed rows",
  "property.changed": "A property changes",
  "comment.created": "A comment is added",
  "comment.resolved": "A comment is resolved",
};

const PANEL_EVENT_ORDER = Object.keys(
  WEBHOOK_EVENT_LABELS,
) as ContentWebhookEventType[];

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

export function DatabaseWebhooksPanel({
  databaseId,
  canManage,
}: {
  databaseId: string;
  canManage: boolean;
}) {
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

  if (!canManage) {
    return (
      <p className="px-1 text-sm text-muted-foreground">
        Only the collection's admins can add or remove webhooks.
      </p>
    );
  }

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["action", LIST_ACTION] });

  const remove = async (webhook: DatabaseWebhook) => {
    setDeleting(webhook.id);
    try {
      await callAction("delete-content-webhook", { id: webhook.id });
      setConfirmingDelete(null);
      toast.success("Webhook removed");
      await refresh();
    } catch (error) {
      toast.error("Couldn't remove the webhook", {
        description: actionErrorMessage(error),
      });
    } finally {
      setDeleting(null);
    }
  };

  const webhooks = list.data?.webhooks ?? [];
  return (
    <div className="grid gap-3" data-database-webhooks>
      <p className="px-1 text-xs text-muted-foreground">
        A webhook sends a signed request to a URL of yours when something
        happens in this collection.
      </p>
      {secret ? (
        <WebhookSecretNotice secret={secret} onDone={() => setSecret(null)} />
      ) : null}
      {list.isPending ? (
        <div className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          Loading webhooks
        </div>
      ) : list.isError ? (
        <p className="px-1 text-sm text-destructive">
          Couldn't load webhooks. {actionErrorMessage(list.error)}
        </p>
      ) : webhooks.length === 0 && !adding ? (
        <p className="px-1 text-sm text-muted-foreground">No webhooks yet.</p>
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
                  type="button"
                  aria-label={`Remove webhook ${webhook.url}`}
                  className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setConfirmingDelete(webhook.id)}
                >
                  <IconTrash className="size-3.5" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {webhook.events
                  .map((event) => WEBHOOK_EVENT_LABELS[event] ?? event)
                  .join(" · ")}
              </p>
              <WebhookDeliveries deliveries={webhook.recentDeliveries} />
              {confirmingDelete === webhook.id ? (
                <div className="flex items-center gap-2 rounded bg-muted/60 p-1.5 text-xs">
                  <span className="min-w-0 flex-1">
                    Remove this webhook? Events stop at once.
                  </span>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7"
                    disabled={deleting === webhook.id}
                    onClick={() => void remove(webhook)}
                  >
                    Remove
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7"
                    onClick={() => setConfirmingDelete(null)}
                  >
                    Cancel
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
          onCancel={() => setAdding(false)}
          onCreated={async (newSecret) => {
            setAdding(false);
            setSecret(newSecret);
            await refresh();
          }}
        />
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="justify-self-start"
          onClick={() => setAdding(true)}
        >
          Add webhook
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
  if (deliveries.length === 0) {
    return <p className="text-xs text-muted-foreground">No events sent yet.</p>;
  }
  return (
    <ul className="grid gap-0.5" aria-label="Recent deliveries">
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
            {deliveryStatusText(delivery)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function deliveryStatusText(delivery: DatabaseWebhookDelivery) {
  const code = delivery.lastStatusCode ? ` (${delivery.lastStatusCode})` : "";
  if (delivery.status === "delivered") {
    return `Sent ${sourceRelativeTime(delivery.deliveredAt ?? delivery.createdAt)}`;
  }
  if (delivery.status === "failed") return `Failed${code}`;
  if (delivery.attempts > 0) return `Retrying${code}`;
  return "Waiting to send";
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
  const urlId = useId();
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<ContentWebhookEventType[]>([
    "row.created",
  ]);
  const [saving, setSaving] = useState(false);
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
    if (!canSave) return;
    setSaving(true);
    try {
      const created = await callAction<{ secret: string }>(
        "create-content-webhook",
        { databaseId, url: url.trim(), events },
      );
      await onCreated(created.secret);
    } catch (error) {
      toast.error("Couldn't add the webhook", {
        description: actionErrorMessage(error),
      });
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
        <Label htmlFor={urlId}>URL</Label>
        <Input
          id={urlId}
          type="url"
          inputMode="url"
          placeholder="https://example.com/hooks/content"
          value={url}
          autoFocus
          onChange={(event) => setUrl(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">A public HTTPS address.</p>
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-sm font-medium">Send an event when</legend>
        {PANEL_EVENT_ORDER.map((event) => (
          <WebhookEventCheckbox
            key={event}
            event={event}
            checked={events.includes(event)}
            onCheckedChange={(checked) => toggle(event, checked)}
          />
        ))}
      </fieldset>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={!canSave || saving}>
          {saving ? <Spinner className="size-3.5" /> : null}
          Add webhook
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function WebhookEventCheckbox({
  event,
  checked,
  onCheckedChange,
}: {
  event: ContentWebhookEventType;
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
        {WEBHOOK_EVENT_LABELS[event]}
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
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      toast.success("Signing secret copied");
    } catch {
      toast.error("Couldn't copy. Select the secret and copy it by hand.");
    }
  };
  return (
    <div
      role="status"
      className="grid gap-2 rounded-md border border-border bg-muted/50 p-2"
      data-webhook-secret
    >
      <p className="text-xs">
        Webhook added. Copy its signing secret now: it won't be shown again.
        Your receiver uses it to check each request came from Content.
      </p>
      <div className="flex min-w-0 items-center gap-1">
        <code className="min-w-0 flex-1 select-all break-all rounded bg-background px-1.5 py-1 font-mono text-xs">
          {secret}
        </code>
        <button
          type="button"
          aria-label="Copy signing secret"
          className="flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => void copy()}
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
        Done
      </Button>
    </div>
  );
}
