export type CalendarMenuAttachment = { label: string; url: string };

/**
 * The attachments the event context menu should offer.
 *
 * The menu takes an `attachments` prop, but the product grids pass the EVENT and never that prop - the server
 * already maps a provider's saved web attachments onto `event.attachments`, so the menu's Open attachment item
 * could never render (CEN-calendar-2-042). An explicit list still wins; the event's own attachments are the
 * fallback, and anything without both a title-ish label and a url is dropped rather than guessed.
 */
export function applyEventAttachmentsFallback(
  explicit: readonly CalendarMenuAttachment[],
  saved: readonly { title?: unknown; url?: unknown }[],
): CalendarMenuAttachment[] {
  if (explicit.length > 0) return [...explicit];
  return saved
    .map((attachment) => ({
      label: typeof attachment.title === "string" ? attachment.title : "",
      url: typeof attachment.url === "string" ? attachment.url : "",
    }))
    .filter(
      (attachment) => attachment.label.length > 0 && attachment.url.length > 0,
    );
}
