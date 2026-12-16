import type {
  AutoArchiveMessage,
  AutoArchiveThread,
} from "./mail-auto-archive-classify.js";

const GITHUB = "notifications@github.com";

function githubMessage(
  id: string,
  overrides: Partial<AutoArchiveMessage>,
): AutoArchiveMessage {
  return {
    id,
    labelIds: ["INBOX", "CATEGORY_UPDATES"],
    fromName: "Priya Sample",
    fromEmail: GITHUB,
    subject: "",
    snippet: "",
    headers: {},
    ...overrides,
  };
}

const ciFailure = (id: string, run: string) =>
  githubMessage(id, {
    fromName: "github-actions[bot]",
    subject: `[sample/app] Run failed: CI - main (${run})`,
    snippet: `Run failed for main (${run}).`,
    headers: {
      "x-github-sender": "github-actions[bot]",
      "x-github-reason": "ci_activity",
    },
  });

// Every thread is fictional. The GitHub sender address is the real one because
// the rule's sender check needs it; the people and repositories are not.
export const AUTO_ARCHIVE_SAMPLE_THREADS: readonly AutoArchiveThread[] = [
  {
    threadId: "sample-aa-ci-failure",
    historyId: "1",
    messages: [ciFailure("sample-aa-ci-failure-1", "abc1234")],
  },
  {
    threadId: "sample-aa-dependabot",
    historyId: "1",
    messages: [
      githubMessage("sample-aa-dependabot-1", {
        fromName: "dependabot[bot]",
        subject: "[sample/app] Bump vite from 7.0.0 to 7.0.1 (PR #41)",
        snippet: "Bumps vite from 7.0.0 to 7.0.1.",
        headers: {
          "x-github-sender": "dependabot[bot]",
          "x-github-reason": "subscribed",
        },
      }),
    ],
  },
  {
    threadId: "sample-aa-review-pass",
    historyId: "1",
    messages: [
      githubMessage("sample-aa-review-pass-1", {
        subject: "Re: [sample/app] Tidy the login form (PR #38)",
        snippet:
          "@priya-sample approved this pull request. — Reply to this email directly, view it on GitHub.",
        headers: {
          "x-github-sender": "priya-sample",
          "x-github-reason": "author",
        },
      }),
    ],
  },
  {
    threadId: "sample-aa-human-reply",
    historyId: "1",
    messages: [
      ciFailure("sample-aa-human-reply-1", "def5678"),
      githubMessage("sample-aa-human-reply-2", {
        subject: "Re: [sample/app] Fix the sign-in redirect (PR #36)",
        snippet:
          "This failure looks real to me. Can you check the redirect test before we merge?",
        headers: {
          "x-github-sender": "priya-sample",
          "x-github-reason": "comment",
        },
      }),
    ],
  },
  {
    threadId: "sample-aa-review-request",
    historyId: "1",
    messages: [
      githubMessage("sample-aa-review-request-1", {
        subject: "[sample/app] Add billing export (PR #35)",
        snippet: "@owen-sample requested your review on: sample/app#35.",
        headers: {
          "x-github-sender": "owen-sample",
          "x-github-reason": "review_requested",
        },
      }),
    ],
  },
  {
    threadId: "sample-aa-starred-ci",
    historyId: "1",
    messages: [
      {
        ...ciFailure("sample-aa-starred-ci-1", "aaa0001"),
        labelIds: ["INBOX", "STARRED", "CATEGORY_UPDATES"],
      },
    ],
  },
  {
    threadId: "sample-aa-person",
    historyId: "1",
    messages: [
      {
        id: "sample-aa-person-1",
        labelIds: ["INBOX", "CATEGORY_PERSONAL"],
        fromName: "Maya Sample",
        fromEmail: "maya@northstar.test",
        subject: "Lunch on Thursday?",
        snippet: "Are you free for lunch on Thursday? I can come to you.",
        headers: {},
      },
    ],
  },
];
