import {
  parseLocalMailQuery,
  type MailLocalQueryNode,
} from "../../../shared/mail-local-model";

export function spamSearchView(query: string): boolean | null {
  try {
    const hasSpam = (node: MailLocalQueryNode | null): boolean => {
      if (!node || node.kind === "not") return false;
      if (node.kind === "term")
        return /^(?:in|label):(?:spam|"spam")$/i.test(node.value);
      return node.children.some(hasSpam);
    };
    return hasSpam(parseLocalMailQuery(query));
  } catch {
    return null;
  }
}

// An unparseable search counts as Spam: Done must stay unavailable there.
export function isSpamListView({
  folderId,
  searchOpen,
  queryText,
}: {
  folderId: string | null;
  searchOpen: boolean;
  queryText: string;
}) {
  return (
    folderId === "spam" || (searchOpen && spamSearchView(queryText) !== false)
  );
}

const FOLDER_LABEL: Record<string, string> = {
  starred: "STARRED",
  spam: "SPAM",
  trash: "TRASH",
  muted: "MUTE",
};

// The label that "remove from this list" takes off a thread; null for lists
// with no label of their own (Inbox, splits, Sent, Done), where it means Done.
export function listRemovalLabelId({
  folderLabelId,
  folderId,
}: {
  folderLabelId: string | null;
  folderId: string | null;
}) {
  return folderLabelId ?? (folderId ? (FOLDER_LABEL[folderId] ?? null) : null);
}

// One conversation with a known sender opens the Mark Spam confirmation list;
// anything else reports as spam straight away.
export function spamNeedsConfirmation({
  source,
  spamView,
  targets,
}: {
  source: string | undefined;
  spamView: boolean;
  targets: ReadonlyArray<{ fromEmail: string; labels: readonly string[] }>;
}) {
  const [only] = targets;
  return (
    source === "gmail" &&
    !spamView &&
    targets.length === 1 &&
    Boolean(only?.fromEmail) &&
    !only?.labels.includes("SPAM")
  );
}
