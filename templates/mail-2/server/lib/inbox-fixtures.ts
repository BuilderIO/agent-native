import type {
  DefaultInboxSplitId,
  InboxSplit,
  InboxSplitId,
  InboxThreadItem,
  InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import {
  INBOX_SPLITS,
  isDefaultInboxSplitId,
} from "../../shared/inbox-threads.js";
import { SAMPLE_MAIL_ACCOUNT } from "../../shared/sample-mail.js";
import {
  resolveSampleThreadAnchor,
  sampleThreadDate,
} from "../../shared/sample-thread-time.js";
import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";

export const SAMPLE_OWNER_EMAIL = SAMPLE_MAIL_ACCOUNT;

const SAMPLE_COUNTS: Record<
  DefaultInboxSplitId,
  { total: number; unread: number }
> = {
  important: { total: 4, unread: 1 },
  other: { total: 8, unread: 2 },
};

const SAMPLE_SPLITS: InboxSplit[] = INBOX_SPLITS.map(({ id, name }) => ({
  id,
  name,
  ...SAMPLE_COUNTS[id],
}));

const SAMPLE_STORIES: Record<
  DefaultInboxSplitId,
  readonly {
    from: string;
    email: string;
    toEmails?: string[];
    ccEmails?: string[];
    subject: string;
    snippet: string;
    participantCount?: number;
    messageCount?: number;
    displayLabel?: string;
    isVip?: boolean;
  }[]
> = {
  important: [
    {
      from: "Me",
      email: SAMPLE_OWNER_EMAIL,
      subject: "Project update for October 17?",
      snippet:
        "Project update - October 17 is current. Dates are set. No reply is needed.",
      messageCount: 1,
    },
    {
      from: "Me",
      email: SAMPLE_OWNER_EMAIL,
      subject: "Sample conversation 01 - planning notes and next steps",
      toEmails: ["project-owner@northstar.test"],
      ccEmails: ["planning@sample.test"],
      snippet:
        "A short recap of open items, owners, timing, and next steps for the sample project review next week, with one follow-up.",
      messageCount: 3,
    },
    {
      from: "Nora James",
      email: "nora@cedar.test",
      subject: "Notes from the studio visit",
      snippet:
        "I put the photos and the three material samples we discussed in one folder.",
      isVip: true,
    },
    {
      from: "Nora James",
      email: "nora@cedar.test",
      subject: "Notes from the studio visit · Update 2",
      snippet:
        "I put the photos and the three material samples we discussed in one folder.",
      isVip: true,
    },
  ],
  other: [
    {
      from: "Nora James",
      email: "nora@cedar.test",
      subject: "Notes from the studio visit",
      snippet:
        "I put the photos and the three material samples we discussed in one folder.",
      isVip: true,
    },
    {
      from: "Elliot Brooks",
      email: "elliot@daybook.test",
      subject: "Here’s the book list I promised",
      snippet:
        "The first two are short reads; I think you’ll especially like the one on maps.",
    },
    {
      from: "Sam Rivera",
      email: "sam@northstar.test",
      subject: "A small favor for next week",
      snippet:
        "Could you take a look at the outline before our check-in on Tuesday?",
    },
    {
      from: "Sample Account",
      email: "dev@local.test",
      subject: "A note to self",
      snippet: "A short reminder in the local sample inbox.",
    },
    {
      from: "Avery Quinn",
      email: "avery@sample.test",
      subject: "Notes for our team check-in",
      snippet:
        "I added the agenda and the latest project notes for our next check-in.",
    },
  ],
};

function buildSampleItems(now: number): InboxThreadItem[] {
  return INBOX_SPLITS.flatMap(({ id: splitId }) => {
    const { total, unread } = SAMPLE_COUNTS[splitId];
    const stories = SAMPLE_STORIES[splitId];
    return Array.from({ length: total }, (_, index) => {
      const ordinal = String(index + 1).padStart(3, "0");
      const threadId = `sample-${splitId}-${ordinal}`;
      const story = stories[index % stories.length]!;
      const cycle = Math.floor(index / stories.length);
      const subject =
        cycle === 0 ? story.subject : `${story.subject} · Update ${cycle + 1}`;
      const isUnread = index < unread;
      const isStarred = false;
      const labels = [
        "SAMPLE_ONLY",
        "INBOX",
        `SPLIT_${splitId.toUpperCase()}`,
        ...(story.isVip ? ["SAMPLE_VIP"] : []),
        ...(splitId === "important"
          ? ['label:"Sample"', 'label:"RE Sandbox"']
          : []),
        ...(isUnread ? ["UNREAD"] : []),
        ...(isStarred ? ["STARRED"] : []),
      ];

      return {
        id: threadId,
        threadId,
        from: story.from,
        fromEmail: story.email,
        ...(story.toEmails ? { toEmails: story.toEmails } : {}),
        ...(story.ccEmails ? { ccEmails: story.ccEmails } : {}),
        ...(splitId === "important"
          ? {
              bccEmails: index === 1 ? ["archive@sample.test"] : [],
              replyToEmails:
                index === 1 ? ["project-owner@northstar.test"] : [],
              deliveredToEmails: index === 1 ? [SAMPLE_OWNER_EMAIL] : [],
              hasAttachments: index === 1,
              attachmentMetadata:
                index === 1
                  ? [
                      {
                        filename: "planning-notes.pdf",
                        mimeType: "application/pdf",
                      },
                    ]
                  : [],
              ...(index === 1
                ? {
                    sizeBytes: 2_500_000,
                    rfc822MessageIdsByMessage: [
                      [],
                      [],
                      ["<sample-planning-003@northstar.test>"],
                    ],
                  }
                : {}),
            }
          : {}),
        ...(splitId === "other" && index === 1
          ? { listIdsByMessage: [["weekly-updates.papertrail.test"]] }
          : {}),
        participantCount: story.participantCount ?? 0,
        messageCount: story.messageCount ?? 1,
        ...(story.displayLabel ? { displayLabel: story.displayLabel } : {}),
        subject,
        snippet: story.snippet,
        date: sampleThreadDate(threadId, now).toISOString(),
        isUnread,
        isStarred,
        labels,
        ...(splitId === "important" && index === 1
          ? {
              messageLabelIdsByMessage: Array.from(
                { length: story.messageCount ?? 1 },
                () => [...labels],
              ),
            }
          : {}),
      };
    });
  });
}

export function buildSampleInbox(
  activeSplitId: InboxSplitId,
  now: number = Date.now(),
): InboxThreadsResult {
  if (activeSplitId !== "inbox" && !isDefaultInboxSplitId(activeSplitId)) {
    throw new Error("Sample mail only includes the default inbox splits.");
  }
  return {
    source: "sample",
    connection: { status: "not_connected" },
    splits: SAMPLE_SPLITS,
    activeSplitId,
    items: buildSampleItems(now).filter((item) =>
      item.labels.includes(
        activeSplitId === "inbox"
          ? "INBOX"
          : `SPLIT_${activeSplitId.toUpperCase()}`,
      ),
    ),
  };
}

export function getSampleThread(
  threadId: string,
  now: number = Date.now(),
  threadDate?: string | number | Date | null,
): InboxThreadDetailResult | null {
  const item = buildSampleItems(now).find(
    (candidate) => candidate.threadId === threadId,
  );
  if (!item) return null;

  // A detail read is pinned to the inbox row the user opened when the client
  // passes that row's date, so a long-lived list and its opened thread cannot
  // disagree. Without a row (a direct link) fall back to the derived date.
  const sentAt = resolveSampleThreadAnchor(threadDate) ?? Date.parse(item.date);
  const outboundTo = item.toEmails?.length
    ? item.toEmails.join(", ")
    : item.fromEmail;
  const you = { from: "You", fromEmail: SAMPLE_OWNER_EMAIL };
  const messages = [
    {
      id: `${threadId}-1`,
      ...you,
      to: outboundTo,
      date: new Date(sentAt - 3_600_000).toISOString(),
      bodyText: `Hi ${item.from.split(" ")[0]},\n\nCould you take a look at this before our next check-in? I’ve added the latest notes so we can keep the review focused.\n\nThanks,\nYou`,
    },
    {
      id: `${threadId}-2`,
      from: item.from,
      fromEmail: item.fromEmail,
      to:
        item.fromEmail === SAMPLE_OWNER_EMAIL ? outboundTo : SAMPLE_OWNER_EMAIL,
      date: new Date(sentAt - 1_800_000).toISOString(),
      bodyText: item.snippet,
      ...(threadId === "sample-other-007"
        ? {
            // Synthetic newsletter footer so the sample inbox can exercise the
            // detected-unsubscribe action without a real account.
            untrustedBodyHtml:
              '<p>The first two are short reads; I think you’ll especially like the one on maps.</p><p><a href="https://lists.daybook.test/leave?u=sample">Unsubscribe from these updates</a></p>',
          }
        : {}),
    },
    {
      id: `${threadId}-3`,
      ...you,
      to: outboundTo,
      date: new Date(sentAt).toISOString(),
      bodyText:
        threadId === "sample-important-002"
          ? "These synthetic notes are intentionally longer so the conversation view can be checked as messages wrap through the reading pane. The layout should remain clear when several replies stack, collapse, and reopen, with the reading position staying steady as the thread grows."
          : "That sounds good to me. I’ll review the details and follow up here if anything needs a second pass.",
    },
  ];

  return { threadId, messages };
}
