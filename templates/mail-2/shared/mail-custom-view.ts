import {
  customViewIdSchema,
  customViewSchema,
  customViewStatusSchema,
} from "@agent-native/toolkit/app/house/custom-views";
import { z } from "zod";

import type { InboxThreadItem } from "./inbox-threads.js";
import {
  MAIL_MATCH_MAX_EXCLUSIONS,
  mailMatchExclusionSchema,
  mailMatchThreadIdsSchema,
} from "./mail-match.js";
import { SAMPLE_MAIL_ACCOUNT } from "./sample-mail.js";

export const mailCustomViewSchema = customViewSchema.safeExtend({
  accountEmail: z.email(),
  repliedThreadIds: z.array(z.string()).max(100).optional(),
  match: z
    .object({
      threadIds: mailMatchThreadIdsSchema,
      exclusions: z
        .array(mailMatchExclusionSchema)
        .max(MAIL_MATCH_MAX_EXCLUSIONS),
    })
    .optional(),
});

export const mailCustomViewIdInputSchema = z.object({
  viewId: customViewIdSchema,
});

export const mailCustomViewStatusSchema = customViewStatusSchema;

export type MailCustomView = z.infer<typeof mailCustomViewSchema>;
export type MailCustomViewStatus = z.infer<typeof mailCustomViewStatusSchema>;

export type MailCustomViewResult =
  | { status: "ok"; view: MailCustomView; items: InboxThreadItem[] }
  | { status: Exclude<MailCustomViewStatus, "ok"> };

export function mailCustomViewPath(
  view: Pick<MailCustomView, "id" | "accountEmail">,
  threadId?: string,
) {
  const params = new URLSearchParams({
    cv: view.id,
    account: view.accountEmail,
    destination: "mail",
  });
  if (view.accountEmail === SAMPLE_MAIL_ACCOUNT) params.set("sample", "1");
  if (threadId) params.set("thread", threadId);
  return `/home?${params}`;
}
