import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  draftDeferredSchema,
  mailDraftDeferredKey,
  type MailDraftDeferred,
} from "../../shared/mail-draft-deferred.js";

const storedSchema = z
  .object({ drafts: z.record(z.string(), draftDeferredSchema) })
  .strict();

export async function readMailDraftDeferred(
  ownerEmail: string,
  accountEmail: string,
  draftId: string,
): Promise<MailDraftDeferred> {
  const stored = await getUserSetting(
    ownerEmail,
    mailDraftDeferredKey(accountEmail),
  );
  if (stored === null) return { reminder: null, sendLaterAt: null };
  const { drafts } = storedSchema.parse(stored);
  return drafts[draftId] ?? { reminder: null, sendLaterAt: null };
}

export async function saveMailDraftDeferred(
  ownerEmail: string,
  accountEmail: string,
  draftId: string,
  value: MailDraftDeferred,
): Promise<MailDraftDeferred> {
  const saved = await mutateUserSetting(
    ownerEmail,
    mailDraftDeferredKey(accountEmail),
    (current) => {
      const drafts = {
        ...(current === null ? {} : storedSchema.parse(current).drafts),
      };
      if (value.reminder === null && value.sendLaterAt === null)
        delete drafts[draftId];
      else drafts[draftId] = value;
      return { drafts };
    },
  );
  const { drafts } = storedSchema.parse(saved);
  return drafts[draftId] ?? { reminder: null, sendLaterAt: null };
}
