import { z } from "zod";

import { requestGmailJson, type GmailConnection } from "./gmail-connection.js";

const WatchResponseSchema = z
  .object({
    historyId: z.string().min(1),
    expiration: z.string().min(1),
  })
  .passthrough();

/**
 * The Pub/Sub topic configured for Gmail push. Set `GMAIL_WATCH_TOPIC` to
 * `projects/<project>/topics/<topic>` to enable push; without it the app
 * stays on polling and never calls `users.watch`.
 */
export function getWatchTopic(): string | null {
  // guard:allow-env-credential — deployment-level Pub/Sub topic config, shared by all users, not a user credential
  const topic = process.env.GMAIL_WATCH_TOPIC?.trim();
  return topic || null;
}

export type GmailWatch = z.infer<typeof WatchResponseSchema>;

/**
 * Start or renew the Gmail push watch for an account's INBOX. Gmail replaces
 * the previous watch when one is already active, so renewal is the same call.
 * Returns null when push is not configured for this environment.
 */
export async function startGmailWatch(
  connection: GmailConnection,
): Promise<GmailWatch | null> {
  const topicName = getWatchTopic();
  if (!topicName) return null;
  const json = await requestGmailJson(
    connection,
    "/users/me/watch",
    {},
    8 * 1024,
    {
      method: "POST",
      body: {
        topicName,
        labelIds: ["INBOX"],
        labelFilterBehavior: "include",
      },
    },
  );
  const parsed = WatchResponseSchema.safeParse(json);
  if (!parsed.success) return null;
  return parsed.data;
}

/** Stop the Gmail push watch for an account. */
export async function stopGmailWatch(
  connection: GmailConnection,
): Promise<void> {
  if (!getWatchTopic()) return;
  await requestGmailJson(connection, "/users/me/stop", {}, 4 * 1024, {
    method: "POST",
  });
}
