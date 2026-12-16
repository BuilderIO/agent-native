import {
  createCustomView,
  customViewReceipt,
  createCustomViewStore,
  customViewItemIds,
  type CustomViewInput,
} from "@agent-native/toolkit/app/house/custom-views";
import { fail } from "@agent-native/core/action";
import {
  compareAndSetAppState,
  readAppState,
} from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";

import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import {
  mailCustomViewPath,
  mailCustomViewSchema,
  type MailCustomView,
} from "../../shared/mail-custom-view.js";
import { filterDemoModeVisibleThreadIds } from "./demo-mode-filter.js";
import { resolveGmailInboxConnection } from "./gmail-inbox.js";
import { readDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";
import { buildSampleInbox, SAMPLE_OWNER_EMAIL } from "./inbox-fixtures.js";
import { readMirrorInboxItems } from "./mail-chat-list.js";
import { resolveDefaultMailAccount } from "./mail-default-account.js";
import { writeMailNavigationCommand } from "./mail-navigation-command.js";
import { mailOpenUrl } from "./mail-open-url.js";
import { overlaySampleThreadTriage } from "./sample-mail-state.js";

export const mailCustomViews = createCustomViewStore(
  "mail-2",
  { read: readAppState, compareAndSet: compareAndSetAppState },
  mailCustomViewSchema,
);

export function requireCustomViewOwner() {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) {
    fail("Sign in to use Mail Custom Views.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  return ownerEmail;
}

async function requireMailAccount(ownerEmail: string, accountEmail: string) {
  if (accountEmail === SAMPLE_OWNER_EMAIL) return;
  const connection = await resolveGmailInboxConnection({
    ownerEmail,
    accountEmail,
    activeSplitId: "inbox",
  });
  if ("result" in connection) {
    fail("This Gmail account is unavailable. Reconnect the account in Mail.", {
      errorCode: "gmail_connection_unavailable",
      statusCode: 403,
    });
  }
}

export async function readMailCustomViewItems(
  ownerEmail: string,
  accountEmail: string,
  threadIds: string[],
): Promise<Map<string, InboxThreadItem>> {
  if (accountEmail === SAMPLE_OWNER_EMAIL) {
    const ids = new Set(threadIds);
    const items = await overlaySampleThreadTriage(
      buildSampleInbox("inbox").items.filter((item) => ids.has(item.threadId)),
    );
    return new Map(items.map((item) => [item.threadId, item]));
  }
  await requireMailAccount(ownerEmail, accountEmail);
  const rows = await readMirrorInboxItems({
    ownerEmail,
    accountEmail,
    threadIds,
  });
  const missing = threadIds.filter((id) => !rows.has(id));
  if (missing.length) {
    const cached = await readDurableThreadMetadata({
      ownerEmail,
      accountEmail,
      threadIds: missing,
    });
    for (const [id, record] of cached) {
      if (!record.deleted) rows.set(id, record.thread.item);
    }
  }
  return rows;
}

export async function openMailCustomView(
  input: CustomViewInput,
  requestedAccountEmail?: string,
  match?: MailCustomView["match"],
) {
  const ownerEmail = requireCustomViewOwner();
  const view = createCustomView("mail-2", input);
  const itemIds = customViewItemIds(view);
  const accountEmail =
    requestedAccountEmail?.toLowerCase() ??
    (itemIds.length &&
    itemIds.every((id) => /^sample-(important|other)-/.test(id))
      ? SAMPLE_OWNER_EMAIL
      : (await resolveDefaultMailAccount(ownerEmail)).accountEmail);
  const found = await readMailCustomViewItems(
    ownerEmail,
    accountEmail,
    itemIds,
  );
  const visible = await filterDemoModeVisibleThreadIds({
    ownerEmail,
    accountEmail,
    threads: [...found.values()],
  });
  const saved = await mailCustomViews.create({
    ...view,
    accountEmail,
    repliedThreadIds: [],
    ...(match ? { match } : {}),
  });
  const path = mailCustomViewPath(saved);
  const openUrl = mailOpenUrl(path);
  let requested = false;
  try {
    requested = await writeMailNavigationCommand(
      {
        view: "mail",
        accountEmail,
        path,
        ...(saved.mode === "highlight" ? { pointViewId: saved.id } : {}),
        _writeId: saved.id,
      },
      true,
    );
  } catch (error) {
    console.warn("[mail] Custom View navigation failed", error);
  }

  return {
    navigated: false as const,
    ...(requested
      ? { status: "requested" as const }
      : { status: "kept" as const, reason: "no-mail-tab" as const }),
    view: "mail",
    path,
    openUrl,
    viewId: saved.id,
    accountEmail,
    items: itemIds.map((id) => ({
      id,
      url: mailOpenUrl(mailCustomViewPath(saved, id)),
    })),
    missingIds: itemIds.filter((id) => !visible.has(id)),
    receipt: customViewReceipt(saved),
    expiresAt: saved.expiresAt,
  };
}
