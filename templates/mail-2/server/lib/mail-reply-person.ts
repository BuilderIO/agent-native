export interface ReplyCandidateSender {
  name: string;
  email: string;
}

export interface ReplyCandidateItem {
  threadId: string;
  from: string;
  fromEmail: string;
  senders?: readonly ReplyCandidateSender[];
  date: string;
  subject: string;
}

export interface ReplyThreadChoice {
  threadId: string;
  email: string;
  name: string | undefined;
  subject: string;
  date: string;
}

export type ReplyThreadPick =
  | {
      status: "ok";
      thread: ReplyThreadChoice;
      alsoMatched: Array<{ email: string; name?: string }>;
    }
  | { status: "not_found" };

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}'’]+/u)
    .filter(Boolean);
}

function dateRank(date: string): number {
  const time = Date.parse(date);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

function candidateSenders(item: ReplyCandidateItem): ReplyCandidateSender[] {
  const list: ReplyCandidateSender[] = [];
  const seen = new Set<string>();
  const add = (name: string, email: string) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    list.push({ name: name.trim(), email: normalized });
  };
  for (const sender of item.senders ?? []) {
    add(sender.name, sender.email);
  }
  add(item.from, item.fromEmail);
  return list;
}

export function pickReplyThread(
  items: readonly ReplyCandidateItem[],
  person: string,
  ownAddresses: readonly string[],
): ReplyThreadPick {
  const needle = person.trim().toLowerCase();
  const own = new Set(ownAddresses.map((email) => email.trim().toLowerCase()));
  const wanted = words(person);
  const isNamedWord = (name: string) => {
    const nameWords = words(name);
    return (
      wanted.length > 0 && wanted.every((word) => nameWords.includes(word))
    );
  };
  const matches = items
    .flatMap((item) => {
      if (!needle) return [];
      const matchingSenders = candidateSenders(item).filter(
        (sender) =>
          !own.has(sender.email) &&
          `${sender.name} ${sender.email}`.toLowerCase().includes(needle),
      );
      if (matchingSenders.length === 0) return [];
      const sender =
        matchingSenders.find((candidate) => isNamedWord(candidate.name)) ??
        matchingSenders[0]!;
      return [{ item, sender }];
    })
    .sort((a, b) => dateRank(b.item.date) - dateRank(a.item.date));
  if (matches.length === 0) return { status: "not_found" };
  const best =
    matches.find((entry) => isNamedWord(entry.sender.name)) ?? matches[0]!;
  const bestEmail = best.sender.email;
  const others = new Map<string, { email: string; name?: string }>();
  for (const entry of matches) {
    const email = entry.sender.email;
    if (email === bestEmail || others.has(email)) continue;
    const name = entry.sender.name;
    others.set(email, {
      email,
      ...(name && name.toLowerCase() !== email ? { name } : {}),
    });
  }
  const name = best.sender.name;
  return {
    status: "ok",
    thread: {
      threadId: best.item.threadId,
      email: bestEmail,
      name: name && name.toLowerCase() !== bestEmail ? name : undefined,
      subject: best.item.subject,
      date: best.item.date,
    },
    alsoMatched: [...others.values()].slice(0, 5),
  };
}
