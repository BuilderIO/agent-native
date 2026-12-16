import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";
import { fail } from "@agent-native/core/action";

import type { AutoArchiveApprovalCard } from "../../shared/mail-auto-archive.js";
import { withAutoArchiveErrors } from "./mail-auto-archive-actions.js";
import {
  archiveApprovedMatches,
  AUTO_ARCHIVE_INTERVAL_MS,
  evaluateAutoArchiveCard,
  type AutoArchiveDeps,
} from "./mail-auto-archive-engine.js";
import {
  autoArchiveRuleVersion,
  enableAutoArchiveRuleFromCard,
  getAutoArchiveRule,
  setAutoArchiveApprovalCard,
  viewAutoArchiveRule,
  type AutoArchiveRuleRow,
} from "./mail-auto-archive-store.js";

const AUTOMATED_COVERAGE =
  "Unclear matches need AI. Without it, they stay in your inbox.";
const CARD_EXAMPLES = 3;
const CARD_MAX_CHARS = 1_900;
const CARD_UNAVAILABLE =
  "Mail could not check what this rule matches, so approving will not turn it on. Deny, then ask again.";

type TurnOnCard = {
  text: string;
  rule: AutoArchiveRuleRow;
  shown: AutoArchiveApprovalCard;
};

const builtCards = new Map<string, TurnOnCard>();

type TurnOnInput = { id: string; version: string };

const cardKey = (ownerEmail: string, { id, version }: TurnOnInput) =>
  JSON.stringify([ownerEmail.trim().toLowerCase(), id, version]);

export async function prepareTurnOnCard(
  ownerEmail: string,
  input: TurnOnInput,
  { forgetShown }: { forgetShown: boolean },
): Promise<void> {
  const key = cardKey(ownerEmail, input);
  builtCards.delete(key);
  const card = await withAutoArchiveErrors(() =>
    buildTurnOnCard(ownerEmail.trim().toLowerCase(), input, forgetShown),
  );
  builtCards.set(key, card);
}

export function takeTurnOnCard(
  ownerEmail: string,
  input: TurnOnInput,
): TurnOnCard | undefined {
  const key = cardKey(ownerEmail, input);
  const card = builtCards.get(key);
  builtCards.delete(key);
  return card;
}

export const saveShownCard = ({ rule, shown }: TurnOnCard, askedAt?: number) =>
  setAutoArchiveApprovalCard(
    rule,
    askedAt === undefined ? shown : { ...shown, askedAt },
  );

export const turnOnQuestion = (card: TurnOnCard | undefined) =>
  card ? `Turn on this Auto Archive rule?\n\n${card.text}` : CARD_UNAVAILABLE;

const oneLine = (text: string, limit: number) => {
  const flat = text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ").trim();
  return flat.length > limit ? `${flat.slice(0, limit - 1)}…` : flat;
};

const emails = (count: number) => `${count} email${count === 1 ? "" : "s"}`;

async function requireVersion(
  ownerEmail: string,
  id: string,
  version: string,
): Promise<AutoArchiveRuleRow> {
  const rule = await getAutoArchiveRule(ownerEmail, id);
  if (!rule || autoArchiveRuleVersion(rule) !== version) {
    fail(
      "That rule changed or no longer exists. Read its current version and ask again.",
      { errorCode: "rule_changed", statusCode: 409 },
    );
  }
  return rule;
}

export async function buildTurnOnCard(
  ownerEmail: string,
  input: TurnOnInput,
  forgetShown: boolean,
): Promise<TurnOnCard> {
  const rule = await requireVersion(ownerEmail, input.id, input.version);
  if (forgetShown) await setAutoArchiveApprovalCard(rule, null);
  const { matches, counts, hasMore } = await evaluateAutoArchiveCard(rule);
  const examples = matches
    .slice(0, CARD_EXAMPLES)
    .map(
      (row) =>
        `• ${oneLine(row.fromName || row.fromEmail, 40)}: ${oneLine(row.subject || "(no subject)", 70)}`,
    );
  if (matches.length > CARD_EXAMPLES)
    examples.push(`• and ${matches.length - CARD_EXAMPLES} more`);
  const text = [
    `Account: ${rule.accountEmail}`,
    ...(rule.matchMode === "automated" ? [AUTOMATED_COVERAGE] : []),
    `Rule: “${oneLine(rule.prompt, CARD_MAX_CHARS)}”`,
    `Senders: ${rule.senders.length ? rule.senders.join(", ") : "anyone"}`,
    "",
    matches.length
      ? `Approving archives the ${emails(matches.length)} matching now, out of the newest ${counts.scanned} checked:`
      : counts.scanned
        ? `None of the newest ${emails(counts.scanned)} checked match now.`
        : "No emails to check for this rule right now.",
    ...examples,
    ...(counts.unclear
      ? [`${emails(counts.unclear)} could not be checked and will stay.`]
      : []),
    "",
    ...(rule.matchMode === "automated"
      ? []
      : ["New matching emails will skip your inbox."]),
    ...(hasMore ? ["Mail will check older emails over time."] : []),
    "Deny keeps the rule saved but off.",
  ].join("\n");
  if (text.length > CARD_MAX_CHARS) {
    fail("This rule is too long to show in one approval. Shorten it first.", {
      errorCode: "approval_card_too_long",
      statusCode: 400,
    });
  }
  return {
    text,
    rule,
    shown: {
      version: input.version,
      threadIds: matches.map(({ threadId }) => threadId),
    },
  };
}

export async function stageAutoArchivePreview(
  ownerEmail: string,
  input: TurnOnInput,
) {
  const rule = await requireVersion(ownerEmail, input.id, input.version);
  const { matches } = await evaluateAutoArchiveCard(rule);
  return {
    accountEmail: rule.accountEmail,
    threadIds: matches.map(({ threadId }) => threadId),
  };
}

export async function turnOnApprovedRule(
  ownerEmail: string,
  input: TurnOnInput,
  deps: AutoArchiveDeps = {},
  reviewedThreadIds?: readonly string[],
  approvalAskedAt?: number,
) {
  builtCards.delete(cardKey(ownerEmail, input));
  const rule = await requireVersion(ownerEmail, input.id, input.version);
  const card =
    rule.approvalCard?.version === input.version &&
    rule.approvalCard.askedAt === approvalAskedAt
      ? rule.approvalCard
      : undefined;
  const preview = reviewedThreadIds ?? card?.threadIds;
  if (!preview) {
    fail(
      "Mail could not show what this rule matches, so it was not turned on. Ask again.",
      { errorCode: "approval_card_required", statusCode: 409 },
    );
  }
  const shown = new Set(preview);
  const { matches, counts } = await evaluateAutoArchiveCard(rule, deps);
  const enabled = await enableAutoArchiveRuleFromCard(
    rule,
    counts,
    Date.now() + AUTO_ARCHIVE_INTERVAL_MS,
    reviewedThreadIds ? undefined : card,
  );
  if (!enabled) {
    fail("The rule changed while you were deciding, so it was not turned on.", {
      errorCode: "rule_changed",
      statusCode: 409,
    });
  }
  const approved = matches.filter(({ threadId }) => shown.has(threadId));
  const { archived, pending, failed } = await archiveApprovedMatches(
    enabled,
    approved,
    counts,
    deps,
  ).catch((error: unknown) => {
    console.error(
      "[mail2] Auto Archive rule is on but its first archive failed",
      error instanceof Error ? error.name : typeof error,
    );
    return { archived: [], pending: 0, failed: approved.length };
  });
  const done = archived.length
    ? `Archived ${emails(archived.length)}`
    : "The rule is on";
  const problems = [
    ...(failed ? [`${emails(failed)} could not be archived`] : []),
    ...(pending ? [`${emails(pending)} still waiting on Gmail`] : []),
  ];
  const label =
    rule.matchMode === "automated"
      ? "Auto Archive on · AI if unclear"
      : "Auto Archive on";
  const issue = problems.length ? `, but ${problems.join(" and ")}` : "";
  return {
    rule: await viewAutoArchiveRule(ownerEmail, enabled),
    archived: archived.length,
    pending,
    failed,
    message:
      rule.matchMode === "automated"
        ? `${done}${issue}. ${AUTOMATED_COVERAGE}`
        : `${done}, and new ones will skip your inbox${issue}.`,
    receipt: actionReceipt(
      archived.length ? `${label}, ${emails(archived.length)} archived` : label,
      archived.length + pending
        ? {
            action: "undo-auto-archive",
            args: {
              accountEmail: rule.accountEmail,
              threadIds: approved.map(({ threadId }) => threadId),
              turnOffRuleId: rule.id,
            },
          }
        : {
            action: "manage-auto-archive-rule",
            args: { operation: "turn-off", id: rule.id },
          },
    ),
  };
}
