import {
  sampleMessageDateFromThreadDate,
  sampleThreadDate,
} from "./sample-thread-time.js";
import type { InboxThreadMessage } from "./thread-detail.js";

// Sample message dates are derived from the thread at read time so the sample
// inbox stays current, so the fixture body records everything except the date.
type SampleThreadMessage = Omit<InboxThreadMessage, "date">;

type SampleThreadFixture = {
  title?: string;
  label?: string;
  replyToEmail?: string;
  messages?: SampleThreadMessage[];
  summary?: {
    oneLine: string;
    details: string[];
  };
  readStatus?: {
    accountEnabled: boolean;
    readers: { name: string; time: string; device: string }[];
  };
  localReadStatusMessageIds?: string[];
  hideMessageActions?: boolean;
  showStatusMarks?: boolean;
};

export type SampleThreadPresentation = Omit<SampleThreadFixture, "messages"> & {
  messages?: InboxThreadMessage[];
};

const sampleThreadPresentations: Record<string, SampleThreadFixture> = {
  "sample-important-002": {
    label: "sample",
    replyToEmail: "taylor@example.test",
    messages: [
      {
        id: "sample-message-1",
        from: "Me",
        fromEmail: "",
        to: "",
        bodyText:
          "Sample conversation kickoff. Let’s keep the project notes in one place so they are easy to review.", // i18n-ignore i18n-copy-ignore: synthetic fixture body, not translatable UI copy
      },
      {
        id: "sample-message-2",
        from: "Me",
        fromEmail: "",
        to: "",
        bodyText:
          "Synthetic reply two. Avery Example <avery@example.test> and Morgan Example <morgan@example.test> are fictional fixture participants.", // i18n-ignore i18n-copy-ignore: synthetic fixture body, not translatable UI copy
      },
      {
        id: "sample-message-3",
        replyTo: "taylor@example.test",
        from: "Note to self",
        fromEmail: "",
        to: "",
        bodyText:
          "Synthetic reply three. Taylor Example <taylor@example.test> is fictional and appears only in this body. This final reply is deliberately longer: it checks the way multiple messages stack, collapse, expand, and preserve the reading position as the conversation grows.",
      },
    ],
    summary: {
      oneLine: "The local planning notes are ready for a focused review.", // i18n-ignore i18n-copy-ignore: synthetic fixture summary, not translatable UI copy
      details: [
        "The project notes are gathered in one place for review.", // i18n-ignore i18n-copy-ignore: synthetic fixture summary, not translatable UI copy
        "Avery and Morgan are included in the local planning discussion.", // i18n-ignore i18n-copy-ignore: synthetic fixture summary, not translatable UI copy
        "Taylor's latest reply keeps the next steps with the notes.", // i18n-ignore i18n-copy-ignore: synthetic fixture summary, not translatable UI copy
      ],
    },
    readStatus: {
      accountEnabled: true,
      readers: [
        { name: "Avery Example", time: "10:24 AM", device: "Mac" }, // i18n-ignore fictional reader identity in synthetic sample data
        { name: "Morgan Example", time: "10:31 AM", device: "iPhone" }, // i18n-ignore fictional reader identity in synthetic sample data
      ],
    },
    hideMessageActions: true,
    showStatusMarks: true,
  },
  "sample-important-003": {
    localReadStatusMessageIds: ["shots-thread-message-3"],
    readStatus: {
      accountEnabled: true,
      readers: [
        { name: "Avery Example", time: "10:24 AM", device: "Mac" }, // i18n-ignore fictional reader identity in synthetic sample data
        { name: "Morgan Example", time: "10:31 AM", device: "iPhone" }, // i18n-ignore fictional reader identity in synthetic sample data
      ],
    },
    hideMessageActions: true,
    showStatusMarks: true,
  },
  "sample-important-004": {
    replyToEmail: "nora@cedar.test",
    messages: [
      {
        id: "sample-important-004-msg-1",
        from: "You",
        fromEmail: "sample@agent-native.local",
        to: "nora@cedar.test",
        bodyText:
          "Hi Nora,\n\nThanks for gathering the photos and material samples. Should we also move the showroom bench next month? Can you bring the extra archive folders from last quarter?\n\nBest,\nYou", // i18n-ignore i18n-copy-ignore: synthetic fixture body, not translatable UI copy
      },
      {
        id: "sample-important-004-msg-2",
        from: "Nora James",
        fromEmail: "nora@cedar.test",
        to: "sample@agent-native.local",
        bodyText:
          "Hi there,\n\nI uploaded the studio visit photos and three material samples to the shared folder. Before I lock the fabrication order tomorrow morning, could you confirm three quick details?\n\n1. Can we finalize the studio visit budget at $4,200 by Friday?\n2. Which finish sample should we order first: brushed brass or matte oak?\n3. Who will sign off on the lighting layout before installation starts?\n\nThanks,\nNora\n\nOn Mon, Dec 7, 2026 at 9:15 AM, You <sample@agent-native.local> wrote:\n> Should we also move the showroom bench next month?\n> Can you bring the extra archive folders from last quarter?", // i18n-ignore i18n-copy-ignore: synthetic fixture body, not translatable UI copy
      },
    ],
  },
};

export const QA_FIELD_GUIDE_SUMMARY =
  "Pilot field guide setup and page count need review and completion.";

export const QA_FIELD_GUIDE_REPLY_SUGGESTIONS = [
  "Create event",
  "Will review today",
  "Where are the notes?",
  "Review tomorrow",
] as const;

export const SAMPLE_REPLY_SUGGESTIONS: readonly string[] = [
  "Sounds good, thanks!",
  "Thanks, I'll take a look.",
  "Can we talk tomorrow?",
];

export function getSampleThreadPresentation(
  threadId: string | null,
  threadDate?: string | number | Date | null,
): SampleThreadPresentation | undefined {
  if (!threadId) return undefined;
  const presentation = sampleThreadPresentations[threadId];
  if (!presentation) return undefined;
  const { messages, ...rest } = presentation;
  if (!messages) return rest;
  // Anchor the messages to the inbox row the thread was opened from when it is
  // known, so the opened thread can never drift from its list row. Fall back to
  // the thread's own derived date when there is no row (a direct link).
  const anchor = threadDate ?? sampleThreadDate(threadId);
  return {
    ...rest,
    messages: messages.map((message, index) => ({
      ...message,
      date: sampleMessageDateFromThreadDate(anchor, index).toISOString(),
    })),
  };
}
