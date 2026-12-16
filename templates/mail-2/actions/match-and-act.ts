import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { customViewReceiptSchema } from "@agent-native/toolkit/app/house/custom-views";
import { z } from "zod";

import { filterDemoModeVisibleThreadIds } from "../server/lib/demo-mode-filter.js";
import { GmailReadError } from "../server/lib/gmail-connection.js";
import { MATCH_PROBABILITY } from "../server/lib/mail-ai-split.js";
import { archiveReviewChatUI } from "../server/lib/mail-archive-review-chat.js";
import {
  requireAutoArchiveOwner,
  requireAutoArchiveRule,
} from "../server/lib/mail-auto-archive-actions.js";
import { matchesAutoArchiveSender } from "../server/lib/mail-auto-archive-classify.js";
import { ARCHIVE_PROBABILITY } from "../server/lib/mail-auto-archive-decide.js";
import { isAutoArchiveRuleApproved } from "../server/lib/mail-auto-archive-store.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";
import {
  mailCustomViews,
  openMailCustomView,
  readMailCustomViewItems,
} from "../server/lib/mail-custom-views.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { decideMatchingThreads } from "../server/lib/mail-match-threads.js";
import {
  archivedLabel,
  archiveMatches,
  archiveMatchesForRule,
  changeMatches,
} from "../server/lib/mail-match-write.js";
import { mailOpenUrl } from "../server/lib/mail-open-url.js";
import {
  isMailChat,
  stageMailChange,
} from "../server/lib/mail-pending-change.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import type { InboxThreadItem } from "../shared/inbox-threads.js";
import { mailCustomViewPath } from "../shared/mail-custom-view.js";
import {
  addMailMatchExclusions,
  MAIL_MATCH_MAX_EXCLUSIONS,
  MAIL_VISIBLE_THREADS_APP_STATE_KEY,
  mailMatchCriteriaSchema,
  mailMatchThreadIdsSchema,
  mailVisibleThreadsSchema,
  matchInstructions,
  resolveNamedSender,
  type MailMatchExclusion,
} from "../shared/mail-match.js";
import { archiveReviewSchema } from "../shared/mail-pending-change.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

const automatedMailGuidance =
  "When the criteria ask for automated or machine-generated mail, include Stripe, Uber, and Amazon receipts, other billing and order confirmations, and automated work-tool notifications such as Figma comments, Notion edits, Calendar updates, DocuSign notices, and Linear, GitHub, Vercel, Slack, and LinkedIn updates. Include newsletters and digests. A notification remains automated when it quotes a teammate or mentions their project or comment. Exclude direct human-to-human email from automated matches. Honor any narrower scope in the user's criteria.";

const operationSchema = z.enum([
  "preview",
  "archive",
  "mark_read",
  "label",
  "star",
]);
type Operation = z.infer<typeof operationSchema>;

const schema = z
  .object({
    criteria: mailMatchCriteriaSchema
      .optional()
      .describe(
        'What to match, in the user\'s words, such as "automated notifications" or "cold outreach and sales spam". Required unless customViewId or autoArchiveRuleId supplies it.',
      ),
    operation: operationSchema.describe(
      "preview shows the matches as a Custom View and changes no mail. The others change every match in one write.",
    ),
    threadIds: mailMatchThreadIdsSchema
      .min(1)
      .optional()
      .describe(
        "Only to act on a list other than the one on screen. Omit for “all those” or “these”: the open list is used.",
      ),
    accountEmail: z.email().optional().describe("The account of threadIds."),
    labelId: z
      .string()
      .regex(/^(?:Label_\w+|sample-projects)$/)
      .optional()
      .describe("User label ID from list-gmail-labels, for operation label."),
    customViewId: z
      .uuid()
      .optional()
      .describe(
        "With preview: the open match view the user is giving feedback on. Its criteria are replaced (when criteria is given) and the same list is checked again in place.",
      ),
    excludeThreadIds: mailMatchThreadIdsSchema
      .max(MAIL_MATCH_MAX_EXCLUSIONS)
      .optional()
      .describe(
        "With customViewId: rows the user said do not belong. They leave the view, and mail like them stops matching.",
      ),
    autoArchiveRuleId: z
      .string()
      .min(1)
      .optional()
      .describe(
        "With archive: match this standing rule's instructions, and file the archived mail under the rule in Auto Archived. Works while the rule is off.",
      ),
  })
  .strict()
  .refine(({ operation, labelId }) => operation !== "label" || labelId, {
    path: ["labelId"],
    message: "operation label needs a labelId.",
  })
  .refine(
    ({ operation, customViewId }) => !customViewId || operation === "preview",
    { path: ["customViewId"], message: "customViewId is for preview." },
  )
  .refine(
    ({ excludeThreadIds, customViewId }) => !excludeThreadIds || customViewId,
    {
      path: ["excludeThreadIds"],
      message: "excludeThreadIds needs the customViewId they are in.",
    },
  )
  .refine(
    ({ operation, autoArchiveRuleId }) =>
      !autoArchiveRuleId || operation === "archive",
    {
      path: ["autoArchiveRuleId"],
      message: "autoArchiveRuleId is for archive.",
    },
  );

const outputSchema = z.object({
  status: z
    .enum(["ok", "partial", "failed", "not_configured"])
    .describe(
      "partial: some rows could not be checked. failed: none could. Neither means nothing matched.",
    ),
  message: z.string(),
  accountEmail: z.string(),
  criteria: z.string(),
  operation: operationSchema,
  checked: z.number().int(),
  matched: z.array(z.object({ threadId: z.string(), reason: z.string() })),
  failed: z
    .array(z.object({ threadId: z.string(), error: z.string() }))
    .describe("Rows with no decision. They were left untouched."),
  approvalPending: z.literal(true).optional(),
  archiveReview: archiveReviewSchema.optional(),
  write: z
    .enum(["none", "applied", "pending"])
    .describe("pending: queued and retrying in the background."),
  viewId: z.string().optional(),
  path: z.string().optional(),
  openUrl: z
    .string()
    .optional()
    .describe("Link to the preview. Give it to the user."),
  receipt: customViewReceiptSchema.optional(),
});
type Output = z.infer<typeof outputSchema>;

function alreadyDone(
  item: InboxThreadItem,
  operation: Operation,
  labelId: string | undefined,
): boolean {
  switch (operation) {
    case "preview":
      return false;
    case "archive":
      return !item.labels.includes("INBOX");
    case "mark_read":
      return !item.isUnread;
    case "star":
      return item.isStarred;
    case "label":
      return labelId !== undefined && item.labels.includes(labelId);
  }
}

async function resolveScope(input: {
  ownerEmail: string;
  threadIds: string[] | undefined;
  accountEmail: string | undefined;
}): Promise<{ accountEmail: string; threadIds: string[] }> {
  if (input.threadIds) {
    const threadIds = [...new Set(input.threadIds)];
    const sample = threadIds.filter((id) => id.startsWith("sample-"));
    if (sample.length > 0 && sample.length < threadIds.length) {
      fail("Sample and Gmail thread IDs cannot be matched together.", {
        errorCode: "mixed_mail_sources",
        statusCode: 400,
      });
    }
    const accountEmail = sample.length
      ? SAMPLE_MAIL_ACCOUNT
      : (input.accountEmail ??
        (await resolveDefaultMailAccount(input.ownerEmail)).accountEmail);
    return { accountEmail: accountEmail.toLowerCase(), threadIds };
  }
  const visible = await readAppStateForCurrentTab(
    MAIL_VISIBLE_THREADS_APP_STATE_KEY,
  );
  if (visible === null) {
    fail(
      "No open Mail list was found. Open Mail, or pass threadIds from list-mail-for-chat.",
      { errorCode: "mail_list_not_open", statusCode: 409 },
    );
  }
  const parsed = mailVisibleThreadsSchema.parse(visible);
  return {
    accountEmail: parsed.accountEmail.toLowerCase(),
    threadIds: [...new Set(parsed.threadIds)],
  };
}

function exclusionFor(
  threadId: string,
  item: InboxThreadItem | undefined,
): MailMatchExclusion {
  return {
    threadId,
    from: item ? `${item.from} <${item.fromEmail}>` : "",
    subject: item?.subject ?? "",
  };
}

async function matchAndAct(
  ownerEmail: string,
  input: z.infer<typeof schema>,
  stage?: (accountEmail: string, threadIds: string[]) => Promise<string>,
): Promise<Output> {
  const { operation, labelId } = input;
  const rule = input.autoArchiveRuleId
    ? await requireAutoArchiveRule(
        requireAutoArchiveOwner(),
        input.autoArchiveRuleId,
      )
    : undefined;
  const opened = input.customViewId
    ? await mailCustomViews.read(input.customViewId)
    : undefined;
  if (opened && (opened.status !== "ok" || !opened.view.match)) {
    fail("That view can't be updated. Run a new preview instead.", {
      errorCode: "custom_view_unavailable",
      statusCode: 404,
    });
  }
  const view = opened?.status === "ok" ? opened.view : undefined;
  const criteria = rule?.prompt ?? input.criteria ?? view?.sections[0]?.rule;
  if (!criteria) {
    fail("Say what to match.", {
      errorCode: "criteria_required",
      statusCode: 400,
    });
  }

  const requested = await resolveScope({
    ownerEmail,
    threadIds: input.threadIds ?? view?.match?.threadIds,
    accountEmail: input.accountEmail ?? view?.accountEmail,
  });
  const { accountEmail } = requested;
  if (rule && rule.accountEmail !== accountEmail) {
    fail("That Auto Archive rule belongs to another account.", {
      errorCode: "rule_account_mismatch",
      statusCode: 400,
    });
  }
  const synced = await readMailCustomViewItems(
    ownerEmail,
    accountEmail,
    requested.threadIds,
  );
  const visible = await filterDemoModeVisibleThreadIds({
    ownerEmail,
    accountEmail,
    threads: requested.threadIds.map(
      (threadId) => synced.get(threadId) ?? { threadId },
    ),
  });
  const scope = {
    threadIds: requested.threadIds.filter((id) => visible.has(id)),
  };
  if (scope.threadIds.length === 0) {
    return {
      accountEmail,
      criteria,
      operation,
      status: "ok",
      message: "The open list is empty, so there was nothing to check.",
      checked: 0,
      matched: [],
      failed: [],
      write: "none",
    };
  }
  const found = new Map([...synced].filter(([id]) => visible.has(id)));
  const exclusions = addMailMatchExclusions(
    rule?.exclusions ?? view?.match?.exclusions ?? [],
    (input.excludeThreadIds ?? []).map((id) => exclusionFor(id, found.get(id))),
  );
  const excluded = new Set(exclusions.map(({ threadId }) => threadId));
  const failed = scope.threadIds
    .filter((id) => !found.has(id))
    .map((threadId) => ({ threadId, error: "not_synced" }));
  const candidates = scope.threadIds.flatMap((id) => {
    const item = found.get(id);
    return item &&
      !excluded.has(id) &&
      !alreadyDone(item, operation, labelId) &&
      (!rule?.senders.length ||
        matchesAutoArchiveSender(item.fromEmail, rule.senders))
      ? [item]
      : [];
  });

  const base = { accountEmail, criteria, operation };
  const namedSender = rule
    ? undefined
    : resolveNamedSender(criteria, candidates);
  const decided = namedSender
    ? {
        status: "decided" as const,
        matched: new Map(
          candidates
            .filter(
              (item) => item.fromEmail.trim().toLowerCase() === namedSender,
            )
            .map((item) => [item.threadId, 1]),
        ),
        unmatched: new Set(
          candidates
            .filter(
              (item) => item.fromEmail.trim().toLowerCase() !== namedSender,
            )
            .map((item) => item.threadId),
        ),
        failed: new Map<string, string>(),
      }
    : await decideMatchingThreads({
        ownerEmail,
        instructions: [
          matchInstructions(criteria, exclusions),
          automatedMailGuidance,
        ].join("\n\n"),
        minProbability:
          operation === "preview" ? MATCH_PROBABILITY : ARCHIVE_PROBABILITY,
        items: candidates,
      });
  if (decided.status === "not_configured") {
    return {
      ...base,
      status: "not_configured",
      message:
        "No AI decision provider is set up for this account, so nothing was checked or changed.",
      checked: 0,
      matched: [],
      failed: candidates.map(({ threadId }) => ({
        threadId,
        error: "not_configured",
      })),
      write: "none",
    };
  }
  for (const [threadId, error] of decided.failed)
    failed.push({ threadId, error });
  const checked = decided.matched.size + decided.unmatched.size;
  const noneMatch =
    candidates.length === 0 && failed.length === 0
      ? "Every conversation here is already done or excluded, so there was nothing to check"
      : `Checked ${checked} and none match`;
  let matchedItems = candidates.filter(({ threadId }) =>
    decided.matched.has(threadId),
  );
  const status =
    failed.length === 0 ? "ok" : checked === 0 ? "failed" : "partial";
  const result = (
    extra: Pick<Output, "write"> & Partial<Output>,
    done: string,
  ): Output => ({
    ...base,
    status,
    message:
      status === "failed"
        ? "None of these conversations could be checked, so nothing was changed. Try again."
        : `${done}${failed.length ? `; ${failed.length} could not be checked and ${failed.length === 1 ? "was" : "were"} left alone` : ""}.`,
    checked,
    matched: matchedItems.map((item) => ({
      threadId: item.threadId,
      reason: `${item.from}, “${item.subject.slice(0, 80)}”: ${Math.round((decided.matched.get(item.threadId) ?? 0) * 100)}% sure it fits “${criteria.slice(0, 80)}”`,
    })),
    failed,
    ...extra,
  });
  const tally = (count: number) => `${count} of ${scope.threadIds.length}`;

  if (operation === "preview") {
    const summary = matchedItems.length
      ? `${tally(matchedItems.length)} match`
      : noneMatch;
    const match = { threadIds: scope.threadIds, exclusions };
    if (view && status !== "failed") {
      const before = new Set(view.sections.flatMap(({ itemIds }) => itemIds));
      const itemIds = scope.threadIds.filter(
        (id) =>
          decided.matched.has(id) ||
          (before.has(id) && failed.some(({ threadId }) => threadId === id)),
      );
      const updated = await mailCustomViews.updateActive(
        view.id,
        (current) => ({
          ...current,
          match,
          sections: current.sections
            .slice(0, 1)
            .map((section) => ({ ...section, rule: criteria, itemIds })),
        }),
      );
      if (updated.status !== "ok") {
        fail("That view was closed before it could be updated.", {
          errorCode: "custom_view_unavailable",
          statusCode: 409,
        });
      }
      return result(
        {
          write: "none",
          viewId: view.id,
          path: mailCustomViewPath(view),
          openUrl: mailOpenUrl(mailCustomViewPath(view)),
        },
        summary,
      );
    }
    if (view || matchedItems.length === 0)
      return result({ write: "none" }, summary);
    const title = criteria.charAt(0).toUpperCase() + criteria.slice(1, 80);
    const saved = await openMailCustomView(
      {
        title,
        sections: [
          {
            label: title,
            rule: criteria,
            itemIds: matchedItems.map(({ threadId }) => threadId),
          },
        ],
      },
      accountEmail,
      match,
    );
    return result(
      {
        write: "none",
        viewId: saved.viewId,
        path: saved.path,
        openUrl: saved.openUrl,
        receipt: saved.receipt,
      },
      summary,
    );
  }

  if (matchedItems.length === 0) return result({ write: "none" }, noneMatch);
  const threadIds = matchedItems.map(({ threadId }) => threadId);
  if (
    stage &&
    !rule &&
    operation === "archive" &&
    accountEmail !== SAMPLE_MAIL_ACCOUNT
  ) {
    const id = await stage(accountEmail, threadIds);
    return result(
      {
        write: "none",
        approvalPending: true,
        archiveReview: { id, total: threadIds.length },
      },
      `I selected ${threadIds.length} conversations in Mail, so say yes or click Mark Done`,
    );
  }
  const written = rule
    ? await archiveMatchesForRule({
        rule,
        items: matchedItems,
        checked: scope.threadIds.length,
        undecided: failed.length,
      })
    : operation === "archive"
      ? await archiveMatches({ ownerEmail, accountEmail, criteria, threadIds })
      : await changeMatches({
          ownerEmail,
          accountEmail,
          operation,
          labelId: labelId ?? "",
          threadIds,
        });
  const changed = new Set(written.threadIds);
  matchedItems = matchedItems.filter(({ threadId }) => changed.has(threadId));
  const archived = archivedLabel(changed.size, criteria);
  const done = {
    archive: !rule
      ? archived
      : isAutoArchiveRuleApproved(rule)
        ? "Done. New ones will skip your inbox"
        : `${archived}; turn the rule on in Settings and new ones will skip your inbox`,
    mark_read: `Marked ${tally(changed.size)} as read`,
    star: `Starred ${tally(changed.size)}`,
    label: `Labeled ${tally(changed.size)}`,
  }[operation];
  return result(
    {
      write: changed.size ? written.write : "none",
      ...(written.receipt ? { receipt: written.receipt } : {}),
    },
    written.write === "pending"
      ? `Gmail is slow, so ${tally(changed.size)} are queued and will finish in the background`
      : done,
  );
}

export default defineAction({
  description:
    "Find the emails on the user's screen that fit a plain-language description and act on all of them in one call: archive, mark read, star, label, or preview as a Custom View. When a prior inbox listing gives you all matching thread IDs, archive them with one manage-gmail-thread call per mailbox for up to 100 IDs. Use match-and-act for open lists you have yet to fetch and classify, such as a large screen of automated notifications or cold outreach. Include machine-generated notifications, updates, receipts, digests, and newsletters in automated criteria, including Low-priority work-tool notifications. Keep direct human messages. It reads the open list on its own; do not call view-screen or list-mail-for-chat first. For feedback on a preview (“not this one”, “also newsletters like that”), call preview again with its customViewId, the reworded criteria and any excludeThreadIds. For “auto archive messages like this”, use manage-auto-archive-rule (create, then turn-on) instead: it archives the matches itself. Reply with message and nothing else: no list, no reasons, no recap of the tools used. For a preview, add its openUrl link. Never shorten away the rows message says could not be checked. The receipt undoes the whole change.",
  schema,
  outputSchema,
  chatUI: archiveReviewChatUI,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: true,
  mcpApp: { structuredContent: true },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  authorize: authorizeMailConnectorWrite,
  needsApproval: ({ operation, threadIds, autoArchiveRuleId }, ctx) =>
    operation !== "preview" &&
    !(operation === "archive" && !autoArchiveRuleId && isMailChat(ctx)) &&
    (autoArchiveRuleId !== undefined ||
      !threadIds ||
      new Set(threadIds).size > 1),
  allowPersistentApproval: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async (input, ctx): Promise<Output> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to act on your mail.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      const review =
        input.operation === "archive" &&
        !input.autoArchiveRuleId &&
        isMailChat(ctx);
      return await matchAndAct(
        ownerEmail,
        input,
        review
          ? async (accountEmail, threadIds) => {
              const id = await stageMailChange(ctx?.threadId, {
                kind: "archive",
                accountEmail,
                threadIds,
              });
              ctx?.settle?.();
              return id;
            }
          : undefined,
      );
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details === undefined ? {} : { details: error.details }),
      });
    }
  },
});
