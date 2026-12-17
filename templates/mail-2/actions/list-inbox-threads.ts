import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { runAsGmailOpen } from "../server/lib/gmail-call-source.js";
import { requireMail2GmailReadConnection } from "../server/lib/gmail-connection.js";
import {
  GmailReadError,
  listCachedGmailSearch,
  listGmailInbox,
  listSyncedGmailInbox,
  resolveGmailInboxConnection,
} from "../server/lib/gmail-inbox.js";
import { getScheduledGmailReminders } from "../server/lib/gmail-outbox.js";
import {
  getGmailSyncMetadata,
  readMailMirrorReconciled,
} from "../server/lib/gmail-sync.js";
import { readDurableThreadMetadata } from "../server/lib/gmail-thread-metadata-cache.js";
import { buildSampleInbox } from "../server/lib/inbox-fixtures.js";
import { readMailAutoLabelSettings } from "../server/lib/mail-auto-label-settings.js";
import { syncMailCache } from "../server/lib/mail-cache-sync.js";
import {
  MIRROR_ROUTED_LIST_ID,
  readMirrorRoutedPage,
  type MirrorCoverage,
} from "../server/lib/mail-mirror-routed-page.js";
import { isPausedPageCursor } from "../server/lib/mail-paused-cache.js";
import { readMailSplitSettings } from "../server/lib/mail-split-settings.js";
import { syncOlderMailbox } from "../server/lib/mail-sync-kick.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { overlaySampleInboxTriage } from "../server/lib/sample-mail-state.js";
import { configuredInboxSplits } from "../shared/configured-inbox-splits.js";
import {
  INBOX_SEARCH_QUERY_MAX_LENGTH,
  INBOX_SPLIT_ID_SCHEMA,
  isDefaultInboxSplitId,
} from "../shared/inbox-threads.js";
import { MailSplitQueryError } from "../shared/mail-local-model.js";
import {
  createMailSearchIndex,
  searchMailSearchIndex,
} from "../shared/mail-search-index.js";
import { sampleLabelIdsForQuery } from "../shared/sample-labels.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

const SAMPLE_FOLDER_LABELS: Readonly<Record<string, string>> = {
  "in:sent": "SENT",
  "in:spam": "SPAM",
  "in:trash": "TRASH",
  "is:starred": "STARRED",
  "is:muted": "MUTE",
  "in:scheduled": "SCHEDULED",
};

const SAMPLE_SPLIT_FILTER_TOKENS = /(?:^|\s)is:(?:unread|important)(?=\s|$)/gi;
const SAMPLE_UNREAD_FILTER_TOKEN = /(?:^|\s)is:unread(?=\s|$)/i;

/** Gmail refused or failed a typed search; the stored matches still answer. */
function isProviderUnavailableError(error: unknown): error is GmailReadError {
  return (
    error instanceof GmailReadError &&
    (error.statusCode === 429 || error.statusCode >= 500)
  );
}

function autoLabelMappings(
  labels: readonly { id?: string | undefined; providerId: string | null }[],
): { id: string; providerId: string | null }[] {
  return labels.flatMap((label) =>
    label.id ? [{ id: label.id, providerId: label.providerId }] : [],
  );
}

function needsAutoLabelMappings(
  splits: readonly { type: string; query: string; isDisabled: boolean }[],
): boolean {
  return splits.some(
    (split) =>
      (split.type === "custom" || split.type === "reminders") &&
      !split.isDisabled &&
      /(?:^|[^a-z0-9_])(?:splitlabel|autolabel):/i.test(split.query),
  );
}

// The mailbox store grows through the per-mailbox sync worker, never a request
// path: coverage reports whether the store is the whole mailbox and never
// extends it here.
async function mirrorCoverage(
  ownerEmail: string,
  accountEmail: string,
  sync: Awaited<ReturnType<typeof getGmailSyncMetadata>> | undefined,
): Promise<MirrorCoverage> {
  const metadata =
    sync ?? (await getGmailSyncMetadata({ ownerEmail, accountEmail }));
  return {
    incomplete: metadata.coverage !== "complete" || metadata.hasMore === true,
    extend: null,
    // The end of an incomplete store is a sync still in progress, not a pause.
    holdCode: metadata.errorCode ?? "gmail_sync_pending",
  };
}

async function autoLabelsFor(
  ownerEmail: string,
  accountEmail: string,
  settings: {
    splits: readonly { type: string; query: string; isDisabled: boolean }[];
  },
): Promise<{ autoLabels?: { id: string; providerId: string | null }[] }> {
  if (!needsAutoLabelMappings(settings.splits)) return {};
  return {
    autoLabels: autoLabelMappings(
      (await readMailAutoLabelSettings(ownerEmail, accountEmail)).labels,
    ),
  };
}

async function withConfiguredSplits(
  result: Awaited<ReturnType<typeof listGmailInbox>>,
  ownerEmail: string,
) {
  if (result.connection.status !== "connected") return result;
  const settings = await readMailSplitSettings(
    ownerEmail,
    result.connection.accountEmail,
  );
  return { ...result, splits: configuredInboxSplits(settings, result.splits) };
}

async function addScheduledReminders(
  result: Awaited<ReturnType<typeof listGmailInbox>>,
  ownerEmail: string,
) {
  if (result.connection.status !== "connected" || result.items.length === 0) {
    return result;
  }
  await ensureMail2Database();
  const replyRules = new Map<string, "if-no-reply" | "regardless">();
  const reminders = await getScheduledGmailReminders({
    ownerEmail,
    accountEmail: result.connection.accountEmail,
    threadIds: result.items.map((item) => item.threadId),
    replyRules,
  });
  if (reminders.size === 0) return result;
  return {
    ...result,
    items: result.items.map((item) => {
      const scheduledAt = reminders.get(item.threadId);
      const replyRule = replyRules.get(item.threadId);
      return scheduledAt
        ? {
            ...item,
            reminder: {
              kind: "scheduled" as const,
              scheduledAt,
              ...(replyRule ? { replyRule } : {}),
            },
            reminderAt: scheduledAt,
          }
        : item;
    }),
  };
}

async function readMissingPreviews(
  result: Awaited<ReturnType<typeof listGmailInbox>>,
  ownerEmail: string,
): Promise<Map<string, string>> {
  const previews = new Map<string, string>();
  const rowsMissingSnippets = result.items.filter((item) => !item.snippet);
  if (
    result.connection.status !== "connected" ||
    rowsMissingSnippets.length === 0
  ) {
    return previews;
  }
  // The durable thread rows carry the snippet a sync stored, so a listed row
  // whose snippet is blank in the page answer can still be answered without a
  // provider read; only genuine misses are fetched below.
  const durablePreviews = await readDurableThreadMetadata({
    ownerEmail,
    accountEmail: result.connection.accountEmail,
    threadIds: rowsMissingSnippets.map((item) => item.threadId),
  });
  for (const item of rowsMissingSnippets) {
    const row = durablePreviews.get(item.threadId);
    const snippet =
      row && !row.deleted && row.thread ? row.thread.item.snippet : "";
    if (snippet) previews.set(item.threadId, snippet);
  }
  // Rows the store holds without a snippet stay blank: the sync worker fills
  // them, and a list never reads Gmail for a preview.
  return previews;
}

export default defineAction({
  description:
    "Read one page of Gmail inbox metadata routed by the account's split rules. Pages contain up to 30 candidates sorted by latest date and stable thread ID; pass the returned cursor to continue, including when no candidate matches the current split. Counts describe the existing cache and may differ from routed membership; sync coverage states whether that cache is complete. Optional Gmail search uses a live deep-search fallback. When no account is connected, returns a distinct disconnected state; pass sample: true for fictional mail.",
  schema: z.object({
    splitId: INBOX_SPLIT_ID_SCHEMA.default("important").describe(
      "Inbox split ID returned by the connected account. Defaults to important.",
    ),
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Authorized Gmail account to use; when omitted and several are available, the result returns selection_required with the available account emails.",
      ),
    searchQuery: z
      .string()
      .trim()
      .max(INBOX_SEARCH_QUERY_MAX_LENGTH)
      .optional()
      .describe(
        "Optional Gmail search terms or operators for the active split.",
      ),
    retrySearchMessages: z
      .array(
        z.object({
          id: z.string().min(1).max(256),
          threadId: z.string().min(1).max(256),
        }),
      )
      .min(1)
      .max(20)
      .optional()
      .describe(
        "Retry only the unhydrated message/thread pairs returned by this search page; keep searchQuery and account unchanged.",
      ),
    cursor: z
      .string()
      .max(16_384)
      .optional()
      .describe(
        "Opaque page cursor returned by the previous result; keep the other inbox parameters unchanged.",
      ),
    sample: z
      .boolean()
      .optional()
      .describe("Use the synthetic inbox fixtures without contacting Gmail."),
    deferPreviews: z
      .boolean()
      .optional()
      .describe(
        "Return cached rows immediately; fetch missing snippets with the preview action.",
      ),
    remindersOnly: z
      .boolean()
      .optional()
      .describe("List scheduled reminder threads for the selected account."),
    snoozedOnly: z
      .boolean()
      .optional()
      .describe("List threads temporarily removed from the inbox by snoozing."),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({
    splitId,
    accountEmail,
    searchQuery,
    retrySearchMessages,
    cursor,
    sample,
    remindersOnly,
    snoozedOnly,
    deferPreviews,
  }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view an inbox.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    if (sample) {
      if (splitId !== "inbox" && !isDefaultInboxSplitId(splitId)) {
        fail("Sample mail only includes the default inbox splits.", {
          errorCode: "invalid_input",
          statusCode: 400,
        });
      }
      const overlaid = await overlaySampleInboxTriage(
        buildSampleInbox(splitId),
        {
          includeAllSplits:
            Boolean(snoozedOnly) ||
            Boolean(
              searchQuery?.replace(SAMPLE_SPLIT_FILTER_TOKENS, "").trim(),
            ) ||
            SAMPLE_UNREAD_FILTER_TOKEN.test(searchQuery ?? ""),
        },
      );
      const folderQuery = searchQuery?.trim().toLowerCase() ?? "";
      const folderLabel = SAMPLE_FOLDER_LABELS[folderQuery];
      const isRemindersFolder = folderQuery === "label:reminders";
      const userLabelIds = isRemindersFolder
        ? null
        : sampleLabelIdsForQuery(searchQuery ?? "");
      const folderItems = folderLabel
        ? overlaid.items.filter((item) => item.labels.includes(folderLabel))
        : userLabelIds
          ? overlaid.items.filter((item) =>
              item.labels.some((label) => userLabelIds.includes(label)),
            )
          : overlaid.items;
      const now = Date.now();
      const scopedItems = snoozedOnly
        ? folderItems.filter(
            (item) =>
              item.labels.includes("SAMPLE_SNOOZED") &&
              Boolean(item.reminderAt && Date.parse(item.reminderAt) > now),
          )
        : folderItems;
      const labelScoped =
        Boolean(folderLabel) || Boolean(userLabelIds) || isRemindersFolder;
      const items =
        folderQuery && !labelScoped
          ? searchMailSearchIndex(
              createMailSearchIndex(scopedItems),
              folderQuery,
              now,
              [SAMPLE_MAIL_ACCOUNT],
            )
          : scopedItems;
      return {
        ...overlaid,
        items,
        page: { nextCursor: null, hasMore: false },
      };
    }

    try {
      if (remindersOnly || snoozedOnly) {
        await ensureMail2Database();
        // The reminder list hydrates threads one by one, so it must not also
        // run a history sync: inside the mirror window it is a mirror read.
        // The freshness stamp is per account, so the account is resolved first;
        // an omitted accountEmail would never match a stamp and always look stale.
        const reminderResolution = await resolveGmailInboxConnection({
          ownerEmail,
          ...(accountEmail !== undefined ? { accountEmail } : {}),
          activeSplitId: "important",
        });
        if ("result" in reminderResolution) return reminderResolution.result;
        const base = await listSyncedGmailInbox({
          ownerEmail,
          accountEmail: reminderResolution.connection.accountId,
          resolution: reminderResolution,
          activeSplitId: "important",
          skipProviderSync: true,
        });
        if (base.connection.status !== "connected") return base;
        const page = await syncMailCache(ownerEmail, {
          mode: "page",
          accountEmail: base.connection.accountEmail,
          listId: snoozedOnly ? "folder:snoozed" : "folder:reminders",
          ...(cursor ? { pageToken: cursor } : {}),
        });
        if (
          page.kind !== "page" ||
          page.connectionId !==
            (
              await requireMail2GmailReadConnection(
                ownerEmail,
                base.connection.accountEmail,
              )
            ).id
        ) {
          fail("The reminder list changed while loading. Try again.", {
            errorCode: "gmail_request_rejected",
            statusCode: 409,
          });
        }
        // A page answered from the mirror under a pause carries the marker; the
        // reminder rows are then absent, not "none scheduled".
        const pausedReminders = "backgroundPaused" in page;
        const items = page.threads.map((thread) => thread.item);
        return {
          ...(await withConfiguredSplits(base, ownerEmail)),
          ...(pausedReminders && !base.stale
            ? {
                stale: {
                  code: "gmail_paused",
                  since: base.sync?.lastSyncedAt ?? null,
                },
              }
            : {}),
          items:
            snoozedOnly && searchQuery?.trim()
              ? searchMailSearchIndex(
                  createMailSearchIndex(items),
                  searchQuery,
                  Date.now(),
                  [base.connection.accountEmail],
                )
              : items,
          page: {
            nextCursor: page.nextPageToken,
            hasMore: Boolean(page.nextPageToken),
          },
        };
      }
      if (searchQuery?.trim()) {
        const searchOptions = {
          ownerEmail,
          activeSplitId: splitId,
          ...(accountEmail !== undefined ? { accountEmail } : {}),
          searchQuery,
        };
        // A typed search is the one list read a person explicitly asked
        // Gmail for; it is counted as a search, not a request-path read.
        const searched = await runAsGmailOpen("search", () =>
          listGmailInbox({
            ...searchOptions,
            ...(retrySearchMessages ? { retrySearchMessages } : {}),
            ...(cursor !== undefined ? { cursor } : {}),
          }),
        ).catch(async (error: unknown) => {
          // A refused first page still has the cached mail that matches; a
          // later page or a hydration retry has nothing cached to add.
          if (
            !isProviderUnavailableError(error) ||
            cursor !== undefined ||
            retrySearchMessages
          )
            throw error;
          const cached = await listCachedGmailSearch(
            searchOptions,
            error.errorCode,
          );
          if (!cached) throw error;
          return cached;
        });
        return {
          ...(await withConfiguredSplits(
            await addScheduledReminders(searched, ownerEmail),
            ownerEmail,
          )),
        };
      }
      await ensureMail2Database();
      const mayBeConfigured =
        splitId !== MIRROR_ROUTED_LIST_ID && !isDefaultInboxSplitId(splitId);
      const connectionResolution = await resolveGmailInboxConnection({
        ownerEmail,
        ...(accountEmail !== undefined ? { accountEmail } : {}),
        activeSplitId: mayBeConfigured ? "important" : splitId,
      });
      if ("result" in connectionResolution) return connectionResolution.result;
      const resolvedAccount = connectionResolution.connection.accountId;
      // The list is a store read: the sync worker keeps the store current.
      const mirrorCursor =
        cursor !== undefined &&
        isPausedPageCursor(cursor, MIRROR_ROUTED_LIST_ID);
      if (cursor !== undefined && !mirrorCursor)
        await syncOlderMailbox({ ownerEmail, accountEmail: resolvedAccount });
      let result = await listSyncedGmailInbox({
        ownerEmail,
        activeSplitId: mayBeConfigured ? "important" : splitId,
        accountEmail: resolvedAccount,
        resolution: connectionResolution,
        preferCached: true,
        skipProviderSync: true,
      });
      if (result.connection.status !== "connected") return result;
      const settings = await readMailSplitSettings(ownerEmail, resolvedAccount);
      const visibleSplits = configuredInboxSplits(settings, result.splits);
      const configured = visibleSplits.find((split) => split.id === splitId);
      const routed =
        (!mayBeConfigured || configured) &&
        (cursor === undefined || mirrorCursor)
          ? await readMirrorRoutedPage({
              ownerEmail,
              accountEmail: resolvedAccount,
              splitId,
              ...(cursor !== undefined ? { cursor } : {}),
              settings,
              live: false,
              coverage:
                result.stale && cursor === undefined
                  ? {
                      incomplete:
                        result.sync?.coverage !== "complete" ||
                        result.sync?.hasMore === true,
                      extend: null,
                      holdCode: result.stale.code,
                    }
                  : await mirrorCoverage(
                      ownerEmail,
                      resolvedAccount,
                      result.sync,
                    ),
              ...(await autoLabelsFor(ownerEmail, resolvedAccount, settings)),
            })
          : null;
      if (routed) {
        if (routed.settingsRevision !== settings.revision) {
          fail("Inbox settings changed while loading this split. Try again.", {
            errorCode: "gmail_request_rejected",
            statusCode: 409,
          });
        }
        result = {
          ...result,
          activeSplitId: splitId,
          items: routed.items,
          page: {
            nextCursor: routed.nextCursor,
            hasMore: Boolean(routed.nextCursor),
          },
          ...(!result.stale && routed.contextFailureCode
            ? {
                stale: {
                  code: routed.contextFailureCode,
                  since: result.sync?.lastSyncedAt ?? null,
                },
              }
            : {}),
        };
      } else {
        // A split the settings do not configure is a label read of the mirror.
        // A first-page re-list reads the same mirror; a cursor can continue the
        // provider scan. Keep the first read's freshness status.
        const syncStale = result.stale;
        result = {
          ...(await listSyncedGmailInbox({
            ownerEmail,
            activeSplitId: splitId,
            accountEmail: resolvedAccount,
            resolution: connectionResolution,
            ...(cursor !== undefined ? { cursor } : {}),
            skipProviderSync: true,
          })),
          ...(syncStale ? { stale: syncStale } : {}),
        };
      }
      const [previews, remindedResult] = await Promise.all([
        deferPreviews || result.stale
          ? Promise.resolve(new Map<string, string>())
          : readMissingPreviews(result, ownerEmail),
        addScheduledReminders(result, ownerEmail),
      ]);
      // Counts are only exact once history is reconciled. While a page token,
      // a pending history id or pending thread ids remain, the stored totals
      // are an undercount, so the splits keep `complete: false` and the badge
      // and tab counts render "N+" instead of a number it cannot stand behind.
      const reconciled = await readMailMirrorReconciled(
        ownerEmail,
        resolvedAccount,
      );
      const observedSplits = routed
        ? visibleSplits.map((split) => {
            const items = split.id === splitId ? remindedResult.items : [];
            return {
              ...split,
              total: items.length,
              unread: items.filter((item) => item.isUnread).length,
              complete:
                split.id === splitId &&
                cursor === undefined &&
                reconciled &&
                result.sync?.coverage === "complete" &&
                result.sync.hasMore === false &&
                routed.nextCursor === null &&
                !routed.contextFailureCode,
            };
          })
        : visibleSplits.map((split) => ({
            ...split,
            total: 0,
            unread: 0,
            complete: false,
          }));
      return {
        ...remindedResult,
        items: remindedResult.items.map((item) => ({
          ...item,
          snippet: item.snippet || previews.get(item.threadId) || "",
        })),
        splits: observedSplits,
      };
    } catch (error) {
      if (error instanceof MailSplitQueryError) {
        fail(error.message, {
          errorCode: "gmail_label_resolution_failed",
          statusCode: 409,
        });
      }
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details ? { details: error.details } : {}),
      });
    }
  },
});
