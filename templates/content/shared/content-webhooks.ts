export const CONTENT_WEBHOOK_EVENT_TYPES = [
  "property.changed",
  "comment.created",
  "comment.resolved",
  "row.created",
  "source.synced",
] as const;
export type ContentWebhookEventType =
  (typeof CONTENT_WEBHOOK_EVENT_TYPES)[number];

export const CONTENT_WEBHOOK_COLLECTION_EVENT_TYPES = [
  "row.created",
  "source.synced",
] as const satisfies readonly ContentWebhookEventType[];
